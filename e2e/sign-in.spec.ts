import { expect, test, type Page, type Route } from '@playwright/test';
import path from 'node:path';
import { freshState } from '@afecto/core';

// Story 005: Google sign-in, username and cloud saves, against the GAME app (not the prototype).
// No real Google and no real Supabase: the Google Identity Services script is replaced by a stub
// and every backend call is answered by an in-memory fake that follows the API contract.
// See the `game-phone` and `game-laptop` projects in playwright.config.ts.

const GOOGLE_NAME = 'Real Person';
const GOOGLE_EMAIL = 'real.person@example.test';
const START_COINS = 150;

interface StoredSave {
  version: number;
  state: Record<string, unknown>;
}

/** In-memory stand-in for the Supabase auth endpoint and the `api` edge function. */
class FakeBackend {
  names = new Map<string, string>(); // lower-case name -> player id
  usernames = new Map<string, string>(); // player id -> name
  saves = new Map<string, StoredSave>();
  calls: string[] = [];
  /** Every accepted PUT /save: [player, coins]. */
  puts: Array<[string, unknown]> = [];
  /** Hold the first PUT /save this long (ms), to sign out or delete while it is in flight. */
  delayFirstPut = 0;
  seenAuthHeaders: string[] = [];
  /** When set, the next PUT /save answers 409 with this save. */
  conflictOnNextPut: StoredSave | null = null;

  playerFromToken(header: string | undefined): string | null {
    const m = /^Bearer (.+)$/.exec(header ?? '');
    if (!m) return null;
    const payload = m[1]!.split('.')[1];
    if (!payload) return null;
    return (JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string }).sub;
  }
}

const b64 = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url');

const json = (route: Route, status: number, body?: unknown) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    body: body === undefined ? '' : JSON.stringify(body),
  });

const GIS_STUB = `
window.google = { accounts: { id: {
  initialize(cfg) { window.__gsi = cfg; },
  renderButton(el) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Continue with Google';
    b.onclick = () => window.__gsi.callback({ credential: 'stub-id-token:' + (window.__stubUser || 'ana') });
    el.appendChild(b);
  },
} } };`;

async function install(page: Page, be: FakeBackend): Promise<void> {
  await page.route('https://accounts.google.com/gsi/client', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: GIS_STUB }),
  );

  await page.route(/\/fake-supabase\/auth\/v1\//, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/token')) {
      const body = route.request().postDataJSON() as { id_token: string };
      const name = body.id_token.replace('stub-id-token:', '');
      const id = `player-${name}`;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      return json(route, 200, {
        access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.sig`,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: exp,
        refresh_token: `refresh-${id}`,
        user: {
          id,
          aud: 'authenticated',
          role: 'authenticated',
          email: GOOGLE_EMAIL,
          app_metadata: { provider: 'google' },
          user_metadata: { full_name: GOOGLE_NAME, avatar_url: 'https://example.test/me.png' },
          created_at: '2026-11-29T00:00:00Z',
        },
      });
    }
    if (url.pathname.endsWith('/logout')) {
      be.calls.push('POST /logout');
      return json(route, 204);
    }
    return json(route, 404, {});
  });

  await page.route(/\/fake-supabase\/functions\/v1\/api\//, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^.*\/functions\/v1\/api/, '');
    be.calls.push(`${req.method()} ${p}`);
    const auth = req.headers()['authorization'];
    be.seenAuthHeaders.push(auth ?? '');
    const me = be.playerFromToken(auth);
    if (!me) return json(route, 401, { error: 'unauthorized' });

    if (req.method() === 'GET' && p === '/me')
      return json(route, 200, { username: be.usernames.get(me) ?? null });
    if (req.method() === 'GET' && p === '/username/available') {
      const u = (url.searchParams.get('u') ?? '').toLowerCase();
      if (be.names.has(u)) return json(route, 200, { available: false, reason: 'taken' });
      if (u.includes('badword')) return json(route, 200, { available: false, reason: 'blocked' });
      return json(route, 200, { available: true });
    }
    if (req.method() === 'POST' && p === '/username') {
      const { username } = req.postDataJSON() as { username: string };
      if (be.usernames.has(me)) return json(route, 409, { error: 'already-claimed' });
      if (be.names.has(username.toLowerCase())) return json(route, 409, { error: 'taken' });
      be.names.set(username.toLowerCase(), me);
      be.usernames.set(me, username);
      return json(route, 200, { username });
    }
    if (req.method() === 'GET' && p === '/save') {
      const s = be.saves.get(me);
      return s ? json(route, 200, s) : json(route, 404, { error: 'no-save' });
    }
    if (req.method() === 'PUT' && p === '/save') {
      const body = req.postDataJSON() as StoredSave;
      be.puts.push([me, body.state['coins']]);
      if (be.delayFirstPut) {
        const ms = be.delayFirstPut;
        be.delayFirstPut = 0;
        await new Promise((r) => setTimeout(r, ms));
      }
      if (be.conflictOnNextPut) {
        const c = be.conflictOnNextPut;
        be.conflictOnNextPut = null;
        be.saves.set(me, c);
        return json(route, 409, { error: 'conflict', ...c });
      }
      const cur = be.saves.get(me);
      if ((cur?.version ?? 0) !== body.version) {
        return json(route, 409, { error: 'conflict', ...cur });
      }
      const version = body.version + 1;
      be.saves.set(me, { version, state: body.state });
      return json(route, 200, { version });
    }
    if (req.method() === 'DELETE' && p === '/account') {
      const name = be.usernames.get(me);
      if (name) be.names.delete(name.toLowerCase());
      be.usernames.delete(me);
      be.saves.delete(me);
      return json(route, 204);
    }
    return json(route, 404, { error: 'not-found' });
  });
}

const welcome = (page: Page) => page.getByRole('heading', { name: 'Afecto: Brew & Bond' });
const googleButton = (page: Page) => page.getByRole('button', { name: 'Continue with Google' });
const usernameInput = (page: Page) => page.getByLabel('Username');
const hud = (page: Page) => page.locator('.hud');

async function open(page: Page, be: FakeBackend): Promise<void> {
  await install(page, be);
  await page.goto('/');
}

async function signIn(page: Page): Promise<void> {
  await googleButton(page).click();
  await expect(page.getByRole('heading', { name: 'Choose your name' })).toBeVisible();
}

async function claim(page: Page, name: string): Promise<void> {
  await usernameInput(page).fill(name);
  await expect(page.getByText('This name is free.')).toBeVisible();
  await page.getByRole('button', { name: 'Use this name' }).click();
  await expect(hud(page)).toBeVisible();
}

test.describe('sign-in flow', () => {
  test('welcome card is shown and the game is blocked without a session', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await expect(welcome(page)).toBeVisible();
    await expect(googleButton(page)).toBeVisible();
    await expect(page.locator('.stage')).toHaveCount(0);
    await expect(hud(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /skip sign-in/i })).toHaveCount(0);
    expect(be.calls).toEqual([]);
  });

  test('a taken name is refused with a message', async ({ page }) => {
    const be = new FakeBackend();
    be.names.set('ana_cafe', 'player-someone-else');
    await open(page, be);
    await signIn(page);
    const submit = page.getByRole('button', { name: 'Use this name' });
    await expect(submit).toBeDisabled();

    // Read the live status line, not page text: the hint above the input repeats the rules.
    const status = page.getByRole('status');
    await usernameInput(page).fill('ab');
    await expect(status).toHaveText('Use 3 to 20 characters.');
    await usernameInput(page).fill('1abc');
    await expect(status).toHaveText('Start with a letter.');
    await usernameInput(page).fill('a b c');
    await expect(status).toHaveText('Use only letters, numbers, _ and .');

    // Uniqueness ignores case
    await usernameInput(page).fill('Ana_Cafe');
    await expect(status).toHaveText('That name is taken. Try another.');
    await expect(submit).toBeDisabled();
    await expect(hud(page)).toHaveCount(0);
  });

  test('a valid name is claimed and the shop appears, then it is saved', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');

    await expect(hud(page)).toContainText(`🪙 ${START_COINS}`);
    expect(be.usernames.get('player-ana')).toBe('brew.fan');
    // New player: 404 on GET /save, then the first PUT
    await expect.poll(() => be.saves.get('player-ana')?.version).toBe(1);
    expect(be.calls).toContain('GET /save');
    expect(be.calls).toContain('PUT /save');
    expect(be.seenAuthHeaders.every((h) => h.startsWith('Bearer '))).toBe(true);

    // The Google name, email and photo are never shown
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText('Signed in as brew.fan')).toBeVisible();
    const text = await page.locator('body').innerText();
    expect(text).not.toContain(GOOGLE_NAME);
    expect(text).not.toContain(GOOGLE_EMAIL);
    await expect(page.locator('img')).toHaveCount(0);
  });

  test('reload restores the session and the save', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');
    await expect.poll(() => be.saves.get('player-ana')?.version).toBe(1);

    const saved = be.saves.get('player-ana')!;
    be.saves.set('player-ana', { version: 5, state: { ...saved.state, coins: 777 } });
    await page.reload();

    await expect(hud(page)).toContainText('🪙 777');
    await expect(welcome(page)).toHaveCount(0);
  });

  test('the same account restores progress on another device', async ({ page, browser }) => {
    const be = new FakeBackend();
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');
    await expect.poll(() => be.saves.get('player-ana')?.version).toBe(1);
    const saved = be.saves.get('player-ana')!;
    be.saves.set('player-ana', { version: 3, state: { ...saved.state, coins: 640 } });

    const other = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      viewport: page.viewportSize(),
    });
    // The player has moved on from the first device. Closing it also stops its software-rendered
    // 3D scene, which otherwise competes with the second device for the CPU on CI.
    await page.close();
    const page2 = await other.newPage();
    await open(page2, be);
    await googleButton(page2).click();
    // A full sign-in, /me, /save and a world build on software WebGL: give it more than 5 s.
    await expect(hud(page2)).toContainText('🪙 640', { timeout: 15_000 });
    await other.close();
  });

  test('a prototype save can be imported on first sign-in', async ({ page }) => {
    const be = new FakeBackend();
    await page.addInitScript(() => {
      if (!localStorage.getItem('afecto-brew-bond-v2'))
        localStorage.setItem(
          'afecto-brew-bond-v2',
          JSON.stringify({ name: 'Old Cafe', coins: 555, xp: 40, mystery: true }),
        );
    });
    await open(page, be);
    await signIn(page);
    await usernameInput(page).fill('old.timer');
    await expect(page.getByText('This name is free.')).toBeVisible();
    await page.getByRole('button', { name: 'Use this name' }).click();

    await page.getByRole('button', { name: 'Import my prototype progress' }).click();
    await expect(hud(page)).toContainText('🪙 555');
    await expect(hud(page)).toContainText('Old Cafe');
    await expect.poll(() => be.saves.get('player-ana')?.state['coins']).toBe(555);
    // Imported once: the prototype save is removed so another account is not offered it
    expect(await page.evaluate(() => localStorage.getItem('afecto-brew-bond-v2'))).toBeNull();
  });

  test('"Start fresh" ignores the prototype save', async ({ page }) => {
    const be = new FakeBackend();
    await page.addInitScript(() => {
      localStorage.setItem('afecto-brew-bond-v2', JSON.stringify({ coins: 555 }));
    });
    await open(page, be);
    await signIn(page);
    await usernameInput(page).fill('fresh.start');
    await expect(page.getByText('This name is free.')).toBeVisible();
    await page.getByRole('button', { name: 'Use this name' }).click();
    await page.getByRole('button', { name: 'Start fresh' }).click();
    await expect(hud(page)).toContainText(`🪙 ${START_COINS}`);
    // "Start fresh" leaves the prototype save alone
    expect(await page.evaluate(() => localStorage.getItem('afecto-brew-bond-v2'))).not.toBeNull();
  });

  test('a save conflict lets the player choose the cloud save', async ({ page }) => {
    const be = new FakeBackend();
    be.conflictOnNextPut = {
      version: 9,
      state: { ...freshState(new Date()), coins: 999, name: 'Cloud Cafe' },
    };
    await open(page, be);
    await signIn(page);
    await claim(page, 'two.devices');

    await expect(page.getByRole('heading', { name: 'Two saves found' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keep this device' })).toBeVisible();
    await page.getByRole('button', { name: 'Use cloud' }).click();
    await expect(page.getByRole('heading', { name: 'Two saves found' })).toHaveCount(0);
    await expect(hud(page)).toContainText('Cloud Cafe');
  });

  test('a save still in flight does not leak into another account or the cache after delete', async ({
    page,
  }) => {
    const be = new FakeBackend();
    be.delayFirstPut = 700;
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');
    await expect.poll(() => be.puts.length).toBe(1);

    // Delete while the first save is still on its way
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.getByRole('button', { name: 'Yes, delete my account' }).click();
    await expect(googleButton(page)).toBeVisible();
    await page.waitForTimeout(1000);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter((k) => k.startsWith('afecto-save:'))).toEqual([]);
  });

  test('after signing out and in as another player, no save goes out for the first one', async ({
    page,
  }) => {
    const be = new FakeBackend();
    be.delayFirstPut = 700;
    await open(page, be);
    await signIn(page);
    await claim(page, 'first.one');
    await expect.poll(() => be.puts.length).toBe(1);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(googleButton(page)).toBeVisible();

    await page.evaluate(() => ((window as unknown as { __stubUser: string }).__stubUser = 'bob'));
    await signIn(page);
    await claim(page, 'second.one');
    await expect.poll(() => be.saves.get('player-bob')?.version).toBe(1);
    await page.waitForTimeout(1000);
    expect(be.puts.length).toBe(2); // one PUT per player, none repeated
    expect(be.saves.get('player-ana')?.version).toBe(1);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys).toContain('afecto-save:player-bob');
  });

  test('signing out returns to the welcome card', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');

    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(googleButton(page)).toBeVisible();
    await expect(hud(page)).toHaveCount(0);
    expect(be.calls).toContain('POST /logout');
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.some((k) => k.startsWith('sb-'))).toBe(false);

    await page.reload();
    await expect(googleButton(page)).toBeVisible();
  });

  test('deleting the account calls DELETE and returns to the welcome card', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await signIn(page);
    await claim(page, 'brew.fan');
    await expect.poll(() => be.saves.get('player-ana')?.version).toBe(1);

    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Delete my account' }).click();
    // A confirm step first: nothing is deleted yet
    await expect(page.getByRole('heading', { name: 'Delete your account?' })).toBeVisible();
    expect(be.calls).not.toContain('DELETE /account');
    await page.getByRole('button', { name: 'Yes, delete my account' }).click();

    await expect(googleButton(page)).toBeVisible();
    expect(be.calls).toContain('DELETE /account');
    expect(be.saves.size).toBe(0);
    expect(be.usernames.size).toBe(0);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(
      keys.filter((k) => k.startsWith('afecto-save:') || k.startsWith('afecto-username:')),
    ).toEqual([]);
  });
});

test.describe('in-app browser', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0.0',
  });

  test('shows the open-in-Chrome-or-Safari prompt instead of the button', async ({ page }) => {
    const be = new FakeBackend();
    await open(page, be);
    await expect(page.getByText('Open this page in Chrome or Safari to play.')).toBeVisible();
    await expect(googleButton(page)).toHaveCount(0);
    await expect(hud(page)).toHaveCount(0);
  });
});

// Evidence for the story: `CAPTURE_EVIDENCE=1 npx playwright test e2e/sign-in.spec.ts`.
test('captures the evidence screenshots', async ({ page }, testInfo) => {
  test.skip(!process.env['CAPTURE_EVIDENCE'], 'only when CAPTURE_EVIDENCE=1');
  const size = testInfo.project.name === 'game-phone' ? 'phone' : 'laptop';
  const dir = path.join(
    process.cwd(),
    'production/qa/evidence/story-005-google-sign-in-username-saves',
  );
  const be = new FakeBackend();
  await open(page, be);
  await expect(googleButton(page)).toBeVisible();
  await page.screenshot({ path: path.join(dir, `welcome-${size}.png`) });
  await signIn(page);
  await usernameInput(page).fill('brew.fan');
  await expect(page.getByText('This name is free.')).toBeVisible();
  await page.screenshot({ path: path.join(dir, `username-${size}.png`) });
});
