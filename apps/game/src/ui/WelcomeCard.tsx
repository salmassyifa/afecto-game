import { isEmbeddedBrowser } from '../platform/inAppBrowser';

interface Props {
  /** Development only: skip sign-in until the backend exists. */
  onDevSkip?: (() => void) | undefined;
}

/** First screen (PRD A1, RFC §4.4). Google sign-in is wired in milestone M2. */
export function WelcomeCard({ onDevSkip }: Props) {
  const embedded = isEmbeddedBrowser(navigator.userAgent);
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
        ) : (
          <button class="btn" type="button" disabled title="Coming in milestone M2">
            Continue with Google
          </button>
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
