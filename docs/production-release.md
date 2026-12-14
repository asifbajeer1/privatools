# PrivaTools production release runbook

The [initial audit](production-audit.md) records the live baseline. The owner selected `https://privatools.click` as the primary site. The candidate uses this origin at build time and in Wrangler. The existing www-to-apex redirect stays in place. Production activation requires explicit approval.

## Build and candidate upload

1. In Cloudflare **Workers & Pages → privatools → Settings → Builds**, confirm the GitHub connection is `asifbajeer1/privatools`, record the production branch and deployment command, and identify the existing upload-only trigger for the candidate. Confirm the candidate push cannot run `wrangler deploy` or `wrangler versions deploy`. A deployment message alone does not establish these settings. [Workers Builds branch behavior](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)
2. The production feedback database has been provisioned and migrated. The candidate config supplies the database binding and feature flag. Supply the secret through the verified upload-only flow. Confirm the candidate version contains the binding and secret name before traffic activation. Never commit the secret.
3. Use the locked install and build with Node 22.12+ and the approved config. Pin `SITE_URL=https://privatools.click` and set `PRIVATOOLS_BUILD_ID` to the Git SHA so HTML and logs can be traced. Use `PRIVATOOLS_PREVIEW=1` on isolated builds and protect public preview endpoints with Cloudflare Access. Keep version URLs private or disabled for the indexable production bundle.
4. Run `npm ci`, `npm test`, lint, typecheck, browser QA, `npm run cf:build -- --config wrangler.jsonc`, and `npx wrangler versions upload --config wrangler.jsonc --dry-run`. The owner approved a direct Wrangler version upload. Use an upload-only command, capture the candidate ID and verify live traffic stays on its current version. Capture commit SHA, build log, candidate ID, config and smoke results. Verify the current live version still receives 100% of traffic.
5. Validate with synthetic input in a protected preview and a separate D1 database. Review all 29 tools and six category URLs, response status, accessibility and layouts, no preview indexing, feedback write behavior, absence of ad calls, and lab performance. The final production version and domain changes require separate verification at cutover. [Cloudflare version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)

## Feedback

The candidate Wrangler config binds the dedicated `privatools-feedback` database. Both migrations were applied on November 30, and a read-only count showed zero feedback rows. Create a different database for every enabled preview environment and use its actual binding values.

```jsonc
"d1_databases": [
  {
    "binding": "FEEDBACK_DB",
    "database_name": "<dedicated database name>",
    "database_id": "<actual database ID>"
  }
]
```

Set `FEEDBACK_ENABLED=1` and a stable random `FEEDBACK_HMAC_KEY` of at least 32 characters via Worker secrets. Apply the checked-in migrations to the intended database using `wrangler d1 migrations apply FEEDBACK_DB --local` or the approved remote command with `--remote`. If the verified candidate build uses Wrangler, pass `--secrets-file` to its upload-only command using a temporary JSON file populated from the build secret store. Keep the file and its contents out of Git, artifacts, and logs. The historical email-provider integration was replaced by D1.

The browser sends an optional email, category, message, known route path, and retry UUID as same-origin JSON. The API validates fields, checks an empty honeypot, uses keyed address and global hourly rate limits, and inserts with bound SQL parameters. The reference is an opaque UUID. Replays with identical normalized fields return the same reference while within the per-address rate limit. A changed payload using the same reference returns a conflict. The API returns no stored records and saves no query string, file contents or raw address. Keep logs free of request payloads. Allow writes only through the Cloudflare edge that supplies the connecting IP.

The owner reviews records in **Cloudflare → D1 → dedicated feedback database → Console** using an account with MFA and least-privilege D1 access. Do not share the dashboard session or create a public read endpoint.

```sql
SELECT reference, category, message, email, page_path, submitted_at
FROM feedback
ORDER BY submitted_at DESC
LIMIT 50;
```

A fresh accepted write purges feedback older than 90 days. Set up a daily maintenance run before inviting feedback so deletion also happens during idle periods. Review retention after a restore, restrict access to exports, and include Cloudflare's Time Travel window when describing recovery copies. [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)

```sql
DELETE FROM feedback WHERE submitted_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-90 days');
DELETE FROM request_limits WHERE window_start < unixepoch('now', '-1 day') * 1000;
```

## Apex release and rollback

1. Verify the current version and confirm the apex serves HTTPS directly and www permanently redirects to the same apex path and query. Preserve the existing zone records, custom domain and redirect.
2. Validate the apex candidate version URL, including the canonical, 40-entry sitemap, and feedback capability. Activate the confirmed candidate only after owner approval with `npx wrangler versions deploy --config wrangler.jsonc <candidate-id>@100%`.
3. Check the active version and use HTTPS at the apex to verify normal navigation, tool routes, metadata and feedback. Verify the existing www redirect. After activation, submit synthetic feedback only in an authorized environment.
4. If critical checks fail, restore Worker version `bd1de4a2-5c3a-4cce-80bc-9fcca4997f60` at 100% through the Wrangler version workflow. Verify the apex and the existing redirect. Preserve the feedback database.
5. The HTTP apex response and public unversioned workers.dev hostname remain separate edge issues. Review a scoped HTTP-to-HTTPS rule and production workers.dev access with the appropriate permissions. Preview version URLs already advertise noindex.

## Search Console · owner Google account

1. Sign in at [Google Search Console](https://search.google.com/search-console/), select **Add property → Domain**, and enter `privatools.click`. Copy Google's TXT value.
2. With explicit DNS approval, add a TXT record in Cloudflare DNS with Name `@` and the supplied content. Retain existing TXT records. Return to Search Console, verify the property, and leave the verification record in place. [Google ownership verification](https://support.google.com/webmasters/answer/9008080)
3. After activation, submit `https://privatools.click/sitemap.xml` under **Sitemaps**. Confirm Google reads it and the URLs use the same origin as the HTML canonicals.
4. Use **URL Inspection → Test live URL** for the home page, a category, representative tools and any URL reported as excluded. Check crawl availability, indexing permissions and the Google-selected canonical after crawling. Use **Request indexing** on priority pages. [Google recrawl instructions](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
5. Review **Page indexing** weekly after activation. Compare duplicate, blocked and crawled-but-unindexed reasons with inspection evidence. Under **Performance → Search results**, track impressions, clicks and CTR for PrivaTools brand queries and each category. Review Security Issues and Manual Actions if coverage changes. [Search Console reports](https://support.google.com/webmasters/answer/10267942)

Use “PrivaTools” consistently in the site's logo, metadata, repository link and any owner-controlled profiles. Describe the six browser-tool categories and local processing using the same official www URL. Add genuinely useful examples and explanations based on actual user questions. Use indexing data to identify pages that need work.

## AdSense · owner Google account

1. Sign into [Google AdSense](https://adsense.google.com/) with the owner account, complete account and payments information, then select **Sites → New site** and enter the root domain `privatools.click`.
2. Copy the genuine publisher value supplied by Google. Set build-time `ADSENSE_PUBLISHER_ID` to the exact `ca-pub-…` value through the approved release workflow. The candidate implements the Google verification meta tag and a root `ads.txt` line. It emits neither with the variable unset or on marked previews.
3. After the approved rollout, check the canonical homepage source for `google-adsense-account` and fetch `https://privatools.click/ads.txt` at the apex. Compare the served line with the one Google supplies. In AdSense, choose **Meta tag** or **Ads.txt snippet**, verify ownership and click **Request review**. Track the Sites page until Google marks it Ready. [Add and verify a site](https://support.google.com/adsense/answer/12169212)
4. Before ad serving, choose a Google-certified CMP and implement the required regional consent and opt-out behavior. Update privacy disclosures to identify Google, purposes, cookies, data sharing and choices. Validate no third-party advertising traffic on consent refusal, tool interaction or unconfigured/preview builds. [Google CMP requirements](https://support.google.com/adsense/answer/13554116)
5. Start with a responsive, reserved-height unit after the homepage catalog in a separate editorial section. On category pages, place a unit below tool navigation and a substantive guide. For tool pages, prefer a separate guide page or isolate the advertising from the workbench before testing a unit below editorial content. Keep file inputs, conversion controls, downloads, menus and feedback fields spaced apart from ads. Keep Auto ads and overlays disabled while testing. Review ad disclosure, layout shifts, invalid traffic and publisher content requirements. [AdSense Program policies](https://support.google.com/publisherpolicies/answer/48182)

The default build keeps a first-party-only CSP. For the AdSense code-snippet ownership method, a production build can set `ADSENSE_VERIFICATION_SNIPPET=1` together with the publisher ID. This adds the async script to the homepage document and permits its exact script path in the homepage CSP. Links from that document load tool pages in a fresh document with the original CSP. Keep Auto ads off during verification. Confirm the consent setup and test message delivery separately before serving ads. The verification build does not include ad units or a complete consent integration. Site acceptance and ranking depend on Google's review and indexing systems.
