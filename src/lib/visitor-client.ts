import type { VisitorResponse } from './engagement';

export const visitorStorageKey = 'privatools-visitor-count';
const browserId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export type Consent = { id: string; recordedOn?: string };
const utcDay = () => new Date().toISOString().slice(0, 10);

export function readVisitorConsent(): Consent | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(visitorStorageKey) ?? 'null');
    if (!value || typeof value !== 'object' || !('id' in value)
      || typeof value.id !== 'string' || !browserId.test(value.id)) return null;
    return { id: value.id, recordedOn: 'recordedOn' in value && typeof value.recordedOn === 'string' ? value.recordedOn : undefined };
  } catch {
    return null;
  }
}

export function needsVisit(consent: Consent | null): consent is Consent {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !!consent && browser.globalPrivacyControl !== true && consent.recordedOn !== utcDay();
}

export async function getVisitorStats(consent: Consent | null, signal: AbortSignal): Promise<VisitorResponse> {
  const day = utcDay();
  const availability = await fetch('/api/visitors', { signal });
  if (!availability.ok) throw new Error('Visitor stats unavailable');
  const stats: VisitorResponse = await availability.json();
  if (!stats.canRecord || signal.aborted || !needsVisit(consent)) return stats;

  const response = await fetch('/api/visitors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visitorId: consent.id }),
    signal,
  });
  if (!response.ok) throw new Error('Visitor stats unavailable');
  const result: VisitorResponse = await response.json();
  if (result.recorded && !signal.aborted && readVisitorConsent()?.id === consent.id) {
    try {
      localStorage.setItem(visitorStorageKey, JSON.stringify({ ...consent, recordedOn: day }));
    } catch {
      // The database still deduplicates visits if the browser cannot save the day.
    }
  }
  return result;
}
