import React, { useRef, useState } from 'react';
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
      <span className="brand-mark" aria-hidden="true"><span>p</span><i /></span>
      <span className="brand-name">privatools</span>
    </Link>
  );
}

export function SiteHeader({ onBrowseTools }: Pick<SiteLayoutProps, "onBrowseTools"> = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header"
      onBlur={(event) => {
        if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !menuOpen) return;
        event.preventDefault();
        closeMenu();
        menuToggle.current?.focus();
      }}
    >
      <div className="site-header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link onClick={onBrowseTools} href="/#tools">Browse tools</Link>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
        <button
          ref={menuToggle}
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span /><span />
        </button>
      </div>
      {menuOpen && (
        <nav id="mobile-navigation" className="mobile-nav" aria-label="Mobile navigation">
          <Link onClick={(event) => { closeMenu(); onBrowseTools?.(event); }} href="/#tools">Browse tools</Link>
          <Link onClick={closeMenu} href="/about">About PrivaTools</Link>
          <Link onClick={closeMenu} href="/privacy">Privacy policy</Link>
          <Link onClick={closeMenu} href="/terms">Terms of use</Link>
        </nav>
      )}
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
