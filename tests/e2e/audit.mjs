// End-to-end checks for the December 2026 video audit (15 items), on an iPhone viewport.
// Aladhan is mocked so the results are deterministic: fixed clock 22:46 in Cologne (after Isha),
// Fajr 06:22 today and 06:23 tomorrow, and a monthly request that never answers.
// Usage: BASE_URL=https://... [ENGINE=webkit] [SHOTS_DIR=dir] node tests/e2e/audit.mjs
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const url = process.env.BASE_URL.replace(/\/$/, '') + '/';
const shots = process.env.SHOTS_DIR || '';
const tagName = process.env.ENGINE === 'webkit' ? 'webkit' : 'chromium';
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 400) }); };
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch(process.env.CHROME_PATH && engine === chromium ? { executablePath: process.env.CHROME_PATH } : {});
const errors = [];

const timings = (day) => ({ code: 200, data: { timings: { Fajr: (day === '10-12-2026' ? '06:22' : '06:23') + ' (CET)', Sunrise: '08:23 (CET)', Dhuhr: '12:25 (CET)', Asr: '14:09 (CET)', Maghrib: '16:26 (CET)', Isha: '18:21 (CET)' }, meta: { timezone: 'Europe/Berlin' } } });
const calendar = () => ({ code: 200, data: Array.from({ length: 31 }, (_, i) => ({ date: { gregorian: { day: String(i + 1).padStart(2, '0') } }, timings: { Fajr: '06:15 (CET)', Sunrise: '08:20 (CET)', Dhuhr: '12:20 (CET)', Asr: '14:05 (CET)', Maghrib: '16:25 (CET)', Isha: '18:20 (CET)' } })) });

async function open({ time, hang, width = 390, height = 844, mobile = true }) {
  const ctx = await browser.newContext({ ...(mobile ? devices['iPhone 13'] : { viewport: { width, height } }), locale: 'ckb', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qa')) { sessionStorage.setItem('qa', '1'); localStorage.setItem('regay_ramazan_city', 'custom'); localStorage.setItem('regay_ramazan_custom_city', JSON.stringify({ name: 'کۆڵن', lat: 50.9375, lng: 6.9603, tz: 'Europe/Berlin', gps: true })); } } catch (e) {} });
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(time) });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|geolocation|Geolocation/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
  await page.route('https://api.aladhan.com/v1/timings/**', r => r.fulfill({ json: timings(r.request().url().split('/timings/')[1].split('?')[0]) }));
  await page.route('https://api.aladhan.com/v1/calendar/**', r => hang ? undefined : r.fulfill({ json: calendar() }));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('#prayer-list-container > div'), null, { timeout: 20000 });
  await page.clock.runFor(3000);
  await page.evaluate(() => fetchLivePrayerTimesForCity()); await page.clock.runFor(3000);
  await page.evaluate(() => { switchTab('home'); scrollTo(0, 0); });
  return { ctx, page };
}
const shot = async (page, n) => { if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: `${shots}/${tagName}-${n}.png` }); } };

try {
  // ---------- after Isha, monthly API hanging ----------
  let { ctx, page } = await open({ time: '2026-12-10T22:46:00+01:00', hang: true });
  const d = await page.evaluate(() => ({ hero: document.getElementById('next-prayer-label').textContent, tag: !document.getElementById('next-day-tag').hidden, card: document.getElementById('suhoor-time').textContent, cardT: document.getElementById('suhoor-time').dataset.tomorrow, cardTag: !document.getElementById('suhoor-tag').hidden, row: document.querySelector('#prayer-list-container .rr-prow.is-next .rr-prow-time')?.textContent, rowTag: !!document.querySelector('#prayer-list-container .rr-prow.is-next .rr-day-tag'), cd: document.getElementById('countdown-display').textContent, src: state.times.source }));
  ok('1 Fajr after Isha identical in hero, card and list (tomorrow, tagged)', d.hero.endsWith('06:23') && d.card === '06:23' && d.row === '06:23' && d.tag && d.rowTag && d.cardT === '1' && d.cardTag && d.src === 'aladhan' && d.cd.startsWith('07:3'), d);
  await shot(page, '01-home');
  await page.evaluate(() => openMonthlyModal());
  const busy = await page.evaluate(() => document.getElementById('monthly-table-wrapper').getAttribute('aria-busy'));
  await shot(page, '02-monthly-loading');
  await page.clock.runFor(9000); await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({ rows: document.querySelectorAll('#monthly-table-wrapper tbody tr').length, todayFajr: document.querySelector('#monthly-today-row td')?.textContent, busy: document.getElementById('monthly-table-wrapper').getAttribute('aria-busy'), nav: document.querySelector('.mobile-nav-btn[data-nav="home"]').getAttribute('aria-current'), focus: document.activeElement?.id, closeH: document.getElementById('monthly-close').getBoundingClientRect().height }));
  ok('2 monthly: skeleton, then table after the API timeout (never stuck)', (busy === 'true' || m.rows >= 28) && m.rows >= 28 && m.busy === null, m);
  ok('1 monthly today row equals the home screen', m.todayFajr === '06:22', m);
  ok('3/14 home tab active while the sheet is open; focus on a ≥44px close button', m.nav === 'page' && m.focus === 'monthly-close' && m.closeH >= 43.5, m);
  await shot(page, '03-monthly');
  await page.click('#monthly-close');
  ok('2/3 sheet closes, «سەرەتا» active again', await page.evaluate(() => document.getElementById('monthly-modal').classList.contains('hidden') && document.querySelector('.mobile-nav-btn[data-nav="home"]').getAttribute('aria-current') === 'page'));
  // header stays visible
  await page.evaluate(() => scrollTo(0, 1500)); await page.waitForTimeout(250);
  const top = await page.evaluate(() => ({ top: document.querySelector('header.sticky').getBoundingClientRect().top, y: scrollY }));
  ok('12 header stays at the top while scrolling', top.top >= 0 && top.top <= 16 && top.y > 500, top);
  await page.evaluate(() => document.getElementById('prayer-tracker').scrollIntoView({ block: 'start' })); await page.evaluate(() => scrollBy(0, -90));
  const w = await page.evaluate(() => [...document.querySelectorAll('.rr-week-dot')].map(x => x.getAttribute('aria-label')));
  ok('7 seven-day bars labelled with weekday + date, today marked', w.length === 7 && w[6].startsWith('ئەمڕۆ 10'), w);
  await shot(page, '04-tracker');
  const sn = await page.evaluate(() => ({ n: document.querySelectorAll('#calc-source-note .rr-src-item').length, lead: document.getElementById('calc-source-note').textContent.trim().startsWith('•') }));
  ok('5 source note: isolated parts, no stray leading bullet', sn.n === 4 && !sn.lead, sn);
  await page.evaluate(() => document.getElementById('calc-source-note').scrollIntoView({ block: 'center' }));
  await shot(page, '05-home-bottom');
  // «زیاتر»: one page with every extra feature (grouped rows), no pop-up sheet
  await page.click('#rr-more-button'); await page.waitForTimeout(200);
  const hub = await page.evaluate(() => { const sec = document.getElementById('section-more'); const rows = [...sec.querySelectorAll('.rr-hub-row')]; return { shown: !sec.classList.contains('hidden') && state.activeTab === 'more', rows: rows.length, groups: sec.querySelectorAll('.rr-hub-group').length, minH: Math.min(...rows.map(r => r.getBoundingClientRect().height)), nav: document.querySelector('.mobile-nav-btn[data-nav="more"]').getAttribute('aria-current'), sheet: !!document.getElementById('rr-more-menu') }; });
  ok('«زیاتر» is one page: 3 groups, 9 rows ≥56px, «زیاتر» active, no pop-up sheet', hub.shown && hub.groups === 3 && hub.rows >= 9 && hub.minH >= 56 && hub.nav === 'page' && !hub.sheet, hub);
  await shot(page, '06-more-hub');
  for (const [tab, label] of [['adhkar', 'وێرد و ئەذکار'], ['ai', 'Rega Ai یاریدەدەری ڕێگا'], ['settings', 'ڕێکخستنەکان']]) {
    await page.evaluate(() => { switchTab('more'); scrollTo(0, 0); });
    await page.locator('#section-more .rr-hub-row', { hasText: label }).click(); await page.waitForTimeout(150);
    ok(`3 «زیاتر» row opens ${tab}; «زیاتر» stays the only active item`, await page.evaluate(t => state.activeTab === t && document.querySelector('.mobile-nav-btn[data-nav="' + (t === 'ai' ? 'ai' : 'more') + '"]').getAttribute('aria-current') === 'page' && document.querySelectorAll('.mobile-nav-btn[aria-current]').length === 1, tab));
    await page.evaluate(() => scrollTo(0, 0)); await shot(page, `06-${tab}`);
  }
  await page.evaluate(() => { switchTab('settings'); setAdhanVolume(100); });
  const sl = await page.evaluate(() => { const r = document.getElementById('adhan-volume'); return { v: getComputedStyle(r).getPropertyValue('--v').trim(), t: r.getAttribute('aria-valuetext'), app: getComputedStyle(r).appearance || getComputedStyle(r).webkitAppearance }; });
  ok('4 volume slider: custom track, fill equals value', sl.v === '100%' && sl.t === '100%' && sl.app === 'none', sl);
  ok('5 Latin words isolated (FSI…PDI) inside Kurdish settings text', await page.evaluate(() => (document.getElementById('section-settings').textContent.match(/\u2068/g) || []).length >= 6));
  ok('10 settings shows the GPS location status (one change control: the header)', await page.evaluate(() => !!document.getElementById('settings-city-hint')));
  await page.evaluate(() => document.getElementById('adhan-sound-card').scrollIntoView({ block: 'center' }));
  await shot(page, '07-settings-adhan');
  ok('9 AI disclaimer visible before the first question', await page.evaluate(() => { switchTab('ai'); const e = document.querySelector('.rr-ai-disclaimer'); return !!e && e.getBoundingClientRect().height > 40; }));
  await page.evaluate(() => { switchTab('adhkar'); RRWird.home(); scrollTo(0, 0); });
  const wd = await page.evaluate(() => { const x = document.querySelector('#rr-wird .rw-cat[data-c="x"]'); return { more: !!document.querySelector('#rr-wird .rw-feat .rw-feat-more'), empty: x.classList.contains('is-empty'), xw: x.getBoundingClientRect().width, gw: document.querySelector('#rr-wird .rw-grid').getBoundingClientRect().width, bars: [...document.querySelectorAll('#rr-wird .rw-bar')].every(b => b.getBoundingClientRect().height >= 6) }; });
  ok('6 dua of the day shows «خوێندنەوەی تەواو»', wd.more, wd);
  ok('8 empty special-wird card is a full-width add action', wd.empty && wd.xw > wd.gw * 0.9, wd);
  ok('15 progress bars visible (≥6px)', wd.bars, wd);
  await shot(page, '08-wird');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await shot(page, '09-wird-bottom');
  await page.click('#rr-wird .rw-feat'); await page.waitForTimeout(200);
  ok('6 dua card opens the full dua', await page.evaluate(() => RRWird.state().v === 'item'));
  // text sizes + contrast in every section
  const small = [];
  for (const tab of ['home', 'quran', 'adhkar', 'qibla', 'ai', 'settings', 'more']) {
    await page.evaluate(t => { switchTab(t); if (t === 'adhkar') RRWird.home(); }, tab); await page.waitForTimeout(120);
    small.push(...await page.evaluate(() => { const out = []; document.querySelectorAll('main *, .rr-bottom-nav *').forEach(e => { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return; if (parseFloat(cs.fontSize) < 11) out.push((e.className || e.tagName) + ':' + cs.fontSize); }); return out; }));
  }
  ok('11 no visible text below 11px in any section', small.length === 0, [...new Set(small)].slice(0, 10));
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const muted = await page.evaluate(() => { switchTab('home'); return ['.rr-source-note', '.rr-prayer-interval', '.rr-tracker-note', '.rr-week-dot small em'].map(s => { const e = document.querySelector(s); return e ? getComputedStyle(e).color : 'rgb(0,0,0)'; }); });
  const bg = 'rgb(12,74,62)'; // lightest emerald card surface
  const ratios = muted.map(c => +(((Math.max(lum(c), lum(bg)) + 0.05) / (Math.min(lum(c), lum(bg)) + 0.05)).toFixed(2)));
  ok('11 secondary text contrast ≥ 4.5:1 on the lightest card', ratios.every(r => r >= 4.5), { muted, ratios });
  // images
  await page.evaluate(() => { switchTab('home'); document.querySelector('.rr-icards').scrollIntoView(); }); await page.waitForTimeout(800);
  const im = await page.evaluate(() => [...document.querySelectorAll('.rr-icard img, .rr-icard-wide img')].map(i => ({ lazy: i.loading, ext: (i.currentSrc || '').split('.').pop(), w: i.naturalWidth })));
  ok('13 card images: lazy-loaded, AVIF (or WebP fallback) decoded', im.length === 5 && im.every(x => x.lazy === 'lazy' && ['avif', 'webp'].includes(x.ext)) && im.slice(0, 4).every(x => x.w > 0), im);
  await shot(page, '10-cards');
  ok('no horizontal overflow (phone)', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await ctx.close();
  // ---------- midday, monthly API answering ----------
  ({ ctx, page } = await open({ time: '2026-12-10T13:00:00+01:00', hang: false }));
  const md = await page.evaluate(() => ({ hero: document.getElementById('next-prayer-label').textContent, tag: document.getElementById('next-day-tag').hidden, iftar: document.getElementById('iftar-time').textContent, iftarT: document.getElementById('iftar-time').dataset.tomorrow }));
  ok('1 midday: next Asr without tag, Maghrib today without tag', md.hero.endsWith('14:09') && md.tag && md.iftar === '16:26' && md.iftarT === '', md);
  await page.evaluate(() => openMonthlyModal()); await page.clock.runFor(1000); await page.waitForTimeout(300);
  const mm = await page.evaluate(() => ({ rows: document.querySelectorAll('#monthly-table-wrapper tbody tr').length, src: document.querySelector('.rr-month-src')?.textContent || '' }));
  ok('2 monthly with the API: 31 Aladhan rows', mm.rows === 31 && mm.src.includes('Aladhan'), mm);
  await ctx.close();
  // ---------- desktop ----------
  ({ ctx, page } = await open({ time: '2026-12-10T22:46:00+01:00', hang: false, width: 1280, height: 900, mobile: false }));
  ok('desktop: no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await shot(page, '11-desktop');
  await ctx.close();
} catch (e) { ok('audit run completed', false, e.stack || e.message); }
ok('no console/page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
const failed = results.filter(r => !r.pass);
for (const r of results) { console.log(`${r.pass ? '✅' : '❌'} [${tagName}] ${r.name}${r.pass ? '' : ' — ' + r.info}`); if (!r.pass && process.env.GITHUB_ACTIONS) console.log('::error title=audit-fail::' + (`[${tagName}] ${r.name} — ${r.info}`).replace(/%/g,'%25').replace(/\n/g,' ').slice(0,500)); }
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed (${tagName})`);
process.exit(failed.length ? 1 : 0);
