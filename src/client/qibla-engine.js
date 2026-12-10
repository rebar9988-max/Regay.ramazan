/* Regay Ramazan Qibla engine (offline, no dependencies).
 * - Great-circle Qibla bearing and distance to the Kaaba from real coordinates.
 * - Magnetic declination from the World Magnetic Model WMM-2025 (NOAA/BGS, degree 12,
 *   valid 2025.0-2030.0), so a magnetic compass heading becomes a true-north heading.
 * - Tilt- and screen-rotation-compensated heading from DeviceOrientation events (iOS + Android).
 * - Time-based smoothing on the unit circle (no 359->0 jumps), spike rejection, stability estimate.
 * Works in the browser (window.RRQibla) and in Node tests (module.exports). */
(function (root) {
  'use strict';
  var KAABA = { lat: 21.422487, lng: 39.826206 };
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function norm360(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  function angleDiff(a, b) { return ((a - b + 540) % 360) - 180; } // signed a-b in (-180,180]
  function validCoords(lat, lng) { return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180; }

  function qiblaBearing(lat, lng) {
    var p1 = lat * D2R, p2 = KAABA.lat * D2R, dl = (KAABA.lng - lng) * D2R;
    var y = Math.sin(dl) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return norm360(Math.atan2(y, x) * R2D);
  }
  function distanceKm(lat, lng) {
    var dLat = (KAABA.lat - lat) * D2R, dLng = (KAABA.lng - lng) * D2R;
    var a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(lat * D2R) * Math.cos(KAABA.lat * D2R) * Math.pow(Math.sin(dLng / 2), 2);
    return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function metersBetween(a, b) {
    var dLat = (b.lat - a.lat) * D2R, dLng = (b.lng - a.lng) * D2R;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.pow(Math.sin(dLng / 2), 2);
    return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  // ---------------- WMM-2025 (degree 12) ----------------
  // Rows n=1..12, m=0..n: g, h, dg/dt, dh/dt (nT, nT/yr). Epoch 2025.0.
  var WMM_EPOCH = 2025.0, WMM_VALID_FROM = 2025.0, WMM_VALID_TO = 2030.0;
  var WMM_RAW = [-29351.8,0,11.9581,0,-1410.77,4545.39,9.7476,-21.4933,-2556.61,0,-11.6378,0,2951.13,-3133.64,-5.2219,-27.7111,1649.29,-815.062,-8.0224,-12.0949,1361,0,-1.2862,0,-2404.13,-56.5875,-4.2282,4.0107,1243.77,237.51,0.4115,-0.3243,453.647,-549.472,-15.5527,-4.1322,894.961,0,-1.5684,0,799.544,278.589,-2.4174,-1.0998,55.7274,-133.897,-6.0443,4.1406,-281.088,212.002,5.5906,1.6345,12.0546,-375.568,-7.0288,-4.3971,-233.186,0,0.6418,0,368.856,45.3865,1.3872,-0.5428,187.193,220.159,0.0029,2.217,-138.727,-122.906,0.605,0.4058,-141.982,42.9685,2.2214,1.6818,20.8846,106.077,0.9426,1.9085,64.3509,0,-0.1606,0,63.7744,-18.4364,-0.3727,0.3219,76.8697,16.7828,0.8603,-1.6192,-115.717,48.779,1.2054,-0.4341,-40.8959,-59.7541,-0.8565,0.8664,14.8566,10.9015,0.3247,0.6662,-60.7286,72.6934,0.9107,0.8621,79.4997,0,-0.031,0,-76.9765,-48.8945,-0.0831,0.5683,-8.7839,-14.3667,-0.1038,0.5106,59.2739,-0.9932,0.5278,-0.7682,15.8126,23.423,-0.1207,0.0267,2.4894,-7.3716,-0.7507,-0.9546,-11.1286,-25.094,-0.82,0.55,14.2408,-2.2969,0.8289,-0.2485,23.1874,0,-0.0842,0,10.8475,7.1395,0.2423,-0.2333,-17.4695,-12.561,0.0078,0.4631,2.0482,11.432,0.542,-0.3676,-21.6981,-9.6613,-0.1237,0.4122,16.9198,12.7489,0.2819,-0.5353,14.9719,0.6689,0.1581,-0.6295,-16.7656,-5.1643,-0.0454,0.3165,0.9074,3.8844,0.2365,0.1676,4.5838,0,-0.0144,0,7.8404,-24.798,-0.1401,-0.2752,2.9839,12.2137,0.0891,0.2945,-0.1637,8.3009,0.2844,-0.3204,-2.5107,-3.3264,-0.2888,0.3357,-13.1061,-5.1861,0.0082,0.2188,2.38,7.226,0.251,-0.1398,8.6173,-0.6207,-0.0593,-0.2259,-8.7204,0.7746,0.1251,0.3983,-12.8525,9.9581,-0.1286,0.0824,-1.3481,0,0.0979,0,-6.3648,3.269,0.002,-0.0004,0.2205,0.0416,0.0865,-0.0035,2.0352,2.4255,0.0649,-0.1812,-0.9743,5.344,-0.0187,0.0923,-0.5621,-9.0544,-0.2532,-0.0774,-0.9037,0.3532,0.0097,0.0812,1.4979,-4.1664,-0.0731,0.0394,0.8957,-3.7949,-0.0767,-0.0683,-2.6617,0.9485,-0.0422,0.2253,-3.8865,-9.0551,-0.0148,-0.0209,2.9215,0,0.0246,0,-1.4627,0.0249,-0.0417,-0.0021,-2.4769,2.8701,0.0369,0.1018,2.3862,-0.5669,0.0292,-0.0242,-0.6353,0.1679,0.0322,0.1173,-0.053,0.4986,-0.068,-0.014,-0.5744,-0.2888,0.0196,-0.003,-0.1063,-1.1611,-0.0112,0.1044,1.0846,-1.7363,-0.0844,-0.0213,-0.971,-2.8732,-0.0805,0.047,-0.1596,-1.844,-0.0934,0.0381,2.6188,-2.3138,-0.0801,0.0352,-1.9768,0,0.0115,0,-0.1524,-1.2626,0.0018,-0.0184,0.3253,0.6554,-0.0173,0.0295,1.2277,0.9892,-0.01,-0.0744,-1.2638,-1.4361,-0.0234,0.076,0.5604,-0.0249,-0.0304,-0.0213,0.5713,0.6257,0.0518,-0.0156,0.4631,-0.1497,-0.0067,-0.0008,-0.0774,0.7903,0.0339,0.0474,-0.4493,0.0971,0.0025,-0.0116,-0.1941,-0.9497,-0.0569,-0.0043,-1.2584,0.1267,-0.0249,0.0362,-0.7218,0.2361,-0.0751,-0.0577];
  var MAXORD = 12, wmm = null;
  function wmmInit() {
    if (wmm) return wmm;
    var N = MAXORD + 1, i, n, m, j, c = [], cd = [], k = [], snorm = [], fn = [], fm = [];
    for (i = 0; i < N; i++) { c.push(new Array(N).fill(0)); cd.push(new Array(N).fill(0)); k.push(new Array(N).fill(0)); snorm.push(new Array(N).fill(0)); }
    var idx = 0;
    for (n = 1; n <= MAXORD; n++) for (m = 0; m <= n; m++) {
      c[m][n] = WMM_RAW[idx]; cd[m][n] = WMM_RAW[idx + 2];
      if (m !== 0) { c[n][m - 1] = WMM_RAW[idx + 1]; cd[n][m - 1] = WMM_RAW[idx + 3]; }
      idx += 4;
    }
    // Schmidt semi-normalised -> Gauss quasi-normalised
    snorm[0][0] = 1; fm[0] = 0; fn[0] = 0;
    for (n = 1; n <= MAXORD; n++) {
      snorm[0][n] = snorm[0][n - 1] * (2 * n - 1) / n;
      j = 2;
      for (m = 0; m <= n; m++) {
        k[m][n] = ((n - 1) * (n - 1) - m * m) / ((2 * n - 1) * (2 * n - 3));
        if (m > 0) {
          snorm[m][n] = snorm[m - 1][n] * Math.sqrt((n - m + 1) * j / (n + m)); j = 1;
          c[n][m - 1] *= snorm[m][n]; cd[n][m - 1] *= snorm[m][n];
        }
        c[m][n] *= snorm[m][n]; cd[m][n] *= snorm[m][n];
      }
      fn[n] = n + 1; fm[n] = n;
    }
    k[1][1] = 0;
    wmm = { c: c, cd: cd, k: k, fn: fn, fm: fm };
    return wmm;
  }
  function decimalYear(date) {
    var d = date instanceof Date ? date : new Date(date == null ? Date.now() : date);
    var y = d.getUTCFullYear(), start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1);
    return y + (d.getTime() - start) / (end - start);
  }
  // Returns { declination, inclination, totalNT, valid } — declination in degrees, east positive.
  function geomag(lat, lng, altKm, date) {
    var M = wmmInit(), year = decimalYear(date), dt = year - WMM_EPOCH;
    var a = 6378.137, b = 6356.7523142, re = 6371.2, a2 = a * a, b2 = b * b, c2 = a2 - b2, a4 = a2 * a2, b4 = b2 * b2, c4 = a4 - b4;
    var alt = altKm || 0, rlat = lat * D2R, rlon = lng * D2R;
    var srlat = Math.sin(rlat), crlat = Math.cos(rlat), srlon = Math.sin(rlon), crlon = Math.cos(rlon);
    var srlat2 = srlat * srlat, crlat2 = crlat * crlat, N = MAXORD + 1, n, m;
    var sp = new Array(N).fill(0), cp = new Array(N).fill(0), pp = new Array(N).fill(0);
    var p = [], dp = [], tc = [];
    for (n = 0; n < N; n++) { p.push(new Array(N).fill(0)); dp.push(new Array(N).fill(0)); tc.push(new Array(N).fill(0)); }
    p[0][0] = 1; pp[0] = 1; cp[0] = 1; sp[1] = srlon; cp[1] = crlon;
    for (m = 2; m <= MAXORD; m++) { sp[m] = sp[1] * cp[m - 1] + cp[1] * sp[m - 1]; cp[m] = cp[1] * cp[m - 1] - sp[1] * sp[m - 1]; }
    var q = Math.sqrt(a2 - c2 * srlat2), q1 = alt * q, q2 = ((q1 + a2) / (q1 + b2)) * ((q1 + a2) / (q1 + b2));
    var ct = srlat / Math.sqrt(q2 * crlat2 + srlat2), st = Math.sqrt(1 - ct * ct);
    var r2 = alt * alt + 2 * q1 + (a4 - c4 * srlat2) / (q * q), r = Math.sqrt(r2);
    var d = Math.sqrt(a2 * crlat2 + b2 * srlat2), ca = (alt + d) / r, sa = c2 * crlat * srlat / (r * d);
    var aor = re / r, ar = aor * aor, br = 0, bt = 0, bp = 0, bpp = 0;
    for (n = 1; n <= MAXORD; n++) {
      ar *= aor;
      for (m = 0; m <= n; m++) {
        if (n === m) { p[m][n] = st * p[m - 1][n - 1]; dp[m][n] = st * dp[m - 1][n - 1] + ct * p[m - 1][n - 1]; }
        else if (n === 1 && m === 0) { p[m][n] = ct * p[m][n - 1]; dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1]; }
        else {
          if (m > n - 2) { p[m][n - 2] = 0; dp[m][n - 2] = 0; }
          p[m][n] = ct * p[m][n - 1] - M.k[m][n] * p[m][n - 2];
          dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1] - M.k[m][n] * dp[m][n - 2];
        }
        tc[m][n] = M.c[m][n] + dt * M.cd[m][n];
        if (m !== 0) tc[n][m - 1] = M.c[n][m - 1] + dt * M.cd[n][m - 1];
        var par = ar * p[m][n], temp1, temp2;
        if (m === 0) { temp1 = tc[m][n] * cp[m]; temp2 = tc[m][n] * sp[m]; }
        else { temp1 = tc[m][n] * cp[m] + tc[n][m - 1] * sp[m]; temp2 = tc[m][n] * sp[m] - tc[n][m - 1] * cp[m]; }
        bt -= ar * temp1 * dp[m][n];
        bp += M.fm[m] * temp2 * par;
        br += M.fn[n] * temp1 * par;
        if (st === 0 && m === 1) {
          pp[n] = n === 1 ? pp[n - 1] : ct * pp[n - 1] - M.k[m][n] * pp[n - 2];
          bpp += M.fm[m] * temp2 * ar * pp[n];
        }
      }
    }
    bp = st === 0 ? bpp : bp / st;
    var bx = -bt * ca - br * sa, by = bp, bz = bt * sa - br * ca, bh = Math.sqrt(bx * bx + by * by);
    return {
      declination: Math.atan2(by, bx) * R2D,
      inclination: Math.atan2(bz, bh) * R2D,
      totalNT: Math.sqrt(bh * bh + bz * bz),
      horizontalNT: bh,
      year: year,
      valid: year >= WMM_VALID_FROM && year < WMM_VALID_TO
    };
  }
  // Declination in degrees (east +), or null when the model is out of its validity window,
  // the input is invalid, or the horizontal field is too weak to steer by (near magnetic poles).
  function declination(lat, lng, date, altKm) {
    if (!validCoords(lat, lng)) return null;
    var g = geomag(lat, lng, altKm || 0, date);
    // Allow a 1-year grace after 2030.0 (WMM error grows slowly); beyond that we refuse rather than guess.
    if (g.year < WMM_VALID_FROM - 0.01 || g.year > WMM_VALID_TO + 1) return null;
    if (!Number.isFinite(g.declination) || g.horizontalNT < 2000) return null;
    return g.declination;
  }

  // ---------------- Device orientation -> heading ----------------
  // Heading (degrees clockwise from MAGNETIC north) of the screen's "up" direction.
  // W3C DeviceOrientation: earth frame x=East, y=North, z=Up; R = Rz(alpha)·Rx(beta)·Ry(gamma).
  // The device +Y axis (top edge) is used when the phone lies flat; as it is raised towards vertical the
  // rear-camera axis (-Z) is blended in, so the reading stays stable in every holding position.
  function headingFromAngles(alpha, beta, gamma) {
    if (!Number.isFinite(alpha) || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
    var a = alpha * D2R, b = beta * D2R, g = gamma * D2R;
    var sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g);
    var yE = -sa * cb, yN = ca * cb;                                  // device +Y in earth frame (horizontal part)
    var zE = -ca * sg - sa * sb * cg, zN = -sa * sg + ca * sb * cg;   // device -Z (rear camera)
    var w = Math.max(0, sb);                                          // blend in rear axis only when top is raised
    var E = yE + w * w * zE, Nn = yN + w * w * zN;
    if (Math.hypot(E, Nn) < 1e-3) return null;
    return norm360(Math.atan2(E, Nn) * R2D);
  }
  // iOS Safari: window.orientation is the native value; elsewhere the Screen Orientation API.
  function screenAngle(win) {
    try {
      if (win && Number.isFinite(win.orientation) && /iP(hone|ad|od)/.test((win.navigator && win.navigator.userAgent) || '')) return norm360(win.orientation);
      var so = win && win.screen && win.screen.orientation;
      if (so && Number.isFinite(so.angle)) return norm360(so.angle);
      if (win && Number.isFinite(win.orientation)) return norm360(win.orientation);
    } catch (e) {}
    return 0;
  }
  // Normalise one DeviceOrientation event. Returns null when it carries no absolute (earth-referenced) heading.
  // { heading (magnetic, screen-up), accuracy (deg or null; -1 = iOS uncalibrated), source }
  function readEvent(ev, screenDeg) {
    if (!ev) return null;
    var s = Number.isFinite(screenDeg) ? screenDeg : 0, h = null, acc = null, src = '';
    if (Number.isFinite(ev.webkitCompassHeading) && ev.webkitCompassHeading >= 0) {
      // iOS: already tilt-compensated, referenced to the device top edge and magnetic north.
      h = ev.webkitCompassHeading; src = 'ios';
      acc = Number.isFinite(ev.webkitCompassAccuracy) ? ev.webkitCompassAccuracy : null;
    } else if (ev.absolute === true || ev.type === 'deviceorientationabsolute') {
      h = headingFromAngles(ev.alpha, ev.beta, ev.gamma); src = 'absolute';
    }
    if (h === null || !Number.isFinite(h)) return null;
    return { heading: norm360(h + s), accuracy: acc, source: src };
  }

  // ---------------- Smoothing ----------------
  // Exponential smoothing on the unit circle with a time constant (frame-rate independent), a dead-band
  // against flicker, and rejection of single-sample spikes (magnetic glitches) that are not confirmed.
  function createSmoother(opts) {
    opts = opts || {};
    var tauSlow = opts.tauSlow || 0.22, tauFast = opts.tauFast || 0.08, deadband = opts.deadband == null ? 0.25 : opts.deadband;
    var spikeDeg = opts.spikeDeg || 50, spikeMs = opts.spikeMs || 160;
    var x = 0, y = 0, has = false, out = null, lastT = 0, pend = null, hist = [];
    function push(h, t) {
      t = Number.isFinite(t) ? t : Date.now();
      if (!has) { x = Math.cos(h * D2R); y = Math.sin(h * D2R); has = true; lastT = t; out = norm360(h); hist = [h]; return out; }
      var cur = norm360(Math.atan2(y, x) * R2D), jump = Math.abs(angleDiff(h, cur));
      if (jump > spikeDeg) {
        if (!pend || Math.abs(angleDiff(h, pend.h)) > 20) { pend = { h: h, t: t }; return out; }
        if (t - pend.t < spikeMs) return out; // not confirmed yet
      }
      pend = null;
      var dt = Math.min(Math.max((t - lastT) / 1000, 0), 0.5); lastT = t;
      var tau = jump > 15 ? tauFast : tauSlow, k = 1 - Math.exp(-dt / tau);
      x += (Math.cos(h * D2R) - x) * k; y += (Math.sin(h * D2R) - y) * k;
      var next = norm360(Math.atan2(y, x) * R2D);
      if (out === null || Math.abs(angleDiff(next, out)) >= deadband) out = next;
      hist.push(h); if (hist.length > 30) hist.shift();
      return out;
    }
    // Circular standard deviation (degrees) of recent raw readings: an honest jitter estimate.
    function spread() {
      if (hist.length < 5) return null;
      var sx = 0, sy = 0; for (var i = 0; i < hist.length; i++) { sx += Math.cos(hist[i] * D2R); sy += Math.sin(hist[i] * D2R); }
      var Rm = Math.min(1, Math.hypot(sx, sy) / hist.length);
      return Math.sqrt(-2 * Math.log(Math.max(Rm, 1e-9))) * R2D;
    }
    function reset() { has = false; out = null; pend = null; hist = []; }
    return { push: push, spread: spread, reset: reset, value: function () { return out; } };
  }

  // Continuous rotation for CSS: picks the equivalent of target closest to prev, so 359° -> 1° turns 2°, not 358°.
  function unwrap(prev, target) { if (!Number.isFinite(prev)) return target; return prev + angleDiff(target, prev); }

  // Accuracy class for the UI, from the iOS reported accuracy or the measured jitter. Never claims more than measured.
  function compassQuality(accuracy, spreadDeg) {
    if (accuracy !== null && accuracy !== undefined && Number.isFinite(accuracy)) {
      if (accuracy < 0) return { level: 'calibrate', deg: null, measured: true };
      return { level: accuracy <= 10 ? 'good' : accuracy <= 25 ? 'fair' : 'poor', deg: Math.round(accuracy), measured: true };
    }
    if (spreadDeg === null || spreadDeg === undefined || !Number.isFinite(spreadDeg)) return { level: 'unknown', deg: null, measured: false };
    return { level: spreadDeg <= 3 ? 'good' : spreadDeg <= 8 ? 'fair' : 'poor', deg: Math.max(1, Math.round(spreadDeg)), measured: false };
  }
  function facing(qibla, heading) {
    var d = Math.abs(angleDiff(qibla, heading));
    return { delta: angleDiff(qibla, heading), level: d <= 5 ? 'on' : d <= 12 ? 'near' : 'off' };
  }
  // Decide whether a new GPS fix should replace the current one (rejects worse, stale or invalid fixes).
  function acceptFix(cur, next, now) {
    if (!next || !validCoords(next.lat, next.lng)) return false;
    if (!Number.isFinite(next.accuracy) || next.accuracy <= 0 || next.accuracy > 50000) return false;
    now = Number.isFinite(now) ? now : Date.now();
    if (Number.isFinite(next.timestamp) && now - next.timestamp > 10 * 60 * 1000) return false;
    if (!cur) return true;
    var moved = metersBetween(cur, next);
    if (next.accuracy <= cur.accuracy) return true;               // better or equal
    if (now - (cur.timestamp || 0) > 30000) return true;          // current is getting old
    return moved > cur.accuracy + next.accuracy;                  // clearly moved beyond both error circles
  }

  var api = {
    KAABA: KAABA, norm360: norm360, angleDiff: angleDiff, validCoords: validCoords,
    qiblaBearing: qiblaBearing, distanceKm: distanceKm, metersBetween: metersBetween,
    geomag: geomag, declination: declination, decimalYear: decimalYear, WMM_VALID_TO: WMM_VALID_TO,
    headingFromAngles: headingFromAngles, screenAngle: screenAngle, readEvent: readEvent,
    createSmoother: createSmoother, unwrap: unwrap, compassQuality: compassQuality, facing: facing, acceptFix: acceptFix
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RRQibla = api;
})(typeof window !== 'undefined' ? window : this);
