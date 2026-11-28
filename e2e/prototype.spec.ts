import { expect, test } from '@playwright/test';

// RFC §10 step 1: lock the prototype's behaviour before refactoring.
// Start with a smoke check, then port the 18 prototype checks here one by one:
// open, serve right and wrong, pause via sheet, resume, close, place item, expand, hire,
// receipt perk, visit and Like, story.
//
// Tip (RFC §9.3): headless full-page screenshots can show a black canvas; capture the canvas
// with toDataURL, using preserveDrawingBuffer in test builds only.

test('prototype opens without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto('/');
  await expect(page).toHaveTitle(/Afecto: Brew & Bond/);
  await expect(page.locator('canvas').first()).toBeVisible();
  expect(errors).toEqual([]);
});
