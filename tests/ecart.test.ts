import { describe, expect, it } from 'vitest';
import { seeded } from '../src/core/util';
import type { Player } from '../src/core/mytho';
import { aloneEligible, ecartGuess, ecartNew, ecartResolve, ecartRound, ranking, voters, type Dilemma, type EcartState } from '../src/core/ecart';
import { DILEMMAS } from '../src/content/ecart';

const mk = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, color: '#000' }));
const pool: Dilemma[] = Array.from({ length: 40 }, (_, i) => ({ id: 'd' + i, a: 'A' + i, b: 'B' + i, level: 'tranquille' as const }));

function play(s: EcartState, guess: number, actual: number, alone: string | null, seed = 1): EcartState {
  return ecartResolve(ecartGuess(ecartRound(s, pool, seeded(seed)), guess), actual, alone);
}

describe('ecart', () => {
  it('rotates the devin in seat order', () => {
    let s = ecartNew(mk(4), 2, seeded(3));
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      s = ecartRound(s, pool, seeded(i));
      seen.push(s.devin);
      s = ecartResolve(ecartGuess(s, 0), 0, null);
    }
    expect(seen).toEqual([...s.order, ...s.order]);
    expect(new Set(s.order).size).toBe(4);
  });

  it('scores exact, off by one and miss', () => {
    const s0 = ecartNew(mk(5), 2, seeded(1));
    const d = ecartRound(s0, pool, seeded(1)).devin;
    expect(play(s0, 2, 2, null).scores[d]).toBe(3);
    expect(play(s0, 2, 3, null).scores[d]).toBe(1);
    expect(play(s0, 1, 3, null).scores[d]).toBe(0);
  });

  it('doubles the last round', () => {
    let s = ecartNew(mk(3), 1, seeded(1));
    s = play(s, 1, 1, null);
    s = play(s, 1, 1, null);
    const before = { ...s.scores };
    const last = ecartRound(s, pool, seeded(5)).devin;
    s = play(s, 1, 1, null, 5);
    expect(s.scores[last] - before[last]).toBe(6);
    expect(s.over).toBe(true);
  });

  it('gives +2 to the alone player, doubled on the last round', () => {
    let s = ecartNew(mk(3), 1, seeded(1));
    const d = ecartRound(s, pool, seeded(1)).devin;
    const other = s.order.find((id) => id !== d)!;
    s = play(s, 0, 2, other);
    expect(s.scores[other]).toBe(2);
    s = play(s, 0, 2, null);
    const last = ecartRound(s, pool, seeded(5)).devin;
    const o2 = s.order.find((id) => id !== last)!;
    const b = s.scores[o2];
    s = play(s, 0, 2, o2, 5);
    expect(s.scores[o2] - b).toBe(4);
    expect(s.history[2].aloneGain).toBe(4);
  });

  it('ignores an alone id that is the devin or unknown', () => {
    const s0 = ecartNew(mk(4), 2, seeded(1));
    const d = ecartRound(s0, pool, seeded(1)).devin;
    const a = play(s0, 0, 1, d);
    expect(a.alone).toBeNull();
    expect(a.scores[d]).toBe(1);
    const b = play(s0, 0, 1, 'nobody');
    expect(b.alone).toBeNull();
    expect(Object.values(b.scores).reduce((x, y) => x + y, 0)).toBe(1);
  });

  it('clamps guess and actual', () => {
    const s0 = ecartRound(ecartNew(mk(4), 2, seeded(1)), pool, seeded(1));
    expect(voters(s0)).toBe(3);
    expect(ecartGuess(s0, 99).guess).toBe(3);
    expect(ecartGuess(s0, -4).guess).toBe(0);
    expect(ecartResolve(ecartGuess(s0, 3), 50, null).actual).toBe(3);
    expect(ecartResolve(ecartGuess(s0, 0), -2, null).actual).toBe(0);
  });

  it('does not repeat dilemmas before exhaustion', () => {
    let s = ecartNew(mk(8), 2, seeded(2));
    const ids: string[] = [];
    for (let i = 0; i < 16; i++) {
      s = ecartRound(s, pool.slice(0, 16), seeded(i));
      ids.push(s.dilemma!.id);
      s = ecartResolve(ecartGuess(s, 0), 0, null);
    }
    expect(new Set(ids).size).toBe(16);
  });

  it('prefers dilemmas not seen in other games', () => {
    const seen = pool.slice(1).map((d) => d.id);
    for (let i = 0; i < 10; i++) expect(ecartRound(ecartNew(mk(4), 2, seeded(i)), pool, seeded(i), seen).dilemma!.id).toBe('d0');
    expect(ecartRound(ecartNew(mk(4), 2, seeded(1)), pool, seeded(1), pool.map((d) => d.id)).dilemma).not.toBeNull();
  });

  it('asks « seul contre tous » only when one voter is alone on a side', () => {
    expect(aloneEligible(1, 4)).toBe(true);
    expect(aloneEligible(3, 4)).toBe(true);
    expect(aloneEligible(2, 4)).toBe(false);
    expect(aloneEligible(0, 4)).toBe(false);
    expect(aloneEligible(1, 2)).toBe(false);
  });

  it('ends after total rounds and caps total at 16', () => {
    let s = ecartNew(mk(3), 2, seeded(1));
    expect(s.total).toBe(6);
    for (let i = 0; i < 6; i++) { expect(s.over).toBe(false); s = play(s, 0, 0, null, i); }
    expect(s.over).toBe(true);
    expect(ranking(s)).toHaveLength(3);
    expect(ecartNew(mk(12), 2, seeded(1)).total).toBe(16);
    expect(ecartNew(mk(12), 1, seeded(1)).total).toBe(12);
  });

  it('content has enough dilemmas within limits', () => {
    const n = (l: string) => DILEMMAS.filter((d) => d.level === l).length;
    expect(n('tranquille')).toBeGreaterThanOrEqual(40);
    expect(n('epice')).toBeGreaterThanOrEqual(20);
    expect(new Set(DILEMMAS.map((d) => d.id)).size).toBe(DILEMMAS.length);
    for (const d of DILEMMAS) {
      expect(d.a.length).toBeLessThanOrEqual(50);
      expect(d.b.length).toBeLessThanOrEqual(50);
    }
  });
});
