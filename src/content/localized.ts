import type { Lang } from '../i18n/core';

/**
 * Localised content files: src/content/data/<lang>/<name>.json (en, pt). French, in src/content/data/<name>.json,
 * is the reference and the fallback while a language has no file of its own.
 */
const FILES = import.meta.glob('./data/{en,pt}/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export function localized<T>(name: string, fr: T, l: Lang): T {
  if (l === 'fr') return fr;
  return (FILES[`./data/${l}/${name}.json`] as T | undefined) ?? fr;
}

/** Languages that have their own file for this content (tests, editorial QA). */
export const localizedLangs = (name: string): Lang[] =>
  (['en', 'pt'] as const).filter((l) => `./data/${l}/${name}.json` in FILES);
