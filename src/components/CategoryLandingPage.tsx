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
  const category = categoryDetails[name];
  const tools = productTools.filter((tool) => tool.category === name);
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
        <h1>{name}</h1>
        <p className="info-lede">{category.intro}</p>
        <ul className="category-panel content-card" aria-label={name}>
          {tools.map((tool) => (
            <li key={tool.href}>
              <Link className="tool-row" href={tool.href}>
                <span>
                  <span className="tool-name">{tool.title}</span>
                  <span className="tool-outcome">{tool.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <section className="info-content" aria-labelledby="category-guide">
          <h2 id="category-guide">Which tool should I use?</h2>
          <p>{workflows[name]}</p>
        </section>
      </main>
    </SiteLayout>
  );
}
