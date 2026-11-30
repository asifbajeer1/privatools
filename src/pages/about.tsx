import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from '../components/SiteLayout';

export default function About() {
  return (
    <SiteLayout>
      <Head>
        <title>About PrivaTools</title>
        <meta name="description" content="Learn who makes PrivaTools and how its free browser tools handle files and text." />
      </Head>
      <main id="main-content" className="info-page" tabIndex={-1}>
        <h1>About PrivaTools</h1>
        <p className="info-lede">PrivaTools is a collection of free browser utilities created by Asif Bajeer. You can work with PDFs, images, text and spreadsheet data, run calculations and use developer tools without creating an account.</p>
        <div className="info-content">
          <section>
            <h2>How the tools work</h2>
            <p>Tool inputs are processed in the browser tab or in a worker running in your browser. For example, PDF Merge reads the files you select and creates a download in the browser. The <Link href="/privacy">privacy policy</Link> explains how feedback and optional visitor counting are handled.</p>
          </section>
          <section>
            <h2>Help improve a tool</h2>
            <p>If a result appears incorrect, send a <Link href="/contact">feedback message</Link> with the tool name and steps you took. Use a small, non-sensitive example so we can understand what happened.</p>
          </section>
        </div>
      </main>
    </SiteLayout>
  );
}
