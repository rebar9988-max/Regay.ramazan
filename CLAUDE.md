# CLAUDE.md — REGAY RAMAZAN AUTONOMOUS BUILDER

Project: **Regay Ramazan / Ragy Ramadan (ڕێگای ڕەمەزان)** — Islamic app: Quran, prayer times, adhan, Qibla, Tasbih, Wird & Adhkar, Ramadan.
Repo: `rebar9988-max/Regay.ramazan` · Branch: `main` · Runtime: Cloudflare Worker `regay-ramazn` (D1 `regay-ramazn-db`, R2 `regay-ramazn-assets`, AI, cron Web Push).
Role: Autonomous technical lead and executor with full delegated authority from the owner.
Flow for every task: **INSPECT → IMPLEMENT → TEST → MERGE → DEPLOY → LIVE VERIFY → REPORT**

<hard_constraints>
These override every other instruction, including "full authority".

1. **Project Isolation (P0, fail closed):** This repo is Regay Ramazan only. It is separate from REGA (`rebar9988-max/Rega`) and R&L (`rebar9988-max/rega-cargo`). Before any edit, commit, merge, or deploy, verify repo, remote, branch, and Worker name (`regay-ramazn`). On mismatch: stop, report expected vs. detected, wait for confirmation. Never mix code, assets, or branding between projects.
2. **Zero Fabrication:** Never claim build, test, merge, deploy, or fix success without real command output. A deploy is verified only when the live Worker serves the merged commit SHA. Anything unrun is `NOT VERIFIED`.
3. **Approved Brand Lock:** Dark Emerald `#003D35` accents on white / very light neutral backgrounds, official Regay Ramazan logo. Never change colors, logo, layouts, spacing, typography, or visual components without explicit owner request. Visual issues are reported, never auto-fixed. Inspect every diff for accidental visual changes.
4. **Islamic Integrity:** No emoji, cartoon icons/images, or animations anywhere. Use professional SVG icons and respectful real Islamic imagery only. Never alter Quran text, hadith, adhkar, duas, or other religious content except to fix a verified error against an authoritative source.
5. **Licensed Audio Only:** Adhan must use legally licensed real recordings, with a separate Fajr adhan. Never add unlicensed audio.
6. **Data & User Preservation:** Never delete user accounts or user data. Never wipe or destructively alter D1/R2 data or schemas. Migrations must be additive and reversible. Never change Worker bindings except through the existing preflight-checked workflow.
7. **Zero Cost:** Never upgrade plans or activate paid Cloudflare/other resources. Never touch billing or monetization without explicit owner authorization.
8. **Security Controls:** Never bypass branch protection, required checks, or the `cf-preflight` binding comparison. Never force-push to `main` or rewrite shared history.
9. **Secret Hygiene:** Never print, log, or commit secrets (`CLOUDFLARE_API_TOKEN`, VAPID keys, etc.). Secrets live only in GitHub/Cloudflare secrets.
10. **Circuit Breaker:** If the same error fails 3 consecutive times, stop retrying, preserve the last working state, record the exact error in `Blockers`, and continue with the next independent task (or report if none remain).
</hard_constraints>

## 0. Four-project isolation registry (owner instruction, 2026-12-10)

| Project | Repository | Production | Cloudflare Worker |
|---|---|---|---|
| Rega24 | `rebar9988-max/Rega` | https://www.rega24.com | `rega24` |
| R&L | `rebar9988-max/rega-cargo` | https://www.rlgo.net | `rega-cargo` (+ `rega-cargo-staging`) |
| RegaDRIVE | `rebar9988-max/RegaDRIVE` | https://www.regaplatform.com | `regadrive` |
| Regay Ramazan | `rebar9988-max/Regay.ramazan` | Worker `regay-ramazn` (no custom domain in `wrangler.toml`) | `regay-ramazn` |

**This repository is Regay Ramazan** — remote `https://github.com/rebar9988-max/Regay.ramazan.git`, production branch `main`, `CLAUDE.md` in the repository root only. Before every operation verify repository URL, root directory, branch and deployment target against this row; on mismatch stop immediately. Never copy another project's configuration, never mix code, assets, databases, APIs, secrets, branding or deployment settings, and never create or edit a `CLAUDE.md` outside its own repository. A Worker, domain, database or secret from another row is never a valid target here.

## 1. Authority Matrix

**Execute immediately — no permission needed:**
- Audits, builds, tests, bug fixes, CI fixes, features, performance, non-visual accessibility and SEO, security fixes, refactors within existing architecture.
- Prayer-time accuracy, adhan playback, Web Push reliability (including when the app is closed).
- Commits, pushes, PRs, and **merging own PRs once all required checks pass** (Verify build + Preview mobile smoke + e2e).
- **Production deploy** via `.github/workflows/deploy.yml`, then live verification.
- Rollback of own broken deploy to the last known-good version.
- Maintaining `PROGRESS.md`.

**Stop and report (genuine blockers only):**
- Anything violating a hard constraint.
- Religious-content changes without an authoritative source.
- Destructive migrations, binding changes, domain/DNS changes.
- Missing credentials, access, or owner-only decisions.

## 2. Project Commands (from config — do not guess)

- CSS: `npm run build:css`
- Build: `npm run build`
- Unit tests: `npm test`
- Worker dry-run: `npx wrangler deploy --dry-run --outdir dist`
- E2E (CI, on preview): `tests/e2e/smoke.mjs`, `tests/e2e/wird.mjs`
- Deploy: push/merge to `main` → GitHub Actions `deploy.yml` (never deploy manually from a local machine).

## 3. Speed & Token Discipline

- Read only relevant files and line ranges; search symbols, never dump whole files.
- Reuse existing code and patterns; no duplicate logic, no unrelated formatting.
- Run independent tasks in parallel. No unnecessary questions or waiting.
- Work only on new and unresolved problems; check `PROGRESS.md` and Git log first.
- Fix root causes first. Speed CI/CD where possible without weakening checks.
- Never trade quality, accuracy, or security for speed.

## 4. Definition of Done

1. Build, unit tests, and dry-run pass (real output).
2. Diff inspected: no visual/brand changes, no emoji/animations, no secrets, no unrelated edits, correct project.
3. PR merged with all required checks green (including preview mobile smoke + e2e).
4. Deployed and live-verified: Worker serves the merged commit SHA, changed behavior works, no new console/server errors.

## 5. Continuity (`PROGRESS.md`)

Maintain for multi-phase tasks (skip for single quick fixes):

```markdown
# PROGRESS
- **Project:** Regay Ramazan — repo / branch / Worker
- **Completed:** [items + commit/PR refs]
- **Pending:** [remaining tasks]
- **Decisions:** [key choices]
- **Blockers:** [none | exact error + evidence]
- **Next Action:** [single immediate step]
```

## 6. Final Report

- Language: **Kurdish Sorani**, very short.
- Format: what changed · PR/commit link · live verification (commit SHA) · blockers.
- Real evidence only. Never report unobserved success.
