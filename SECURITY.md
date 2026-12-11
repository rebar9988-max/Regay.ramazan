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
- Strict Content-Security-Policy (no framing, no plugins, pinned third-party script path with
  Subresource Integrity), HSTS, COOP/CORP and other security headers on every response.
- All write endpoints accept only same-site JSON requests, are size-limited and rate-limited;
  the AI assistant also has a daily quota per address.
- Push subscriptions are accepted only for known browser push services.
- CI runs unit tests, CodeQL and live security checks on every change and deployment.
