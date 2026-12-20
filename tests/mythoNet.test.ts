import { describe, expect, it } from 'vitest';
import { hostNew, hostStart, fold, pub, fit, advance, pruneLobby, type HostGame } from '../src/net/mythoNet';
import { submitAnswer, castVote } from '../src/core/mytho';
import type { Peer } from '../src/net/transport';
import type { Question } from '../src/core/mytho';

const POOL: Question[] = [
  { id: 'f', kind: 'fait', text: 'Le cœur de la crevette est dans ___', truth: 'sa tête', decoys: ['sa queue'], pack: 'free' },
];
const me = { id: 'chost', name: 'Hôte', color: '#000' };
const guest = (cid: string, extra: Record<string, unknown> = {}): Peer => ({ id: 'peer-' + cid, isMe: false, presence: { role: 'guest', cid, name: cid.toUpperCase(), ...extra } });

describe('online mytho', () => {
  it('runs a whole round from presence only', () => {
    let h: HostGame = hostNew('abcd', me);
    h = fold(h, [guest('cann'), guest('cbob'), { id: 'x', isMe: false, presence: { role: 'guest', cid: 'BAD ID', name: 'x' } }]);
    expect(h.lobby.map((p) => p.id)).toEqual(['chost', 'cann', 'cbob']);
    expect(pub(h).ph).toBe('lobby');

    h = { ...h, total: 1, mode: 'faits' };
    h = hostStart(h, POOL);
    expect(pub(h).ph).toBe('write');
    expect(pub(h).q).toContain('crevette');
    expect(JSON.stringify(pub(h))).not.toContain('sa tête');

    // Ann writes the truth by chance: she is told (fd) and must write again.
    h = fold(h, [guest('cann', { a: { g: h.gid, r: 0, t: 'Sa tête' } }), guest('cbob', { a: { g: h.gid, r: 0, t: 'ses pattes' } })]);
    expect(pub(h).fd).toEqual(['cann']);
    expect(pub(h).dn).toEqual(['cbob']);
    // Same presence delivered again: not re-applied.
    h = fold(h, [guest('cann', { a: { g: h.gid, r: 0, t: 'Sa tête' } })]);
    h = fold(h, [guest('cann', { a: { g: h.gid, r: 0, t: 'sa carapace' } })]);
    h = { ...h, game: submitAnswer(h.game!, 'chost', 'son ventre').state };
    h = advance(h);
    const p = pub(h);
    expect(p.ph).toBe('vote');
    expect(p.op).toHaveLength(4);
    const truth = h.game!.round!.options.find((o) => o.truth)!;
    const lieBob = h.game!.round!.options.find((o) => o.text === 'ses pattes')!;
    // Ann cannot vote for her own lie.
    const lieAnn = h.game!.round!.options.find((o) => o.text === 'sa carapace')!;
    h = fold(h, [guest('cann', { v: { g: h.gid, r: 0, o: lieAnn.id } })]);
    expect(pub(h).dn).toEqual([]);
    h = fold(h, [guest('cann', { v: { g: h.gid, r: 0, o: truth.id } }), guest('cbob', { v: { g: h.gid, r: 0, o: truth.id } })]);
    h = { ...h, game: castVote(h.game!, 'chost', lieBob.id) };
    h = advance(h);
    const r = pub(h);
    expect(r.ph).toBe('reveal');
    expect(r.rv.at(-1)!.tr).toBe(true);
    // Last round counts double: Ann = (truth vote 2 + found 2) x2 = 8.
    expect(r.pl.find((x) => x.id === 'cann')!.s).toBe(8);
    expect(r.pl.find((x) => x.id === 'cbob')!.s).toBe(6);
  });

  it('force-advances past a silent player and keeps presence under 4 KiB', () => {
    let h = hostNew('wxyz', me);
    h = fold(h, Array.from({ length: 12 }, (_, i) => guest('c' + 'abcdefghijkl'[i])));
    expect(h.lobby).toHaveLength(10);
    h = hostStart({ ...h, mode: 'faits' }, POOL);
    h = { ...h, game: submitAnswer(h.game!, 'chost', 'x'.repeat(80)).state };
    for (const p of h.lobby.slice(1, 6)) h = { ...h, game: submitAnswer(h.game!, p.id, p.id.repeat(30)).state };
    expect(advance(h).game!.phase).toBe('write');
    h = advance(h, true);
    expect(h.game!.phase).toBe('vote');
    const size = new TextEncoder().encode(JSON.stringify(fit(pub(h)))).length;
    expect(size).toBeLessThan(4000);
  });

  it('drops lobby players who left', () => {
    let h = fold(hostNew('abcd', me), [guest('cann'), guest('cbob')]);
    h = pruneLobby(h, [guest('cann')], 'chost');
    expect(h.lobby.map((p) => p.id)).toEqual(['chost', 'cann']);
  });

  it('ignores answers and votes from a previous game', () => {
    let h = fold(hostNew('abcd', me), [guest('cann'), guest('cbob')]);
    h = hostStart({ ...h, total: 1, mode: 'faits' }, POOL);
    const gidA = h.gid;
    h = fold(h, [guest('cann', { a: { g: gidA, r: 0, t: 'ses pattes' } })]);
    expect(pub(h).dn).toEqual(['cann']);
    h = hostStart({ ...h, game: null }, POOL);
    expect(h.gid).not.toBe(gidA);
    h = fold(h, [guest('cann', { a: { g: gidA, r: 0, t: 'sa queue' } })]);
    expect(pub(h).dn).toEqual([]);
    h = fold(h, [guest('cann', { a: { g: h.gid, r: 0, t: 'sa queue' } })]);
    expect(pub(h).dn).toEqual(['cann']);
  });

  it('does not leak the truth in the vote phase', () => {
    let h = fold(hostNew('abcd', me), [guest('cann'), guest('cbob')]);
    h = hostStart({ ...h, total: 1, mode: 'faits' }, POOL);
    h = fold(h, [guest('cann', { a: { g: h.gid, r: 0, t: 'ses pattes' } }), guest('cbob', { a: { g: h.gid, r: 0, t: 'sa queue 2' } })]);
    h = advance({ ...h, game: submitAnswer(h.game!, 'chost', 'son ventre').state });
    const p = pub(h);
    expect(p.ph).toBe('vote');
    for (const o of p.op) expect(Object.keys(o).sort()).toEqual(['id', 't']);
    expect(JSON.stringify(p)).not.toContain('"tr"');
    expect('src' in p).toBe(false);
  });

  it('binds one cid to one peer', () => {
    const at = (peer: string, cid: string): Peer => ({ id: peer, isMe: false, presence: { role: 'guest', cid, name: cid } });
    let h = fold(hostNew('abcd', me), [at('p1', 'cann')]);
    expect(h.lobby.map((p) => p.id)).toEqual(['chost', 'cann']);
    const evil = { ...at('p2', 'cann'), presence: { role: 'guest', cid: 'cann', name: 'Evil' } };
    h = fold(h, [at('p1', 'cann'), evil]);
    expect(h.lobby[1].name).toBe('cann');
    h = fold(h, [at('p1', 'cann'), at('p1', 'cbob')]);
    expect(h.lobby.map((p) => p.id)).toEqual(['chost', 'cann']);
    // p1 left, the same cid comes back from a new peer (reload).
    h = fold(h, [evil]);
    expect(h.lobby[1].name).toBe('Evil');
  });

  it('keeps presence under the byte budget with emoji answers', () => {
    let h = fold(hostNew('abcd', me), Array.from({ length: 9 }, (_, i) => guest('c' + 'abcdefghi'[i])));
    h = hostStart({ ...h, mode: 'faits' }, POOL);
    for (const p of h.lobby) h = { ...h, game: submitAnswer(h.game!, p.id, '😀'.repeat(40) + p.id).state };
    h = advance(h, true);
    expect(pub(h).ph).toBe('vote');
    const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
    expect(bytes(fit(pub(h)))).toBeLessThanOrEqual(3800);
    for (const o of h.game!.round!.options) h = { ...h, game: castVote(h.game!, h.lobby.find((p) => !o.authors.includes(p.id) && !(p.id in h.game!.round!.votes))?.id ?? 'chost', o.id) };
    h = advance(h, true);
    for (let i = 0; i < 6; i++) {
      expect(bytes(fit({ ...pub(h), rvi: i }))).toBeLessThanOrEqual(3800);
      expect(bytes(fit({ ...pub(h), rvi: i }, 900))).toBeLessThanOrEqual(3800);
    }
  });
});
