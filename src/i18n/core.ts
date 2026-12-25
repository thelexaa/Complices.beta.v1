/**
 * i18n core, free of DOM code (the engines and the tests import it).
 *
 * Texts live in namespaces (`src/i18n/ns/*.ts`), each one holding the three languages side by side:
 * `defineNs({ fr, en, pt })`. French is the reference: `en` and `pt` must have the same keys, tuple lengths and
 * parameter types (checked by the compiler through `Shape`), so a missing translation is a type error.
 * The compiler accepts a function with fewer parameters: tests/i18n-structure.test.ts catches that.
 */

export type Lang = 'fr' | 'en' | 'pt';
export type LangSetting = 'auto' | Lang;

export const LANGS: readonly Lang[] = ['fr', 'en', 'pt'];
export const LANG_SETTINGS: readonly LangSetting[] = ['auto', 'fr', 'en', 'pt'];

/** BCP 47 tag of each language: `lang` attribute, Intl formatting, speech, store listing. */
export const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-US', pt: 'pt-PT' };

/** `lang` attribute of the document and of texts in another language than the interface. */
export const HTML_LANG: Record<Lang, string> = { fr: 'fr', en: 'en', pt: 'pt-PT' };

/** Each language names itself in the picker, whatever the current language. */
export const ENDONYM: Record<Lang, string> = { fr: 'Français', en: 'English', pt: 'Português' };

/** Same keys and signatures as the French reference, with any string value. */
export type Shape<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => R extends string ? string : Shape<R>
  : T extends string
    ? string
    : T extends readonly unknown[]
      ? { readonly [K in keyof T]: Shape<T[K]> } // tuples keep their length
      : T extends object
        ? { readonly [K in keyof T]: Shape<T[K]> }
        : T;

export type Ns<F> = { fr: F; en: Shape<F>; pt: Shape<F> };

export function defineNs<const F extends object>(ns: { fr: F; en: Shape<F>; pt: Shape<F> }): Ns<F> {
  return ns as Ns<F>;
}

/** Language of the device: the first supported one in the list, English for any other language. */
export function detect(langs: readonly string[]): Lang {
  for (const tag of langs) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (base === 'fr' || base === 'en' || base === 'pt') return base;
  }
  return 'en';
}

export function resolve(setting: LangSetting, langs: readonly string[]): Lang {
  return setting === 'auto' ? detect(langs) : setting;
}

export function isLangSetting(v: unknown): v is LangSetting {
  return typeof v === 'string' && (LANG_SETTINGS as readonly string[]).includes(v);
}

/** Quotation marks of each language: « x » in French (no-break spaces), «x» in Portugal, “x” in English. */
export function quote(lang: Lang, text: string): string {
  return lang === 'fr' ? `«\u00A0${text}\u00A0»` : lang === 'pt' ? `«${text}»` : `“${text}”`;
}

const LISTS: Partial<Record<Lang, Intl.ListFormat>> = {};
/** Names joined as the language does: « A, B et C », “A, B, and C”, «A, B e C». */
export function list(lang: Lang, items: readonly string[]): string {
  return (LISTS[lang] ??= new Intl.ListFormat(LOCALE[lang], { type: 'conjunction' })).format(items);
}

const EUROS: Partial<Record<Lang, Intl.NumberFormat>> = {};
/** Euro price from cents, in the language's format: 2,99 € (fr, pt) or €2.99 (en). */
export function euros(lang: Lang, cents: number): string {
  return (EUROS[lang] ??= new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR' })).format(cents / 100).replace(/\u202F/g, '\u00A0');
}
