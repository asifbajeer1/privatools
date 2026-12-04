import Head from 'next/head';
import Link from 'next/link';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import SiteLayout from './SiteLayout';
import { ToolCard } from './ui/DesignSystem';
import { categoryDetails, categoryLandingPages, productTools } from '../lib/product-tools';
import { CategoryIcon, getCategoryAccent } from '../lib/tool-icons';

export default function CategoryLandingPage({ name }: { name: keyof typeof categoryDetails }) {
  const category = categoryDetails[name];
  const tools = productTools.filter((tool) => tool.category === name);
  const accent = getCategoryAccent(name);
  const otherCategories = categoryLandingPages.filter((c) => c.title !== name);

  return (
    <SiteLayout>
      <Head>
        <title>{name} | PrivaTools</title>
        <meta name="description" content={category.intro} />
      </Head>
      <main id="main-content" className="flex-1 bg-[#FAF9F6]" tabIndex={-1}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
          {/* Breadcrumb */}
          <nav
            className="flex items-center flex-wrap gap-1.5 text-xs sm:text-sm text-slate-600"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="font-medium text-slate-700 hover:text-[#2563EB] transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-[#2563EB]">
              {name}
            </span>
          </nav>

          {/* Category Hero Header */}
          <header className={`rounded-2xl border bg-white p-6 sm:p-8 shadow-[0_1px_3px_rgba(15,30,54,0.05)] ${accent.headerTint}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-start gap-4 sm:gap-5">
                <div
                  className={`w-14 h-14 rounded-2xl ${accent.iconBg} ${accent.iconText} border border-white/80 shadow-xs flex items-center justify-center shrink-0`}
                >
                  <CategoryIcon category={name} className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${accent.badgeBg} ${accent.badgeText}`}
                    >
                      {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} aria-hidden="true" />
                      <span>Browser-local processing</span>
                    </span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E36]">
                    {name}
                  </h1>
                  <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
                    {category.intro}
                  </p>
                </div>
              </div>

              <Link
                href="/#tools"
                className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200/90 text-sm font-semibold text-[#0F1E36] hover:border-slate-300 hover:bg-slate-50 transition-colors shrink-0 self-start sm:self-center"
              >
                All 29 tools
              </Link>
            </div>
          </header>

          {/* Tool Cards Grid */}
          <section aria-label={`${name} directory`}>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label={name}>
              {tools.map((tool) => (
                <li key={tool.href} className="flex">
                  <div className="w-full flex [&>a]:w-full">
                    <ToolCard tool={tool} isDirectoryCard />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Other Categories Quick Switcher */}
          <nav
            aria-label="Other categories"
            className="pt-6 border-t border-slate-200/80"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
              Explore other categories
            </h2>
            <div className="flex flex-wrap gap-2">
              {otherCategories.map((other) => {
                const otherAccent = getCategoryAccent(other.title);
                return (
                  <Link
                    key={other.href}
                    href={other.href}
                    className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200/90 text-sm font-semibold text-[#0F1E36] hover:shadow-xs ${otherAccent.borderHover} transition-all`}
                  >
                    <span className={`w-6 h-6 rounded-lg ${otherAccent.iconBg} ${otherAccent.iconText} flex items-center justify-center`}>
                      <CategoryIcon category={other.title} className="w-3.5 h-3.5" />
                    </span>
                    <span>{other.title}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </main>
    </SiteLayout>
  );
}
