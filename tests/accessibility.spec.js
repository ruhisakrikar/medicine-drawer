const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { SAMPLE_ENTRIES, openApp } = require('./helpers');

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/* axe injects its script, which the app's Content Security Policy would block */
test.use({ bypassCSP: true });

async function expectNoViolations(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary).toEqual([]);
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('main page meets WCAG 2.2 AA', async ({ page }) => {
      await openApp(page, {
        entries: SAMPLE_ENTRIES,
        drafts: {
          'new:x': {
            data: { name: 'Half-done broth', helps: [], seasons: [] },
            id: null,
            ts: Date.now(),
          },
        },
      });
      await page.locator('[data-help="Sleep"]').click();
      await expectNoViolations(page);
    });

    test('an open entry meets WCAG 2.2 AA', async ({ page }) => {
      await openApp(page, { entries: SAMPLE_ENTRIES });
      await page.locator('[data-open="ginger-tea"]').first().click();
      await expectNoViolations(page);
    });

    test('the form, showing an error, meets WCAG 2.2 AA', async ({ page }) => {
      await openApp(page);
      await page.getByRole('button', { name: '+ New entry' }).click();
      await page.getByRole('button', { name: 'Save' }).click();
      await expectNoViolations(page);
    });
  });
}

test('the first Tab reaches a skip link to the drawers', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to drawers' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#drawers')).toBeFocused();
});

test('an open entry is a labelled modal that returns focus when closed', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  const drawer = page.locator('#drawers [data-open="ginger-tea"]');
  await drawer.focus();
  await page.keyboard.press('Enter');

  const sheet = page.getByRole('dialog', { name: 'Ginger and red date tea' });
  await expect(sheet).toBeVisible();
  await expect(page.locator('#vTitle')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(drawer).toBeFocused();
});

test('screen readers hear what each drawer is', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await expect(
    page.getByRole('button', { name: /^Evening foot soak\s*, practice$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Chrysanthemum goji tea\s*, remedy, paused$/ }),
  ).toBeVisible();
  /* only one empty drawer is reachable; the rest are decoration */
  await expect(page.getByRole('button', { name: '+ add a new entry' })).toHaveCount(1);
});

test('the page reflows at 320px wide without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openApp(page, { entries: SAMPLE_ENTRIES });
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflows).toBe(false);
});
