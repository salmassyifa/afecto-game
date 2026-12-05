import { useEffect, useRef, useState } from 'preact/hooks';

interface Props {
  username: string | null;
  onClose: () => void;
  onSignOut: () => void;
  /** Resolves when the account is deleted. Rejects when it could not be. */
  onDelete: () => Promise<void>;
}

/** Minimal settings: who you are, sign out, delete account (PRD A8-A9). */
export function SettingsSheet({ username, onClose, onSignOut, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => first.current?.focus(), [confirming]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const remove = async () => {
    setBusy(true);
    setError(false);
    try {
      await onDelete();
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  return (
    <div class="card-wrap" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div class="card">
        <h1 id="settings-title">{confirming ? 'Delete your account?' : 'Settings'}</h1>
        {confirming ? (
          <>
            <p class="muted">
              This removes your progress, your name and any unused vouchers. It cannot be undone.
            </p>
            {error && (
              <p class="msg bad" role="status">
                Could not delete. Try again.
              </p>
            )}
            <button class="btn danger" type="button" ref={first} disabled={busy} onClick={remove}>
              {busy ? 'Deleting…' : 'Yes, delete my account'}
            </button>
            <button
              class="btn secondary"
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {username && <p class="muted">Signed in as {username}</p>}
            <button class="btn secondary" type="button" ref={first} onClick={onSignOut}>
              Sign out
            </button>
            <button class="btn secondary" type="button" onClick={() => setConfirming(true)}>
              Delete my account
            </button>
            <button class="btn" type="button" onClick={onClose}>
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
