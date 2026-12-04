import ToolGlyph from '../components/ToolGlyph';
import React, { useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import SiteLayout from '../components/SiteLayout';
import FeedbackForm from '../components/FeedbackForm';
import VisitorStats from '../components/VisitorStats';
import { categoryDetails, productCategories, productTools, type ProductTool } from '../lib/product-tools';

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

const panels = categories.map((category) => {
  const tools = productTools.filter((tool) => tool.category === category);
  const order = displayOrders[category];
  if (order) {
    const position = (href: string) => order.includes(href) ? order.indexOf(href) : order.length;
    tools.sort((left, right) => position(left.href) - position(right.href));
  }
  return { category, ...categoryDetails[category as keyof typeof categoryDetails], tools };
});

function searchTools(tools: ProductTool[], query: string) {
  if (!query) return tools;
  const words = query.replace(/\bpdfs\b/g, 'pdf').split(' ').filter((word) => !['a', 'an', 'the'].includes(word));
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
  const activeCategory = typeof categoryQuery === 'string' && categories.includes(categoryQuery)
    ? categoryQuery
    : 'All tools';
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
    void router.push({ pathname: '/', query: nextQuery, hash: window.location.hash }, undefined, { shallow: true, scroll: false });
  }

  function browseAllTools(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setSearchQuery('');
    selectCategory('All tools');
    directory.current?.focus({ preventScroll: true });
  }

  return (
    <SiteLayout prototype onBrowseTools={browseAllTools}>
      <Head>
        <title>PrivaTools | Free, useful browser tools</title>
        <meta name="description" content="Free PDF, image, text, data, calculator and developer tools. No account required. Tools process your input in this browser tab." />
        <meta property="og:title" content="PrivaTools — useful tools, with a little more care" />
        <meta property="og:description" content="A growing collection of free, practical browser tools. No account required." />
        <meta property="og:type" content="website" />
      </Head>
      <main id="main-content" tabIndex={-1} className="home-main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-inner">
            <div className="hero-copy">
              <h1 id="hero-title">Small tools.<br /><em>Big time-savers.</em></h1>
              <p className="hero-description">Free browser tools for PDFs, images, text, data, and everyday calculations.</p>
              <div className="hero-search" role="search" aria-label="Tool directory">
                <label htmlFor="hero-tool-search">Search tools</label>
                <div className="hero-search-control">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.8"/><path d="m15.5 15.5 4.2 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
                  <input ref={searchInput} id="hero-tool-search" type="search" value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); if (activeCategory !== 'All tools') selectCategory('All tools'); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); directory.current?.scrollIntoView({ block: 'start' }); directory.current?.focus({ preventScroll: true }); } }} placeholder="“merge PDFs” or “clean a CSV”" />
                  {searchQuery && <button type="button" className="hero-search-clear" aria-label="Clear search" onClick={() => { setSearchQuery(''); searchInput.current?.focus(); }}>Clear</button>}
                  <button type="button" className="refresh-search-submit" onClick={() => { directory.current?.scrollIntoView({ block: 'start' }); directory.current?.focus({ preventScroll: true }); }}>Search</button>
                </div>
              </div>
              <p className="hero-actions">
                <Link href="/#tools" className="hero-browse" onClick={browseAllTools}>Browse all tools</Link>
                <span className="hero-note">Free to use. No account required.</span>
              </p>
            </div>
            <nav className="pilot-shortcuts refresh-quick" aria-label="Quick access">
              <div className="refresh-quick-heading"><h2><span aria-hidden="true">⚡</span> Quick Access</h2><Link href="/#tools" onClick={browseAllTools}>View all tools →</Link></div>
              {[
                { href: '/pdf/merge', label: 'Merge PDFs', icon: '▤', color: 'pdf' },
                { href: '/pdf/jpg-to-pdf', label: 'JPG to PDF', icon: '▧', color: 'convert' },
                { href: '/text/word-counter', label: 'Count Words', icon: 'Aa', color: 'text' },
                { href: '/image/compress', label: 'Compress Images', icon: '▣', color: 'image' },
                { href: '/calculators/bmi', label: 'Calculate BMI', icon: '↕', color: 'calculator' },
              ].map((tool) => <Link key={tool.href} href={tool.href} className="refresh-quick-row">
                <span className={'refresh-icon refresh-icon-' + tool.color} aria-hidden="true"><ToolGlyph href={tool.href} category={tool.href.split("/")[1]} /></span>{tool.label}<b aria-hidden="true">›</b>
              </Link>)}
            </nav>
          </div>
        </section>

        <div className="refresh-home-top">
          <nav className="refresh-category-strip" aria-label="Browse by category">
            <strong>Browse by Category</strong>
            {categories.map((category) => {
              const detail = categoryDetails[category as keyof typeof categoryDetails];
              const labels: Record<string, string> = { 'PDF tools': 'PDF Tools', 'Image tools': 'Image Tools', 'Text tools': 'Text Tools', 'Excel & data': 'Excel & Data', 'Calculators': 'Calculators', 'Developer tools': 'Developer Tools' };
              return <Link key={category} href={'/categories/' + detail.slug}><span className={'refresh-icon refresh-icon-' + detail.slug} aria-hidden="true"><ToolGlyph category={detail.slug} /></span>{labels[category]}</Link>;
            })}
          </nav>
          {!filtered && <section className="refresh-popular" aria-labelledby="popular-heading">
            <div><div className="refresh-section-heading"><h2 id="popular-heading">Popular Tools</h2><Link href="/#tools" onClick={browseAllTools}>See all tools →</Link></div>
              <div className="refresh-popular-grid">
                {['/pdf/merge', '/image/compress', '/image/resize', '/text/json-formatter', '/calculators/bmi', '/text/word-counter', '/pdf/jpg-to-pdf', '/excel/csv-cleaner'].map((href) => {
                  const tool = productTools.find((item) => item.href === href);
                  if (!tool) return null;
                  const slug = categoryDetails[tool.category as keyof typeof categoryDetails].slug;
                  return <Link className="refresh-tool-card" key={href} href={href}>
                    <span className={'refresh-icon refresh-icon-' + slug} aria-hidden="true"><ToolGlyph href={tool.href} category={slug} /></span>
                    <span><strong>{tool.title}</strong><small>{tool.description}</small></span><b aria-hidden="true">→</b>
                  </Link>;
                })}
              </div>
            </div>
            <aside className="refresh-why"><h2>Why PrivaTools?</h2><ul><li>Free to use</li><li>No account required</li><li>Browser-based tools</li><li>Works across devices</li></ul><Link href="/#tools" onClick={browseAllTools}>Explore All Tools →</Link></aside>
          </section>}
        </div>
        <div className="home-content">
          <section ref={directory} id="tools" tabIndex={-1} className="tool-discovery" aria-labelledby="tools-heading">
            <div className="directory-heading">
              <h2 id="tools-heading">Browse tools</h2>
              <p className="catalog-result-count" role="status">
                {filtered ? `${resultCount} ${resultCount === 1 ? 'tool' : 'tools'} found` : `${productTools.length} tools`}
              </p>
            </div>
            <div className="category-tabs" role="group" aria-label="Filter tools by category">
              {productCategories.map((category) => <button key={category} type="button" className="category-tab" aria-pressed={activeCategory === category} onClick={() => selectCategory(category)}>{category}</button>)}
            </div>
            <div className="tools-grid" data-single-category={activeCategory !== 'All tools'}>
              {visiblePanels.map(({ category, slug, intro, tools }) => (
                <section key={category} className="category-panel content-card">
                  <div className="category-panel-heading">
                    <div className="category-title">
                      <span className={"category-icon refresh-icon-" + slug} aria-hidden="true"><ToolGlyph category={slug} /></span>
                      <h3>{category}</h3>
                      <span className="category-count">{tools.length} {tools.length === 1 ? 'tool' : 'tools'}</span>
                    </div>
                    <p>{intro}</p>
                  </div>
                  <ul className="tool-list" role="list">
                    {tools.map((tool) => (
                      <li key={tool.href}>
                        <Link href={tool.href} className="tool-row">
                          <span className={"refresh-icon refresh-icon-" + slug}><ToolGlyph href={tool.href} category={slug} /></span>
                          <span className="refresh-directory-copy">
                            <span className="tool-name">{tool.title}</span>
                            <span className="tool-outcome">{toolOutcomes[tool.href] || tool.description}</span>
                          </span>
                          <span className="tool-arrow" aria-hidden="true">→</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {resultCount === 0 && (
                <div className="empty-state">
                  <strong>No matching tools yet.</strong>
                  <p>Try another word or clear your search and filters.</p>
                  <button type="button" className="search-clear" onClick={() => {
                    setSearchQuery('');
                    selectCategory('All tools');
                    searchInput.current?.focus();
                  }}>Clear search and filters</button>
                </div>
              )}
            </div>
          </section>

          <aside className="home-sidebar" aria-label="About, frequently asked questions, feedback, and visitor statistics">
            <section id="about" tabIndex={-1} className="about-section content-card" aria-labelledby="about-heading">
              <h2 id="about-heading">About PrivaTools</h2>
              <p>PrivaTools brings together {productTools.length} free browser tools for files, text, data, and everyday calculations. Choose a tool and review the result before copying or downloading it. No account is required.</p>
              <Link href="/privacy" className="inline-link">Read the privacy policy</Link>
            </section>
            <section className="faq-section content-card" aria-labelledby="faq-heading">
              <h2 id="faq-heading">Good to know</h2>
              <details><summary>Are the tools free?</summary><p>Yes. All {productTools.length} tools are free to use without an account or subscription.</p></details>
              <details><summary>Where are my inputs processed?</summary><p>Tools process inputs in this browser page or a worker loaded from PrivaTools.</p></details>
              <details><summary>What happens to my inputs?</summary><p>Inputs stay in the tool’s memory while you work. Clear the tool or leave its page to discard them.</p></details>
            </section>
            <FeedbackForm />
            <VisitorStats />
          </aside>
        </div>
      </main>
    </SiteLayout>
  );
}
