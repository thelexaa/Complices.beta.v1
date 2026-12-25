import type { Mission } from '../core/others';
import type { Lang } from '../i18n/core';
import synchro from './data/synchro.json';
import trait from './data/trait.json';
import invites from './data/invites.json';
import coup from './data/coup.json';
import { findIn, localized } from './localized';

export interface SynchroWord { id: string; word: string; difficulty: number; theme: string }
export interface SynchroRule { id: string; label: string; short: string }
export interface TraitWord { id: string; word: string; category: string; alt?: string[]; difficulty?: number; features?: string[] }
export interface InviteQuestion { id: string; text: string; sample?: string; theme?: string; duel?: boolean }

type SynchroData = { words: SynchroWord[]; rules: SynchroRule[] };
const fr = { synchro: synchro as SynchroData, trait: trait as TraitWord[], invites: invites as InviteQuestion[], coup: coup as Mission[] };

export let SYNCHRO_WORDS: SynchroWord[] = fr.synchro.words;
export let SYNCHRO_RULES: SynchroRule[] = fr.synchro.rules;
export let TRAIT_WORDS: TraitWord[] = fr.trait;
export let INVITES_QUESTIONS: InviteQuestion[] = fr.invites;
export let MISSIONS: Mission[] = fr.coup;

export function setOthersLang(l: Lang): void {
  const s = localized('synchro', fr.synchro, l);
  SYNCHRO_WORDS = s.words;
  SYNCHRO_RULES = s.rules;
  TRAIT_WORDS = localized('trait', fr.trait, l);
  INVITES_QUESTIONS = localized('invites', fr.invites, l);
  MISSIONS = localized('coup', fr.coup, l);
}

/* Lookups in any language (see findIn): saved games survive a language switch. */
const missionIn = (id: string | null) => findIn(MISSIONS, (l) => localized('coup', fr.coup, l), (m) => m.id === id);
export const findMission = (id: string | null): Mission | undefined => missionIn(id)?.item;
/** The list a dealt mission comes from, so accusation choices are all in its language. */
export const missionPool = (id: string | null): Mission[] => missionIn(id)?.list ?? MISSIONS;
export const findSynchroRule = (id: string): SynchroRule | undefined =>
  findIn(SYNCHRO_RULES, (l) => localized('synchro', fr.synchro, l).rules, (r) => r.id === id)?.item;
/** Trait for Trait saves the word itself, not its id. */
export const findTraitWord = (word: string, category?: string): TraitWord | undefined =>
  findIn(TRAIT_WORDS, (l) => localized('trait', fr.trait, l), (w) => w.word === word && (!category || w.category === category))?.item;
/** Synchro saves the start word itself too. */
export const findSynchroWord = (word: string): SynchroWord | undefined =>
  findIn(SYNCHRO_WORDS, (l) => localized('synchro', fr.synchro, l).words, (w) => w.word === word)?.item;
