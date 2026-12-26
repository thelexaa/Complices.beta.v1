import { FEEDBACK, STORE } from './build';
import { euros, isLangSetting, LANGS, lang, T, type Lang, type LangSetting } from './i18n';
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

/** Read at render time: the getters follow the current language. */
export const GAME_NAMES = Object.defineProperties({} as Record<GameId, string>,
  Object.fromEntries(GAME_IDS.map((g) => [g, { get: () => T.common.games[g], enumerable: true }])));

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

export interface Pack { id: string; game: string; name: string; cents?: number; price: string; desc: string; samples?: readonly string[]; soon?: boolean }

/** French keeps a plain space before the euro sign, as the app always wrote it. */
const priceText = (cents: number) => (lang === 'fr' ? euros(lang, cents).replace('\u00A0', ' ') : euros(lang, cents));

/** Texts and prices are getters, so they follow the current language. */
function pack(id: keyof typeof T.common.packs | keyof typeof T.demo.packs, game: GameId, cents?: number, soon?: boolean): Pack {
  const text = () => (id === 'popfr' || id === 'trash' ? T.demo.packs[id] : T.common.packs[id]);
  return {
    id, cents, ...(soon ? { soon } : {}),
    get game() { return T.common.games[game]; },
    get name() { return text().name; },
    get desc() { return text().desc; },
    get samples() { const p = text(); return 'samples' in p ? (p.samples as readonly string[]) : undefined; },
    get price() { return cents === undefined ? '' : priceText(cents); },
  };
}

function pass(id: keyof typeof T.common.passes, cents: number) {
  return {
    id, cents,
    get name() { return T.common.passes[id].name; },
    get desc() { return T.common.passes[id].desc; },
    get price() { return priceText(cents); },
  };
}

export const PACKS: Pack[] = [
  pack('dossiers', 'mytho', 299),
  pack('fetes', 'mytho', 299),
  pack('culottees', 'coup', 299),
  // Announced packs: web builds only (a store build must not show unfinished content).
  ...(STORE ? [] : [pack('popfr', 'mytho', undefined, true), pack('trash', 'mytho', undefined, true)]),
];

export const PASSES = [pass('pass24', 299), pass('lifetime', 1999)];

/** Subscription of the native app (see native/purchases.ts). */
export const PLUS = pass('plus', 1499);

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

/** Beta tester feedback: kept on the phone until the tester copies or shares it. */
export const FEEDBACK_AREAS = ['first', ...GAME_IDS, 'pass', 'shop', 'texts', 'online'] as const;
export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];
export interface Feedback { at: number; lang: Lang; area: FeedbackArea; rating?: number; text: string; wording: boolean; ref?: string; build?: string }
/**
 * What is typed in the feedback sheet and not saved yet. Keyed by the area (sheet opened from home) or, for a
 * report, by what it was written on (`draftKey`): a text about one question must never follow to another.
 */
export interface FeedbackDraft { area: FeedbackArea; rating?: number; text: string; wording: boolean }
export type FeedbackDrafts = Record<string, FeedbackDraft>;
/** A reference is a place in a content file (`pt/faits#17`), never an id or a text: those can give away a secret. */
export const REF_RE = /^(fr|en|pt)\/[a-z]+#\d+$|^perso$|^custom$/;
const cleanRef = (ref: unknown): string | undefined => (isStr(ref) ? ref.split(' ').filter((r) => REF_RE.test(r)).join(' ') || undefined : undefined);
export const FEEDBACK_MAX = 200;
export const FEEDBACK_TEXT_MAX = 1000;
export const FEEDBACK_DRAFTS_MAX = 5;

const PLACES_RE = /^(fr|en|pt)\/[a-z]+#\d+( (fr|en|pt)\/[a-z]+#\d+)*$/;
/**
 * Where a report draft is kept: its reference, or the game when the reference does not tell two screens apart
 * (none, or a player's own text), in the version of the app. A key without `@` is a draft of the home sheet.
 */
export const draftKey = (area: FeedbackArea, ref: string | undefined): string => `${ref && PLACES_RE.test(ref) ? ref : area}@${__BUILD__}`;

/** Puts a draft last (the most recent), and forgets the oldest report drafts (the home ones don't count). */
export function keepDraft(drafts: FeedbackDrafts, key: string, draft: FeedbackDraft): FeedbackDrafts {
  const { [key]: _, ...others } = drafts;
  const all: [string, FeedbackDraft][] = [...Object.entries(others), [key, draft]];
  const old = all.filter(([k]) => k.includes('@')).slice(0, -FEEDBACK_DRAFTS_MAX).map(([k]) => k);
  return Object.fromEntries(all.filter(([k]) => !old.includes(k)));
}

/** The home sheet's draft (it opens on « first »), or a report draft of this version: the rest is never read again. */
function liveDraftKey(key: string): boolean {
  const at = key.indexOf('@');
  if (at < 0) return key === 'first';
  const base = key.slice(0, at);
  return key.slice(at + 1) === __BUILD__ && (PLACES_RE.test(base) || (FEEDBACK_AREAS as readonly string[]).includes(base));
}

/** Saved entries only: malformed ones are dropped, the newest are kept. */
function restoreFeedback(saved: unknown): Feedback[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((f): Feedback[] => {
    if (!isObj(f) || typeof f.at !== 'number' || !Number.isFinite(new Date(f.at).getTime())
      || !LANGS.includes(f.lang as Lang) || !FEEDBACK_AREAS.includes(f.area as FeedbackArea) || !isStr(f.text) || typeof f.wording !== 'boolean'
      || (f.rating !== undefined && ![1, 2, 3, 4, 5].includes(f.rating as number)) || (f.ref !== undefined && !isStr(f.ref))) return [];
    const ref = cleanRef(f.ref);
    return [{
      at: f.at, lang: f.lang as Lang, area: f.area as FeedbackArea, text: clip(f.text, FEEDBACK_TEXT_MAX), wording: f.wording,
      ...(f.rating !== undefined ? { rating: f.rating as number } : {}), ...(ref ? { ref } : {}),
      // The app version it was written on: a reference is only an index into that version's content.
      ...(isStr(f.build) ? { build: f.build.slice(0, 80) } : {}),
    }];
  }).slice(-FEEDBACK_MAX);
}

function restoreDrafts(saved: unknown): FeedbackDrafts {
  let out: FeedbackDrafts = {};
  if (!isObj(saved)) return out;
  for (const [key, d] of Object.entries(saved)) {
    if (!liveDraftKey(key)) continue;
    if (!isObj(d) || !FEEDBACK_AREAS.includes(d.area as FeedbackArea) || !isStr(d.text) || typeof d.wording !== 'boolean') continue;
    // Not `clip`: it trims, which would eat the space being typed.
    out = keepDraft(out, key, { area: d.area as FeedbackArea, text: d.text.slice(0, FEEDBACK_TEXT_MAX), wording: d.wording, ...([1, 2, 3, 4, 5].includes(d.rating as number) ? { rating: d.rating as number } : {}) });
  }
  return out;
}

export interface Store {
  v: 1;
  /** Save counter, used to keep two tabs in step. */
  rev: number;
  /** Look chosen by the user: follow the phone, always dark, always light. */
  amb: Ambiance;
  /** Interface language: follow the phone, or a chosen one. */
  lang: LangSetting;
  screen: Screen;
  /** Game chosen before the players were entered. */
  pending: GameId | null;
  players: Player[];
  ent: Ent;
  customQ: string[];
  /** Those of `customQ` written under a French interface: they keep the French elision. */
  customQFr: string[];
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
  feedback: Feedback[];
  feedbackDrafts: FeedbackDrafts;
  /** Entries the phone refused to save: in memory only, so they can still be copied. */
  refused: Refused[];
}

export interface Refused { key: string; entry: Feedback }

/** Without `entry`, removes the one under `key`; with it, puts it there. The others are never touched. */
export const keepRefused = (list: Refused[], key: string, entry?: Feedback): Refused[] =>
  [...list.filter((r) => r.key !== key), ...(entry ? [{ key, entry }] : [])];

export type SetS = (fn: (s: Store) => Store) => void;

export interface Props { S: Store; set: SetS }

export function initial(): Store {
  return {
    v: 1,
    rev: 0,
    amb: 'auto',
    lang: 'auto',
    screen: 'home',
    pending: null,
    players: [],
    ent: { packs: [], passUntil: 0, lifetime: false, subUntil: 0 },
    customQ: [],
    customQFr: [],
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
    feedback: [],
    feedbackDrafts: {},
    refused: [],
  };
}

// The beta has its own save: on the website it shares the origin (thelexaa.github.io) with the production page,
// whose code would not understand beta saves.
export const KEY = __BETA__ ? 'complices.intl.v1' : 'complices.v1';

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
  if (isLangSetting(saved.lang)) s.lang = saved.lang;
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
  if (Array.isArray(saved.customQFr)) s.customQFr = saved.customQFr.filter(isStr).slice(-50);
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
  if (FEEDBACK) {
    s.feedback = restoreFeedback(saved.feedback);
    s.feedbackDrafts = restoreDrafts(saved.feedbackDrafts);
  }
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
    localStorage.setItem(KEY, JSON.stringify({ ...s, sheet: null, toast: null, offered: false, refused: [] }));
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
