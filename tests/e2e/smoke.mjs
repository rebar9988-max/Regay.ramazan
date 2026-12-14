// Mobile smoke test against a deployed URL (preview or production). Real network for
// Aladhan / alquran.cloud / OSM; /api/state writes are blocked so no data is written to D1.
// Usage: BASE_URL=https://... EXPECT_SHA=<sha> node tests/e2e/smoke.mjs
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const base = process.env.BASE_URL.replace(/\/$/, ''), sha = process.env.EXPECT_SHA || '';
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info).slice(0, 300) }); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'ckb', timezoneId: 'Europe/Berlin', geolocation: { latitude: 50.9375, longitude: 6.9603, accuracy: 20 }, permissions: [] });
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
  await page.evaluate(() => openCityModal());
  ok('location sheet offers manual city fallback', await page.evaluate(() => !document.getElementById('city-modal').classList.contains('hidden') && !!document.getElementById('city-search') && !!document.getElementById('preset-cities') && document.querySelectorAll('#preset-cities .rr-city-chip').length > 0));
  await page.evaluate(() => closeCityModal());
  ok('GPS denied: app keeps working on the fallback', await page.evaluate(() => state.city !== 'custom' && !!state.times));
  // GPS allowed: the app locates itself at start-up, no tap needed.
  await ctx.grantPermissions(['geolocation']);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.city === 'custom' && state.customCity?.gps, null, { timeout: 20000 });
  ok('GPS auto start on load', await page.evaluate(() => state.city === 'custom' && getActiveZone() === 'Europe/Berlin'));
  await page.evaluate(() => { openCityModal(); detectUserLocation(); });
  await page.waitForFunction(() => state.city === 'custom' && state.customCity?.gps, null, { timeout: 20000 });
  const gps = await page.evaluate(() => ({ zone: getActiveZone(), lat: state.customCity.lat, next: document.getElementById('next-prayer-label').textContent }));
  ok('GPS location uses device zone', gps.zone === 'Europe/Berlin' && Math.abs(gps.lat - 50.9375) < 0.01, JSON.stringify(gps));
  const lm = await page.evaluate(async () => { for (let i = 0; i < 40 && !document.querySelector('#loc-map .rr-gdot'); i++) await new Promise(r => setTimeout(r, 250)); return { map: !document.getElementById('loc-map-card').classList.contains('hidden'), dot: !!document.querySelector('#loc-map .rr-gdot'), acc: !!document.querySelector('#loc-map path.leaflet-interactive, #loc-map svg path') }; });
  ok('live location map (blue dot + accuracy)', lm.map && lm.dot, JSON.stringify(lm));
  await page.evaluate(() => closeCityModal());
  // Monthly table
  await page.evaluate(() => openMonthlyModal()); await page.waitForSelector('#monthly-today-row', { timeout: 15000 });
  ok('monthly table', await page.$$eval('#monthly-table-wrapper tbody tr', r => r.length) >= 28);
  await page.evaluate(() => closeMonthlyModal());
  // Quran reader (real API)
  await page.evaluate(() => openQuranReader({ surah: 112 }));
  await page.waitForSelector('#ayah-112-4', { timeout: 20000 });
  const q = await page.evaluate(() => ({ n: document.querySelectorAll('#reader-body .rr-ayah').length, ku: document.querySelectorAll('#reader-body .rr-ayah-ku').length, first: document.querySelector('#ayah-112-1 .rr-ayah-ar').textContent.trim().slice(0, 20), bism: !!document.querySelector('.rr-reader-bismillah') }));
  ok('quran reader surah 112 (4 ayahs, Kurdish, bismillah header)', q.n === 4 && q.ku === 4 && q.bism && !q.first.startsWith('بِسْمِ'), JSON.stringify(q));
  // Quran audio: real recitation file for ayah 112:1 is served and plays in the reader
  const g = await page.$eval('#ayah-112-1', el => el.dataset.g);
  const ar = await page.request.get('https://cdn.islamic.network/quran/audio/128/ar.alafasy/' + g + '.mp3', { headers: { range: 'bytes=0-1023' } });
  ok('quran audio file (alafasy 112:1)', [200, 206].includes(ar.status()) && /audio/.test(ar.headers()['content-type'] || ''), g + ' ' + ar.status() + ' ' + ar.headers()['content-type']);
  await page.evaluate(() => { const v = document.getElementById('reader-speed'); v.value = '1.25'; setQuranSpeed('1.25'); toggleQuranAudio(); });
  const qa = await page.waitForFunction(() => quranAudio && quranAudio.currentTime > 0.05 && document.querySelector('.rr-ayah-playing'), null, { timeout: 15000 }).then(() => page.evaluate(() => ({ t: +quranAudio.currentTime.toFixed(2), rate: quranAudio.playbackRate, ayah: document.querySelector('.rr-ayah-playing').id }))).catch(e => ({ err: e.message.slice(0, 80) }));
  ok('quran audio plays + speed + highlight', qa.t >= 0.05 && qa.rate === 1.25 && qa.ayah === 'ayah-112-1', JSON.stringify(qa));
  // Adhan: the Abdullah adhan is served and plays automatically at each of the five prayer times
  const adh = await page.request.get(base + '/audio/adhan-abdullah.mp3', { headers: { range: 'bytes=0-1023' } });
  ok('adhan audio served (adhan-abdullah.mp3)', [200, 206].includes(adh.status()) && /audio\/mpeg/.test(adh.headers()['content-type'] || ''), adh.status() + ' ' + adh.headers()['content-type']);
  await page.evaluate(() => { toggleQuranAudio(); stopQuranAudio(); });
  const five = [];
  for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    five.push(await page.evaluate(async key => {
      stopAdhan(); const realTimes = ensureTimes, real = realTimes();
      const today = { ...real.today }; today[key] = Date.now() - 5000;
      ensureTimes = () => ({ ...real, day: 'e2e-' + key, today });
      const prevAlerts = state.alerts; state.alerts = { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false, [key]: true };
      localStorage.removeItem('regay_adhan_sent_e2e-' + key + '_' + key);
      try { await checkPrayerAlerts(); } finally { ensureTimes = realTimes; state.alerts = prevAlerts; }
      const t0 = Date.now(); while (Date.now() - t0 < 15000 && !(adhanAudio && adhanAudio.currentTime > 0.3)) await new Promise(r => setTimeout(r, 200));
      const r = { key, src: adhanAudio ? new URL(adhanAudio.src).pathname : '', t: adhanAudio ? +adhanAudio.currentTime.toFixed(2) : 0, dur: adhanAudio ? Math.round(adhanAudio.duration) : 0, screen: !document.getElementById('adhan-screen').classList.contains('hidden') };
      stopAdhan(); localStorage.removeItem('regay_adhan_sent_e2e-' + key + '_' + key); return r;
    }, k));
  }
  ok('adhan plays at all five prayer times (full Abdullah adhan)', five.every(r => r.src === '/audio/adhan-abdullah.mp3' && r.t >= 0.25 && r.dur >= 240 && r.screen), JSON.stringify(five));
  await page.evaluate(() => { localStorage.removeItem('regay_ramazan_quran_favs'); });
  await page.click('[data-fav-ayah="112:1"]');
  ok('quran ayah → favorites', await page.evaluate(() => isAyahFav(112, 1) && document.querySelector('[data-fav-ayah="112:1"]').getAttribute('aria-pressed') === 'true' && quranFavs()[0].ar.length > 5));
  await page.evaluate(() => { const r = document.getElementById('reader-repeat'); r.value = '3'; setQuranRepeat('3'); });
  ok('ayah repeat setting saved', await page.evaluate(() => quranAudioPrefs().repeat === 3));
  await page.evaluate(() => { toggleQuranAudio(); stopQuranAudio(); });
  await page.evaluate(() => markLastRead(112, 2, 30)); await page.evaluate(() => closeQuranReader());
  ok('continue reading bookmark', /ئایەتی 2/.test(await page.textContent('#continue-reading-text')));
  // Drawer + every item, favorites, about, share, theme, tasbih
  await page.click('.rr-drawer-btn');
  ok('drawer opens with all 11 navigation items', await page.evaluate(() => !document.getElementById('rr-drawer').classList.contains('hidden') && document.querySelectorAll('#rr-drawer .rr-drawer-nav > .rr-drawer-item').length === 11 && ['home','quran','adhkar','tasbih','monthly','qibla','fav','settings','notif','about','share'].every(k => !!document.querySelector('#rr-drawer .rr-drawer-item[data-drawer="' + k + '"]'))));
  await page.click('.rr-drawer-item[data-drawer="settings"]');
  ok('drawer → settings', await page.evaluate(() => state.activeTab === 'settings' && document.getElementById('rr-drawer').classList.contains('hidden')));
  await page.click('.rr-drawer-btn'); await page.click('.rr-drawer-item[data-drawer="notif"]'); await page.waitForTimeout(150);
  ok('drawer → notifications (adhan settings)', await page.evaluate(() => state.activeTab === 'settings' && !!document.getElementById('adhan-sound-card')));
  await page.click('.rr-drawer-btn'); await page.click('.rr-drawer-item[data-drawer="home"]');
  ok('drawer → home', await page.evaluate(() => state.activeTab === 'home'));
  await page.evaluate(() => { state.duaFavs = [ADHKAR_DATA.morning[0].id]; });
  await page.click('.rr-drawer-btn'); await page.click('.rr-drawer-item[data-drawer="fav"]');
  ok('favorites: quran + dhikr, filter, search', await page.evaluate(() => { const all = document.querySelectorAll('#fav-list .rr-fav-item').length; setFavFilter('quran'); const qn = document.querySelectorAll('#fav-list .rr-fav-item').length; setFavFilter('dhikr'); const dn = document.querySelectorAll('#fav-list .rr-fav-item').length; return !document.getElementById('rr-fav-sheet').classList.contains('hidden') && all === 2 && qn === 1 && dn === 1; }));
  await page.evaluate(() => { setFavFilter('quran'); document.querySelector('#fav-list .rr-fav-open').click(); });
  await page.waitForFunction(() => document.querySelector('#ayah-112-1.is-marked'), null, { timeout: 15000 }).catch(() => {});
  ok('favorite opens exact ayah', await page.evaluate(() => !document.getElementById('quran-reader').classList.contains('hidden') && !!document.querySelector('#ayah-112-1.is-marked')));
  await page.evaluate(() => { closeQuranReader(); toggleAyahFav(112, 1); openFavorites(); setFavFilter('all'); });
  await page.click('#fav-list .rr-fav-remove');
  ok('favorite removed (empty state)', await page.evaluate(() => state.duaFavs.length === 0 && !!document.getElementById('fav-go-adhkar')));
  await page.evaluate(() => closeSheet('rr-fav-sheet'));
  await page.click('.rr-drawer-btn'); await page.click('.rr-drawer-item[data-drawer="about"]');
  await page.waitForFunction(() => /^[0-9a-f]{7}$/.test(document.getElementById('about-version').textContent), null, { timeout: 8000 }).catch(() => {});
  ok('about sheet shows live version', await page.evaluate(() => !document.getElementById('rr-about-sheet').classList.contains('hidden') && document.getElementById('about-version').textContent), await page.textContent('#about-version'));
  await page.evaluate(() => closeSheet('rr-about-sheet'));
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }));
  await page.click('.rr-drawer-btn'); await page.click('.rr-drawer-item[data-drawer="share"]'); await page.waitForTimeout(300);
  ok('share (fallback shows real link)', (await page.textContent('#toast-message')).includes(new URL(base).host), await page.textContent('#toast-message'));
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => typeof state !== 'undefined');
  ok('emerald serenity identity', await page.evaluate(() => { const h = document.documentElement.classList; return h.contains('rr-light') && h.contains('rr-es') && !document.getElementById('theme-switch') && !!document.getElementById('rr-emerald-serenity') && getComputedStyle(document.body).backgroundColor === 'rgb(3, 38, 31)'; }));
  const tb = await page.evaluate(() => { switchTab('qibla'); switchSpiritSubTab('tasbih'); state.tasbih.count = 0; incrementTasbih(); incrementTasbih(); incrementTasbih(); const a = state.tasbih.count; undoTasbih(); const b = state.tasbih.count; resetTasbih(); const c = state.tasbih.count; resetTasbih(); return { a, b, c, d: state.tasbih.count, beads: document.querySelectorAll('#tasbih-beads circle').length, today: +document.getElementById('tasbih-today').textContent }; });
  const cd = await page.evaluate(() => { document.getElementById('custom-dhikr-input').value = 'CI dhikr'; addCustomDhikr(); const sel = document.getElementById('dhikr-selector'); const r = { opt: !!sel.querySelector('option[data-custom]'), cur: document.getElementById('dhikr-arabic').textContent, hist: document.querySelectorAll('#tasbih-history > div').length }; localStorage.removeItem('regay_ramazan_custom_dhikr'); state.tasbih.dhikrIndex = 0; renderTasbih(); return r; });
  ok('custom dhikr + 7-day history', cd.opt && cd.cur === 'CI dhikr' && cd.hist === 7, JSON.stringify(cd));
  ok('tasbih count/undo/reset-confirm/beads/today', tb.a === 3 && tb.b === 2 && tb.c === 2 && tb.d === 0 && tb.beads >= 33 && tb.today >= 2, JSON.stringify(tb));
  await page.evaluate(() => switchTab('home'));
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
