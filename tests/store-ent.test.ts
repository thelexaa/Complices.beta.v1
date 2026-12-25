import { describe, expect, it } from 'vitest';
import { initial, owns, PACKS, PASSES, PLUS, restore } from '../src/store';

const NOW = 1_000_000;
const none = initial().ent;

describe('entitlements', () => {
  it('free is open, a locked pack is not', () => {
    expect(owns(none, 'free', NOW)).toBe(true);
    expect(owns(none, 'fetes', NOW)).toBe(false);
  });
  it('pass 24 h until it expires', () => {
    expect(owns({ ...none, passUntil: NOW + 1 }, 'fetes', NOW)).toBe(true);
    expect(owns({ ...none, passUntil: NOW }, 'fetes', NOW)).toBe(false);
  });
  it('subscription active or expired', () => {
    expect(owns({ ...none, subUntil: NOW + 1 }, 'dossiers', NOW)).toBe(true);
    expect(owns({ ...none, subUntil: NOW - 1 }, 'dossiers', NOW)).toBe(false);
  });
  it('one pack opens only itself, lifetime opens all', () => {
    expect(owns({ ...none, packs: ['fetes'] }, 'fetes', NOW)).toBe(true);
    expect(owns({ ...none, packs: ['fetes'] }, 'dossiers', NOW)).toBe(false);
    expect(owns({ ...none, lifetime: true }, 'culottees', NOW)).toBe(true);
  });
  it('old saves get subUntil', () => {
    const old = { ...initial(), ent: { packs: ['fetes'], passUntil: 5, lifetime: true } };
    expect(restore(old).ent).toEqual({ packs: ['fetes'], passUntil: 5, lifetime: true, subUntil: 0 });
    expect(restore({ ...old, ent: { subUntil: 7 } }).ent.subUntil).toBe(7);
  });
  it('delivered passes survive a restart', () => {
    expect(restore({ ...initial(), ent: { ...none, delivered: ['a', 2, 'b'] } }).ent.delivered).toEqual(['a', 'b']);
  });
  it('price grid', () => {
    expect([...PASSES, PLUS].map((p) => p.price)).toEqual(['2,99 €', '19,99 €', '14,99 €']);
    expect(PACKS.filter((p) => !p.soon).map((p) => p.price)).toEqual(['2,99 €', '2,99 €', '2,99 €']);
  });
});
