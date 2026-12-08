import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { login } from '../utils/auth';
import { collect, installObservers, median, PageMetrics } from '../utils/metrics';

// Read-only pages only (plain GET). Add more as discovery confirms them.
const PAGES = [
  { name: 'Home', path: '/home' },
  { name: 'Employees', path: '/employee' },
  { name: 'Clients', path: '/client' },
  { name: 'Products', path: '/product' },
  { name: 'Vendors', path: '/vendor' },
  { name: 'Stores', path: '/store' },
  { name: 'Resolver Group', path: '/resolver-group' },
  { name: 'Designations', path: '/designations' },
  { name: 'Purchase Order', path: '/purchase-order' },
  { name: 'Incidents', path: '/incident' },
  { name: 'Service Requests', path: '/service-request' },
  { name: 'Assets', path: '/asset' },
  { name: 'Change Requests', path: '/change-request' },
];

const REPEATS = Number(process.env.REPEATS ?? 3);
// Targets from the strategy (Google "good" thresholds).
const T = { ttfb: 800, fcp: 1800, lcp: 2500, cls: 0.1 };

type Row = { page: string; mode: 'cold' | 'warm'; run: number } & PageMetrics;
const rows: Row[] = [];

for (const pg of PAGES) {
  test(`FE perf: ${pg.name}`, async ({ browser }) => {
    for (let run = 1; run <= REPEATS; run++) {
      // COLD: brand-new context = empty browser cache.
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await installObservers(page);
      await login(page);
      await page.goto(pg.path.startsWith('http') ? pg.path : `${process.env.BASE_URL}${pg.path}`, { waitUntil: 'load' });
      if (page.url().includes('/login')) throw new Error(`Session lost before measuring ${pg.path}`);
      rows.push({ page: pg.name, mode: 'cold', run, ...(await collect(page)) });

      // WARM: reload in the same context = cache populated.
      await page.reload({ waitUntil: 'load' });
      rows.push({ page: pg.name, mode: 'warm', run, ...(await collect(page)) });
      await ctx.close();
    }

    const cold = rows.filter((r) => r.page === pg.name && r.mode === 'cold');
    expect.soft(median(cold.map((r) => r.ttfb)), `${pg.name} TTFB`).toBeLessThan(T.ttfb);
    expect.soft(median(cold.map((r) => r.fcp ?? 0)), `${pg.name} FCP`).toBeLessThan(T.fcp);
    expect.soft(median(cold.map((r) => r.lcp ?? 0)), `${pg.name} LCP`).toBeLessThan(T.lcp);
    expect.soft(Math.max(...cold.map((r) => r.cls)), `${pg.name} CLS`).toBeLessThan(T.cls);
  });
}

test.afterAll(() => {
  const dir = path.resolve(__dirname, '../reports');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'fe-metrics.json'), JSON.stringify(rows, null, 2));

  const names = [...new Set(rows.map((r) => r.page))];
  const line = (s: string) => console.log(s);
  line(`\nMEDIAN of ${REPEATS} runs (ms)  [targets: TTFB<${T.ttfb} FCP<${T.fcp} LCP<${T.lcp} CLS<${T.cls}]`);
  line('Page'.padEnd(18) + 'mode  TTFB   FCP   LCP   CLS   load  reqs   KB');
  for (const n of names) {
    for (const mode of ['cold', 'warm'] as const) {
      const r = rows.filter((x) => x.page === n && x.mode === mode);
      if (!r.length) continue;
      const m = (k: keyof PageMetrics) => median(r.map((x) => Number(x[k] ?? 0)));
      line(
        n.padEnd(18) + mode.padEnd(6) + String(m('ttfb')).padStart(4) + String(m('fcp')).padStart(6) +
          String(m('lcp')).padStart(6) + (Math.max(...r.map((x) => x.cls)).toFixed(3)).padStart(7) +
          String(m('load')).padStart(6) + String(m('requests')).padStart(6) + String(m('transferKB')).padStart(6),
      );
    }
  }
});
