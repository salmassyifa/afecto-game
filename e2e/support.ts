import { expect, type Page } from '@playwright/test';

/** localStorage key the prototype saves to (GDD §9.5). */
export const SAVE_KEY = 'afecto-brew-bond-v2';

/** Fixed seed for the page's Math.random, so guest orders repeat run to run. */
export const RANDOM_SEED = 20261128;

/** Partial save. The prototype merges it over a fresh save (`Object.assign(fresh(), d)`). */
export type SaveSeed = Record<string, unknown>;

/** The prototype's debug handle, `window.__afecto`. */
interface AfectoHandle {
  W: { onCell?: (cell: number, mode: string) => void } | null;
  S: {
    name: string;
    coins: number;
    xp: number;
    tier: number;
    week: number;
    shifts: number;
    golden: boolean;
    boostUntil: number;
    staff: Record<string, number>;
    likes: string[];
    grid: { n: number; cells: string[] };
  };
  shift: { t: number; paused: boolean; served: number; lost: number; rev: number } | null;
}

declare global {
  interface Window {
    __afecto: AfectoHandle;
  }
}

/** XP needed to go from level n to n+1 (GDD §4.1). */
const xpNeed = (n: number): number => Math.round(100 * Math.pow(1.1, n - 1));

/** Total XP at the start of a level, the same sum as the prototype's `lvStart`. */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) total += xpNeed(i);
  return total;
}

/**
 * Before the page loads: seed Math.random and, on the first load only, write a save.
 * The default save skips the first-visit story card (`story: 1`).
 * Pass `null` to start with no save at all, like a new player.
 */
export async function boot(page: Page, seed: SaveSeed | null = {}): Promise<void> {
  await page.addInitScript(
    ({ key, save, rngSeed }) => {
      let s = rngSeed >>> 0;
      Math.random = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      if (save && !localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({ v: 2, story: 1, ...save }));
      }
    },
    { key: SAVE_KEY, save: seed, rngSeed: RANDOM_SEED },
  );
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
}

/** Current game state, read through `window.__afecto`. */
export function state(page: Page): Promise<AfectoHandle['S']> {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__afecto.S)) as AfectoHandle['S']);
}

/** Current shift, or null when the shop is closed. */
export function shift(page: Page): Promise<AfectoHandle['shift']> {
  return page.evaluate(() => {
    const s = window.__afecto.shift;
    return s ? { t: s.t, paused: s.paused, served: s.served, lost: s.lost, rev: s.rev } : null;
  });
}

/**
 * Tap a floor tile. In 3D this is the same handler a raycast tap calls (`W.onCell`);
 * without WebGL it clicks the tile on the 2D plan.
 */
export async function tapTile(page: Page, cell: number): Promise<void> {
  const has3d = await page.evaluate(() => !!window.__afecto.W);
  if (has3d) {
    await page.evaluate((i) => window.__afecto.W?.onCell?.(i, 'build'), cell);
  } else {
    await page.locator(`#plan2d [data-cell="${cell}"]`).click();
  }
}

/**
 * Press the HUD timer pill (pause during a shift). The prototype rebuilds `#hLive` on every game
 * tick, so on a slow runner Playwright's click keeps finding a detached button. The pill's
 * handler is delegated on `#hLive`, so clicking the current button inside the page is the same
 * press, done in one step.
 */
export async function pressTimer(page: Page): Promise<void> {
  await expect(page.locator('#hTimer')).toBeVisible();
  await page.evaluate(() => document.getElementById('hTimer')?.click());
}

/** Open a dock sheet: build, decor, team (Upgrades) or rewards. */
export async function openDock(
  page: Page,
  sheet: 'build' | 'decor' | 'team' | 'rewards',
): Promise<void> {
  await page.locator(`#nav [data-s="${sheet}"]`).click();
  await expect(page.locator('#sheet')).toHaveClass(/open/);
}

/** Press "Open for business" and wait for the first guest's order. */
export async function openShop(page: Page): Promise<void> {
  await page.locator('#pOpen').click();
  await expect(page.locator('#pTop .want b')).toBeVisible({ timeout: 10_000 });
}

/** Brew the selected order from the recipe hint (shown up to level 8), then Serve. */
export async function brewShownRecipe(page: Page): Promise<string> {
  const drink = (await page.locator('#pTop .want b').textContent()) ?? '';
  const recipe = ((await page.locator('#pTop .rec').textContent()) ?? '').split(' + ');
  for (const ingredient of recipe) {
    await page.locator('#ings .ing', { hasText: ingredient.trim() }).click();
  }
  await page.locator('#serve').click();
  return drink;
}
