export const feedbackTypes = ['Suggestion', 'Report a problem', 'Other'] as const;
export const feedbackMessageLimit = 2000;
export const feedbackEmailLimit = 254;

export type VisitorStats =
  | { state: 'unavailable' }
  | { state: 'collecting' }
  | { state: 'ready'; total: number; today: number; since: string };

export type VisitorResponse = VisitorStats & { canRecord: boolean; recorded?: boolean };
