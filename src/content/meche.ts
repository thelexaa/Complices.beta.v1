import type { MechePrompt } from '../core/meche';
import type { Lang } from '../i18n/core';
import data from './data/meche.json';
import { findIn, localized } from './localized';

const fr = data as MechePrompt[];
export let MECHE_PROMPTS: MechePrompt[] = fr;
export const setMecheLang = (l: Lang): void => { MECHE_PROMPTS = localized('meche', fr, l); };
/** The history of a game only keeps the prompt's text. */
export const findPrompt = (text: string): MechePrompt | undefined =>
  findIn(MECHE_PROMPTS, (l) => localized('meche', fr, l), (p) => p.text === text)?.item;
