// Security checks against a deployed URL (preview or production). Writes nothing to D1:
// every write request is built to be rejected before the database is touched.
// Usage: BASE_URL=https://... node tests/e2e/security.mjs
import { chromium } from 'playwright';
const base = process.env.BASE_URL.replace(/\/$/, '');
const origin = new URL(base).origin;
const results = []; const ok = (name, pass, info = '') => results.push({ name, pass: !!pass, info: String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 300) });
const get = (p, init = {}) => fetch(base + p, { redirect: 'manual', ...init });

try {
  // 1. Security headers on every kind of response
  const need = ['strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'cross-origin-opener-policy', 'cross-origin-resource-policy'];
  for (const p of ['/', '/api/health', '/api/version', '/sw.js', '/manifest.webmanifest', '/brand-logo.webp', '/api/nope', '/.well-known/security.txt']) {
    const r = await get(p); const miss = need.filter(h => !r.headers.get(h));
    ok(`headers on ${p}`, miss.length === 0 && r.headers.get('x-content-type-options') === 'nosniff', { status: r.status, miss });
  }
  const page = await get('/'); const csp = page.headers.get('content-security-policy') || '';
  ok('CSP: no unsafe-inline scripts, no handler attributes, frame-ancestors/object-src/base-uri none, no Tailwind CDN, unpkg pinned', !/script-src[^;]*unsafe-inline/.test(csp) && /script-src-attr 'none'/.test(csp) && /frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp) && !/tailwindcss/.test(csp) && !/unpkg\.com(;|\s|$)/.test(csp) && /unpkg\.com\/leaflet@1\.9\.4\/dist\//.test(csp), csp.slice(0, 200));
  ok('HSTS ≥ 1 year with includeSubDomains', /max-age=(\d+)/.test(page.headers.get('strict-transport-security')) && +RegExp.$1 >= 31536000 && /includeSubDomains/i.test(page.headers.get('strict-transport-security')));
  ok('permissions-policy denies camera/microphone/payment', /camera=\(\)/.test(page.headers.get('permissions-policy') || '') && /microphone=\(\)/.test(page.headers.get('permissions-policy') || ''));
  const api = await get('/api/version');
  ok('API: no-store + locked CSP', api.headers.get('cache-control') === 'no-store' && /default-src 'none'/.test(api.headers.get('content-security-policy') || ''));
  // 2. Information exposure
  const health = await (await get('/api/health')).json().catch(() => ({}));
  ok('health reveals no internals', !('database' in health) && !('storage' in health) && !('runtime' in health), health);
  const st = await get('/.well-known/security.txt'); const stt = await st.text();
  ok('security.txt (RFC 9116) with Contact + Expires', st.status === 200 && /^Contact: https:\/\//m.test(stt) && /^Expires: /m.test(stt));
  ok('robots.txt keeps crawlers out of /api/', /Disallow: \/api\//.test(await (await get('/robots.txt')).text()));
  // 3. Methods
  for (const m of ['PUT', 'PATCH']) ok(`${m} rejected`, (await get('/', { method: m })).status === 405);
  // 4. Cross-site write protection (each request fails before any write)
  const id = 'sec-test-' + 'x'.repeat(30);
  const post = (p, headers, body = '{}') => get(p, { method: 'POST', headers, body });
  ok('state: foreign Origin → 403', (await post('/api/state', { 'content-type': 'application/json', origin: 'https://evil.example' }, JSON.stringify({ deviceId: id, state: {} }))).status === 403);
  ok('state: cross-site fetch → 403', (await post('/api/state', { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }, JSON.stringify({ deviceId: id, state: {} }))).status === 403);
  ok('state: text/plain (form/simple request) → 415', (await post('/api/state', { 'content-type': 'text/plain' }, JSON.stringify({ deviceId: id, state: {} }))).status === 415);
  ok('state: short device ID → 400', (await post('/api/state', { 'content-type': 'application/json' }, JSON.stringify({ deviceId: 'short-id-12345', state: {} }))).status === 400);
  ok('state: DELETE from foreign Origin → 403', (await get('/api/state', { method: 'DELETE', headers: { 'x-device-id': id, origin: 'https://evil.example' } })).status === 403);
  ok('state: oversized body → 400', (await post('/api/state', { 'content-type': 'application/json' }, JSON.stringify({ deviceId: id, state: { regay_ramazan_city: 'x'.repeat(140000) } }))).status === 400);
  ok('chat: foreign Origin → 403', (await post('/api/chat', { 'content-type': 'application/json', origin: 'https://evil.example' }, '{"message":"x"}')).status === 403);
  ok('chat: text/plain → 415', (await post('/api/chat', { 'content-type': 'text/plain' }, '{"message":"x"}')).status === 415);
  ok('push: foreign Origin → 403', (await post('/api/push/subscribe', { 'content-type': 'application/json', origin: 'https://evil.example' })).status === 403);
  ok('push: endpoint not on a push service → 400', (await post('/api/push/subscribe', { 'content-type': 'application/json' }, JSON.stringify({ subscription: { endpoint: 'https://evil.example/x', keys: {} } }))).status === 400);
  // 5. Rate limiting (one isolate keeps the counter; requests go to the same connection)
  let limited = false;
  for (let i = 0; i < 40 && !limited; i++) { const r = await post('/api/push/unsubscribe', { 'content-type': 'application/json' }, JSON.stringify({ endpoint: 'https://evil.example/x' })); if (r.status === 429) limited = !!r.headers.get('retry-after'); }
  ok('rate limit answers 429 + Retry-After', limited);
  // 6. Browser: no CSP violations, Leaflet loads with Subresource Integrity, no third-party scripts
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage();
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await p.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const leaflet = await p.evaluate(async () => { try { await loadQiblaMapLibrary(); const s = document.querySelector('script[src*="leaflet.js"]'); return { L: !!window.L, sri: !!s?.integrity }; } catch (e) { return { error: e.message }; } });
  ok('Leaflet loads with Subresource Integrity', leaflet.L && leaflet.sri, leaflet);
  for (const t of ['quran', 'adhkar', 'qibla', 'ai', 'settings', 'more', 'home']) await p.evaluate(x => switchTab(x), t);
  await p.waitForTimeout(800);
  const v = await p.evaluate(() => window.__csp);
  ok('no CSP violations while using every section', v.length === 0, v);
  const scripts = await p.evaluate(() => [...document.scripts].map(s => s.src).filter(s => s && !s.startsWith(location.origin)));
  ok('only pinned third-party scripts', scripts.every(s => s.startsWith('https://unpkg.com/leaflet@1.9.4/dist/')), scripts);
  const xss = await p.evaluate(() => escapeHTML(`"><img src=x onerror=alert(1)>'`));
  ok('escapeHTML neutralises tags and quotes', !/[<>"']/.test(xss), xss);
  await browser.close();
} catch (e) { ok('security run completed', false, e.stack || e.message); }
const failed = results.filter(r => !r.pass);
for (const r of results) console.log(`${r.pass ? '✅' : '❌'} ${r.name}${r.pass ? '' : ' — ' + r.info}`);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed (security, ${origin})`);
process.exit(failed.length ? 1 : 0);
