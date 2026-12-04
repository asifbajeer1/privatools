import React, { useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import SiteLayout from '../components/SiteLayout';
import FeedbackForm from '../components/FeedbackForm';
import VisitorStats from '../components/VisitorStats';
import { ToolCard } from '../components/ui/DesignSystem';
import {
  categoryDetails,
  categoryLandingPages,
  productCategories,
  productTools,
  type ProductTool,
} from '../lib/product-tools';
import { CategoryIcon, getCategoryAccent, ToolIcon } from '../lib/tool-icons';

const categories = productCategories.slice(1);

const toolOutcomes: Record<string, string> = {
  '/pdf/split': 'Choose how many pages go in each part.',
  '/pdf/extract-pages': 'Save selected pages in a new PDF.',
  '/pdf/delete-pages': 'Save a copy with selected pages removed.',
  '/excel/csv-cleaner': 'Trim cells, remove blank rows, and deduplicate.',
  '/excel/duplicate-rows': 'Remove repeated CSV records.',
  '/excel/formatter': 'Change the CSV delimiter.',
};

const displayOrders: Record<string, string[]> = {
  'PDF tools': ['/pdf/merge', '/pdf/split', '/pdf/extract-pages', '/pdf/delete-pages', '/pdf/rotate', '/pdf/jpg-to-pdf'],
  'Excel & data': ['/excel/csv-cleaner', '/excel/duplicate-rows', '/excel/formatter', '/excel/csv-to-json', '/excel/json-to-csv'],
};

const popularWorkflows: Array<{ href: string; label: string }> = [
  { href: '/pdf/merge', label: 'Merge PDFs' },
  { href: '/text/word-counter', label: 'Count words & characters' },
  { href: '/excel/csv-cleaner', label: 'Clean CSV data' },
  { href: '/calculators/percentage', label: 'Calculate percentages' },
  { href: '/image/compress', label: 'Compress images' },
  { href: '/text/json-formatter', label: 'Format & validate JSON' },
];

const popularTools = popularWorkflows
  .map(({ href, label }) => {
    const tool = productTools.find((t) => t.href === href);
    return tool ? { tool, label } : null;
  })
  .filter((item): item is { tool: ProductTool; label: string } => Boolean(item));

const panels = categories.map((category) => {
  const tools = productTools.filter((tool) => tool.category === category);
  const order = displayOrders[category];
  if (order) {
    const position = (href: string) => (order.includes(href) ? order.indexOf(href) : order.length);
    tools.sort((left, right) => position(left.href) - position(right.href));
  }
  return { category, ...categoryDetails[category as keyof typeof categoryDetails], tools };
});

function searchTools(tools: ProductTool[], query: string) {
  if (!query) return tools;
  const words = query
    .replace(/\bpdfs\b/g, 'pdf')
    .split(' ')
    .filter((word) => !['a', 'an', 'the'].includes(word));
  return tools
    .map((tool) => {
      const title = tool.title.toLowerCase();
      const aliases = (tool.aliases ?? '').toLowerCase();
      const searchable = `${title} ${tool.category} ${tool.description} ${tool.keywords} ${aliases}`.toLowerCase();
      let rank = 4;
      if (title === query) rank = 0;
      else if (title.startsWith(query)) rank = 1;
      else if (words.every((word) => title.includes(word))) rank = 2;
      else if (aliases.includes(query)) rank = 3;
      return { tool, rank, matches: words.every((word) => searchable.includes(word)) };
    })
    .filter(({ matches }) => matches)
    .sort((left, right) => left.rank - right.rank)
    .map(({ tool }) => tool);
}

export default function GlobalHomepage() {
  const router = useRouter();
  const searchInput = useRef<HTMLInputElement>(null);
  const directory = useRef<HTMLElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const categoryQuery = router.query.category;
  const activeCategory =
    typeof categoryQuery === 'string' && categories.includes(categoryQuery) ? categoryQuery : 'All tools';

  const query = searchQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  const visiblePanels = panels
    .filter(({ category }) => activeCategory === 'All tools' || category === activeCategory)
    .map((panel) => ({ ...panel, tools: searchTools(panel.tools, query) }))
    .filter(({ tools }) => tools.length > 0);

  const resultCount = visiblePanels.reduce((count, { tools }) => count + tools.length, 0);
  const filtered = Boolean(query) || activeCategory !== 'All tools';

  function selectCategory(category: string) {
    if (category === activeCategory) return;
    const nextQuery = { ...router.query };
    delete nextQuery.category;
    if (category !== 'All tools') nextQuery.category = category;
    void router.push({ pathname: '/', query: nextQuery, hash: window.location.hash }, undefined, {
      shallow: true,
      scroll: false,
    });
  }

  function browseAllTools(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setSearchQuery('');
    directory.current?.focus({ preventScroll: true });
  }

  return (
    <SiteLayout prototype onBrowseTools={browseAllTools}>
      <Head>
        <title>PrivaTools | Free, useful browser tools</title>
        <meta
          name="description"
          content="Free PDF, image, text, data, calculator and developer tools. No account required. Tools process your input in this browser tab."
        />
        <meta property="og:title" content="PrivaTools — useful tools, with a little more care" />
        <meta property="og:description" content="A growing collection of free, practical browser tools. No account required." />
        <meta property="og:type" content="website" />
      </Head>

      <main id="main-content" tabIndex={-1} className="flex-1 bg-[#FAF9F6]">
        {/* Hero Section */}
        <section
          className="bg-[#0F1E36] text-white border-b border-[#1E3354]"
          aria-labelledby="hero-title"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#D9F27A] text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>29 Free Tools · Privacy-First · Browser-Local</span>
              </div>

              <h1
                id="hero-title"
                className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white"
              >
                Small tools.{' '}
                <span className="text-[#D9F27A]">Big time-savers.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
                Free browser tools for PDFs, images, text, spreadsheets, calculators, and developer tasks. No account required—your inputs stay in your browser.
              </p>

              {/* Prominent Search Bar */}
              <div className="max-w-xl" role="search" aria-label="Tool directory">
                <label htmlFor="hero-tool-search" className="block text-sm font-semibold text-slate-200 mb-2">
                  Search tools
                </label>
                <div className="hero-search-control flex items-center gap-2 min-h-[52px] px-3.5 rounded-xl bg-white border border-white/20 shadow-lg focus-within:outline focus-within:outline-[3px] focus-within:outline-[#D9F27A] focus-within:outline-offset-2">
                  <Search className="w-5 h-5 text-slate-500 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <input
                    ref={searchInput}
                    id="hero-tool-search"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="“merge PDFs”, “clean a CSV”, or “percentage”"
                    className="w-full min-w-0 h-12 bg-transparent border-0 outline-none text-sm sm:text-base text-[#0F1E36] placeholder:text-slate-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F1E36] text-xs font-semibold shrink-0 transition-colors"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearchQuery('');
                        searchInput.current?.focus();
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
                <Link
                  href="/#tools"
                  onClick={browseAllTools}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D9F27A] hover:bg-[#E4FB8E] text-[#0F1E36] text-sm font-bold transition-colors"
                >
                  <span>Browse all tools</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </Link>
                <span className="inline-flex items-center gap-1.5 text-sm text-slate-300">
                  <Lock className="w-4 h-4 text-[#D9F27A]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Free to use. No account required.</span>
                </span>
              </div>
            </div>

            {/* Quick Access Panel */}
            <nav
              className="lg:col-span-5 bg-white/5 border border-white/15 rounded-2xl p-4 sm:p-5 space-y-2"
              aria-label="Quick access"
            >
              <div className="flex items-center justify-between px-2 pb-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Quick access
                </h2>
                <span className="text-xs text-[#D9F27A] font-medium">Instant launch</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {[
                  { href: '/pdf/merge', label: 'Merge PDFs', category: 'PDF tools' },
                  { href: '/text/word-counter', label: 'Count words', category: 'Text tools' },
                  { href: '/text/json-formatter', label: 'Format JSON', category: 'Text tools' },
                  { href: '/calculators/bmi', label: 'Calculate adult BMI', category: 'Calculators' },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center justify-between gap-3 min-h-[46px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 transition-colors"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[#1E3354] text-[#D9F27A] flex items-center justify-center shrink-0">
                        <ToolIcon href={item.href} category={item.category} className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-semibold text-white truncate">{item.label}</span>
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-slate-400 group-hover:text-[#D9F27A] shrink-0 transition-colors"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </nav>
          </div>
        </section>

        {/* Main Content Container */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-14">
          {/* 6 Category Overview Cards */}
          {!filtered && (
            <section aria-labelledby="categories-overview-heading">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
                <div>
                  <h2 id="categories-overview-heading" className="text-2xl font-bold tracking-tight text-[#0F1E36]">
                    Explore 6 Categories
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Choose a category to jump straight to specialized browser utilities.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryLandingPages.map(({ title, intro, href }) => {
                  const accent = getCategoryAccent(title);
                  const count = productTools.filter((t) => t.category === title).length;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_3px_rgba(15,30,54,0.04)] hover:shadow-md ${accent.borderHover} transition-all duration-150 flex flex-col justify-between`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3 mb-3.5">
                          <div className={`w-10 h-10 rounded-xl ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}>
                            <CategoryIcon category={title} className="w-5 h-5" />
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${accent.badgeBg} ${accent.badgeText}`}>
                            {count} {count === 1 ? 'tool' : 'tools'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#0F1E36] group-hover:text-[#2563EB] transition-colors">
                          {title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600 leading-relaxed">{intro}</p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#2563EB]">
                        <span>Open category</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Featured & Popular Tools */}
          {!filtered && (
            <section aria-labelledby="popular-tools-heading">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
                <div>
                  <h2 id="popular-tools-heading" className="text-2xl font-bold tracking-tight text-[#0F1E36]">
                    Popular Tools
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Frequently used utilities ready to run with zero setup.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {popularTools.map(({ tool, label }) => (
                  <ToolCard
                    key={tool.href}
                    tool={tool}
                    displayTitle={label}
                    showCategory
                    outcome={toolOutcomes[tool.href]}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Complete Tools Directory + Sidebar */}
          <div className="home-content grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section
              ref={directory}
              id="tools"
              tabIndex={-1}
              className="lg:col-span-8 space-y-6 min-w-0 scroll-mt-24"
              aria-labelledby="tools-heading"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="tools-heading" className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1E36]">
                  Browse tools
                </h2>
                <p className="text-sm font-medium text-slate-600 tabular-nums" role="status">
                  {filtered ? `${resultCount} ${resultCount === 1 ? 'tool' : 'tools'} found` : `${productTools.length} tools`}
                </p>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tools by category">
                {productCategories.map((category) => {
                  const active = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      className={`category-tab inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                        active
                          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-xs'
                          : 'bg-white border-slate-200/90 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                      aria-pressed={active}
                      onClick={() => selectCategory(category)}
                    >
                      {category !== 'All tools' && <CategoryIcon category={category} className="w-4 h-4 shrink-0" />}
                      <span>{category}</span>
                    </button>
                  );
                })}
              </div>

              {/* Grouped Directory */}
              <div className="space-y-8">
                {visiblePanels.map(({ category, intro, tools }) => {
                  const accent = getCategoryAccent(category);
                  const categoryPage = categoryLandingPages.find((c) => c.title === category);
                  return (
                    <section
                      key={category}
                      className="category-panel content-card bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,30,54,0.04)] overflow-hidden"
                    >
                      <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${accent.headerTint}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-xl bg-white border border-slate-200/80 ${accent.iconText} flex items-center justify-center shrink-0`}>
                            <CategoryIcon category={category} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <h3 className="text-base font-bold text-[#0F1E36]">{category}</h3>
                              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                                {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-0.5">{intro}</p>
                          </div>
                        </div>

                        {categoryPage && (
                          <Link
                            href={categoryPage.href}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                          >
                            <span>View category</span>
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                        )}
                      </div>

                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {tools.map((tool) => (
                          <ToolCard key={tool.href} tool={tool} outcome={toolOutcomes[tool.href]} isDirectoryCard />
                        ))}
                      </div>
                    </section>
                  );
                })}

                {resultCount === 0 && (
                  <div className="empty-state bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                    <strong className="block text-base font-semibold text-[#0F1E36]">No matching tools yet.</strong>
                    <p className="mt-1 text-sm text-slate-600">Try another word or clear your search and filters.</p>
                    <button
                      type="button"
                      className="mt-4 inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
                      onClick={() => {
                        setSearchQuery('');
                        selectCategory('All tools');
                        searchInput.current?.focus();
                      }}
                    >
                      Clear search and filters
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Sidebar: About, FAQ, Feedback, Visitor Stats */}
            <aside
              className="home-sidebar lg:col-span-4 space-y-5 min-w-0 [&_.feedback-card]:!mt-0 [&_.feedback-card]:!max-w-none [&_.visitor-card]:!mt-0 [&_.visitor-card]:!max-w-none"
              aria-label="About, frequently asked questions, feedback, and visitor statistics"
            >
              <section
                id="about"
                tabIndex={-1}
                className="content-card bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,30,54,0.04)] p-5 space-y-3 scroll-mt-24"
                aria-labelledby="about-heading"
              >
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} aria-hidden="true" />
                  <span>Privacy-first architecture</span>
                </div>
                <h2 id="about-heading" className="text-lg font-bold text-[#0F1E36]">
                  About PrivaTools
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  PrivaTools brings together {productTools.length} free browser tools for files, text, data, and everyday calculations. Choose a tool and review the result before copying or downloading it. No account is required.
                </p>
                <div className="grid grid-cols-1 gap-2 pt-1 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#2563EB] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Runs instantly in browser memory or local workers</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Zero subscriptions, ads, or file uploads</span>
                  </div>
                </div>
                <Link href="/privacy" className="inline-block text-sm font-semibold text-[#2563EB] hover:underline pt-1">
                  Read the privacy policy
                </Link>
              </section>

              <section
                className="faq-section content-card bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,30,54,0.04)] p-5"
                aria-labelledby="faq-heading"
              >
                <h2 id="faq-heading" className="text-lg font-bold text-[#0F1E36] mb-2">
                  Good to know
                </h2>
                <div className="divide-y divide-slate-200/80">
                  <details className="py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-[#0F1E36]">
                      Are the tools free?
                    </summary>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Yes. All {productTools.length} tools are free to use without an account or subscription.
                    </p>
                  </details>
                  <details className="py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-[#0F1E36]">
                      Where are my inputs processed?
                    </summary>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Tools process inputs in this browser page or a worker loaded from PrivaTools.
                    </p>
                  </details>
                  <details className="pt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-[#0F1E36]">
                      What happens to my inputs?
                    </summary>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Inputs stay in the tool’s memory while you work. Clear the tool or leave its page to discard them.
                    </p>
                  </details>
                </div>
              </section>

              <FeedbackForm />
              <VisitorStats />
            </aside>
          </div>
        </div>
      </main>
    </SiteLayout>
  );
}
