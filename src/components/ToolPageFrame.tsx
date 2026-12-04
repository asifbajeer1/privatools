import React from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ArrowUpRight, BookOpen, ChevronDown, ChevronRight, Compass, HelpCircle, ShieldCheck } from 'lucide-react';
import { categoryLandingPages } from '../lib/product-tools';
import { getCategoryAccent, ToolIcon } from '../lib/tool-icons';

type ToolPageFrameProps = {
  title: string;
  category: string;
  description: string;
  icon?: string;
  toolHref?: string;
  instructions: string[];
  relatedHref: string;
  relatedTitle: string;
  faqs: Array<{ question: string; answer: string }>;
  children: React.ReactNode;
};

export default function ToolPageFrame({
  title,
  category,
  description,
  toolHref,
  instructions,
  relatedHref,
  relatedTitle,
  faqs,
  children,
}: ToolPageFrameProps) {
  const router = useRouter();
  const resolvedHref = toolHref ?? (router.pathname || '/');
  const categoryPage = categoryLandingPages.find(({ title: catTitle }) => catTitle === category);
  const accent = getCategoryAccent(category);

  return (
    <>
      <Head>
        <meta property="og:title" content={`${title} | PrivaTools`} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="website" />
      </Head>
      <main id="main-content" tabIndex={-1} className="tool-page flex-1">
        <nav
          aria-label="Breadcrumb"
          className="breadcrumb flex items-center flex-wrap gap-1.5 text-xs sm:text-sm text-[var(--muted)]"
        >
          <Link href="/" className="font-medium text-[var(--ink-soft)] hover:text-[var(--blue)] transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" strokeWidth={2} aria-hidden="true" />
          {categoryPage ? (
            <Link
              href={categoryPage.href}
              className="font-medium text-[var(--ink-soft)] hover:text-[var(--blue)] transition-colors"
            >
              {category}
            </Link>
          ) : (
            <span className="text-[var(--ink-soft)]">{category}</span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span aria-current="page" className="font-semibold text-[var(--blue)]">
            {title}
          </span>
        </nav>

        <header className="tool-heading flex items-start gap-4 sm:gap-5 mb-6">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${accent.iconBg} ${accent.iconText} border border-slate-200/70 shadow-xs flex items-center justify-center shrink-0`}
            aria-hidden="true"
          >
            <ToolIcon href={resolvedHref} category={category} className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0 space-y-1.5">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${accent.badgeBg} ${accent.badgeText}`}
            >
              {category}
            </span>
            <h1>{title}</h1>
            <p className="tool-lede max-w-3xl leading-relaxed">{description}</p>
          </div>
        </header>

        {children}

        <div className="tool-below-grid grid grid-cols-1 md:grid-cols-12 gap-5 mt-8">
          <section
            className="guide-card md:col-span-7 rounded-2xl border p-6 shadow-[0_1px_3px_rgba(15,30,54,0.04)]"
            aria-labelledby="how-to-heading"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--blue)] mb-2">
              <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Quick guide</span>
            </div>
            <h2 id="how-to-heading" className="text-lg font-bold tracking-tight mb-4">
              How to use this tool
            </h2>
            <ol className="space-y-3">
              {instructions.map((instruction, index) => (
                <li key={instruction} className="flex items-start gap-3 text-sm leading-relaxed">
                  <span className="w-6 h-6 rounded-full bg-[var(--ink)] text-[var(--surface)] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {index + 1}
                  </span>
                  <span>{instruction}</span>
                </li>
              ))}
            </ol>
          </section>

          <section
            className="related-card md:col-span-5 rounded-2xl border p-6 shadow-[0_1px_3px_rgba(15,30,54,0.04)] flex flex-col justify-between"
            aria-labelledby="related-heading"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--blue)] mb-2">
                <Compass className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Keep going</span>
              </div>
              <h2 id="related-heading" className="text-lg font-bold tracking-tight mb-4">
                Another useful tool
              </h2>
              <Link
                href={relatedHref}
                className="related-link group flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] hover:border-[var(--blue)] text-sm font-bold text-[var(--blue)] transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                    aria-hidden="true"
                  >
                    <ToolIcon href={relatedHref} category={category} className="w-4 h-4" />
                  </span>
                  <span className="truncate group-hover:underline underline-offset-4">{relatedTitle}</span>
                </span>
                <ArrowUpRight
                  className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            </div>
            <p className="mt-4 text-xs text-[var(--muted)]">Free to use, no account required.</p>
          </section>
        </div>

        <section
          className="tool-faq mt-6 rounded-2xl border p-6 shadow-[0_1px_3px_rgba(15,30,54,0.04)]"
          aria-labelledby="tool-faq-heading"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--blue)] mb-2">
            <HelpCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Details</span>
          </div>
          <h2 id="tool-faq-heading" className="text-xl font-bold tracking-tight mb-3">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[var(--line)]">
            {faqs.map((faq) => (
              <details key={faq.question} className="group py-3.5 first:pt-1 last:pb-0">
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm font-semibold text-[var(--ink)]">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-150 group-open:rotate-180"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-soft)]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

export function LocalProcessingNote({ children }: { children: React.ReactNode }) {
  return (
    <aside className="processing-note flex items-start sm:items-center gap-2.5 rounded-xl px-4 py-2.5 mb-4">
      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
      <p className="m-0 text-xs sm:text-sm leading-snug">
        <strong>Browser-based processing:</strong> {children}
      </p>
    </aside>
  );
}
