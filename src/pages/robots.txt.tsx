import type { GetServerSideProps } from 'next';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const deploymentUrl = process.env.URL;
  const lines = ['User-agent: *', 'Allow: /'];

  if (deploymentUrl && URL.canParse(deploymentUrl)) {
    const siteUrl = new URL(deploymentUrl);
    if (siteUrl.protocol === 'https:') lines.push(`Sitemap: ${siteUrl.origin}/sitemap.xml`);
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  res.end(`${lines.join('\n')}\n`);
  return { props: {} };
};

export default function RobotsTxt() {
  return null;
}
