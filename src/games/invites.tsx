import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { buildShow, type InviteAnswer, type ShowItem } from '../core/others';
import { shuffle } from '../core/util';
import { INVITES_QUESTIONS, type InviteQuestion } from '../content/others';
import type { Player } from '../core/mytho';
import { T, lang, quote } from '../i18n';
import type { Props } from '../store';
import { Dot } from '../ui/Dot';
import { byId, FitName, Chip, ContentLangNote, Pass, Podium, QuitTop, Scores, textLang, Top } from '../ui/kit';
import { reportSheet } from '../ui/feedback';

type Q = Pick<InviteQuestion, 'id' | 'text' | 'sample'>;

export interface InvitesUI {
  step: 'intro' | 'pass' | 'answer' | 'ready' | 'show' | 'end';
  players: Player[];
  common: Q[];
  personal: Record<string, Q>;
  answers: InviteAnswer[];
  turn: number;
  show: ShowItem[];
  idx: number;
  scores: Record<string, number>;
}

export function Invites({ S, set }: Props) {
  const ui: InvitesUI = S.invites ?? { step: 'intro', players: [], common: [], personal: {}, answers: [], turn: 0, show: [], idx: 0, scores: {} };
  const up = (f: (u: InvitesUI) => InvitesUI) => set((s) => ({ ...s, invites: f(s.invites ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  const pl = ui.players;
  const quit = <QuitTop title={T.common.games.invites} report={reportSheet(S, set, 'invites')} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'intro' }))} />;

  if (ui.step === 'intro') {
    const enough = S.players.length >= 3;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.invites} onBack={home} />
        <ContentLangNote files={['invites']} />
        <div class="paper stack">
          <h2>{T.common.games.invites}</h2>
          <p>{T.invites.intro}</p>
        </div>
        <div class="paper stack">
          <strong>{T.invites.tonight}</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">{T.invites.needPlayers}</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.invites.editPlayers}</button>
        </div>
        <button class="btn block sticky-cta" disabled={!enough} onClick={() => set((s) => {
          const seen = s.seen.invites ?? [];
          // Unseen first (shuffle, then stable partition); common questions are duel candidates.
          const draw = (list: InviteQuestion[]) => { const sh = shuffle(list); return [...sh.filter((q) => !seen.includes(q.id)), ...sh.filter((q) => seen.includes(q.id))]; };
          const common = draw(INVITES_QUESTIONS.filter((q) => q.duel)).slice(0, 2);
          const rest = draw(INVITES_QUESTIONS.filter((q) => !q.duel));
          const personal = Object.fromEntries(s.players.map((p, i) => [p.id, rest[i % rest.length]]));
          const used = [...common, ...Object.values(personal)].map((q) => q.id);
          return { ...s, seen: { ...s.seen, invites: [...seen.filter((id) => !used.includes(id)), ...used].slice(-400) }, invites: { ...ui, step: 'pass', players: s.players, common, personal, answers: [], turn: 0, show: [], idx: 0, scores: Object.fromEntries(s.players.map((p) => [p.id, 0])) } };
        })}>{T.invites.answerQuestions}</button>
        {__NET__ !== 'native' && <details class="paper stack soon">
          <summary><strong>{T.demo.soonTitle}</strong></summary>
          <p>{T.demo.soonText}</p>
          <button class="ghost" onClick={() => set((s) => ({ ...s, toast: T.demo.demoToast }))}>{T.demo.demoLink}</button>
        </details>}
      </div>
    );
  }

  if (ui.step === 'pass') {
    const p = pl[ui.turn];
    return <Pass p={p} why={T.invites.passWhy} onReady={() => up((u) => ({ ...u, step: 'answer' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
  }

  if (ui.step === 'answer') {
    const p = pl[ui.turn];
    const qs = [...ui.common, ui.personal[p.id]];
    return <AnswerForm key={p.id} p={p} qs={qs} quit={quit} onDone={(texts) => up((u) => {
      const answers = [...u.answers, ...texts.flatMap((t, i) => (t.trim() ? [{ playerId: p.id, questionId: qs[i].id, question: qs[i].text, text: t.trim().slice(0, 80) }] : []))];
      const turn = u.turn + 1;
      return { ...u, answers, turn, step: turn >= u.players.length ? 'ready' : 'pass' };
    })} />;
  }

  if (ui.step === 'ready') {
    return (
      <div class="stack-lg">
        {quit}
        <div class="paper center stack">
          <h2>{T.invites.readyTitle}</h2>
          <p>{T.invites.readyText}</p>
        </div>
        <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, show: buildShow(u.answers), idx: 0, step: 'show' }))}>{T.invites.startShow}</button>
      </div>
    );
  }

  if (ui.step === 'show') {
    const item = ui.show[ui.idx];
    const next = (gains: Record<string, number>) => up((u) => {
      const scores = { ...u.scores };
      for (const [k, v] of Object.entries(gains)) scores[k] = (scores[k] ?? 0) + v;
      const idx = u.idx + 1;
      return { ...u, scores, idx, step: idx >= u.show.length ? 'end' : 'show' };
    });
    if (!item) return <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'end' }))}>{T.invites.seeScores}</button>;
    return (
      <div class="stack-lg">
        {quit}
        {item.kind === 'qui' ? <Qui key={ui.idx} item={item} players={pl} onNext={next} /> : <Duel key={ui.idx} item={item} players={pl} onNext={next} />}
        <p class="counter center">{T.invites.questionOf(ui.idx + 1, ui.show.length)}</p>
      </div>
    );
  }

  const ranked = pl.map((p) => ({ player: p, score: ui.scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
  return (
    <div class="stack-lg">
      <Top title={T.common.games.invites} onBack={() => set((s) => ({ ...s, screen: 'home', invites: { ...ui, step: 'intro' } }))} />
      <div class="paper stack">
        <h2 class="center">{T.invites.showOver}</h2>
        <Podium ranked={ranked} />
        {ranked.length > 3 && <Scores players={ranked.slice(3).map((r) => r.player)} of={ranked.map((r) => r.player)} scores={ui.scores} />}
      </div>
      <div class="row sticky-cta">
        <button class="btn grow" onClick={() => up((u) => ({ ...u, step: 'intro' }))}>{T.invites.newGame}</button>
        <button class="ghost grow" onClick={() => set((s) => ({ ...s, screen: 'home', invites: { ...ui, step: 'intro' } }))}>{T.invites.homeBtn}</button>
      </div>
    </div>
  );
}

function AnswerForm({ p, qs, onDone, quit }: { p: Player; qs: Q[]; onDone: (t: string[]) => void; quit: JSX.Element }) {
  const [texts, setTexts] = useState(qs.map(() => ''));
  const filled = texts.filter((t) => t.trim()).length;
  return (
    <div class="stack-lg">
      {quit}
      <div class="paper stack">
        <strong>{T.invites.yourTurn(p.name)}</strong>
        {qs.map((q, i) => (
          <div key={q.id}>
            <label class="lbl" for={'q' + i} lang={textLang(q.id)}>{q.text}</label>
            {/* A hint line, not a placeholder: an example is never cut on a narrow phone. */}
            {q.sample && !textLang(q.id) && <p class="hint" id={'ex' + i}>{T.invites.forExample(q.sample)}</p>}
            <input id={'q' + i} class="field" maxLength={80} aria-describedby={q.sample && !textLang(q.id) ? 'ex' + i : undefined} value={texts[i]} onInput={(e) => {
              const v = (e.target as HTMLInputElement).value;
              setTexts((ts) => ts.map((t, j) => (j === i ? v : t)));
            }} />
          </div>
        ))}
        <p class="muted"><small>{T.invites.answerHint}</small></p>
      </div>
      <button class="btn block sticky-cta" disabled={filled < 2} onClick={() => onDone(texts)}>{T.invites.submitSecret}</button>
    </div>
  );
}

function Qui({ item, players, onNext }: { item: Extract<ShowItem, { kind: 'qui' }>; players: Player[]; onNext: (g: Record<string, number>) => void }) {
  const [shown, setShown] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const author = byId(players, item.answer.playerId)!;
  return (
    <>
      <div class="paper stack reveal-in">
        <span class="kind">{T.invites.whoSaid}</span>
        <p lang={textLang(item.answer.questionId)}>{item.answer.question}</p>
        <div class="q">{quote(lang, item.answer.text)}</div>
        {shown && (
          <div class="stack">
            <div role="status"><span class="stamp truth stamp-in"><FitName>{T.invites.itWas(author.name)}</FitName></span></div>
            <strong>{T.invites.whoGotIt}</strong>
            <div class="choice-grid">
              {players.filter((p) => p.id !== author.id).map((p) => (
                <button key={p.id} class="ghost" aria-pressed={found.includes(p.id)} onClick={() => setFound((f) => (f.includes(p.id) ? f.filter((x) => x !== p.id) : [...f, p.id]))}><Dot p={p} size={28} /><span class="pname">{p.name}</span></button>
              ))}
            </div>
            <small>{T.invites.scoring(author.name)}</small>
          </div>
        )}
      </div>
      {!shown ? (
        <button class="btn block sticky-cta" onClick={() => setShown(true)}>{T.invites.reveal}</button>
      ) : (
        <button class="btn block sticky-cta" onClick={() => onNext(found.length ? Object.fromEntries(found.map((id) => [id, 1])) : { [author.id]: 2 })}>
          {found.length ? T.invites.confirm : T.invites.nobodyGotIt}
        </button>
      )}
    </>
  );
}

function Duel({ item, players, onNext }: { item: Extract<ShowItem, { kind: 'duel' }>; players: Player[]; onNext: (g: Record<string, number>) => void }) {
  const [shown, setShown] = useState(false);
  const L = byId(players, item.left.playerId)!;
  const R = byId(players, item.right.playerId)!;
  return (
    <>
      <div class="paper stack reveal-in">
        <span class="kind">{T.invites.duel}</span>
        <p lang={textLang(item.left.questionId)}>{item.question}</p>
        <div class="choice-grid">
          {[{ a: item.left, p: L }, { a: item.right, p: R }].map(({ a, p }) => (
            <div key={p.id} class="paper tight stack" style={{ boxShadow: 'none' }}>
              <div class="q" style={{ fontSize: '22px' }}>{quote(lang, a.text)}</div>
              {shown && <Chip p={p} />}
            </div>
          ))}
        </div>
        {!shown ? <small>{T.invites.duelBefore(L.name, R.name)}</small> : <small>{T.invites.duelVote}</small>}
      </div>
      {!shown ? <button class="btn block sticky-cta" onClick={() => setShown(true)}>{T.invites.reveal}</button> : (
        <div class="row sticky-cta">
          <button class="btn paper-btn grow" onClick={() => onNext({ [L.id]: 2 })}>{L.name}</button>
          <button class="btn paper-btn grow" onClick={() => onNext({ [R.id]: 2 })}>{R.name}</button>
        </div>
      )}
    </>
  );
}
