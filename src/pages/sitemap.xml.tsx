import type { GetServerSideProps } from 'next';
import { productTools } from '../lib/product-tools';

const routes = ['/', ...productTools.map((tool) => tool.href), '/privacy', '/terms'];

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const deploymentUrl = process.env.URL;
  if (!deploymentUrl || !URL.canParse(deploymentUrl)) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Sitemap unavailable: a valid HTTPS Netlify URL is required.');
    return { props: {} };
  }

  const siteUrl = new URL(deploymentUrl);
  if (siteUrl.protocol !== 'https:') {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Sitemap unavailable: the configured Netlify URL must use HTTPS.');
    return { props: {} };
  }

  const entries = routes.map((route) => `  <url><loc>${siteUrl.origin}${route}</loc></url>`).join('\n');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`);
  return { props: {} };
};

export default function SitemapXml() {
  return null;
}
