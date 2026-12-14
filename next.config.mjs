const releaseId = process.env.PRIVATOOLS_BUILD_ID?.trim();
if (releaseId && !/^[a-zA-Z0-9._-]{1,80}$/.test(releaseId)) {
  throw new Error('PRIVATOOLS_BUILD_ID must contain 1–80 letters, digits, dots, underscores or hyphens.');
}
const isPreview = process.env.PRIVATOOLS_PREVIEW === '1';
const publisher = process.env.ADSENSE_PUBLISHER_ID?.trim() || '';
if (publisher && !/^ca-pub-[0-9]{16}$/.test(publisher)) {
  throw new Error('ADSENSE_PUBLISHER_ID must be a ca-pub publisher identifier.');
}

const verificationSnippet = !isPreview && !!publisher && process.env.ADSENSE_VERIFICATION_SNIPPET === '1';
const baseContentSecurityPolicy = "default-src 'self'; base-uri 'none'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'";


const analyticsEnabled =
  !isPreview &&
  process.env.NODE_ENV === 'production' &&
  process.env.CLOUDFLARE_WEB_ANALYTICS === '1' &&
  process.env.SITE_URL?.trim() === 'https://privatools.click';

const contentSecurityPolicy = analyticsEnabled
  ? baseContentSecurityPolicy.replace(
      "script-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com/beacon.min.js"
    )
  : baseContentSecurityPolicy;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    ADSENSE_VERIFICATION_SNIPPET: verificationSnippet ? '1' : '0',
    ADSENSE_PUBLISHER_ID: isPreview ? '' : publisher,
    PRIVATOOLS_PREVIEW_BUILD: isPreview ? '1' : '0',
    SITE_URL: process.env.SITE_URL?.trim() || process.env.URL?.trim() || '',
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          ...(releaseId ? [{ key: 'X-PrivaTools-Build', value: releaseId }] : []),
          ...(isPreview || process.env.NODE_ENV === 'development' || !process.env.SITE_URL?.trim() && !process.env.URL?.trim()
            ? [{ key: 'X-Robots-Tag', value: 'noindex' }] : []),
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy,
          },
        ],
      },
      ...(verificationSnippet ? [{
        source: '/',
        headers: [{
          key: 'Content-Security-Policy',
          value: contentSecurityPolicy.replace("script-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"),
        }],
      }] : []),
    ];
  },
};

export default nextConfig;
