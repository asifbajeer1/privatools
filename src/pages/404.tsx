import Head from 'next/head';
import Link from 'next/link';
import { ArrowRight, Compass } from 'lucide-react';
import SiteLayout from '../components/SiteLayout';

export default function NotFoundPage() {
  return (
    <SiteLayout>
      <Head>
        <title>Page not found | PrivaTools</title>
        <meta name="description" content="This PrivaTools page could not be found." />
      </Head>
      <main id="main-content" tabIndex={-1} className="info-page not-found-page flex-1">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold mb-4">
          <Compass className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={2} aria-hidden="true" />
          <span>404 / Nothing here</span>
        </div>
        <h1>That page moved or is not available.</h1>
        <p className="info-lede mx-auto">
          Browse the everyday workbench or use search to find one of the 29 available tools.
        </p>
        <div className="not-found-actions">
          <Link
            href="/"
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
          >
            <span>Browse all tools</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </Link>
          <Link
            href="/?category=All%20tools#tools"
            className="inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-[#0F1E36] text-sm font-semibold transition-colors"
          >
            Open the tool catalog
          </Link>
        </div>
      </main>
    </SiteLayout>
  );
}
