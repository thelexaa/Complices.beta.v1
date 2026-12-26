import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { compatibility, compatKey, duelScore, synchroNew, synchroNextPair, synchroRound, synchroStart, SYNCHRO_MAX, type SynchroState } from '../core/others';
import { pick } from '../core/util';
import { findSynchroRule, findSynchroWord, SYNCHRO_RULES, SYNCHRO_WORDS } from '../content/others';
import { T, lang, quote } from '../i18n';
import type { Props } from '../store';
import { idLang } from '../core/util';
import { beep, byId, Chip, contentLang, ContentLangNote, Haptics, QuitTop, textLang, Top, withLang } from '../ui/kit';
import { reportSheet } from '../ui/feedback';

export interface SynchroUI {
  step: 'setup' | 'duel' | 'count' | 'judge' | 'result' | 'board';
  s: SynchroState;
  start: string;
  /** Id of the start word: some words are spelled alike in two languages. Absent from old saves. */
  startId?: string;
  rule: string;
}

const compatLabel = (score: number) => T.synchro.compat[compatKey(score)];

/** Rule by id, in any language; an unknown value (old save holding a label) falls back to the first rule. */
const ruleOf = (id: string) => findSynchroRule(id) ?? SYNCHRO_RULES[0];
/** The rule picked in the setup list: one of the current language (the first after a language switch). */
const picked = (id: string) => SYNCHRO_RULES.find((r) => r.id === id) ?? SYNCHRO_RULES[0];

/** Draws a start word, preferring ids not seen yet, and records it in `seen.synchro`. */
function drawStart(seen: string[]) {
  const fresh = SYNCHRO_WORDS.filter((w) => !seen.includes(w.id));
  const w = pick(fresh.length ? fresh : SYNCHRO_WORDS);
  return { word: w.word, id: w.id, seen: (fresh.length ? [...seen, w.id] : [w.id]).slice(-400) };
}

export function Synchro({ S, set }: Props) {
  const ui: SynchroUI = S.synchro ?? { step: 'setup', s: synchroNew(S.players), start: '', rule: SYNCHRO_RULES[0].id };
  const up = (f: (u: SynchroUI) => SynchroUI) => set((s) => ({ ...s, synchro: f(s.synchro ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  const c = ui.s.current;
  const pl = ui.s.players;
  const A = byId(pl, c?.a);
  const B = byId(pl, c?.b);
  const startId = ui.startId ?? findSynchroWord(ui.start)?.id;
  const startLang = textLang(startId);
  const newDuel = () => set((st) => {
    const u = st.synchro ?? ui;
    const d = drawStart(st.seen.synchro ?? []);
    const s = synchroStart(u.s, synchroNextPair(u.s));
    return { ...st, seen: { ...st.seen, synchro: d.seen }, synchro: { ...u, s, step: 'duel', start: d.word, startId: d.id, rule: picked(u.rule).id } };
  });

  if (ui.step === 'setup' || !c || !A || !B) {
    const enough = S.players.length >= 2;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.synchro} onBack={home} />
        <ContentLangNote files={['synchro']} />
        <div class="paper stack">
          <h2>{T.common.games.synchro}</h2>
          <p>{T.synchro.intro}</p>
          <p class="muted">{T.synchro.example}</p>
        </div>
        <div class="paper stack">
          <strong>{T.synchro.players}</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">{T.synchro.needPlayers}</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.synchro.editPlayers}</button>
          <strong>{T.synchro.rule}</strong>
          <div class="options">
            {SYNCHRO_RULES.map((r) => <button key={r.id} class="option" aria-pressed={picked(ui.rule).id === r.id} onClick={() => up((u) => ({ ...u, rule: r.id }))}><span lang={contentLang('synchro')}>{r.label}</span></button>)}
          </div>
        </div>
        <button class="btn pink block sticky-cta" disabled={!enough} onClick={() => set((s) => {
          const ids = (ps: { id: string }[]) => ps.map((p) => p.id).sort().join();
          const base = s.synchro && ids(s.synchro.s.players) === ids(s.players) ? s.synchro : { ...ui, s: synchroNew(s.players) };
          const st = synchroStart(base.s, synchroNextPair(base.s));
          const d = drawStart(s.seen.synchro ?? []);
          return { ...s, seen: { ...s.seen, synchro: d.seen }, synchro: { ...base, rule: picked(ui.rule).id, s: st, step: 'duel', start: d.word, startId: d.id } };
        })}>{T.synchro.firstDuel}</button>
      </div>
    );
  }

  const quit = <QuitTop title={T.common.games.synchro} report={reportSheet(S, set, 'synchro')} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', s: { ...u.s, current: null } }))} />;
  const lastWords = c.words[c.words.length - 1];

  if (ui.step === 'duel') {
    return (
      <div class="stack-lg">
        {quit}
        <div class="vs">
          <div class="who"><Chip p={A} fit /></div><div class="display">{T.synchro.and}</div><div class="who"><Chip p={B} fit /></div>
        </div>
        <div class="paper center stack">
          {c.rounds === 0 ? (
            <>
              <p>{T.synchro.startWord}</p>
              <div class="bigword" lang={startLang}>{ui.start}</div>
              <p class="muted">{withLang(T.synchro.sayStart(quote(lang, ui.start)), [ui.start], startLang)}</p>
            </>
          ) : lastWords && (lastWords[0] || lastWords[1]) ? (
            <>
              <p>{T.synchro.lastWords}</p>
              <div class="bigword">{lastWords[0] || '…'}</div>
              <div class="display">+</div>
              <div class="bigword">{lastWords[1] || '…'}</div>
              <p class="muted">{T.synchro.link}</p>
            </>
          ) : (
            <p>{T.synchro.linkFromMemory}</p>
          )}
          <p><span class="pill" lang={textLang(ruleOf(ui.rule).id)}>{ruleOf(ui.rule).short}</span></p>
        </div>
        <button class="btn pink block sticky-cta" onClick={() => { beep(523); up((u) => ({ ...u, step: 'count' })); }}>{T.synchro.go}</button>
        <p class="counter center">{T.synchro.attempt(c.rounds + 1, SYNCHRO_MAX)}</p>
      </div>
    );
  }

  if (ui.step === 'count') return <Countdown onDone={() => up((u) => ({ ...u, step: 'judge' }))} />;

  if (ui.step === 'judge') return <Judge key={c.rounds} a={A.name} b={B.name} quit={quit} onJudge={(m, wa, wb) => up((u) => {
    const s = synchroRound(u.s, m, wa, wb, idLang(startId ?? '') ?? lang);
    return { ...u, s, step: s.current!.success === null ? 'duel' : 'result' };
  })} />;

  if (ui.step === 'result') {
    const score = duelScore(c);
    return (
      <div class="stack-lg">
        <Top title={T.common.games.synchro} onBack={home} />
        <div class="paper center stack">
          <div class="bigword">{c.success ? T.synchro.win : T.synchro.lose}</div>
          <p>{c.success ? T.synchro.met(A.name, B.name, c.rounds) : T.synchro.missed(A.name, B.name, SYNCHRO_MAX)}</p>
          <div class="meter" aria-label={T.synchro.meter(score)}><div style={{ width: score + '%' }} /></div>
          <strong>{T.synchro.scoreLine(score, compatLabel(score))}</strong>
          {c.words.some(([x, y]) => x || y) && (
            <p class="muted">{withLang(T.synchro.chain([ui.start, ...c.words.map(([x, y]) => (x && y ? `${x} / ${y}` : x || y || '…'))]), [ui.start], startLang)}</p>
          )}
        </div>
        <button class="btn pink block sticky-cta" onClick={newDuel}>{T.synchro.nextDuel}</button>
        <button class="ghost" style={{ width: '100%' }} onClick={() => up((u) => ({ ...u, step: 'board' }))}>{T.synchro.board}</button>
      </div>
    );
  }

  // board
  const list = compatibility(ui.s);
  return (
    <div class="stack-lg">
      <Top title={T.common.games.synchro} onBack={home} />
      <div class="paper stack">
        <h2>{T.synchro.duos}</h2>
        {list.length === 0 && <p>{T.synchro.noDuel}</p>}
        {list.map((e, i) => (
          <div key={e.a + e.b} class="stack">
            <div class="row between"><span><Chip p={byId(pl, e.a)} /> <Chip p={byId(pl, e.b)} /></span><strong>{e.score}</strong></div>
            <div class="meter"><div style={{ width: e.score + '%' }} /></div>
            <small>{i === 0 && e.score > 0 ? T.synchro.best(compatLabel(e.score).toLowerCase()) : compatLabel(e.score).toLowerCase()}{e.games > 1 ? `, ${T.synchro.duels(e.games)}` : ''}</small>
          </div>
        ))}
      </div>
      <button class="btn pink block sticky-cta" onClick={newDuel}>{T.synchro.nextDuel}</button>
    </div>
  );
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    const ts = [
      setTimeout(() => { setN(2); beep(523); }, 800),
      setTimeout(() => { setN(1); beep(523); }, 1600),
      setTimeout(() => { setN(0); beep(1046, 300); }, 2400),
      setTimeout(onDone, 3600),
    ];
    return () => ts.forEach(clearTimeout);
  }, []);
  return (
    <div class="passwrap center" aria-live="assertive">
      <div key={n} class={'count count-anim' + (n === 0 ? ' go' : '')}>{n === 0 ? T.synchro.top : n}</div>
      {n === 0 && <Haptics kind="medium" />}
    </div>
  );
}

function Judge({ a, b, onJudge, quit }: { a: string; b: string; onJudge: (match: boolean, wa: string, wb: string) => void; quit: JSX.Element }) {
  const [wa, setWa] = useState('');
  const [wb, setWb] = useState('');
  return (
    <div class="stack-lg">
      {quit}
      <div class="paper stack">
        <h2>{T.synchro.sameQuestion}</h2>
        <p class="muted">{T.synchro.optional}</p>
        <div class="row duo">
          <input class="field grow" placeholder={T.synchro.wordOf(a)} value={wa} maxLength={30} onInput={(e) => setWa((e.target as HTMLInputElement).value)} />
          <input class="field grow" placeholder={T.synchro.wordOf(b)} value={wb} maxLength={30} onInput={(e) => setWb((e.target as HTMLInputElement).value)} />
        </div>
      </div>
      <button class="btn mint block sticky-cta" onClick={() => onJudge(true, wa.trim(), wb.trim())}>{T.synchro.same}</button>
      <button class="ghost" style={{ width: '100%', minHeight: '52px' }} onClick={() => onJudge(false, wa.trim(), wb.trim())}>{T.synchro.different}</button>
    </div>
  );
}
