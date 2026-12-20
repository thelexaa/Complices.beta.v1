import { describe, expect, it } from 'vitest';
import { seeded } from '../src/core/util';
import type { Player } from '../src/core/mytho';
import { alive, mecheExplode, mecheNew, mechePass, mecheRound, type MechePrompt } from '../src/core/meche';
import { MECHE_PROMPTS } from '../src/content/meche';

const P: Player[] = ['Ana', 'Ben', 'Cléo', 'Dan', 'Eva', 'Fab'].map((n, i) => ({ id: 'p' + i, name: n, color: '#000' }));
const POOL = MECHE_PROMPTS.filter((p) => p.level === 'facile');

describe('meche engine', () => {
  it('alternates teams in seat order', () => {
    const s = mecheNew(P, 'equipes', seeded(3));
    s.order.forEach((id, i) => expect(s.teams[id]).toBe(i % 2));
    let t = mecheRound(s, POOL, seeded(1));
    const a = t.teams[t.holder];
    t = mechePass(t);
    expect(t.teams[t.holder]).not.toBe(a);
    expect(t.passes).toBe(1);
  });
  it('skips eliminated players when passing', () => {
    let s = mecheRound(mecheNew(P.slice(0, 4), 'solo', seeded(2)), POOL, seeded(1));
    s = { ...s, lives: { ...s.lives, [s.order[1]]: 0 }, holder: s.order[0] };
    expect(mechePass(s).holder).toBe(s.order[2]);
    expect(alive(s)).toHaveLength(3);
  });
  it('solo explosion removes a life and eliminates at 0', () => {
    let s = mecheRound(mecheNew(P.slice(0, 3), 'solo', seeded(2)), POOL, seeded(1));
    const id = s.holder;
    s = mecheExplode(s);
    expect(s.lives[id]).toBe(2);
    expect(s.history).toHaveLength(1);
    s = mecheRound(s, POOL, seeded(2));
    expect(s.holder).toBe(id);
    s = mecheExplode({ ...s, lives: { ...s.lives, [id]: 1 } });
    expect(s.lives[id]).toBe(0);
    expect(alive(s)).not.toContain(id);
    expect(s.over).toBe(false);
  });
  it('solo ends with the last survivor', () => {
    let s = mecheRound(mecheNew(P.slice(0, 3), 'solo', seeded(2)), POOL, seeded(1));
    const [a, b, c] = s.order;
    s = { ...s, lives: { [a]: 1, [b]: 1, [c]: 0 }, holder: a };
    s = mecheExplode(s);
    expect(s.over).toBe(true);
    expect(s.winner).toEqual({ kind: 'player', id: b });
  });
  it('team mode scores for the other team and wins at 5', () => {
    let s = mecheRound(mecheNew(P, 'equipes', seeded(4)), POOL, seeded(1));
    const loserTeam = s.teams[s.holder];
    const other = 1 - loserTeam;
    for (let i = 0; i < 4; i++) {
      s = mecheExplode(s);
      expect(s.over).toBe(false);
      s = mecheRound(s, POOL, seeded(i));
    }
    expect(s.teamScores[other]).toBe(4);
    expect(s.teamScores[loserTeam]).toBe(0);
    s = mecheExplode(s);
    expect(s.over).toBe(true);
    expect(s.winner).toEqual({ kind: 'team', team: other });
  });
  it('never repeats a prompt before exhaustion, then allows repeats', () => {
    const pool: MechePrompt[] = POOL.slice(0, 5);
    let s = mecheNew(P, 'solo', seeded(5));
    const rnd = seeded(9);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) { s = mecheRound(s, pool, rnd); seen.push(s.prompt!.id); }
    expect(new Set(seen).size).toBe(5);
    s = mecheRound(s, pool, rnd);
    expect(s.prompt).not.toBeNull();
    expect(s.used).toHaveLength(1);
  });
  it('fuse stays within 15 s and 45 s', () => {
    const rnd = seeded(11);
    let s = mecheNew(P, 'solo', rnd);
    for (let i = 0; i < 300; i++) {
      s = mecheRound(s, POOL, rnd);
      expect(s.fuseMs).toBeGreaterThanOrEqual(15000);
      expect(s.fuseMs).toBeLessThanOrEqual(45000);
    }
  });
});

describe('meche content', () => {
  const n = (l: string) => MECHE_PROMPTS.filter((p) => p.level === l).length;
  it('has enough prompts per level', () => {
    expect(n('facile')).toBeGreaterThanOrEqual(30);
    expect(n('corse')).toBeGreaterThanOrEqual(20);
    expect(n('epice')).toBeGreaterThanOrEqual(15);
  });
  it('has short unique prompts', () => {
    expect(new Set(MECHE_PROMPTS.map((p) => p.id)).size).toBe(MECHE_PROMPTS.length);
    expect(new Set(MECHE_PROMPTS.map((p) => p.text)).size).toBe(MECHE_PROMPTS.length);
    for (const p of MECHE_PROMPTS) expect(p.text.length).toBeLessThanOrEqual(60);
  });
});
