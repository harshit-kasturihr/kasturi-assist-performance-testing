import { chromium } from '@playwright/test';
import 'dotenv/config';
const BASE = process.env.BASE_URL, MAX_MIN = 20, EVERY_S = 30;
const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
await p.goto(BASE + '/login'); await p.fill('input[name=username]', process.env.PERF_USER); await p.fill('#password', process.env.PERF_PASS);
await Promise.all([p.waitForLoadState('networkidle'), p.click('button:has-text("Sign In")')]);
const t0 = Date.now(); console.log('login ok at', new Date().toISOString());
while ((Date.now() - t0) / 60000 < MAX_MIN) {
  await new Promise(r => setTimeout(r, EVERY_S * 1000));
  await p.goto(BASE + '/home', { waitUntil: 'domcontentloaded' });
  const s = Math.round((Date.now() - t0) / 1000), alive = !p.url().includes('/login');
  console.log(`+${s}s alive=${alive} url=${p.url().replace(BASE, '')}`);
  if (!alive) { console.log(`SESSION EXPIRED after ~${s}s with activity every ${EVERY_S}s`); break; }
}
console.log('probe finished');
await b.close();
