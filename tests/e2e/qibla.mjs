// Automatic Qibla e2e: GPS + compass start by themselves when the Qibla view opens, use real coordinates,
// follow device rotation, stop when the view is left, and never re-ask for granted permissions.
// Android mode (Chromium): deviceorientationabsolute events. iOS mode (WebKit, or MODE=ios): mocked
// DeviceOrientationEvent.requestPermission + webkitCompassHeading, as Safari on iPhone delivers them.
// Usage: BASE_URL=https://... [ENGINE=webkit] [MODE=ios|android] node tests/e2e/qibla.mjs
import { chromium, webkit, devices } from 'playwright';
const url = process.env.BASE_URL.replace(/\/$/, '') + '/';
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const ios = (process.env.MODE || (process.env.ENGINE === 'webkit' ? 'ios' : 'android')) === 'ios';
const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
const HOME = { latitude: 50.99, longitude: 7.13, accuracy: 12 }; // Bergisch Gladbach: Qibla 127.0°, WMM-2025 declination ≈ +3.4°
const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info).slice(0, 400) }); };
const browser = await engine.launch(process.env.CHROME_PATH && engine === chromium ? { executablePath: process.env.CHROME_PATH } : {});

const instrument = (iosMode) => {
  window.__qt = { watch: 0, clear: 0, active: [], add: {}, remove: {}, perm: 0, getCur: 0 };
  const g = navigator.geolocation;
  if (g) {
    const ow = g.watchPosition.bind(g), oc = g.clearWatch.bind(g), og = g.getCurrentPosition.bind(g);
    g.watchPosition = (s, e, o) => { const id = ow(s, e, o); __qt.watch++; __qt.active.push(id); return id; };
    g.clearWatch = (id) => { __qt.clear++; __qt.active = __qt.active.filter(x => x !== id); return oc(id); };
    g.getCurrentPosition = (s, e, o) => { __qt.getCur++; return og(s, e, o); };
  }
  const oa = window.addEventListener, orr = window.removeEventListener;
  window.addEventListener = function (t, ...r) { if (/deviceorientation/.test(t)) __qt.add[t] = (__qt.add[t] || 0) + 1; return oa.call(this, t, ...r); };
  window.removeEventListener = function (t, ...r) { if (/deviceorientation/.test(t)) __qt.remove[t] = (__qt.remove[t] || 0) + 1; return orr.call(this, t, ...r); };
  if (iosMode) {
    // Safari on iPhone exposes window.orientation (0 in portrait); desktop WebKit builds do not.
    if (!Number.isFinite(window.orientation)) Object.defineProperty(window, 'orientation', { configurable: true, get: () => 0 });
    if (typeof window.DeviceOrientationEvent === 'undefined') window.DeviceOrientationEvent = function () {};
    window.DeviceOrientationEvent.requestPermission = () => { __qt.perm++; return Promise.resolve('granted'); };
  }
};
// Feed real-time sensor events (heading = magnetic, screen-up), ~60 Hz.
const feed = (page, headings, iosMode) => page.evaluate(async ({ headings, iosMode }) => {
  for (const h of headings) {
    let ev;
    if (iosMode) { ev = new Event('deviceorientation'); Object.defineProperty(ev, 'webkitCompassHeading', { value: h }); Object.defineProperty(ev, 'webkitCompassAccuracy', { value: 5 }); }
    else ev = new DeviceOrientationEvent('deviceorientationabsolute', { alpha: (360 - h) % 360, beta: 5, gamma: 0, absolute: true });
    window.dispatchEvent(ev);
    await new Promise(r => setTimeout(r, 16));
  }
  await new Promise(r => setTimeout(r, 250));
}, { headings, iosMode });
const read = (page) => page.evaluate(() => ({
  heading: document.getElementById('device-heading-text').textContent.trim(),
  angle: document.getElementById('qibla-angle-text').textContent.trim(),
  loc: document.getElementById('qibla-location-accuracy').textContent.trim(),
  quality: document.getElementById('qibla-compass-quality').textContent.trim(),
  facing: document.getElementById('qibla-facing-status').textContent.trim(),
  guide: document.getElementById('qibla-guidance').textContent.trim(),
  rot: parseFloat((document.getElementById('compass-dial').style.transform.match(/-?[\d.]+/) || [NaN])[0]),
  btnHidden: document.getElementById('enable-compass-btn').classList.contains('hidden'),
  qt: { ...__qt, active: __qt.active.length },
}));
const newPage = async (opts) => {
  const ctx = await browser.newContext({ ...devices[ios ? 'iPhone 13' : 'Pixel 7'], locale: 'ckb', timezoneId: 'Europe/Berlin', ...opts });
  await ctx.addInitScript(instrument, ios);
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !(local && /Failed to load resource|net::ERR|404/.test(m.text())) && !/tile\.openstreetmap|unpkg/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route('**/api/state', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true } }));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.RRQibla && typeof switchTab === 'function', null, { timeout: 20000 });
  // The app's start-up handler waits for the /api/state restore (≤2.5 s) and then opens Home; let it finish first.
  await page.evaluate(async () => { try { await window.__rrRestore; } catch (e) {} await new Promise(r => setTimeout(r, 400)); });
  await page.evaluate(() => switchTab('home'));
  return { ctx, page, errors };
};

try {
  // ---------- Permission granted ----------
  const { ctx, page, errors } = await newPage({ permissions: ['geolocation'], geolocation: HOME });
  const before = await read(page);
  ok('nothing runs off the Qibla view (no GPS watch, no sensor listeners)', before.qt.watch === 0 && !before.qt.add.deviceorientation, JSON.stringify(before.qt));
  // Open the Qibla page with a real tap on the bottom navigation (the only user action in this test).
  await page.locator('.mobile-nav-btn[data-tab="qibla"]').click();
  await page.waitForFunction(() => /±\d+ m/.test(document.getElementById('qibla-location-accuracy').textContent), null, { timeout: 30000 })
    .catch(async (e) => { throw new Error('no GPS fix shown: ' + JSON.stringify(await read(page).catch(() => ({}))) + ' ' + JSON.stringify(await page.evaluate(() => ({ tab: state.activeTab, sub: state.spiritSubTab, active: QB.active, watchId: QB.watchId, fix: QB.fix, denied: QB.geoDenied })))); });
  let s = await read(page);
  ok('opening Qibla starts GPS automatically (one watch)', s.qt.watch === 1 && s.qt.active === 1, JSON.stringify(s.qt));
  ok('Qibla angle from the real GPS position (127.0° for 50.99N 7.13E)', s.angle === '127.0°', s.angle);
  ok('GPS accuracy shown honestly from the fix', s.loc === '±12 m', s.loc);
  ok('sensor listeners attached automatically', s.qt.add.deviceorientation >= 1 && (ios || s.qt.add.deviceorientationabsolute >= 1), JSON.stringify(s.qt.add));
  if (ios) ok('iOS: motion permission requested inside the opening tap, once', s.qt.perm === 1, s.qt.perm);
  // Device facing magnetic 120° → true ≈123.4° (WMM-2025 declination applied).
  await feed(page, Array(45).fill(120), ios);
  s = await read(page);
  const decl = await page.evaluate(() => RRQibla.declination(50.99, 7.13, new Date()));
  ok('compass responds with no button press; declination corrected', Math.abs(parseInt(s.heading) - Math.round(120 + decl)) <= 1 && s.btnHidden, `${s.heading} decl=${decl.toFixed(2)} btnHidden=${s.btnHidden}`);
  ok('dial rotation follows the true heading', Math.abs(s.rot + 120 + decl) < 1, s.rot);
  ok('compass accuracy indicator shown', /±\d+°/.test(s.quality), s.quality);
  ok('declination stated in guidance', /WMM-2025/.test(s.guide), s.guide);
  await feed(page, Array(45).fill(127 - decl), ios);
  s = await read(page);
  ok('facing the Qibla is detected', s.facing === 'ڕووت لە قیبله‌یە', s.facing);
  // Crossing north: 358° → 2° must turn the dial a few degrees, not spin it.
  await feed(page, Array(40).fill(358 - decl), ios); const a = await read(page);
  await feed(page, Array(40).fill(2 - decl), ios); const b = await read(page);
  ok('crossing north does not spin the dial', Math.abs(b.rot - a.rot) < 8, `${a.rot} → ${b.rot}`);
  // Single magnetic spike is ignored.
  await feed(page, [180 - decl], ios); const c = await read(page);
  ok('single sensor spike ignored', Math.abs(c.rot - b.rot) < 2, `${b.rot} → ${c.rot}`);
  // Lifecycle: leave the view → GPS watch cleared, listeners removed.
  await page.locator('#ssub-tasbih').click(); await page.waitForTimeout(200);
  s = await read(page);
  ok('leaving Qibla stops GPS and sensors (battery)', s.qt.active === 0 && s.qt.clear >= 1 && s.qt.remove.deviceorientation >= 1, JSON.stringify(s.qt));
  await page.locator('#ssub-qibla').click(); await page.waitForTimeout(800);
  s = await read(page);
  ok('returning restarts automatically, still one watch', s.qt.active === 1 && s.qt.watch === 2, JSON.stringify(s.qt));
  if (ios) ok('iOS: granted motion permission is not requested again', s.qt.perm === 1, s.qt.perm);
  // Background tab → everything paused; foreground → resumed.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  s = await read(page); ok('hidden page releases GPS', s.qt.active === 0, JSON.stringify(s.qt));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500); s = await read(page); ok('visible page resumes GPS', s.qt.active === 1, JSON.stringify(s.qt));
  // Movement: a new real position updates the Qibla angle (Erbil 195.x°).
  await ctx.setGeolocation({ latitude: 36.1911, longitude: 44.0092, accuracy: 9 });
  await page.waitForFunction(() => document.getElementById('qibla-angle-text').textContent.startsWith('195'), null, { timeout: 15000 }).catch(() => {});
  s = await read(page); ok('moving updates the Qibla automatically', s.angle.startsWith('195') && s.loc === '±9 m', `${s.angle} ${s.loc}`);
  // Other screens unaffected.
  const tb = await page.evaluate(() => { switchSpiritSubTab('tasbih'); state.tasbih.count = 0; incrementTasbih(); incrementTasbih(); const n = state.tasbih.count; resetTasbih(); return n; });
  ok('tasbih still works', tb === 2, tb);
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // ---------- iOS: Qibla opened without a tap (e.g. restored view) → one tap anywhere grants motion ----------
  if (ios) {
    const g = await newPage({ permissions: ['geolocation'], geolocation: HOME });
    await g.page.evaluate(() => { window.__inTap = false; for (const t of ['click', 'touchend']) document.addEventListener(t, () => { window.__inTap = true; setTimeout(() => { window.__inTap = false; }, 0); }, { capture: true }); DeviceOrientationEvent.requestPermission = () => { __qt.perm++; return window.__inTap ? Promise.resolve('granted') : Promise.reject(new DOMException('Requires user gesture', 'NotAllowedError')); }; switchTab('qibla'); switchSpiritSubTab('qibla'); });
    // Record who switches tabs (diagnostics) and make sure the Qibla view is really open before tapping.
    await g.page.evaluate(() => { window.__tabLog = []; const o = window.switchTab; window.switchTab = function (t) { __tabLog.push(t + ' ' + (new Error().stack || '').split('\n').slice(2, 4).join(' / ')); return o.apply(this, arguments); }; });
    let nav = 0; g.page.on('framenavigated', f => { if (f === g.page.mainFrame()) nav++; });
    await g.page.waitForTimeout(800);
    const tabNow = await g.page.evaluate(() => state.activeTab + '/' + state.spiritSubTab);
    if (tabNow !== 'qibla/qibla') { console.log('⚠️ Qibla view left before the tap: ' + tabNow + ' nav=' + nav + ' log=' + JSON.stringify(await g.page.evaluate(() => __tabLog))); await g.page.evaluate(() => { switchTab('qibla'); switchSpiritSubTab('qibla'); }); await g.page.waitForTimeout(400); }
    let t = await read(g.page);
    ok('iOS without gesture: asks for a single tap, button offered', /iPhone/.test(t.guide) && !t.btnHidden, t.guide);
    // A tap anywhere on the page (not on a button).
    // A tap on plain Qibla text (not a button): touchend + click as Safari delivers them.
    await g.page.evaluate(() => { const el = document.getElementById('qibla-guidance'); el.dispatchEvent(new Event('touchend', { bubbles: true })); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await g.page.waitForTimeout(300);
    await feed(g.page, Array(30).fill(200), true);
    t = await read(g.page);
    ok('iOS: one tap anywhere enables the compass', t.qt.perm === 2 && /\d+°/.test(t.heading) && t.btnHidden, `${t.qt.perm} ${t.heading} tab=${await g.page.evaluate(() => state.activeTab + '/' + state.spiritSubTab + ' active=' + QB.active + ' log=' + JSON.stringify(window.__tabLog || []))} nav=${nav}`);
    ok('iOS gesture flow: no page errors', g.errors.length === 0, g.errors.join(' | '));
    await g.ctx.close();
  }

  // ---------- Qibla opened during start-up (slow state restore) must stay open ----------
  {
    const ctx2 = await browser.newContext({ ...devices[ios ? 'iPhone 13' : 'Pixel 7'], locale: 'ckb', timezoneId: 'Europe/Berlin', permissions: ['geolocation'], geolocation: HOME });
    await ctx2.addInitScript(instrument, ios);
    const p2 = await ctx2.newPage();
    await p2.route('**/api/state', async r => { if (r.request().method() !== 'GET') return r.fulfill({ json: { ok: true } }); await new Promise(x => setTimeout(x, 2000)); r.continue().catch(() => {}); });
    await p2.goto(url, { waitUntil: 'domcontentloaded' });
    await p2.locator('.mobile-nav-btn[data-tab="qibla"]').click();
    await p2.evaluate(async () => { try { await window.__rrRestore; } catch (e) {} await new Promise(r => setTimeout(r, 600)); });
    const st = await p2.evaluate(() => ({ tab: state.activeTab, visible: !document.getElementById('section-qibla').classList.contains('hidden'), active: QB.active }));
    ok('Qibla tapped during start-up stays open and active', st.tab === 'qibla' && st.visible && st.active, JSON.stringify(st));
    await ctx2.close();
  }

  // ---------- Location permission denied ----------
  const d = await newPage({ permissions: [] });
  await d.page.locator('.mobile-nav-btn[data-tab="qibla"]').click();
  await d.page.waitForTimeout(3000);
  s = await read(d.page);
  ok('denied location: honest message, falls back to city, no request loop', s.qt.watch <= 1 && /مۆڵەتی شوێن/.test(s.loc + s.guide) && /°$/.test(s.angle), `${JSON.stringify(s.qt)} ${s.loc} | ${s.guide} | ${s.angle}`);
  ok('denied location: no page errors', d.errors.length === 0, d.errors.join(' | '));
  await d.ctx.close();
} catch (e) {
  ok('qibla e2e run', false, e.stack || e.message);
} finally {
  await browser.close();
}
const failed = results.filter(r => !r.pass);
for (const r of results) console.log(`${r.pass ? '✅' : '❌'} ${r.name}${r.pass ? '' : ' — ' + r.info}`);
console.log(`Qibla e2e (${process.env.ENGINE || 'chromium'}, ${ios ? 'iOS' : 'Android'} mode): ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
