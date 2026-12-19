const path = require('path');
const { pathToFileURL } = require('url');

const APP_URL = pathToFileURL(path.join(__dirname, '..', 'app', 'index.html')).href;
const STORAGE_KEY = 'medicine-drawer-v1';

const SAMPLE_ENTRIES = [
  {
    id: 'ginger-tea',
    kind: 'recipe',
    name: 'Ginger and red date tea',
    zh: '姜枣茶',
    purpose: 'Warming the stomach',
    helps: ['Digestion', 'Cycle'],
    seasons: ['winter'],
    timing: 'morning',
    status: 'active',
    dose: '1 cup',
    ingr: '3 slices fresh ginger\n5 red dates, pitted\n1 tbsp brown sugar',
    steps: 'Simmer ginger and dates for 20 min\nStir in sugar off the heat',
    log: [{ d: '2026-12-01', t: 'Added goji berries', ts: 1 }],
    created: 1,
    updated: 3,
  },
  {
    id: 'foot-soak',
    kind: 'practice',
    name: 'Evening foot soak',
    helps: ['Sleep'],
    seasons: ['autumn', 'winter'],
    timing: 'evening',
    status: 'active',
    ingr: 'hot water\n1 handful mugwort',
    steps: 'Soak feet for 15 min',
    created: 1,
    updated: 2,
  },
  {
    id: 'goji-tea',
    kind: 'remedy',
    name: 'Chrysanthemum goji tea',
    helps: ['Energy'],
    seasons: ['summer'],
    status: 'resting',
    ingr: '5 chrysanthemum flowers\n1 tsp goji berries\n2 red dates',
    created: 1,
    updated: 1,
  },
];

/* Opens the app with the given saved data. Data is seeded once per test, so
   reloading the page shows what the app itself saved. */
async function openApp(page, { entries = [], drafts = {} } = {}) {
  await page.addInitScript(
    ({ key, entries, drafts }) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem(key, JSON.stringify(entries));
      localStorage.setItem(`${key}-drafts`, JSON.stringify(drafts));
      sessionStorage.setItem('seeded', '1');
    },
    { key: STORAGE_KEY, entries, drafts },
  );
  await page.goto(APP_URL);
  await page.locator('#capL').filter({ hasText: /\S/ }).waitFor();
}

const savedEntries = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), STORAGE_KEY);
const savedDrafts = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(`${key}-drafts`) || '{}'), STORAGE_KEY);

/* saves are debounced; wait until the browser copy has caught up */
const waitForSave = (page) => page.waitForTimeout(250);

module.exports = { APP_URL, SAMPLE_ENTRIES, openApp, savedEntries, savedDrafts, waitForSave };
