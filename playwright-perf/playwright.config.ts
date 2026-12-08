import { defineConfig } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export default defineConfig({
  testDir: './tests',
  outputDir: './reports/test-results',
  // One test at a time: parallel runs would add load and distort timings.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  reporter: [['list'], ['html', { outputFolder: './reports/html', open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL,
    headless: true,
    viewport: { width: 1366, height: 768 },
  },
});
