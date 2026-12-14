# PRODUCT-01 — Tool Portfolio Audit

Date: 2026-12-15. Baseline: deployed commit 73a8351 (user-reported). Branding, SEO, ad rollout and UI redesign deferred. No tool deletion, billing, or runtime changes in this batch.

## Decision framework

Demand 35%, feasibility 25%, repeat use 15%, commercial potential 15%, privacy compatibility 10%. Each rating is an analyst estimate from 1–5; scores are planning aids, not observed popularity. P0 immediate, P1 next expansion, P2 later, R&D feasibility gate. A technical/privacy gate overrides score. K=keyword proxy, C=competitor catalog/pricing, H=hypothesis. Search volumes are regional estimates, not PrivaTools visits or conversions.

## Existing inventory (29)

| Category | Tool | Route | Decision | Priority | Score /100 | Evidence | Acceptance / rationale |
|---|---|---|---|---|---:|---|---|
| PDF | PDF Merge | `/pdf/merge` | Keep | P0 | 91 | K3 | Core workflow; keep separate entry point. |
| PDF | PDF Split | `/pdf/split` | Keep | P1 | 81 | C | Distinct multi-output workflow. |
| PDF | PDF Rotate | `/pdf/rotate` | Keep | P1 | 71 | C | Retain; share organizer engine. |
| PDF | PDF Page Extractor | `/pdf/extract-pages` | Keep | P1 | 81 | C | Distinct selection/export intent. |
| PDF | Delete PDF Pages | `/pdf/delete-pages` | Keep | P1 | 71 | C | Retain; share organizer engine. |
| PDF | JPG to PDF | `/pdf/jpg-to-pdf` | Upgrade | P0 | 91 | K1 | Add PNG/WebP, order, margins, orientation. |
| Image | Image Compressor | `/image/compress` | Upgrade | P0 | 94 | K5 | Target KB, size comparison, bounded batch processing. |
| Image | Image Resizer | `/image/resize` | Upgrade | P0 | 91 | K5 | Presets, aspect ratio, batch later. |
| Image | Image Format Converter | `/image/convert` | Upgrade | P0 | 84 | K5 | Format presets and transparent-background handling. |
| Image | Image Cropper | `/image/crop` | Upgrade | P1 | 71 | C | Interactive selection, aspect presets, keyboard access. |
| Text | Word & Character Counter | `/text/word-counter` | Upgrade | P1 | 81 | H | Reading time and meaningful limits; no duplicate counter. |
| Text | Case Converter | `/text/case-converter` | Keep | P2 | 68 | H | Cheap utility; retain. |
| Text | Text Cleaner | `/text/text-cleaner` | Upgrade | P2 | 74 | H | Find/replace may share workbench. |
| Text | Text Comparison | `/text/compare` | Keep | P2 | 71 | H | Distinct comparison workflow. |
| Text | JSON Formatter | `/text/json-formatter` | Move category | P1 | 84 | H | Classify under Developer; retain route. |
| Text | Lorem Ipsum Generator | `/text/lorem-ipsum` | Review | P2 | 58 | H | Keep until usage evidence warrants pruning. |
| Excel & Data | CSV Cleaner | `/excel/csv-cleaner` | Upgrade | P1 | 83 | H | Unified workbench with explicit formula safety. |
| Excel & Data | CSV to JSON | `/excel/csv-to-json` | Keep | P1 | 77 | H | Retain dedicated intent. |
| Excel & Data | JSON to CSV | `/excel/json-to-csv` | Keep | P1 | 77 | H | Retain dedicated intent. |
| Excel & Data | Duplicate Rows Remover | `/excel/duplicate-rows` | Consolidate candidate | P2 | 64 | H | Merge into CSV Cleaner only after parity and redirect. |
| Excel & Data | CSV Formatter | `/excel/formatter` | Consolidate candidate | P2 | 64 | H | Preserve delimiter options and export behavior. |
| Calculators | Age Calculator | `/calculators/age` | Keep | P1 | 72 | H | Useful general calculator. |
| Calculators | BMI Calculator | `/calculators/bmi` | Keep | P1 | 72 | H | Retain adult reference and limitations. |
| Calculators | Discount Calculator | `/calculators/discount` | Keep | P2 | 68 | H | Maintain rounding and currency-neutral output. |
| Calculators | Percentage Calculator | `/calculators/percentage` | Keep | P1 | 78 | H | High practical relevance. |
| Calculators | Unit Converter | `/calculators/unit-converter` | Upgrade | P1 | 78 | H | Extend units rather than create duplicate tools. |
| Developer | Base64 Encoder & Decoder | `/developer/base64` | Keep | P2 | 71 | H | Preserve UTF-8 correctness. |
| Developer | URL Encoder & Decoder | `/developer/url-encoder` | Keep | P2 | 71 | H | Retain component encoding. |
| Developer | UUID Generator | `/developer/uuid` | Review | P2 | 61 | H | Retain while cheap; measure use. |

## Proposed additions (36 candidates)

| Category | Tool | Priority | Score /100 | Evidence | Acceptance / feasibility gate |
|---|---|---|---:|---|---|
| PDF | PDF to JPG & PNG | P0 | 86 | K1 | PDF rendering, page selection, resolution, per-page export. |
| Developer | QR Code Generator | P0 | 84 | H | Static codes; PNG/SVG exports, no tracking. |
| PDF | PDF Page Organizer | P0 | 82 | C | Thumbnail reorder, rotate, delete; keyboard support. |
| PDF | PDF to Text | P0 | 79 | C | Native text extraction only; flag scanned pages. |
| Excel & Data | Excel to CSV | P1 | 82 | H | Sheet selection and dates/leading zeros; license review. |
| Excel & Data | CSV to Excel | P1 | 82 | H | Real XLSX; preserve formula safety. |
| PDF | Sign PDF | P1 | 79 | C | Visual signature only; no cryptographic signature claims. |
| Image | Passport Photo Maker | P1 | 76 | H | Country-specific dimensions; no approval guarantees. |
| Image | Image to Text OCR | P1 | 75 | C | Local models, language support, confidence caveats. |
| Calculators | GPA & CGPA Calculator | P1 | 75 | H | Configurable grading; no universal scale claim. |
| Developer | Password Generator | P1 | 75 | H | Cryptographic randomness, no telemetry of secrets. |
| PDF | PDF Watermark | P1 | 74 | C | Text/image stamp, opacity and range. |
| PDF | Add PDF Page Numbers | P1 | 74 | C | Number style, offset, range, placement. |
| Image | Image Watermark | P1 | 74 | C | Preview, position, transparency. |
| Calculators | Scientific Calculator | P1 | 73 | H | Safe expression parser; no eval. |
| Calculators | Date & Duration Calculator | P1 | 71 | H | Calendar and timezone semantics. |
| Image | HEIC to JPG | P1 | 69 | H | Check decoder licenses and browser support. |
| Image | Rotate & Flip Image | P1 | 68 | C | Loss/quality and EXIF orientation checks. |
| Excel & Data | Spreadsheet Viewer | P1 | 67 | H | Read-only; reject unsafe/oversized files. |
| PDF | Crop PDF | P1 | 66 | C | Crop box is not secure redaction. |
| Text | Find & Replace Text | P2 | 74 | H | Prefer Text Cleaner feature if same workflow. |
| Calculators | Loan & EMI Calculator | P2 | 73 | H | Amortization and assumptions; not lending advice. |
| Text | Word Frequency Analyzer | P2 | 71 | H | Prefer Word Counter feature if same workflow. |
| Developer | Color Picker & Converter | P2 | 71 | H | HEX/RGB/HSL; accessible controls. |
| Excel & Data | Excel File Merger | P2 | 70 | H | Explicit sheet vs row merging; schema conflicts. |
| Calculators | Calorie Calculator | P2 | 70 | H | Adult estimates; limitations and exclusions. |
| Text | Text to Speech | P2 | 67 | H | Browser voices may be remote; disclose before use. |
| Developer | Regular Expression Tester | P2 | 64 | H | Worker timeouts; no arbitrary code execution. |
| Image | Image Metadata Viewer & Remover | P2 | 61 | C | Verify actual metadata removal per format. |
| PDF | PDF Compressor | R&D | 80 | K2 | Test image-heavy and text PDFs; no silent rasterization or false savings. |
| PDF | PDF to Word | R&D | 73 | K1 | Editable DOCX; test tables, columns, scripts and layout. |
| PDF | Word to PDF | R&D | 73 | K3 | Faithful layout/font rendering; no HTML approximation marketed as full conversion. |
| PDF | Searchable PDF / OCR | R&D | 73 | C | OCR layer, language packs and search validation. |
| Image | Background Remover | R&D | 73 | C | Local model licensing, RAM, edge quality. |
| Image | Image Upscaler | R&D | 70 | K5 | Distinguish interpolation from AI enhancement. |
| Image | Image to SVG Vectorizer | R&D | 60 | H | True paths; test logos vs photographs. |

## Delivery order

- PRODUCT-02A: PDF rendering foundation, PDF to JPG/PNG and PDF to Text. Upgrade Image to PDF on its existing route. Validate malformed/encrypted files, page count, pixel memory budgets, downloads and local processing.
- PRODUCT-02B: PDF compression feasibility spike; measure size, quality and preservation of text, links and annotations. Publish only after a clear capability contract is met.
- PRODUCT-03: PDF page organizer, watermark, numbering and visual signing. Share primitives, not necessarily routes.
- PRODUCT-04: target-KB image compression, resize/format upgrades, rotate and watermark. Report unreachable sizes rather than falsely claiming success.
- PRODUCT-05: local OCR and model feasibility; background removal, HEIC, passport photos, upscaling and vectorization subject to resource/licensing gates.
- PRODUCT-06: XLSX import/export and viewer; later merger. PRODUCT-07: QR, password and text/developer tools. PRODUCT-08: calculators. PRODUCT-09: media R&D (8 candidates outside this catalog: compressor, trim, MP4 to MP3, GIF, audio trim/convert, resize, mute).
- PRODUCT-10: batch workflow prototypes; PRODUCT-11: pruning; PRODUCT-12: monetization validation. Run PDF-to-Word and Word-to-PDF feasibility in parallel with PDF development, not as promised launch dates.

The 36 candidates plus 29 existing minus two possible consolidations imply 63 entries before additional consolidation or failed feasibility gates; this is not a release quota. No route is deleted in PRODUCT-01. Consider folding find/replace and frequency analysis into existing pages. JSON category move preserves route.

## Measurement and pruning

Cloudflare Web Analytics is page-level and does not support custom events (https://developers.cloudflare.com/web-analytics/faq/). Confirm the beacon is actually collecting before trusting page counts. Review tool paths weekly; label QA traffic and account for regional exclusions/ad blocking. Separate page views from operation starts/completions. Future opt-in aggregate counters may capture only allowlisted tool ID, event type, coarse date and bounded error category; no file contents, names, entered text, URLs with query data, credentials or persistent identifiers. Review consent, regional exclusions, abuse prevention, retention and quotas before implementing; disabled in preview. Do not infer unique users from events.

Proposed review gate: at least 60 days of usable measurement, 1000 total measured tool page views and at least 100 starts for a candidate when evaluating its completion rate; if sample is inadequate, defer. Consider retirement only if traffic share remains below 0.5% and fewer than 20 starts in the window, with no critical workflow, dependency, or qualitative demand. These are initial heuristics, not statistical proof. Low use alone is insufficient; review discoverability and failures first. Merge duplicates only after feature parity, tests, and deliberate redirect/migration plan.

## Commercial decision

Free essential tools, no forced accounts/watermarks or arbitrary artificial limits. Pro hypothesis: batch workflows, reusable presets and advanced conversion/OCR only if proven reliable. No paid plan today. Test interest with clearly labeled optional feedback before accepting money. Compare subscription vs one-time pass vs cost-linked credits. Previous tentative prices $3.99/month, $29.99/year, $1.99/week are hypotheses only. Payment provider onboarding/payout eligibility for Pakistan, fee impact, tax/refunds, entitlement enforcement and support costs are separate gates. Local processing does not make billing free to implement. See https://smallpdf.com/pricing ; https://www.sejda.com/upgrade ; https://cloudconvert.com/pricing ; https://tools.pdf24.org/en/all-tools . No revenue forecast.

## Release acceptance

Each batch: lock dependencies, license and bundle review, local-processing network tests, input/output correctness, malformed/oversized files, mobile/desktop keyboard accessibility, unit/type/lint/build, targeted Chromium/Firefox/WebKit tests, catalog/sitemap parity, candidate verification and explicit activation. Preserve existing analytics and feedback configuration. Update audit records with evidence rather than guessed metrics.

## Evidence sources

- **K1** — https://www.semrush.com/website/ilovepdf.com/overview/ — India June 2026: JPG to PDF 6.12M; PDF to Word 5M; PDF to JPG 4.09M estimated monthly searches.
- **K2** — https://www.semrush.com/website/smallpdf.com/overview/ — compress PDF appeared in search excerpt (2.24M); detailed period not confirmed, no comparable volume assigned.
- **K3** — https://www.semrush.com/website/smallpdf.com/overview/ — India June 2026: merge PDF and Word to PDF each 3.35M estimated searches.
- **K5** — https://www.semrush.com/website/iloveimg.com/overview/ — India June 2026: resize 1.22M; photo compressor 823K; compress image 368K; upscale image and WebP to JPG each 246K.
- **C** — Competitor catalog or pricing proxy: https://tools.pdf24.org/en/all-tools ; https://smallpdf.com/pricing ; https://www.ilovepdf.com/pricing ; https://www.iloveimg.com/pricing . No per-tool usage evidence.
- **H** — Product hypothesis based on practical use cases; no tool-specific search estimate verified in this audit.

Limitations: no live tool operation telemetry, no complete keyword dataset, no direct inspection of current source or historical local audit files in this phase. Inventory is based on the user-provided route/build history; installer checks tracked page files before writing documentation.
