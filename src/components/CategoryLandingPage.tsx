import ToolGlyph from './ToolGlyph';
import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from './SiteLayout';
import { categoryDetails, productTools } from '../lib/product-tools';

const workflows = {
  'PDF tools': 'Putting a cover on a report? Use PDF Merge. If you only need the appendix, use PDF Page Extractor to select its page range. Open the output before sending it so you can check page order and orientation.',
  'Image tools': 'For an upload with a maximum width, resize the image first. Use compression when the dimensions already fit and you only need a smaller file. Check that the destination accepts the output format.',
  'Text tools': 'Check a draft against its word limit with Word & Character Counter. Use Text Comparison to review edits between two drafts, or Text Cleaner to remove blank lines from a pasted list.',
  'Excel & data': 'If an export includes empty rows or extra spaces, start with CSV Data Cleaner. For a system that expects JSON, use CSV to JSON and check that the first row names each field.',
  Calculators: 'Use Percentage Calculator to compare parts of a total or find a percentage change. For a listed sale discount, Discount Calculator shows the final price and the amount saved.',
  'Developer tools': 'Use URL Encoder & Decoder for characters such as spaces and ampersands inside a query parameter value. Base64 is useful when a format expects encoded bytes. Use UUID Generator for distinct identifiers in test data.',
};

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
        <title>{`${name} | PrivaTools`}</title>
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
        <section className="info-content" aria-labelledby="category-guide">
          <h2 id="category-guide">Which tool should I use?</h2>
          <p>{workflows[name]}</p>
        </section>
      </main>
    </SiteLayout>
  );
}
