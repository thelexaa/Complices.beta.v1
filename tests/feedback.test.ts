import { afterAll, describe, expect, it } from 'vitest';
import { exportText, opaqueRef, refOf } from '../src/feedback';
import { setLang } from '../src/i18n';
import { draftKey, initial, keepDraft, keepRefused, REF_RE, restore, type Feedback } from '../src/store';

const entry: Feedback = { at: Date.UTC(2026, 11, 26, 14, 3), lang: 'pt', area: 'mytho', rating: 4, text: 'Gralha na pergunta', wording: true, ref: 'pt/faits#1' };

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
  it('keeps the version each entry was written on, and prints it', () => {
    const versioned = { ...entry, build: '1.0.0 (abc)' };
    expect(back([versioned])).toEqual([versioned]);
    expect(back([{ ...entry, build: 3 }])).toEqual([entry]);
    expect(exportText([versioned], '1.0.0 (def)')).toContain('UTC · Version : 1.0.0 (abc) · pt');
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
      + '#1 · 2026-12-26 14:03 UTC · pt · Petas (area=mytho) · 4/5 · Problema de tradução ou de texto\nRef.: pt/faits#1\nGralha na pergunta\n\n'
      + '#2 · 1970-01-01 00:00 UTC · fr · Loja e preços (area=shop)');
  });
});

describe('reference of what is on screen', () => {
  it('takes content ids from the game state, and nothing without a game', () => {
    const s = initial();
    expect(refOf(s, 'mytho')).toBeUndefined();
    expect(refOf({ ...s, synchro: { step: 'duel', s: { players: [], duels: [], current: null }, start: 'x', startId: 'pt-s1', rule: 'pt-r1' } }, 'synchro')).toBeUndefined();
    expect(refOf({ ...s, coup: { step: 'dash' } as never }, 'coup')).toBeUndefined();
  });
});

describe('a reference never carries an id or a text', () => {
  const files = import.meta.glob<unknown>('../src/content/data/**/*.json', { eager: true, import: 'default' });
  const ids = Object.values(files).flatMap((d) => (Array.isArray(d) ? d : Object.values(d as object).flat()) as { id: string }[]).map((x) => x.id);
  it('is a place in a content file, for every content id of every language', () => {
    expect(ids.length).toBeGreaterThan(1000);
    for (const id of ids) expect(opaqueRef(id), id).toMatch(/^(fr|en|pt)\/[a-z]+#\d+$/);
    const pt = files['../src/content/data/pt/trait.json'] as { id: string }[];
    expect(opaqueRef(pt[2].id)).toBe('pt/trait#2');
  });
  it('drops the players’ own texts and unknown ids', () => {
    expect(opaqueRef('perso:Coisas que a Mariana faz')).toBe('perso');
    expect(opaqueRef('custom-0-12')).toBe('custom');
    expect(opaqueRef('pt-f-inconnu')).toBeUndefined();
  });
  it('for every game', () => {
    const s = initial();
    const of = (patch: object, game: Parameters<typeof refOf>[1]) => refOf({ ...s, ...patch } as never, game);
    const all = [
      of({ mytho: { game: { round: { question: { id: 'pt-f-feijoada-ponte' } } } } }, 'mytho'),
      of({ meche: { s: { prompt: { id: 'perso:Mariana' } } } }, 'meche'),
      of({ ecart: { s: { dilemma: { id: 'pt-e-temp-02' } } } }, 'ecart'),
      of({ synchro: { startId: 'pt-s-falesia', rule: 'nope' } }, 'synchro'),
      of({ trait: { t: { word: 'Girafa', category: (files['../src/content/data/pt/trait.json'] as { category: string }[])[0].category } } }, 'trait'),
      of({ invites: { step: 'answer', common: [{ id: 'pt-i-03' }], personal: {}, players: [], turn: 0 } }, 'invites'),
      of({ coup: { step: 'mission', sel: 'a', k: { players: [{ id: 'a', mission: 'pt-c-n1-01' }] } } }, 'coup'),
    ];
    for (const ref of all) for (const token of (ref ?? 'missing').split(' ')) expect(token).toMatch(REF_RE);
  });
  it('a saved entry loses any other form of reference', () => {
    const back = (ref: string) => restore({ ...initial(), feedback: [{ ...entry, ref }] }).feedback[0].ref;
    expect(back('pt-t-cao')).toBeUndefined();
    expect(back('perso:Mariana Silva')).toBeUndefined();
    expect(back('pt/trait#1 perso')).toBe('pt/trait#1 perso');
  });
  it('a draft never keeps a reference: it is taken from the screen when the sheet opens', () => {
    const draft = { area: 'mytho', text: 'a', wording: true };
    expect(restore({ ...initial(), feedbackDrafts: { first: { ...draft, ref: 'pt/faits#1' } } }).feedbackDrafts).toEqual({ first: draft });
  });
  it('a report draft is kept under its reference, or under the game when no reference tells the screen apart', () => {
    expect(draftKey('mytho', 'pt/faits#1')).toBe(`pt/faits#1@${__BUILD__}`);
    expect(draftKey('synchro', 'pt/synchro#1 pt/regles#2')).toBe(`pt/synchro#1 pt/regles#2@${__BUILD__}`);
    for (const ref of [undefined, 'perso', 'custom', 'pt/invites#1 custom']) expect(draftKey('coup', ref)).toBe(`coup@${__BUILD__}`);
  });
  it('drops on load the drafts of another version and of the old keys', () => {
    const draft = { area: 'mytho' as const, text: 'a', wording: true };
    const live = { first: draft, [draftKey('mytho', 'pt/faits#1')]: draft, [draftKey('coup', undefined)]: draft };
    const dead = { mytho: draft, trait: draft, 'pt/faits#1': draft, 'pt/faits#1@old': draft, 'coup@old': draft, [`perso@${__BUILD__}`]: draft };
    expect(restore({ ...initial(), feedbackDrafts: { ...dead, ...live } }).feedbackDrafts).toEqual(live);
  });
  it('keeps the 5 most recent report drafts, and the home draft besides', () => {
    const draft = { area: 'mytho' as const, text: 'a', wording: true };
    const key = (i: number) => draftKey('mytho', `pt/faits#${i}`);
    let drafts = keepDraft({}, 'first', draft);
    for (let i = 0; i < 7; i++) drafts = keepDraft(drafts, key(i), draft);
    drafts = keepDraft(drafts, key(2), draft);
    expect(Object.keys(drafts)).toEqual(['first', ...[3, 4, 5, 6, 2].map(key)]);
    expect(Object.keys(restore({ ...initial(), feedbackDrafts: drafts }).feedbackDrafts)).toHaveLength(6);
  });
  it('a refused entry lives in memory only', () => {
    const refused = [{ key: 'first:first', entry }];
    expect(restore({ ...initial(), refused }).refused).toEqual([]);
  });
  it('two refusals then success: a save removes only its own refused entry', () => {
    const of = (text: string) => ({ ...entry, text });
    let list = keepRefused(keepRefused([], 'first:first', of('a')), 'first:shop', of('b'));
    list = keepRefused(list, 'first:shop', of('b, edited'));
    expect(list.map((r) => r.entry.text)).toEqual(['a', 'b, edited']);
    expect(keepRefused(list, 'first:shop').map((r) => r.entry.text)).toEqual(['a']);
    expect(keepRefused(list, 'first:online')).toEqual(list);
  });
  it('keeps a draft as typed and drops a malformed one', () => {
    const draft = { area: 'shop', text: 'a ', wording: false, rating: 3 };
    expect(restore({ ...initial(), feedbackDrafts: { first: draft, [`mytho@${__BUILD__}`]: { area: 'x' } } }).feedbackDrafts).toEqual({ first: draft });
  });
});
