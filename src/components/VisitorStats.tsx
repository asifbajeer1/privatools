import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { VisitorResponse } from '../lib/engagement';

import { getVisitorStats, readVisitorConsent, visitorStorageKey, type Consent } from '../lib/visitor-client';

const initial: VisitorResponse = { state: 'unavailable', canRecord: false };

export default function VisitorStats() {
  const [stats, setStats] = useState<VisitorResponse>(initial);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const request = useRef<AbortController | null>(null);

  async function refresh(preference: Consent | null, controller: AbortController) {
    try {
      const result = await getVisitorStats(preference, controller.signal);
      if (controller.signal.aborted) return;
      setStats(result);
    } catch {
      if (!controller.signal.aborted) setStats(initial);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  useEffect(() => {
    const preference = readVisitorConsent();
    const controller = new AbortController();
    request.current = controller;
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setConsent(preference);
      return refresh(preference, controller);
    });
    return () => request.current?.abort();
  }, []);

  function toggleConsent() {
    try {
      if (consent) {
        localStorage.removeItem(visitorStorageKey);
        request.current?.abort();
        setConsent(null);
        setPending(false);
        setMessage('This browser will no longer be counted.');
        return;
      }
      const preference = { id: crypto.randomUUID() };
      localStorage.setItem(visitorStorageKey, JSON.stringify(preference));
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setConsent(preference);
      setPending(true);
      setMessage('Visitor counting enabled for this browser.');
      void refresh(preference, controller);
    } catch {
      setMessage('Your browser could not save the counting preference.');
    }
  }

  return (
    <section className="visitor-card content-card" aria-labelledby="visitor-heading">
      <h2 id="visitor-heading">Visitor statistics</h2>
      {stats.state === 'ready' ? (
        <>
          <dl>
            <div><dt>Total unique visitors</dt><dd>{stats.total.toLocaleString()}</dd></div>
            <div><dt>Visits today (UTC)</dt><dd>{stats.today.toLocaleString()}</dd></div>
          </dl>
          <p>Counted since <time dateTime={stats.since}>{stats.since}</time>.</p>
        </>
      ) : <p>{stats.state === 'collecting' ? 'Collecting the first measurements.' : 'Visitor statistics are currently unavailable.'}</p>}
      <p id="visitor-method">Counts opted-in browsers. Each browser can add one visit per UTC day. <Link className="inline-link" href="/privacy#visitor-privacy">How counting works</Link></p>
      {(stats.canRecord || consent) && <button type="button" aria-describedby="visitor-method" disabled={pending} onClick={toggleConsent}>{consent ? 'Stop counting this browser' : 'Count my visits'}</button>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
