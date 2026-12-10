import test from 'node:test'; import assert from 'node:assert';
import { b64u, encryptPayload, vapidAuthHeader, vapidPublicKey, isAllowedEndpoint, cleanSchedule, nextDue } from '../src/push.js';

const subtle = crypto.subtle;
async function hkdf(salt, ikm, info, len) { const k = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8)); }
const te = new TextEncoder(), cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

test('aes128gcm payload decrypts on the receiver side (RFC 8291)', async () => {
  const ua = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPub = new Uint8Array(await subtle.exportKey('raw', ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const msg = JSON.stringify({ title: 'کاتی نوێژی نیوەڕۆ', kind: 'regular' });
  const body = await encryptPayload(msg, b64u.encode(uaPub), b64u.encode(auth));
  const salt = body.slice(0, 16), rs = new DataView(body.buffer, body.byteOffset).getUint32(16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  assert.strictEqual(rs, 4096); assert.strictEqual(idlen, 65);
  const asKey = await subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, ua.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, cat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const pt = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  assert.strictEqual(pt[pt.length - 1], 2);
  assert.strictEqual(new TextDecoder().decode(pt.slice(0, -1)), msg);
});

test('VAPID JWT is a valid ES256 signature with the right audience', async () => {
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await subtle.exportKey('jwk', kp.privateKey);
  const h = await vapidAuthHeader('https://fcm.googleapis.com/fcm/send/abc', jwk, 'https://example.org');
  const m = h.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/); assert.ok(m);
  const claims = JSON.parse(new TextDecoder().decode(b64u.decode(m[2])));
  assert.strictEqual(claims.aud, 'https://fcm.googleapis.com'); assert.ok(claims.exp > Date.now() / 1000);
  assert.deepStrictEqual(b64u.decode(m[4]), vapidPublicKey(jwk));
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, b64u.decode(m[3]), te.encode(m[1] + '.' + m[2])));
});

test('only real push services are accepted as endpoints', () => {
  for (const ok of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/QK', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(isAllowedEndpoint(ok), ok);
  for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x', 'https://localhost/x', 'https://push.apple.com.evil.net/', 'https://fcm.googleapis.com:8443/x', 'not a url']) assert.ok(!isAllowedEndpoint(bad), bad);
});

test('schedule validation, ordering, dedupe and next due', () => {
  const now = Date.UTC(2026, 11, 10, 6, 0);
  const s = cleanSchedule([[now + 3e5, 'dhuhr'], [now + 1e5, 'fajr'], [now + 1e5, 'fajr'], [now - 7200e3, 'isha'], [now + 30 * 86400e3, 'asr']], now);
  assert.deepStrictEqual(s, [[now + 1e5, 'fajr'], [now + 3e5, 'dhuhr']]);
  assert.strictEqual(cleanSchedule([[now, 'sunrise']], now), null);
  assert.strictEqual(cleanSchedule('x', now), null);
  assert.strictEqual(nextDue(s, now + 1e5), now + 3e5); assert.strictEqual(nextDue(s, now + 4e5), null);
});
