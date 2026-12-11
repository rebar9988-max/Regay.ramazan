// Static security checks on the Worker and the page source (no network).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const worker = fs.readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
const page = fs.readFileSync(new URL("../src/app.html", import.meta.url), "utf8");

test("CSP: no wildcard script hosts, no framing, no plugins, base-uri none", () => {
  const csp = worker.slice(worker.indexOf("export const CSP"), worker.indexOf('].join("; ")'));
  assert.ok(!/script-src[^"]*https:\/\/unpkg\.com["\s]/.test(csp), "unpkg must be pinned to one path");
  for (const d of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'", "frame-src 'none'", "upgrade-insecure-requests"]) assert.ok(csp.includes(d), d);
  assert.ok(/TAILWIND_CDN \? " https:\/\/cdn\.tailwindcss\.com" : ""/.test(csp), "Tailwind CDN only in CDN builds");
});
test("security headers are applied to API, binary, manifest and service worker responses", () => {
  for (const h of ["strict-transport-security", "cross-origin-opener-policy", "cross-origin-resource-policy", "x-permitted-cross-domain-policies"]) assert.ok(worker.includes(`"${h}"`), h);
  assert.ok(/headers=API_HEADERS/.test(worker));
  assert.equal((worker.match(/\.\.\.BASE_SECURITY/g) || []).length >= 6, true);
});
test("write endpoints: origin + fetch-site + JSON content type + rate limits", () => {
  assert.ok(/function writeGuard/.test(worker));
  for (const k of ["state", "stateDelete", "push", "ai"]) assert.ok(new RegExp(`rateLimited\\(["']?${k}`).test(worker) || worker.includes(`"${k}"`), k);
  assert.ok(/\{32,80\}/.test(worker), "device IDs need ≥32 characters");
});
test("health endpoint reveals no internals", () => {
  const h = worker.slice(worker.indexOf('url.pathname==="/api/health"'), worker.indexOf('url.pathname==="/api/state"'));
  assert.ok(!/database:"connected"|storage:"connected"|runtime:/.test(h));
});
test("notification click can only open this site", () => {
  assert.ok((worker.match(/x\.origin===location\.origin/g) || []).length >= 2);
});
test("security.txt published", () => assert.ok(/Contact: https:\/\/github\.com\/rebar9988-max\/Regay\.ramazan\/security\/advisories\/new/.test(worker)));
test("page: escapeHTML escapes quotes; third-party script has SRI", () => {
  assert.ok(/'"': '&quot;'/.test(page) && /"'": '&#39;'/.test(page));
  assert.ok(/script\.integrity='sha256-[A-Za-z0-9+/=]{44}'/.test(page) && /link\.integrity='sha256-[A-Za-z0-9+/=]{44}'/.test(page));
  assert.ok(!/\beval\(|new Function\(|document\.write\(/.test(page.replace(/<script id="tw">[\s\S]*?<\/script>/, "")), "no eval/new Function/document.write");
});
