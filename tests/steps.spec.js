const { test, expect } = require('@playwright/test');
const { openApp, savedEntries, waitForSave } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: '+ New entry' }).click();
  await page.locator('#f-name').fill('Ginger tea');
});

const method = (page) => page.locator('#f-steps');
const caretTo = (page, find) =>
  method(page).evaluate((box, find) => {
    const at = find === 'end' ? box.value.length : box.value.indexOf(find) + find.length;
    box.setSelectionRange(at, at);
  }, find);

test('steps are numbered as you type', async ({ page }) => {
  await method(page).click();
  await expect(method(page)).toHaveValue('1. ');
  await page.keyboard.type('Slice ginger');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Simmer 1.5 litres of water');
  await expect(method(page)).toHaveValue('1. Slice ginger\n2. Simmer 1.5 litres of water');
});

test('inserting a step renumbers the ones after it', async ({ page }) => {
  await method(page).click();
  await page.keyboard.type('Slice ginger');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Strain');
  await caretTo(page, 'Slice ginger');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Simmer');
  await expect(method(page)).toHaveValue('1. Slice ginger\n2. Simmer\n3. Strain');
});

test('backspace after a number joins the step to the one above', async ({ page }) => {
  await method(page).click();
  await page.keyboard.type('Slice ginger and ');
  await page.keyboard.press('Enter');
  await page.keyboard.type('dates');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Simmer');
  await caretTo(page, '2. ');
  await page.keyboard.press('Backspace');
  await expect(method(page)).toHaveValue('1. Slice ginger and dates\n2. Simmer');
});

test('Return on an empty step ends the list', async ({ page }) => {
  await method(page).click();
  await page.keyboard.type('Slice ginger');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(method(page)).toHaveValue('1. Slice ginger\n');
});

test('pasted lines are numbered, and saved without numbers', async ({ page }) => {
  await method(page).click();
  await method(page).fill('');
  await page.keyboard.insertText('Boil water\nAdd leaves\n\nSteep 5 min');
  await expect(method(page)).toHaveValue('1. Boil water\n2. Add leaves\n\n3. Steep 5 min');

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#view .steps li')).toHaveText([
    'Boil water',
    'Add leaves',
    'Steep 5 min',
  ]);
  await waitForSave(page);
  expect((await savedEntries(page))[0].steps).toBe('Boil water\nAdd leaves\nSteep 5 min');

  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(method(page)).toHaveValue('1. Boil water\n2. Add leaves\n3. Steep 5 min');
});
