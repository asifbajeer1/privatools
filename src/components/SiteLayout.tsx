import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import VisitorRecorder from './VisitorRecorder';
import { categoryLandingPages } from '../lib/product-tools';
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
          <Link href="/#about">About</Link>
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
          <Link onClick={closeMenu} href="/#about">About PrivaTools</Link>
          <Link onClick={closeMenu} href="/privacy">Privacy policy</Link>
          <Link onClick={closeMenu} href="/terms">Terms of use</Link>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter({ note = 'Useful tools, with a little more care.' }: { note?: string }) {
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
          <Link href="/#about">About</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of use</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} PrivaTools · Created by Asif Bajeer</span>
        <span>Simple tools. No account needed.</span>
      </div>
    </footer>
  );
}

export default function SiteLayout({ children, footerNote, prototype, onBrowseTools }: SiteLayoutProps) {
  const router = useRouter();
  const routePath = router.asPath.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const canonicalUrl = router.pathname === '/404'
    ? null
    : buildCanonicalUrl(routePath, { SITE_URL: process.env.SITE_URL });

  return (
    <div className={prototype ? "site-shell pilot-shell" : "site-shell"}>
      <VisitorRecorder />
      <Head>
        <meta property="og:site_name" content="PrivaTools" />
        <meta name="twitter:card" content="summary" />
        {canonicalUrl && <link key="canonical" rel="canonical" href={canonicalUrl} />}
      </Head>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader onBrowseTools={onBrowseTools} />
      {children}
      <SiteFooter note={footerNote} />
    </div>
  );
}
