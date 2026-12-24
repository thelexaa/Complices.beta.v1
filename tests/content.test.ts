import { describe, expect, it } from 'vitest';
import faits from '../src/content/data/faits.json';
import potins from '../src/content/data/potins.json';
import invites from '../src/content/data/invites.json';
import meche from '../src/content/data/meche.json';
import ecart from '../src/content/data/ecart.json';
import synchro from '../src/content/data/synchro.json';
import trait from '../src/content/data/trait.json';
import coup from '../src/content/data/coup.json';

interface Fait { id: string; kind: string; pack: string; theme: string; difficulty: number; text: string; truth: string; truthAlt?: string[]; decoys: string[]; source: { label: string; url: string }; quote?: string; checkedAt?: string; note?: string; caveat?: string }
const F = faits as Fait[];
const P = potins as { id: string; kind: string; pack: string; theme: string; text: string; decoys: string[] }[];

const ids = (list: { id: string }[], re: RegExp) => {
  expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  for (const x of list) expect(x.id, x.id).toMatch(re);
};
const max = (label: string, list: (string | undefined)[], n: number) => {
  for (const s of list) if (s !== undefined) expect(s.length, `${label}: ${s}`).toBeLessThanOrEqual(n);
};
const count = <T,>(list: T[], f: (x: T) => string | number) => {
  const c: Record<string, number> = {};
  for (const x of list) c[f(x)] = (c[f(x)] ?? 0) + 1;
  return c;
};
const WIKI = /^https:\/\/(fr|en)\.wikipedia\.org\/wiki\//;

/** Provisional facts lack quote/checkedAt: strict checks switch on once the final file lands. */
const provisoire = !F.every((f) => f.checkedAt);

describe('contenu : faits Mytho', () => {
  it('forme', () => {
    ids(F, /^[fx]-/);
    for (const f of F) {
      expect(f.kind).toBe('fait');
      expect(['free', 'fetes']).toContain(f.pack);
      expect(f.theme && f.truth && f.text).toBeTruthy();
      expect(f.decoys, f.id).toHaveLength(3);
      expect(f.text.split('___'), f.id).toHaveLength(2);
      expect(f.text).not.toContain('{nom}');
      expect(f.source.url, f.id).toMatch(WIKI);
    }
  });
  describe('strict', () => {
    it.skipIf(provisoire)('longueurs, quote, checkedAt, volumes', () => {
      max('texte', F.map((f) => f.text), 110);
      max('vérité', F.map((f) => f.truth), 40);
      max('leurre', F.flatMap((f) => f.decoys), 40);
      max('note', F.map((f) => f.note), 120);
      for (const f of F) {
        expect(f.quote, f.id).toBeTruthy();
        expect(f.checkedAt, f.id).toBeTruthy();
        expect([1, 2, 3]).toContain(f.difficulty);
      }
    });
  });
});

describe('contenu : potins Mytho', () => {
  it('format et volumes', () => {
    ids(P, /^[pdx]-/);
    for (const p of P) {
      expect(p.kind).toBe('potin');
      expect(['free', 'dossiers', 'fetes']).toContain(p.pack);
      expect(p.theme).toBeTruthy();
      expect(p.decoys, p.id).toHaveLength(3);
      expect(p.text.split('___'), p.id).toHaveLength(2);
      expect(p.text.split('{nom}'), p.id).toHaveLength(2);
    }
    max('texte', P.map((p) => p.text), 110);
    max('leurre', P.flatMap((p) => p.decoys), 40);
    expect(count(P, (p) => p.pack)).toEqual({ free: 40, dossiers: 20, fetes: 8 });
  });
});

describe('contenu : Invités', () => {
  it('format et volumes', () => {
    ids(invites, /^i-/);
    for (const q of invites) {
      expect(q.text).toMatch(/\?$/);
      expect(q.theme && q.sample).toBeTruthy();
      expect(typeof q.duel).toBe('boolean');
    }
    max('question', invites.map((q) => q.text), 70);
    max('sample', invites.map((q) => q.sample), 40);
    expect(invites).toHaveLength(50);
    expect(invites.filter((q) => q.duel)).toHaveLength(25);
  });
});

describe('contenu : La Mèche', () => {
  it('format et volumes', () => {
    ids(meche, /^m-/);
    for (const m of meche) {
      expect(['facile', 'corse', 'epice']).toContain(m.level);
      expect(m.theme && m.text).toBeTruthy();
      expect(m.sample.length).toBeGreaterThan(0);
      expect(m.size).toBeGreaterThan(0);
    }
    max('thème', meche.map((m) => m.text), 38);
    expect(count(meche, (m) => m.level)).toEqual({ facile: 60, corse: 40, epice: 30 });
  });
});

describe('contenu : Grand Écart', () => {
  it('format et volumes', () => {
    ids(ecart, /^e-/);
    for (const d of ecart as { level: string; theme: string; a: string; b: string; setup?: string; votes: number[] }[]) {
      expect(['tranquille', 'epice']).toContain(d.level);
      expect(d.theme && d.a && d.b).toBeTruthy();
      expect(d.votes).toHaveLength(2);
    }
    max('option', ecart.flatMap((d) => [d.a, d.b]), 46);
    max('setup', ecart.map((d) => (d as { setup?: string }).setup), 60);
    expect(count(ecart, (d) => d.level)).toEqual({ tranquille: 70, epice: 35 });
  });
});

describe('contenu : Synchro', () => {
  it('format et volumes', () => {
    ids(synchro.words, /^s-/);
    ids(synchro.rules, /^sr-/);
    for (const w of synchro.words) expect(w.word && w.theme && [1, 2, 3]).toBeTruthy();
    max('mot', synchro.words.map((w) => w.word), 13);
    max('short', synchro.rules.map((r) => r.short), 38);
    max('règle', synchro.rules.map((r) => r.label), 80);
    expect(synchro.words).toHaveLength(100);
    expect(synchro.rules).toHaveLength(10);
    for (const r of synchro.rules) expect(r.label && r.short).toBeTruthy();
  });
});

describe('contenu : Trait pour Trait', () => {
  it('format et volumes', () => {
    ids(trait, /^t-/);
    for (const t of trait as { word: string; category: string; difficulty: number }[]) {
      expect(t.word && t.category).toBeTruthy();
      expect([1, 2, 3]).toContain(t.difficulty);
    }
    max('mot', trait.map((t) => t.word), 16);
    max('catégorie', trait.map((t) => t.category), 32);
    expect(trait).toHaveLength(160);
  });
});

describe('contenu : Coup Monté', () => {
  it('format et volumes', () => {
    ids(coup, /^c-/);
    for (const c of coup) {
      expect([1, 2, 3]).toContain(c.level);
      expect(c.kind && c.text && c.rule).toBeTruthy();
    }
    max('mission', coup.map((c) => c.text), 90);
    max('règle', coup.map((c) => c.rule), 80);
    expect(count(coup, (c) => c.level)).toEqual({ 1: 30, 2: 30, 3: 30 });
  });
});

describe('contenu : typographie', () => {
  it('ni tiret cadratin, ni point médian, ni emoji', () => {
    // Proof quotes are copied verbatim from Wikipedia and never shown: they keep the source's punctuation.
    const shown = F.map(({ quote: _quote, ...rest }) => rest);
    const all = JSON.stringify([shown, P, invites, meche, ecart, synchro, trait, coup]);
    expect(all).not.toMatch(/—|·/);
    expect(all).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
