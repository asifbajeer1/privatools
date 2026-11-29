import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from '../components/SiteLayout';

export default function TermsPage() {
  return (
    <SiteLayout>
      <Head><title>Terms of Use | PrivaTools</title><meta name="description" content="Practical terms for using the free PrivaTools browser utilities." /></Head>
      <main id="main-content" tabIndex={-1} className="info-page">
        <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Terms of use</span></nav>
        <p className="eyebrow">Using the toolkit</p><h1>Terms of use</h1>
        <p className="info-lede">PrivaTools provides free browser utilities for general use. These terms explain their intended scope in straightforward language.</p>
        <div className="info-content">
          <section><h2>Use of the tools</h2><p>You may use the currently available tools without an account or subscription. Use them lawfully and do not attempt to disrupt the website or its infrastructure.</p></section>
          <section><h2>Review important results</h2><p>Tools are provided for convenience. Check calculations and cleaned data before relying on them for important decisions. CSV formula protection changes formula-like values in downloaded output and should be reviewed for your workflow.</p></section>
          <section><h2>Availability and changes</h2><p>Tools may change as the service is maintained. We aim to keep current tools useful, but do not guarantee uninterrupted availability or suitability for a particular purpose.</p></section>
          <section><h2>Privacy</h2><p>Read the <Link href="/privacy" className="inline-link">Privacy Policy</Link> for the current description of browser processing and verification limits.</p></section>
        </div>
      </main>
    </SiteLayout>
  );
}
