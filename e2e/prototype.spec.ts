import { expect, test } from '@playwright/test';
import {
  boot,
  brewShownRecipe,
  openDock,
  openShop,
  pressTimer,
  shift,
  state,
  tapTile,
  xpForLevel,
} from './support';

// RFC §10 step 1: lock the prototype's behaviour before refactoring.
// The 18 checks, from RFC §9.3: open, serve right and wrong, pause via sheet, resume, close,
// place item, expand, hire, receipt perk, visit and Like, story. Rules come from the GDD.
//
// Each test seeds Math.random and a save (see support.ts), so it runs the same every time.
// Tile taps go through the world's own tap handler (W.onCell) rather than a canvas raycast.
//
// Tip (RFC §9.3): headless full-page screenshots can show a black canvas; capture the canvas
// with toDataURL, using preserveDrawingBuffer in test builds only.

/** Starting save: 4×4 Kiosk, table at cell 8, stool at 7, plant at 11 (GDD §4.4). */
const KIOSK = { table: 8, stool: 7, plant: 11, free: 5, counter: 1, door: 14 } as const;

test.describe('open', () => {
  test('1. prototype opens without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      // The prototype has no favicon; full Chrome asks for one and logs a 404.
      if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text());
    });

    await boot(page, null);
    await expect(page).toHaveTitle(/Afecto: Brew & Bond/);
    await expect(page.locator('canvas').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('2. a new player sees the Prologue and Act I card, once', async ({ page }) => {
    await boot(page, null);
    await expect(page.locator('#modal')).toHaveClass(/on/);
    await expect(page.locator('#mbox')).toContainText('Prologue: The Humble Cart');
    await expect(page.locator('#mbox')).toContainText('Act I: The Solo Hustle');
    await page.locator('#mOk', { hasText: 'Open my shop' }).click();
    await expect(page.locator('#modal')).not.toHaveClass(/on/);

    const s = await state(page);
    expect(s.coins).toBe(150);
    expect(s.grid.n).toBe(4);

    await page.reload();
    await expect(page.locator('#loading')).toHaveCount(0);
    await expect(page.locator('#modal')).not.toHaveClass(/on/);
  });

  test('3. Open for business starts a 60-second shift with a guest order', async ({ page }) => {
    await boot(page);
    await expect(page.locator('#pOpen')).toHaveText('Open for business');
    await openShop(page);

    const sh = await shift(page);
    expect(sh).not.toBeNull();
    expect(sh!.t).toBeGreaterThan(50);
    expect(sh!.t).toBeLessThanOrEqual(60);
    await expect(page.locator('#hTimer')).toHaveAttribute('aria-label', 'Pause');
    await expect(page.locator('#pTop .rec')).toContainText('Espresso');
  });
});

test.describe('serve', () => {
  test('4. serving the right drink earns coins and XP', async ({ page }) => {
    await boot(page);
    await openShop(page);
    const before = await state(page);

    const drink = await brewShownRecipe(page);

    await expect(page.locator('#status')).toContainText(`${drink}`);
    await expect(page.locator('#status')).toContainText('coins');
    const after = await state(page);
    expect(after.coins).toBeGreaterThan(before.coins);
    expect(after.xp).toBeGreaterThan(before.xp);
    expect((await shift(page))!.served).toBe(1);
  });

  test('5. serving the wrong drink is refunded: no coins', async ({ page }) => {
    await boot(page);
    await openShop(page);
    const before = await state(page);

    // No level-1 recipe contains steamed milk (GDD §4.2).
    await page.locator('#ings .ing', { hasText: 'Steamed milk' }).click();
    await page.locator('#serve').click();

    await expect(page.locator('#status')).toContainText('Wrong drink');
    expect((await state(page)).coins).toBe(before.coins);
    const sh = await shift(page);
    expect(sh!.served).toBe(0);
    expect(sh!.lost).toBe(1);
  });
});

test.describe('pause and close', () => {
  test('6. the timer pill pauses the shift and Resume continues it', async ({ page }) => {
    await boot(page);
    await openShop(page);

    await pressTimer(page);
    await expect(page.locator('#mbox')).toContainText('Shop paused');
    expect((await shift(page))!.paused).toBe(true);
    const frozen = (await shift(page))!.t;
    await page.waitForTimeout(500);
    expect((await shift(page))!.t).toBe(frozen);

    await page.locator('#psR').click();
    await expect(page.locator('#modal')).not.toHaveClass(/on/);
    expect((await shift(page))!.paused).toBe(false);
    await expect.poll(async () => (await shift(page))!.t).toBeLessThan(frozen);
  });

  test('7. opening a sheet pauses the shift; Resume in the order panel continues it', async ({
    page,
  }) => {
    await boot(page);
    await openShop(page);

    await openDock(page, 'build');
    expect((await shift(page))!.paused).toBe(true);
    await expect(page.locator('#modal')).not.toHaveClass(/on/);

    await page.locator('#sheetClose').click();
    await expect(page.locator('#pRes')).toBeVisible();
    await page.locator('#pRes').click();
    expect((await shift(page))!.paused).toBe(false);
    await expect(page.locator('#pTop .want')).toBeVisible();
  });

  test('8. closing the shop shows the closing card and adds net to the week', async ({ page }) => {
    await boot(page);
    await openShop(page);
    await brewShownRecipe(page);
    const rev = (await shift(page))!.rev;
    expect(rev).toBeGreaterThan(0);

    await pressTimer(page);
    await page.locator('#psE').click();

    const card = page.locator('#mbox');
    await expect(card).toContainText('Closing time');
    await expect(card).toContainText('guests served');
    await expect(card).toContainText('staff wages');
    await expect(card).toContainText('net for the leaderboard');
    expect(await shift(page)).toBeNull();
    const s = await state(page);
    expect(s.shifts).toBe(1);
    expect(s.week).toBe(rev); // no staff, so no wages
    await expect(page.locator('#again')).toBeVisible();
  });

  test('9. a shift closes by itself after 60 seconds', async ({ page }) => {
    // 600 software-WebGL frames take well over 90 s on a 2-core CI runner with two workers.
    test.setTimeout(240_000);
    await page.clock.install();
    await boot(page);
    await page.locator('#pOpen').click();
    // Step the fake clock one 100 ms game tick at a time: fastForward fires each due timer
    // once, so the shift's interval ticks 600 times while the 3D scene renders only once per
    // step. runFor would render every 16 ms frame, which is too slow on software WebGL.
    // The shift is read every 10 steps to keep page round-trips down.
    for (let step = 0; step < 700; step++) {
      await page.clock.fastForward(100);
      if (step % 10 === 9 && (await shift(page)) === null) break;
    }

    await expect(page.locator('#mbox')).toContainText('Closing time');
    expect(await shift(page)).toBeNull();
    expect((await state(page)).shifts).toBe(1);
  });
});

test.describe('build', () => {
  test('10. placing an item costs coins and fills the tile; counter and door are refused', async ({
    page,
  }) => {
    await boot(page);
    await openDock(page, 'build');
    await page.locator('#sheetBody [data-t="stool"]').click();

    await tapTile(page, KIOSK.free);
    let s = await state(page);
    expect(s.grid.cells[KIOSK.free]).toBe('stool');
    expect(s.coins).toBe(150 - 20);

    await tapTile(page, KIOSK.counter);
    await expect(page.locator('#toast')).toHaveText('That tile is the counter or the door.');
    await tapTile(page, KIOSK.door);
    await expect(page.locator('#toast')).toHaveText('That tile is the counter or the door.');
    s = await state(page);
    expect(s.grid.cells[KIOSK.counter]).toBe('');
    expect(s.grid.cells[KIOSK.door]).toBe('');
    expect(s.coins).toBe(130);
  });

  test('11. the Remove tool refunds half the price', async ({ page }) => {
    await boot(page);
    await openDock(page, 'build');
    await page.locator('#sheetBody [data-t="remove"]').click();

    await tapTile(page, KIOSK.table);
    const s = await state(page);
    expect(s.grid.cells[KIOSK.table]).toBe('');
    expect(s.coins).toBe(150 + 20); // small table costs 40
  });

  test('12. building waits until the shop is closed: "Close shop and decorate"', async ({
    page,
  }) => {
    await boot(page);
    await openShop(page);
    await openDock(page, 'build');
    await page.locator('#sheetBody [data-t="stool"]').click();

    await tapTile(page, KIOSK.free);
    await expect(page.locator('#toast')).toHaveText('Tap "Close shop and decorate" first.');
    expect((await state(page)).grid.cells[KIOSK.free]).toBe('');

    await page.locator('#dClose').click();
    expect(await shift(page)).toBeNull();
    await tapTile(page, KIOSK.free);
    expect((await state(page)).grid.cells[KIOSK.free]).toBe('stool');
  });

  test('13. expanding to the Corner Café keeps every item in its row and column', async ({
    page,
  }) => {
    await boot(page, { xp: xpForLevel(5), coins: 600 });
    await openDock(page, 'team');
    await page.locator('#expand').click();

    await expect(page.locator('#mbox')).toContainText('Welcome to the Corner Café!');
    const s = await state(page);
    expect(s.tier).toBe(1);
    expect(s.grid.n).toBe(6);
    expect(s.coins).toBe(100);
    // Row r, column c moves from r*4+c to r*6+c (GDD §4.3).
    expect(s.grid.cells[2 * 6 + 0]).toBe('table');
    expect(s.grid.cells[1 * 6 + 3]).toBe('stool');
    expect(s.grid.cells[2 * 6 + 3]).toBe('plant');
    expect(s.grid.cells.filter(Boolean)).toHaveLength(3);
  });

  test('14. hiring a Cashier costs 12 shifts of wages and fills a team slot', async ({ page }) => {
    await boot(page, { xp: xpForLevel(5), coins: 500, tier: 1, grid: corner() });
    await openDock(page, 'team');
    await expect(page.locator('#teamBadge')).toHaveText('1/3');

    await page.locator('#sheetBody [data-h="cashier"]').click();

    await expect(page.locator('#toast')).toHaveText('Cashier joined the team!');
    const s = await state(page);
    expect(s.staff.cashier).toBe(1);
    expect(s.coins).toBe(500 - 15 * 12);
    await expect(page.locator('#teamBadge')).toHaveText('2/3');
    await expect(page.locator('#sheetBody [data-h="cashier"]')).toHaveText('Hired');
  });
});

test.describe('rewards and social', () => {
  test('15. a receipt code gives 2-hour double earnings, and only once', async ({ page }) => {
    await boot(page);
    await openDock(page, 'rewards');
    await page.locator('#rcIn').fill('AFC-1234');
    await page.locator('#rcF button[type="submit"]').click();
    await page.locator('#bD').click();

    await expect(page.locator('#toast')).toHaveText('Double earnings for 2 hours!');
    const s = await state(page);
    const left = s.boostUntil - (await page.evaluate(() => Date.now()));
    expect(left).toBeGreaterThan(119 * 60_000);
    expect(left).toBeLessThanOrEqual(120 * 60_000);
    await expect(page.locator('#hLive')).toContainText('2× earnings');

    await page.locator('#rcIn').fill('AFC-1234');
    await page.locator('#rcF button[type="submit"]').click();
    await expect(page.locator('#toast')).toHaveText('That code was already used.');
  });

  test('16. the Golden Espresso Machine perk adds 15 comfort', async ({ page }) => {
    await boot(page);
    const comfort = page.locator('#hChips [title="Comfort points"]');
    await expect(comfort).toHaveText('7'); // table 2 + stool 1 + plant 4

    await openDock(page, 'rewards');
    await page.locator('#rcIn').fill('AFC-GOLD');
    await page.locator('#rcF button[type="submit"]').click();
    await page.locator('#bG').click();

    await expect(page.locator('#toast')).toHaveText(
      'The Golden Espresso Machine is on your counter!',
    );
    expect((await state(page)).golden).toBe(true);
    await expect(comfort).toHaveText('22');
  });

  test('17. visiting a shop and liking it gives 15 coins, once per shop', async ({ page }) => {
    await boot(page);
    await openDock(page, 'rewards');
    const first = page.locator('#sheetBody [data-visit]').first();
    const owner = (await first.getAttribute('data-visit')) ?? '';
    await first.click();

    await expect(page.locator('#mbox h2')).toContainText(owner);
    await expect(page.locator('#mbox svg[aria-label^="Floor plan"]')).toBeVisible();
    await page.locator('#like').click();

    await expect(page.locator('#toast')).toHaveText(`You liked ${owner}'s shop: +15 coins`);
    const s = await state(page);
    expect(s.coins).toBe(165);
    expect(s.likes).toEqual([owner]);

    await first.click();
    await expect(page.locator('#like')).toBeDisabled();
    await expect(page.locator('#like')).toHaveText('Liked');
  });

  test('18. the Story sheet shows the chapters and renames the shop', async ({ page }) => {
    await boot(page);
    await page.locator('#hLvBtn').click();

    await expect(page.locator('#sheetTitle')).toHaveText('Your story');
    await expect(page.locator('#sheetBody .ch')).toHaveCount(4);
    await expect(page.locator('#sheetBody .ch.now')).toContainText('Act I: The Solo Hustle');
    await expect(page.locator('#sheetBody .ch.lock')).toHaveCount(2);

    await page.locator('#nmIn').fill('Corner Test Café');
    await page.locator('#nmF button[type="submit"]').click();
    await expect(page.locator('#hName')).toHaveText('Corner Test Café');

    await page.reload();
    await expect(page.locator('#hName')).toHaveText('Corner Test Café');
  });
});

/** The starting items after an expansion to the 6×6 Corner Café. */
function corner(): { n: number; cells: string[] } {
  const cells: string[] = Array.from({ length: 36 }, () => '');
  cells[2 * 6 + 0] = 'table';
  cells[1 * 6 + 3] = 'stool';
  cells[2 * 6 + 3] = 'plant';
  return { n: 6, cells };
}
