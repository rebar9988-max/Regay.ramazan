// Preflight for deploying the regay-ramazn Worker.
// - Reads the LIVE Worker settings from the Cloudflare API (read-only).
// - Fails if the live bindings don't match wrangler.toml (prevents breaking production).
// - Writes the live compatibility date/flags, observability and workers.dev state
//   into wrangler.toml so the deploy keeps production config unchanged.
// - Outputs the production URLs to verify after deploy.
// Never prints the token or secret values: only binding names and types.
import fs from "node:fs";

const SCRIPT = "regay-ramazn";
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
if (!TOKEN) fail("CLOUDFLARE_API_TOKEN secret is missing.");

const EXPECTED = [
  { type: "d1", name: "DB", id: "b1fdfea6-002b-4b98-b14a-be1bd990da0b" },
  { type: "r2_bucket", name: "ASSETS", bucket_name: "regay-ramazn-assets" },
  { type: "ai", name: "AI" },
];
// Bindings that wrangler keeps (keep_vars / secrets) and that are not in wrangler.toml.
const PRESERVED_TYPES = new Set(["plain_text", "secret_text", "json"]);

function fail(msg) { console.error("::error::" + msg); process.exit(1); }
async function cf(path, optional = false) {
  const r = await fetch("https://api.cloudflare.com/client/v4" + path, { headers: { Authorization: "Bearer " + TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) {
    if (optional) return null;
    fail(`Cloudflare API ${path.replace(/accounts\/[^/]+/, "accounts/***")} failed: HTTP ${r.status} ${(j.errors || []).map(e => e.message).join("; ")}`);
  }
  return j.result;
}

let account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!account) {
  const accounts = await cf("/accounts");
  if (!accounts || accounts.length !== 1) fail(`Token sees ${accounts?.length ?? 0} accounts; set the CLOUDFLARE_ACCOUNT_ID secret.`);
  account = accounts[0].id;
}
console.log(`::add-mask::${account}`);

const settings = await cf(`/accounts/${account}/workers/scripts/${SCRIPT}/settings`);
const live = settings.bindings || [];
console.log("Live bindings:", live.map(b => `${b.name}(${b.type})`).join(", ") || "none");

const problems = [];
for (const exp of EXPECTED) {
  const got = live.find(b => b.name === exp.name);
  if (!got) { problems.push(`missing live binding ${exp.name}`); continue; }
  for (const [k, v] of Object.entries(exp)) if (got[k] !== v) problems.push(`binding ${exp.name}: ${k} differs from wrangler.toml`);
}
for (const b of live) {
  if (!EXPECTED.some(e => e.name === b.name) && !PRESERVED_TYPES.has(b.type))
    problems.push(`live binding ${b.name}(${b.type}) is not in wrangler.toml and would be removed`);
}
if (problems.length) fail("Binding check failed, deploy stopped:\n- " + problems.join("\n- "));
console.log("Binding check passed.");

const sub = await cf(`/accounts/${account}/workers/scripts/${SCRIPT}/subdomain`, true);
const workersDev = sub ? !!sub.enabled : true;
const previewUrls = sub && typeof sub.previews_enabled === "boolean" ? sub.previews_enabled : null;

let toml = fs.readFileSync("wrangler.toml", "utf8");
const top = [];
if (settings.compatibility_date) toml = toml.replace(/^compatibility_date = .*$/m, `compatibility_date = "${settings.compatibility_date}"`);
if (settings.compatibility_flags?.length) top.push(`compatibility_flags = ${JSON.stringify(settings.compatibility_flags)}`);
top.push(`workers_dev = ${workersDev}`);
if (previewUrls !== null) top.push(`preview_urls = ${previewUrls}`);
toml = toml.replace(/^keep_vars = true$/m, m => m + "\n" + top.join("\n"));
const o = settings.observability;
if (o && typeof o.enabled === "boolean") {
  toml += `\n[observability]\nenabled = ${o.enabled}\n`;
  if (typeof o.head_sampling_rate === "number") toml += `head_sampling_rate = ${o.head_sampling_rate}\n`;
  if (o.logs && typeof o.logs.enabled === "boolean") {
    toml += `\n[observability.logs]\nenabled = ${o.logs.enabled}\n`;
    if (typeof o.logs.invocation_logs === "boolean") toml += `invocation_logs = ${o.logs.invocation_logs}\n`;
  }
}
fs.writeFileSync("wrangler.toml", toml);
console.log(`Live config applied: compatibility_date=${settings.compatibility_date}, flags=${JSON.stringify(settings.compatibility_flags || [])}, workers_dev=${workersDev}, observability=${o?.enabled ?? "unset"}`);

const urls = [];
if (process.env.PRODUCTION_URL) urls.push(process.env.PRODUCTION_URL.replace(/\/$/, ""));
const domains = await cf(`/accounts/${account}/workers/domains?service=${SCRIPT}`, true);
for (const d of domains || []) if (d.hostname) urls.push("https://" + d.hostname);
if (workersDev) {
  const acc = await cf(`/accounts/${account}/workers/subdomain`, true);
  if (acc?.subdomain) urls.push(`https://${SCRIPT}.${acc.subdomain}.workers.dev`);
}
const unique = [...new Set(urls)];
if (!unique.length) fail("No production URL found; set the PRODUCTION_URL repository variable.");
console.log("Production URLs:", unique.join(" "));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `urls=${unique.join(" ")}\n`);
