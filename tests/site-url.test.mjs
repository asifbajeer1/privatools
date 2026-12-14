import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalUrl,
  buildRobotsTxt,
  buildSitemapXml,
  escapeXmlText,
  getSitemapRoutes,
  resolveSiteUrl,
} from '../src/lib/site-url.ts';

test('canonical site URL is missing when neither environment variable is configured', () => {
  assert.equal(resolveSiteUrl({}), null);
});

test('canonical site URL rejects invalid and non-HTTPS URLs', () => {
  assert.equal(resolveSiteUrl({ SITE_URL: 'not a URL' }), null);
  assert.equal(resolveSiteUrl({ SITE_URL: 'http://example.com' }), null);
});

test('SITE_URL is preferred and URL is used as the Netlify fallback', () => {
  assert.equal(resolveSiteUrl({ URL: 'https://netlify.example' })?.origin, 'https://netlify.example');
  assert.equal(resolveSiteUrl({
    SITE_URL: 'https://canonical.example/base',
    URL: 'https://netlify.example',
  })?.origin, 'https://canonical.example');
});

test('canonical URLs use the configured origin and exclude query strings and fragments', () => {
  assert.equal(
    buildCanonicalUrl('/calculators/bmi/?unit=metric#result', { SITE_URL: 'https://privatools.com/base' }),
    'https://privatools.com/calculators/bmi/',
  );
  assert.equal(buildCanonicalUrl('/?category=PDF%20tools#tools', { SITE_URL: 'https://privatools.com' }), 'https://privatools.com/');
});

test('canonical URLs are omitted without a valid origin or for non-local paths', () => {
  assert.equal(buildCanonicalUrl('/privacy', {}), null);
  assert.equal(buildCanonicalUrl('//other.example/path', { SITE_URL: 'https://privatools.com' }), null);
  assert.equal(buildCanonicalUrl('https://other.example/path', { SITE_URL: 'https://privatools.com' }), null);
});

test('robots omit the sitemap reference unless a valid HTTPS URL is configured', () => {
  assert.equal(buildRobotsTxt(null), 'User-agent: *\nAllow: /\n');
  assert.equal(
    buildRobotsTxt(resolveSiteUrl({ URL: 'https://canonical.example' })),
    'User-agent: *\nAllow: /\nSitemap: https://canonical.example/sitemap.xml\n',
  );
});

test('sitemap includes all 29 tools, six category pages, homepage, about, contact, privacy and terms', () => {
  const routes = getSitemapRoutes();
  assert.equal(routes.length, 40);
  assert.ok(routes.includes('/contact'));
  assert.equal(routes[0], '/');
  assert.equal(new Set(routes).size, 40);
  assert.deepEqual(routes.filter((route) => route.startsWith('/categories/')), [
    '/categories/pdf', '/categories/image', '/categories/text', '/categories/excel', '/categories/calculators', '/categories/developer',
  ]);
  assert.deepEqual(routes.slice(-4), ['/about', '/contact', '/privacy', '/terms']);
  assert.equal(routes.at(-2), '/privacy');
  assert.equal(routes.at(-1), '/terms');

  const xml = buildSitemapXml(new URL('https://canonical.example'));
  assert.equal(xml.match(/<url>/g)?.length, 40);
  assert.match(xml, /<loc>https:\/\/canonical\.example\/privacy<\/loc>/);
});

test('sitemap XML escapes text safely', () => {
  assert.equal(escapeXmlText(`<&>"'`), '&lt;&amp;&gt;&quot;&apos;');
});

test('release headers are opt-in and reject unsafe release identifiers', async () => {
  const keys = ['PRIVATOOLS_BUILD_ID', 'PRIVATOOLS_PREVIEW', 'SITE_URL'];
  const saved = keys.map((key) => process.env[key]);
  const configPath = '../next.config.mjs';
  try {
    for (const key of keys) delete process.env[key];
    process.env.SITE_URL = 'https://www.privatools.click';
    let next = (await import(`${configPath}?p01-default`)).default;
    let headers = (await next.headers())[0].headers;
    assert.equal(headers.some(({ key }) => key === 'X-Robots-Tag' || key === 'X-PrivaTools-Build'), false);
    assert.equal(next.env.PRIVATOOLS_PREVIEW_BUILD, '0');

    process.env.PRIVATOOLS_BUILD_ID = 'local-test.1';
    process.env.PRIVATOOLS_PREVIEW = '1';
    next = (await import(`${configPath}?p01-preview`)).default;
    headers = (await next.headers())[0].headers;
    assert.ok(headers.some(({ key, value }) => key === 'X-Robots-Tag' && value === 'noindex'));
    assert.ok(headers.some(({ key, value }) => key === 'X-PrivaTools-Build' && value === 'local-test.1'));
    assert.equal(next.env.PRIVATOOLS_PREVIEW_BUILD, '1');

    process.env.PRIVATOOLS_BUILD_ID = 'invalid value';
    await assert.rejects(import(`${configPath}?p01-invalid`), /PRIVATOOLS_BUILD_ID must contain/);
  } finally {
    for (const [index, key] of keys.entries()) {
      if (saved[index] === undefined) delete process.env[key];
      else process.env[key] = saved[index];
    }
  }
});

test('AdSense snippet is opt-in and its CSP exception is scoped to the homepage', async () => {
  const keys = ['ADSENSE_VERIFICATION_SNIPPET', 'ADSENSE_PUBLISHER_ID', 'PRIVATOOLS_PREVIEW'];
  const saved = keys.map((key) => process.env[key]);
  const configPath = '../next.config.mjs';
  try {
    process.env.ADSENSE_PUBLISHER_ID = 'ca-pub-1234567890123456';
    delete process.env.ADSENSE_VERIFICATION_SNIPPET;
    delete process.env.PRIVATOOLS_PREVIEW;
    let config = (await import(`${configPath}?ads-snippet-off`)).default;
    assert.equal(config.env.ADSENSE_VERIFICATION_SNIPPET, '0');
    process.env.ADSENSE_VERIFICATION_SNIPPET = '1';
    config = (await import(`${configPath}?ads-snippet-on`)).default;
    assert.equal(config.env.ADSENSE_VERIFICATION_SNIPPET, '1');
    const [global, homepage] = await config.headers();
    assert.equal(homepage.source, '/');
    assert.ok(homepage.headers[0].value.includes('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'));
    assert.ok(!global.headers.some(({ value }) => value.includes('googlesyndication.com')));
    process.env.PRIVATOOLS_PREVIEW = '1';
    config = (await import(`${configPath}?ads-snippet-preview`)).default;
    assert.equal(config.env.ADSENSE_VERIFICATION_SNIPPET, '0');
    assert.equal(config.env.ADSENSE_PUBLISHER_ID, '');
  } finally {
    for (const [index, key] of keys.entries()) {
      if (saved[index] === undefined) delete process.env[key];
      else process.env[key] = saved[index];
    }
  }
});
