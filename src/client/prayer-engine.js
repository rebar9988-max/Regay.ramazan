/* Regay Ramazan prayer-time engine (offline, no dependencies).
 * Standard astronomical formulas (solar declination & equation of time, as used by
 * PrayTimes.org and the Aladhan API). Results are absolute instants (ms since epoch),
 * so they can be shown in the location's own time zone.
 * Works in the browser (window.RRPrayer) and in Node tests (module.exports). */
(function (root) {
  'use strict';
  // Method ids follow the Aladhan API so the offline result matches the online one.
  var METHODS = {
    1: { name: 'Karachi — University of Islamic Sciences', fajr: 18, isha: 18 },
    2: { name: 'ISNA — Islamic Society of North America', fajr: 15, isha: 15 },
    3: { name: 'MWL — Muslim World League', fajr: 18, isha: 17 },
    4: { name: 'Umm al-Qura, Makkah', fajr: 18.5, ishaMin: 90 },
    5: { name: 'Egyptian General Authority of Survey', fajr: 19.5, isha: 17.5 },
    8: { name: 'Gulf Region', fajr: 19.5, ishaMin: 90 },
    13: { name: 'Diyanet İşleri Başkanlığı, Turkey', fajr: 18, isha: 17, tune: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 } }
  };
  var D2R = Math.PI / 180;
  function dsin(d) { return Math.sin(d * D2R); }
  function dcos(d) { return Math.cos(d * D2R); }
  function dtan(d) { return Math.tan(d * D2R); }
  function darcsin(x) { return Math.asin(x) / D2R; }
  function darccos(x) { return Math.acos(x) / D2R; }
  function darctan2(y, x) { return Math.atan2(y, x) / D2R; }
  function darccot(x) { return Math.atan(1 / x) / D2R; }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g), 360);
    var e = 23.439 - 0.00000036 * D;
    var RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
    return { declination: darcsin(dsin(e) * dsin(L)), equation: q / 15 - fix(RA, 24) };
  }

  /** Compute prayer instants for one calendar day at a location.
   * opts: { lat, lng, date: 'YYYY-MM-DD' (local calendar day of the location), tzOffsetMin (offset of that day, minutes east of UTC),
   *         method (Aladhan id), school ('0' Shafi/Maliki/Hanbali, '1' Hanafi), ramadan (bool, for Umm al-Qura Isha) } */
  function computeDay(opts) {
    var p = opts.date.split('-').map(Number), lat = +opts.lat, lng = +opts.lng;
    var method = METHODS[opts.method] || METHODS[3];
    var asrFactor = String(opts.school) === '1' ? 2 : 1;
    var jDate = julian(p[0], p[1], p[2]) - lng / (15 * 24);
    function midDay(t) { return fix(12 - sunPosition(jDate + t).equation, 24); }
    function sunAngleTime(angle, t, ccw) {
      var decl = sunPosition(jDate + t).declination, noon = midDay(t);
      var T = darccos((-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat))) / 15;
      return noon + (ccw ? -T : T);
    }
    function asrTime(t) {
      var decl = sunPosition(jDate + t).declination;
      return sunAngleTime(-darccot(asrFactor + dtan(Math.abs(lat - decl))), t);
    }
    // First pass with default guesses (day portions), then one refinement, like PrayTimes.
    var g = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
    for (var i = 0; i < 1; i++) {
      var dp = {}; for (var k in g) dp[k] = g[k] / 24;
      g = {
        fajr: sunAngleTime(method.fajr, dp.fajr, true),
        sunrise: sunAngleTime(0.833, dp.sunrise, true),
        dhuhr: midDay(dp.dhuhr),
        asr: asrTime(dp.asr),
        sunset: sunAngleTime(0.833, dp.sunset),
        isha: method.isha ? sunAngleTime(method.isha, dp.isha) : NaN
      };
    }
    // Convert from local mean time at the longitude to UTC hours.
    for (var k2 in g) g[k2] = g[k2] - lng / 15;
    var maghrib = g.sunset;
    var isha = method.ishaMin ? maghrib + (method.ishaMin + (opts.ramadan && opts.method == 4 ? 30 : 0)) / 60 : g.isha;
    // High-latitude safety: angle-based rule (Aladhan default) when twilight never ends or is too long.
    var night = fix(g.sunrise - g.sunset, 24);
    var fajrPortion = method.fajr / 60 * night;
    var fajrDiff = fix(g.sunrise - g.fajr, 24);
    var fajr = (isNaN(g.fajr) || fajrDiff > fajrPortion) ? g.sunrise - fajrPortion : g.fajr;
    if (!method.ishaMin) {
      var ishaPortion = method.isha / 60 * night;
      var ishaDiff = fix(g.isha - g.sunset, 24);
      if (isNaN(g.isha) || ishaDiff > ishaPortion) isha = g.sunset + ishaPortion;
    }
    var tune = method.tune || {};
    var hours = { fajr: fajr, sunrise: g.sunrise + (tune.sunrise || 0) / 60, dhuhr: g.dhuhr + (tune.dhuhr || 0) / 60, asr: g.asr + (tune.asr || 0) / 60, maghrib: maghrib + (tune.maghrib || 0) / 60, isha: isha };
    var dayStartUtc = Date.UTC(p[0], p[1] - 1, p[2]);
    var out = {};
    for (var key in hours) {
      if (!isFinite(hours[key])) { out[key] = null; continue; }
      // Round to the nearest minute, as published timetables do.
      out[key] = Math.round((dayStartUtc + hours[key] * 3600000) / 60000) * 60000;
    }
    return out;
  }

  // ---- Time-zone helpers (Intl based, DST-safe) ----
  function partsInZone(ms, tz) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var o = {}; f.formatToParts(new Date(ms)).forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  }
  function offsetMinutes(ms, tz) {
    var p = partsInZone(ms, tz);
    return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000);
  }
  function dateKeyInZone(ms, tz) {
    var p = partsInZone(ms, tz);
    return p.y + '-' + String(p.m).padStart(2, '0') + '-' + String(p.d).padStart(2, '0');
  }
  /** 'YYYY-MM-DD' + 'HH:MM' wall-clock time in tz -> epoch ms. */
  function zonedToEpoch(dayKey, hm, tz) {
    var p = dayKey.split('-').map(Number), t = String(hm).match(/(\d{1,2}):(\d{2})/);
    var guess = Date.UTC(p[0], p[1] - 1, p[2], +t[1], +t[2]);
    var ms = guess - offsetMinutes(guess, tz) * 60000;
    return guess - offsetMinutes(ms, tz) * 60000;
  }
  function formatHM(ms, tz) {
    if (ms == null) return '--:--';
    var p = partsInZone(ms, tz);
    return String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0');
  }
  function addDays(dayKey, n) {
    var p = dayKey.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.toISOString().slice(0, 10);
  }
  function validZone(tz) { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return !!tz; } catch (e) { return false; } }

  /** Times for a day in a time zone: { fajr, sunrise, dhuhr, asr, maghrib, isha } as epoch ms. */
  function computeForZone(lat, lng, dayKey, tz, method, school, ramadan) {
    var noonUtc = zonedToEpoch(dayKey, '12:00', tz);
    return computeDay({ lat: lat, lng: lng, date: dayKey, tzOffsetMin: offsetMinutes(noonUtc, tz), method: method, school: school, ramadan: ramadan });
  }

  function qiblaBearing(lat, lng) {
    var p1 = lat * D2R, p2 = 21.422487 * D2R, dl = (39.826206 - lng) * D2R;
    var y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) / D2R + 360) % 360;
  }

  var api = { METHODS: METHODS, computeDay: computeDay, computeForZone: computeForZone, dateKeyInZone: dateKeyInZone, zonedToEpoch: zonedToEpoch, formatHM: formatHM, offsetMinutes: offsetMinutes, addDays: addDays, validZone: validZone, qiblaBearing: qiblaBearing };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RRPrayer = api;
})(typeof window !== 'undefined' ? window : globalThis);
