import { shuffle, type Rnd } from './util';
import type { Player } from './mytho';

export type MecheMode = 'solo' | 'equipes';
export type MecheLevel = 'facile' | 'corse' | 'epice' | 'perso';
export interface MechePrompt { id: string; text: string; level: MecheLevel; theme?: string }

export interface MecheState {
  players: Player[];
  mode: MecheMode;
  order: string[];
  teams: Record<string, 0 | 1>;
  lives: Record<string, number>;
  teamScores: [number, number];
  target: number;
  round: number;
  prompt: MechePrompt | null;
  holder: string;
  fuseMs: number;
  passes: number;
  used: string[];
  lastLoser: string | null;
  history: { prompt: string; loser: string; passes: number }[];
  over: boolean;
  winner: { kind: 'player'; id: string } | { kind: 'team'; team: 0 | 1 } | null;
}

export const MECHE_LIVES = 3;
/** Shorter games for big groups: 2 lives above 8 players. */
export const mecheLives = (n: number): number => (n > 8 ? 2 : MECHE_LIVES);
export const MECHE_TARGET = 5;
export const FUSE_MIN = 15000;
export const FUSE_MAX = 45000;

export function mecheNew(players: Player[], mode: MecheMode, rnd: Rnd = Math.random): MecheState {
  const order = shuffle(players.map((p) => p.id), rnd);
  const teams: Record<string, 0 | 1> = {};
  const lives: Record<string, number> = {};
  order.forEach((id, i) => { teams[id] = (i % 2) as 0 | 1; lives[id] = mecheLives(players.length); });
  return {
    players, mode, order, teams, lives, teamScores: [0, 0], target: MECHE_TARGET, round: 0,
    prompt: null, holder: order[0] ?? '', fuseMs: FUSE_MIN, passes: 0, used: [], lastLoser: null,
    history: [], over: false, winner: null,
  };
}

/** Players still in the game, in seat order (everyone in team mode). */
export function alive(s: MecheState): string[] {
  return s.mode === 'solo' ? s.order.filter((id) => (s.lives[id] ?? 0) > 0) : s.order.slice();
}

/** Picks a prompt unused in this game and not in `seen` (other games) when possible, then falls back. */
export function mecheRound(s: MecheState, pool: MechePrompt[], rnd: Rnd = Math.random, seen: readonly string[] = []): MecheState {
  let free = pool.filter((p) => !s.used.includes(p.id));
  let used = s.used;
  if (!free.length) { free = pool; used = []; }
  const fresh = free.filter((p) => !seen.includes(p.id));
  if (fresh.length) free = fresh;
  const prompt = free.length ? free[Math.floor(rnd() * free.length)] : null;
  const fuseMs = FUSE_MIN + Math.floor(rnd() * (FUSE_MAX - FUSE_MIN + 1));
  const al = alive(s);
  const holder = s.lastLoser && al.includes(s.lastLoser) ? s.lastLoser : al[0] ?? s.holder;
  return { ...s, round: s.round + 1, prompt, fuseMs, holder, passes: 0, used: prompt ? [...used, prompt.id] : used };
}

export function mechePass(s: MecheState): MecheState {
  const al = alive(s);
  if (!al.length) return s;
  const n = s.order.length;
  let i = s.order.indexOf(s.holder);
  for (let k = 0; k < n; k++) {
    i = (i + 1) % n;
    if (al.includes(s.order[i])) return { ...s, holder: s.order[i], passes: s.passes + 1 };
  }
  return s;
}

export function mecheExplode(s: MecheState): MecheState {
  const loser = s.holder;
  const history = [...s.history, { prompt: s.prompt?.text ?? '', loser, passes: s.passes }];
  const base = { ...s, history, lastLoser: loser };
  if (s.mode === 'solo') {
    const lives = { ...s.lives, [loser]: Math.max(0, (s.lives[loser] ?? 0) - 1) };
    const next = { ...base, lives };
    const al = alive(next);
    return al.length <= 1 ? { ...next, over: true, winner: al.length ? { kind: 'player', id: al[0] } : null } : next;
  }
  const other = (1 - (s.teams[loser] ?? 0)) as 0 | 1;
  const teamScores: [number, number] = [s.teamScores[0], s.teamScores[1]];
  teamScores[other] += 1;
  const next = { ...base, teamScores };
  return teamScores[other] >= s.target ? { ...next, over: true, winner: { kind: 'team', team: other } } : next;
}
