// Web Push for Regay Ramazan: VAPID (RFC 8292) + aes128gcm payload encryption (RFC 8291).
// Pure WebCrypto, works in Cloudflare Workers and Node 20+. No secrets live in this file:
// the VAPID private key comes from the Worker secret VAPID_PRIVATE_JWK at runtime.

const enc = new TextEncoder();
export const b64u = {
  encode(bytes) {
    let s = ""; const b = new Uint8Array(bytes);
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  decode(str) {
    const s = String(str).replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(s + "===".slice((s.length + 3) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
};
function concat(...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(len); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

// Allowed push services (prevents the Worker from being used to POST to arbitrary hosts).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export function isAllowedEndpoint(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === "https:" && !u.port && PUSH_HOSTS.some(rx => rx.test(u.hostname)); } catch (e) { return false; }
}

export function vapidPublicKey(jwk) { return concat(new Uint8Array([4]), b64u.decode(jwk.x), b64u.decode(jwk.y)); }

export async function vapidAuthHeader(endpoint, jwk, subject, nowSec = Math.floor(Date.now() / 1000)) {
  const aud = new URL(endpoint).origin;
  const header = b64u.encode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u.encode(enc.encode(JSON.stringify({ aud, exp: nowSec + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: jwk.d, x: jwk.x, y: jwk.y, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(header + "." + claims)));
  return `vapid t=${header}.${claims}.${b64u.encode(sig)}, k=${b64u.encode(vapidPublicKey(jwk))}`;
}

// RFC 8291 encryption. Returns the request body (header + single record).
export async function encryptPayload(plaintext, p256dh, auth, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPublic = b64u.decode(p256dh), authSecret = b64u.decode(auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error("bad subscription keys");
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, ecdh, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const data = concat(typeof plaintext === "string" ? enc.encode(plaintext) : plaintext, new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, data));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}

// Sends one notification. Returns the push service HTTP status (201/202 ok, 404/410 gone).
export const pushDiag = { reason: "" };
export async function sendPush(sub, payload, jwk, subject, { ttl = 900, urgency = "high", topic } = {}) {
  if (!isAllowedEndpoint(sub.endpoint)) return 400;
  const body = await encryptPayload(JSON.stringify(payload), sub.p256dh, sub.auth);
  const headers = { "authorization": await vapidAuthHeader(sub.endpoint, jwk, subject), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", "ttl": String(ttl), "urgency": urgency };
  if (topic) headers.topic = topic;
  const res = await fetch(sub.endpoint, { method: "POST", headers, body });
  // Keep the push service's short error reason (e.g. Apple's {"reason":"BadJwtToken"}) for diagnosis; no secrets in it.
  pushDiag.reason = res.status >= 400 ? (await res.text().catch(() => "")).slice(0, 160) : "";
  return res.status;
}

// Validates a client schedule: [[epochMs, key], ...] for the next days.
export const PRAYER_KEYS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
export function cleanSchedule(list, now = Date.now()) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const e of list.slice(0, 120)) {
    if (!Array.isArray(e) || e.length !== 2) return null;
    const t = Math.round(Number(e[0])), k = e[1];
    if (!Number.isFinite(t) || !PRAYER_KEYS.includes(k)) return null;
    if (t < now - 3600e3 || t > now + 21 * 86400e3) continue;
    out.push([t, k]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.filter((e, i) => i === 0 || e[0] !== out[i - 1][0] || e[1] !== out[i - 1][1]);
}
export function nextDue(schedule, after) { const e = schedule.find(x => x[0] > after); return e ? e[0] : null; }
