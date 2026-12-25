import type { Dilemma } from '../core/ecart';
import type { Lang } from '../i18n/core';
import data from './data/ecart.json';
import { localized } from './localized';

const fr = data as Dilemma[];
export let DILEMMAS: Dilemma[] = fr;
export const setEcartLang = (l: Lang): void => { DILEMMAS = localized('ecart', fr, l); };
