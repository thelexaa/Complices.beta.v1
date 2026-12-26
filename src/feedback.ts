/** Beta tester feedback: what a report points at, and the text the tester copies or shares. DOM-free. */
import { localized } from './content/localized';
import coup from './content/data/coup.json';
import ecart from './content/data/ecart.json';
import faits from './content/data/faits.json';
import invitesData from './content/data/invites.json';
import meche from './content/data/meche.json';
import potins from './content/data/potins.json';
import synchro from './content/data/synchro.json';
import trait from './content/data/trait.json';
import { findTraitWord } from './content/others';
import { T } from './i18n';
import { LANGS, type Lang } from './i18n/core';
import type { Feedback, FeedbackArea, GameId, Store } from './store';

export const areaName = (a: FeedbackArea): string => (a in T.fb.areas ? T.fb.areas[a as keyof typeof T.fb.areas] : T.common.games[a as GameId]);

/** Every content list, by the name used in a reference. */
const LISTS: Record<string, (l: Lang) => { id: string }[]> = {
  faits: (l) => localized('faits', faits, l),
  potins: (l) => localized('potins', potins, l),
  meche: (l) => localized('meche', meche, l),
  ecart: (l) => localized('ecart', ecart, l),
  synchro: (l) => localized('synchro', synchro, l).words,
  regles: (l) => localized('synchro', synchro, l).rules,
  trait: (l) => localized('trait', trait, l),
  invites: (l) => localized('invites', invitesData, l),
  coup: (l) => localized('coup', coup, l),
};

/**
 * What may be stored and exported for a content id: its place (`pt/faits#17`, 0-based index in the
 * language's list), never the id itself, which often spells the answer. Players' own texts: no text at all.
 */
export function opaqueRef(id: string): string | undefined {
  if (id.startsWith('perso:')) return 'perso';
  if (id.startsWith('custom-')) return 'custom';
  for (const l of LANGS) {
    for (const [name, list] of Object.entries(LISTS)) {
      const i = list(l).findIndex((x) => x.id === id);
      if (i >= 0) return `${l}/${name}#${i}`;
    }
  }
  return undefined;
}

export const refsOf = (ids: (string | null | undefined)[]): string | undefined =>
  [...new Set(ids.flatMap((id) => (id && opaqueRef(id)) || []))].join(' ') || undefined;

/** References to what is on screen in a game. */
export function refOf(S: Store, game: GameId): string | undefined {
  const ids = ((): (string | null | undefined)[] => {
    switch (game) {
      case 'mytho': return [S.mytho?.game?.round?.question.id];
      case 'meche': return [S.meche?.s?.prompt?.id];
      case 'ecart': return [S.ecart?.s?.dilemma?.id];
      case 'synchro': return [S.synchro?.startId, S.synchro?.rule];
      case 'trait': return [S.trait?.t ? findTraitWord(S.trait.t.word, S.trait.t.category)?.id : undefined];
      case 'invites': {
        const i = S.invites;
        if (i?.step === 'answer') return [...i.common, i.personal[i.players[i.turn]?.id]].map((q) => q?.id);
        const item = i?.step === 'show' ? i.show[i.idx] : undefined;
        return item?.kind === 'qui' ? [item.answer.questionId] : [item?.left.questionId, item?.right.questionId];
      }
      case 'coup': {
        const c = S.coup;
        if (c?.step === 'secret') return [c.k?.players[c.turn]?.mission];
        return c?.step === 'mission' ? [c.k?.players.find((p) => p.id === c.sel)?.mission] : [];
      }
    }
  })();
  return refsOf(ids);
}

/** Plain text, readable in a message: labels in the current language, each entry with the language it was written in. */
export function exportText(list: Feedback[], build: string): string {
  const t = T.fb;
  const entries = list.map((f, i) => [
    [`#${i + 1}`, new Date(f.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', f.build ? t.version(f.build) : '', f.lang, `${areaName(f.area)} (area=${f.area})`, f.rating ? `${f.rating}/5` : '', f.wording ? t.wording : ''].filter(Boolean).join(' · '),
    f.ref ? t.ref(f.ref) : '',
    f.text,
  ].filter(Boolean).join('\n'));
  return [`${t.exportTitle(list.length)}\n${t.version(build)}`, ...entries].join('\n\n');
}
