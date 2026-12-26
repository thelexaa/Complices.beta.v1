import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import {
  accuseChoices, hunterOf, killerAccuse, killerEliminate, killerEnd, killerFlash, killerNew, type FlashEvent, type KillerLog, type KillerState,
} from '../core/others';
import { pick, ranks } from '../core/util';
import { findMission, missionPool, MISSIONS } from '../content/others';
import { T } from '../i18n';
import { owns, type Props } from '../store';
import { Offer } from '../ui/screens';
import { ContentLangNote, FitName, Hold, Pass, QuitTop, textLang, Top, withLang } from '../ui/kit';
import { reportSheet } from '../ui/feedback';
import { Dot } from '../ui/Dot';

export interface CoupUI {
  step: 'setup' | 'pass' | 'secret' | 'dash' | 'who' | 'mpass' | 'mission' | 'out' | 'acc-target' | 'acc-mission' | 'flash' | 'end';
  k: KillerState | null;
  level: 1 | 2 | 3;
  turn: number;
  /** What the "who" picker is for. */
  intent: 'mission' | 'out' | 'accuse' | null;
  sel: string | null;
  target: string | null;
  choices: string[];
}

const LEVELS: { id: 1 | 2 | 3; key: 'soft' | 'spicy' | 'cheeky'; pack?: string }[] = [
  { id: 1, key: 'soft' },
  { id: 2, key: 'spicy' },
  { id: 3, key: 'cheeky', pack: 'culottees' },
];

const mission = (id: string | null) => findMission(id)?.text ?? '';

/** A log entry in the current language (entries of older saves already hold their text). */
function logText(l: KillerLog): string {
  if (!l.k) return l.text ?? '';
  const t = T.coup.log[l.k] as unknown as string | ((...a: (string | number)[]) => string);
  return typeof t === 'function' ? t(...(l.a ?? [])) : t;
}

function since(start: number, now = Date.now()): string {
  return T.coup.since(Math.floor((now - start) / 60000));
}

export function Coup({ S, set }: Props) {
  const ui: CoupUI = S.coup ?? { step: 'setup', k: null, level: 1, turn: 0, intent: null, sel: null, target: null, choices: [] };
  const up = (f: (u: CoupUI) => CoupUI) => set((s) => ({ ...s, coup: f(s.coup ?? ui) }));
  const home = () => set((s) => ({ ...s, screen: 'home' }));
  // No toast once the game is over: the end screen is already the news.
  const toast = (msg: string) => set((s) => ({ ...s, toast: s.coup?.k?.over ? null : msg }));
  const k = ui.k;
  const dash = (u: CoupUI): CoupUI => ({ ...u, step: 'dash', intent: null, sel: null, target: null, choices: [] });

  if (ui.step === 'setup' || !k) {
    const enough = S.players.length >= 3;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={home} />
        <ContentLangNote files={['coup']} />
        <div class="paper stack">
          <h2>{T.common.games.coup}</h2>
          <p>{T.coup.intro}</p>
          <p>{T.coup.counter}</p>
          <p class="muted">{T.coup.allNight}</p>
        </div>
        <div class="paper stack">
          <strong>{T.coup.players}</strong>
          <p>{T.coup.playerCount(S.players.length)}</p>
          {!enough && <p role="alert">{T.coup.needPlayers}</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>{T.coup.editPlayers}</button>
          <strong>{T.coup.intensity}</strong>
          <div class="options">
            {LEVELS.map((l) => {
              const locked = l.pack && !owns(S.ent, l.pack);
              return (
                <button key={l.id} class="option" aria-pressed={ui.level === l.id}
                  onClick={() => (locked ? set((s) => ({ ...s, sheet: l.pack! })) : up((u) => ({ ...u, level: l.id })))}>
                  <span>{locked ? T.coup.locked(T.coup.levels[l.key].name) : T.coup.levels[l.key].name}<br /><small>{T.coup.levels[l.key].hint}</small></span>
                </button>
              );
            })}
          </div>
          <p class="muted"><small>{T.coup.safety}</small></p>
        </div>
        <button class="btn block sticky-cta" disabled={!enough} onClick={() => set((s) => ({
          ...s, coup: { ...ui, k: killerNew(s.players, MISSIONS, ui.level, Date.now()), step: 'pass', turn: 0 },
        }))}>{T.coup.deal}</button>
      </div>
    );
  }

  const alive = k.players.filter((p) => p.alive);
  const ghosts = k.players.filter((p) => !p.alive);
  const P = (id: string | null) => k.players.find((p) => p.id === id);
  const quit = <QuitTop title={T.common.games.coup} report={reportSheet(S, set, 'coup')} onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', k: null }))} />;

  if (ui.step === 'pass') {
    const p = k.players[ui.turn];
    return <Pass p={p} why={T.coup.passWhy} onReady={() => up((u) => ({ ...u, step: 'secret' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
  }
  if (ui.step === 'secret' || ui.step === 'mission') {
    const p = ui.step === 'secret' ? k.players[ui.turn] : P(ui.sel)!;
    return <SecretMission key={p.id + ui.step} name={p.name} target={P(p.target)?.name ?? '—'} text={mission(p.mission)} textIn={textLang(p.mission ?? undefined)} rule={findMission(p.mission)?.rule} quit={quit}
      onNext={() => up((u) => {
        if (u.step === 'mission') return dash(u);
        return u.turn + 1 >= k.players.length ? dash(u) : { ...u, step: 'pass', turn: u.turn + 1 };
      })} />;
  }
  if (ui.step === 'mpass') {
    return <Pass p={P(ui.sel)!} why={T.coup.missionWhy} onReady={() => up((u) => ({ ...u, step: 'mission' }))} onPause={() => up(dash)} />;
  }
  if (ui.step === 'who') {
    const title = ui.intent === 'mission' ? T.coup.whoMission : ui.intent === 'out' ? T.coup.whoOut : T.coup.whoAccuses;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => up(dash)} backLabel={T.coup.back} />
        <div class="paper stack">
          <h3>{title}</h3>
          <div class="choice-grid">
            {alive.map((p) => (
              <button key={p.id} class="option" onClick={() => up((u) => ({
                ...u, sel: p.id, step: u.intent === 'mission' ? 'mpass' : u.intent === 'out' ? 'out' : 'acc-target',
              }))}>{p.name}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'out') {
    const v = P(ui.sel)!;
    const h = hunterOf(k, v.id);
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => up(dash)} backLabel={T.coup.back} />
        <div class="paper stack">
          <h3>{T.coup.confirmOut(v.name)}</h3>
          <p>{T.coup.outExplain}</p>
        </div>
        <button class="btn red block sticky-cta" disabled={!h} onClick={() => {
          up((u) => dash({ ...u, k: killerEliminate(u.k!, v.id, MISSIONS, Date.now()) }));
          if (h) toast(T.coup.trappedToast(h.name, v.name));
        }}>{T.coup.yesTrapped}</button>
      </div>
    );
  }
  if (ui.step === 'acc-target') {
    const me = P(ui.sel)!;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => up(dash)} backLabel={T.coup.back} />
        <div class="paper stack">
          <h3>{T.coup.whoHunts(me.name)}</h3>
          <p class="muted">{T.coup.shieldsLeft(me.shields)}</p>
          <div class="choice-grid">
            {alive.filter((p) => p.id !== me.id).map((p) => (
              <button key={p.id} class="option" onClick={() => up((u) => ({ ...u, target: p.id, choices: accuseChoices(u.k!, p.id, missionPool(p.mission)).map((m) => m.id), step: 'acc-mission' }))}>{p.name}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'acc-mission') {
    const me = P(ui.sel)!;
    const acc = P(ui.target)!;
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => up(dash)} backLabel={T.coup.back} />
        <div class="paper stack">
          <h3>{T.coup.whatMission(acc.name)}</h3>
          <div class="options">
            {ui.choices.map((id) => (
              <button key={id} class="option" onClick={() => {
                const res = killerAccuse(k, me.id, acc.id, id, MISSIONS, Date.now());
                up((u) => dash({ ...u, k: res.state }));
                const after = res.state.players.find((p) => p.id === me.id)!;
                toast(res.success
                  ? T.coup.unmaskedToast(acc.name, me.name)
                  : after.alive ? T.coup.lostShield(me.name) : T.coup.accuserOut(me.name));
              }}><span lang={textLang(id)}>{mission(id)}</span></button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'flash') {
    const fire = (kind: FlashEvent) => {
      up((u) => dash({ ...u, k: killerFlash(u.k!, kind, MISSIONS, Date.now()) }));
      toast(kind === 'double' ? T.coup.doubleToast : T.coup.everyoneToast);
    };
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => up(dash)} backLabel={T.coup.back} />
        <div class="paper stack">
          <h3>{T.coup.flash}</h3>
          <p>{T.coup.flashExplain}</p>
          <div class="options">
            <button class="option" onClick={() => fire('double')}>{T.coup.flashDouble}</button>
            <button class="option" onClick={() => fire('missions')}>{T.coup.flashMissions}</button>
            <button class="option" onClick={() => fire('swap')}>{T.coup.flashSwap}</button>
            <button class="option" onClick={() => fire(pick(['double', 'missions', 'swap'] as FlashEvent[]))}>{T.coup.random}</button>
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'end' || k.over) {
    const ranked = k.players.slice().sort((a, b) => b.points - a.points);
    const scorers = ranked.filter((p) => p.points > 0);
    const idle = ranked.filter((p) => p.points <= 0);
    const rk = ranks(ranked.map((p) => p.points));
    const rankOf = (p: (typeof ranked)[number]) => { const r = rk[ranked.indexOf(p)]; return T.common.rank(r, rk.filter((x) => x === r).length > 1); };
    const winners = scorers.filter((p) => p.points === scorers[0]?.points);
    // The regex only serves saves made before entries carried `feat` (all in French).
    const feats = k.log.filter((l) => l.feat || /a piégé|démasqué|dernier survivant/.test(l.text ?? ''));
    return (
      <div class="stack-lg">
        <Top title={T.common.games.coup} onBack={() => set((s) => ({ ...s, screen: 'home', coup: { ...ui, step: 'setup', k: null } }))} />
        <div class="paper stack">
          <h2 class="center">{T.coup.gameOver}</h2>
          {scorers[0] && (
            <div class="winner g-coup" role="status">
              <Dot p={scorers[0]} size={72} />
              <div class="who"><FitName>{T.coup.names(winners.map((p) => p.name))}</FitName></div>
              <div>{T.coup.winsWith(winners.length, T.common.pts(scorers[0].points))}</div>
            </div>
          )}
          <div class="scores">
            {scorers.slice(winners.length).map((p) => (
              <div class="score-row" key={p.id}><small class="rk">{rankOf(p)}</small><span class="chip"><Dot p={p} />{p.name}</span>{!p.alive && <small>{T.coup.ghost}</small>}<span class="pts">{T.common.pts(p.points)}</span></div>
            ))}
          </div>
          {idle.length > 0 && <p class="muted">{T.coup.noPoints(idle.map((p) => p.name))}</p>}
        </div>
        <div class="paper stack">
          <strong>{feats.length > 0 ? T.coup.feats(feats.length) : T.coup.film}</strong>
          <div class="log">{(feats.length > 0 ? feats : k.log.slice(1)).map((l, i) => <div key={i}>{l.at - k.startedAt >= 60000 && <strong>+{since(k.startedAt, l.at)} </strong>}{logText(l)}</div>)}</div>
        </div>
        <div class="row sticky-cta">
          <button class="btn grow" onClick={() => up((u) => ({ ...u, step: 'setup', k: null }))}>{T.coup.newGame}</button>
          <button class="ghost grow" onClick={() => set((s) => ({ ...s, screen: 'home', coup: { ...ui, step: 'setup', k: null } }))}>{T.coup.home}</button>
        </div>
        <Offer S={S} set={set} pack="culottees" />
      </div>
    );
  }
  return <Dash k={k} quit={quit} alive={alive} ghosts={ghosts}
    act={(intent) => up((u) => ({ ...u, step: 'who', intent }))}
    flash={() => up((u) => ({ ...u, step: 'flash' }))}
    end={() => up((u) => ({ ...u, k: u.k!.over ? u.k : killerEnd(u.k!, Date.now()), step: 'end' }))} />;
}

function Dash({ k, quit, alive, ghosts, act, flash, end }: {
  k: KillerState; quit: JSX.Element; alive: KillerState['players']; ghosts: KillerState['players'];
  act: (i: 'mission' | 'out' | 'accuse') => void; flash: () => void; end: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [askEnd, setAskEnd] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);
  const double = k.doubleUntil > now;
  return (
    <div class="stack-lg">
      {quit}
      <div class="row between on-table">
        <span>{T.coup.running(since(k.startedAt, now))}</span>
        {double && <span class="pill">{T.coup.doublePill}</span>}
      </div>
      <div class="dash-grid">
        <button class="btn" onClick={() => act('mission')}>{T.coup.seeMission}</button>
        <button class="btn outline-bad" onClick={() => act('out')}>{T.coup.gotTrapped}</button>
        <button class="btn gel" onClick={() => act('accuse')}>{T.coup.accuse}</button>
        <button class="btn paper-btn" onClick={flash}>{T.coup.flash}</button>
      </div>
      <div class="paper stack">
        <strong>{T.coup.alive(alive.length)}</strong>
        {alive.map((p) => (
          <div class="player-line" key={p.id}>
            <span class="chip"><Dot p={p} />{p.name}</span>
            <span class="shields grow" role="img" aria-label={T.coup.shields(p.shields)}>{[0, 1].map((i) => (
              <svg key={i} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 3L21 12L12 21L3 12z" fill={i < p.shields ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" /></svg>
            ))}</span>
            <strong>{T.common.pts(p.points)}</strong>
          </div>
        ))}
        {ghosts.length > 0 && <><strong>{T.coup.ghosts}</strong>{ghosts.map((p) => <div class="player-line dead" key={p.id}>{p.name}<small class="grow">{T.coup.out}</small><strong>{T.common.pts(p.points)}</strong></div>)}</>}
      </div>
      <div class="paper stack">
        <strong>{T.coup.journal}</strong>
        <div class="log">{k.log.slice().reverse().map((l, i) => <div key={i}>{l.at - k.startedAt >= 60000 && <strong>+{since(k.startedAt, l.at)} </strong>}{logText(l)}</div>)}</div>
      </div>
      {askEnd ? (
        <div class="row sticky-cta">
          <button class="btn red grow" onClick={end}>{T.coup.endNow}</button>
          <button class="ghost grow" onClick={() => setAskEnd(false)}>{T.coup.cancel}</button>
        </div>
      ) : <button class="ghost" style={{ width: '100%' }} onClick={() => setAskEnd(true)}>{T.coup.endGame}</button>}
    </div>
  );
}

function SecretMission({ name, target, text, textIn, rule, onNext, quit }: { name: string; target: string; text: string; textIn?: string; rule?: string; onNext: () => void; quit: JSX.Element }) {
  const [seen, setSeen] = useState(false);
  return (
    <div class="stack-lg">
      {quit}
      <p class="center"><strong>{name}</strong>, {T.coup.keepScreen}</p>
      <Hold onSeen={() => setSeen(true)}>
        <p>{T.coup.yourTarget}</p>
        <div class="secret-word">{target}</div>
        <p style={{ marginTop: '12px' }}><strong>{T.coup.yourMission}</strong> <span lang={textIn}>{text}</span></p>
        {rule && <p class="mission-rule">{withLang(T.coup.whatCounts(rule), [rule], textIn)}</p>}
      </Hold>
      <button class="btn block sticky-cta" disabled={!seen} onClick={onNext}>{T.coup.memorized}</button>
    </div>
  );
}
