// Ensures the Worker secret VAPID_PRIVATE_JWK exists. Generated once in CI with WebCrypto
// and piped straight into `wrangler secret put` — the key is never printed or committed.
import { execFileSync, spawnSync } from "node:child_process";
const W = ["--yes", `wrangler@${process.env.WRANGLER_VERSION || "4"}`];
const list = JSON.parse(execFileSync("npx", [...W, "secret", "list", "--format", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }) || "[]");
if (list.some(s => s.name === "VAPID_PRIVATE_JWK")) { console.log("VAPID_PRIVATE_JWK already set"); process.exit(0); }
const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const { kty, crv, d, x, y } = await crypto.subtle.exportKey("jwk", kp.privateKey);
const r = spawnSync("npx", [...W, "secret", "put", "VAPID_PRIVATE_JWK"], { input: JSON.stringify({ kty, crv, d, x, y }), stdio: ["pipe", "ignore", "inherit"] });
if (r.status !== 0) { console.error("::error::could not set VAPID_PRIVATE_JWK"); process.exit(1); }
console.log("VAPID_PRIVATE_JWK created");
