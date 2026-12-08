// Device and browser checks for crankit-game.com (npm test). Every test runs in each project below:
// desktop Chrome, Edge, Firefox and Safari (WebKit), an iPad, an iPhone and an Android phone.
// By default it builds the site and serves dist/ locally; set BASE (like https://crankit-game.com) to check a live site.
import { defineConfig, devices } from '@playwright/test';

const BASE = process.env.BASE;
const CI = !!process.env.CI;
const DESKTOP = { viewport: { width: 1440, height: 900 } };
// Chrome and Edge are the real browsers on GitHub's runners; locally they fall back to Playwright's Chromium.
const channel = name => (process.env.BRANDED_BROWSERS ? { channel: name } : {});

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: BASE || 'http://localhost:8123', trace: 'off', screenshot: 'only-on-failure' },
  webServer: BASE ? undefined : {
    command: 'node build.mjs && node tests/serve.mjs',
    url: 'http://localhost:8123/',
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], ...DESKTOP, ...channel('chrome') } },
    { name: 'desktop-edge', use: { ...devices['Desktop Edge'], ...DESKTOP, ...channel('msedge') } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], ...DESKTOP } },
    { name: 'desktop-safari', use: { ...devices['Desktop Safari'], ...DESKTOP } },
    { name: 'tablet-ipad', use: { ...devices['iPad (gen 7)'] } },
    { name: 'phone-iphone', use: { ...devices['iPhone 13'] } },
    { name: 'phone-android', use: { ...devices['Pixel 7'] } },
  ],
});
