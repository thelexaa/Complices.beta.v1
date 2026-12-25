import type { Question } from '../core/mytho';
import type { Lang } from '../i18n/core';
import faits from './data/faits.json';
import potins from './data/potins.json';
import { findIn, localized } from './localized';

const fr = { faits: faits as Question[], potins: potins as Question[] };
const listOf = (l: Lang): Question[] => [...localized('faits', fr.faits, l), ...localized('potins', fr.potins, l)];
export let QUESTIONS: Question[] = listOf('fr');
export const setMythoLang = (l: Lang): void => { QUESTIONS = listOf(l); };
/** By id in any language (see findIn). */
export const findQuestion = (id: string): Question | undefined => findIn(QUESTIONS, listOf, (q) => q.id === id)?.item;
