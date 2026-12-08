import { chromium } from '@playwright/test';
import 'dotenv/config';
const BASE = process.env.BASE_URL;
const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
await p.goto(BASE + '/login'); await p.fill('input[name=username]', process.env.PERF_USER); await p.fill('#password', process.env.PERF_PASS);
await Promise.all([p.waitForLoadState('networkidle'), p.click('button:has-text("Sign In")')]);
const t0 = Date.now();
for (const path of ['/designations', '/home', '/designations', '/incident', '/purchase-order']) {
  const r = await p.goto(BASE + path, { waitUntil: 'domcontentloaded' });
  console.log(`+${Math.round((Date.now()-t0)/1000)}s ${path} -> ${p.url().replace(BASE,'')} | ${await p.title()}`);
}
await b.close();
