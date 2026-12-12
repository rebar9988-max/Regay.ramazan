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
// ---- No inline event handlers (CSP without 'unsafe-inline') ----
// Every on<event>="code" attribute — in the markup and inside HTML strings built by the scripts —
// becomes data-h-<event>="N". The code is compiled once into a function list (__RRH) and one
// delegated listener per event type calls it with `this` = the element, like the browser did.
const HANDLER_RX = /\son(click|change|input|submit|load)=(\\?)"((?:(?!\2").)*)\2"/g;
const scriptSpans = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map(m => [m.index, m.index + m[0].length]);
const inScript = i => scriptSpans.some(([a, b]) => i >= a && i < b);
const codes = new Map();
const decode = c => c.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
html = html.replace(HANDLER_RX, (m, ev, esc, code, offset) => {
  if (code.includes("${")) throw new Error(`Inline handler with interpolation: ${code.slice(0, 80)}`);
  // Inside a JS string literal the code is escaped JS source; in markup it is HTML-encoded.
  const src = inScript(offset) ? code.replace(/\\(.)/g, "$1") : decode(code);
  if (!codes.has(src)) codes.set(src, codes.size);
  return ` data-h-${ev}=${esc}"${codes.get(src)}${esc}"`;
});
if (/\son[a-z]+=\\?["']/.test(html.replace(/<script src="[^"]*"[^>]*><\/script>/g, ""))) {
  const left = html.match(/\son[a-z]+=\\?["'][^"']{0,60}/);
  throw new Error(`Unconverted inline handler: ${left && left[0]}`);
}
const handlerScript = `<script>window.__RRH=[${[...codes.keys()].map(c => `function(event){${c}\n}`).join(",")}];
(function(){var H=window.__RRH;function run(e,t){for(var el=e.target;el&&el!==document;el=el.parentNode){if(el.nodeType!==1)continue;var id=el.getAttribute("data-h-"+t);if(id===null||!H[id])continue;try{if(H[id].call(el,e)===false)e.preventDefault()}catch(err){setTimeout(function(){throw err})}if(e.cancelBubble)break}}
["click","change","input","submit"].forEach(function(t){document.addEventListener(t,function(e){run(e,t)})});
document.addEventListener("load",function(e){var el=e.target;if(el&&el.getAttribute){var id=el.getAttribute("data-h-load");if(id!==null&&H[id])H[id].call(el,e)}},true)})();
</script>`;
if (handlerScript.includes("</script", 10) && handlerScript.indexOf("</script") !== handlerScript.length - 9) throw new Error("handler code must not contain </script>");
// Right after the first head script, before any element that has a handler (e.g. the font <link onload>).
const firstScriptEnd = html.indexOf("</script>") + "</script>".length;
html = html.slice(0, firstScriptEnd) + "\n    " + handlerScript + html.slice(firstScriptEnd);

// ---- CSP hashes of every inline <script> (the Worker sends them; no 'unsafe-inline') ----
const { createHash: sha } = await import("node:crypto");
const scriptHashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => "'sha256-" + sha("sha256").update(m[1], "utf8").digest("base64") + "'");
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/csp-hashes.json"), JSON.stringify({ script: scriptHashes, handlers: codes.size }));
fs.writeFileSync(path.join(root, "dist/app.html"), html);
console.log(`inline handlers compiled: ${codes.size}; inline scripts hashed: ${scriptHashes.length}`);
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
