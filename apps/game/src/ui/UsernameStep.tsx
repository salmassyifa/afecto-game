import { useEffect, useRef, useState } from 'preact/hooks';
import { checkUsername } from '@afecto/core';
import { api, ApiError } from '../net/api';
import { usernameMessage } from './usernameMessages';

/** How long to wait after the last key press before asking the server. */
export const CHECK_DELAY_MS = 400;

type Status =
  | { k: 'empty' }
  | { k: 'bad'; code: string }
  | { k: 'checking' }
  | { k: 'free' }
  | { k: 'taken'; code: string }
  | { k: 'error' };

interface Props {
  /** Called with the name as stored by the server. */
  onClaimed: (username: string) => void;
  /** The account already has a name (claimed on another device): re-read the session. */
  onAlreadyClaimed?: () => void;
}

/** Username step for a new player, shown before the Prologue (PRD A2-A4). */
export function UsernameStep({ onClaimed, onAlreadyClaimed }: Props) {
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<Status>({ k: 'empty' });
  const [busy, setBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const seq = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  // Local rules first (instant), then the server after a short pause.
  useEffect(() => {
    const my = ++seq.current;
    setClaimError(null);
    const name = value.trim();
    if (!name) return setStatus({ k: 'empty' });
    const problem = checkUsername(name);
    if (problem) return setStatus({ k: 'bad', code: problem });
    setStatus({ k: 'checking' });
    const t = setTimeout(() => {
      api
        .usernameAvailable(name)
        .then((r) => {
          if (my !== seq.current) return;
          setStatus(r.available ? { k: 'free' } : { k: 'taken', code: r.reason ?? 'taken' });
        })
        .catch(() => {
          if (my === seq.current) setStatus({ k: 'error' });
        });
    }, CHECK_DELAY_MS);
    return () => clearTimeout(t);
  }, [value]);

  const submit = async (e: Event) => {
    e.preventDefault();
    const name = value.trim();
    if (busy || status.k !== 'free') return;
    setBusy(true);
    setClaimError(null);
    try {
      onClaimed(await api.claimUsername(name));
    } catch (err) {
      const code = err instanceof ApiError && err.code ? err.code : 'network';
      setClaimError(code);
      if (code === 'taken') setStatus({ k: 'taken', code });
      if (code === 'already-claimed') onAlreadyClaimed?.();
    } finally {
      setBusy(false);
    }
  };

  const message =
    claimError !== null
      ? usernameMessage(claimError)
      : status.k === 'bad' || status.k === 'taken'
        ? usernameMessage(status.code)
        : status.k === 'free'
          ? usernameMessage('available')
          : status.k === 'checking'
            ? usernameMessage('checking')
            : status.k === 'error'
              ? usernameMessage('network')
              : 'Pick a name other players will see.';
  const tone =
    claimError !== null || status.k === 'bad' || status.k === 'taken' || status.k === 'error'
      ? 'bad'
      : status.k === 'free'
        ? 'ok'
        : '';

  return (
    <div class="card-wrap" role="dialog" aria-modal="true" aria-labelledby="username-title">
      <form class="card" onSubmit={submit} noValidate>
        <h1 id="username-title">Choose your name</h1>
        <p class="muted">
          3 to 20 characters. Start with a letter. Letters, numbers, _ and . only.
        </p>
        <label class="field">
          <span>Username</span>
          <input
            ref={input}
            type="text"
            value={value}
            maxLength={20}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellcheck={false}
            aria-invalid={tone === 'bad'}
            aria-describedby="username-msg"
            onInput={(e) => setValue((e.currentTarget as HTMLInputElement).value)}
          />
        </label>
        <p id="username-msg" class={`msg ${tone}`} role="status" aria-live="polite">
          {message}
        </p>
        <button class="btn" type="submit" disabled={busy || status.k !== 'free'}>
          {busy ? 'Saving…' : 'Use this name'}
        </button>
      </form>
    </div>
  );
}
