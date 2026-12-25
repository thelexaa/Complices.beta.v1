/** A game saved in one language keeps working after a switch: ids are searched in every language. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { langAttr } from '../src/content/localized';
import { setContentLang } from '../src/content';
import { setTestContent } from '../src/content/localized';
import { findQuestion, QUESTIONS } from '../src/content/mytho';
import { findMission, findSynchroRule, findTraitWord, missionPool, MISSIONS, SYNCHRO_RULES, TRAIT_WORDS } from '../src/content/others';

describe('lookup after a language switch', () => {
  const fr = { q: QUESTIONS[0], m: MISSIONS[0], r: SYNCHRO_RULES[0], w: TRAIT_WORDS[0] };
  const undo: (() => void)[] = [];
  beforeAll(() => {
    undo.push(
      setTestContent('pt', 'faits', [{ ...fr.q, id: 'pt-f' }]),
      setTestContent('pt', 'potins', []),
      setTestContent('pt', 'coup', [{ ...fr.m, id: 'pt-m' }]),
      setTestContent('pt', 'synchro', { words: [], rules: [{ ...fr.r, id: 'pt-r' }] }),
      setTestContent('pt', 'trait', [{ id: 'pt-t', word: 'Girafa', category: 'Animal' }]),
    );
    setContentLang('pt');
  });
  afterAll(() => { undo.forEach((u) => u()); setContentLang('fr'); });

  it('resolves French ids when the language is pt', () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(['pt-m']);
    expect(findQuestion(fr.q.id)).toEqual(fr.q);
    expect(findMission(fr.m.id)).toEqual(fr.m);
    expect(findSynchroRule(fr.r.id)).toEqual(fr.r);
    expect(findTraitWord(fr.w.word)).toEqual(fr.w);
    expect(missionPool(fr.m.id).length).toBeGreaterThan(3);
  });
  it('resolves ids of another language once back in French', () => {
    setContentLang('fr');
    expect(findMission('pt-m')?.text).toBe(fr.m.text);
    expect(findTraitWord('Girafa')?.id).toBe('pt-t');
    expect(findMission('nope')).toBeUndefined();
  });
});

describe('lang attribute of a dealt text', () => {
  it('follows the id of the text, not the interface', () => {
    expect(langAttr('pt-s-falesia', 'en')).toBe('pt-PT');
    expect(langAttr('en-s-beach', 'pt')).toBe('en');
    expect(langAttr('m-food-01', 'en')).toBe('fr');
    expect(langAttr('en-s-beach', 'en')).toBeUndefined();
    expect(langAttr(undefined, 'en')).toBeUndefined();
  });
});
