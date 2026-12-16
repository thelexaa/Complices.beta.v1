/**
 * Online Mytho over presence only. The host keeps the real game, folds what
 * guests publish (their answer, their vote) and publishes a public view.
 * Pure functions: unit-tested without any network.
 */
import {
  castVote, missingAnswers, missingVotes, newGame, nextQuestion, revealOrder, scoreRound, startRound, startVote,
  submitAnswer, votable, type MythoState, type Player, type Question,
} from '../core/mytho';
import type { Peer } from './transport';

export type NetMode = 'faits' | 'potins' | 'melange';

export interface HostGame {
  code: string;
  mode: NetMode;
  total: number;
  lobby: Player[];
  game: MythoState | null;
  /** cid -> last processed "round|text" so a guest's answer is applied once. */
  seen: Record<string, string>;
  /** Reveal card shown on every phone. */
  rvi: number;
  /** 'scores' after the last reveal card, 'end' after the last round. */
  after: 'reveal' | 'scores' | 'end';
}

export interface PubPlayer { id: string; n: string; c: string; s: number }
export interface PubOption { id: string; t: string; x: string[] }
export interface PubReveal { id: string; t: string; tr: boolean; au: string[]; vo: string[] }

export interface Pub {
  code: string;
  ph: 'lobby' | 'write' | 'vote' | 'reveal' | 'scores' | 'end';
  pl: PubPlayer[];
  ri: number;
  tot: number;
  q: string;
  k: 'fait' | 'potin';
  tg: string;
  dc: string[];
  dn: string[];
  fd: string[];
  op: PubOption[];
  rv: PubReveal[];
  rvi: number;
  g: { id: string; v: number }[];
  src: { label: string; url: string } | null;
  best: { t: string; au: string[]; f: number } | null;
}

export const GUEST_COLORS = ['#ffd23a', '#ff6fae', '#3ad1ff', '#7cf29a', '#ff8a2a', '#c6a6ff', '#ff5a5a', '#2ee6c5', '#d4ff3a', '#8ab4ff'];
export const MAX_ONLINE = 10;

export function hostNew(code: string, me: Player): HostGame {
  return { code, mode: 'melange', total: 8, lobby: [me], game: null, seen: {}, rvi: 0, after: 'reveal' };
}

export function hostStart(h: HostGame, pool: Question[]): HostGame {
  const game = newGame(h.lobby, h.total);
  return nextRound({ ...h, game }, pool);
}

export function nextRound(h: HostGame, pool: Question[]): HostGame {
  const g = h.game!;
  const q = nextQuestion(pool, g, h.mode);
  return { ...h, game: startRound(g, q), rvi: 0, after: 'reveal' };
}

/** Moves on when everyone is done. `force` skips players who are not answering. */
export function advance(h: HostGame, force = false): HostGame {
  const g = h.game;
  if (!g || !g.round) return h;
  if (g.phase === 'write' && (force || missingAnswers(g).length === 0)) {
    const written = Object.keys(g.round.answers).filter((id) => id !== g.round!.targetId).length;
    if (written === 0) return h;
    return { ...h, game: startVote(g) };
  }
  if (g.phase === 'vote' && (force || missingVotes(g).length === 0)) {
    return { ...h, game: scoreRound(g), rvi: 0, after: 'reveal' };
  }
  return h;
}

function cleanName(raw: unknown): string {
  return String(raw ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim().slice(0, 14);
}

/** Applies guests' presence to the host game. */
export function fold(h: HostGame, peers: Peer[]): HostGame {
  let next = h;
  for (const peer of peers) {
    if (peer.isMe) continue;
    const pr = peer.presence as Record<string, unknown>;
    if (pr.role !== 'guest' || typeof pr.cid !== 'string' || !/^c[a-z0-9]{1,16}$/.test(pr.cid)) continue;
    const cid = pr.cid;
    if (!next.game) {
      const name = cleanName(pr.name);
      if (!name) continue;
      const existing = next.lobby.find((p) => p.id === cid);
      if (existing) {
        if (existing.name !== name) next = { ...next, lobby: next.lobby.map((p) => (p.id === cid ? { ...p, name } : p)) };
        continue;
      }
      if (next.lobby.length >= MAX_ONLINE) continue;
      const used = new Set(next.lobby.map((p) => p.color));
      const color = GUEST_COLORS.find((c) => !used.has(c)) ?? GUEST_COLORS[0];
      next = { ...next, lobby: [...next.lobby, { id: cid, name, color }] };
      continue;
    }
    const g = next.game;
    if (!g?.round || !g.players.some((p) => p.id === cid)) continue;
    const a = pr.a as { r?: unknown; t?: unknown } | undefined;
    if (g.phase === 'write' && a && a.r === g.round.index && typeof a.t === 'string' && !(cid in g.round.answers)) {
      const key = `${a.r}|${a.t}`;
      if (next.seen[cid] !== key) {
        const res = submitAnswer(g, cid, a.t);
        next = { ...next, game: res.state, seen: { ...next.seen, [cid]: key } };
      }
    }
    const v = pr.v as { r?: unknown; o?: unknown } | undefined;
    const g2 = next.game!;
    if (g2.phase === 'vote' && v && v.r === g2.round!.index && typeof v.o === 'string' && missingVotes(g2).includes(cid)) {
      next = { ...next, game: castVote(g2, cid, v.o) };
    }
  }
  return advance(next);
}

/** Removes players who left the lobby before the game starts. */
export function pruneLobby(h: HostGame, peers: Peer[], hostId: string): HostGame {
  if (h.game) return h;
  const here = new Set(peers.map((p) => (p.presence as Record<string, unknown>).cid).filter(Boolean) as string[]);
  const lobby = h.lobby.filter((p) => p.id === hostId || here.has(p.id));
  return lobby.length === h.lobby.length ? h : { ...h, lobby };
}

export function pub(h: HostGame): Pub {
  const g = h.game;
  const players = g ? g.players : h.lobby;
  const base: Pub = {
    code: h.code, ph: 'lobby', pl: players.map((p) => ({ id: p.id, n: p.name, c: p.color, s: g?.scores[p.id] ?? 0 })),
    ri: 0, tot: h.total, q: '', k: 'fait', tg: '', dc: [], dn: [], fd: [], op: [], rv: [], rvi: 0, g: [], src: null, best: null,
  };
  if (!g || !g.round) return base;
  const r = g.round;
  const common = { ...base, ri: r.index, tot: g.total, q: r.text, k: r.question.kind, tg: r.targetId ?? '' };
  if (g.phase === 'write') {
    return { ...common, ph: 'write', dc: r.question.decoys.filter((d) => !Object.values(r.answers).includes(d)).slice(0, 3), dn: Object.keys(r.answers), fd: r.found };
  }
  if (g.phase === 'vote') {
    return { ...common, ph: 'vote', dn: Object.keys(r.votes), op: r.options.map((o) => ({ id: o.id, t: o.text, x: o.truth ? [] : o.authors })) };
  }
  const rv = revealOrder(r).map((o) => ({
    id: o.id, t: o.text, tr: o.truth, au: o.authors, vo: Object.entries(r.votes).filter(([, v]) => v === o.id).map(([k]) => k),
  }));
  return {
    ...common,
    ph: h.after === 'reveal' ? 'reveal' : h.after,
    rv, rvi: h.rvi, fd: r.found,
    g: Object.entries(r.gains).map(([id, v]) => ({ id, v })),
    src: r.question.source ?? null,
    best: g.best ? { t: g.best.text, au: g.best.authors, f: g.best.fooled } : null,
  };
}

/** Keeps the published object within the 4 KiB presence budget. */
export function fit(p: Pub, limit = 3800): Pub {
  const size = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
  let out = p;
  if (size(out) > limit) out = { ...out, src: null, dc: [] };
  if (size(out) > limit) out = { ...out, op: out.op.map((o) => ({ ...o, t: o.t.slice(0, 50) })), rv: out.rv.map((o) => ({ ...o, t: o.t.slice(0, 50) })) };
  if (size(out) > limit) out = { ...out, pl: out.pl.map((x) => ({ ...x, n: x.n.slice(0, 8) })) };
  return out;
}

export function players(p: Pub): Player[] {
  return p.pl.map((x) => ({ id: x.id, name: x.n, color: x.c }));
}

export { votable };

export function newCode(rnd: () => number = Math.random): string {
  const a = 'abcdefghjkmnpqrstuvwxyz';
  return Array.from({ length: 4 }, () => a[Math.floor(rnd() * a.length)]).join('');
}
