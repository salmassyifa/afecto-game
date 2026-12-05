import { useEffect, useRef, useState } from 'preact/hooks';
import { freshState, levelInfo, PROTOTYPE_SAVE_KEY, type GameState } from '@afecto/core';
import { TIERS } from '@afecto/data';
import { World } from '../world/World';
import { watchVisibility } from '../platform/visibility';
import { api, ApiError, saveConflict, type SaveEnvelope } from '../net/api';
import {
  getSession,
  refreshSession,
  setUsername,
  signOut,
  signOutAndForget,
  subscribe,
  type Session,
} from '../net/auth';
import { createSaveQueue } from '../net/saveQueue';
import { readCachedSave, writeCachedSave, type KeyValueStore } from '../net/localCache';
import {
  decideInitialLoad,
  readPrototypeSave,
  resolveConflict,
  type ConflictChoice as Choice,
} from '../net/saveSync';
import { FloorPlan } from './FloorPlan';
import { WelcomeCard } from './WelcomeCard';
import { UsernameStep } from './UsernameStep';
import { ImportOffer } from './ImportOffer';
import { ConflictChoice } from './ConflictChoice';
import { SettingsSheet } from './SettingsSheet';

/** Wait this long after the last state change before saving to the account. */
export const SAVE_DELAY_MS = 1500;

type Phase = 'boot' | 'welcome' | 'username' | 'loading' | 'import' | 'load-error' | 'play';

function storage(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  }
}

/**
 * Starter shell. It shows the sign-in gate, then the username step, then the shop floor for the
 * current tier. The shop only appears with a session (PRD A1): no guest play.
 * The real HUD, order panel and sheets get ported from prototype/index.html (RFC §10 step 2).
 */
export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  // Without WebGL the shop is shown as a 2D floor plan (GDD §9.1)
  const [noWebGL, setNoWebGL] = useState(false);
  const [state, setState] = useState<GameState>(() => freshState(new Date()));
  const [session, setSession] = useState<Session | null>(null);
  const [booted, setBooted] = useState(false);
  const [devSkip, setDevSkip] = useState(false);
  const [phase, setPhase] = useState<Phase>('boot');
  const [retry, setRetry] = useState(0);
  const [conflict, setConflict] = useState<{ local: GameState; server: SaveEnvelope } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const versionRef = useRef(0);
  const savedRef = useRef<GameState | null>(null);
  const pendingImport = useRef<GameState | null>(null);
  const playerRef = useRef<string | null>(null);
  playerRef.current = session?.playerId ?? null;

  // Session: restore on boot, then follow sign-in, username claim and sign-out.
  // A player can tap "Continue with Google" before the boot check returns; once a session change
  // has arrived, the (older) boot result must not overwrite it.
  useEffect(() => {
    let changed = false;
    const stop = subscribe((s) => {
      changed = true;
      setSession(s);
    });
    getSession()
      .then((s) => {
        if (!changed) setSession(s);
      })
      .catch(() => {
        if (!changed) setSession(null);
      })
      .finally(() => setBooted(true));
    return stop;
  }, []);

  const adopt = (s: GameState, version: number) => {
    versionRef.current = version;
    savedRef.current = s;
    setState(s);
  };

  // Saves remember who queued them and are dropped if that player is gone (see saveQueue.ts).
  const [queue] = useState(() => createSaveQueue(() => playerRef.current));
  const doPut = async (pid: string, s: GameState, live: () => boolean) => {
    writeCachedSave(storage(), pid, { version: versionRef.current, state: s });
    try {
      const r = await api.putSave(versionRef.current, s, pid);
      if (!live()) return;
      versionRef.current = r.version;
      savedRef.current = s;
      writeCachedSave(storage(), pid, { version: r.version, state: s });
    } catch (e) {
      if (!live()) return;
      const c = saveConflict(e);
      if (c) setConflict({ local: s, server: c });
      else if (e instanceof ApiError && e.status === 401) leave();
      // Anything else is a network problem: the local copy has it, the next change saves again.
    }
  };
  /** Queues a save for `pid`, which is the player who is signed in when the save is queued. */
  const persist = (s: GameState, pid: string | null = playerRef.current) => {
    if (pid) queue.enqueue(pid, (live) => doPut(pid, s, live));
  };
  /** Sign out on this device: pending saves are cancelled first. */
  const leave = () => {
    queue.cancelAll();
    void signOut();
  };

  const startNew = (s: GameState) => {
    adopt(s, 0);
    setPhase('play');
    persist(s);
  };

  // What to show, and load the save when we have a player with a username.
  const uid = session?.playerId;
  const uname = session?.username;
  useEffect(() => {
    if (!booted || devSkip) return;
    queue.cancelAll();
    if (!uid) {
      setSettingsOpen(false);
      setConflict(null);
      versionRef.current = 0;
      savedRef.current = null;
      setState(freshState(new Date()));
      setPhase('welcome');
      return;
    }
    if (!uname) {
      setPhase('username');
      return;
    }
    let alive = true;
    setPhase('loading');
    (async () => {
      const now = new Date();
      try {
        const cloud = await api.getSave();
        if (!alive) return;
        const proto = cloud ? null : readPrototypeSave(storage(), now);
        const what = decideInitialLoad(cloud, proto);
        if (cloud && what === 'use-cloud') {
          adopt(cloud.state, cloud.version);
          writeCachedSave(storage(), uid, cloud);
          setPhase('play');
        } else if (what === 'offer-import') {
          pendingImport.current = proto;
          setPhase('import');
        } else {
          startNew(freshState(now));
        }
      } catch (e) {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 401) return leave();
        const cached = readCachedSave(storage(), uid);
        if (cached) {
          adopt(cached.state, cached.version);
          setPhase('play');
        } else setPhase('load-error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [booted, devSkip, uid, uname, retry]);

  // Debounced save when the state changes.
  useEffect(() => {
    if (phase !== 'play' || devSkip || conflict || !uid) return;
    if (state === savedRef.current) return;
    const pid = uid; // the player who owns this state
    const t = setTimeout(() => persist(state, pid), SAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [state, phase, conflict, devSkip, uid]);

  const choose = (choice: Choice) => {
    if (!conflict) return;
    const o = resolveConflict(choice, conflict.local, conflict.server);
    versionRef.current = o.version;
    setConflict(null);
    setState(o.state);
    if (o.needsPut) persist(o.state);
    else {
      savedRef.current = o.state;
      if (uid) writeCachedSave(storage(), uid, { version: o.version, state: o.state });
    }
  };

  const deleteAccount = async () => {
    const pid = playerRef.current;
    queue.cancelAll();
    await api.deleteAccount();
    if (pid) await signOutAndForget(pid);
  };

  useEffect(() => {
    if (phase !== 'play') return;
    const el = stageRef.current;
    if (!el) return;
    const world = World.create(el, {
      testBuild: import.meta.env.VITE_TEST_BUILD === 'true',
      hudHeight: () => hudRef.current?.offsetHeight ?? 0,
    });
    if (!world) {
      setNoWebGL(true);
      return;
    }
    if (import.meta.env.VITE_TEST_BUILD === 'true')
      (window as unknown as { __afectoWorld?: World }).__afectoWorld = world;
    world.rebuild(state);
    const stop = watchVisibility((visible) => (visible ? world.start() : world.stop()));
    world.start();
    return () => {
      stop();
      world.dispose();
    };
  }, [state, phase]);

  if (phase === 'welcome')
    return (
      <WelcomeCard
        onDevSkip={import.meta.env.DEV ? () => (setDevSkip(true), setPhase('play')) : undefined}
      />
    );
  if (phase === 'username')
    return <UsernameStep onClaimed={setUsername} onAlreadyClaimed={() => void refreshSession()} />;
  if (phase === 'import')
    return (
      <ImportOffer
        onImport={() => {
          startNew(pendingImport.current ?? freshState(new Date()));
          // Imported once: another account on this device is not offered the same progress.
          try {
            storage().removeItem(PROTOTYPE_SAVE_KEY);
          } catch {
            /* storage blocked */
          }
        }}
        onFresh={() => startNew(freshState(new Date()))}
      />
    );
  if (phase === 'load-error')
    return (
      <div class="card-wrap" role="dialog" aria-labelledby="load-title">
        <div class="card">
          <h1 id="load-title">Could not load your game</h1>
          <p class="muted">Check your connection and try again.</p>
          <button class="btn" type="button" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
          <button class="btn secondary" type="button" onClick={leave}>
            Sign out
          </button>
        </div>
      </div>
    );
  if (phase !== 'play')
    return (
      <div class="card-wrap">
        <p class="muted" role="status">
          Loading…
        </p>
      </div>
    );

  const lv = levelInfo(state.xp);
  return (
    <>
      <div class="stage" ref={stageRef}>
        {noWebGL && <FloorPlan state={state} />}
      </div>
      <div class="hud" ref={hudRef}>
        <span class="pill">
          {state.name} · Lv {lv.level}
        </span>
        <span class="pill">{TIERS[state.tier]?.name}</span>
        <span class="pill">🪙 {state.coins}</span>
        {!devSkip && (
          <button
            class="pill gear"
            type="button"
            aria-label="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            ⚙
          </button>
        )}
      </div>
      {settingsOpen && (
        <SettingsSheet
          username={session?.username ?? null}
          onClose={() => setSettingsOpen(false)}
          onSignOut={leave}
          onDelete={deleteAccount}
        />
      )}
      {conflict && <ConflictChoice onChoose={choose} />}
    </>
  );
}
