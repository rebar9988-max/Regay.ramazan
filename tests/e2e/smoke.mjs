// Mobile smoke test against a deployed URL (preview or production). Real network for
// Aladhan / alquran.cloud / OSM; /api/state writes are blocked so no data is written to D1.
// Usage: BASE_URL=https://... EXPECT_SHA=<sha> node tests/e2e/smoke.mjs
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const base = process.env.BASE_URL.replace(/\/$/, ''), sha = process.env.EXPECT_SHA || '';
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info).slice(0, 300) }); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ckb', timezoneId: 'Europe/Berlin', geolocation: { latitude: 50.9375, longitude: 6.9603, accuracy: 20 }, permissions: ['geolocation'] });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
try {
  const v = await (await page.request.get(base + '/api/version')).json();
  ok('version sha', !sha || v.sha === sha, v.sha);
  const res = await page.goto(base + '/', { waitUntil: 'load' });
  const h = res.headers();
  ok('html 200 + CSP', res.status() === 200 && /frame-ancestors/.test(h['content-security-policy'] || ''), res.status());
  await page.waitForFunction(() => document.querySelector('#prayer-list-container > div'), null, { timeout: 15000 });
  ok('tailwind static css loaded', await page.evaluate(() => !!document.getElementById('tw') && !document.querySelector('script[src*="cdn.tailwindcss.com"]') && getComputedStyle(document.getElementById('section-quran')).display === 'none'));
  ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await page.evaluate(() => document.documentElement.scrollWidth + '/' + innerWidth));
  // Prayer times: Erbil (default) must use Asia/Baghdad and match the offline engine within 2 minutes.
  await page.waitForFunction(() => typeof state !== 'undefined' && state.times?.source === 'aladhan', null, { timeout: 15000 }).catch(() => {});
  const pt = await page.evaluate(() => { const t = state.times; const loc = RRPrayer.computeForZone(36.1911, 44.0092, t.day, 'Asia/Baghdad', state.method, state.asrSchool, false); const diff = Math.max(...['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(k => Math.abs(t.today[k] - loc[k]) / 60000)); return { src: t.source, zone: getActiveZone(), diff, list: getActiveTimes() }; });
  ok('erbil times (Aladhan vs engine ≤2 min, Asia/Baghdad)', pt.src === 'aladhan' && pt.zone === 'Asia/Baghdad' && pt.diff <= 2, JSON.stringify(pt));
  ok('zone note shown for remote city', await page.evaluate(() => !document.getElementById('zone-note').classList.contains('hidden')));
  // GPS: no automatic prompt; explicit detect switches to the device location + device zone.
  ok('no GPS auto start on first load', await page.evaluate(() => state.city !== 'custom'));
  await page.evaluate(() => { openCityModal(); detectUserLocation(); });
  await page.waitForFunction(() => state.city === 'custom' && state.customCity?.gps, null, { timeout: 20000 });
  const gps = await page.evaluate(() => ({ zone: getActiveZone(), lat: state.customCity.lat, next: document.getElementById('next-prayer-label').textContent }));
  ok('GPS location uses device zone', gps.zone === 'Europe/Berlin' && Math.abs(gps.lat - 50.9375) < 0.01, JSON.stringify(gps));
  // Monthly table
  await page.evaluate(() => openMonthlyModal()); await page.waitForSelector('#monthly-today-row', { timeout: 15000 });
  ok('monthly table', await page.$$eval('#monthly-table-wrapper tbody tr', r => r.length) >= 28);
  await page.evaluate(() => closeMonthlyModal());
  // Quran reader (real API)
  await page.evaluate(() => openQuranReader({ surah: 112 }));
  await page.waitForSelector('#ayah-112-4', { timeout: 20000 });
  const q = await page.evaluate(() => ({ n: document.querySelectorAll('#reader-body .rr-ayah').length, ku: document.querySelectorAll('#reader-body .rr-ayah-ku').length, first: document.querySelector('#ayah-112-1 .rr-ayah-ar').textContent.trim().slice(0, 20), bism: !!document.querySelector('.rr-reader-bismillah') }));
  ok('quran reader surah 112 (4 ayahs, Kurdish, bismillah header)', q.n === 4 && q.ku === 4 && q.bism && !q.first.startsWith('بِسْمِ'), JSON.stringify(q));
  await page.evaluate(() => markLastRead(112, 2, 30)); await page.evaluate(() => closeQuranReader());
  ok('continue reading bookmark', /ئایەتی 2/.test(await page.textContent('#continue-reading-text')));
  // Daily reset of adhkar
  const reset = await page.evaluate(() => { incrementAdhkarItem(ADHKAR_DATA.morning[0].id, 3); localStorage.setItem(STORAGE_KEYS.ADHKAR_COUNTS, JSON.stringify({ _day: '2000-01-01', [ADHKAR_DATA.morning[0].id]: 1 })); state.adhkarCounts = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADHKAR_COUNTS)); renderAdhkarCards(); return JSON.stringify(state.adhkarCounts); });
  ok('adhkar daily reset', !reset.includes('m_kursi') && reset.includes('_day'), reset);
  // Offline: reload page with network off -> service worker shell + local engine
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('#prayer-list-container > div'), null, { timeout: 15000 }).catch(() => {});
  const off = await page.evaluate(() => ({ rows: document.querySelectorAll('#prayer-list-container > div').length, src: typeof state !== 'undefined' ? state.times?.source : 'no-state' })).catch(e => ({ err: e.message }));
  ok('offline reload shows times (local engine)', off.rows === 6 && off.src === 'local', JSON.stringify(off));
  await ctx.setOffline(false);
  await page.screenshot({ path: 'smoke-mobile.png', fullPage: false });
} catch (e) { ok('exception', false, e.stack || e.message); }
const realErrors = errors.filter(e => !/net::ERR_INTERNET_DISCONNECTED|Failed to load resource|ERR_FAILED/.test(e));
ok('no console/page errors (online)', realErrors.length === 0, realErrors.join(' || '));
await browser.close();
const pass = results.filter(r => r.pass).length, fail = results.length - pass;
const md = `### Mobile smoke test — ${base}\n\n**${pass} passed, ${fail} failed**\n\n| Check | Result | Info |\n|---|---|---|\n` + results.map(r => `| ${r.name} | ${r.pass ? '✅' : '❌'} | ${r.info.replace(/\|/g, '/').replace(/\n/g, ' ')} |`).join('\n') + '\n';
console.log(md); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
fs.writeFileSync('smoke-result.md', md);
process.exit(fail ? 1 : 0);
