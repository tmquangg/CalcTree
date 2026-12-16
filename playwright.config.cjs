const { defineConfig } = require('@playwright/test');
const fs = require('node:fs');
const { chromium } = require('@playwright/test');
const browserAvailable = fs.existsSync(chromium.executablePath());

module.exports = defineConfig({
  testDir: './e2e',
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173', browserName: 'chromium', headless: true },
  webServer: browserAvailable ? {
    command: '"C:\\Program Files\\nodejs\\npm.cmd" run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  } : undefined,
});
