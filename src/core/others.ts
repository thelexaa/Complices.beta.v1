import { shuffle, similar, type Rnd } from './util';
import type { Player } from './mytho';
import type { Lang } from '../i18n/core';

/* ------------------------------------------------------------------ */
/* SYNCHRO : two players say a word at the same time until they match. */
/* ------------------------------------------------------------------ */

export const SYNCHRO_MAX = 8;

export interface SynchroDuel { a: string; b: string; words: [string, string][]; rounds: number; success: boolean | null }

export interface SynchroState { players: Player[]; duels: SynchroDuel[]; current: SynchroDuel | null }

export function synchroNew(players: Player[]): SynchroState {
  return { players, duels: [], current: null };
}

/** Next pair: the pair that played the least, players who played the least first. */
export function synchroNextPair(s: SynchroState, rnd: Rnd = Math.random): [string, string] {
  const ids = s.players.map((p) => p.id);
  const pairs: [string, string][] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
  const played = (a: string, b: string) => s.duels.filter((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a)).length;
  const load = (id: string) => s.duels.filter((d) => d.a === id || d.b === id).length;
  const sorted = shuffle(pairs, rnd).sort((x, y) => played(...x) - played(...y) || load(x[0]) + load(x[1]) - (load(y[0]) + load(y[1])));
  return sorted[0];
}

export function synchroStart(s: SynchroState, pair: [string, string]): SynchroState {
  return { ...s, current: { a: pair[0], b: pair[1], words: [], rounds: 0, success: null } };
}

/** Records one round. Words are optional (the game is played out loud). */
export function synchroRound(s: SynchroState, matched: boolean, wa = '', wb = '', contentLang: Lang = 'fr'): SynchroState {
  const c = s.current;
  if (!c) return s;
  const same = matched || (wa !== '' && wb !== '' && similar(wa, wb, contentLang));
  const next: SynchroDuel = { ...c, rounds: c.rounds + 1, words: [...c.words, [wa, wb]] };
  if (same) next.success = true;
  else if (next.rounds >= SYNCHRO_MAX) next.success = false;
  if (next.success === null) return { ...s, current: next };
  return { ...s, current: next, duels: [...s.duels, next] };
}

/** 0..100 : 100 = matched at the first round, 0 = never. */
export function duelScore(d: SynchroDuel): number {
  if (!d.success) return 0;
  return Math.round(100 - ((d.rounds - 1) / SYNCHRO_MAX) * 100);
}

export function compatibility(s: SynchroState): { a: string; b: string; score: number; games: number }[] {
  const map = new Map<string, { a: string; b: string; total: number; games: number }>();
  for (const d of s.duels) {
    const [a, b] = [d.a, d.b].sort();
    const k = a + '|' + b;
    const e = map.get(k) ?? { a, b, total: 0, games: 0 };
    e.total += duelScore(d);
    e.games += 1;
    map.set(k, e);
  }
  return [...map.values()].map((e) => ({ a: e.a, b: e.b, score: Math.round(e.total / e.games), games: e.games })).sort((x, y) => y.score - x.score);
}

/** Key of the verdict in the synchro texts. */
export function compatKey(score: number): 'brain' | 'telepaths' | 'planet' | 'static' | 'apart' {
  if (score >= 85) return 'brain';
  if (score >= 60) return 'telepaths';
  if (score >= 35) return 'planet';
  if (score > 0) return 'static';
  return 'apart';
}

/* ------------------------------------------------------------------ */
/* TRAIT POUR TRAIT : one stroke each, one faker who doesn't know the word. */
/* ------------------------------------------------------------------ */

export interface Stroke { by: string; color: string; pts: [number, number, number][] }

export interface TraitState {
  players: Player[];
  word: string;
  category: string;
  fakerId: string;
  order: string[];
  laps: number;
  turn: number;
  strokes: Stroke[];
  accused: string | null;
  fakerGuessOk: boolean | null;
  scores: Record<string, number>;
  done: boolean;
}

export function traitNew(players: Player[], word: { word: string; category: string }, scores: Record<string, number>, rnd: Rnd = Math.random): TraitState {
  const faker = shuffle(players, rnd)[0];
  let order = shuffle(players.map((p) => p.id), rnd);
  // The faker never draws first.
  if (order[0] === faker.id && order.length > 1) order = [...order.slice(1), order[0]];
  return {
    players,
    word: word.word,
    category: word.category,
    fakerId: faker.id,
    order,
    laps: 2,
    turn: 0,
    strokes: [],
    accused: null,
    fakerGuessOk: null,
    scores: { ...Object.fromEntries(players.map((p) => [p.id, 0])), ...scores },
    done: false,
  };
}

export function traitCurrent(s: TraitState): string | null {
  if (s.turn >= s.order.length * s.laps) return null;
  return s.order[s.turn % s.order.length];
}

export function traitAddStroke(s: TraitState, stroke: Stroke): TraitState {
  if (traitCurrent(s) !== stroke.by || stroke.pts.length < 2) return s;
  return { ...s, strokes: [...s.strokes, stroke], turn: s.turn + 1 };
}

export function traitAccuse(s: TraitState, accusedId: string): TraitState {
  return { ...s, accused: accusedId };
}

/** Faker caught and guesses wrong: everyone else +1. Faker escapes or guesses the word: faker +2. */
export function traitResolve(s: TraitState, fakerGuessedWord: boolean): TraitState {
  const scores = { ...s.scores };
  const caught = s.accused === s.fakerId;
  if (caught && !fakerGuessedWord) {
    for (const p of s.players) if (p.id !== s.fakerId) scores[p.id] += 1;
  } else {
    // In big groups the faker is caught more often: reward a success accordingly.
    scores[s.fakerId] += s.players.length >= 7 ? 3 : 2;
  }
  return { ...s, scores, fakerGuessOk: caught ? fakerGuessedWord : null, done: true };
}

/* ------------------------------------------------------------------ */
/* SPÉCIAL INVITÉS : questions about the guests, answered by the guests. */
/* ------------------------------------------------------------------ */

export interface InviteAnswer { playerId: string; questionId: string; question: string; text: string }

export type ShowItem =
  | { kind: 'qui'; answer: InviteAnswer }
  | { kind: 'duel'; question: string; left: InviteAnswer; right: InviteAnswer };

/** Builds the show so that every guest is featured, with a duel when two guests answered the same question. */
export function buildShow(answers: InviteAnswer[], rnd: Rnd = Math.random): ShowItem[] {
  const items: ShowItem[] = [];
  const used = new Set<InviteAnswer>();
  const byQ = new Map<string, InviteAnswer[]>();
  for (const a of answers) byQ.set(a.questionId, [...(byQ.get(a.questionId) ?? []), a]);
  const duels: ShowItem[] = [];
  for (const list of byQ.values()) {
    const two = shuffle(list, rnd).filter((a, i, arr) => arr.findIndex((b) => b.playerId === a.playerId) === i);
    if (two.length >= 2 && duels.length < 2) {
      duels.push({ kind: 'duel', question: two[0].question, left: two[0], right: two[1] });
      used.add(two[0]);
      used.add(two[1]);
    }
  }
  const rest = shuffle(answers.filter((a) => !used.has(a)), rnd);
  // One answer per player first, then the others.
  const firstPass: InviteAnswer[] = [];
  const seen = new Set<string>();
  for (const a of rest) if (!seen.has(a.playerId)) { seen.add(a.playerId); firstPass.push(a); }
  const second = rest.filter((a) => !firstPass.includes(a)).slice(0, 4);
  for (const a of [...firstPass, ...second]) items.push({ kind: 'qui', answer: a });
  // Put a duel in the middle and one at the end.
  if (duels[0]) items.splice(Math.ceil(items.length / 2), 0, duels[0]);
  if (duels[1]) items.push(duels[1]);
  return items;
}

/* ------------------------------------------------------------------ */
/* COUP MONTÉ : the Killer game.                                       */
/* ------------------------------------------------------------------ */

export interface Mission { id: string; text: string; level: 1 | 2 | 3; rule?: string; kind?: string }

export interface KillerPlayer { id: string; name: string; color: string; target: string | null; mission: string | null; alive: boolean; shields: number; points: number }

export type LogKey = 'start' | 'trapped' | 'counter' | 'wrong' | 'wrongOut' | 'double' | 'missions' | 'swap' | 'survivor' | 'over' | 'ended';
/**
 * Stored as key and arguments, written out at display in the current language. `text`: saves made before that.
 * `feat`: a mission or unmasking worth replaying on the end screen.
 */
export interface KillerLog { at: number; k?: LogKey; a?: (string | number)[]; text?: string; feat?: boolean }

export interface KillerState {
  players: KillerPlayer[];
  level: 1 | 2 | 3;
  startedAt: number;
  doubleUntil: number;
  usedMissions: string[];
  log: KillerLog[];
  over: boolean;
}

function freshMission(s: KillerState, pool: Mission[], rnd: Rnd, exclude: string[] = []): string {
  const ok = pool.filter((m) => m.level <= s.level && !s.usedMissions.includes(m.id) && !exclude.includes(m.id));
  const list = ok.length ? ok : pool.filter((m) => m.level <= s.level && !exclude.includes(m.id));
  return shuffle(list, rnd)[0].id;
}

export function killerNew(players: Player[], pool: Mission[], level: 1 | 2 | 3, now: number, rnd: Rnd = Math.random): KillerState {
  const order = shuffle(players, rnd);
  const s: KillerState = { players: [], level, startedAt: now, doubleUntil: 0, usedMissions: [], log: [], over: false };
  s.players = order.map((p, i) => ({ id: p.id, name: p.name, color: p.color, target: order[(i + 1) % order.length].id, mission: null, alive: true, shields: 2, points: 0 }));
  for (const p of s.players) {
    p.mission = freshMission(s, pool, rnd);
    s.usedMissions.push(p.mission);
  }
  s.log.push({ at: now, k: 'start', a: [players.length] });
  return s;
}

export function hunterOf(s: KillerState, id: string): KillerPlayer | undefined {
  return s.players.find((p) => p.alive && p.target === id);
}

const nameOf = (s: KillerState, id: string) => s.players.find((p) => p.id === id)?.name ?? '?';

function removeFromChain(s: KillerState, victimId: string, pool: Mission[], rnd: Rnd, newMission: boolean): KillerState {
  const players = s.players.map((p) => ({ ...p }));
  const victim = players.find((p) => p.id === victimId)!;
  const hunter = players.find((p) => p.alive && p.target === victimId);
  victim.alive = false;
  const next = { ...s, players, usedMissions: s.usedMissions.slice() };
  if (hunter) {
    hunter.target = victim.target === hunter.id ? null : victim.target;
    if (newMission) {
      hunter.mission = freshMission(next, pool, rnd, [victim.mission ?? '']);
      next.usedMissions.push(hunter.mission);
    } else {
      hunter.mission = victim.mission;
    }
  }
  victim.target = null;
  if (players.filter((p) => p.alive).length <= 1) next.over = true;
  return next;
}

/** The victim confirms: their hunter scores and inherits target and mission. */
export function killerEliminate(s: KillerState, victimId: string, pool: Mission[], now: number, rnd: Rnd = Math.random): KillerState {
  const hunter = hunterOf(s, victimId);
  if (!hunter) return s;
  const pts = now < s.doubleUntil ? 4 : 2;
  let next = removeFromChain(s, victimId, pool, rnd, false);
  next.players = next.players.map((p) => (p.id === hunter.id ? { ...p, points: p.points + pts } : p));
  next.log = [...s.log, { at: now, k: 'trapped', a: [hunter.name, nameOf(s, victimId), pts], feat: true }];
  next = finishIfOver(next, now);
  return next;
}

/** Counter-attack: name your hunter and their mission. Wrong guess costs a shield, then your life. */
export function killerAccuse(s: KillerState, accuserId: string, accusedId: string, missionId: string, pool: Mission[], now: number, rnd: Rnd = Math.random): { state: KillerState; success: boolean } {
  const hunter = hunterOf(s, accuserId);
  const accuser = s.players.find((p) => p.id === accuserId)!;
  if (hunter && hunter.id === accusedId && hunter.mission === missionId) {
    let next = removeFromChain(s, accusedId, pool, rnd, true);
    next.players = next.players.map((p) => (p.id === accuserId ? { ...p, points: p.points + 3 } : p));
    next.log = [...s.log, { at: now, k: 'counter', a: [accuser.name, nameOf(s, accusedId)], feat: true }];
    return { state: finishIfOver(next, now), success: true };
  }
  if (accuser.shields > 0) {
    const next = { ...s, players: s.players.map((p) => (p.id === accuserId ? { ...p, shields: p.shields - 1 } : p)) };
    next.log = [...s.log, { at: now, k: 'wrong', a: [accuser.name] }];
    return { state: next, success: false };
  }
  let next = removeFromChain(s, accuserId, pool, rnd, false);
  next.log = [...s.log, { at: now, k: 'wrongOut', a: [accuser.name] }];
  return { state: finishIfOver(next, now), success: false };
}

export type FlashEvent = 'double' | 'missions' | 'swap';

export function killerFlash(s: KillerState, kind: FlashEvent, pool: Mission[], now: number, rnd: Rnd = Math.random): KillerState {
  if (kind === 'double') {
    return { ...s, doubleUntil: now + 10 * 60 * 1000, log: [...s.log, { at: now, k: 'double' }] };
  }
  if (kind === 'missions') {
    const next = { ...s, usedMissions: s.usedMissions.slice(), players: s.players.map((p) => ({ ...p })) };
    for (const p of next.players) if (p.alive) { p.mission = freshMission(next, pool, rnd, [p.mission ?? '']); next.usedMissions.push(p.mission); }
    next.log = [...s.log, { at: now, k: 'missions' }];
    return next;
  }
  // swap: a brand-new chain among the survivors. Missions stay, targets change.
  const alive = shuffle(s.players.filter((p) => p.alive), rnd);
  if (alive.length < 3) return killerFlash(s, 'double', pool, now, rnd);
  const next = alive.map((p, i) => [p.id, alive[(i + 1) % alive.length].id] as const);
  const players = s.players.map((p) => {
    const t = next.find(([id]) => id === p.id);
    return t ? { ...p, target: t[1] } : { ...p };
  });
  return { ...s, players, log: [...s.log, { at: now, k: 'swap' }] };
}

function finishIfOver(s: KillerState, now: number): KillerState {
  const alive = s.players.filter((p) => p.alive);
  if (alive.length <= 1) {
    const w = alive[0];
    const players = s.players.map((p) => (w && p.id === w.id ? { ...p, points: p.points + 3 } : p));
    return { ...s, over: true, players, log: [...s.log, { at: now, k: w ? 'survivor' : 'over', a: w ? [w.name] : [], feat: !!w }] };
  }
  return s;
}

export function killerEnd(s: KillerState, now: number): KillerState {
  const players = s.players.map((p) => (p.alive ? { ...p, points: p.points + 1 } : p));
  return { ...s, over: true, players, log: [...s.log, { at: now, k: 'ended' }] };
}

export function accuseChoices(s: KillerState, accusedId: string, pool: Mission[], rnd: Rnd = Math.random): Mission[] {
  const accused = s.players.find((p) => p.id === accusedId);
  const real = pool.find((m) => m.id === accused?.mission);
  const others = shuffle(pool.filter((m) => m.id !== real?.id && m.level <= s.level), rnd).slice(0, 3);
  return shuffle(real ? [real, ...others] : others, rnd);
}
