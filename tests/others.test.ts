import { describe, expect, it } from 'vitest';
import { seeded } from '../src/core/util';
import type { Player } from '../src/core/mytho';
import {
  synchroNew, synchroNextPair, synchroStart, synchroRound, compatibility, SYNCHRO_MAX,
  traitNew, traitCurrent, traitAddStroke, traitAccuse, traitResolve,
  buildShow, type InviteAnswer,
  killerNew, killerEliminate, killerAccuse, hunterOf, killerFlash, accuseChoices, type Mission,
} from '../src/core/others';

const P: Player[] = ['Ana', 'Ben', 'Cléo', 'Dan', 'Eva'].map((n, i) => ({ id: 'p' + i, name: n, color: '#000' }));

describe('synchro', () => {
  it('ends on a match and builds a compatibility list', () => {
    let s = synchroNew(P.slice(0, 3));
    s = synchroStart(s, synchroNextPair(s, seeded(1)));
    s = synchroRound(s, false, 'chat', 'mer');
    s = synchroRound(s, false, '', '');
    s = synchroRound(s, false, 'Plage', 'plage');
    expect(s.current!.success).toBe(true);
    expect(s.duels).toHaveLength(1);
    const c = compatibility(s);
    expect(c[0].score).toBe(75);
  });
  it('gives up after the max number of rounds', () => {
    let s = synchroStart(synchroNew(P.slice(0, 2)), ['p0', 'p1']);
    for (let i = 0; i < SYNCHRO_MAX; i++) s = synchroRound(s, false);
    expect(s.current!.success).toBe(false);
    expect(compatibility(s)[0].score).toBe(0);
  });
  it('picks a fresh pair next', () => {
    let s = synchroStart(synchroNew(P.slice(0, 3)), ['p0', 'p1']);
    s = synchroRound(s, true);
    const [a, b] = synchroNextPair(s, seeded(2));
    expect([a, b].sort().join()).not.toBe('p0,p1');
  });
});

describe('trait pour trait', () => {
  it('runs two laps, the faker never draws first, scoring both ways', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s0 = traitNew(P.slice(0, 4), { word: 'Girafe', category: 'Animal' }, {}, seeded(seed));
      expect(s0.order[0]).not.toBe(s0.fakerId);
    }
    let s = traitNew(P.slice(0, 4), { word: 'Girafe', category: 'Animal' }, {}, seeded(5));
    for (let i = 0; i < 8; i++) {
      const by = traitCurrent(s)!;
      s = traitAddStroke(s, { by, color: '#000', pts: [[0, 0, 0], [1, 1, 10]] });
    }
    expect(traitCurrent(s)).toBeNull();
    const caught = traitResolve(traitAccuse(s, s.fakerId), false);
    expect(caught.scores[caught.fakerId]).toBe(0);
    expect(Object.values(caught.scores).filter((v) => v === 1)).toHaveLength(3);
    const escaped = traitResolve(traitAccuse(s, s.order.find((id) => id !== s.fakerId)!), false);
    expect(escaped.scores[escaped.fakerId]).toBe(2);
  });
  it('ignores a stroke from the wrong player', () => {
    const s = traitNew(P.slice(0, 3), { word: 'x', category: 'y' }, {}, seeded(1));
    const wrong = s.order[1];
    expect(traitAddStroke(s, { by: wrong, color: '#000', pts: [[0, 0, 0], [1, 1, 1]] })).toBe(s);
  });
});

describe('spécial invités', () => {
  it('features every player and builds duels on shared questions', () => {
    const answers: InviteAnswer[] = [];
    for (const p of P) for (const q of ['q1', 'q2', 'q' + p.id]) answers.push({ playerId: p.id, questionId: q, question: q, text: p.name + q });
    const show = buildShow(answers, seeded(4));
    const featured = new Set(show.flatMap((i) => (i.kind === 'qui' ? [i.answer.playerId] : [i.left.playerId, i.right.playerId])));
    expect(featured.size).toBe(P.length);
    expect(show.filter((i) => i.kind === 'duel')).toHaveLength(2);
    for (const i of show) if (i.kind === 'duel') expect(i.left.playerId).not.toBe(i.right.playerId);
  });
});

describe('coup monté', () => {
  const pool: Mission[] = Array.from({ length: 20 }, (_, i) => ({ id: 'm' + i, text: 'mission ' + i, level: ((i % 3) + 1) as 1 | 2 | 3 }));
  it('builds a single cycle with distinct missions', () => {
    const s = killerNew(P, pool, 3, 0, seeded(1));
    const seen = new Set<string>();
    let cur = s.players[0];
    for (let i = 0; i < P.length; i++) { seen.add(cur.id); cur = s.players.find((p) => p.id === cur.target)!; }
    expect(seen.size).toBe(P.length);
    expect(new Set(s.players.map((p) => p.mission)).size).toBe(P.length);
  });
  it('hunter inherits target and mission on elimination', () => {
    let s = killerNew(P, pool, 3, 0, seeded(2));
    const victim = s.players[0];
    const hunter = hunterOf(s, victim.id)!;
    s = killerEliminate(s, victim.id, pool, 1000, seeded(3));
    const h = s.players.find((p) => p.id === hunter.id)!;
    expect(h.target).toBe(victim.target);
    expect(h.mission).toBe(victim.mission);
    expect(h.points).toBe(2);
    expect(s.players.find((p) => p.id === victim.id)!.alive).toBe(false);
  });
  it('double points during flash', () => {
    let s = killerNew(P, pool, 3, 0, seeded(2));
    s = killerFlash(s, 'double', pool, 0);
    const victim = s.players[1];
    const hunter = hunterOf(s, victim.id)!;
    s = killerEliminate(s, victim.id, pool, 1000);
    expect(s.players.find((p) => p.id === hunter.id)!.points).toBe(4);
  });
  it('accusation: success eliminates the hunter, failure costs shields then life', () => {
    let s = killerNew(P, pool, 3, 0, seeded(4));
    const me = s.players[0];
    const hunter = hunterOf(s, me.id)!;
    const choices = accuseChoices(s, hunter.id, pool, seeded(1));
    expect(choices.some((m) => m.id === hunter.mission)).toBe(true);
    const ok = killerAccuse(s, me.id, hunter.id, hunter.mission!, pool, 10, seeded(5));
    expect(ok.success).toBe(true);
    const ns = ok.state;
    expect(ns.players.find((p) => p.id === hunter.id)!.alive).toBe(false);
    expect(ns.players.find((p) => p.id === me.id)!.points).toBe(3);
    // The hunter's hunter now targets me.
    expect(hunterOf(ns, me.id)).toBeDefined();

    const wrong = s.players.find((p) => p.id !== hunter.id && p.id !== me.id)!;
    let t = s;
    for (let i = 0; i < 2; i++) t = killerAccuse(t, me.id, wrong.id, 'm0', pool, 10).state;
    expect(t.players.find((p) => p.id === me.id)!.shields).toBe(0);
    t = killerAccuse(t, me.id, wrong.id, 'm0', pool, 10).state;
    expect(t.players.find((p) => p.id === me.id)!.alive).toBe(false);
  });
  it('ends when one survivor remains', () => {
    let s = killerNew(P.slice(0, 3), pool, 1, 0, seeded(6));
    s = killerEliminate(s, s.players[0].id, pool, 1);
    const next = s.players.find((p) => p.alive)!;
    s = killerEliminate(s, next.id, pool, 2);
    expect(s.over).toBe(true);
  });
});

describe('coup monté flash swap', () => {
  it('keeps a single cycle over survivors', () => {
    const pool: Mission[] = Array.from({ length: 12 }, (_, i) => ({ id: 'm' + i, text: 'm', level: 1 }));
    let s = killerNew(P, pool, 1, 0, seeded(9));
    s = killerEliminate(s, s.players[2].id, pool, 1);
    s = killerFlash(s, 'swap', pool, 2, seeded(3));
    const alive = s.players.filter((p) => p.alive);
    const seen = new Set<string>();
    let cur = alive[0];
    for (let i = 0; i < alive.length; i++) { seen.add(cur.id); cur = s.players.find((p) => p.id === cur.target)!; }
    expect(seen.size).toBe(alive.length);
    expect(cur.id).toBe(alive[0].id);
  });
});

describe('coup monté log', () => {
  it('stores keys and arguments, not text', () => {
    const pool: Mission[] = Array.from({ length: 6 }, (_, i) => ({ id: 'm' + i, text: 'm', level: 1 }));
    const s = killerEliminate(killerNew(P.slice(0, 3), pool, 1, 0, seeded(1)), 'p0', pool, 1, seeded(2));
    expect(s.log.map((l) => l.k)).toEqual(['start', 'trapped']);
    expect(s.log[0]).toEqual({ at: 0, k: 'start', a: [3] });
  });
});
