import type { Lang } from '../i18n/core';
import { fill, idLang, shuffle, similar, uid, type Rnd } from './util';

export interface Player { id: string; name: string; color: string }

export interface Question {
  id: string;
  kind: 'fait' | 'potin';
  /** "___" marks the blank. Potins use {nom} for the targeted player. */
  text: string;
  /** Facts only: the true answer. */
  truth?: string;
  /** Facts only: other accepted wordings of the truth. */
  truthAlt?: string[];
  /** Ready-made lies for the "Mens pour moi" button. */
  decoys: string[];
  source?: { label: string; url: string };
  pack: string;
  theme?: string;
  difficulty?: number;
  /** Facts only: one-line context shown after the truth. */
  note?: string;
  /** Facts only: caveat appended to the source. */
  caveat?: string;
}

/** `noAnswer`: the target wrote nothing; `text` is empty and the screen says so in its own language. */
export interface Option { id: string; text: string; authors: string[]; truth: boolean; noAnswer?: boolean }

export interface Round {
  index: number;
  question: Question;
  text: string;
  /** Content language at deal time, for custom questions whose id does not tell it. */
  lang?: Lang;
  targetId?: string;
  truth: string;
  answers: Record<string, string>;
  /** Players whose lie turned out to be the truth. */
  found: string[];
  /** Players who already submitted once this round (the found bonus only counts on a first try). */
  attempted?: string[];
  options: Option[];
  votes: Record<string, string>;
  gains: Record<string, number>;
}

export type Phase = 'write' | 'vote' | 'reveal' | 'end';

export interface MythoState {
  players: Player[];
  scores: Record<string, number>;
  total: number;
  phase: Phase;
  round: Round | null;
  usedIds: string[];
  best: { text: string; authors: string[]; fooled: number; question: string } | null;
  history: { question: string; truth: string; targetId?: string }[];
}

export function newGame(players: Player[], total = 8): MythoState {
  return {
    players,
    scores: Object.fromEntries(players.map((p) => [p.id, 0])),
    total,
    phase: 'write',
    round: null,
    usedIds: [],
    best: null,
    history: [],
  };
}

/** Picks the next question: facts and potins alternate in "melange" mode. */
export function nextQuestion(
  pool: Question[],
  state: MythoState,
  mode: 'faits' | 'potins' | 'melange',
  rnd: Rnd = Math.random,
  /** Questions seen in earlier games: avoided while fresh ones remain. */
  seen: readonly string[] = [],
): Question {
  const n = state.history.length;
  const want: Question['kind'] = mode === 'faits' ? 'fait' : mode === 'potins' ? 'potin' : n % 2 === 0 ? 'fait' : 'potin';
  let candidates = pool.filter((q) => q.kind === want && !state.usedIds.includes(q.id) && !seen.includes(q.id));
  if (!candidates.length) candidates = pool.filter((q) => q.kind === want && !state.usedIds.includes(q.id));
  if (!candidates.length) candidates = pool.filter((q) => q.kind === want);
  if (!candidates.length) candidates = pool.slice();
  return shuffle(candidates, rnd)[0];
}

export function startRound(state: MythoState, question: Question, rnd: Rnd = Math.random, contentLang: Lang = 'fr'): MythoState {
  const index = state.history.length;
  let targetId: string | undefined;
  let text = question.text;
  if (question.kind === 'potin') {
    // Spread potins evenly over players: pick among the least targeted ones.
    const counts = new Map(state.players.map((p) => [p.id, 0]));
    for (const h of state.history) if (h.targetId && counts.has(h.targetId)) counts.set(h.targetId, (counts.get(h.targetId) ?? 0) + 1);
    const min = Math.min(...counts.values());
    const target = shuffle(state.players.filter((p) => counts.get(p.id) === min), rnd)[0];
    targetId = target.id;
    text = fill(question.text, target.name, contentLang);
  }
  return {
    ...state,
    phase: 'write',
    usedIds: [...state.usedIds, question.id],
    round: {
      index,
      question,
      text,
      lang: contentLang,
      targetId,
      truth: question.truth ?? '',
      answers: {},
      found: [],
      options: [],
      votes: {},
      gains: {},
    },
  };
}

export type SubmitResult = 'ok' | 'truth' | 'truth-again' | 'empty';

const roundLang = (r: Round): Lang => idLang(r.question.id) ?? r.lang ?? 'fr';

/** Does this text give away the truth of the round? */
export function isTruth(r: Round, text: string): boolean {
  if (!r.truth) return false;
  const l = roundLang(r);
  if (similar(text, r.truth, l)) return true;
  return r.question.kind === 'fait' && (r.question.truthAlt ?? []).some((t) => similar(text, t, l));
}

/** Records a player's answer. In a potin round the targeted player writes the truth. */
export function submitAnswer(state: MythoState, playerId: string, raw: string): { state: MythoState; result: SubmitResult } {
  const r = state.round;
  const text = raw.trim().slice(0, 80);
  if (!r || !text) return { state, result: 'empty' };
  if (r.targetId === playerId) {
    return { state: { ...state, round: { ...r, truth: text, answers: { ...r.answers, [playerId]: text } } }, result: 'ok' };
  }
  const attempted = r.attempted ?? [];
  const first = !attempted.includes(playerId);
  const tried = first ? [...attempted, playerId] : attempted;
  if (r.question.kind === 'fait' && isTruth(r, text)) {
    // Only a first try earns the bonus: no fishing for the truth by guessing again and again.
    const found = first && !r.found.includes(playerId) ? [...r.found, playerId] : r.found;
    const answers = { ...r.answers };
    delete answers[playerId];
    return { state: { ...state, round: { ...r, found, answers, attempted: tried } }, result: first ? 'truth' : 'truth-again' };
  }
  return { state: { ...state, round: { ...r, answers: { ...r.answers, [playerId]: text }, attempted: tried } }, result: 'ok' };
}

/** Who still has to write. Players who found the truth must write a lie anyway. */
export function writers(state: MythoState): string[] {
  return state.players.map((p) => p.id);
}

export function missingAnswers(state: MythoState): string[] {
  const r = state.round;
  if (!r) return [];
  return writers(state).filter((id) => !(id in r.answers));
}

/** Who votes: everyone but the targeted player of a potin (they know the truth). */
export function voters(state: MythoState): string[] {
  const r = state.round;
  if (!r) return [];
  return state.players.map((p) => p.id).filter((id) => id !== r.targetId);
}

export function startVote(state: MythoState, rnd: Rnd = Math.random): MythoState {
  const r = state.round;
  if (!r) return state;
  const lies: Option[] = [];
  const found = r.found.slice();
  for (const [pid, text] of Object.entries(r.answers)) {
    if (pid === r.targetId) continue;
    if (isTruth(r, text)) {
      // Facts are settled at submit time (first try only); in a potin, a lie that matches the
      // target's truth (written before it) still earns the found bonus.
      if (!found.includes(pid) && r.question.kind === 'potin') found.push(pid);
      continue;
    }
    const same = lies.find((o) => similar(o.text, text, roundLang(r)));
    if (same) same.authors.push(pid);
    else lies.push({ id: uid(rnd), text, authors: [pid], truth: false });
  }
  const truth: Option = { id: uid(rnd), text: r.truth, authors: r.targetId ? [r.targetId] : [], truth: true, ...(r.truth ? {} : { noAnswer: true }) };
  return { ...state, phase: 'vote', round: { ...r, found, options: shuffle([...lies, truth], rnd), votes: {} } };
}

/** Lists the options a player may vote for (not their own lie). */
export function votable(state: MythoState, playerId: string): Option[] {
  const r = state.round;
  if (!r) return [];
  return r.options.filter((o) => !(o.authors.includes(playerId) && !o.truth));
}

export function castVote(state: MythoState, playerId: string, optionId: string): MythoState {
  const r = state.round;
  if (!r || !voters(state).includes(playerId)) return state;
  if (!votable(state, playerId).some((o) => o.id === optionId)) return state;
  return { ...state, round: { ...r, votes: { ...r.votes, [playerId]: optionId } } };
}

export function missingVotes(state: MythoState): string[] {
  const r = state.round;
  if (!r) return [];
  return voters(state).filter((id) => !(id in r.votes));
}

export const POINTS = { truthVote: 2, foundAlone: 2, perFooled: 1, targetCap: 3 };

/** Scores the round. The last round counts double. */
export function scoreRound(state: MythoState): MythoState {
  const r = state.round;
  if (!r) return state;
  const mult = r.index === state.total - 1 ? 2 : 1;
  const gains: Record<string, number> = Object.fromEntries(state.players.map((p) => [p.id, 0]));
  const truth = r.options.find((o) => o.truth)!;
  for (const [voter, optionId] of Object.entries(r.votes)) {
    const o = r.options.find((x) => x.id === optionId);
    if (!o) continue;
    if (o.truth) {
      gains[voter] += POINTS.truthVote;
    } else {
      for (const a of o.authors) gains[a] += POINTS.perFooled;
    }
  }
  for (const pid of r.found) gains[pid] += POINTS.foundAlone;
  if (r.targetId) {
    // The target scores for each fooled voter only if somebody still found the truth:
    // an absurd « truth » that fools everyone earns nothing. Capped at 3.
    const votes = Object.values(r.votes);
    const fooled = votes.filter((v) => v !== truth.id).length;
    if (votes.some((v) => v === truth.id)) gains[r.targetId] += Math.min(POINTS.targetCap, fooled * POINTS.perFooled);
  }
  for (const k of Object.keys(gains)) gains[k] *= mult;
  const scores = { ...state.scores };
  for (const [k, v] of Object.entries(gains)) scores[k] = (scores[k] ?? 0) + v;

  let best = state.best;
  for (const o of r.options) {
    if (o.truth) continue;
    const fooled = Object.values(r.votes).filter((v) => v === o.id).length;
    if (fooled > 0 && (!best || fooled > best.fooled)) best = { text: o.text, authors: o.authors, fooled, question: r.text };
  }
  return {
    ...state,
    phase: 'reveal',
    scores,
    best,
    history: [...state.history, { question: r.text, truth: r.truth, targetId: r.targetId }],
    round: { ...r, gains },
  };
}

/** Reveal order: least-voted lies first, the truth last. */
export function revealOrder(r: Round): Option[] {
  const count = (o: Option) => Object.values(r.votes).filter((v) => v === o.id).length;
  const lies = r.options.filter((o) => !o.truth && count(o) > 0).sort((a, b) => count(a) - count(b));
  return [...lies, r.options.find((o) => o.truth)!];
}

export function isLastRound(state: MythoState): boolean {
  return state.history.length >= state.total;
}

export function ranking(state: MythoState): { player: Player; score: number }[] {
  return state.players
    .map((p) => ({ player: p, score: state.scores[p.id] ?? 0 }))
    .sort((a, b) => b.score - a.score);
}
