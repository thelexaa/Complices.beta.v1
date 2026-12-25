/** When the native app may ask the system for a store rating (the system then decides to show it or not). */
export const REVIEW_GAP = 60 * 24 * 3600 * 1000;

/** `finished`: games played to the end, all games together. `askedAt`: last request, 0 if never. */
export interface ReviewMemo { finished: number; askedAt: number }

/** Never in the first session, only after two finished games, at most once every 60 days. */
export function canAskReview({ finished, askedAt }: ReviewMemo, sessions: number, now: number): boolean {
  return sessions >= 2 && finished >= 2 && now - askedAt >= REVIEW_GAP;
}
