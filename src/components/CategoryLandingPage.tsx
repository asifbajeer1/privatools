import ToolGlyph from './ToolGlyph';
import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from './SiteLayout';
import { categoryDetails, productTools } from '../lib/product-tools';

export default function CategoryLandingPage({ name }: { name: keyof typeof categoryDetails }) {
  const [query, setQuery] = useState('');
  const category = categoryDetails[name];
  const labels: Record<string, string> = { 'PDF tools': 'PDF Tools', 'Image tools': 'Image Tools', 'Text tools': 'Text Tools', 'Excel & data': 'Excel & Data', 'Calculators': 'Calculators', 'Developer tools': 'Developer Tools' };
  const title = labels[name] ?? name;
  const tools = productTools.filter((tool) => tool.category === name);
  const matches = tools.filter((tool) => query.trim().toLowerCase().split(/\s+/).every((word) => (tool.title + ' ' + tool.description + ' ' + tool.keywords + ' ' + (tool.aliases ?? '')).toLowerCase().includes(word)));
  return (
    <SiteLayout>
      <Head>
        <title>{name} | PrivaTools</title>
        <meta name="description" content={category.intro} />
      </Head>
      <main id="main-content" className="info-page" tabIndex={-1}>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">{name}</span>
        </nav>
        <h1>{title}</h1>
        <p className="info-lede">{category.intro}</p>
        <div className="refresh-category-search"><label htmlFor="category-search">Find a tool in {title}</label><input id="category-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tools..." /><p role="status">{matches.length} tools found</p></div>
        <ul className="refresh-category-grid" aria-label={name}>
          {matches.map((tool) => (
            <li key={tool.href}>
              <Link className="refresh-tool-card" href={tool.href}>
                <span className={'refresh-icon refresh-icon-' + category.slug} aria-hidden="true"><ToolGlyph href={tool.href} category={category.slug} /></span><span>
                  <span className="tool-name">{tool.title}</span>
                  <span className="tool-outcome">{tool.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {matches.length === 0 && <p>No matching tools. Try a different search.</p>}
        <Link className="inline-link" href="/#tools">Browse all tools →</Link>
      </main>
    </SiteLayout>
  );
}
