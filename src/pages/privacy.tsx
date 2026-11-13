import Head from 'next/head';
import SiteLayout from '../components/SiteLayout';

export default function PrivacyPage() {
  return (
    <SiteLayout>
      <Head><title>Privacy Policy | PrivaTools</title><meta name="description" content="Learn how the current PrivaTools utilities handle input, storage and network requests." /></Head>
      <main id="main-content" tabIndex={-1} className="info-page">
        <p className="eyebrow">Clear by design</p><h1>Privacy, in plain language.</h1>
        <p className="info-lede">PrivaTools tools process inputs in the current browser page or a same-origin browser worker. This page describes what the application code does and where independent hosting verification is still needed.</p>
        <div className="info-content">
          <section><h2>What the tools do</h2><p>The currently listed PDF, image, text, spreadsheet, calculator and developer tools perform their work in the browser page or same-origin workers. PDF and image operations use temporary local browser resources for selected files and generated downloads. The reviewed application source contains no external document-processing API, analytics, advertising, tracking integration, account system or saved processing history. This is a source-level statement; it is not a guarantee about hosting logs or other software on your device.</p></section>
          <section><h2>What is not independently verified</h2><p>Opening the website requires requests to its host to load the application. We have not independently verified production hosting logs, edge services, browser extensions, network intermediaries or the protected deployment&apos;s runtime behavior. For that reason, PrivaTools does not claim that every network layer is under its control.</p></section>
          <section><h2>Storage and cookies</h2><p>The reviewed application does not use cookies, local storage or session storage to retain tool input or processing history. Hosting or browser behavior may differ and has not been independently audited on the protected production preview.</p></section>
          <section><h2>Your choices</h2><p>You can clear a tool or leave its page to discard its current in-memory input. Avoid selecting or entering information you do not want handled by your browser. CSV exports intended for spreadsheets prefix formula-like values with an apostrophe; this changes those values, so review output before using it elsewhere.</p></section>
          <section><h2>Updates</h2><p>This notice describes the current application implementation and may change as tools or hosting configuration change. Check this page again after future updates.</p></section>
        </div>
      </main>
    </SiteLayout>
  );
}
