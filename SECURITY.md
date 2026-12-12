# Security policy — ڕێگای ڕەمەزان (Regay Ramazan)

## Reporting a vulnerability

Please report security problems **privately** through GitHub:
<https://github.com/rebar9988-max/Regay.ramazan/security/advisories/new>

Do not open a public issue for a vulnerability. Include the affected URL or file, steps to
reproduce and the impact. You will get an answer within 7 days. Please give us a reasonable time
to fix the problem before you publish anything.

The same address is published at `/.well-known/security.txt` (RFC 9116).

## Scope

- The web app and its API: `https://regay-ramazn.rebar9988.workers.dev`
- This repository (Cloudflare Worker, client code, CI/CD)

Out of scope: denial-of-service by volume, findings that need a rooted or compromised device,
and third-party services (Aladhan, alquran.cloud, OpenStreetMap, Google Fonts, unpkg).

## What the app does to protect users

- No accounts and no passwords. Personal data stays on the device; the optional cloud backup is
  keyed by a random 122-bit device ID.
- Strict Content-Security-Policy: no `'unsafe-inline'` for scripts (inline scripts are SHA-256 pinned
  at build time, inline event handlers are compiled into one script and refused as attributes),
  no framing, no plugins, pinned third-party script path with Subresource Integrity, HSTS, COOP/CORP and other security headers on every response.
- All write endpoints accept only same-site JSON requests, are size-limited and rate-limited;
  the AI assistant also has a daily quota per address.
- Push subscriptions are accepted only for known browser push services.
- CI runs unit tests, CodeQL and live security checks on every change and deployment.

## Rollback and recovery

- **Automatic:** if any live check fails after a production deploy, CI runs `wrangler rollback`
  and the previous stable version serves 100% of traffic again (D1 data is not touched).
- **Code:** every deployment is a Cloudflare Worker version. Roll back in the Cloudflare dashboard
  (Workers → regay-ramazn → Deployments) or with `npx wrangler rollback` to the previous version.
  Reverting the merge commit on `main` redeploys the previous code through CI.
- **Data:** D1 keeps point-in-time history (Time Travel). Restore with
  `npx wrangler d1 time-travel restore <database> --timestamp <ISO time>` after checking with
  `npx wrangler d1 time-travel info <database>`. Never run destructive migrations on production.
- Schema changes are additive only (`CREATE TABLE IF NOT EXISTS` / new columns).

## Known limitations (open items, tracked)

| Item | Status | Why / next step |
|---|---|---|
| CSP `style-src 'unsafe-inline'` | Open (low) | Scripts no longer need it (every inline script is hash-pinned, handler attributes are refused with `script-src-attr 'none'`). Styles still use inline `style` attributes; style injection cannot run code. |
| Rate limiting is per Worker isolate | Open (partial) | Bursts from one address are capped; a global limit needs Cloudflare Rate Limiting Rules, which need a custom domain (not available on `workers.dev`). The AI endpoint keeps a durable daily quota in D1. |
| GitHub: private vulnerability reporting, Dependabot security updates | Not verified | Must be switched on by the owner: Settings → Code security. The CI session has no permission (HTTP 403). |
| Cloudflare WAF, Rate Limiting Rules, SSL/TLS Full (strict), DNSSEC, Bot Fight Mode | Not verified | Zone-level features: available (free) once a custom domain is attached; `workers.dev` has no zone settings. DDoS protection is always on at Cloudflare's edge. |
| D1 Time Travel retention | Not verified | Point-in-time restore exists; retention for this account was not checked. |
