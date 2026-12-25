/**
 * Group-session simulations: hundreds of random games per engine (fast-check),
 * checking the rules hold whatever the players do.
 */
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { setContentLang } from '../src/content';
import { LANGS } from '../src/i18n/core';
import { seeded } from '../src/core/util';
import {
  castVote, isLastRound, newGame, nextQuestion, scoreRound, startRound, startVote, submitAnswer, voters, type Player,
} from '../src/core/mytho';
import { QUESTIONS } from '../src/content/mytho';
import { MISSIONS } from '../src/content/others';
import { hunterOf, killerAccuse, killerEliminate, killerFlash, killerNew, type KillerState } from '../src/core/others';
import { alive, mecheExplode, mecheNew, mechePass, mecheRound } from '../src/core/meche';
import { MECHE_PROMPTS } from '../src/content/meche';
import { ecartGuess, ecartNew, ecartResolve, ecartRound, voters as ecartVoters } from '../src/core/ecart';
import { DILEMMAS } from '../src/content/ecart';

const group = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'J' + i, color: '#000' }));
const RUNS = { numRuns: 150 };

/** Alive players must form one single cycle of targets. */
function singleCycle(k: KillerState): boolean {
  const live = k.players.filter((p) => p.alive);
  if (live.length <= 1) return true;
  const seen = new Set<string>();
  let cur = live[0];
  for (let i = 0; i < live.length; i++) {
    if (seen.has(cur.id) || !cur.alive) return false;
    seen.add(cur.id);
    const next = k.players.find((p) => p.id === cur.target);
    if (!next) return false;
    cur = next;
  }
  return cur.id === live[0].id && seen.size === live.length;
}

describe.each(LANGS)('contenu %s', (lang) => {
  beforeAll(() => setContentLang(lang));

  describe('Mytho : parties complètes aléatoires', () => {
    it('se termine après le nombre de manches prévu, sans score négatif ni vote interdit', () => {
      fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.integer({ min: 1, max: 8 }), fc.integer(), (n, total, seed) => {
        const rnd = seeded(seed);
        let g = newGame(group(n), total);
        while (!isLastRound(g)) {
          g = startRound(g, nextQuestion(QUESTIONS.filter((q) => q.pack === 'free'), g, 'melange', rnd), rnd);
          const r = g.round!;
          for (const p of g.players) {
            // Some players type the truth by chance, others repeat someone else's lie.
            const pick = rnd();
            const text = p.id === r.targetId ? 'vraie réponse ' + seed : pick < 0.15 && r.truth ? r.truth : pick < 0.3 ? 'même mensonge' : 'mensonge ' + p.id;
            let res = submitAnswer(g, p.id, text);
            if (res.result !== 'ok') res = submitAnswer(res.state, p.id, 'autre ' + p.id);
            g = res.state;
          }
          g = startVote(g, rnd);
          const opts = g.round!.options;
          expect(opts.filter((o) => o.truth)).toHaveLength(1);
          for (const v of voters(g)) {
            const own = opts.find((o) => !o.truth && o.authors.includes(v));
            if (own) expect(castVote(g, v, own.id)).toBe(g);
            const allowed = opts.filter((o) => o.truth || !o.authors.includes(v));
            g = castVote(g, v, allowed[Math.floor(rnd() * allowed.length)].id);
          }
          if (r.targetId) expect(g.round!.votes[r.targetId]).toBeUndefined();
          g = scoreRound(g);
        }
        expect(g.history).toHaveLength(total);
        for (const p of g.players) expect(g.scores[p.id]).toBeGreaterThanOrEqual(0);
      }), RUNS);
    });
  });

  describe('Coup Monté : soirées aléatoires', () => {
    it('garde une chaîne unique, des boucliers valides et une fin cohérente', () => {
      const action = fc.record({ kind: fc.constantFrom('kill', 'accuse-right', 'accuse-wrong', 'flash'), who: fc.nat(), flash: fc.constantFrom('double', 'missions', 'swap') });
      fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.array(action, { maxLength: 30 }), fc.integer(), (n, actions, seed) => {
        const rnd = seeded(seed);
        let k = killerNew(group(n), MISSIONS, 3, 0, rnd);
        let t = 1;
        for (const a of actions) {
          if (k.over) break;
          const live = k.players.filter((p) => p.alive);
          const me = live[a.who % live.length];
          if (a.kind === 'kill') k = killerEliminate(k, me.id, MISSIONS, t, rnd);
          else if (a.kind === 'flash') k = killerFlash(k, a.flash as 'double' | 'missions' | 'swap', MISSIONS, t, rnd);
          else {
            const hunter = hunterOf(k, me.id);
            const other = live.find((p) => p.id !== me.id && p.id !== hunter?.id);
            if (a.kind === 'accuse-right' && hunter) k = killerAccuse(k, me.id, hunter.id, hunter.mission!, MISSIONS, t, rnd).state;
            if (a.kind === 'accuse-wrong' && other) k = killerAccuse(k, me.id, other.id, 'aucune', MISSIONS, t, rnd).state;
          }
          t += 1000;
          expect(singleCycle(k)).toBe(true);
          for (const p of k.players) {
            expect(p.shields).toBeGreaterThanOrEqual(0);
            expect(p.shields).toBeLessThanOrEqual(2);
            expect(p.points).toBeGreaterThanOrEqual(0);
            if (p.alive && !k.over) expect(MISSIONS.some((m) => m.id === p.mission)).toBe(true);
          }
        }
        if (k.players.filter((p) => p.alive).length <= 1) expect(k.over).toBe(true);
      }), RUNS);
    });
  });

  describe('La Mèche : manches aléatoires', () => {
    it('le porteur est toujours en vie et la partie finit avec un gagnant', () => {
      fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.constantFrom('solo', 'equipes'), fc.array(fc.nat(6), { minLength: 1, maxLength: 60 }), fc.integer(), (n, mode, passes, seed) => {
        const rnd = seeded(seed);
        let s = mecheNew(group(n), mode as 'solo' | 'equipes', rnd);
        for (const k of passes) {
          if (s.over) break;
          s = mecheRound(s, MECHE_PROMPTS, rnd);
          expect(s.fuseMs).toBeGreaterThanOrEqual(15000);
          expect(s.fuseMs).toBeLessThanOrEqual(45000);
          for (let i = 0; i < k; i++) {
            s = mechePass(s);
            expect(alive(s)).toContain(s.holder);
          }
          s = mecheExplode(s);
          for (const p of s.players) expect(s.lives[p.id]).toBeGreaterThanOrEqual(0);
        }
        if (s.over) expect(s.winner).not.toBeNull();
        if (mode === 'solo' && s.over) expect(alive(s)).toHaveLength(1);
      }), RUNS);
    });
  });

  describe('Le Grand Écart : parties aléatoires', () => {
    it('respecte le nombre de manches, la rotation et des scores positifs', () => {
      fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.constantFrom(1, 2), fc.array(fc.tuple(fc.integer({ min: -3, max: 15 }), fc.integer({ min: -3, max: 15 }), fc.nat()), { maxLength: 40 }), fc.integer(), (n, rpp, plays, seed) => {
        const rnd = seeded(seed);
        let s = ecartNew(group(n), rpp as 1 | 2, rnd);
        const pool = DILEMMAS.filter((d) => d.level === 'tranquille');
        let rounds = 0;
        for (const [guess, actual, alone] of plays) {
          if (s.over) break;
          s = ecartRound(s, pool, rnd);
          expect(s.devin).toBe(s.order[s.index % n]);
          s = ecartGuess(s, guess);
          expect(s.guess).toBeGreaterThanOrEqual(0);
          expect(s.guess).toBeLessThanOrEqual(ecartVoters(s));
          s = ecartResolve(s, actual, alone % 3 === 0 ? null : s.players[alone % n].id);
          rounds++;
        }
        expect(s.history.length).toBe(rounds);
        expect(rounds).toBeLessThanOrEqual(Math.min(16, n * rpp));
        for (const p of s.players) expect(s.scores[p.id]).toBeGreaterThanOrEqual(0);
      }), RUNS);
    });
  });
});
