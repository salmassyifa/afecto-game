import { useEffect, useRef, useState } from 'preact/hooks';
import { isEmbeddedBrowser } from '../platform/inAppBrowser';
import { authConfigured, signInWithGoogle } from '../net/auth';
import { googleConfigured, renderGoogleButton } from '../net/google';

interface Props {
  /** Development only: skip sign-in (dev builds). */
  onDevSkip?: (() => void) | undefined;
}

type Phase = 'loading' | 'ready' | 'signing-in' | 'load-error' | 'sign-in-error';

/** First screen (PRD A1, RFC §4.4). There is no guest play: the game starts after sign-in. */
export function WelcomeCard({ onDevSkip }: Props) {
  const embedded = isEmbeddedBrowser(navigator.userAgent);
  const configured = authConfigured() && googleConfigured();
  const [phase, setPhase] = useState<Phase>('loading');
  const [attempt, setAttempt] = useState(0);
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (embedded || !configured || !slot.current) return;
    setPhase('loading');
    let alive = true;
    renderGoogleButton(slot.current, (token, nonce) => {
      setPhase('signing-in');
      signInWithGoogle(token, nonce).catch(() => alive && setPhase('sign-in-error'));
    })
      .then(() => alive && setPhase((p) => (p === 'loading' ? 'ready' : p)))
      .catch(() => alive && setPhase('load-error'));
    return () => {
      alive = false;
    };
  }, [embedded, configured, attempt]);

  return (
    <div class="card-wrap" role="dialog" aria-labelledby="welcome-title">
      <div class="card">
        <h1 id="welcome-title">Afecto: Brew &amp; Bond</h1>
        <p class="muted">
          Run your own Afecto, climb the weekly leaderboard and win real vouchers for your next
          visit.
        </p>
        {embedded ? (
          <p>
            Google sign-in doesn’t work inside this app. Open this page in Chrome or Safari to play.
          </p>
        ) : !configured ? (
          <>
            <button class="btn" type="button" disabled>
              Continue with Google
            </button>
            <p class="msg bad" role="status">
              Sign-in isn’t set up on this build.
            </p>
          </>
        ) : (
          <>
            <div
              class="gsi-slot"
              ref={slot}
              hidden={phase === 'signing-in' || phase === 'load-error'}
            />
            {phase === 'loading' && <p class="muted">Loading Google sign-in…</p>}
            {phase === 'signing-in' && (
              <p class="muted" role="status">
                Signing you in…
              </p>
            )}
            {phase === 'sign-in-error' && (
              <p class="msg bad" role="status">
                Could not sign you in. Try again.
              </p>
            )}
            {phase === 'load-error' && (
              <>
                <p class="msg bad" role="status">
                  Could not load Google sign-in. Check your connection.
                </p>
                <button
                  class="btn secondary"
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Try again
                </button>
              </>
            )}
          </>
        )}
        {onDevSkip && (
          <button class="btn secondary" type="button" onClick={onDevSkip}>
            Dev: skip sign-in
          </button>
        )}
      </div>
    </div>
  );
}
