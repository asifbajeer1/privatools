import ToolGlyph from './ToolGlyph';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import VisitorRecorder from './VisitorRecorder';
import { categoryLandingPages, productTools } from '../lib/product-tools';
import { buildCanonicalUrl } from '../lib/site-url';

type SiteLayoutProps = { children: React.ReactNode; footerNote?: string; prototype?: boolean; onBrowseTools?: React.MouseEventHandler<HTMLAnchorElement> };

function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark" aria-hidden="true"><span>P</span><i /></span>
      <span className="brand-name">PrivaTools</span>
    </Link>
  );
}

const navigationLabels: Record<string, string> = {
  'PDF tools': 'PDF Tools', 'Image tools': 'Image Tools', 'Text tools': 'Text Tools',
  'Excel & data': 'Excel & Data', 'Calculators': 'Calculators', 'Developer tools': 'Developer Tools',
};

function CategoryNavigation({ close, prefix }: { close: () => void; prefix: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const toggleRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !navRef.current?.contains(event.target)) setOpen(null); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const groups = Object.keys(navigationLabels).map((category) => ({
    label: navigationLabels[category], category,
    links: productTools.filter((tool) => tool.category === category).map((tool) => ({ href: tool.href, title: tool.title, icon: tool.icon })),
    directory: categoryLandingPages.find((page) => page.title === category)?.href,
  })).concat([{ label: 'About', category: 'about', links: [
    { href: '/about', title: 'PrivaTools', icon: 'i' },
    { href: '/privacy', title: 'Privacy', icon: '✓' },
  ], directory: undefined }]);
  return <div ref={navRef} className="refresh-nav-items"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null); }}
    onKeyDown={(event) => {
      if (event.key === 'Escape' && open) {
        event.preventDefault(); event.stopPropagation();
        toggleRefs.current[open]?.focus(); setOpen(null);
      }
    }}>
    <Link className="refresh-nav-home" href="/" onClick={() => { setOpen(null); close(); }}>Home</Link>
    {groups.map(({ label, category, links, directory }, index) => {
      const id = prefix + '-category-' + index;
      return <div key={category} className="refresh-nav-group">
        <button type="button" ref={(node) => { toggleRefs.current[category] = node; }}
          className="refresh-nav-trigger" aria-expanded={open === category} aria-controls={id}
          onClick={() => setOpen(open === category ? null : category)}>
          {label}<span aria-hidden="true">⌄</span>
        </button>
        <div id={id} hidden={open !== category} className="refresh-nav-dropdown">
          {links.map((tool) => <Link key={tool.href} href={tool.href} onClick={() => { setOpen(null); close(); }}>
            <span className="refresh-menu-icon" aria-hidden="true"><ToolGlyph href={tool.href} category={tool.href.split("/")[1]} /></span>{tool.title}
          </Link>)}
          {directory && <Link className="refresh-category-all" href={directory} onClick={() => { setOpen(null); close(); }}>View all {label} →</Link>}
        </div>
      </div>;
    })}
  </div>;
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem('privatools-theme'); } catch {}
      const next = saved === 'dark' || (saved !== 'light' && media.matches);
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
      setDark(next);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);
  return <button type="button" className="refresh-theme-toggle" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('privatools-theme', next ? 'dark' : 'light'); } catch {}
  }}>
    {dark ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/></svg> : <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>}
  </button>;
}

export function SiteHeader({ onBrowseTools }: Pick<SiteLayoutProps, "onBrowseTools"> = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);
  return (
    <header className="site-header refresh-header"
      onBlur={(event) => { if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) closeMenu(); }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menuOpen) return;
        event.preventDefault(); closeMenu(); menuToggle.current?.focus();
      }}>
      <div className="site-header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation"><CategoryNavigation close={closeMenu} prefix="desktop" /></nav>
        <Link href="/#hero-tool-search" className="refresh-search-link" aria-label="Search tools" onClick={() => closeMenu()}>
          <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 5 5"/></svg>
        </Link>
        <ThemeToggle />
        <Link href="/#tools" onClick={onBrowseTools} className="refresh-browse-link">Browse Tools →</Link>
        <button ref={menuToggle} type="button" className="menu-toggle" aria-expanded={menuOpen} aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} onClick={() => setMenuOpen(!menuOpen)}><span /><span /></button>
      </div>
      {menuOpen && <nav id="mobile-navigation" className="mobile-nav" aria-label="Mobile navigation"><CategoryNavigation close={closeMenu} prefix="mobile" /><Link href="/#tools" onClick={(event) => { closeMenu(); onBrowseTools?.(event); }}>Browse all tools</Link></nav>}
    </header>
  );
}

export function SiteFooter({ note = 'Useful tools, with a little more care.', feedbackPath }: { note?: string; feedbackPath?: string }) {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Brand />
          <p>{note}</p>
          <p className="footer-tagline">Useful tools. Less friction. More control.</p>
        </div>
        <div className="footer-column">
          <h2>Tool categories</h2>
          <div className="footer-category-links">
            {categoryLandingPages.map(({ title, href }) => (
              <Link key={href} href={href}>{title}</Link>
            ))}
          </div>
        </div>
        <div className="footer-column">
          <h2>PrivaTools</h2>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of use</Link>
          <Link href={feedbackPath ? { pathname: "/contact", query: { page: feedbackPath } } : "/contact"}>Contact</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} PrivaTools · Created by Asif Bajeer</span>
        <span>Simple tools. No account needed.</span>
      </div>
    </footer>
  );
}

function leaveHomepage(event: React.MouseEvent<HTMLDivElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(anchor instanceof HTMLAnchorElement) || anchor.target && anchor.target !== '_self' || anchor.hasAttribute('download')) return;
  const destination = new URL(anchor.href);
  if (destination.origin !== window.location.origin || destination.pathname === '/') return;
  event.preventDefault();
  window.location.assign(destination.href);
}

export default function SiteLayout({ children, footerNote, prototype, onBrowseTools }: SiteLayoutProps) {
  const router = useRouter();
  const routePath = router.asPath.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const canonicalUrl = router.pathname === '/404'
    ? null
    : buildCanonicalUrl(routePath, { SITE_URL: process.env.SITE_URL });

  const tool = productTools.find(({ href }) => href === routePath);
  const category = categoryLandingPages.find(({ href }) => href === routePath);
  const info = {
    '/about': { title: 'About PrivaTools', description: 'Learn who makes PrivaTools and how its free browser tools handle files and text.' },
    '/contact': { title: 'Contact PrivaTools', description: 'Report a problem, suggest an improvement or ask about a PrivaTools utility.' },
    '/privacy': { title: 'Privacy Policy', description: 'Learn how PrivaTools handles tool input and the feedback you choose to send.' },
    '/terms': { title: 'Terms of Use', description: 'Read the terms for using PrivaTools browser utilities.' },
  }[routePath];
  const social = tool || info || (category && {
    title: category.title,
    description: category.intro,
  });
  const origin = canonicalUrl && new URL(canonicalUrl).origin;
  const homepageData = routePath === '/' && origin ? {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${origin}/#organization`, name: 'PrivaTools', url: `${origin}/`, logo: `${origin}/favicon.svg` },
      { '@type': 'WebSite', '@id': `${origin}/#website`, name: 'PrivaTools', url: `${origin}/`, publisher: { '@id': `${origin}/#organization` } },
    ],
  } : null;

  return (
    <div
      className={prototype ? "site-shell pilot-shell" : "site-shell"}
      onClickCapture={routePath === '/' && process.env.ADSENSE_VERIFICATION_SNIPPET === '1' ? leaveHomepage : undefined}
    >
      <VisitorRecorder />
      <Head>
        <meta property="og:site_name" content="PrivaTools" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary" />
        {canonicalUrl && <link key="canonical" rel="canonical" href={canonicalUrl} />}
        {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
        {social && <meta property="og:title" content={`${social.title} | PrivaTools`} />}
        {social && <meta property="og:description" content={social.description} />}
        {homepageData && <script key="site-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homepageData).replace(/</g, '\\u003c') }} />}
        {routePath === '/' && process.env.ADSENSE_PUBLISHER_ID && <meta name="google-adsense-account" content={process.env.ADSENSE_PUBLISHER_ID} />}
      </Head>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader onBrowseTools={onBrowseTools} />
      {children}
      <SiteFooter note={footerNote} feedbackPath={tool?.href || category?.href} />
    </div>
  );
}
