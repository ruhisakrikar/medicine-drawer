const { test, expect } = require('@playwright/test');
const { SAMPLE_ENTRIES, openApp, savedDrafts, waitForSave } = require('./helpers');

test('typing in the form saves a draft', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Chrysanthemum tea');
  await page.getByLabel('Recipe').check();
  await expect
    .poll(async () => Object.values(await savedDrafts(page)).map((d) => [d.data.name, d.data.kind]))
    .toEqual([['Chrysanthemum tea', 'recipe']]);
  await expect(page.locator('#dSave')).toHaveText('Draft saved');
});

test('a saved draft is offered when the app opens, and restores every field', async ({ page }) => {
  const data = {
    kind: 'recipe',
    name: 'Chrysanthemum tea',
    ingr: '5 chrysanthemum flowers',
    steps: 'Steep 5 min',
    helps: ['Sleep'],
    seasons: ['summer'],
  };
  await openApp(page, { drafts: { 'new:abc': { data, id: null, ts: Date.now() } } });

  await expect(page.locator('#drafts')).toContainText('Chrysanthemum tea');
  await page.locator('[data-draft]').click();
  await expect(page.locator('#f-name')).toHaveValue('Chrysanthemum tea');
  await expect(page.getByLabel('Recipe')).toBeChecked();
  await expect(page.locator('#f-ingr')).toHaveValue('5 chrysanthemum flowers');
  await expect(page.locator('#f-steps')).toHaveValue('1. Steep 5 min');
  await expect(page.locator('#h-0')).toBeChecked();
  await expect(page.locator('#s-summer')).toBeChecked();
  await expect(page.locator('#dBan')).toContainText('Picked up your unsaved draft');
});

test('a save still waiting when the window closes is written straight away', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Chrysanthemum tea');
  /* fire the close event before the delayed save runs, then read storage at once */
  const names = await page.evaluate(() => {
    dispatchEvent(new Event('pagehide'));
    const drafts = JSON.parse(localStorage.getItem('medicine-drawer-v1-drafts') || '{}');
    return Object.values(drafts).map((d) => d.data.name);
  });
  expect(names).toEqual(['Chrysanthemum tea']);
});

test('closing the form keeps the draft and says so', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Moxa');
  await expect(page.getByRole('button', { name: 'Keep as draft' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tmsg')).toHaveText(/Kept as a draft/);
  await expect(page.locator('#drafts')).toContainText('Moxa');
});

test('saving an entry removes its draft', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Moxa');
  await page.getByRole('button', { name: 'Save' }).click();
  await waitForSave(page);
  expect(await savedDrafts(page)).toEqual({});
  await expect(page.locator('#drafts')).toBeHidden();
});

test('opening the form without changing anything leaves no draft', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="ginger-tea"]').first().click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.locator('#f-dose').fill('2 cups');
  await page.locator('#f-dose').fill('1 cup');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await waitForSave(page);
  expect(await savedDrafts(page)).toEqual({});
});

test('unsaved edits to an entry are offered back on the entry', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="ginger-tea"]').first().click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.locator('#f-dose').fill('2 cups');
  await page.getByRole('button', { name: 'Keep as draft' }).click();

  await expect(page.locator('#view .dnote')).toContainText('unsaved edits');
  await page.getByRole('button', { name: 'Continue editing' }).click();
  await expect(page.locator('#f-dose')).toHaveValue('2 cups');
});

test('a discarded draft can be brought back with Undo', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Moxa');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await expect(page.locator('#drafts')).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('#drafts')).toContainText('Moxa');
});

test('a draft whose entry was deleted carries on as a new entry', async ({ page }) => {
  await openApp(page, {
    entries: SAMPLE_ENTRIES,
    drafts: {
      gone: {
        data: { name: 'Old tea', dose: '3 cups', helps: [], seasons: [] },
        id: 'gone',
        ts: Date.now(),
      },
    },
  });
  await expect(page.locator('#drafts')).toContainText('new');
  await page.locator('[data-draft="gone"]').click();
  await expect(page.locator('#fTitle')).toHaveText('Add a drawer');
  await expect(page.locator('#f-dose')).toHaveValue('3 cups');
});

test('in the Mac app, a waiting save is written synchronously as the window closes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__saves = [];
    window.store = {
      load: async () => ({ items: [] }),
      save: async () => window.__saves.push('async'),
      saveSync: (data) => window.__saves.push(['sync', data]),
      platform: 'darwin',
    };
  });
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Moxa');
  await page.evaluate(() => dispatchEvent(new Event('beforeunload')));
  const [kind, data] = (await page.evaluate(() => window.__saves)).at(-1);
  expect(kind).toBe('sync');
  expect(Object.values(data.drafts).map((d) => d.data.name)).toEqual(['Moxa']);
});
