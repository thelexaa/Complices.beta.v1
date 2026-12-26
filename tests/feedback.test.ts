import { afterAll, describe, expect, it } from 'vitest';
import { exportText, refOf } from '../src/feedback';
import { setLang } from '../src/i18n';
import { initial, restore, type Feedback } from '../src/store';

const entry: Feedback = { at: Date.UTC(2026, 11, 26, 14, 3), lang: 'pt', area: 'mytho', rating: 4, text: 'Gralha na pergunta', wording: true, ref: 'pt-x1' };

describe('saved feedback', () => {
  const back = (feedback: unknown) => restore({ ...initial(), feedback }).feedback;
  it('keeps a valid entry, with or without rating and ref', () => {
    const bare = { at: 1, lang: 'fr', area: 'shop', text: '', wording: false };
    expect(back([entry, bare])).toEqual([entry, bare]);
  });
  it('a save from before the feature has none', () => {
    const { feedback: _, ...old } = initial();
    expect(restore(old).feedback).toEqual([]);
    expect(back('nope')).toEqual([]);
  });
  it('drops malformed entries', () => {
    const bad = [null, 3, { ...entry, at: 'x' }, { ...entry, at: 1e20 }, { ...entry, lang: 'de' }, { ...entry, area: 'x' },
      { ...entry, rating: 6 }, { ...entry, rating: '4' }, { ...entry, text: 1 }, { ...entry, wording: 'yes' }, { ...entry, ref: 2 }];
    expect(back([...bad, entry])).toEqual([entry]);
  });
  it('caps the list to the newest 200 and the text to 1000 characters', () => {
    const list = Array.from({ length: 205 }, (_, i) => ({ ...entry, at: i }));
    expect(back(list)).toHaveLength(200);
    expect(back(list)[0].at).toBe(5);
    expect(back([{ ...entry, text: 'a'.repeat(1500) }])[0].text).toHaveLength(1000);
  });
});

describe('export text', () => {
  afterAll(() => setLang('fr'));
  it('lists date, language, area, rating, text and ref, with the build', () => {
    setLang('pt');
    expect(exportText([entry, { at: 0, lang: 'fr', area: 'shop', text: '', wording: false }], '1.0.0 (abc)')).toBe(
      'Complices beta: as minhas opiniões (2)\nVersão: 1.0.0 (abc)\n\n'
      + '#1 · 2026-12-26 14:03 UTC · pt · Petas · 4/5 · Problema de tradução ou de texto\nRef.: pt-x1\nGralha na pergunta\n\n'
      + '#2 · 1970-01-01 00:00 UTC · fr · Loja e preços');
  });
});

describe('reference of what is on screen', () => {
  it('takes content ids from the game state, and nothing without a game', () => {
    const s = initial();
    expect(refOf(s, 'mytho')).toBeUndefined();
    expect(refOf({ ...s, synchro: { step: 'duel', s: { players: [], duels: [], current: null }, start: 'x', startId: 'pt-s1', rule: 'pt-r1' } }, 'synchro')).toBe('pt-s1 pt-r1');
    expect(refOf({ ...s, coup: { step: 'dash' } as never }, 'coup')).toBeUndefined();
  });
});
