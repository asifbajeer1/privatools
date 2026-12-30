# PrivaTools Phase 2 design prototype

The Direction A prototype applies to the homepage, Adult BMI Calculator, PDF Merge, Word & Character Counter, and JSON Formatter & Validator. The five pages opt into the shared navigation and visual tokens through `SiteLayout`. Other routes retain their existing page styling and behavior.

## Design system

| Role | Light | Dark |
| --- | --- | --- |
| Page background | `#F4F6FB` | `#101A2A` |
| Panel | `#FFFFFF` | `#18273E` |
| Nested panel | `#EEF2FA` | `#22344F` |
| Primary text | `#13243B` | `#F3F6FC` |
| Action | `#244EDA` with white text | `#A8BDFF` with navy text |
| Focus | `#244EDA` | `#C4D0FF` |
| Brand and result accent | `#D8F36D` on navy | `#D8F36D` on navy |

The token source is [pilot.css](src/styles/pilot.css). The UI uses the system sans stack, with fixed-width type for JSON. Headings scale with the viewport. The design uses a 16–48 px page gutter, 16–32 px layout gaps, 18 px outer panel corners, 10 px controls, and 44 px for the principal interaction targets. Light and dark follow system preferences. Hover and the BMI marker use short transitions, and reduced-motion preferences suppress movement.

The header, skip link and mobile menu use the shared layout. Search, quick access and category filters lead into the homepage directory. Tool pages use a consistent heading and put the workspace before guides and related tools. The editor leads the Word Counter, JSON uses side-by-side editors on wider screens, and PDF Merge gives the file picker and ordering their own panel. Workspaces stack at widths up to 700 px.

## BMI demonstration

1. Select **Load example** for 175 cm and 70 kg. The result is **22.9 kg/m²**.
2. Select **Use the adult reference for ages 20 and older**. The chart and its text legend identify the healthy weight category. The scale uses cut points at 18.5, 25, and 30. Its marker is pinned to the visible scale endpoints for results outside 10–40. The numeric result and category retain their values.
3. Select **Show approximate reference weight interval**. The example displays about **56.7–76.6 kg**. This calculation maps the reference bounds to the entered height. The interval describes the category and does not prescribe a weight goal.
4. Switch to **ft + in** and **lb**. The numeric BMI result stays the same. The interval is displayed in pounds.
5. Enter an out-of-range value or 12 in the inches field to see a field error. Supported measurements are 0.5–3.0 m and 10–700 kg inclusive. Feet are whole numbers and residual inches are from 0 to below 12. Converted display values use up to five decimal places. The calculation keeps the last entered measurement when the display unit changes.

The adult reference is optional and only applies to people aged 20 or older. The result is a screening measure. The interface links to the child and teen calculator for ages 2–19. [CDC adult BMI categories](https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html)

## Files changed in this prototype

| Area | Files |
| --- | --- |
| Scoped tokens and shared layout | `src/styles/pilot.css`, `src/pages/_app.tsx`, `src/components/SiteLayout.tsx`, `src/components/TextToolPage.tsx` |
| Five pages and BMI logic | `src/pages/index.tsx`, `src/pages/calculators/bmi.tsx`, `src/lib/bmi-reference.ts`, `src/components/PdfToolPage.tsx`, `src/pages/text/word-counter.tsx`, `src/pages/text/json-formatter.tsx` |
| Regression coverage | `tests/new-tools.test.mjs`, `tests/e2e/p01.spec.ts`, `tests/e2e/phase2.spec.ts` |
| Design documentation | `privatools-phase-2.md` |

## Verification

- Lint, standalone TypeScript checking, the optimized Next.js build, and all 63 unit tests passed. An earlier build attempt reported a TypeScript configuration-output parsing error. The standalone configuration parsed and the build passed on retry.
- The 54-case cross-browser run passed for the pilot and selected existing regressions. It covered all 29 tool routes, directory search and history, responsive navigation, keyboard operation, Word Counter clipboard behavior, JSON formatting, and PDF Merge file order, stale results, and network isolation.
- The final 21-case pilot run passed in Chromium, Firefox, and WebKit. It checked 320, 390, 768, and 1440 px layouts, keyboard access to the first task controls, and automated WCAG 2.2 AA rules on populated light and dark screens. The review bundle contains 30 full-page screenshots and an extra imperial BMI configuration screenshot.
- The first browser attempt exposed test assumptions about Firefox's cached `304` navigation and the framework route announcer's `alert` role. The corrected tests passed. A screenshot attempt against a preview left open across a rebuild encountered missing generated assets, so the final capture used a fresh preview.
- Local Chromium performance used three fresh browser contexts for each page and viewport. Page-level median LCP ranged from 168–204 ms at desktop size and 128–164 ms at mobile size. First-load script transfer was 126–127 KiB. These are unthrottled loopback measurements. The review bundle includes the individual samples.

## Review decisions

Approve the five-page visual direction, BMI copy and optional interval presentation before adapting the designs to additional tools. The prototype uses system-controlled themes. The review can confirm whether to include a manual theme control in a later rollout.
