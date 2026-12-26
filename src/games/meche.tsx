import { useEffect, useRef, useState } from 'preact/hooks';
import './meche.css';
import { alive, mecheExplode, mecheLives, mecheNew, mechePass, mecheRound, type MecheLevel, type MecheMode, type MechePrompt, type MecheState } from '../core/meche';
import { findPrompt, MECHE_PROMPTS } from '../content/meche';
import { T } from '../i18n';
import type { Props } from '../store';
import { ArmedButton, beep, byId, Chip, ContentLangNote, FitName, Haptics, Pass, QuitTop, tapOnce, textLang, Top } from '../ui/kit';
import { reportSheet } from '../ui/feedback';
import { Dot } from '../ui/Dot';

/** Test hook: on localhost only, `?fastfuse` makes the fuse burn 25 times faster. */
const FUSE_SPEED = typeof location !== 'undefined' && location.hostname === 'localhost' && /[?&]fastfuse\b/.test(location.search) ? 25 : 1;

export interface MecheUI {
  step: 'setup' | 'ready' | 'play' | 'paused' | 'boom' | 'end';
  mode: MecheMode;
  levels: MecheLevel[];
  custom: string[];
  mute: boolean;
  s: MecheState | null;
  /** Elapsed fuse time at the last pause, pass or explosion. */
  elapsed: number;
  /** « Autre thème » uses in the current round. */
  rerolls?: number;
}

const LEVELS: MecheLevel[] = ['facile', 'corse', 'epice', 'perso'];
const MAX_CUSTOM = 30;

const pool = (u: MecheUI): MechePrompt[] => [
  ...MECHE_PROMPTS.filter((p) => u.levels.includes(p.level)),
  ...(u.levels.includes('perso') ? u.custom.map((text) => ({ id: 'perso:' + text, text, level: 'perso' as const })) : []),
];

/** Delay between ticks: 900 ms at the start down to 220 ms after 40 s, whatever the fuse. */
export const tickGap = (elapsed: number) => 900 - 680 * Math.min(1, elapsed / 40000);

let ctx: AudioContext | null = null;
function boomSound() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const n = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    src.connect(g).connect(ctx.destination);
    src.start();
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.frequency.value = 70;
    og.gain.value = 0.3;
    o.connect(og).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch { /* no audio */ }
}

function Lives({ n, max = 3 }: { n: number; max?: number }) {
  return <span class="mc-dots" role="img" aria-label={T.meche.lives(n)}>{Array.from({ length: max }, (_, i) => i).map((i) => <span key={i} class={'mc-dot' + (i < n ? ' on' : '')} />)}</span>;
}

export function Meche({ S, set }: Props) {
  const ui: MecheUI = S.meche ?? { step: 'setup', mode: 'solo', levels: ['facile', 'corse'], custom: [], mute: false, s: null, elapsed: 0 };
  const up = (f: (u: MecheUI) => MecheUI) => set((s) => ({ ...s, meche: f(s.meche ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  const elapsedRef = useRef(ui.elapsed);
  const latestRef = useRef(ui);
  useEffect(() => { latestRef.current = ui; });
  // A round found in 'play' on mount comes from a reload: ask before restarting the fuse.
  const [reloaded, setReloaded] = useState(ui.step === 'play');
  const [draft, setDraft] = useState('');
  const bigRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  // The « pause ? » sheet holds the fuse: it resumes where it stopped when the sheet closes.
  const [asking, setAsking] = useState(false);
  const playing = ui.step === 'play' && !reloaded && !asking;

  const pause = () => up((u) => ({ ...u, step: 'paused', elapsed: elapsedRef.current }));

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let nextTick = elapsedRef.current;
    const id = setInterval(() => {
      const now = performance.now();
      elapsedRef.current += (now - last) * FUSE_SPEED;
      last = now;
      const u = latestRef.current;
      if (!u.s) return;
      if (elapsedRef.current >= u.s.fuseMs) {
        clearInterval(id);
        boomSound();
        up((x) => (x.s ? { ...x, s: mecheExplode(x.s), step: 'boom', elapsed: 0 } : x));
      } else if (elapsedRef.current >= nextTick) {
        if (!u.mute) beep(880, 40, 0.22);
        // The pulse is visual: it runs on the prompt card whatever the sound setting.
        for (const b of [bigRef.current, cardRef.current]) if (b) { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); }
        nextTick = elapsedRef.current + tickGap(elapsedRef.current);
      }
    }, 50);
    const vis = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      // Count the time burnt since the last tick, unless the round ended meanwhile.
      if (latestRef.current.step === 'play') elapsedRef.current += (performance.now() - last) * FUSE_SPEED;
      document.removeEventListener('visibilitychange', vis);
    };
  }, [playing]);

  /** Starts a round (or swaps the prompt) and records the picked prompt in `seen.meche`. */
  const go = (mk: (u: MecheUI, seen: string[]) => MecheUI) => set((st) => {
    const u = mk(st.meche ?? ui, st.seen.meche ?? []);
    const id = u.s?.prompt?.id;
    return { ...st, meche: u, seen: id && !(st.seen.meche ?? []).includes(id) ? { ...st.seen, meche: [...(st.seen.meche ?? []), id].slice(-400) } : st.seen };
  });
  const s = ui.s;
  const holder = s ? byId(s.players, s.holder) : undefined;

  if (ui.step === 'setup' || !s || !holder) {
    const enough = S.players.length >= 3;
    const toggle = (l: MecheLevel) => up((u) => {
      const on = u.levels.includes(l);
      if (on && u.levels.length === 1) return u;
      return { ...u, levels: on ? u.levels.filter((x) => x !== l) : [...u.levels, l] };
    });
    const add = () => {
      const t = draft.replace(/\s+/g, ' ').trim().slice(0, 60);
      const key = (x: string) => x.replace(/\s+/g, ' ').trim().toLowerCase();
      if (!t || ui.custom.length >= MAX_CUSTOM || ui.custom.some((c) => key(c) === key(t))) return;
      up((u) => ({ ...u, custom: [...u.custom, t] }));
      setDraft('');
    };
    const canStart = enough && pool(ui).length > 0;
    const needCustom = enough && pool(ui).length === 0;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.meche} onBack={home} />
        <ContentLangNote files={['meche']} />
        <div class="paper stack">
          <h2>{T.common.games.meche}</h2>
          <ol class="mc-steps">
            <li>{T.meche.step1}</li>
            <li>{T.meche.step2}</li>
            <li>{T.meche.step3}</li>
          </ol>
        </div>
        <div class="paper stack">
          <strong>{T.meche.players}</strong>
          <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
          {!enough && <p role="alert">{T.meche.needPlayers}</p>}
          <button class="ghost" onClick={() => set((x) => ({ ...x, screen: 'players' }))}>{T.meche.editPlayers}</button>
          <strong>{T.meche.mode}</strong>
          <div class="options">
            <button class="option" aria-pressed={ui.mode === 'solo'} onClick={() => up((u) => ({ ...u, mode: 'solo' }))}>{T.meche.solo}</button>
            <button class="option" aria-pressed={ui.mode === 'equipes'} onClick={() => up((u) => ({ ...u, mode: 'equipes' }))}>{T.meche.teams}</button>
          </div>
          {ui.mode === 'equipes' ? (
            <>
              <div class="mc-teams">
                {[0, 1].map((t) => (
                  <div key={t} class="mc-team">
                    <strong>{T.meche.team(t + 1)}</strong>
                    {S.players.filter((_, i) => i % 2 === t).map((p) => <div key={p.id}><Chip p={p} /></div>)}
                  </div>
                ))}
              </div>
              <p class="muted">{T.meche.teamsHint}</p>
            </>
          ) : <p class="muted">{T.meche.livesEach(mecheLives(S.players.length))}</p>}
          <strong>{T.meche.levelsTitle}</strong>
          <div class="options">
            {LEVELS.map((l) => <button key={l} class="option" aria-pressed={ui.levels.includes(l)} onClick={() => toggle(l)}>{T.meche.levels[l]}</button>)}
          </div>
          <p class="muted">{T.meche.levelsHint}</p>
          {ui.levels.includes('perso') && (
            <div class="stack">
              <div class="row">
                <input class="field grow" placeholder={T.meche.ownTopic} value={draft} maxLength={60} aria-label={T.meche.ownTopic}
                  onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') add(); }} style={{ flexBasis: '55%' }} />
                <button class="btn small paper-btn" disabled={!draft.trim() || ui.custom.length >= MAX_CUSTOM} onClick={add}>{T.meche.add}</button>
              </div>
              {ui.custom.length === 0 && <p class="muted">{T.meche.noCustom}</p>}
              {ui.custom.map((t, i) => (
                <div key={t} class="row between">
                  <span>{t}</span>
                  <button class="ghost" aria-label={T.meche.removeTopic(t)} onClick={() => up((u) => ({ ...u, custom: u.custom.filter((_, j) => j !== i) }))}>{T.meche.remove}</button>
                </div>
              ))}
            </div>
          )}
        </div>
        <button class="btn pink block sticky-cta" disabled={!canStart} onClick={() => {
          elapsedRef.current = 0;
          setReloaded(false);
          go((u, seen) => ({ ...u, s: mecheRound(mecheNew(S.players, u.mode), pool(u), Math.random, seen), step: 'ready', elapsed: 0, rerolls: 0 }));
        }}>{T.meche.light}</button>
        {needCustom && <p class="counter center" role="alert">{T.meche.needCustom}</p>}
      </div>
    );
  }

  const quit = <QuitTop title={T.common.games.meche} report={reportSheet(S, set, 'meche')} onAsk={setAsking}
    onPause={() => set((s) => ({ ...s, screen: 'home', meche: s.meche && s.meche.step === 'play' ? { ...s.meche, step: 'paused', elapsed: elapsedRef.current } : s.meche }))}
    onQuit={() => { elapsedRef.current = 0; up((u) => ({ ...u, step: 'setup', s: null, elapsed: 0 })); }} />;
  const teamOf = (id: string) => s.teams[id];

  if (ui.step === 'ready') {
    return (
      <div class="stack-lg">
        {quit}
        <Pass sub p={holder} onPause={() => set((s) => ({ ...s, screen: 'home' }))} cta={T.meche.light} why={T.meche.readyWhy(s.round)}
          onReady={() => { beep(660, 80); elapsedRef.current = 0; up((u) => ({ ...u, step: 'play', elapsed: 0 })); }} />
        <div class="paper center stack">
          <span class="kind">{T.meche.topic}</span>
          <div class="mc-prompt" lang={s.prompt && s.prompt.level !== 'perso' ? textLang(s.prompt.id) : undefined}>{s.prompt?.text ?? T.meche.fallbackPrompt}</div>
          {(ui.rerolls ?? 0) < 2 && pool(ui).length > 1 && (
            <button class="ghost" onClick={() => go((u, seen) => (u.s ? { ...u, s: mecheRound({ ...u.s, round: u.s.round - 1 }, pool(u), Math.random, seen), rerolls: (u.rerolls ?? 0) + 1 } : u))}>{T.meche.otherTopic}</button>
          )}
        </div>
      </div>
    );
  }

  if (ui.step === 'paused' || (ui.step === 'play' && reloaded)) {
    return (
      <div class="stack-lg">
        {quit}
        <div class="paper center stack">
          <h2>{T.meche.pause}</h2>
          <p>{T.meche.pausedText(holder.name)}</p>
        </div>
        <button class="btn mint block sticky-cta" onClick={() => { setReloaded(false); up((u) => ({ ...u, step: 'play' })); }}>{T.meche.resume}</button>
      </div>
    );
  }

  if (ui.step === 'boom') {
    const next = () => go((u, seen) => {
      if (!u.s) return u;
      if (u.s.over) return { ...u, step: 'end' };
      elapsedRef.current = 0;
      return { ...u, s: mecheRound(u.s, pool(u), Math.random, seen), step: 'ready', elapsed: 0, rerolls: 0 };
    });
    const loser = byId(s.players, s.lastLoser ?? s.holder) ?? holder;
    return (
      <div class="mc-boom" role="alert">
        <Haptics kind="boom" />
        <div class="bigword">{T.meche.boom}</div>
        <Dot p={loser} size={72} />
        <div class="mc-loser"><FitName>{loser.name}</FitName></div>
        <div class="mc-holder">{T.meche.losesRound}</div>
        {s.mode === 'solo'
          ? <div>{T.meche.nameColon(loser.name)} <Lives n={s.lives[loser.id] ?? 0} max={mecheLives(s.players.length)} /></div>
          : <div>{T.meche.pointFor(2 - (teamOf(loser.id) ?? 0))}</div>}
        <ArmedButton cls="btn paper-btn block" onClick={next}>{s.over ? T.meche.seeResult : T.meche.nextRound}</ArmedButton>
      </div>
    );
  }

  if (ui.step === 'end') {
    const w = s.winner;
    const headline = !w ? T.meche.nobodyWins : T.meche.wins(w.kind === 'player' ? byId(s.players, w.id)?.name ?? '' : T.meche.team(w.team + 1));
    const again = () => { elapsedRef.current = 0; go((u, seen) => ({ ...u, s: mecheRound(mecheNew(S.players, u.mode), pool(u), Math.random, seen), step: 'ready', elapsed: 0, rerolls: 0 })); };
    return (
      <div class="stack-lg">
        <Top title={T.common.games.meche} onBack={() => up((u) => ({ ...u, step: 'setup', s: null, elapsed: 0 }))} backLabel={T.meche.settings} />
        <div class="paper center stack">
          <div class="bigword">{headline}</div>
          {s.mode === 'equipes' && <p>{T.meche.score(s.teamScores[0], s.teamScores[1])}</p>}
        </div>
        <div class="paper stack">
          <strong>{T.meche.explosions}</strong>
          {s.history.map((h, i) => (
            <div key={i} class="row between">
              <span>{i + 1}. <span lang={ui.custom.includes(h.prompt) ? undefined : textLang(findPrompt(h.prompt)?.id)}>{h.prompt}</span></span>
              <span class="muted">{T.meche.historyLine(byId(s.players, h.loser)?.name ?? '', h.passes)}</span>
            </div>
          ))}
        </div>
        <div class="stack sticky-cta">
          <button class="btn pink block" onClick={again}>{T.meche.again}</button>
          <button class="btn paper-btn block" onClick={() => { up((u) => ({ ...u, step: 'setup', s: null, elapsed: 0 })); home(); }}>{T.meche.homeBtn}</button>
        </div>
      </div>
    );
  }

  // play: one column, exactly the screen high, no scrolling.
  const left = alive(s).length;
  return (
    <div class="mc-play">
      {quit}
      <div class="mc-card" ref={cardRef}>
        <span class="kind">{T.meche.round(s.round)}</span>
        <div class="mc-prompt" lang={s.prompt && s.prompt.level !== 'perso' ? textLang(s.prompt.id) : undefined}>{s.prompt?.text ?? T.meche.fallbackPrompt}</div>
      </div>
      <div class="mc-who">
        <Dot p={holder} size={40} />
        <div class="mc-whotxt">
          <div class="mc-name"><FitName>{holder.name}</FitName></div>
          {s.mode === 'solo'
            ? <div class="mc-info"><Lives n={s.lives[holder.id] ?? 0} max={mecheLives(s.players.length)} /><span>{T.meche.playersLeft(left)}</span></div>
            : <div class="mc-info"><strong class="mc-team-tag">{T.meche.team((s.teams[holder.id] ?? 0) + 1)}</strong><span>{T.meche.score(s.teamScores[0], s.teamScores[1])}</span></div>}
        </div>
      </div>
      <button ref={bigRef} class="btn pink block mc-big" onClick={() => tapOnce(() => up((u) => (u.s ? { ...u, s: mechePass(u.s), elapsed: elapsedRef.current } : u)))()}>{T.meche.answered}</button>
      <div class="row mc-tools">
        <button class="ghost" aria-pressed={ui.mute} onClick={() => up((u) => ({ ...u, mute: !u.mute }))}>{ui.mute ? T.meche.soundOff : T.meche.mute}</button>
        <button class="ghost" onClick={pause}>{T.meche.pause}</button>
      </div>
      <p class="mc-sr" aria-live="polite">{T.meche.turnLive(holder.name, left)}</p>
    </div>
  );
}
