import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from './SiteLayout';
import { categoryDetails, productTools } from '../lib/product-tools';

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
      </main>
    </SiteLayout>
  );
}
