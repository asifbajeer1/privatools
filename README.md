# PrivaTools

PrivaTools is a collection of browser-based PDF, image, text, spreadsheet, calculator, and developer utilities built with Next.js.

## Features

The current Pages Router tree contains these routes:

- `/` — searchable tool directory.
- `/categories/*` — six category pages linking to the tools in each category.
- `/text/*` — text counters, formatting, cleaning, comparison, and generators.
- `/calculators/*` — age, BMI, discount, percentage, and unit calculations.
- `/excel/*` — CSV and JSON conversion, formatting, and deduplicating tools.
- `/image/*` — image compression, conversion, cropping, and resizing.
- `/pdf/*` — PDF merge, split, rotate, extract, delete, and JPEG conversion tools.
- `/developer/*` — URL encoding, Base64, and UUID utilities.

## Technology

- Next.js 16
- React 19
- TypeScript 5
- Tailwind CSS 3 with PostCSS and Autoprefixer
- Node.js 22.12 or newer (required by the package manifest)
- npm and the committed `package-lock.json`

## Requirements

Install a supported Node.js version (22.12 or newer) and npm. Use the npm version bundled with your Node installation or a compatible modern npm release.

## Installation and development

From the repository root:

```bash
npm ci
npm run dev
```

Open the local URL printed by Next.js (normally `http://localhost:3000`).

## Build and run

```bash
npm run build
npm run start
```

`npm run start` serves the production build and should be run after `npm run build`.

## Validation commands

```bash
npm test
npm run typecheck
npm run lint
SITE_URL=https://preview.example.net npm run build
npm run test:e2e:chromium
npm run test:e2e:firefox
npm run test:e2e:webkit
npm run cf:preview:check
```

## Environment configuration

The application does not require application-specific environment variables for normal browser-only tool use. For sitemap and robots generation, set `SITE_URL` to the public HTTPS origin. `URL` remains supported as a Netlify compatibility fallback. Do not add secrets to the repository or expose server-only credentials through `NEXT_PUBLIC_*` variables.

For local Cloudflare preview or deployment, configure `SITE_URL` as the preview or production HTTPS origin. `.dev.vars.example` shows the local variable format; copy it to `.dev.vars` for local use and keep real deployment values in the hosting provider's environment settings.

## Repository structure

```text
src/
  pages/
    _app.tsx
    index.tsx
    calculators/percentage.tsx
    excel/csv-cleaner.tsx
    text/word-counter.tsx
  styles/
    globals.css
next.config.mjs
postcss.config.cjs
tailwind.config.cjs
open-next.config.ts
wrangler.jsonc
wrangler.preview.jsonc
tsconfig.json
package.json
package-lock.json
netlify.toml
```

Pages Router files under `src/pages` define the application routes. Global Tailwind directives are imported by `src/pages/_app.tsx`. Keep shared components and business logic in appropriately named `src/components` and `src/lib` directories as those are introduced; do not retain nested copies of page source as components.

## Deployment

Cloudflare Workers with OpenNext is the intended hosting and deployment direction. The production configuration is `wrangler.jsonc`; the isolated preview configuration is `wrangler.preview.jsonc`. Build and package the preview locally with:

```bash
npm run cf:preview:check
```

`npm run cf:preview` performs the same checks and then starts a local-only Worker. The commands set the preview build-time `SITE_URL` and `PRIVATOOLS_PREVIEW=1`, verify the generated `noindex` header, and use a unique temporary dry-run output. `PRIVATOOLS_BUILD_ID` optionally labels responses via `X-PrivaTools-Build`. For the browser suites, build with the expected `SITE_URL` before running tests, or provide `PLAYWRIGHT_BASE_URL` for the intended server.

The production canonical origin is `https://privatools.click`. Build the release candidate and check the bundle locally:

```bash
SITE_URL=https://www.privatools.click PRIVATOOLS_PREVIEW=0 npm run cf:build -- --config wrangler.jsonc
npx wrangler versions upload --config wrangler.jsonc --dry-run
```

The production config sets the non-secret `SITE_URL` Worker variable. The build-time value supplies canonical tags, `robots.txt`, and the sitemap. Follow the [controlled release runbook](docs/production-release.md) to verify the GitHub-connected upload-only workflow, record the active version, and obtain approval for the domain and production activation.

The preview build adds `X-Robots-Tag: noindex`. It targets the `privatools-preview` Worker and its `WORKER_SELF_REFERENCE`, uses the account's workers.dev hostname, and disables per-version Preview URLs. It intentionally declares no D1 bindings or feedback secret, so visitor recording and feedback storage remain unavailable there. Keep Cloudflare Access enabled for the preview.

`netlify.toml` remains as a temporary compatibility/fallback option. Account access and live Netlify deployment are unverified, and the existence of `netlify.toml` does not make Netlify an active deployment target.

## Privacy and safety

The utility interfaces are intended to process user-entered content in the browser. This repository review is not a network-level audit of a deployed site, and it does not verify hosting logs, browser extensions, third-party services, or future integrations. Do not treat client-side processing as proof that no data is transmitted. Avoid sending user content to analytics, external APIs, or logs; verify production network behavior and hosting configuration before making stronger privacy claims.

## Contributing and safety requirements

- Work on an approved feature branch and keep `main` unchanged until release approval.
- Preserve the existing lockfile and use `npm ci` for reproducible installs.
- Run and report the checks actually available for your change; do not claim unexecuted tests passed.
- Add regression tests for utility behavior before changing parsing or calculation logic.
- Do not commit credentials, private data, generated build output, or local environment files.
- Check references and imports before moving or removing source files.

## Visitor counting and feedback

Both endpoints use request-scoped Cloudflare bindings. Visitor counting uses `PRIVATOOLS_DB` and `PRIVATOOLS_HMAC_KEY`. Feedback uses a separate `FEEDBACK_DB` binding, `FEEDBACK_HMAC_KEY` secret and `FEEDBACK_ENABLED=1`. Each service requires the intended HTTPS `SITE_URL`. Keep database bindings separate across isolated test environments and production.

See the [release runbook](docs/production-release.md) for D1 provisioning, migrations, owner review, retention, Google setup and rollout. Plain Next.js builds do not expose these services without Cloudflare bindings.

Verify the Worker and its API routes locally with isolated test D1 databases:

```bash
npm run cf:build
npx wrangler versions upload --dry-run --outdir /tmp/privatools-worker
node tests/worker-engagement.mjs /tmp/privatools-worker/worker.js
```
