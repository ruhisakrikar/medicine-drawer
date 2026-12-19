const { test, expect } = require('@playwright/test');
const { SAMPLE_ENTRIES, openApp } = require('./helpers');

test('a deleted entry comes back with Undo', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="foot-soak"]').first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('#drawers [data-open="foot-soak"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#drawers [data-open="foot-soak"]')).toHaveCount(1);
});

test('Undo works for a note deleted inside an open entry, and refreshes it', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="ginger-tea"]').first().click();
  await page.getByRole('button', { name: /^Delete note from/ }).click();
  await expect(page.locator('#view .notes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#view .notes')).toContainText('Added goji berries');
});

test('the message stays while the pointer is on it', async ({ page }) => {
  await page.clock.install();
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="foot-soak"]').first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.locator('#toast').hover();
  await page.clock.runFor(20000);
  await expect(page.locator('#toast')).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(9000);
  await expect(page.locator('#toast')).toBeHidden();
});
