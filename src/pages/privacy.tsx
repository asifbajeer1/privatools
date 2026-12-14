import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from '../components/SiteLayout';

export default function PrivacyPage() {
  return (
    <SiteLayout>
      <Head><title>Privacy Policy | PrivaTools</title><meta name="description" content="Learn how the current PrivaTools utilities handle input, storage and network requests." /></Head>
      <main id="main-content" tabIndex={-1} className="info-page">
        <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Privacy policy</span></nav>
        <p className="eyebrow">Clear by design</p><h1>Privacy, in plain language.</h1>
        <p className="info-lede">PrivaTools tools process inputs in the current browser page or a same-origin browser worker. This page describes what the application code does and where independent hosting verification is still needed.</p>
        <div className="info-content">
          <section><h2>What the tools do</h2><p>The currently listed PDF, image, text, spreadsheet, calculator and developer tools perform their work in the browser page or same-origin workers. PDF and image operations use temporary local browser resources for selected files and generated downloads. The reviewed application source contains no external document-processing API, advertising, account system or saved tool-processing history. This is a source-level statement; it is not a guarantee about hosting logs or other software on your device.</p></section>
          <section><h2>What is not independently verified</h2><p>Opening the website requires requests to its host to load the application. We have not independently verified production hosting logs, edge services, browser extensions, network intermediaries or the protected deployment&apos;s runtime behavior. For that reason, PrivaTools does not claim that every network layer is under its control.</p></section>
          <section><h2>Storage and cookies</h2><p>The reviewed application does not use cookies, local storage or session storage to retain tool input or processing history. Hosting or browser behavior may differ and has not been independently audited on the protected production preview.</p></section>
          <section><h2>Your choices</h2><p>You can clear a tool or leave its page to discard its current in-memory input. Avoid selecting or entering information you do not want handled by your browser. CSV exports intended for spreadsheets prefix formula-like values with an apostrophe; this changes those values, so review output before using it elsewhere.</p></section>
          <section id="visitor-privacy"><h2>Optional visitor counting</h2><p>Choose “Count my visits” on the homepage to let us count this browser. A random identifier is saved in your browser. Our database keeps a keyed digest of that identifier and its first and most recent UTC visit dates. A browser that has opted in can add one visit per UTC day across PrivaTools pages. The public card shows aggregate counts that start with the first recorded visit.</p><p>You can stop counting from the homepage and remove the identifier from your browser. Previously recorded counts remain. Counting respects Global Privacy Control. We use a short-lived keyed digest of the network address to limit automated requests. The application does not store raw IP addresses for counting or collect tool input.</p></section>
          <section id="feedback-privacy"><h2>Feedback you send</h2><p>When you submit feedback, PrivaTools stores your selected category, message, optional reply address, page path, submission time and reference in a private Cloudflare database. Authorized PrivaTools operators review submissions. We use your email to reply if you provide it. We aim to delete feedback after 90 days. A short-lived keyed digest of the network address helps limit spam. Please leave sensitive information and file contents out of feedback.</p></section>
          <section><h2>Updates</h2><p>This notice describes the current application implementation and may change as tools or hosting configuration change. Check this page again after future updates.</p></section>
        </div>
      </main>
    </SiteLayout>
  );
}
