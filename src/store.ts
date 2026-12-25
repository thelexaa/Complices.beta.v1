import type { Player } from './core/mytho';
import type { ReviewMemo } from './core/review';
import { foldName, uid } from './core/util';
import type { MythoUI } from './games/mytho';
import type { HostUI, GuestUI } from './games/mythoOnline';
import type { SynchroUI } from './games/synchro';
import type { TraitUI } from './games/trait';
import type { InvitesUI } from './games/invites';
import type { CoupUI } from './games/coup';
import type { MecheUI } from './games/meche';
import type { EcartUI } from './games/ecart';

export type GameId = 'mytho' | 'synchro' | 'trait' | 'invites' | 'coup' | 'meche' | 'ecart';
export type Screen = 'home' | 'players' | 'shop' | GameId | 'host' | 'join';

export const GAME_IDS: GameId[] = ['mytho', 'meche', 'ecart', 'invites', 'synchro', 'trait', 'coup'];

export const GAME_NAMES: Record<GameId, string> = {
  mytho: 'Mytho', synchro: 'Synchro', trait: 'Trait pour Trait', invites: 'Spécial Invités', coup: 'Coup Monté', meche: 'La Mèche', ecart: 'Le Grand Écart',
};

export const MIN_PLAYERS: Record<GameId, number> = { mytho: 3, synchro: 2, trait: 3, invites: 3, coup: 3, meche: 3, ecart: 3 };

/** Twelve player colours; each has its own shape (see ui/Dot.tsx), so colour is never the only cue. */
export const COLORS = ['#ff8a5b', '#5ec8ff', '#c6f168', '#ff7bc0', '#b79cff', '#ffd166', '#4fe3c1', '#f2f2f2', '#e6b8a2', '#8fb4ff', '#a8e6a1', '#ff9aa2'];
/** The palette before the redesign: saved players are moved to the same index of COLORS. */
const OLD_COLORS = ['#ff6fae', '#ffd23a', '#3ad1ff', '#7cf29a', '#ff8a2a', '#c6a6ff', '#ff5a5a', '#2ee6c5', '#f7f1e3', '#d4ff3a', '#ffa8d0', '#8ab4ff'];

/** Index of a colour (0 to 11) in the current palette, then the old one, then a hash: never throws. */
export function shapeOf(color: string): number {
  const c = String(color).toLowerCase();
  const i = COLORS.indexOf(c);
  if (i >= 0) return i;
  const o = OLD_COLORS.indexOf(c);
  if (o >= 0) return o;
  let h = 0;
  for (const ch of c) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % COLORS.length;
}

export type Ambiance = 'auto' | 'salon' | 'jour';

/** `subUntil`: end of the Complices+ subscription (native app), 0 without one. */
/** `delivered`: store transactions of the pass already credited (native app). */
export interface Ent { packs: string[]; passUntil: number; lifetime: boolean; subUntil: number; delivered?: string[] }

export interface Pack { id: string; game: string; name: string; price: string; desc: string; samples?: string[]; soon?: boolean }

export const PACKS: Pack[] = [
  {
    id: 'dossiers', game: 'Mytho', name: 'Potins & Dossiers', price: '2,99 €',
    desc: '20 questions piquantes sur vos amis, et l’éditeur pour écrire vos propres questions. Pour les groupes qui se connaissent bien : chacun peut demander une autre question.',
    samples: ['Le classique que Léa dit avoir vu sans l’avoir vu : ___', 'Devant le plat raté d’un ami, Léa dit ___'],
  },
  {
    id: 'fetes', game: 'Mytho', name: 'Famille & fêtes', price: '2,99 €',
    desc: 'Traditions de fêtes d’ici et d’ailleurs, vérifiées, et questions pour les repas de famille.',
    samples: ['En Espagne, le 31 décembre, on mange un grain de ___ à chaque coup de minuit', 'Pendant la fête, Léa disparaît au moment de ___'],
  },
  {
    id: 'culottees', game: 'Coup Monté', name: 'Missions culottées', price: '2,99 €',
    desc: 'Le niveau 3 : 30 missions plus culottées, toujours sans contact ni alcool.',
    samples: ['Convaincs ta cible d’annoncer la suite de la soirée comme un présentateur', 'Pousse ta cible à commenter une scène banale comme un match'],
  },
  // Announced packs: web builds only (a store build must not show unfinished content).
  ...(__NET__ === 'native' && !__BETA__ ? [] : [
    { id: 'popfr', game: 'Mytho', name: 'Pop culture FR', price: '', desc: 'Télé, chansons et mèmes français.', soon: true },
    { id: 'trash', game: 'Mytho', name: 'Après minuit (18 +)', price: '', desc: 'Des questions plus osées, pour adultes. En préparation.', soon: true },
  ]),
];

export const PASSES = [
  { id: 'pass24', name: 'Pass soirée 24 h', price: '2,99 €', desc: 'Tous les packs pendant 24 heures. Un seul achat pour tout le groupe.' },
  { id: 'lifetime', name: 'Pass à vie', price: '19,99 €', desc: 'Tous les packs, présents et à venir, sur ce téléphone.' },
];

/** Subscription of the native app (see native/purchases.ts). */
export const PLUS = { id: 'plus', name: 'Complices+', price: '14,99 €', desc: 'Tous les packs, présents et à venir, tant que l’abonnement est actif.' };

export function owns(ent: Ent, pack: string, now = Date.now()): boolean {
  return pack === 'free' || ent.lifetime || ent.passUntil > now || ent.subUntil > now || ent.packs.includes(pack);
}

/** Local test measurements: never leave the phone unless someone copies them. */
export interface Stats {
  firstOpen: number;
  opens: number;
  games: Record<string, number>;
  paywall: Record<string, number>;
  purchases: Record<string, number>;
  interests: Record<string, number>;
  shares: number;
}

export function emptyStats(now = Date.now()): Stats {
  return { firstOpen: now, opens: 0, games: {}, paywall: {}, purchases: {}, interests: {}, shares: 0 };
}

export function bump(stats: Stats, key: 'games' | 'paywall' | 'purchases' | 'interests', id: string): Stats {
  return { ...stats, [key]: { ...stats[key], [id]: (stats[key][id] ?? 0) + 1 } };
}

export interface Store {
  v: 1;
  /** Save counter, used to keep two tabs in step. */
  rev: number;
  /** Look chosen by the user: follow the phone, always dark, always light. */
  amb: Ambiance;
  screen: Screen;
  /** Game chosen before the players were entered. */
  pending: GameId | null;
  players: Player[];
  ent: Ent;
  customQ: string[];
  me: { cid: string; name: string };
  /** Content ids already played, per game, so new games start with fresh questions. */
  seen: Record<string, string[]>;
  stats: Stats;
  mytho: MythoUI | null;
  host: HostUI | null;
  guest: GuestUI | null;
  synchro: SynchroUI | null;
  trait: TraitUI | null;
  invites: InvitesUI | null;
  coup: CoupUI | null;
  meche: MecheUI | null;
  ecart: EcartUI | null;
  /** Pack id shown in the paywall sheet. */
  sheet: string | null;
  toast: string | null;
  /** The end-of-game offer was already shown in this session. */
  offered: boolean;
  review: ReviewMemo;
  /** Date of the planned evening reminder (native app), 0 without one. */
  reminderAt: number;
}

export type SetS = (fn: (s: Store) => Store) => void;

export interface Props { S: Store; set: SetS }

export function initial(): Store {
  return {
    v: 1,
    rev: 0,
    amb: 'auto',
    screen: 'home',
    pending: null,
    players: [],
    ent: { packs: [], passUntil: 0, lifetime: false, subUntil: 0 },
    customQ: [],
    me: { cid: 'c' + uid(), name: '' },
    seen: {},
    stats: emptyStats(),
    mytho: null,
    host: null,
    guest: null,
    synchro: null,
    trait: null,
    invites: null,
    coup: null,
    meche: null,
    ecart: null,
    sheet: null,
    toast: null,
    offered: false,
    review: { finished: 0, askedAt: 0 },
    reminderAt: 0,
  };
}

export const KEY = 'complices.v1';

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === 'string';

/** Rebuilds a store from saved data, dropping anything that does not have the expected shape. */
export function restore(saved: unknown): Store {
  const base = initial();
  if (!isObj(saved) || saved.v !== 1) return base;
  const s = { ...base } as Store;
  if (Array.isArray(saved.players)) {
    s.players = saved.players
      .filter((p): p is Player => isObj(p) && isStr(p.id) && isStr(p.name) && isStr(p.color))
      .slice(0, 12)
      .map((p) => { const i = OLD_COLORS.indexOf(p.color.toLowerCase()); return i >= 0 ? { ...p, color: COLORS[i] } : p; });
  }
  if (saved.amb === 'auto' || saved.amb === 'salon' || saved.amb === 'jour') s.amb = saved.amb;
  if (isObj(saved.ent)) {
    const e = saved.ent;
    s.ent = {
      packs: Array.isArray(e.packs) ? e.packs.filter(isStr) : [],
      passUntil: typeof e.passUntil === 'number' ? e.passUntil : 0,
      lifetime: e.lifetime === true,
      subUntil: typeof e.subUntil === 'number' ? e.subUntil : 0,
      ...(Array.isArray(e.delivered) ? { delivered: e.delivered.filter(isStr).slice(-100) } : {}),
    };
  }
  if (Array.isArray(saved.customQ)) s.customQ = saved.customQ.filter(isStr).slice(0, 50);
  if (isObj(saved.me) && isStr(saved.me.cid) && /^c[a-z0-9]{1,16}$/.test(saved.me.cid)) {
    s.me = { cid: saved.me.cid, name: isStr(saved.me.name) ? saved.me.name.slice(0, 14) : '' };
  }
  if (isObj(saved.seen)) {
    for (const [k, v] of Object.entries(saved.seen)) if (Array.isArray(v)) s.seen[k] = v.filter(isStr).slice(-400);
  }
  if (isObj(saved.stats)) s.stats = { ...emptyStats(), ...(saved.stats as Partial<Stats>) };
  if (typeof saved.rev === 'number') s.rev = saved.rev;
  if (isObj(saved.review)) {
    const r = saved.review;
    s.review = { finished: typeof r.finished === 'number' ? r.finished : 0, askedAt: typeof r.askedAt === 'number' ? r.askedAt : 0 };
  }
  if (typeof saved.reminderAt === 'number') s.reminderAt = saved.reminderAt;
  const screens: Screen[] = ['home', 'players', 'shop', ...GAME_IDS, 'host', 'join'];
  if (isStr(saved.screen) && screens.includes(saved.screen as Screen)) s.screen = saved.screen as Screen;
  if (isStr(saved.pending) && (GAME_IDS as string[]).includes(saved.pending)) s.pending = saved.pending as GameId;
  // Game slices: kept as saved when they are objects; a slice that later fails to render
  // is cleared by the error screen instead of locking the app.
  for (const k of [...GAME_IDS, 'host', 'guest'] as const) {
    const v = saved[k];
    (s as unknown as Record<string, unknown>)[k] = isObj(v) && isStr(v.step ?? 'x') ? v : null;
  }
  return privacyReset(s);
}

/**
 * When a game is resumed (reload, back from the home screen), never land on a secret screen:
 * go back to the matching "pass the phone" ticket instead.
 */
export function privacyReset(s: Store): Store {
  const out = { ...s };
  const m = s.mytho;
  if (m && (m.step === 'write' || m.step === 'vote')) out.mytho = { ...m, step: m.step === 'write' ? 'pass' : 'vpass', note: null };
  const t = s.trait;
  if (t && t.step === 'secret') out.trait = { ...t, step: 'pass' };
  const c = s.coup;
  if (c && c.step === 'secret') out.coup = { ...c, step: 'pass' };
  if (c && c.step === 'mission') out.coup = { ...c, step: 'mpass' };
  const i = s.invites;
  if (i && i.step === 'answer') out.invites = { ...i, step: 'pass' };
  return out;
}

export function load(hot: unknown): Store {
  if (isObj(hot) && hot.v === 1) return restore(hot);
  try {
    return restore(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    return initial();
  }
}

/** Returns false when the browser refused to save (private mode, storage full). */
export function save(s: Store): boolean {
  try {
    // A tab that opened before another tab's last save must not overwrite the newer state with its own.
    const stored = Number(/^\{"v":1,"rev":(\d+)/.exec(localStorage.getItem(KEY) ?? '')?.[1] ?? 0);
    if (stored > s.rev) return true;
    localStorage.setItem(KEY, JSON.stringify({ ...s, sheet: null, toast: null, offered: false }));
    return true;
  } catch {
    return false;
  }
}

/** Cuts by characters, not UTF-16 units, so an emoji is never split. */
export function clip(text: string, max: number): string {
  return Array.from(text.trim()).slice(0, max).join('');
}

export function newPlayer(name: string, taken: Player[]): Player {
  const used = new Set(taken.map((p) => p.color));
  const color = COLORS.find((c) => !used.has(c)) ?? COLORS[taken.length % COLORS.length];
  return { id: 'p' + uid(), name: clip(name, 14), color };
}

export function nameTaken(name: string, players: Player[]): boolean {
  const n = foldName(clip(name, 14));
  return players.some((p) => foldName(p.name) === n);
}

/** True when a game has a round in progress that can be resumed from the home screen. */
export function inProgress(s: Store, g: GameId): boolean {
  switch (g) {
    case 'mytho': return !!s.mytho && s.mytho.step !== 'setup' && s.mytho.step !== 'end';
    case 'synchro': return !!s.synchro && s.synchro.step !== 'setup' && !!s.synchro.s.current && s.synchro.s.current.success === null;
    case 'trait': return !!s.trait && s.trait.step !== 'setup' && s.trait.step !== 'result';
    case 'invites': return !!s.invites && s.invites.step !== 'intro' && s.invites.step !== 'end';
    case 'coup': return !!s.coup && !!s.coup.k && !s.coup.k.over && s.coup.step !== 'setup';
    case 'meche': return !!s.meche && !['setup', 'end'].includes(String(s.meche.step));
    case 'ecart': return !!s.ecart && !['setup', 'end'].includes(String(s.ecart.step));
  }
}

/** Games currently showing their end screen. */
export function finishedGames(s: Store): GameId[] {
  return GAME_IDS.filter((g) => (s[g] as { step?: string } | null)?.step === (g === 'trait' ? 'result' : 'end'));
}

export const go = (set: SetS, screen: Screen) => set((s) => ({ ...s, screen }));
export const toast = (set: SetS, msg: string) => set((s) => ({ ...s, toast: msg }));
