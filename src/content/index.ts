import type { Lang } from '../i18n/core';
import { setEcartLang } from './ecart';
import { setMecheLang } from './meche';
import { setMythoLang } from './mytho';
import { setOthersLang } from './others';

let current: Lang = 'fr';

/** Switches every content list to the language (French fallback per file). Cheap: called on each render. */
export function setContentLang(l: Lang): void {
  if (l === current) return;
  current = l;
  setEcartLang(l);
  setMecheLang(l);
  setMythoLang(l);
  setOthersLang(l);
}
