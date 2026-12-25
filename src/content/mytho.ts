import type { Question } from '../core/mytho';
import type { Lang } from '../i18n/core';
import faits from './data/faits.json';
import potins from './data/potins.json';
import { findIn, idLang, localized } from './localized';
export { idLang };

const fr = { faits: faits as Question[], potins: potins as Question[] };
const listOf = (l: Lang): Question[] => [...localized('faits', fr.faits, l), ...localized('potins', fr.potins, l)];
export let QUESTIONS: Question[] = listOf('fr');
export const setMythoLang = (l: Lang): void => { QUESTIONS = listOf(l); };
/** By id in any language (see findIn). */
export const findQuestion = (id: string): Question | undefined => findIn(QUESTIONS, listOf, (q) => q.id === id)?.item;
/** The question holding this ready-made lie, in any language. */
export const findByDecoy = (text: string): Question | undefined => findIn(QUESTIONS, listOf, (q) => q.decoys.includes(text))?.item;
/** Language a question is written in, for elision. The players' own questions follow the interface, except those written under a French one (`custom-fr-`). */
export const questionLang = (q: Question, l: Lang): Lang => idLang(q.id) ?? l;
