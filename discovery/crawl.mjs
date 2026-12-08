import { chromium } from '@playwright/test';
import 'dotenv/config';
const BASE = process.env.BASE_URL;
const b = await chromium.launch();
const ctx = await b.newContext();
const p = await ctx.newPage();
const calls = [];
let current = '';
p.on('response', async r => {
  const rq = r.request(); const t = rq.resourceType();
  if (['xhr','fetch','document'].includes(t)) calls.push({page: current, method: rq.method(), status: r.status(), type: t, url: r.url().replace(BASE,''), ms: Math.round(r.request().timing().responseEnd) });
});
current = 'login';
await p.goto(BASE + '/login', { waitUntil: 'networkidle' });
await p.fill('input[name=username]', process.env.PERF_USER);
await p.fill('#password', process.env.PERF_PASS);
await Promise.all([p.waitForLoadState('networkidle'), p.click('button:has-text("Sign In")')]);
console.log('after login url:', p.url(), '| title:', await p.title());
console.log('cookies:', (await ctx.cookies()).map(c => `${c.name}(httpOnly=${c.httpOnly})`).join(', '));
await p.screenshot({ path: 'discovery/home.png', fullPage: true });
const links = await p.$$eval('a[href]', as => [...new Set(as.map(a => a.getAttribute('href')))]);
const skip = /logout|signout|delete|remove|destroy|^#|^javascript|^mailto|^http(?!s?:\/\/mspl\.ai)/i;
const todo = links.filter(h => !skip.test(h)).slice(0, 40);
console.log('links found', links.length, 'visiting', todo.length);
const visited = [];
for (const h of todo) {
  const u = h.startsWith('http') ? h : new URL(h, BASE + '/').href;
  current = h;
  try { const r = await p.goto(u, { waitUntil: 'networkidle', timeout: 45000 }); visited.push(`${r.status()} ${h} -> "${await p.title()}"`); } catch (e) { visited.push(`ERR ${h} ${e.message.slice(0,60)}`); }
}
console.log('--- visited ---\n' + visited.join('\n'));
console.log('--- xhr/fetch/doc calls ---');
for (const c of calls) console.log(`${c.status} ${c.method} ${c.type} [${c.page}] ${c.url}`);
await b.close();
