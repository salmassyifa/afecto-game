import { defineConfig, devices } from '@playwright/test';

const GAME_URL = 'http://localhost:5190';
const SIGN_IN = /sign-in\.spec\.ts$/;

// Phone (400x844) and laptop (1100x800) sizes come from the RFC's definition of done.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:5180' },
  webServer: [
    {
      command: 'npm run prototype -- --strictPort',
      url: 'http://localhost:5180',
      reuseExistingServer: !process.env.CI,
    },
    {
      // The game app (not the prototype) for e2e/sign-in.spec.ts. A production build, so the
      // dev-only skip button is absent. All values are fake: the spec stubs Google and the backend.
      command:
        'npm run build -w @afecto/game -- --outDir ../../node_modules/.cache/afecto-game-e2e --emptyOutDir && ' +
        'npm run preview -w @afecto/game -- --outDir ../../node_modules/.cache/afecto-game-e2e --port 5190 --strictPort',
      url: GAME_URL,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_TEST_BUILD: 'true',
        VITE_GOOGLE_CLIENT_ID: 'test-client-id',
        VITE_SUPABASE_URL: `${GAME_URL}/fake-supabase`,
        VITE_SUPABASE_ANON_KEY: 'test-anon-key',
        VITE_API_BASE_URL: `${GAME_URL}/fake-supabase/functions/v1/api`,
      },
    },
  ],
  projects: [
    // The prototype specs. sign-in.spec.ts runs only in the game projects below.
    {
      name: 'phone-chrome',
      testIgnore: SIGN_IN,
      use: { ...devices['Desktop Chrome'], viewport: { width: 400, height: 844 }, hasTouch: true },
    },
    {
      name: 'laptop-chrome',
      testIgnore: SIGN_IN,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1100, height: 800 } },
    },
    {
      name: 'phone-webkit',
      testIgnore: SIGN_IN,
      use: { ...devices['Desktop Safari'], viewport: { width: 400, height: 844 }, hasTouch: true },
    },
    // The game app: sign-in flow (story 005).
    {
      name: 'game-phone',
      testMatch: SIGN_IN,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: GAME_URL,
        viewport: { width: 400, height: 844 },
        hasTouch: true,
      },
    },
    {
      name: 'game-laptop',
      testMatch: SIGN_IN,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: GAME_URL,
        viewport: { width: 1100, height: 800 },
      },
    },
  ],
});
