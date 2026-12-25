import type { MechePrompt } from '../core/meche';
import type { Lang } from '../i18n/core';
import data from './data/meche.json';
import { localized } from './localized';

const fr = data as MechePrompt[];
export let MECHE_PROMPTS: MechePrompt[] = fr;
export const setMecheLang = (l: Lang): void => { MECHE_PROMPTS = localized('meche', fr, l); };
