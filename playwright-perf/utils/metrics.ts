import { Page } from '@playwright/test';

export interface PageMetrics {
  ttfb: number;
  fcp: number | null;
  lcp: number | null;
  cls: number;
  domContentLoaded: number;
  load: number;
  requests: number;
  transferKB: number;
  slowest: { url: string; ms: number }[];
}

// Must run BEFORE navigation so LCP/CLS observers see the whole page life.
export async function installObservers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__lcp = null;
    w.__cls = 0;
    new PerformanceObserver((l) => {
      const e = l.getEntries();
      w.__lcp = e[e.length - 1].startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

export async function collect(page: Page): Promise<PageMetrics> {
  // Give late LCP / layout shifts a moment to settle.
  await page.waitForTimeout(1000);
  return page.evaluate(() => {
    const w = window as any;
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const bytes = res.reduce((s, r) => s + (r.transferSize || 0), 0) + (nav.transferSize || 0);
    return {
      ttfb: Math.round(nav.responseStart),
      fcp: fcp ? Math.round(fcp.startTime) : null,
      lcp: w.__lcp !== null ? Math.round(w.__lcp) : null,
      cls: Math.round(w.__cls * 1000) / 1000,
      domContentLoaded: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      requests: res.length + 1,
      transferKB: Math.round(bytes / 1024),
      slowest: res
        .filter((r) => r.initiatorType === 'fetch' || r.initiatorType === 'xmlhttprequest')
        .map((r) => ({ url: r.name.replace(location.origin, ''), ms: Math.round(r.duration) }))
        .sort((a, b) => b.ms - a.ms)
        .slice(0, 3),
    };
  });
}

export function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}
