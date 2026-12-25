import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  castVote, isLastRound, newGame, nextQuestion, ranking, revealOrder, scoreRound, startRound, startVote, submitAnswer,
  voters, type MythoState, type Player, type Question,
} from '../core/mytho';
import { NAME_TOKEN, pick } from '../core/util';
import { T, lang, quote } from '../i18n';
import { findByDecoy, idLang, QUESTIONS, questionLang } from '../content/mytho';
import { owns, type Props, type Store } from '../store';
import { Offer } from '../ui/screens';
import { canShareFiles, ONLINE, share } from '../native';
import { byId, Chip, ContentLangNote, FitName, Haptics, Lumieres, Pass, Podium, QText, QuitTop, Scores, tapOnce, Top, withLang } from '../ui/kit';
import { mask, maskNames, shareCard, shareFonts, PUBLIC_URL } from '../ui/share';
import { storeUrl } from '../native/links';
import { STORE } from '../build';

export type MythoMode = 'faits' | 'potins' | 'melange';

export interface MythoUI {
  step: 'setup' | 'intro' | 'pass' | 'write' | 'written' | 'vpass' | 'vote' | 'reveal' | 'scores' | 'end';
  mode: MythoMode;
  packs: string[];
  total: number;
  game: MythoState | null;
  order: string[];
  turn: number;
  note: 'truth' | 'again' | null;
  rev: number;
}

export const MODES: MythoMode[] = ['melange', 'faits', 'potins'];

export const MYTHO_PACKS = ['free', 'dossiers', 'fetes'] as const;

export function buildPool(S: Store, packs: string[]): Question[] {
  const ok = (id: string) => packs.includes(id) && owns(S.ent, id);
  const pool = QUESTIONS.filter((q) => ok(q.pack));
  if (ok('dossiers')) {
    S.customQ.forEach((text, i) => pool.push({ id: (S.customQFr.includes(text) ? 'custom-fr-' : 'custom-') + i + '-' + text.length, kind: 'potin', text, decoys: [], pack: 'dossiers' }));
  }
  return pool;
}

const rotate = <T,>(arr: T[], n: number) => (arr.length ? [...arr.slice(n % arr.length), ...arr.slice(0, n % arr.length)] : arr);

/** Starts the next round, preferring questions never seen in earlier games. */
function nextMytho(S: Store, ui: MythoUI): Store {
  const g = ui.game!;
  const seen = S.seen.mytho ?? [];
  const q = nextQuestion(buildPool(S, ui.packs), g, ui.mode, Math.random, seen);
  const game = startRound(g, q, Math.random, questionLang(q, lang));
  const mytho: MythoUI = { ...ui, game, step: 'intro', order: rotate(game.players.map((p) => p.id), game.history.length), turn: 0, note: null, rev: 0 };
  return { ...S, mytho, seen: { ...S.seen, mytho: [...seen.filter((id) => id !== q.id), q.id].slice(-400) } };
}

/* ------------------------------ shared pieces ------------------------------ */

/** `lang` attribute of a question's own texts: only when they are not in the interface language. */
export function textLang(qid: string) {
  const l = idLang(qid);
  return l && l !== lang ? (l === 'pt' ? 'pt-PT' : l) : undefined;
}
/** Same for a listed answer: a fact's truth or a ready-made lie, not something a player typed. */
export function answerLang(text: string, q: Question | undefined) {
  return q && (q.truth === text || q.decoys.includes(text)) ? textLang(q.id) : undefined;
}
/** Same, when the round is over and only the text is left (best lie). */
export const bestLang = (text: string) => answerLang(text, findByDecoy(text));

/** The sentence about the targeted player, with their name in bold. */
function About({ name }: { name: string }) {
  const who = T.mytho.aboutName(name);
  const [before, after] = T.mytho.about(who).split(who);
  return <p class="muted">{before}<strong>{who}</strong>{after}</p>;
}

export function QuestionCard({ qid, text, kind, index, total, target, compact }: { qid: string; text: string; kind: 'fait' | 'potin'; index: number; total: number; target?: Player; compact?: boolean }) {
  return (
    <div class={'paper stack' + (compact ? ' compact' : '')}>
      <div class="row between">
        <span class={'kind ' + kind}>{kind === 'fait' ? T.mytho.kindFact : T.mytho.kindGossip}</span>
        <span class="svc">{T.mytho.round(index + 1, total)}</span>
      </div>
      <div class="q" lang={textLang(qid)}><QText text={text} /></div>
      {target && <About name={target.name} />}
    </div>
  );
}

export function WriteBox({ qid, me, kind, isTarget, targetName, decoys, note, onSubmit }: {
  qid: string; me: Player; kind: 'fait' | 'potin'; isTarget: boolean; targetName?: string; decoys: string[]; note: 'truth' | 'again' | null; onSubmit: (t: string) => void;
}) {
  const [text, setText] = useState('');
  const submit = () => { if (text.trim()) { onSubmit(text); setText(''); } };
  return (
    <div class="paper stack">
      <label class="lbl" for="answer">
        {isTarget ? T.mytho.writeTruth(me.name) : kind === 'fait' ? T.mytho.writeFake(me.name) : T.mytho.writeGuess(me.name, targetName)}
      </label>
      {note === 'truth' && (
        <p role="alert"><strong>{T.mytho.foundTitle}</strong>{' '}{T.mytho.foundText}</p>
      )}
      {note === 'again' && <p role="alert"><strong>{T.mytho.againTitle}</strong>{' '}{T.mytho.againText}</p>}
      <textarea id="answer" class="field" lang={decoys.includes(text) ? textLang(qid) : undefined} maxLength={80} value={text} placeholder={isTarget ? T.mytho.phTruth : T.mytho.phLie}
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <div class="row between">
        {!isTarget && decoys.length > 0 ? (
          <button class="btn paper-btn small" onClick={() => setText(pick(decoys))}>{T.mytho.lieForMe}</button>
        ) : <span />}
        <span class="svc">{text.length}/80</span>
      </div>
      <button class="btn block sticky-cta" disabled={!text.trim()} onClick={submit}>{T.mytho.submit}</button>
    </div>
  );
}

/** `mine` marks the voter's own lie: shown (so every voter sees the same list) but not votable. */
export function VoteList({ title, options, onVote }: { title: string; options: { id: string; text: string; mine?: boolean; lang?: string }[]; onVote: (id: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div class="paper stack">
      <strong>{title}</strong>
      <div class="options" role="radiogroup">
        {options.map((o) => (
          <button key={o.id} class="option" role="radio" disabled={o.mine} aria-checked={sel === o.id} onClick={() => setSel(o.id)}>
            <span lang={o.lang}>{o.text || T.common.noAnswer}</span>{o.mine && <span class="tag">{T.mytho.yourAnswer}</span>}
          </button>
        ))}
      </div>
      <button class="btn block sticky-cta" disabled={!sel} onClick={() => sel && onVote(sel)}>{T.mytho.vote}</button>
    </div>
  );
}

export interface RevealItem { text: string; lang?: string; truth: boolean; authors: Player[]; voters: Player[] }

export function RevealCard({ qid, item, kind, source, note, caveat }: { qid: string; item: RevealItem; kind: 'fait' | 'potin'; source?: { label: string; url: string }; note?: string; caveat?: string }) {
  return (
    <>
    <Lumieres />
    <Haptics kind={item.truth ? 'success' : 'warning'} />
    <div class="paper reveal-card reveal-in stack" data-testid="reveal">
      <span class="svc">{T.mytho.votesFor(item.voters.length)}</span>
      <div class="answer" lang={item.lang}>{quote(lang, item.text || T.common.noAnswer)}</div>
      <div class="row voters-in">{item.voters.map((p) => <Chip key={p.id} p={p} />)}</div>
      {item.truth ? (
        <div role="status">
          <span class="stamp truth stamp-in"><FitName>{T.mytho.truth}</FitName></span>
          {kind === 'potin' && item.authors[0] && <p>{T.mytho.signedTruth(item.authors[0].name)}</p>}
          {note && <p class="mytho-note" lang={textLang(qid)}>{note}</p>}
          {source && <p class="source"><small>{T.mytho.source}{' '}<a href={source.url} target="_blank" rel="noopener noreferrer" lang={textLang(qid)}>{source.label}</a>{caveat ? <span lang={textLang(qid)}>{` (${caveat})`}</span> : ''}</small></p>}
        </div>
      ) : (
        <div role="status">
          <span class="stamp lie stamp-in"><FitName>{T.mytho.lie}</FitName></span>
          {item.voters.length > 0 && <div class="piege reveal-in">{T.mytho.fooled(item.voters.length)}</div>}
          <p>{T.mytho.inventedBy(item.authors.map((a) => a.name), item.voters.length)}</p>
        </div>
      )}
    </div>
    </>
  );
}

/** Shown where the image itself can be shared (native app, website on a phone); hidden otherwise. */
export function ShareButton({ url, name, onShare }: { url: string; name: string; onShare?: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(url).then((r) => r.blob()).then((b) => {
      const f = new File([b], name, { type: 'image/png' });
      if (alive && canShareFiles([f])) setFile(f);
    }).catch(() => {});
    return () => { alive = false; };
  }, [url]);
  if (!file) return null;
  return (
    <button class="btn block" onClick={() => {
      onShare?.();
      // Native app: the store page, never the website. The beta has no store page of its own: no link.
      void share({ files: [file], title: 'Complices', ...(__NET__ === 'native' ? { text: T.mytho.shareText, url: STORE ? storeUrl() : undefined } : { text: T.demo.shareTextUrl(PUBLIC_URL) }) });
    }}>{T.mytho.shareImage}</button>
  );
}

/** « Léa remporte la partie », or « Léa et Hugo remportent la partie ex æquo » when the top score is shared. */
export function winLine(ranked: { player: Player; score: number }[]): string {
  const top = ranked.filter((r) => r.score === ranked[0].score);
  return top.length > 1 ? T.mytho.winTie(top.map((r) => r.player.name)) : T.mytho.win(ranked[0].player.name);
}

export function ShareBlock({ game, color, ranked, quote, onShare }: { game: string; color: string; ranked: { player: Player; score: number }[]; quote?: { label: string; text: string }; onShare?: () => void }) {
  const [names, setNames] = useState(false);
  // The drawing waits for the fonts; once they are there it is drawn a second time.
  const [fonts, setFonts] = useState(0);
  useEffect(() => { void shareFonts().then(() => setFonts(1)); }, []);
  // Title and rows come from the same list: hidden names stay hidden everywhere on the image.
  const shown = names ? ranked : ranked.map((r) => ({ ...r, player: { ...r.player, name: mask(r.player.name) } }));
  const headline = winLine(shown);
  const url = useMemo(
    () => {
      // Names unchecked: the quote must not show a first name either.
      const hide = (t: string) => (names ? t : maskNames(t, ranked.map((r) => r.player.name)));
      return shareCard({
        game, color, headline, lines: shown.map((r) => ({ name: r.player.name, score: T.common.pts(r.score) })),
        quote: quote && { label: hide(quote.label), text: hide(quote.text) },
      });
    },
    [names, ranked, headline, quote?.label, quote?.text, fonts],
  );
  return (
    <details class="paper sharecard">
      <summary><strong>{T.mytho.shareTitle}</strong></summary>
      <div class="stack">
      <p class="muted">{__NET__ === 'native' ? T.mytho.shareHintNative : T.demo.shareHintWeb}</p>
      {url && <img src={url} alt={T.mytho.shareAlt} />}
      {url && <ShareButton url={url} name={T.mytho.fileName} onShare={onShare} />}
      <label class="row"><input type="checkbox" checked={names} onChange={(e) => setNames((e.target as HTMLInputElement).checked)} /> {T.mytho.shareNames}</label>
      </div>
    </details>
  );
}

/* --------------------------------- game ---------------------------------- */

export function Mytho({ S, set }: Props) {
  // Big groups get shorter games: each round costs two passes of the phone per player.
  const ui: MythoUI = S.mytho ?? { step: 'setup', mode: 'melange', packs: ['free'], total: S.players.length >= 7 ? 5 : 8, game: null, order: [], turn: 0, note: null, rev: 0 };
  const up = (f: (u: MythoUI) => MythoUI) => set((s) => ({ ...s, mytho: f(s.mytho ?? ui) }));
  const g = ui.game;
  const r = g?.round;
  const cur = byId(g?.players ?? [], ui.order[ui.turn]);

  if (ui.step === 'setup' || !g || !r) {
    return <Setup S={S} set={set} ui={ui} up={up} />;
  }

  const quit = <QuitTop title={T.common.games.mytho} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', game: null }))} />;

  switch (ui.step) {
    case 'intro':
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard qid={r.question.id} text={r.text} kind={r.question.kind} index={r.index} total={g.total} target={byId(g.players, r.targetId)} />
          <p class="center">{T.mytho.introText(r.targetId ? String(byId(g.players, r.targetId)?.name) : undefined)}</p>
          {r.targetId && <p class="center"><small>{T.mytho.introTarget}</small></p>}
          <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'pass' }))}>{T.mytho.letsWrite}</button>
          <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => nextMytho(s, { ...s.mytho!, game: { ...s.mytho!.game!, round: null } }))}>{T.mytho.changeQuestion}</button>
        </div>
      );
    case 'pass':
      return <Pass p={cur!} why={T.mytho.passWrite} onReady={() => up((u) => ({ ...u, step: 'write' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
    case 'write': {
      const isTarget = r.targetId === cur!.id;
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard qid={r.question.id} text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <WriteBox qid={r.question.id} key={cur!.id + ui.note} me={cur!} kind={r.question.kind} isTarget={isTarget} targetName={byId(g.players, r.targetId)?.name} decoys={r.question.decoys.filter((d) => !Object.values(r.answers).includes(d))} note={ui.note}
            onSubmit={(t) => up((u) => {
              const res = submitAnswer(u.game!, cur!.id, t);
              if (res.result === 'truth') return { ...u, game: res.state, note: 'truth' };
              if (res.result === 'truth-again') return { ...u, game: res.state, note: 'again' };
              if (res.result === 'empty') return u;
              const turn = u.turn + 1;
              return { ...u, game: res.state, note: null, turn, step: turn >= u.order.length ? 'written' : 'pass' };
            })} />
          <p class="counter center">{T.mytho.answerCount(ui.turn + 1, ui.order.length)}</p>
        </div>
      );
    }
    case 'written':
      return (
        <div class="stack-lg">
          {quit}
          <div class="paper center stack">
            <h2>{T.mytho.allInTitle}</h2>
            <p>{T.mytho.allInText}</p>
          </div>
          <button class="btn block sticky-cta" onClick={() => up((u) => {
            const game = startVote(u.game!);
            return { ...u, game, order: rotate(voters(game), game.history.length + 1), turn: 0, step: 'vpass' };
          })}>{T.mytho.goVote}</button>
        </div>
      );
    case 'vpass':
      return <Pass p={cur!} why={T.mytho.passVote} onReady={() => up((u) => ({ ...u, step: 'vote' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
    case 'vote':
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard qid={r.question.id} text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <VoteList key={cur!.id} title={T.mytho.whichFor(cur!.name)} options={r.options.map((o) => ({ id: o.id, text: o.text, lang: answerLang(o.text, r.question), mine: !o.truth && o.authors.includes(cur!.id) }))}
            onVote={(id) => up((u) => {
              const game = castVote(u.game!, cur!.id, id);
              const turn = u.turn + 1;
              if (turn >= u.order.length) return { ...u, game: scoreRound(game), turn, step: 'reveal', rev: 0 };
              return { ...u, game, turn, step: 'vpass' };
            })} />
          <p class="counter center">{T.mytho.voteCount(ui.turn + 1, ui.order.length)}</p>
        </div>
      );
    case 'reveal': {
      const items = revealOrder(r);
      const o = items[Math.min(ui.rev, items.length - 1)];
      const item: RevealItem = {
        text: o.text, lang: answerLang(o.text, r.question), truth: o.truth,
        authors: o.authors.map((id) => byId(g.players, id)!).filter(Boolean),
        voters: Object.entries(r.votes).filter(([, v]) => v === o.id).map(([pid]) => byId(g.players, pid)!).filter(Boolean),
      };
      const last = ui.rev >= items.length - 1;
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard qid={r.question.id} compact text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <RevealCard qid={r.question.id} key={ui.rev} item={item} kind={r.question.kind} source={r.question.source} note={r.question.note} caveat={r.question.caveat} />
          <button class="btn block sticky-cta" onClick={tapOnce(() => up((u) => (u.rev !== ui.rev ? u : { ...u, rev: u.rev + 1, step: last ? 'scores' : 'reveal' })))}>
            {last ? T.mytho.seePoints : T.mytho.nextAnswer}
          </button>
          <p class="counter center">{T.mytho.revealCount(ui.rev + 1, items.length)}</p>
        </div>
      );
    }
    case 'scores': {
      const ignored = r.options.filter((o) => !o.truth && !Object.values(r.votes).includes(o.id));
      return (
        <div class="stack-lg">
          {quit}
          <div class="paper stack">
            <h2>{T.mytho.points}</h2>
            {r.found.length > 0 && <p>{T.mytho.foundByWriting(r.found.map((id) => String(byId(g.players, id)?.name)))}</p>}
            <Scores players={g.players} scores={g.scores} gains={r.gains} />
            {ignored.length > 0 && <p class="muted">{withLang(T.mytho.nobodyBelieved(ignored.map((o) => quote(lang, o.text))), ignored.filter((o) => answerLang(o.text, r.question)).map((o) => o.text), textLang(r.question.id))}</p>}
          </div>
          {isLastRound(g) ? (
            <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'end' }))}>{T.mytho.seePodium}</button>
          ) : (
            <button class="btn block sticky-cta" onClick={() => set((s) => (s.mytho?.step === 'scores' ? nextMytho(s, s.mytho) : s))}>
              {g.history.length === g.total - 1 ? T.mytho.lastRound : T.mytho.nextRound}
            </button>
          )}
        </div>
      );
    }
    case 'end': {
      const ranked = ranking(g);
      const leave = () => set((s) => ({ ...s, screen: 'home', mytho: { ...ui, step: 'setup', game: null } }));
      return (
        <div class="stack-lg">
          <Top title={T.common.games.mytho} onBack={leave} />
          <div class="paper stack">
            <h2 class="center">{T.mytho.podium}</h2>
            <Podium ranked={ranked} />
            {ranked.length > 3 && <Scores players={ranked.slice(3).map((r) => r.player)} of={ranked.map((r) => r.player)} scores={g.scores} />}
          </div>
          {g.best && (
            <div class="paper stack">
              <strong>{T.mytho.best}</strong>
              <div class="q" lang={bestLang(g.best.text)}>{quote(lang, g.best.text)}</div>
              <p>{T.mytho.bestBy(g.best.authors.map((id) => String(byId(g.players, id)?.name)), g.best.fooled)}</p>
            </div>
          )}
          <div class="row sticky-cta">
            <button class="btn grow" onClick={() => set((s) => nextMytho(s, { ...ui, game: newGame(s.players, ui.total) }))}>{T.mytho.replay}</button>
            <button class="ghost grow" onClick={leave}>{T.common.home}</button>
          </div>
          <ShareBlock game={T.common.games.mytho} color="#ffd23a" ranked={ranked}
            quote={g.best ? { label: T.mytho.best, text: g.best.text } : undefined}
            onShare={() => set((s) => ({ ...s, stats: { ...s.stats, shares: s.stats.shares + 1 } }))} />
          <Offer S={S} set={set} pack="dossiers" />
        </div>
      );
    }
  }
  return null;
}

function Setup({ S, set, ui, up }: Props & { ui: MythoUI; up: (f: (u: MythoUI) => MythoUI) => void }) {
  const enough = S.players.length >= 3;
  const [custom, setCustom] = useState('');
  const hasDossiers = owns(S.ent, 'dossiers');
  // The name token is shown in the current language; all three are accepted.
  const token = (text: string) => text.replaceAll('{nom}', T.mytho.tokenName);
  return (
    <div class="stack-lg">
      <Top title={T.common.games.mytho} onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      <ContentLangNote files={['faits', 'potins']} />
      <div class="paper stack">
        <h2>{T.common.games.mytho}</h2>
        <p>{T.mytho.rules}</p>
      </div>
      <div class="paper stack">
        <strong>{T.mytho.players}</strong>
        <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
        {!enough && <p role="alert">{T.mytho.needPlayers}</p>}
        <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.mytho.editPlayers}</button>
      </div>
      <div class="paper stack">
        <strong>{T.mytho.questions}</strong>
        <div class="options">
          {MODES.map((m) => (
            <button key={m} class="option" aria-pressed={ui.mode === m} onClick={() => up((u) => ({ ...u, mode: m }))}>
              <span>{T.mytho.modes[m].label}<br /><small>{T.mytho.modes[m].hint}</small></span>
            </button>
          ))}
        </div>
        <strong>{T.mytho.rounds}</strong>
        <div class="row">
          {[5, 8, 12].map((n) => <button key={n} class="ghost" aria-pressed={ui.total === n} onClick={() => up((u) => ({ ...u, total: n }))}>{n}</button>)}
        </div>
      </div>
      <div class="paper stack">
        <strong>{T.mytho.packs}</strong>
        {MYTHO_PACKS.map((id) => {
          const owned = owns(S.ent, id);
          const on = ui.packs.includes(id);
          return (
            <div class="row between" key={id}>
              <div><strong>{id === 'free' ? T.mytho.packFree : T.common.packs[id].name}</strong><br /><small>{T.mytho.packNotes[id]}</small></div>
              {id === 'free' ? <span class="owned">{T.mytho.included}</span> : owned ? (
                <button class="ghost" aria-pressed={on} onClick={() => up((u) => ({ ...u, packs: on ? u.packs.filter((x) => x !== id) : [...u.packs, id] }))}>{on ? T.mytho.enabled : T.mytho.enable}</button>
              ) : (
                <button class="ghost" onClick={() => set((s) => ({ ...s, sheet: id }))}>{T.mytho.unlock}</button>
              )}
            </div>
          );
        })}
      </div>
      {hasDossiers && ui.packs.includes('dossiers') && (
        <div class="paper stack">
          <strong>{T.mytho.customTitle}</strong>
          <p class="muted">{token(T.mytho.customHelp)}</p>
          {S.customQ.map((q, i) => (
            <div class="row between" key={i}><span>{q.replace(NAME_TOKEN, '…')}</span><button class="link" onClick={() => set((s) => ({ ...s, customQ: s.customQ.filter((_, j) => j !== i) }))}>{T.mytho.remove}</button></div>
          ))}
          <input class="field" value={custom} placeholder={token(T.mytho.customPlaceholder)} onInput={(e) => setCustom((e.target as HTMLInputElement).value)} />
          <div class="row">
            <button class="ghost" onClick={() => setCustom((c) => c + T.mytho.tokenName)}>{token(T.mytho.insertName)}</button>
            <button class="ghost" onClick={() => setCustom((c) => c + ' ___')}>{T.mytho.insertBlank}</button>
            <button class="btn small" disabled={!NAME_TOKEN.test(custom)} onClick={() => {
              const t = custom.includes('___') ? custom : T.mytho.withBlank(custom);
              const q = t.slice(0, 140);
              set((s) => ({ ...s, customQ: [...s.customQ, q], customQFr: lang === 'fr' ? [...s.customQFr, q] : s.customQFr.filter((x) => x !== q) }));
              setCustom('');
            }}>{T.mytho.add}</button>
          </div>
        </div>
      )}
      <button class="btn block sticky-cta" disabled={!enough} onClick={() => set((s) => nextMytho(s, { ...ui, game: newGame(s.players, ui.total) }))}>{T.mytho.start}</button>
      {ONLINE && <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => ({ ...s, screen: 'host' }))}>{T.demo.ownPhones}</button>}
    </div>
  );
}
