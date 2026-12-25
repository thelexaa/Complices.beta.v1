/**
 * Online Mytho over presence only. The host keeps the real game, folds what
 * guests publish (their answer, their vote) and publishes a public view.
 * Pure functions: unit-tested without any network.
 */
import {
  castVote, missingAnswers, missingVotes, newGame, nextQuestion, revealOrder, scoreRound, startRound, startVote,
  submitAnswer, votable, type MythoState, type Player, type Question,
} from '../core/mytho';
import { uid } from '../core/util';
import { questionLang } from '../content/mytho';
import { lang } from '../i18n';
import { COLORS } from '../store';
import type { Peer } from './transport';

export type NetMode = 'faits' | 'potins' | 'melange';

export interface HostGame {
  code: string;
  /** Random id of the current game: answers and votes from another game are ignored. */
  gid: string;
  /** cid -> transport peer id that announced it first. */
  bind: Record<string, string>;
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
export interface PubOption { id: string; t: string }
export interface PubReveal { id: string; t: string; tr: boolean; au: string[]; vo: string[] }

export interface Pub {
  code: string;
  gid: string;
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
  qid: string;
  best: { t: string; au: string[]; f: number } | null;
}

export const GUEST_COLORS = COLORS;
export const MAX_ONLINE = 10;

export function hostNew(code: string, me: Player): HostGame {
  return { code, gid: uid(), bind: {}, mode: 'melange', total: 8, lobby: [me], game: null, seen: {}, rvi: 0, after: 'reveal' };
}

export function hostStart(h: HostGame, pool: Question[]): HostGame {
  const game = newGame(h.lobby, h.total);
  return nextRound({ ...h, game, gid: uid() }, pool);
}

export function nextRound(h: HostGame, pool: Question[]): HostGame {
  const g = h.game!;
  const q = nextQuestion(pool, g, h.mode);
  return { ...h, game: startRound(g, q, Math.random, questionLang(q, lang)), rvi: 0, after: 'reveal' };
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
  // eslint-disable-next-line no-control-regex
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
    const owner = next.bind[cid];
    if (owner && owner !== peer.id && peers.some((x) => x.id === owner && !x.isMe && (x.presence as Record<string, unknown>).cid === cid)) continue;
    const other = Object.keys(next.bind).find((c) => c !== cid && next.bind[c] === peer.id);
    if (other && (next.lobby.some((p) => p.id === other) || next.game?.players.some((p) => p.id === other))) continue;
    if (owner !== peer.id) next = { ...next, bind: { ...next.bind, [cid]: peer.id } };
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
    const a = pr.a as { g?: unknown; r?: unknown; t?: unknown } | undefined;
    if (g.phase === 'write' && a && a.g === next.gid && a.r === g.round.index && typeof a.t === 'string' && !(cid in g.round.answers)) {
      const key = `${a.r}|${a.t}`;
      if (next.seen[cid] !== key) {
        const res = submitAnswer(g, cid, a.t);
        next = { ...next, game: res.state, seen: { ...next.seen, [cid]: key } };
      }
    }
    const v = pr.v as { g?: unknown; r?: unknown; o?: unknown } | undefined;
    const g2 = next.game!;
    if (g2.phase === 'vote' && v && v.g === next.gid && v.r === g2.round!.index && typeof v.o === 'string' && missingVotes(g2).includes(cid)) {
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
    code: h.code, gid: h.gid, ph: 'lobby', pl: players.map((p) => ({ id: p.id, n: p.name, c: p.color, s: g?.scores[p.id] ?? 0 })),
    ri: 0, tot: h.total, q: '', k: 'fait', tg: '', dc: [], dn: [], fd: [], op: [], rv: [], rvi: 0, g: [], qid: '', best: null,
  };
  if (!g || !g.round) return base;
  const r = g.round;
  const common = { ...base, qid: r.question.id, ri: r.index, tot: g.total, q: cut(r.text, 200), k: r.question.kind, tg: r.targetId ?? '' };
  if (g.phase === 'write') {
    return { ...common, ph: 'write', dc: r.question.decoys.filter((d) => !Object.values(r.answers).includes(d)).slice(0, 3), dn: Object.keys(r.answers), fd: r.found };
  }
  if (g.phase === 'vote') {
    return { ...common, ph: 'vote', dn: Object.keys(r.votes), op: r.options.map((o) => ({ id: o.id, t: cut(o.text, 200) })) };
  }
  const rv = revealOrder(r).map((o) => ({
    id: o.id, t: cut(o.text, 200), tr: o.truth, au: o.authors, vo: Object.entries(r.votes).filter(([, v]) => v === o.id).map(([k]) => k),
  }));
  return {
    ...common,
    ph: h.after === 'reveal' ? 'reveal' : h.after,
    rv, rvi: h.rvi, fd: r.found,
    g: Object.entries(r.gains).map(([id, v]) => ({ id, v })),
    best: g.best ? { t: cut(g.best.text, 200), au: g.best.authors, f: g.best.fooled } : null,
  };
}

const enc = new TextEncoder();
const size = (x: unknown) => enc.encode(JSON.stringify(x)).length;
/** Cuts to n UTF-16 units without leaving half of a surrogate pair. */
const cut = (t: string, n: number) => (t.length <= n ? t : t.slice(0, n).replace(/[\ud800-\udbff]$/, ''));

/** Keeps the published object within the presence budget (in bytes), whatever the input. */
export function fit(p: Pub, limit = 3800): Pub {
  const steps: ((x: Pub) => Pub)[] = [
    (x) => ({ ...x, dc: [] }),
    (x) => ({ ...x, op: x.op.map((o) => ({ ...o, t: cut(o.t, 50) })), rv: x.rv.map((o) => ({ ...o, t: cut(o.t, 50) })) }),
    (x) => ({ ...x, pl: x.pl.map((o) => ({ ...o, n: cut(o.n, 8) })) }),
    (x) => ({ ...x, op: x.op.map((o) => ({ ...o, t: cut(o.t, 24) })), rv: x.rv.map((o) => ({ ...o, t: cut(o.t, 24) })), pl: x.pl.map((o) => ({ ...o, n: cut(o.n, 6) })) }),
    (x) => ({ ...x, rv: x.rv.map((o) => ({ ...o, vo: [], au: [] })) }),
    (x) => ({ ...x, rv: x.rv.slice(0, x.rvi + 1) }),
    (x) => ({ ...x, q: cut(x.q, 60), g: [], best: null, fd: [], dn: x.dn.slice(0, 12) }),
  ];
  let out = p;
  for (const step of steps) {
    if (size(out) <= limit) break;
    out = step(out);
  }
  return out;
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string' && x.length <= 200;
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const strs = (x: unknown, max: number): x is string[] => Array.isArray(x) && x.length <= max && x.every(str);
const list = (x: unknown, max: number, ok: (e: Record<string, unknown>) => boolean) =>
  Array.isArray(x) && x.length <= max && x.every((e) => isObj(e) && ok(e));
const PHASES = ['lobby', 'write', 'vote', 'reveal', 'scores', 'end'];

/** Strict validation of what a guest receives from the network. Null on anything unexpected. */
export function parsePub(x: unknown): Pub | null {
  if (!isObj(x)) return null;
  if (!str(x.code) || !str(x.gid) || typeof x.ph !== 'string' || !PHASES.includes(x.ph)) return null;
  if (!num(x.ri) || !num(x.tot) || !num(x.rvi) || !str(x.q) || (x.k !== 'fait' && x.k !== 'potin') || !str(x.tg) || !str(x.qid)) return null;
  if (!strs(x.dc, 3) || !strs(x.dn, 12) || !strs(x.fd, 12)) return null;
  if (!list(x.pl, 12, (e) => str(e.id) && str(e.n) && str(e.c) && num(e.s))) return null;
  if (!list(x.op, 13, (e) => str(e.id) && str(e.t))) return null;
  if (!list(x.rv, 13, (e) => str(e.id) && str(e.t) && typeof e.tr === 'boolean' && strs(e.au, 12) && strs(e.vo, 12))) return null;
  if (!list(x.g, 12, (e) => str(e.id) && num(e.v))) return null;
  if (x.best !== null && !(isObj(x.best) && str(x.best.t) && strs(x.best.au, 12) && num(x.best.f))) return null;
  return x as unknown as Pub;
}

export function players(p: Pub): Player[] {
  return p.pl.map((x) => ({ id: x.id, name: x.n, color: x.c }));
}

export { votable };

export function newCode(rnd: () => number = Math.random): string {
  const a = 'abcdefghjkmnpqrstuvwxyz';
  return Array.from({ length: 4 }, () => a[Math.floor(rnd() * a.length)]).join('');
}
