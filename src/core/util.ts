import { LANGS, type Lang } from '../i18n/core';
import { read } from './numbers';

export type Rnd = () => number;

export function shuffle<T>(arr: readonly T[], rnd: Rnd = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: readonly T[], rnd: Rnd = Math.random): T {
  return arr[Math.floor(rnd() * arr.length)];
}

export function uid(rnd: Rnd = Math.random): string {
  return Math.floor(rnd() * 36 ** 8).toString(36).padStart(8, '0');
}

/** Seeded generator for tests (mulberry32). */
export function seeded(seed: number): Rnd {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const ARTICLES: Record<Lang, RegExp> = {
  fr: /^(le|la|les|l|un|une|des|du|de|d|son|sa|ses|ce|cette)\s+/,
  en: /^(the|a|an)\s+/,
  pt: /^(o|a|os|as|um|uma|uns|umas)\s+/,
};

/** Language a content text is in, read from its id. Unknown for a custom question not written under a French interface. */
export const idLang = (id: string): Lang | undefined =>
  LANGS.find((l) => l !== 'fr' && id.startsWith(l + '-')) ?? (id.startsWith('custom-') && !id.startsWith('custom-fr-') ? undefined : 'fr');

/** Thousands separators of each language: the comma is the decimal mark in French and Portuguese, the dot in English. */
const THOUSANDS: Record<Lang, RegExp> = {
  fr: /(?<!\d)(\d{1,3})[\s.](?=\d{3}(?!\d))/g,
  en: /(?<!\d)(\d{1,3})[\s,](?=\d{3}(?!\d))/g,
  pt: /(?<!\d)(\d{1,3})[\s.](?=\d{3}(?!\d))/g,
};

/** A single dot or comma between digits, once the thousands are joined. Dates (14.07.1789) are not decimals. */
const DECIMAL = /(?<![\d.,])(\d+)[.,](\d+)(?![.,]?\d)/g;

/** Lowercase, strip accents, punctuation and a leading article of the language. Numbers are read as `numbers` writes them. */
export function normalize(s: string, lang: Lang = 'fr', numbers: Lang = lang): string {
  let n = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(THOUSANDS[numbers], '$1')
    .replace(DECIMAL, '$1\uE000$2')
    .replace(/['’`]/g, ' ')
    .replace(/[^a-z0-9\uE000 ]+/g, ' ')
    .replace(/\uE000/g, '.')
    // « 8th » is 8.
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    // « 1300m » reads as « 1300 m ».
    .replace(/(\d)(?=[a-z])/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i < 2; i++) n = n.replace(ARTICLES[lang], '');
  return n;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Loose match: same words despite accents, case, typos (about 1 error per 5 letters).
 * The articles of every language are tried, one language at a time: answers and content may not be in the UI language.
 * Numbers are read in `contentLang`, the language of the content being played.
 */
export function similar(a: string, b: string, contentLang: Lang = 'fr'): boolean {
  return LANGS.some((l) => close(normalize(a, l, contentLang), normalize(b, l, contentLang), contentLang));
}

/** The words holding a digit: numbers, and identifiers such as « a380 » or « h30 ». */
const digits = (s: string): string => (s.match(/\S*\d\S*/g) ?? []).join(' ');

function close(x: string, y: string, lang: Lang): boolean {
  if (!x || !y) return false;
  if (x === y) return true;
  const a = read(x, lang);
  const b = read(y, lang);
  // A number on one side at most: plain text (« Marko Polo » reads no March), but no digit may differ.
  if (!a.numbers || !b.numbers) return digits(x) === digits(y) && typo(x, y);
  // Numbers must match exactly (« fifty » is not « forty »): typos are only tolerated on the other words.
  return a.numbers === b.numbers && digits(a.words) === digits(b.words) && (a.units === b.units || typo(a.words, b.words));
}

function typo(x: string, y: string): boolean {
  const longest = Math.max(x.length, y.length);
  if (longest < 4) return x === y;
  return levenshtein(x, y) <= Math.floor(longest / 5);
}

/** The player-name token of a template, as typed in any of the three languages. */
export const NAME_TOKEN = /\{(?:nom|name|nome)\}/i;
const ELIDED = new RegExp(`\\b(d|qu|lorsqu|puisqu)e(\\s+)${NAME_TOKEN.source}|${NAME_TOKEN.source}`, 'gi');

/** Puts the name in. `contentLang` is the language of the template, not of the interface. In French, « de {nom} » -> « d’Inès » (also que / lorsque / puisque) before a vowel or h, not y. */
export function fill(template: string, name: string, contentLang: Lang = 'fr'): string {
  const elide = contentLang === 'fr' && /^[aeiouhàâäéèêëîïôöùûüœæ]/i.test(name);
  // Function replacement, so a name like « $& » is inserted literally.
  return template.replace(ELIDED, (m, w?: string, sp?: string) =>
    w === undefined ? name : elide ? w + '’' + name : m.slice(0, w.length + 1) + sp + name);
}

/** « de {nom} » for French interface text: « d’Inès », « de Hugo ». */
export const deNom = (name: string): string => fill('de {nom}', name);

/** Sports rank of scores already sorted high to low: 10, 8, 8, 5 gives 1, 2, 2, 4. */
export function ranks(scores: number[]): number[] {
  return scores.map((s) => scores.indexOf(s) + 1);
}

/** Same first name for the player list: case, accents and edge spaces ignored. */
export function foldName(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim();
}
