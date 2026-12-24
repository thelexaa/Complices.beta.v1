import type { Mission } from '../core/others';
import synchro from './data/synchro.json';
import trait from './data/trait.json';
import invites from './data/invites.json';
import coup from './data/coup.json';

export interface SynchroWord { id: string; word: string; difficulty: number; theme: string }
export interface SynchroRule { id: string; label: string; short: string }
export interface TraitWord { id: string; word: string; category: string; alt?: string[]; difficulty?: number; features?: string[] }
export interface InviteQuestion { id: string; text: string; sample?: string; theme?: string; duel?: boolean }

export const SYNCHRO_WORDS: SynchroWord[] = synchro.words;
export const SYNCHRO_RULES: SynchroRule[] = synchro.rules;
export const TRAIT_WORDS: TraitWord[] = trait;
export const INVITES_QUESTIONS: InviteQuestion[] = invites;
export const MISSIONS: Mission[] = coup as Mission[];
