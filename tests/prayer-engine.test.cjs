// Reference values from api.aladhan.com (fetched 2026-12-09).
const test = require('node:test'); const assert = require('node:assert');
const E = require('../src/client/prayer-engine.js');
const hm = (lat, lng, d, tz, m) => { const r = E.computeForZone(lat, lng, d, tz, m, '0'); return ['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(k => E.formatHM(r[k], tz)).join(' '); };
const near = (a, b) => a.split(' ').forEach((t, i) => { const [h1, m1] = t.split(':').map(Number), [h2, m2] = b.split(' ')[i].split(':').map(Number); assert.ok(Math.abs(h1 * 60 + m1 - h2 * 60 - m2) <= 1, `${a} vs ${b}`); });
test('Erbil MWL matches Aladhan', () => near(hm(36.1911, 44.0092, '2026-12-09', 'Asia/Baghdad', 3), '05:31 07:03 11:56 14:31 16:49 18:16'));
test('Cologne summer high-latitude matches Aladhan', () => near(hm(50.9375, 6.9603, '2026-06-21', 'Europe/Berlin', 3), '03:04 05:18 13:34 17:56 21:50 23:57'));
test('Cologne Diyanet matches Aladhan', () => near(hm(50.9375, 6.9603, '2026-12-09', 'Europe/Berlin', 13), '06:21 08:16 12:29 14:14 16:33 18:21'));
test('Qibla bearing Erbil ~195°', () => assert.ok(Math.abs(E.qiblaBearing(36.1911, 44.0092) - 195) < 0.5));
test('zone round trip across DST', () => { const ms = E.zonedToEpoch('2026-03-29', '03:30', 'Europe/Berlin'); assert.strictEqual(E.formatHM(ms, 'Europe/Berlin'), '03:30'); assert.strictEqual(E.dateKeyInZone(ms, 'Europe/Berlin'), '2026-03-29'); });
test('addDays crosses months', () => assert.strictEqual(E.addDays('2026-12-31', 1), '2027-01-01'));
