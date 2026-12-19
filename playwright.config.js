const { defineConfig, devices } = require('@playwright/test');

/* The interface is plain HTML, so the tests open app/index.html straight from disk.
   Outside the Mac app it saves to localStorage, which each test starts empty. */
module.exports = defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1240, height: 860 },
    trace: 'off',
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
});
