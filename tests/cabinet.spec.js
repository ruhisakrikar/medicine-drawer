const { test, expect } = require('@playwright/test');
const { SAMPLE_ENTRIES, openApp, savedEntries, waitForSave } = require('./helpers');

const drawers = (page) => page.locator('#drawers .dr[data-open]');

test('an empty cabinet invites the first entry', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#capL')).toHaveText('An empty cabinet. Click any drawer to fill it.');
  await expect(drawers(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: '+ add a new entry' })).toBeVisible();
});

test('adding an entry saves it and opens it', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Ginger tea');
  await page.getByLabel('Recipe').check();
  await page.locator('#f-ingr').fill('3 slices ginger\n1 cup water');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.locator('#vTitle')).toHaveText('Ginger tea');
  await waitForSave(page);
  const [saved] = await savedEntries(page);
  expect(saved).toMatchObject({
    name: 'Ginger tea',
    kind: 'recipe',
    ingr: '3 slices ginger\n1 cup water',
  });
});

test('saving without a name shows an error on the field', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#nameErr')).toBeVisible();
  await expect(page.locator('#f-name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#f-name')).toBeFocused();
});

test('kind tabs show only drawers of that kind', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await expect(drawers(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Recipes' }).click();
  await expect(drawers(page)).toHaveText([/Ginger and red date tea/]);
  await page.getByRole('button', { name: 'Practices' }).click();
  await expect(drawers(page)).toHaveText([/Evening foot soak/]);
  await expect(page.locator('#capL')).toHaveText('1 of 3 drawers');
});

test('"helps with", season and search filters combine', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-help="Sleep"]').click();
  await expect(drawers(page)).toHaveText([/Evening foot soak/]);
  await page.locator('[data-help="Sleep"]').click();

  await page.locator('[data-seas="summer"]').click();
  await expect(drawers(page)).toHaveText([/Chrysanthemum goji tea/]);
  await page.getByRole('button', { name: 'Clear filters' }).click();

  await page.getByLabel('Search entries').fill('goji berries');
  await expect(drawers(page)).toHaveCount(2); /* in a recipe's log, and in a remedy's ingredients */
});

test('ingredient filter is searchable, multi-select and alphabetical', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('#ingBtn').click();
  const names = await page
    .locator('#ingList [data-ingc]')
    .evaluateAll((boxes) => boxes.map((b) => b.dataset.ingc));
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  expect(names).toEqual(expect.arrayContaining(['ginger', 'red dates', 'mugwort']));

  await page.locator('#ingQ').fill('red');
  await expect(page.locator('#ingList label')).toHaveText([/red dates/]);
  await page.locator('[data-ingc="red dates"]').check();
  await expect(drawers(page)).toHaveCount(2);

  await page.locator('#ingQ').fill('ginger');
  await page.locator('[data-ingc="ginger"]').check();
  await expect(drawers(page)).toHaveText([/Ginger and red date tea/]);
  await expect(page.locator('#ingLbl')).toHaveText('2 ingredients');
});

test('pausing an entry marks it and moves it after the ones in use', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="ginger-tea"]').first().click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('#view .kind')).toContainText('Paused');
  await page.keyboard.press('Escape');
  await expect(drawers(page).last()).toContainText('Paused');
});

test('notes are added to the log and can be deleted', async ({ page }) => {
  await openApp(page, { entries: SAMPLE_ENTRIES });
  await page.locator('[data-open="foot-soak"]').first().click();
  await page.getByLabel('Add a dated note').fill('Slept better');
  await page.keyboard.press('Enter');
  await expect(page.locator('#view .notes li')).toHaveCount(1);
  await expect(page.locator('#view .notes')).toContainText('Slept better');
  await expect(page.locator('#notesAll')).toContainText('Slept better');

  await page.getByRole('button', { name: /^Delete note from/ }).click();
  await expect(page.locator('#view .notes')).toHaveCount(0);
});
