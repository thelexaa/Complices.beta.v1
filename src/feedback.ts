/** Beta tester feedback: what a report points at, and the text the tester copies or shares. DOM-free. */
import { findTraitWord } from './content/others';
import { T } from './i18n';
import type { Feedback, FeedbackArea, GameId, Store } from './store';

export const areaName = (a: FeedbackArea): string => (a in T.demo.fb.areas ? T.demo.fb.areas[a as keyof typeof T.demo.fb.areas] : T.common.games[a as GameId]);

/** Content ids on screen in a game (never their text: some are secret). */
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
  return [...new Set(ids.filter(Boolean))].join(' ') || undefined;
}

/** Plain text, readable in a message: labels in the current language, each entry with the language it was written in. */
export function exportText(list: Feedback[], build: string): string {
  const t = T.demo.fb;
  const entries = list.map((f, i) => [
    [`#${i + 1}`, new Date(f.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', f.lang, areaName(f.area), f.rating ? `${f.rating}/5` : '', f.wording ? t.wording : ''].filter(Boolean).join(' · '),
    f.ref ? t.ref(f.ref) : '',
    f.text,
  ].filter(Boolean).join('\n'));
  return [`${t.exportTitle(list.length)}\n${t.version(build)}`, ...entries].join('\n\n');
}
