import ToolGlyph from './ToolGlyph';
import React from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { categoryLandingPages } from '../lib/product-tools';
import { toolExamples } from '../lib/tool-examples';

type ToolPageFrameProps = {
  title: string;
  category: string;
  description: string;
  icon: string;
  instructions: string[];
  relatedHref: string;
  relatedTitle: string;
  faqs: Array<{ question: string; answer: string }>;
  children: React.ReactNode;
};

export default function ToolPageFrame({ title, category, description, instructions, relatedHref, relatedTitle, faqs, children }: ToolPageFrameProps) {
  const router = useRouter();
  const example = toolExamples[router.pathname];
  const categoryPage = categoryLandingPages.find(({ title }) => title === category);
  return (
    <>
    <Head>
      <meta property="og:title" content={`${title} | PrivaTools`} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
    </Head>
    <main id="main-content" tabIndex={-1} className="tool-page">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">/</span>{categoryPage ? <Link href={categoryPage.href}>{category}</Link> : <span>{category}</span>}<span aria-hidden="true">/</span><span aria-current="page">{title}</span>
      </nav>
      <header className="tool-heading">
        <span className={`tool-icon-large refresh-icon-${categoryPage?.slug ?? "developer"}`} aria-hidden="true"><ToolGlyph href={router.pathname} category={categoryPage?.slug} /></span>
        <div>
          <p className="eyebrow">{category}</p>
          <h1>{title}</h1>
          <p className="tool-lede">{description}</p>
        </div>
      </header>
      {children}
      <p className="refresh-tool-privacy"><Link href="/privacy" className="inline-link">Privacy &amp; file handling</Link> · Learn how PrivaTools handles tool inputs and other data.</p>
      <div className="tool-below-grid">
        <section className="guide-card" aria-labelledby="how-to-heading">
          <p className="eyebrow">A quick guide</p>
          <h2 id="how-to-heading">How to use this tool</h2>
          <ol>{instructions.map((instruction, index) => <li key={instruction}><span>{index + 1}</span>{instruction}</li>)}</ol>
          {example && <><h3>Example</h3><p>{example}</p></>}
        </section>
        <section className="related-card" aria-labelledby="related-heading">
          <p className="eyebrow">Keep going</p>
          <h2 id="related-heading">Another useful tool</h2>
          <Link href={relatedHref} className="related-link"><span>{relatedTitle}</span><span aria-hidden="true">↗</span></Link>
          <p>Free to use, no account required.</p>
        </section>
      </div>
      <section className="tool-faq" aria-labelledby="tool-faq-heading">
        <p className="eyebrow">A few details</p><h2 id="tool-faq-heading">Frequently asked questions</h2>
        {faqs.map((faq) => <details key={faq.question}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
      </section>
    </main>
    </>
  );
}

export function LocalProcessingNote({ children }: { children: React.ReactNode }) {
  return <aside className="processing-note"><span aria-hidden="true">◎</span><p><strong>Browser-based processing</strong> {children}</p></aside>;
}
