// Builds dist/app.html from src/app.html.
// - Inlines <!-- @inline path --> markers as <script> blocks (one source of truth, unit-testable modules).
// - If dist/tailwind.css exists (built in CI with the Tailwind CLI), it replaces the Tailwind Play CDN,
//   so production does not compile CSS in the browser. Without it the CDN stays (local fallback).
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let html = fs.readFileSync(path.join(root, "src/app.html"), "utf8");

html = html.replace(/<!-- @inline ([\w./-]+) -->/g, (_, file) => {
  const code = fs.readFileSync(path.join(root, file), "utf8");
  if (code.includes("</script")) throw new Error(`${file} must not contain </script>`);
  return `<script>\n${code}\n</script>`;
});
if (/@inline/.test(html)) throw new Error("Unresolved @inline marker");

const twPath = path.join(root, "dist/tailwind.css");
const cdnRx = /<script src="https:\/\/cdn\.tailwindcss\.com" defer><\/script>/;
if (!cdnRx.test(html)) throw new Error("Tailwind CDN block not found in src/app.html");
let mode = "cdn";
if (fs.existsSync(twPath)) {
  const css = fs.readFileSync(twPath, "utf8");
  if (css.length < 5000) throw new Error("dist/tailwind.css looks incomplete");
  html = html.replace(cdnRx, "");
  // The Play CDN appended its styles at the end of <head>; keep the same cascade order.
  html = html.replace("</head>", `<style id="tw">${css}</style>\n</head>`);
  mode = "static";
}
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/app.html"), html);
console.log(`dist/app.html: ${(html.length / 1024).toFixed(1)} KiB, tailwind=${mode}`);

// Subresource Integrity: the Leaflet hashes in app.html must match the files unpkg serves.
// Checked whenever the network is reachable (always in CI); a mismatch stops the build.
if (process.env.CI || process.env.VERIFY_SRI) {
  const { createHash } = await import("node:crypto");
  for (const [file, rx] of [["leaflet.js", /script\.integrity='(sha256-[^']+)'/], ["leaflet.css", /link\.integrity='(sha256-[^']+)'/]]) {
    const want = (html.match(rx) || [])[1];
    if (!want) throw new Error(`SRI hash for ${file} missing in app.html`);
    const res = await fetch(`https://unpkg.com/leaflet@1.9.4/dist/${file}`);
    if (!res.ok) throw new Error(`SRI check: unpkg ${file} HTTP ${res.status}`);
    const got = "sha256-" + createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("base64");
    if (got !== want) throw new Error(`SRI mismatch for ${file}: app.html has ${want}, unpkg serves ${got}`);
    console.log(`SRI ok: ${file}`);
  }
}
