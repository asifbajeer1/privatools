import { categoryLandingPages, productTools } from './product-tools.ts';

export type SiteUrlEnvironment = {
  [key: string]: string | undefined;
  SITE_URL?: string;
  URL?: string;
};

export function resolveSiteUrl(environment: SiteUrlEnvironment): URL | null {
  const configuredUrl = environment.SITE_URL?.trim() || environment.URL?.trim();
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function buildCanonicalUrl(path: string, environment: SiteUrlEnvironment): string | null {
  const siteUrl = resolveSiteUrl(environment);
  if (!siteUrl) return null;

  const pathname = path.split(/[?#]/, 1)[0] || '/';
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return null;

  const canonicalUrl = new URL(pathname, siteUrl.origin);
  if (canonicalUrl.origin !== siteUrl.origin) return null;

  return canonicalUrl.href;
}

export function escapeXmlText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getSitemapRoutes(): string[] {
  return ['/', ...categoryLandingPages.map(({ href }) => href), ...productTools.map((tool) => tool.href), '/about', '/contact', '/privacy', '/terms'];
}

export function buildSitemapXml(siteUrl: URL): string {
  const origin = siteUrl.origin;
  const entries = getSitemapRoutes()
    .map((route) => `  <url><loc>${escapeXmlText(`${origin}${route}`)}</loc></url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
}

export function buildRobotsTxt(siteUrl: URL | null): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (siteUrl) lines.push(`Sitemap: ${siteUrl.origin}/sitemap.xml`);
  return `${lines.join('\n')}\n`;
}
