import type { GetServerSideProps } from 'next';
import { buildRobotsTxt, resolveSiteUrl } from '../lib/site-url';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  const siteUrl = process.env.PRIVATOOLS_PREVIEW_BUILD === '1' ? null : resolveSiteUrl({
    SITE_URL: process.env.SITE_URL,
    URL: process.env.URL,
  });
  res.end(buildRobotsTxt(siteUrl));

  return { props: {} };
};

export default function RobotsTxt() {
  return null;
}
