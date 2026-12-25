import type { Mission } from '../core/others';
import type { Lang } from '../i18n/core';
import synchro from './data/synchro.json';
import trait from './data/trait.json';
import invites from './data/invites.json';
import coup from './data/coup.json';
import { localized } from './localized';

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
