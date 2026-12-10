// End-to-end test of the Wird & Adhkar section (Kurdish and Arabic), on a phone viewport.
// Usage: BASE_URL=https://... node tests/e2e/wird.mjs   (or BASE_URL=http://127.0.0.1:8080/app.html for a local build)
// Optional: SHOTS_DIR=dir saves screenshots.
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const url = process.env.BASE_URL.replace(/\/$/, '').replace(/^(https?:\/\/[^/]+)$/, '$1/');
const shots = process.env.SHOTS_DIR || '';
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info).slice(0, 300) }); };
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch(process.env.CHROME_PATH && engine === chromium ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ckb', timezoneId: 'Europe/Berlin' });
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
page.on('console', m => { if (m.type() === 'error' && !(local && /Failed to load resource|net::ERR|bad HTTP response code \(404\)/.test(m.text()))) errors.push('console: ' + m.text()); });
await page.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
// Some startup work may switch tabs after load; make sure the Wird tab is visible before each tap.
const tap = async (sel) => {
  await page.waitForFunction(() => window.RRWird && typeof state !== 'undefined');
  for (let attempt = 0; ; attempt++) {
    await page.evaluate(() => { if (state.activeTab !== 'adhkar') switchTab('adhkar'); });
    try { await page.locator(sel).first().waitFor({ state: 'visible', timeout: 5000 }); break; } catch (e) { if (attempt >= 2) throw e; }
  }
  await page.click(sel); await page.waitForTimeout(120);
};
try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.RRWird && window.RR_WIRD && document.querySelector('#rr-wird .rw-cat'), null, { timeout: 15000 });
  await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(2000); // let startup (tab restore, cloud sync) finish
  await page.evaluate(() => { localStorage.removeItem('regay_ramazan_wird_counts'); localStorage.removeItem('regay_ramazan_wird_favs'); localStorage.removeItem('regay_ramazan_wird_last'); setLanguage('ckb'); switchTab('adhkar'); RRWird.home(); });
  const D = await page.evaluate(() => { const W = window.RR_WIRD; const by = {}; W.items.forEach(i => (by[i.c] = by[i.c] || []).push(i.id)); return { by, n: W.items.length, he: Object.keys(W.he).length }; });
  // Home
  const home = await page.evaluate(() => ({ cats: [...document.querySelectorAll('#rr-wird .rw-cat b')].map(b => b.textContent), title: document.querySelector('#rr-wird .rw-h').textContent, dir: getComputedStyle(document.getElementById('rr-wird')).direction }));
  ok('home: 9 categories, Kurdish title, RTL', home.cats.length === 9 && home.title === 'وێرد و ئەذکارەکان' && home.dir === 'rtl', JSON.stringify(home));
  ok('nav label', await page.evaluate(() => [...document.querySelectorAll('[data-i18n="nav_adhkar"]')].every(e => e.textContent === 'وێرد و ئەذکار')));
  await shot('01-home-ku');
  // Every category opens; every item opens with Arabic text, a counter and (Kurdish) translation + source
  let bad = [];
  for (const c of ['m', 'e', 'p', 'n', 'w', 't', 's', 'd']) {
    await tap(`#rr-wird .rw-cat[data-c="${c}"]`);
    const n = await page.$$eval('#rr-wird .rw-item', e => e.length);
    if (n !== D.by[c].length) bad.push(c + ':count ' + n);
    for (const id of D.by[c]) {
      await tap(`#rr-wird .rw-item[data-id="${id}"]`);
      const r = await page.evaluate((id) => { const it = RR_WIRD.items.find(x => x.id === id); const ar = (document.querySelector('#rr-wird .rw-ar')?.textContent || '').trim(); return { arOk: it.q ? it.q.split('|').every(k => document.querySelector('#rr-wird .rw-card').textContent.includes(RR_WIRD.q[k].ayat[0][1])) : ar === it.ar, tap: !!document.querySelector('#rr-wird [data-rw="tap"]'), ku: (document.querySelector('#rr-wird .rw-ku')?.textContent || '').trim().length, nok: !!document.querySelector('#rr-wird .rw-nok'), kun: !!it.kun, src: !!document.querySelector('#rr-wird .rw-src'), lang: document.querySelector('#rr-wird .rw-ar')?.getAttribute('lang'), times: document.querySelector('#rr-wird .rw-times')?.textContent.startsWith(it.n + ' '), target: document.querySelector('#rr-wird .rw-tap small')?.textContent.includes('/ ' + it.n) }; }, id);
      if (!(r.arOk && r.tap && (r.kun ? r.nok : r.ku > 10) && r.src && r.lang === 'ar' && r.times && r.target)) bad.push(id + JSON.stringify(r));
      await tap('#rr-wird .rw-top [data-rw="cat"]');
    }
    await tap('#rr-wird [data-rw="home"]');
  }
  ok(`all ${D.n} items: exact Arabic, count, Kurdish translation (or explicit notice), source, counter`, !bad.length, bad.join(' | '));
  // Counter, progress, auto-advance, persistence
  await page.evaluate(() => RRWird.openItem('m_bismillah'));
  await shot('02-item-ku');
  for (let i = 0; i < 2; i++) await tap('#rr-wird [data-rw="tap"]');
  const mid = await page.evaluate(() => ({ n: document.querySelector('#rr-wird .rw-tap small').textContent, s: JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).m_bismillah }));
  ok('counter counts and saves', /2 \/ 3/.test(mid.n) && mid.s === 2, JSON.stringify(mid));
  await tap('#rr-wird [data-rw="tap"]');
  ok('completes at target', await page.evaluate(() => document.querySelector('#rr-wird .rw-tap').classList.contains('is-done')));
  await page.waitForTimeout(900);
  const adv = await page.evaluate(() => RRWird.state());
  ok('last item stays after completion', adv.id === 'm_bismillah', JSON.stringify(adv));
  await tap('#rr-wird [data-rw="tap"]');
  ok('extra tap after done does not overflow', await page.evaluate(() => JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).m_bismillah === 3));
  // Prev / next
  await page.evaluate(() => RRWird.openItem('m_sayyid'));
  await tap('#rr-wird [data-rw="nav"][data-d="1"]'); const nx = await page.evaluate(() => RRWird.state().id);
  await tap('#rr-wird [data-rw="nav"][data-d="-1"]'); const pv = await page.evaluate(() => RRWird.state().id);
  ok('next / previous', nx === 'm_fatir' && pv === 'm_sayyid', nx + ' ' + pv);
  // Auto-advance (non-last item with target 1)
  await tap('#rr-wird [data-rw="tap"]'); await page.waitForTimeout(900);
  ok('auto-advance', await page.evaluate(() => RRWird.state().id) === 'm_fatir');
  // Reset item (two-step)
  await page.evaluate(() => RRWird.openItem('m_sayyid'));
  await tap('#rr-wird [data-rw="resetitem"]'); const armed = await page.evaluate(() => JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).m_sayyid);
  await tap('#rr-wird [data-rw="resetitem"]'); const after = await page.evaluate(() => JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).m_sayyid);
  ok('reset asks for confirmation then resets', armed === 1 && after === undefined, armed + ' ' + after);
  // Favourite
  await page.evaluate(() => RRWird.openItem('d_thabbit'));
  await tap('#rr-wird .rw-top [data-rw="fav"]');
  ok('favourite saved', await page.evaluate(() => JSON.parse(localStorage.getItem('regay_ramazan_wird_favs')).includes('d_thabbit')));
  await page.evaluate(() => { RRWird.home(); }); await tap('#rr-wird .rw-cat[data-c="x"]');
  ok('favourite listed in special wirds', await page.$('#rr-wird .rw-item[data-id="d_thabbit"]') !== null);
  await page.evaluate(() => openFavorites());
  ok('favourite listed in favourites sheet', await page.evaluate(() => !!document.querySelector('#fav-list [data-wid="d_thabbit"]')));
  await page.click('#fav-list .rr-fav-open[data-wid="d_thabbit"]');
  ok('favourite reopens exact dhikr', await page.evaluate(() => RRWird.state().id === 'd_thabbit' && state.activeTab === 'adhkar'));
  // Custom wird
  await page.evaluate(() => RRWird.openCat('x'));
  await page.fill('#rw-add-input', 'لا إله إلا الله'); await tap('#rr-wird [data-rw="addcustom"]');
  const cid = await page.evaluate(() => [...document.querySelectorAll('#rr-wird .rw-item')].map(b => b.dataset.id).find(i => i.startsWith('x_')));
  await tap(`#rr-wird .rw-item[data-id="${cid}"]`); await tap('#rr-wird [data-rw="ctarget"][data-v="100"]');
  ok('custom dhikr with target', await page.evaluate(() => /\/ 100/.test(document.querySelector('#rr-wird .rw-tap small').textContent)));
  await tap('#rr-wird [data-rw="edit"]'); await page.fill('#rw-edit-input', 'سبحان الله'); await tap('#rr-wird [data-rw="saveedit"]');
  ok('custom dhikr edit keeps target', await page.evaluate(() => document.querySelector('#rr-wird .rw-ar').textContent === 'سبحان الله' && JSON.parse(localStorage.getItem('regay_ramazan_custom_dhikr')).includes('سبحان الله') && /\/ 100/.test(document.querySelector('#rr-wird .rw-tap small').textContent)));
  await page.evaluate(() => RRWird.openItem('t_juwayriya'));
  await page.evaluate(() => { document.querySelector('#rr-wird [data-rw="tap"]').click(); document.querySelector('#rr-wird [data-rw="tap"]').click(); });
  await page.waitForTimeout(200);
  ok('accidental double tap (<90 ms) counts once', await page.evaluate(() => JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).t_juwayriya === 1));
  await shot('03-special');
  // Persistence across reload
  await page.evaluate(() => RRWird.openItem('e_bismillah')); await tap('#rr-wird [data-rw="tap"]');
  // A new service worker may take control and reload the page once after the first visit; let that settle.
  await page.reload({ waitUntil: 'load' }); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.RRWird && document.querySelector('#rr-wird .rw-cont'), null, { timeout: 15000 });
  const pers = await page.evaluate(() => ({ cont: document.querySelector('#rr-wird .rw-cont').dataset.id, c: JSON.parse(localStorage.getItem('regay_ramazan_wird_counts')).e_bismillah, f: JSON.parse(localStorage.getItem('regay_ramazan_wird_favs')) }));
  ok('progress, last position and favourites survive restart', pers.cont === 'e_bismillah' && pers.c === 1 && pers.f.includes('d_thabbit'), JSON.stringify(pers));
  // Arabic
  await page.evaluate(() => { switchTab('adhkar'); RRWird.home(); });
  await tap('#rr-wird [data-rw="lang"][data-l="ar"]');
  const ar = await page.evaluate(() => ({ t: document.querySelector('#rr-wird .rw-h').textContent, cats: [...document.querySelectorAll('#rr-wird .rw-cat b')].map(b => b.textContent), lang: document.getElementById('rr-wird').lang, nav: document.querySelector('[data-i18n="nav_adhkar"]').textContent, st: state.lang }));
  ok('Arabic UI', ar.t === 'الأوراد والأذكار' && ar.cats[0] === 'أذكار الصباح' && ar.cats.length === 9 && ar.lang === 'ar' && ar.nav === 'الأوراد والأذكار' && ar.st === 'ar', JSON.stringify(ar));
  await shot('04-home-ar');
  await page.evaluate(() => RRWird.openItem('m_sayyid'));
  const ari = await page.evaluate(() => ({ hadith: !!document.querySelector('#rr-wird .rw-tr .rw-ar-s[lang="ar"]'), noKu: !document.querySelector('#rr-wird .rw-ku'), btn: document.querySelector('#rr-wird [data-rw="copy"] span').textContent, link: document.querySelector('#rr-wird .rw-src a').href }));
  ok('Arabic item: Arabic hadith, no Kurdish mixed in, Arabic buttons, Arabic source link', ari.hadith && ari.noKu && ari.btn === 'نسخ' && /hadeethenc\.com\/ar\//.test(ari.link), JSON.stringify(ari));
  await shot('05-item-ar');
  await page.evaluate(() => RRWird.openItem('n_baqara'));
  ok('Arabic Quran item shows ayat', await page.evaluate(() => document.querySelectorAll('#rr-wird .rw-q').length === 1 && document.querySelector('#rr-wird .rw-q').textContent.includes(RR_WIRD.q['2:285-286'].ayat[0][1])));
  await tap('#rr-wird [data-rw="lang"][data-l="kmr"]');
  ok('Badini interface, Sorani verified translation', await page.evaluate(() => document.querySelector('#rr-wird [data-rw="copy"] span').textContent === 'کۆپی' && document.querySelector('#rr-wird .rw-pos small').textContent === 'زکرێن بەری نڤستنێ' && !!document.querySelector('#rr-wird .rw-ku') && state.lang === 'kmr'));
  await tap('#rr-wird [data-rw="lang"][data-l="ckb"]');
  ok('back to Kurdish', await page.evaluate(() => document.querySelector('#rr-wird [data-rw="copy"] span').textContent === 'کۆپی' && !!document.querySelector('#rr-wird .rw-ku')));
  // Home shortcut and font size
  await page.evaluate(() => { switchTab('home'); switchTab('adhkar'); switchAdhkarTab('evening'); });
  ok('old shortcuts open Wird categories', await page.evaluate(() => RRWird.state().v === 'list' && RRWird.state().c === 'e'));
  await page.evaluate(() => RRWird.openItem('e_kursi')); const f0 = await page.evaluate(() => parseFloat(document.querySelector('#rr-wird .rw-ar').style.fontSize));
  await tap('#rr-wird [data-rw="font"][data-d="2"]'); const f1 = await page.evaluate(() => parseFloat(document.querySelector('#rr-wird .rw-ar').style.fontSize));
  ok('font size control', f1 === f0 + 2, f0 + '→' + f1);
  await tap('#rr-wird [data-rw="font"][data-d="-2"]');
  ok('no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  ok('tap targets ≥ 44px', await page.evaluate(() => [...document.querySelectorAll('#rr-wird .rw-iconbtn, #rr-wird .rw-actions button, #rr-wird .rw-tap')].every(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.width >= 44; })));
} catch (e) { ok('run', false, e.stack || e.message); await shot('zz-failure').catch(() => {}); const diag = await page.evaluate(() => ({ tab: typeof state !== 'undefined' && state.activeTab, view: window.RRWird && RRWird.state(), overlay: [...document.querySelectorAll('.rr-sheet:not(.hidden)')].map(x => x.id) })).catch(() => null); ok('diagnostics', false, JSON.stringify(diag)); }
ok('no console errors', !errors.length, errors.join(' | '));
await browser.close();
const fail = results.filter(r => !r.pass);
for (const r of results) console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.pass ? '' : ' — ' + r.info));
console.log(`${results.length - fail.length}/${results.length} passed`);
process.exit(fail.length ? 1 : 0);
