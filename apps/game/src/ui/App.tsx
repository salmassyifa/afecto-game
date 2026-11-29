import { useEffect, useRef, useState } from 'preact/hooks';
import { freshState, levelInfo, type GameState } from '@afecto/core';
import { TIERS } from '@afecto/data';
import { World } from '../world/World';
import { watchVisibility } from '../platform/visibility';
import { FloorPlan } from './FloorPlan';
import { WelcomeCard } from './WelcomeCard';

/**
 * Starter shell. Today it shows the sign-in gate and an empty shop floor for the current tier.
 * The real HUD, order panel and sheets get ported from prototype/index.html (RFC §10 step 2).
 */
export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  // Without WebGL the shop is shown as a 2D floor plan (GDD §9.1)
  const [noWebGL, setNoWebGL] = useState(false);
  const [state] = useState<GameState>(() => freshState(new Date()));
  // TODO(M2): replace with the real session from net/auth. Players must sign in before playing (PRD A1).
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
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
  }, [state]);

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
      </div>
      {!signedIn && (
        <WelcomeCard onDevSkip={import.meta.env.DEV ? () => setSignedIn(true) : undefined} />
      )}
    </>
  );
}
