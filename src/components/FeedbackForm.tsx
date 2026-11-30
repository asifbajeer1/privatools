import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { productTools, categoryLandingPages } from '../lib/product-tools';
import { feedbackEmailLimit, feedbackMessageLimit, feedbackTypes } from '../lib/engagement';

const unavailable = 'Feedback submission is currently unavailable.';
const sendFailed = 'We couldn’t send your feedback. Please try again.';

export default function FeedbackForm() {
  const [available, setAvailable] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('Checking feedback availability…');
  const pending = useRef<{ payload: string; id: string } | null>(null);

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/feedback', { signal: request.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (result && typeof result === 'object' && 'available' in result && result.available === true
          && typeof crypto.randomUUID === 'function') {
          setAvailable(true);
          setStatus('');
        } else if (!request.signal.aborted) {
          setStatus(unavailable);
        }
      })
      .catch(() => { if (!request.signal.aborted) setStatus(unavailable); });
    return () => request.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const { pathname, search } = window.location;
    const linkedPage = pathname === '/contact' ? new URLSearchParams(search).get('page') : null;
    const pagePath = [...productTools, ...categoryLandingPages].find(({ href }) => href === linkedPage)?.href || pathname;
    const fields = {
      category: String(data.get('category') ?? ''),
      message: String(data.get('message') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      pagePath,
      website: String(data.get('website') ?? ''),
    };
    if (!fields.message) {
      setStatus('Enter a message before sending feedback.');
      form.querySelector('textarea')?.focus();
      return;
    }

    const payload = JSON.stringify(fields);
    if (pending.current?.payload !== payload) pending.current = { payload, id: crypto.randomUUID() };
    setSending(true);
    setStatus('Sending feedback…');
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, requestId: pending.current.id }),
        signal: AbortSignal.timeout(15000),
      });
      const result: unknown = response.ok ? await response.json() : null;
      if (result && typeof result === 'object' && 'status' in result && result.status === 'accepted') {
        form.reset();
        pending.current = null;
        setStatus('reference' in result && typeof result.reference === 'string'
          ? `Thank you! Your feedback has been sent. Reference ${result.reference}.`
          : 'Thank you! Your feedback has been sent.');
      } else if (response.status === 429) {
        setStatus('Too many attempts. Wait and try again later.');
      } else if (response.status === 400) {
        setStatus('Check the message and email, then try again.');
      } else if (response.status === 503) {
        setStatus(unavailable);
      } else {
        setStatus(sendFailed);
      }
    } catch {
      setStatus(sendFailed);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="feedback-card content-card" method="post" action="/api/feedback" aria-labelledby="feedback-title" aria-describedby="feedback-status" onSubmit={submit}>
      <h2 id="feedback-title">Send feedback</h2>
      <p id="feedback-status" role="status">{status}</p>
      <label htmlFor="feedback-type">Feedback type <span>(optional)</span></label>
      <select id="feedback-type" name="category" defaultValue="" disabled={!available || sending}>
        <option value="">Select a type</option>
        {feedbackTypes.map((type) => <option key={type}>{type}</option>)}
      </select>
      <label htmlFor="feedback-comment">What would you like us to improve?</label>
      <textarea id="feedback-comment" name="message" rows={3} required maxLength={feedbackMessageLimit} disabled={!available} readOnly={sending} aria-describedby="feedback-safety" />
      <label htmlFor="feedback-email">Email <span>(optional)</span></label>
      <input id="feedback-email" name="email" type="email" autoComplete="email" maxLength={feedbackEmailLimit} disabled={!available} readOnly={sending} aria-describedby="feedback-email-hint" />
      <p id="feedback-email-hint">Include your email if you’d like a reply.</p>
      <p id="feedback-safety">Please leave out sensitive information and file contents. <Link className="inline-link" href="/privacy#feedback-privacy">How feedback is handled</Link></p>
      <div hidden><label htmlFor="feedback-website">Website</label><input id="feedback-website" name="website" autoComplete="off" tabIndex={-1} /></div>
      <button type="submit" disabled={!available || sending} aria-describedby="feedback-status">Send feedback</button>
    </form>
  );
}
