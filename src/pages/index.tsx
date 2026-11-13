import React, { useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import SiteLayout from '../components/SiteLayout';
import { productCategories, productTools, type ProductTool } from '../lib/product-tools';

export default function GlobalHomepage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryOverride, setCategoryOverride] = useState<string | null>(null);
  const [showAllTools, setShowAllTools] = useState(false);
  const routeCategory = router.isReady && typeof router.query.category === 'string' && productCategories.includes(router.query.category)
    ? router.query.category
    : 'All tools';
  const activeCategory = categoryOverride ?? routeCategory;
  const filteredTools = useMemo(() => productTools.filter((tool) => {
    const matchesSearch = `${tool.title} ${tool.category} ${tool.description} ${tool.keywords}`.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesSearch && (activeCategory === 'All tools' || tool.category === activeCategory);
  }), [searchQuery, activeCategory]);
  const featuredOrder = ['/text/word-counter', '/calculators/percentage', '/excel/csv-cleaner', '/pdf/merge', '/image/compress', '/text/json-formatter', '/calculators/discount', '/excel/csv-to-json', '/developer/uuid'];
  const browseAll = showAllTools || Boolean(searchQuery.trim()) || activeCategory !== 'All tools';
  const visibleTools: ProductTool[] = browseAll ? filteredTools : featuredOrder.map((href) => productTools.find((tool) => tool.href === href)).filter((tool): tool is ProductTool => tool !== undefined);

  return (
    <SiteLayout>
      <Head>
        <title>PrivaTools | Free, useful browser tools</title>
        <meta name="description" content="Free PDF, image, text, data, calculator and developer tools. No account required; tools process your input in this browser tab." />
        <meta property="og:title" content="PrivaTools — useful tools, with a little more care" />
        <meta property="og:description" content="A growing collection of free, practical browser tools. No account required." />
        <meta property="og:type" content="website" />
      </Head>
      <main id="main-content" tabIndex={-1} className="home-main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-inner">
            <div className="hero-copy">
              <p className="hero-kicker">A useful corner of the internet</p>
              <h1 id="hero-title">Small tools.<br /><em>Big time-savers.</em></h1>
              <p className="hero-description">Straightforward utilities for documents, images, text, data and everyday calculations. Open a tool, get what you need, and get on with your day.</p>
              <div className="hero-actions">
                <a href="#tools" className="button-primary">Explore the tools <span aria-hidden="true">↓</span></a>
                <span className="hero-note">Free to use · No account required</span>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-orbit" />
              <div className="hero-tile small-one">Aa</div>
              <div className="hero-tile small-two">%</div>
              <div className="hero-tile small-three">▤</div>
              <div className="hero-tile main">✳</div>
            </div>
          </div>
        </section>

        <section id="tools" className="tool-discovery" aria-labelledby="tools-heading">
          <div className="section-heading">
            <div><p className="eyebrow">The toolkit</p><h2 id="tools-heading">What can we help with?</h2></div>
            <p>Explore {productTools.length} focused browser tools. Search by a tool name, task or category.</p>
          </div>
          <label className="tool-search">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.8"/><path d="m15.5 15.5 4.2 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
            <input aria-label="Search available tools" type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search tools, tasks or categories" />
            {searchQuery && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearchQuery('')}>Clear</button>}
          </label>
          <div className="category-tabs" role="group" aria-label="Filter tools by category">
            {productCategories.map((category) => <button key={category} type="button" className="category-tab" aria-pressed={activeCategory === category} onClick={() => setCategoryOverride(category)}>{category}</button>)}
          </div>
          <div className="tools-grid" aria-live="polite">
            {visibleTools.map((tool) => (
              <Link key={tool.href} href={tool.href} className="tool-card">
                <div className="tool-card-top"><span className="tool-icon" aria-hidden="true">{tool.icon}</span><span className="tool-category">{tool.category}</span></div>
                <h3>{tool.title}</h3>
                <p>{tool.description}</p>
                <span className="tool-card-action"><span>{tool.action}</span><span aria-hidden="true">↗</span></span>
              </Link>
            ))}
            {filteredTools.length === 0 && <div className="empty-state" role="status"><strong>No matching tools yet.</strong><p>Try another word or clear the search to see everything available.</p>{searchQuery && <button type="button" className="search-clear" onClick={() => { setSearchQuery(''); setCategoryOverride('All tools'); }}>Clear search and filters</button>}</div>}
          </div>
          {!browseAll && filteredTools.length > 0 && <button type="button" className="button-primary mt-6" onClick={() => setShowAllTools(true)}>Show all {productTools.length} tools</button>}
        </section>

        <section id="about" className="about-section" aria-labelledby="about-heading">
          <div className="about-inner">
            <div className="about-intro"><p className="eyebrow">A simpler way to get it done</p><h2 id="about-heading">Useful first. Thoughtful by default.</h2><p>PrivaTools brings small, everyday utilities together in one place. Use them without an account, and keep your work moving.</p></div>
            <div className="principles-grid">
              <article className="principle-card"><span>01 / OPEN</span><h3>Free to use</h3><p>The available tools have no subscription, paid tier or account requirement.</p></article>
              <article className="principle-card"><span>02 / SIMPLE</span><h3>Made for one task</h3><p>Each utility focuses on a clear job, with controls and results kept close together.</p></article>
              <article className="principle-card"><span>03 / MINDFUL</span><h3>Browser-based tools</h3><p>Current tools process inputs in the browser page or a same-origin worker. See our <Link href="/privacy" className="inline-link">privacy notes</Link> for the limits of that statement.</p></article>
            </div>
          </div>
        </section>

        <section className="faq-section" aria-labelledby="faq-heading">
          <p className="eyebrow">A few answers</p><h2 id="faq-heading">Good to know</h2>
          <details><summary>Are the tools free to use?</summary><p>Yes. The tools currently listed on PrivaTools are free to use, with no account or subscription required.</p></details>
          <details><summary>Does PrivaTools store my work?</summary><p>The reviewed tool code does not save a processing history or send documents to a PrivaTools processing service. Hosting and browser network behavior have not been independently verified; read the <Link href="/privacy" className="inline-link">privacy policy</Link> for details.</p></details>
          <details><summary>What tools are available?</summary><p>Browse all {productTools.length} available PDF, image, text, spreadsheet, calculator and developer tools, or filter by task above. Each listed card opens an implemented tool.</p></details>
        </section>
      </main>
    </SiteLayout>
  );
}
