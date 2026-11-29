import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from '../components/SiteLayout';

export default function NotFoundPage() {
  return (
    <SiteLayout>
      <Head>
        <title>Page not found | PrivaTools</title>
        <meta name="description" content="This PrivaTools page could not be found." />
      </Head>
      <main id="main-content" tabIndex={-1} className="info-page not-found-page">
        <p className="eyebrow">404 / Nothing here</p>
        <h1>That page moved or is not available.</h1>
        <p className="info-lede">Browse the everyday workbench or use search to find one of the 29 available tools.</p>
        <div className="not-found-actions">
          <Link href="/" className="button-primary">Browse all tools</Link>
          <Link href="/?category=All%20tools#tools" className="category-reset">Open the tool catalog</Link>
        </div>
      </main>
    </SiteLayout>
  );
}
