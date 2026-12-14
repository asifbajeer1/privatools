import Head from 'next/head';
import Link from 'next/link';
import SiteLayout from '../components/SiteLayout';
import { productTools } from '../lib/product-tools';

export default function About() {
  return <SiteLayout>
    <Head><title>About PrivaTools | PrivaTools</title><meta name="description" content="Learn about PrivaTools, a collection of free browser-based tools for everyday tasks." /></Head>
    <main id="main-content" className="info-page" tabIndex={-1}>
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">About PrivaTools</span></nav>
      <h1>About PrivaTools</h1>
      <p className="info-lede">Useful tools. Less friction. More control.</p>
      <div className="info-content">
        <section><h2>What is PrivaTools?</h2><p>Created by Asif Bajeer, PrivaTools brings together {productTools.length} free browser tools for files, text, data and everyday calculations. No account is required.</p></section>
        <section><h2>How it works</h2><p>Choose a tool and review the result before copying or downloading it. The current utility interfaces process inputs in your browser or a local worker.</p><Link className="inline-link" href="/#tools">Browse all tools →</Link></section>
        <section><h2>Privacy</h2><p>Read our privacy policy for details about tool inputs, visitor counting and feedback.</p><Link className="inline-link" href="/privacy">Read the privacy policy →</Link></section>
        <section><h2>Help improve a tool</h2><p>If a result appears incorrect, send a <Link href="/contact">feedback message</Link> with the tool name and steps you took. Use a small, non-sensitive example.</p></section>
      </div>
    </main>
  </SiteLayout>;
}
