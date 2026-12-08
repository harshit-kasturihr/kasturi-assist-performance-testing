import { Page } from '@playwright/test';

// The UAT session lives only ~40s, so every measurement logs in fresh.
export async function login(page: Page): Promise<void> {
  const base = process.env.BASE_URL!;
  await page.goto(`${base}/login`);
  await page.fill('input[name=username]', process.env.PERF_USER!);
  await page.fill('#password', process.env.PERF_PASS!);
  await Promise.all([
    page.waitForURL(/\/home/, { timeout: 30_000 }),
    page.click('button:has-text("Sign In")'),
  ]);
}
