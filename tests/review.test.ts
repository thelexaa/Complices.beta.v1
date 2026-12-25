import { describe, expect, it } from 'vitest';
import { canAskReview, REVIEW_GAP } from '../src/core/review';
import { nextSoiree, reminderText } from '../src/native/reminder';
import { finishedGames, initial, restore } from '../src/store';

const NOW = Date.UTC(2026, 11, 25);

describe('store rating request', () => {
  const ok = { finished: 2, askedAt: 0 };
  it('needs a second session and two finished games', () => {
    expect(canAskReview(ok, 2, NOW)).toBe(true);
    expect(canAskReview(ok, 1, NOW)).toBe(false);
    expect(canAskReview({ ...ok, finished: 1 }, 5, NOW)).toBe(false);
  });
  it('waits 60 days between two requests', () => {
    expect(canAskReview({ finished: 9, askedAt: NOW - REVIEW_GAP + 1 }, 3, NOW)).toBe(false);
    expect(canAskReview({ finished: 9, askedAt: NOW - REVIEW_GAP }, 3, NOW)).toBe(true);
    expect(canAskReview({ finished: 9, askedAt: NOW + 1000 }, 3, NOW)).toBe(false);
  });
  it('knows which games are over, and the memory survives a save', () => {
    const s = initial();
    expect(finishedGames(s)).toEqual([]);
    const done = { ...s, mytho: { step: 'end' }, trait: { step: 'result' }, meche: { step: 'play' } } as unknown as typeof s;
    expect(finishedGames(done)).toEqual(['mytho', 'trait']);
    expect(restore({ ...s, review: ok, reminderAt: NOW })).toMatchObject({ review: ok, reminderAt: NOW });
  });
});

describe('evening reminder', () => {
  // Local time on purpose: Friday 25 December 2026.
  const friday = (h: number) => new Date(2026, 11, 25, h).getTime();
  it('takes the next matching day, never the past', () => {
    expect(nextSoiree(5, 20, 0, friday(10))).toBe(friday(20));
    expect(nextSoiree(5, 20, 0, friday(20))).toBe(new Date(2027, 0, 1, 20).getTime());
    expect(nextSoiree(6, 21, 30, friday(10))).toBe(new Date(2026, 11, 26, 21, 30).getTime());
    expect(nextSoiree(4, 20, 0, friday(10))).toBe(new Date(2026, 11, 31, 20).getTime());
  });
  it('announces a game, without emoji', () => {
    for (let i = 0; i < 7; i++) {
      const { title, body } = reminderText(() => i / 7);
      expect(title + body).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(body.length).toBeLessThan(80);
    }
  });
});
