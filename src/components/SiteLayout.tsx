import React, { useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { productCategories } from '../lib/product-tools';

type SiteLayoutProps = { children: React.ReactNode; footerNote?: string };

function Brand() {
  return (
    <Link href="/" className="brand">
      <span className="brand-mark" aria-hidden="true"><span>p</span><i /></span>
      <span className="brand-name">priva<span>tools</span></span>
    </Link>
  );
}

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          <details className="tools-menu"><summary>Tools</summary><div>{productCategories.filter((category) => category !== 'All tools').map((category) => <Link key={category} href={`/?category=${encodeURIComponent(category)}#tools`}>{category}</Link>)}</div></details>
          <Link href="/#about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/#tools" className="nav-cta">Browse tools <span aria-hidden="true">↗</span></Link>
        </nav>
        <button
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
          <Link onClick={closeMenu} href="/#tools">Explore tools</Link>
          <details className="mobile-tool-categories"><summary>Browse categories</summary>{productCategories.filter((category) => category !== 'All tools').map((category) => <Link key={category} onClick={closeMenu} href={`/?category=${encodeURIComponent(category)}#tools`}>{category}</Link>)}</details>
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
          <p>{note} Free to use, with no account required.</p>
        </div>
        <div className="footer-column">
          <h2>Tool categories</h2>
          {productCategories.filter((category) => category !== 'All tools').map((category) => <Link key={category} href={`/?category=${encodeURIComponent(category)}#tools`}>{category}</Link>)}
        </div>
        <div className="footer-column">
          <h2>PrivaTools</h2>
          <Link href="/#about">About</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of use</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} PrivaTools</span>
        <span>Simple tools. No account needed.</span>
      </div>
    </footer>
  );
}

export default function SiteLayout({ children, footerNote }: SiteLayoutProps) {
  return (
    <div className="site-shell">
      <Head>
        <meta property="og:site_name" content="PrivaTools" />
        <meta name="twitter:card" content="summary" />
      </Head>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader />
      {children}
      <SiteFooter note={footerNote} />
    </div>
  );
}
