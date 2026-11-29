/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** 'true' in test builds only: the canvas keeps its buffer so it can be screenshotted (RFC §9.3). */
  readonly VITE_TEST_BUILD?: string;
  /** Set to `<VITE_SUPABASE_URL>/functions/v1/api` (the Supabase Edge Function that serves the API). */
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
