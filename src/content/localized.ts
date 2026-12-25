import { LANGS, type Lang } from '../i18n/core';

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

/** Language a content text is in, read from its id (a saved game or a guest may hold another language than the interface). Unknown for a custom question not written under a French interface. */
export const idLang = (id: string): Lang | undefined =>
  id.startsWith('en-') ? 'en' : id.startsWith('pt-') ? 'pt' : id.startsWith('custom-') && !id.startsWith('custom-fr-') ? undefined : 'fr';

/** `lang` attribute of the text holding this id: only when it is not in the interface language `ui`. */
export function langAttr(id: string | undefined, ui: Lang): string | undefined {
  const l = id ? idLang(id) : undefined;
  return l && l !== ui ? (l === 'pt' ? 'pt-PT' : l) : undefined;
}

/**
 * Lookup that survives a language switch: a saved game holds ids of the language it was dealt in.
 * Searches the current list, then every language; returns the item and the list that holds it.
 */
export function findIn<I>(current: I[], listOf: (l: Lang) => I[], test: (item: I) => boolean): { item: I; list: I[] } | undefined {
  for (const list of [current, ...LANGS.map(listOf)]) {
    const item = list.find(test);
    if (item) return { item, list };
  }
  return undefined;
}

/** Tests only: stands in for data/<lang>/<name>.json. Returns the undo. */
export function setTestContent(l: Exclude<Lang, 'fr'>, name: string, data: unknown): () => void {
  const key = `./data/${l}/${name}.json`;
  const had = key in FILES;
  const old = FILES[key];
  FILES[key] = data;
  return () => { if (had) FILES[key] = old; else delete FILES[key]; };
}
