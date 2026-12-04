import type { GetServerSideProps } from 'next';
import { buildSitemapXml, resolveSiteUrl } from '../lib/site-url';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  if (process.env.PRIVATOOLS_PREVIEW_BUILD === '1') {
    res.statusCode = 404;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Sitemap unavailable on preview.');
    return { props: {} };
  }

  const siteUrl = resolveSiteUrl({ SITE_URL: process.env.SITE_URL, URL: process.env.URL });
  if (!siteUrl) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Sitemap unavailable: set SITE_URL or URL to a valid HTTPS URL.');
    return { props: {} };
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  res.end(buildSitemapXml(siteUrl));

  return { props: {} };
};

export default function SitemapXml() {
  return null;
}
