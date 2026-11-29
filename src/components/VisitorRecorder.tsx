import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { getVisitorStats, needsVisit, readVisitorConsent } from '../lib/visitor-client';

export default function VisitorRecorder() {
  const { pathname } = useRouter();

  useEffect(() => {
    if (pathname === '/') return;
    const consent = readVisitorConsent();
    if (!needsVisit(consent)) return;
    const request = new AbortController();
    void getVisitorStats(consent, request.signal).catch(() => {});
    return () => request.abort();
  }, [pathname]);

  return null;
}
