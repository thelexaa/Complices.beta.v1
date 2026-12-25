import type { Question } from '../core/mytho';
import type { Lang } from '../i18n/core';
import faits from './data/faits.json';
import potins from './data/potins.json';
import { findIn, localized, localizedLangs } from './localized';

const fr = { faits: faits as Question[], potins: potins as Question[] };
const listOf = (l: Lang): Question[] => [...localized('faits', fr.faits, l), ...localized('potins', fr.potins, l)];
export let QUESTIONS: Question[] = listOf('fr');
export const setMythoLang = (l: Lang): void => { QUESTIONS = listOf(l); };
/** By id in any language (see findIn). */
export const findQuestion = (id: string): Question | undefined => findIn(QUESTIONS, listOf, (q) => q.id === id)?.item;
/** Language a question is written in, for elision: French while its file falls back; the players' own questions are French when written under a French interface (`custom-fr-`), else follow the interface. */
export const questionLang = (q: Question, l: Lang): Lang =>
  q.id.startsWith('custom-fr-') ? 'fr' : q.id.startsWith('custom-') || localizedLangs(q.kind === 'fait' ? 'faits' : 'potins').includes(l) ? l : 'fr';
