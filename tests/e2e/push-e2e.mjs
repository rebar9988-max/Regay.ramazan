// Live end-to-end Web Push check (read-only except one temporary test subscription that is removed).
// Real browser (Google Chrome) → real push service (FCM) → Worker cron → service worker notification.
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = (process.env.LIVE_URL || '').replace(/\/$/, '');
const out = (k, v) => { console.log(`${k}: ${v}`); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| ${k} | ${v} |\n`); };
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n### Web Push end-to-end — ${url}\n| check | result |\n|---|---|\n`);
// Push is disabled in off-the-record profiles, so use a real (persistent) Chrome profile.
const os = await import('node:os'), path = await import('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-push-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chrome', headless: false, args: ['--no-first-run'], ignoreDefaultArgs: ['--disable-background-networking', '--disable-component-update'] });
await ctx.grantPermissions(['notifications'], { origin: url });
const cdp = await ctx.browser()?.newBrowserCDPSession?.().catch(() => null) || await ctx.newCDPSession(await ctx.newPage());
for (const permission of [{ name: 'notifications' }, { name: 'push', userVisibleOnly: true }]) { try { await cdp.send('Browser.setPermission', { permission, setting: 'granted', origin: url }); } catch (e) { console.log('setPermission', permission.name, e.message); } }
const browser = { close: () => ctx.close() };
// Turn the app's own prayer alerts off in this test browser so it doesn't race the test with its own subscription.
await ctx.addInitScript(() => { try { localStorage.setItem('regay_ramazan_adhan_alerts', '{}'); } catch (e) {} });
const page = await ctx.newPage(); let ok = false;
try {
  await page.goto(url, { waitUntil: 'load' });
  const r = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const kr = await fetch('/api/push/key', { cache: 'no-store' }); if (!kr.ok) return { error: 'key ' + kr.status };
    const { key } = await kr.json(); const b = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(b, c => c.charCodeAt(0)) });
    const at = Date.now() + 20000;
    const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), schedule: [[at, 'dhuhr']], names: { dhuhr: 'نیوەڕۆ (CI)' }, city: 'CI test' }) });
    return { status: res.status, body: await res.json(), host: new URL(sub.endpoint).host, at };
  });
  out('subscribe', JSON.stringify(r));
  if (r.status === 200) {
    for (let i = 0; i < 60 && !ok; i++) {
      await page.waitForTimeout(5000);
      const n = await page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(x => ({ title: x.title, tag: x.tag, kind: x.data && x.data.kind })));
      const hit = n.find(x => x.tag === 'adhan-dhuhr-' + r.at);
      if (hit) { ok = true; out('push notification received (exact tag)', '✅ ' + JSON.stringify(hit) + ` after ~${(i + 1) * 5}s`); }
    }
    if (!ok) out('push notification received (exact tag)', '❌ none with tag adhan-dhuhr-' + r.at + ' within 300 s');
  }
} catch (e) { out('error', String(e && e.message || e).slice(0, 300)); }
finally {
  if (!ok) out('cleanup', 'kept test subscription for diagnosis (meta.last in D1)'); else try { await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { await fetch('/api/push/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); } }); out('cleanup', 'test subscription removed'); } catch (e) {}
  await browser.close();
}
process.exit(ok ? 0 : 1);
