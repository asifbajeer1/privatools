import Head from 'next/head';
import FeedbackForm from '../components/FeedbackForm';
import SiteLayout from '../components/SiteLayout';

export default function Contact() {
  return (
    <SiteLayout>
      <Head>
        <title>Contact PrivaTools</title>
        <meta name="description" content="Report a problem, suggest an improvement or ask about a PrivaTools utility." />
      </Head>
      <main id="main-content" className="info-page" tabIndex={-1}>
        <h1>Contact PrivaTools</h1>
        <p className="info-lede">For a tool issue, include the tool name, the result you expected and what happened. You can leave a reply address if you have a question.</p>
        <FeedbackForm />
      </main>
    </SiteLayout>
  );
}
