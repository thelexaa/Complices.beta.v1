import { shuffle, type Rnd } from './util';
import type { Player } from './mytho';

export type EcartLevel = 'tranquille' | 'epice' | 'perso';
export interface Dilemma { id: string; a: string; b: string; level: EcartLevel; setup?: string; theme?: string }

export interface EcartHistory { dilemma: Dilemma; devin: string; guess: number; actual: number; gain: number; alone: string | null; aloneGain: number }

export interface EcartState {
  players: Player[];
  order: string[];
  total: number;
  index: number;
  dilemma: Dilemma | null;
  devin: string;
  guess: number | null;
  actual: number | null;
  alone: string | null;
  scores: Record<string, number>;
  used: string[];
  history: EcartHistory[];
  over: boolean;
}

export const ECART_MAX_ROUNDS = 16;

export function ecartNew(players: Player[], roundsPerPlayer: 1 | 2, rnd: Rnd = Math.random): EcartState {
  const scores: Record<string, number> = {};
  for (const p of players) scores[p.id] = 0;
  return {
    players,
    order: shuffle(players.map((p) => p.id), rnd).slice(),
    total: Math.min(ECART_MAX_ROUNDS, players.length * roundsPerPlayer),
    index: 0,
    dilemma: null,
    devin: '',
    guess: null,
    actual: null,
    alone: null,
    scores,
    used: [],
    history: [],
    over: false,
  };
}

/** Starts the next round: picks an unused dilemma (recycles once the pool is exhausted). */
export function ecartRound(s: EcartState, pool: Dilemma[], rnd: Rnd = Math.random, seen: readonly string[] = []): EcartState {
  if (s.over || !pool.length) return s;
  let fresh = pool.filter((d) => !s.used.includes(d.id));
  let used = s.used;
  if (!fresh.length) {
    const ids = new Set(pool.map((d) => d.id));
    used = used.filter((id) => !ids.has(id));
    fresh = pool;
  }
  const unseen = fresh.filter((x) => !seen.includes(x.id));
  const d = shuffle(unseen.length ? unseen : fresh, rnd)[0];
  return { ...s, dilemma: d, used: [...used, d.id], devin: s.order[s.index % s.order.length], guess: null, actual: null, alone: null };
}

/** « Seul contre tous » only makes sense when exactly one voter is alone on a side. */
export const aloneEligible = (actual: number, nVoters: number): boolean => nVoters >= 3 && (actual === 1 || actual === nVoters - 1);

export const voters = (s: EcartState): number => Math.max(0, s.players.length - 1);

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(Number.isFinite(n) ? n : 0)));

export function ecartGuess(s: EcartState, n: number): EcartState {
  return { ...s, guess: clamp(n, voters(s)) };
}

export function ecartResolve(s: EcartState, actual: number, aloneId: string | null): EcartState {
  if (s.over || !s.dilemma || s.guess === null) return s;
  const real = clamp(actual, voters(s));
  const alone = aloneId && aloneId !== s.devin && s.players.some((p) => p.id === aloneId) ? aloneId : null;
  const mult = s.index === s.total - 1 ? 2 : 1;
  const diff = Math.abs(s.guess - real);
  const gain = (diff === 0 ? 3 : diff === 1 ? 1 : 0) * mult;
  const aloneGain = alone ? 2 * mult : 0;
  const scores = { ...s.scores, [s.devin]: (s.scores[s.devin] ?? 0) + gain };
  if (alone) scores[alone] = (scores[alone] ?? 0) + aloneGain;
  const index = s.index + 1;
  return {
    ...s,
    actual: real,
    alone,
    scores,
    index,
    over: index >= s.total,
    history: [...s.history, { dilemma: s.dilemma, devin: s.devin, guess: s.guess, actual: real, gain, alone, aloneGain }],
  };
}

export function ranking(s: EcartState): { player: Player; score: number }[] {
  return s.players.map((player) => ({ player, score: s.scores[player.id] ?? 0 })).sort((a, b) => b.score - a.score);
}
