// Language test: in Arabic mode no Kurdish interface text may remain; in Badini mode no Sorani interface
// string may remain untranslated; the choice must persist after reload. Visits every screen and sheet.
// Usage: BASE_URL=https://... node tests/e2e/i18n.mjs   (SHOTS_DIR=dir for screenshots)
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const url = process.env.BASE_URL.replace(/\/$/, '').replace(/^(https?:\/\/[^/]+)$/, '$1/');
const shots = process.env.SHOTS_DIR || ''; if (shots) fs.mkdirSync(shots, { recursive: true });
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info).slice(0, 600) }); };
const browser = await engine.launch(process.env.CHROME_PATH && engine === chromium ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ ...devices[process.env.ENGINE === 'webkit' ? 'iPhone 13' : 'Pixel 7'], locale: 'ckb', timezoneId: 'Asia/Baghdad' });
const page = await ctx.newPage(); const errors = [];
const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !(local && /Failed to load resource|net::ERR|bad HTTP response code \(404\)/.test(m.text()))) errors.push('console: ' + m.text()); });
await page.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
const SCREENS = [
  `switchTab('home')`, `switchTab('quran');switchQuranSubTab('khatmah')`, `switchTab('quran');switchQuranSubTab('surahs')`, `switchTab('adhkar');RRWird.home()`, `RRWird.openCat('m')`, `RRWird.openItem('m_sayyid')`, `RRWird.openItem('m_hayy')`, `RRWird.openCat('x')`,
  `switchTab('qibla');switchSpiritSubTab('qibla')`, `switchTab('qibla');switchSpiritSubTab('tasbih')`, `switchTab('ai')`, `switchTab('settings')`,
  `switchTab('home');openDrawer()`, `closeDrawer();openFavorites()`, `closeSheet('rr-fav-sheet');openAbout()`, `closeSheet('rr-about-sheet');openCityModal()`, `closeCityModal();openMonthlyModal()`, `closeMonthlyModal();openMoreMenu()`, `closeMoreMenu()`,
];
// Visible interface text containing letters Arabic never uses (Kurdish-only letters), outside content areas.
const leaks = () => page.evaluate(() => {
  const KU = /[ڕێۆەڵپچژگڤ]/, ALLOW = /ڕێگای ڕەمەزان|^سۆرانی$|^بادینی$|کوردی سۆرانی|کوردی بادینی/g;
  const CONTENT = '.rr-ayah-ku,.rr-ayah-ar,.arabic-text,#rr-adhkar-legacy,.rr-chat-ai,[data-noi18n],#header-city-label,#location-current-label,#qibla-city-info';
  const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); if (r.width === 0 && r.height === 0) return false; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
  const out = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t && KU.test(t.replace(ALLOW, '')) && !n.parentElement.closest(CONTENT) && vis(n.parentElement)) out.add(t.slice(0, 90)); }
  document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(el => { if (el.closest(CONTENT) || !vis(el)) return; for (const a of ['placeholder', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && KU.test(v.replace(ALLOW, ''))) out.add('@' + a + ': ' + v.slice(0, 80)); } });
  return [...out];
});
// Sorani strings that have a different Badini translation but are still shown.
const soraniLeft = () => page.evaluate(() => {
  const vis = el => { const r = el.getBoundingClientRect(); if (!r.width && !r.height) return false; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
  const out = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t || n.parentElement.closest('#rr-wird .rw-card,.rr-ayah-ku,.arabic-text,#rr-adhkar-legacy') || !vis(n.parentElement)) continue; const k = RRI18n.exact(t, 'kmr'); if (k != null && k !== t) out.add(t.slice(0, 80)); }
  return [...out];
});
const go = async (js) => { await page.evaluate(js).catch(e => errors.push('eval ' + js + ': ' + e.message)); await page.waitForTimeout(250); };
try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.RRI18n && window.RRWird && typeof setLanguage === 'function', null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  // Sorani baseline
  await go(`setLanguage('ckb')`);
  await go(`switchTab('home')`);
  const rd = await page.evaluate(async () => {
    localStorage.removeItem('regay_ramazan_prayer_log'); renderPrayerTracker(); renderPrayerList();
    const chk = document.querySelector('#prayer-list-container .rr-prow-check[role="checkbox"]'); chk.click();
    const rowOn = document.querySelector('#prayer-list-container .rr-prow-check[role="checkbox"]').getAttribute('aria-checked') === 'true';
    const stepOn = document.querySelector('#prayer-tracker .rr-stepper-count')?.textContent.trim() === '1/5';
    document.querySelector('#prayer-list-container .rr-prow-check[role="checkbox"]').click();
    const next = !!document.querySelector('#prayer-list-container .rr-prow.is-next .rr-prow-left');
    const arc = !!document.getElementById('rr-arc-dot') && document.getElementById('rr-arc-fg').getAttribute('stroke-dashoffset') !== null;
    showAdhanScreen('بانگی نیوەڕۆ'); const shown = !document.getElementById('adhan-screen').classList.contains('hidden');
    document.querySelector('#adhan-screen .rr-adhan-ok').click(); const closed = document.getElementById('adhan-screen').classList.contains('hidden');
    return { rowOn, stepOn, next, arc, shown, closed, rows: document.querySelectorAll('#prayer-list-container .rr-prow').length };
  });
  ok('redesign: prayer check ↔ stepper, next-prayer countdown, arc, adhan screen opens/closes', rd.rowOn && rd.stepOn && rd.next && rd.arc && rd.shown && rd.closed && rd.rows === 6, JSON.stringify(rd));
  // Home illustrated cards: every card performs its real action; illustrations load.
  const cardRes = [];
  for (const [i, expect] of [[0, 'reader'], [1, 'tasbih'], [2, 'wird'], [3, 'monthly'], [4, 'reader']]) {
    await page.evaluate(() => { try { closeQuranReader(); } catch (e) {} try { closeMonthlyModal(); } catch (e) {} switchTab('home'); });
    await page.waitForTimeout(200);
    await page.evaluate((i) => [...document.querySelectorAll('#section-home .rr-icard, #section-home .rr-icard-wide')][i].click(), i);
    await page.waitForTimeout(600);
    const got = await page.evaluate(() => ({ reader: !document.getElementById('quran-reader')?.classList.contains('hidden'), tab: state.activeTab, tasbih: !document.getElementById('spirit-tasbih')?.classList.contains('hidden'), wird: window.RRWird && RRWird.state().c, monthly: !document.getElementById('monthly-modal')?.classList.contains('hidden') }));
    const pass = expect === 'reader' ? got.reader : expect === 'tasbih' ? got.tab === 'qibla' : expect === 'wird' ? got.tab === 'adhkar' && got.wird === 'm' : got.monthly;
    cardRes.push(i + ':' + expect + ':' + (pass ? 'ok' : JSON.stringify(got)));
  }
  await page.evaluate(() => { try { closeQuranReader(); } catch (e) {} try { closeMonthlyModal(); } catch (e) {} switchTab('home'); });
  ok('home cards: all 5 open their real screens', cardRes.every(x => x.endsWith(':ok')), cardRes.join(' | '));
  if (!local) ok('home cards: 5 illustrations load', await page.evaluate(async () => { const im = [...document.querySelectorAll('#section-home .rr-icard-img, #section-home .rr-icard-wide-img')]; await Promise.all(im.map(x => x.decode().catch(() => {}))); return im.length === 5 && im.every(x => x.complete && x.naturalWidth > 100); }));
  ok('Sorani: html lang/dir', await page.evaluate(() => document.documentElement.lang === 'ckb' && document.documentElement.dir === 'rtl' && getComputedStyle(document.body).direction === 'rtl'));
  // Arabic
  await go(`setLanguage('ar')`);
  const arLeaks = {}; let i = 0;
  for (const s of SCREENS) { await go(s); const l = await leaks(); if (l.length) arLeaks[s] = l; if (shots && [0, 1, 3, 5, 8, 11, 12].includes(i)) await page.screenshot({ path: `${shots}/ar-${String(i).padStart(2, '0')}.png` }); i++; }
  ok('Arabic: no Kurdish interface text on any screen', !Object.keys(arLeaks).length, JSON.stringify(arLeaks));
  ok('Arabic: lang=ar, RTL, settings button pressed', await page.evaluate(() => document.documentElement.lang === 'ar' && document.documentElement.dir === 'rtl' && document.getElementById('lang-btn-ar').getAttribute('aria-pressed') === 'true'));
  ok('Arabic: key labels', await page.evaluate(() => { switchTab('home'); return [...document.querySelectorAll('[data-i18n="nav_settings"]')].every(e => e.textContent === 'الإعدادات') && document.body.innerText.includes('مواقيت'); }));
  ok('Arabic: dialog text translated', await page.evaluate(() => RRI18n.tr('هەموو نیشانەکانی خەتم سفر بکرێنەوە؟') === 'هل تريد تصفير كل علامات الختمة؟'));
  // persistence
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.RRI18n && typeof state !== 'undefined', null, { timeout: 20000 }); await page.waitForTimeout(1500);
  ok('Arabic persists after reload', await page.evaluate(() => state.lang === 'ar' && document.documentElement.lang === 'ar'));
  const after = await leaks(); ok('Arabic after reload: no Kurdish on home', !after.length, after.join(' | '));
  // Badini
  await go(`setLanguage('kmr')`);
  const kmLeft = {}; i = 0;
  for (const s of SCREENS) { await go(s); const l = await soraniLeft(); if (l.length) kmLeft[s] = l; if (shots && [0, 3, 11].includes(i)) await page.screenshot({ path: `${shots}/kmr-${String(i).padStart(2, '0')}.png` }); i++; }
  ok('Badini: no untranslated Sorani interface text', !Object.keys(kmLeft).length, JSON.stringify(kmLeft));
  ok('Badini: settings button pressed', await page.evaluate(() => document.getElementById('lang-btn-kmr').getAttribute('aria-pressed') === 'true'));
  // Back to Sorani restores original text exactly
  await go(`setLanguage('ckb')`); await go(`switchTab('settings')`);
  ok('Sorani restored', await page.evaluate(() => document.body.innerText.includes('گۆڕینی زمان') && document.body.innerText.includes('شێوازی هەژمارکردنی بانگ') && document.getElementById('lang-btn-ckb').getAttribute('aria-pressed') === 'true'));
  if (shots) await page.screenshot({ path: `${shots}/ckb-settings.png` });
  ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
} catch (e) { ok('run', false, e.stack || e.message); }
ok('no console errors', !errors.length, errors.join(' | '));
await browser.close();
const fail = results.filter(r => !r.pass);
for (const r of results) { console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.pass ? '' : ' — ' + r.info)); if (!r.pass && process.env.GITHUB_ACTIONS) console.log('::error title=e2e-fail::' + (r.name + ' — ' + r.info).replace(/%/g,'%25').replace(/\n/g,' ').slice(0,500)); }
console.log(`${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
