# PrivaTools production audit

## Phase 0 baseline · 30 November 2026 UTC

- Local and GitHub feature branch `feature/privatools-production-restoration` matched `8bcdbefd6ab8a5e779f32dff0bc41beeaf679f2d`. GitHub default `main` was `0c340b312ccf83093da1936a80951a7e3c6727b3` and `deployment/cloudflare-workers` was `1e793230f810f5b544231c2252a622996c8a74cd`. Neither the feature tree nor default tree contains checked-in GitHub Actions deployment workflows. Five pre-existing untracked reports and `test-results/` were present.
- Wrangler deployment metadata showed `privatools` at 100% on `bd1de4a2-5c3a-4cce-80bc-9fcca4997f60`, deployed on November 29 at 13:57:48 UTC with message “Activate approved GitHub-built PrivaTools release”. This is the rollback version. The version has `SITE_URL=https://privatools.click`, ASSETS and a self-reference. The successful GitHub Workers Builds check on the feature SHA identifies this exact Worker version. Build `1a356d34-d12d-4dcd-beb5-5542e842360e` completed shortly after version upload and about five minutes before separate activation.
- Both hosts resolve to Cloudflare and served a certificate for the apex and wildcard, valid through February 27, 2027 UTC at audit time. HTTPS apex served 200. HTTPS www served 301 to apex. The sampled HTTP apex tool served 200 directly. Dashboard rule definitions, custom-domain ownership and unrelated DNS record inventory require separate zone inspection before cutover.
- All 38 sitemap URLs returned direct 200 responses with a matching apex canonical, description markup and one H1. Twenty titles rendered empty in the sampled HTML across six categories, six PDF pages, five text utilities and three developer tools. These templates used multiple React children in the title element. These include all six categories and 29 tools. No `X-Robots-Tag` was returned on those pages. Robots allowed crawling and pointed at the apex sitemap. A sampled nonexistent route returned 404. Category pages and legal pages lacked Open Graph titles. Crawler user-agent samples returned 200 for home, robots and sitemap. These samples do not establish verified crawler access or Google indexing. Search Console evidence is required to diagnose actual index coverage and performance.
- Feedback capability returned HTTP 200 with `{"available":false}`. The deployed version lacks the D1 and HMAC bindings that the endpoint requires and has no provider bindings for the existing mandatory Resend path. The D1 list was empty. This accounts for the form’s unavailable state before a submission reaches the database or provider.
- `/about`, `/contact` and `/ads.txt` returned 404. The home page had an About section. The source had no ad integration and the live CSP restricts third-party scripts and frames. The AdSense account and review state require owner verification.

The Cloudflare API confirmed the zone is active and that the production Worker has one custom domain, `privatools.click`. The token returned 403 for the DNS record inventory, rulesets, SSL settings, and the documented Workers Builds trigger and history endpoints. The GitHub Check Runs API confirmed the historical feature-branch build and exact version. Current trigger settings remain unverified. A push to a build-connected branch could activate changes if its deploy command is configured to do so.

## Candidate status

| Requirement | Status | Evidence or dependency |
| --- | --- | --- |
| Repository, production version, public baseline | Completed | GitHub refs, Wrangler deployment and binding metadata, and 38 live sitemap responses. |
| Private Cloudflare settings audit | Blocked | Zone and Workers Builds endpoints returned 403. Dashboard review or scoped read access is required. |
| www metadata and Cloudflare cutover plan | Completed in source | Production Wrangler and build instructions use www. Deployment and redirect rules are documented in the runbook. |
| www custom domain, redirects and DNS | Requiring owner action | Production still serves the original apex setup. Explicit approval and private Cloudflare settings review are required. |
| Technical SEO and brand | Partially completed | Shared metadata, nonempty server-rendered titles, About and Contact, sitemap, and organization/site markup are implemented. Search Console coverage, genuine crawler access remain pending. The candidate adds examples to 29 tool guides and workflow guidance to six categories. |
| Google Search Console | Requiring owner action | Domain verification, sitemap submission and indexing are Google-account operations. The TXT record also requires DNS authorization. |
| Feedback architecture and tests | Completed locally | Chromium form submission traversed the bundled Worker and created a private D1 row. The test used an isolated database with synthetic input. |
| Production feedback and retention | Requiring owner action | The new dedicated database exists and both migrations were applied. A read-only count returned zero. The candidate declares its binding and enablement flag. The version-scoped secret, idle-period deletion and approved activation remain pending. Live availability remains false. |
| AdSense verification | Completed in source | Validated publisher configuration, meta verification, and ads.txt generation. An unset publisher returns 404 and loads no advertising scripts. |
| AdSense review and serving | Partially completed | Owner application and publisher ID, CMP, responsive units, applicable disclosures, and consent/network QA remain outstanding. |
| Controlled release | Blocked | The upload-only GitHub–Cloudflare trigger could not be verified. Production activation and DNS changes require explicit approval. |

A read-only Chromium performance sample loaded the live homepage, PDF category and Word Counter at widths of 1365, 768 and 390 px. All nine navigations returned 200, with no horizontal overflow and zero measured CLS. LCP ranged from 172 ms to 3.32 s. The 3.32 s desktop homepage sample had 2.69 s TTFB. This is a small lab sample. Field percentiles and INP remain unverified.

The existing protected preview returned a Cloudflare Access redirect. The Workers Builds version URL and branch alias returned 200 with `X-Robots-Tag: noindex`. The unversioned production `workers.dev` hostname separately returned 200 without that header. The candidate explicitly disables that hostname in Wrangler. Applying the setting is part of the approved release.

The production feedback tail captured a tagged readiness invocation with outcome `ok` and no exceptions. The endpoint returned `available:false`. Together with version metadata, this identifies a deliberate unavailable response from missing configuration. Following D1 provisioning, Wrangler still reported the original Worker at 100% traffic and the live endpoint still returned `available:false`.

## Changes and validation

- Feedback code and data changes are in `src/components/FeedbackForm.tsx`, `src/pages/api/feedback.ts`, `src/lib/server/{engagement,feedback-storage}.ts`, `migrations/0002_feedback.sql`, `src/pages/privacy.tsx`, and `.dev.vars.example`. The release binding is in `wrangler.jsonc`.
- Page and SEO changes are in `next.config.mjs`, `wrangler.jsonc`, `src/lib/{site-url,tool-examples}.ts`, `src/components/{SiteLayout,CategoryLandingPage,ToolPageFrame,PdfToolPage,TextToolPage}.tsx`, and `src/pages/{about,contact}.tsx`.
- Ownership verification is in `src/lib/adsense.ts`, `src/pages/ads.txt.tsx`, and the shared metadata in `src/components/SiteLayout.tsx`.
- Unit, accessibility, browser, and Worker regression coverage is under `tests/`. The dependency manifests and lockfile were preserved. The production dependency audit reported zero advisories.
- Type checking, lint and all 70 unit tests passed. A clean Node 22 Next.js/OpenNext build in an isolated directory passed. The Wrangler version-upload dry run showed the dedicated D1 binding, enabled feedback flag and www site origin. Upload size was 4,985 KiB, or 1,099 KiB compressed.
- The full initial Chromium suite passed 67 of 68 tests. The failing new contact regression read the URL before client navigation completed, which also reproduced in WebKit. It was changed to wait for the intended destination. The suite exercised tool operations, all categories, responsive layouts, accessibility scans, and maximum-input fixtures. All 12 focused tests on the final build passed across Chromium, Firefox and WebKit. Those checks covered all routes, metadata, editorial guides, contact navigation and automated WCAG 2.2 AA scans. The final bundled Worker also passed browser-to-D1 verification.
- Production feedback, consent-managed ads, cutover redirects, post-activation smoke tests and Google field data require the release and owner actions in the runbook.

The public search sample returned no results for the brand plus domain or a site-restricted query. It offers a discovery signal. Use Search Console to determine indexed URL counts, canonical selection and search impressions.

The owner subsequently chose to retain the apex as canonical. The www candidate and cutover plan above are historical. The current [release runbook](production-release.md) documents the apex release.
