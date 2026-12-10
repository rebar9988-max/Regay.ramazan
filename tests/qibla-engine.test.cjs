// Qibla engine tests. Declination reference values: NOAA NCEI WMM-2025 calculator
// (ngdc.noaa.gov/geomag-web, fetched 2026-12-10).
const test = require('node:test'); const assert = require('node:assert');
const Q = require('../src/client/qibla-engine.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const circ = (a, b, tol, msg) => assert.ok(Math.abs(Q.angleDiff(a, b)) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const yearToDate = (y) => { const yi = Math.floor(y), s = Date.UTC(yi, 0, 1), e = Date.UTC(yi + 1, 0, 1); return new Date(s + (y - yi) * (e - s)); };

test('WMM-2025 declination matches NOAA calculator (4 locations, both hemispheres)', () => {
  const ref = [
    [50.99, 7.13, 2026.9397, 3.42001, 'Bergisch Gladbach'],
    [36.19, 44.01, 2026.9397, 5.46814, 'Erbil'],
    [-33.87, 151.21, 2028.4153, 12.86268, 'Sydney'],
    [64.15, -21.94, 2026.0, -11.28373, 'Reykjavik'],
  ];
  for (const [lat, lng, y, d, name] of ref) near(Q.declination(lat, lng, yearToDate(y)), d, 0.02, name);
});
test('declination refuses to guess outside the model window or for invalid input', () => {
  assert.strictEqual(Q.declination(36.19, 44.01, new Date(Date.UTC(2035, 0, 1))), null);
  assert.strictEqual(Q.declination(36.19, 44.01, new Date(Date.UTC(2020, 0, 1))), null);
  assert.strictEqual(Q.declination(NaN, 44, new Date()), null);
  assert.strictEqual(Q.declination(95, 44, new Date()), null);
});

test('Qibla bearing from real coordinates (great circle)', () => {
  near(Q.qiblaBearing(50.99, 7.13), 127.0, 0.1, 'Bergisch Gladbach');
  near(Q.qiblaBearing(36.1911, 44.0092), 195.2, 0.3, 'Erbil');
  near(Q.qiblaBearing(40.7128, -74.006), 58.5, 0.2, 'New York');
  near(Q.qiblaBearing(-6.2088, 106.8456), 295.1, 0.3, 'Jakarta');
  near(Q.qiblaBearing(21.3891, 39.8579), 317.3, 1.5, 'Makkah (south-east of the Kaaba)');
});
test('distance to the Kaaba', () => {
  near(Q.distanceKm(50.99, 7.13), 4339, 3, 'Bergisch Gladbach');
  near(Q.distanceKm(Q.KAABA.lat, Q.KAABA.lng), 0, 1e-6);
  near(Q.metersBetween({ lat: 0, lng: 0 }, { lat: 0, lng: 0.001 }), 111.2, 0.5);
});

test('tilt-compensated heading: flat, tilted and upright phone agree', () => {
  circ(Q.headingFromAngles(0, 0, 0), 0, 1e-9);
  circ(Q.headingFromAngles(90, 0, 0), 270, 1e-9);           // W3C: alpha grows counter-clockwise
  for (const beta of [0, 20, 45, 70, 85, 89.9]) circ(Q.headingFromAngles(30, beta, 0), 330, 0.01, 'beta ' + beta);
  for (const gamma of [-30, -10, 10, 30]) circ(Q.headingFromAngles(30, 0, gamma), 330, 0.01, 'flat roll ' + gamma);
  assert.strictEqual(Q.headingFromAngles(null, 0, 0), null);
});
test('device events: iOS, Android absolute, relative-only, screen rotation', () => {
  assert.deepStrictEqual(Q.readEvent({ webkitCompassHeading: 100, webkitCompassAccuracy: 12 }, 0), { heading: 100, accuracy: 12, source: 'ios' });
  circ(Q.readEvent({ webkitCompassHeading: 100, webkitCompassAccuracy: 12 }, 90).heading, 190, 1e-9, 'landscape');
  circ(Q.readEvent({ webkitCompassHeading: 350 }, 270).heading, 260, 1e-9, 'landscape-secondary');
  circ(Q.readEvent({ type: 'deviceorientationabsolute', alpha: 90, beta: 10, gamma: 0, absolute: true }, 0).heading, 270, 1e-9);
  circ(Q.readEvent({ type: 'deviceorientation', alpha: 90, beta: 0, gamma: 0, absolute: true }, 0).heading, 270, 1e-9, 'Firefox-style absolute');
  assert.strictEqual(Q.readEvent({ type: 'deviceorientation', alpha: 90, beta: 0, gamma: 0, absolute: false }, 0), null);
  assert.strictEqual(Q.readEvent({ webkitCompassHeading: -1, type: 'deviceorientation', alpha: 0, beta: 0, gamma: 0 }, 0), null);
  assert.strictEqual(Q.screenAngle({ screen: { orientation: { angle: 90 } } }), 90);
  assert.strictEqual(Q.screenAngle({ orientation: -90 }), 270);
  assert.strictEqual(Q.screenAngle({}), 0);
  assert.strictEqual(Q.screenAngle({ orientation: 0, navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }, screen: { orientation: { angle: 90 } } }), 0, 'iOS prefers window.orientation');
});

test('smoother: crossing north never averages to south', () => {
  const s = Q.createSmoother(); let t = 0;
  for (let i = 0; i < 40; i++) { s.push(i % 2 ? 359 : 1, t); t += 16; }
  circ(s.value(), 0, 1.5);
});
test('smoother: single magnetic spike is rejected, a real turn is followed', () => {
  const s = Q.createSmoother(); let t = 0;
  for (let i = 0; i < 30; i++) { s.push(120, t); t += 16; }
  s.push(300, t); t += 16; circ(s.value(), 120, 0.01, 'spike ignored');
  for (let i = 0; i < 60; i++) { s.push(200, t); t += 16; }
  circ(s.value(), 200, 1, 'turn followed within ~1 s');
});
test('smoother: frame-rate independent and flicker free', () => {
  const run = (dt) => { const s = Q.createSmoother(); s.push(0, 0); for (let t = dt; t <= 400; t += dt) s.push(10, t); return s.value(); };
  near(run(10), run(50), 0.8, '100 Hz vs 20 Hz');
  const s = Q.createSmoother(); s.push(50, 0); const v = s.value(); s.push(50.1, 16); s.push(49.9, 32); assert.strictEqual(s.value(), v, 'dead-band holds sub-0.25° noise');
});
test('smoother: honest jitter estimate', () => {
  const s = Q.createSmoother(); assert.strictEqual(s.spread(), null);
  for (let i = 0; i < 20; i++) s.push(90 + (i % 2 ? 4 : -4), i * 16);
  near(s.spread(), 4, 0.5);
});
test('continuous dial rotation (no 360° spin)', () => {
  assert.strictEqual(Q.unwrap(null, -10), -10);
  near(Q.unwrap(-359, -1), -361, 1e-9);
  near(Q.unwrap(5, 355), -5, 1e-9);
});
test('compass quality never overstates accuracy', () => {
  assert.deepStrictEqual(Q.compassQuality(-1, null), { level: 'calibrate', deg: null, measured: true });
  assert.deepStrictEqual(Q.compassQuality(8, 1), { level: 'good', deg: 8, measured: true });
  assert.deepStrictEqual(Q.compassQuality(null, 5.2), { level: 'fair', deg: 5, measured: false });
  assert.deepStrictEqual(Q.compassQuality(null, null), { level: 'unknown', deg: null, measured: false });
});
test('facing classification', () => {
  assert.strictEqual(Q.facing(127, 124).level, 'on');
  assert.strictEqual(Q.facing(2, 352).level, 'near');
  assert.strictEqual(Q.facing(127, 300).level, 'off');
});
test('GPS fix filter: keeps the best real fix, follows real movement', () => {
  const now = 1_000_000_000;
  const cur = { lat: 50.99, lng: 7.13, accuracy: 10, timestamp: now - 5000 };
  assert.ok(Q.acceptFix(null, { lat: 50.99, lng: 7.13, accuracy: 500, timestamp: now }, now), 'first fix');
  assert.ok(!Q.acceptFix(cur, { lat: 50.9901, lng: 7.13, accuracy: 60, timestamp: now }, now), 'worse nearby fix ignored');
  assert.ok(Q.acceptFix(cur, { lat: 50.9901, lng: 7.13, accuracy: 8, timestamp: now }, now), 'better fix');
  assert.ok(Q.acceptFix(cur, { lat: 51.01, lng: 7.13, accuracy: 30, timestamp: now }, now), 'moved 2 km');
  assert.ok(Q.acceptFix({ ...cur, timestamp: now - 60000 }, { lat: 50.99, lng: 7.13, accuracy: 40, timestamp: now }, now), 'old fix replaced');
  assert.ok(!Q.acceptFix(cur, { lat: NaN, lng: 7, accuracy: 5, timestamp: now }, now), 'invalid');
  assert.ok(!Q.acceptFix(null, { lat: 50, lng: 7, accuracy: 5, timestamp: now - 11 * 60000 }, now), 'stale cached fix');
  assert.ok(!Q.acceptFix(null, { lat: 50, lng: 7, accuracy: 0, timestamp: now }, now), 'zero accuracy is not a real fix');
});
