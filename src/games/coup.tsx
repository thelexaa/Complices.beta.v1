import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import {
  accuseChoices, hunterOf, killerAccuse, killerEliminate, killerEnd, killerFlash, killerNew, type FlashEvent, type KillerState,
} from '../core/others';
import { deNom, pick, ptsText, rankLabel, ranks } from '../core/util';
import { MISSIONS } from '../content/others';
import { owns, type Props } from '../store';
import { Offer } from '../ui/screens';
import { Hold, Pass, QuitTop, Top } from '../ui/kit';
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

const LEVELS: { id: 1 | 2 | 3; name: string; hint: string; pack?: string }[] = [
  { id: 1, name: 'Douce', hint: 'Faire dire un mot, faire tenir un objet…' },
  { id: 2, name: 'Piquante', hint: 'Faire danser, faire parler avec un accent…' },
  { id: 3, name: 'Culottée', hint: 'Faire chanter un refrain, faire une révérence…', pack: 'culottees' },
];

const mission = (id: string | null) => MISSIONS.find((m) => m.id === id)?.text ?? '';

function since(start: number, now = Date.now()): string {
  const m = Math.floor((now - start) / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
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
        <Top title="Coup Monté" onBack={home} />
        <div class="paper stack">
          <h2>Coup Monté</h2>
          <p>Chacun reçoit en secret une cible et une mission : lui faire faire quelque chose sans qu’elle s’en rende compte. Réussi ? Ta cible est éliminée, tu récupères sa cible et sa mission.</p>
          <p>Tu crois savoir qui te chasse ? Accuse-le et devine sa mission : s’il est démasqué, c’est lui qui tombe. Mais une fausse accusation te coûte un bouclier.</p>
          <p class="muted">Le jeu dure toute la soirée. Ce téléphone sert de maître du jeu : posez-le quelque part.</p>
        </div>
        <div class="paper stack">
          <strong>Joueurs</strong>
          <p>{S.players.length} joueur{S.players.length > 1 ? 's' : ''}{S.players.length < 4 ? ' (4 ou plus, c’est mieux)' : ''}</p>
          {!enough && <p role="alert">Il faut au moins 3 joueurs.</p>}
          <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>Modifier les joueurs</button>
          <strong>Intensité des missions</strong>
          <div class="options">
            {LEVELS.map((l) => {
              const locked = l.pack && !owns(S.ent, l.pack);
              return (
                <button key={l.id} class="option" aria-pressed={ui.level === l.id}
                  onClick={() => (locked ? set((s) => ({ ...s, sheet: l.pack! })) : up((u) => ({ ...u, level: l.id })))}>
                  {l.name}{locked ? ' (à débloquer)' : ''}<br /><small>{l.hint}</small>
                </button>
              );
            })}
          </div>
          <p class="muted"><small>Jamais de contact physique, d’alcool ni de gage humiliant. Chaque joueur peut refuser une mission.</small></p>
        </div>
        <button class="btn block sticky-cta" disabled={!enough} onClick={() => set((s) => ({
          ...s, coup: { ...ui, k: killerNew(s.players, MISSIONS, ui.level, Date.now()), step: 'pass', turn: 0 },
        }))}>Distribuer les missions</button>
      </div>
    );
  }

  const alive = k.players.filter((p) => p.alive);
  const ghosts = k.players.filter((p) => !p.alive);
  const P = (id: string | null) => k.players.find((p) => p.id === id);
  const quit = <QuitTop title="Coup Monté" onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', k: null }))} />;

  if (ui.step === 'pass') {
    const p = k.players[ui.turn];
    return <Pass p={p} why="Tu vas découvrir ta cible et ta mission." onReady={() => up((u) => ({ ...u, step: 'secret' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
  }
  if (ui.step === 'secret' || ui.step === 'mission') {
    const p = ui.step === 'secret' ? k.players[ui.turn] : P(ui.sel)!;
    return <SecretMission key={p.id + ui.step} name={p.name} target={P(p.target)?.name ?? '—'} text={mission(p.mission)} rule={MISSIONS.find((m) => m.id === p.mission)?.rule} quit={quit}
      onNext={() => up((u) => {
        if (u.step === 'mission') return dash(u);
        return u.turn + 1 >= k.players.length ? dash(u) : { ...u, step: 'pass', turn: u.turn + 1 };
      })} />;
  }
  if (ui.step === 'mpass') {
    return <Pass p={P(ui.sel)!} why="Ta mission s’affiche, cache l’écran." onReady={() => up((u) => ({ ...u, step: 'mission' }))} onPause={() => up(dash)} />;
  }
  if (ui.step === 'who') {
    const title = ui.intent === 'mission' ? 'Qui veut voir sa mission ?' : ui.intent === 'out' ? 'Qui s’est fait piéger ?' : 'Qui accuse ?';
    return (
      <div class="stack-lg">
        <Top title="Coup Monté" onBack={() => up(dash)} backLabel="Retour" />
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
        <Top title="Coup Monté" onBack={() => up(dash)} backLabel="Retour" />
        <div class="paper stack">
          <h3>{v.name}, tu confirmes ?</h3>
          <p>Tu t’es fait piéger : ton chasseur marque des points et récupère ta cible et ta mission. Tu deviens un fantôme, tu peux encore observer et témoigner.</p>
        </div>
        <button class="btn red block sticky-cta" disabled={!h} onClick={() => {
          up((u) => dash({ ...u, k: killerEliminate(u.k!, v.id, MISSIONS, Date.now()) }));
          if (h) toast(`${h.name} a piégé ${v.name}. ${h.name}, va consulter ta nouvelle mission.`);
        }}>Oui, je me suis fait avoir</button>
      </div>
    );
  }
  if (ui.step === 'acc-target') {
    const me = P(ui.sel)!;
    return (
      <div class="stack-lg">
        <Top title="Coup Monté" onBack={() => up(dash)} backLabel="Retour" />
        <div class="paper stack">
          <h3>{me.name}, qui te chasse ?</h3>
          <p class="muted">Boucliers restants : {me.shields}. Sans bouclier, une fausse accusation t’élimine.</p>
          <div class="choice-grid">
            {alive.filter((p) => p.id !== me.id).map((p) => (
              <button key={p.id} class="option" onClick={() => up((u) => ({ ...u, target: p.id, choices: accuseChoices(u.k!, p.id, MISSIONS).map((m) => m.id), step: 'acc-mission' }))}>{p.name}</button>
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
        <Top title="Coup Monté" onBack={() => up(dash)} backLabel="Retour" />
        <div class="paper stack">
          <h3>Quelle est la mission {deNom(acc.name)} ?</h3>
          <div class="options">
            {ui.choices.map((id) => (
              <button key={id} class="option" onClick={() => {
                const res = killerAccuse(k, me.id, acc.id, id, MISSIONS, Date.now());
                up((u) => dash({ ...u, k: res.state }));
                const after = res.state.players.find((p) => p.id === me.id)!;
                toast(res.success
                  ? `Démasqué ! ${acc.name} est éliminé, ${me.name} gagne 3 points. Son chasseur hérite d’une nouvelle cible.`
                  : after.alive ? `Raté, ${me.name} perd un bouclier.` : `Raté, et plus de bouclier : ${me.name} est éliminé.`);
              }}>{mission(id)}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (ui.step === 'flash') {
    const fire = (kind: FlashEvent) => {
      up((u) => dash({ ...u, k: killerFlash(u.k!, kind, MISSIONS, Date.now()) }));
      toast(kind === 'double' ? 'Points doubles pendant 10 minutes !' : 'Tout le monde va consulter sa mission !');
    };
    return (
      <div class="stack-lg">
        <Top title="Coup Monté" onBack={() => up(dash)} backLabel="Retour" />
        <div class="paper stack">
          <h3>Événement flash</h3>
          <p>Pour relancer la soirée. Annoncez-le à voix haute.</p>
          <div class="options">
            <button class="option" onClick={() => fire('double')}>Points doubles pendant 10 minutes</button>
            <button class="option" onClick={() => fire('missions')}>Nouvelles missions pour tous</button>
            <button class="option" onClick={() => fire('swap')}>Les cibles sont redistribuées</button>
            <button class="option" onClick={() => fire(pick(['double', 'missions', 'swap'] as FlashEvent[]))}>Au hasard</button>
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
    const rankOf = (p: (typeof ranked)[number]) => { const r = rk[ranked.indexOf(p)]; return rankLabel(r, rk.filter((x) => x === r).length > 1); };
    const winners = scorers.filter((p) => p.points === scorers[0]?.points);
    const feats = k.log.filter((l) => /a piégé|démasqué|dernier survivant/.test(l.text));
    return (
      <div class="stack-lg">
        <Top title="Coup Monté" onBack={() => set((s) => ({ ...s, screen: 'home', coup: { ...ui, step: 'setup', k: null } }))} />
        <div class="paper stack">
          <h2 class="center">Fin de la partie</h2>
          {scorers[0] && (
            <div class="winner g-coup" role="status">
              <Dot p={scorers[0]} size={72} />
              <div class="who">{winners.map((p) => p.name).join(' et ')}</div>
              <div>{winners.length > 1 ? 'gagnent ex æquo' : 'gagne'} avec {ptsText(scorers[0].points)}</div>
            </div>
          )}
          <div class="scores">
            {scorers.slice(winners.length).map((p) => (
              <div class="score-row" key={p.id}><small class="rk">{rankOf(p)}</small><span class="chip"><Dot p={p} />{p.name}</span>{!p.alive && <small>fantôme</small>}<span class="pts">{ptsText(p.points)}</span></div>
            ))}
          </div>
          {idle.length > 0 && <p class="muted">Sans point : {idle.map((p) => p.name).join(', ')}.</p>}
        </div>
        <div class="paper stack">
          <strong>{feats.length > 0 ? `Missions réussies : ${feats.length}` : 'Le film de la soirée'}</strong>
          <div class="log">{(feats.length > 0 ? feats : k.log.slice(1)).map((l, i) => <div key={i}>{l.at - k.startedAt >= 60000 && <strong>+{since(k.startedAt, l.at)} </strong>}{l.text}</div>)}</div>
        </div>
        <div class="row sticky-cta">
          <button class="btn grow" onClick={() => up((u) => ({ ...u, step: 'setup', k: null }))}>Nouvelle partie</button>
          <button class="ghost grow" onClick={() => set((s) => ({ ...s, screen: 'home', coup: { ...ui, step: 'setup', k: null } }))}>Accueil</button>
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
        <span>Partie lancée depuis {since(k.startedAt, now)}</span>
        {double && <span class="pill">Points doubles</span>}
      </div>
      <div class="dash-grid">
        <button class="btn" onClick={() => act('mission')}>Voir ma mission</button>
        <button class="btn outline-bad" onClick={() => act('out')}>Je me suis fait piéger</button>
        <button class="btn gel" onClick={() => act('accuse')}>J’accuse !</button>
        <button class="btn paper-btn" onClick={flash}>Événement flash</button>
      </div>
      <div class="paper stack">
        <strong>En jeu ({alive.length})</strong>
        {alive.map((p) => (
          <div class="player-line" key={p.id}>
            <span class="chip"><Dot p={p} />{p.name}</span>
            <span class="shields grow" role="img" aria-label={`${p.shields} boucliers`}>{[0, 1].map((i) => (
              <svg key={i} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 3L21 12L12 21L3 12z" fill={i < p.shields ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" /></svg>
            ))}</span>
            <strong>{ptsText(p.points)}</strong>
          </div>
        ))}
        {ghosts.length > 0 && <><strong>Fantômes</strong>{ghosts.map((p) => <div class="player-line dead" key={p.id}>{p.name}<small class="grow">éliminé</small><strong>{ptsText(p.points)}</strong></div>)}</>}
      </div>
      <div class="paper stack">
        <strong>Journal</strong>
        <div class="log">{k.log.slice().reverse().map((l, i) => <div key={i}>{l.at - k.startedAt >= 60000 && <strong>+{since(k.startedAt, l.at)} </strong>}{l.text}</div>)}</div>
      </div>
      {askEnd ? (
        <div class="row sticky-cta">
          <button class="btn red grow" onClick={end}>Terminer maintenant</button>
          <button class="ghost grow" onClick={() => setAskEnd(false)}>Annuler</button>
        </div>
      ) : <button class="ghost" style={{ width: '100%' }} onClick={() => setAskEnd(true)}>Terminer la partie</button>}
    </div>
  );
}

function SecretMission({ name, target, text, rule, onNext, quit }: { name: string; target: string; text: string; rule?: string; onNext: () => void; quit: JSX.Element }) {
  const [seen, setSeen] = useState(false);
  return (
    <div class="stack-lg">
      {quit}
      <p class="center"><strong>{name}</strong>, garde l’écran pour toi.</p>
      <Hold onSeen={() => setSeen(true)}>
        <p>Ta cible</p>
        <div class="secret-word">{target}</div>
        <p style={{ marginTop: '12px' }}><strong>Ta mission :</strong> {text}</p>
        {rule && <p class="mission-rule">Ce qui compte : {rule}</p>}
      </Hold>
      <button class="btn block sticky-cta" disabled={!seen} onClick={onNext}>J’ai retenu, je rends le téléphone</button>
    </div>
  );
}
