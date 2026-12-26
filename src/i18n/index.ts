/**
 * Current language and texts. DOM-free: main.tsx applies `lang` to the document.
 *
 *   import { T, lang } from '../i18n';
 *   <h1>{T.home.title}</h1>   T.common.pts(3)
 *
 * `T` and `lang` are live bindings: after `setLang()`, the next render reads the new language.
 */
import { STORE } from '../build';
import { FEEDBACK } from '../build';
import { LANGS, type Lang, type Shape } from './core';
import { common } from './ns/common';
import { home } from './ns/home';
import { shop } from './ns/shop';
import { mytho } from './ns/mytho';
import { meche } from './ns/meche';
import { ecart } from './ns/ecart';
import { invites } from './ns/invites';
import { synchro } from './ns/synchro';
import { trait } from './ns/trait';
import { coup } from './ns/coup';
import { demo } from './ns/demo';
import { feedback } from './ns/feedback';

export * from './core';

// The store build must not carry any beta or demo wording: STORE is a build constant, so Rollup drops `demo`.
const EMPTY_DEMO = { fr: {}, en: {}, pt: {} };
const demoNs = STORE ? (EMPTY_DEMO as unknown as typeof demo) : demo;
const fbNs = FEEDBACK ? feedback : (EMPTY_DEMO as unknown as typeof feedback);

const NS = { common, home, shop, mytho, meche, ecart, invites, synchro, trait, coup, demo: demoNs, fb: fbNs };

export type Texts = { readonly [K in keyof typeof NS]: Shape<(typeof NS)[K]['fr']> };

function build(l: Lang): Texts {
  const out: Record<string, unknown> = {};
  for (const [k, ns] of Object.entries(NS)) out[k] = ns[l];
  return out as Texts;
}

const ALL = Object.fromEntries(LANGS.map((l) => [l, build(l)])) as Record<Lang, Texts>;

export let lang: Lang = 'fr';
export let T: Texts = ALL.fr;

export function setLang(l: Lang): void {
  lang = l;
  T = ALL[l];
}

/** Texts of a given language, without switching (tests, previews). */
export const textsOf = (l: Lang): Texts => ALL[l];
