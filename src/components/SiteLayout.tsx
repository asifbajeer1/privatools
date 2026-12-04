import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Lock, Menu, ShieldCheck, X } from 'lucide-react';
import VisitorRecorder from './VisitorRecorder';
import { categoryLandingPages } from '../lib/product-tools';
import { CategoryIcon } from '../lib/tool-icons';
import { buildCanonicalUrl } from '../lib/site-url';

type SiteLayoutProps = {
  children: React.ReactNode;
  footerNote?: string;
  prototype?: boolean;
  onBrowseTools?: React.MouseEventHandler<HTMLAnchorElement>;
};

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 w-fit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg py-1"
    >
      <span
        className={`relative grid place-items-center w-9 h-9 rounded-xl font-extrabold text-xl leading-none tracking-tighter shrink-0 ${
          light ? 'bg-[#D9F27A] text-[#0F1E36]' : 'bg-[#0F1E36] text-white'
        }`}
        aria-hidden="true"
      >
        <span className="-mt-0.5 -ml-0.5">p</span>
        <i
          className={`absolute right-1 bottom-1 w-2.5 h-2.5 rounded-full border-2 ${
            light ? 'bg-white border-[#D9F27A]' : 'bg-[#D9F27A] border-[#0F1E36]'
          }`}
        />
      </span>
      <span
        className={`text-lg font-extrabold tracking-tight whitespace-nowrap ${
          light ? 'text-white' : 'text-[#0F1E36]'
        }`}
      >
        Priva<span className={light ? 'text-[#D9F27A]' : 'text-[#1D4ED8]'}>Tools</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ onBrowseTools }: Pick<SiteLayoutProps, 'onBrowseTools'> = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header
      className="sticky top-0 z-50 border-b border-slate-200 bg-[#FAF9F6]"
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[68px] flex items-center justify-between gap-6">
        <Brand />

        <nav className="hidden md:flex items-center gap-2 text-sm font-semibold text-slate-700" aria-label="Main navigation">
          <Link
            onClick={onBrowseTools}
            href="/#tools"
            className="inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-50 text-[#1D4ED8] hover:bg-blue-100/80 transition-colors whitespace-nowrap"
          >
            Browse tools
          </Link>
          <Link
            href="/#about"
            className="inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-xl hover:bg-slate-100 hover:text-[#0F1E36] transition-colors whitespace-nowrap"
          >
            About
          </Link>
          <Link
            href="/privacy"
            className="inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-xl hover:bg-slate-100 hover:text-[#0F1E36] transition-colors whitespace-nowrap"
          >
            Privacy
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} aria-hidden="true" />
            <span>Browser-local &amp; Free</span>
          </span>

          <button
            ref={menuToggle}
            type="button"
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-300 bg-white text-[#0F1E36] hover:bg-slate-100 transition-colors"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="md:hidden border-t border-slate-200 bg-[#FAF9F6] px-4 py-3 grid gap-1"
          aria-label="Mobile navigation"
        >
          <Link
            onClick={(event) => {
              closeMenu();
              onBrowseTools?.(event);
            }}
            href="/#tools"
            className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#0F1E36] hover:bg-slate-100"
          >
            Browse tools
          </Link>
          <Link
            onClick={closeMenu}
            href="/#about"
            className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            About PrivaTools
          </Link>
          <Link
            onClick={closeMenu}
            href="/privacy"
            className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Privacy policy
          </Link>
          <Link
            onClick={closeMenu}
            href="/terms"
            className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Terms of use
          </Link>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter({ note = 'Useful tools, with a little more care.' }: { note?: string }) {
  return (
    <footer className="mt-auto bg-[#0F1E36] text-slate-200 border-t border-[#1E3354]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8">
          <div className="md:col-span-4 space-y-3">
            <Brand light />
            <p className="text-sm text-slate-300 leading-relaxed">{note}</p>
            <p className="text-xs font-medium text-slate-300">Useful tools. Less friction. More control.</p>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9F27A]">
              <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Free to use · Browser-local processing</span>
            </p>
          </div>

          <div className="md:col-span-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Tool categories
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categoryLandingPages.map(({ title, href }) => (
                <Link
                  key={href}
                  href={href}
                  className="inline-flex items-center gap-2 min-h-[36px] text-sm text-slate-200 hover:text-[#D9F27A] transition-colors"
                >
                  <CategoryIcon category={title} className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{title}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              PrivaTools
            </h2>
            <div className="flex flex-col gap-1.5">
              <Link href="/#about" className="text-sm text-slate-200 hover:text-[#D9F27A] py-1 w-fit transition-colors">
                About
              </Link>
              <Link href="/privacy" className="text-sm text-slate-200 hover:text-[#D9F27A] py-1 w-fit transition-colors">
                Privacy policy
              </Link>
              <Link href="/terms" className="text-sm text-slate-200 hover:text-[#D9F27A] py-1 w-fit transition-colors">
                Terms of use
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <span>&copy; {new Date().getFullYear()} PrivaTools · Created by Asif Bajeer</span>
          <span>Simple tools. No account needed.</span>
        </div>
      </div>
    </footer>
  );
}

export default function SiteLayout({ children, footerNote, prototype, onBrowseTools }: SiteLayoutProps) {
  const router = useRouter();
  const routePath = router.asPath.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
  const canonicalUrl =
    router.pathname === '/404'
      ? null
      : buildCanonicalUrl(routePath, { SITE_URL: process.env.SITE_URL });

  return (
    <div className={prototype ? 'site-shell pilot-shell bg-[#FAF9F6] text-[#0F1E36]' : 'site-shell bg-[#FAF9F6] text-[#0F1E36]'}>
      <VisitorRecorder />
      <Head>
        <meta property="og:site_name" content="PrivaTools" />
        <meta name="twitter:card" content="summary" />
        {canonicalUrl && <link key="canonical" rel="canonical" href={canonicalUrl} />}
      </Head>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <SiteHeader onBrowseTools={onBrowseTools} />
      {children}
      <SiteFooter note={footerNote} />
    </div>
  );
}
