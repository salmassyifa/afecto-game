// Google Identity Services (https://accounts.google.com/gsi/client). Loads the script once and
// renders Google's own "Continue with Google" button. We only ask for an ID token, which carries
// the openid, email and profile claims and nothing more (RFC §4.4). No other scopes.

interface GsiCredentialResponse {
  credential?: string;
}
interface GsiId {
  initialize(cfg: {
    client_id: string;
    callback: (r: GsiCredentialResponse) => void;
    nonce?: string;
    ux_mode?: 'popup';
    auto_select?: boolean;
  }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GsiId } };
  }
}

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
export const googleConfigured = (): boolean => Boolean(GOOGLE_CLIENT_ID);

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let loading: Promise<void> | null = null;

export function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      loading = null;
      reject(new Error('Google sign-in could not load'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const hex = (buf: ArrayBuffer): string =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

/** A raw nonce for Supabase and its SHA-256 for Google, so a stolen token cannot be replayed. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return { raw, hashed: hex(digest) };
}

let initialized = false;
let nonce = '';
let onTokenNow: ((idToken: string, nonce: string) => void) | null = null;

/**
 * Renders the Google button into `el`. `onToken` gets the ID token and the raw nonce.
 * `google.accounts.id.initialize` runs once per page (Google warns on repeats), so the callback
 * hands the token to whichever `onToken` was passed last.
 */
export async function renderGoogleButton(
  el: HTMLElement,
  onToken: (idToken: string, nonce: string) => void,
): Promise<void> {
  await loadGsi();
  onTokenNow = onToken;
  const id = window.google?.accounts.id;
  if (!id) throw new Error('Google sign-in could not load');
  if (!initialized) {
    const n = await makeNonce();
    nonce = n.raw;
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: n.hashed,
      ux_mode: 'popup',
      auto_select: false,
      callback: (r) => {
        if (r.credential) onTokenNow?.(r.credential, nonce);
      },
    });
    initialized = true;
  }
  el.replaceChildren();
  id.renderButton(el, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    width: 280,
  });
}
