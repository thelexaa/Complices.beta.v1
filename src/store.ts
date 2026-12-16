import type { Player } from './core/mytho';
import { uid } from './core/util';
import type { MythoUI } from './games/mytho';
import type { HostUI, GuestUI } from './games/mythoOnline';
import type { SynchroUI } from './games/synchro';
import type { TraitUI } from './games/trait';
import type { InvitesUI } from './games/invites';
import type { CoupUI } from './games/coup';

export type Screen = 'home' | 'players' | 'shop' | 'mytho' | 'synchro' | 'trait' | 'invites' | 'coup' | 'host' | 'join';

export const COLORS = ['#ff6fae', '#ffd23a', '#3ad1ff', '#7cf29a', '#ff8a2a', '#c6a6ff', '#ff5a5a', '#2ee6c5', '#f7f1e3', '#d4ff3a', '#ffa8d0', '#8ab4ff'];

export interface Ent { packs: string[]; passUntil: number; lifetime: boolean }

export interface Pack { id: string; game: string; name: string; price: string; desc: string; soon?: boolean }

export const PACKS: Pack[] = [
  { id: 'dossiers', game: 'Mytho', name: 'Potins & Dossiers', price: '2,99 €', desc: '10 questions piquantes sur vos amis, et l’éditeur pour écrire vos propres questions.' },
  { id: 'fetes', game: 'Mytho', name: 'Famille & fêtes', price: '1,99 €', desc: 'Traditions de Noël bizarres et questions pour les repas de famille.' },
  { id: 'culottees', game: 'Coup Monté', name: 'Missions culottées', price: '1,99 €', desc: 'Le niveau 3 : 20 missions plus osées, toujours sans contact ni alcool.' },
  { id: 'popfr', game: 'Mytho', name: 'Pop culture FR', price: '2,99 €', desc: 'Télé, chansons et mèmes français.', soon: true },
  { id: 'trash', game: 'Mytho', name: 'Limite limite (18 +)', price: '2,99 €', desc: 'Pour les groupes qui assument.', soon: true },
];

export function owns(ent: Ent, pack: string, now = Date.now()): boolean {
  return pack === 'free' || ent.lifetime || ent.passUntil > now || ent.packs.includes(pack);
}

export interface Store {
  v: 1;
  screen: Screen;
  players: Player[];
  ent: Ent;
  customQ: string[];
  me: { cid: string; name: string };
  mytho: MythoUI | null;
  host: HostUI | null;
  guest: GuestUI | null;
  synchro: SynchroUI | null;
  trait: TraitUI | null;
  invites: InvitesUI | null;
  coup: CoupUI | null;
  /** Pack id shown in the paywall sheet. */
  sheet: string | null;
  toast: string | null;
}

export type SetS = (fn: (s: Store) => Store) => void;

export interface Props { S: Store; set: SetS }

export function initial(): Store {
  return {
    v: 1,
    screen: 'home',
    players: [],
    ent: { packs: [], passUntil: 0, lifetime: false },
    customQ: [],
    me: { cid: 'c' + uid(), name: '' },
    mytho: null,
    host: null,
    guest: null,
    synchro: null,
    trait: null,
    invites: null,
    coup: null,
    sheet: null,
    toast: null,
  };
}

const KEY = 'complices.v1';

export function load(hot: unknown): Store {
  const base = initial();
  let saved: unknown = null;
  if (hot && typeof hot === 'object' && (hot as Store).v === 1) saved = hot;
  else {
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
  }
  if (saved && typeof saved === 'object' && (saved as Store).v === 1) {
    return { ...base, ...(saved as Store), sheet: null, toast: null };
  }
  return base;
}

export function save(s: Store): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, sheet: null, toast: null })); } catch { /* private mode */ }
}

export function newPlayer(name: string, taken: Player[]): Player {
  const used = new Set(taken.map((p) => p.color));
  const color = COLORS.find((c) => !used.has(c)) ?? COLORS[taken.length % COLORS.length];
  return { id: 'p' + uid(), name: name.trim().slice(0, 14), color };
}

export const go = (set: SetS, screen: Screen) => set((s) => ({ ...s, screen }));
export const toast = (set: SetS, msg: string) => set((s) => ({ ...s, toast: msg }));
