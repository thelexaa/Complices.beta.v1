import type { Question } from '../core/mytho';
import type { Lang } from '../i18n/core';
import faits from './data/faits.json';
import potins from './data/potins.json';
import { localized } from './localized';

const fr = { faits: faits as Question[], potins: potins as Question[] };
export let QUESTIONS: Question[] = [...fr.faits, ...fr.potins];
export const setMythoLang = (l: Lang): void => {
  QUESTIONS = [...localized('faits', fr.faits, l), ...localized('potins', fr.potins, l)];
};
