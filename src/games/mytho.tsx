import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  castVote, isLastRound, newGame, nextQuestion, ranking, revealOrder, scoreRound, startRound, startVote, submitAnswer,
  voters, type MythoState, type Player, type Question,
} from '../core/mytho';
import { deNom, pick, ptsText } from '../core/util';
import { QUESTIONS } from '../content/mytho';
import { owns, type Props, type Store } from '../store';
import { Offer } from '../ui/screens';
import { canShareFiles, ONLINE, share } from '../native';
import { byId, Chip, Haptics, Lumieres, Pass, Podium, QText, QuitTop, Scores, tapOnce, Top } from '../ui/kit';
import { mask, maskNames, shareCard, shareFonts, PUBLIC_URL } from '../ui/share';
import { storeUrl } from '../native/links';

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

export const MODES: { id: MythoMode; label: string; hint: string }[] = [
  { id: 'melange', label: 'Mélange', hint: 'Faits insolites et potins en alternance' },
  { id: 'faits', label: 'Insolite', hint: 'De vrais faits étonnants à compléter' },
  { id: 'potins', label: 'Potins', hint: 'Des questions sur vous : la cible écrit la vérité' },
];

export const MYTHO_PACKS = [
  { id: 'free', name: 'Découverte', note: '50 faits et 40 potins' },
  { id: 'dossiers', name: 'Potins & Dossiers', note: '20 potins piquants et vos questions perso' },
  { id: 'fetes', name: 'Famille & fêtes', note: '21 questions de fêtes' },
];

export function buildPool(S: Store, packs: string[]): Question[] {
  const ok = (id: string) => packs.includes(id) && owns(S.ent, id);
  const pool = QUESTIONS.filter((q) => ok(q.pack));
  if (ok('dossiers')) {
    S.customQ.forEach((text, i) => pool.push({ id: 'custom-' + i + '-' + text.length, kind: 'potin', text, decoys: [], pack: 'dossiers' }));
  }
  return pool;
}

const rotate = <T,>(arr: T[], n: number) => (arr.length ? [...arr.slice(n % arr.length), ...arr.slice(0, n % arr.length)] : arr);

/** Starts the next round, preferring questions never seen in earlier games. */
function nextMytho(S: Store, ui: MythoUI): Store {
  const g = ui.game!;
  const seen = S.seen.mytho ?? [];
  const q = nextQuestion(buildPool(S, ui.packs), g, ui.mode, Math.random, seen);
  const game = startRound(g, q);
  const mytho: MythoUI = { ...ui, game, step: 'intro', order: rotate(game.players.map((p) => p.id), game.history.length), turn: 0, note: null, rev: 0 };
  return { ...S, mytho, seen: { ...S.seen, mytho: [...seen.filter((id) => id !== q.id), q.id].slice(-400) } };
}

/* ------------------------------ shared pieces ------------------------------ */

export function QuestionCard({ text, kind, index, total, target, compact }: { text: string; kind: 'fait' | 'potin'; index: number; total: number; target?: Player; compact?: boolean }) {
  return (
    <div class={'paper stack' + (compact ? ' compact' : '')}>
      <div class="row between">
        <span class={'kind ' + kind}>{kind === 'fait' ? 'Fait insolite' : 'Potin'}</span>
        <span class="svc">Manche {index + 1} sur {total}{index === total - 1 ? ', points doublés' : ''}</span>
      </div>
      <div class="q"><QText text={text} /></div>
      {target && <p class="muted">Cette question parle <strong>{deNom(target.name)}</strong> : sa réponse est la vérité.</p>}
    </div>
  );
}

export function WriteBox({ me, kind, isTarget, targetName, decoys, note, onSubmit }: {
  me: Player; kind: 'fait' | 'potin'; isTarget: boolean; targetName?: string; decoys: string[]; note: 'truth' | 'again' | null; onSubmit: (t: string) => void;
}) {
  const [text, setText] = useState('');
  const submit = () => { if (text.trim()) { onSubmit(text); setText(''); } };
  return (
    <div class="paper stack">
      <label class="lbl" for="answer">
        {isTarget ? `${me.name}, écris la VRAIE réponse` : kind === 'fait' ? `${me.name}, invente une réponse crédible` : `${me.name}, invente ce que ${targetName ?? 'la cible'} a pu répondre`}
      </label>
      {note === 'truth' && (
        <p role="alert"><strong>Bien vu, c’est la vraie réponse !</strong> Tu gagnes 2 points. Écris maintenant un mensonge pour piéger les autres.</p>
      )}
      {note === 'again' && <p role="alert"><strong>C’est encore la vraie réponse.</strong> Pas de nouveau bonus : écris un mensonge.</p>}
      <textarea id="answer" class="field" maxLength={80} value={text} placeholder={isTarget ? 'La vérité, rien que la vérité' : 'Un mensonge qui sonne vrai'}
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <div class="row between">
        {!isTarget && decoys.length > 0 ? (
          <button class="btn paper-btn small" onClick={() => setText(pick(decoys))}>Mens pour moi</button>
        ) : <span />}
        <span class="svc">{text.length}/80</span>
      </div>
      <button class="btn block sticky-cta" disabled={!text.trim()} onClick={submit}>Valider en secret</button>
    </div>
  );
}

/** `mine` marks the voter's own lie: shown (so every voter sees the same list) but not votable. */
export function VoteList({ title, options, onVote }: { title: string; options: { id: string; text: string; mine?: boolean }[]; onVote: (id: string) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div class="paper stack">
      <strong>{title}</strong>
      <div class="options" role="radiogroup">
        {options.map((o) => (
          <button key={o.id} class="option" role="radio" disabled={o.mine} aria-checked={sel === o.id} onClick={() => setSel(o.id)}>
            {o.text}{o.mine && <span class="tag">Ta réponse</span>}
          </button>
        ))}
      </div>
      <button class="btn block sticky-cta" disabled={!sel} onClick={() => sel && onVote(sel)}>Voter en secret</button>
    </div>
  );
}

export interface RevealItem { text: string; truth: boolean; authors: Player[]; voters: Player[] }

export function RevealCard({ item, kind, source, note, caveat }: { item: RevealItem; kind: 'fait' | 'potin'; source?: { label: string; url: string }; note?: string; caveat?: string }) {
  return (
    <>
    <Lumieres />
    <Haptics kind={item.truth ? 'success' : 'warning'} />
    <div class="paper reveal-card reveal-in stack" data-testid="reveal">
      <span class="svc">{item.voters.length === 0 ? 'Personne n’a voté pour' : item.voters.length === 1 ? '1 vote pour' : `${item.voters.length} votes pour`}</span>
      <div class="answer">« {item.text} »</div>
      <div class="row voters-in">{item.voters.map((p) => <Chip key={p.id} p={p} />)}</div>
      {item.truth ? (
        <div role="status">
          <span class="stamp truth stamp-in">La vérité</span>
          {kind === 'potin' && item.authors[0] && <p>Signée {item.authors[0].name}.</p>}
          {note && <p class="mytho-note">{note}</p>}
          {source && <p class="source"><small>Source : <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>{caveat ? ` (${caveat})` : ''}</small></p>}
        </div>
      ) : (
        <div role="status">
          <span class="stamp lie stamp-in">Mensonge</span>
          {item.voters.length > 0 && <div class="piege reveal-in">{item.voters.length} piégé{item.voters.length > 1 ? 's' : ''} !</div>}
          <p>Inventé par {item.authors.map((a) => a.name).join(' et ')}{item.voters.length ? ` : +${item.voters.length} pt${item.voters.length > 1 ? 's' : ''}` : ''}.</p>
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
      // Native app: the store page, never the website.
      void share({ files: [file], title: 'Complices', ...(__NET__ === 'native' ? { text: 'On a joué à Complices', url: storeUrl() } : { text: `On a joué à Complices : ${PUBLIC_URL}` }) });
    }}>Partager l’image</button>
  );
}

/** « Léa remporte la partie », or « Léa et Hugo remportent la partie ex æquo » when the top score is shared. */
export function winLine(ranked: { player: Player; score: number }[]): string {
  const top = ranked.filter((r) => r.score === ranked[0].score);
  return top.length > 1 ? `${top.map((r) => r.player.name).join(' et ')} remportent la partie ex æquo` : `${ranked[0].player.name} remporte la partie`;
}

export function ShareBlock({ game, color, headline, ranked, quote, onShare }: { game: string; color: string; headline: string; ranked: { player: Player; score: number }[]; quote?: { label: string; text: string }; onShare?: () => void }) {
  const [names, setNames] = useState(false);
  // The drawing waits for the fonts; once they are there it is drawn a second time.
  const [fonts, setFonts] = useState(0);
  useEffect(() => { void shareFonts().then(() => setFonts(1)); }, []);
  const url = useMemo(
    () => {
      // Names unchecked: no first name anywhere on the image, title and quote included.
      const hide = (t: string) => (names ? t : maskNames(t, ranked.map((r) => r.player.name)));
      return shareCard({
        game, color, headline: hide(headline),
        lines: ranked.map((r) => ({ name: names ? r.player.name : mask(r.player.name), score: ptsText(r.score) })),
        quote: quote && { label: hide(quote.label), text: hide(quote.text) },
      });
    },
    [names, ranked, headline, quote?.label, quote?.text, fonts],
  );
  return (
    <details class="paper sharecard">
      <summary><strong>Image à partager</strong></summary>
      <div class="stack">
      <p class="muted">{__NET__ === 'native' ? 'Le bouton sous l’image permet de la partager ou de la garder.' : 'Appui long sur l’image pour l’enregistrer, puis partagez-la en story.'}</p>
      {url && <img src={url} alt="Image de résultat à partager" />}
      {url && <ShareButton url={url} name="complices-mytho.png" onShare={onShare} />}
      <label class="row"><input type="checkbox" checked={names} onChange={(e) => setNames((e.target as HTMLInputElement).checked)} /> Afficher les prénoms sur l’image</label>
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

  const quit = <QuitTop title="Mytho" onPause={() => set((s) => ({ ...s, screen: 'home' }))} onQuit={() => up((u) => ({ ...u, step: 'setup', game: null }))} />;

  switch (ui.step) {
    case 'intro':
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard text={r.text} kind={r.question.kind} index={r.index} total={g.total} target={byId(g.players, r.targetId)} />
          <p class="center">Chacun va écrire une réponse en secret{r.targetId ? `, et ${byId(g.players, r.targetId)?.name} écrira la vraie` : ''}. Ensuite, tout le monde vote pour la réponse qu’il croit vraie.</p>
          {r.targetId && <p class="center"><small>La cible marque 1 point par joueur piégé, seulement si quelqu’un trouve sa vraie réponse.</small></p>}
          <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'pass' }))}>On écrit !</button>
          <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => nextMytho(s, { ...s.mytho!, game: { ...s.mytho!.game!, round: null } }))}>Changer de question</button>
        </div>
      );
    case 'pass':
      return <Pass p={cur!} why="Tu vas écrire ta réponse en secret." onReady={() => up((u) => ({ ...u, step: 'write' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
    case 'write': {
      const isTarget = r.targetId === cur!.id;
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <WriteBox key={cur!.id + ui.note} me={cur!} kind={r.question.kind} isTarget={isTarget} targetName={byId(g.players, r.targetId)?.name} decoys={r.question.decoys.filter((d) => !Object.values(r.answers).includes(d))} note={ui.note}
            onSubmit={(t) => up((u) => {
              const res = submitAnswer(u.game!, cur!.id, t);
              if (res.result === 'truth') return { ...u, game: res.state, note: 'truth' };
              if (res.result === 'truth-again') return { ...u, game: res.state, note: 'again' };
              if (res.result === 'empty') return u;
              const turn = u.turn + 1;
              return { ...u, game: res.state, note: null, turn, step: turn >= u.order.length ? 'written' : 'pass' };
            })} />
          <p class="counter center">Réponse {ui.turn + 1} sur {ui.order.length}</p>
        </div>
      );
    }
    case 'written':
      return (
        <div class="stack-lg">
          {quit}
          <div class="paper center stack">
            <h2>Toutes les réponses sont là</h2>
            <p>Place au vote. Chacun choisit en secret la réponse qu’il croit vraie. Impossible de voter pour son propre mensonge.</p>
          </div>
          <button class="btn block sticky-cta" onClick={() => up((u) => {
            const game = startVote(u.game!);
            return { ...u, game, order: rotate(voters(game), game.history.length + 1), turn: 0, step: 'vpass' };
          })}>Passer au vote</button>
        </div>
      );
    case 'vpass':
      return <Pass p={cur!} why="Tu vas voter en secret." onReady={() => up((u) => ({ ...u, step: 'vote' }))} onPause={() => set((s) => ({ ...s, screen: 'home' }))} />;
    case 'vote':
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <VoteList key={cur!.id} title={`${cur!.name}, laquelle est la vraie ?`} options={r.options.map((o) => ({ id: o.id, text: o.text, mine: !o.truth && o.authors.includes(cur!.id) }))}
            onVote={(id) => up((u) => {
              const game = castVote(u.game!, cur!.id, id);
              const turn = u.turn + 1;
              if (turn >= u.order.length) return { ...u, game: scoreRound(game), turn, step: 'reveal', rev: 0 };
              return { ...u, game, turn, step: 'vpass' };
            })} />
          <p class="counter center">Vote {ui.turn + 1} sur {ui.order.length}</p>
        </div>
      );
    case 'reveal': {
      const items = revealOrder(r);
      const o = items[Math.min(ui.rev, items.length - 1)];
      const item: RevealItem = {
        text: o.text, truth: o.truth,
        authors: o.authors.map((id) => byId(g.players, id)!).filter(Boolean),
        voters: Object.entries(r.votes).filter(([, v]) => v === o.id).map(([pid]) => byId(g.players, pid)!).filter(Boolean),
      };
      const last = ui.rev >= items.length - 1;
      return (
        <div class="stack-lg">
          {quit}
          <QuestionCard compact text={r.text} kind={r.question.kind} index={r.index} total={g.total} />
          <RevealCard key={ui.rev} item={item} kind={r.question.kind} source={r.question.source} note={r.question.note} caveat={r.question.caveat} />
          <button class="btn block sticky-cta" onClick={tapOnce(() => up((u) => (u.rev !== ui.rev ? u : { ...u, rev: u.rev + 1, step: last ? 'scores' : 'reveal' })))}>
            {last ? 'Voir les points' : 'Réponse suivante'}
          </button>
          <p class="counter center">Révélation {ui.rev + 1} sur {items.length}</p>
        </div>
      );
    }
    case 'scores': {
      const ignored = r.options.filter((o) => !o.truth && !Object.values(r.votes).includes(o.id));
      return (
        <div class="stack-lg">
          {quit}
          <div class="paper stack">
            <h2>Les points</h2>
            {r.found.length > 0 && <p>Ont deviné la vérité en écrivant : {r.found.map((id) => byId(g.players, id)?.name).join(', ')} (+2).</p>}
            <Scores players={g.players} scores={g.scores} gains={r.gains} />
            {ignored.length > 0 && <p class="muted">Personne n’a cru : {ignored.map((o) => `« ${o.text} »`).join(', ')}.</p>}
          </div>
          {isLastRound(g) ? (
            <button class="btn block sticky-cta" onClick={() => up((u) => ({ ...u, step: 'end' }))}>Voir le podium</button>
          ) : (
            <button class="btn block sticky-cta" onClick={() => set((s) => (s.mytho?.step === 'scores' ? nextMytho(s, s.mytho) : s))}>
              {g.history.length === g.total - 1 ? 'Dernière manche, points doublés' : 'Manche suivante'}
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
          <Top title="Mytho" onBack={leave} />
          <div class="paper stack">
            <h2 class="center">Le podium</h2>
            <Podium ranked={ranked} />
            {ranked.length > 3 && <Scores players={ranked.slice(3).map((r) => r.player)} of={ranked.map((r) => r.player)} scores={g.scores} />}
          </div>
          {g.best && (
            <div class="paper stack">
              <strong>Le mytho de la soirée</strong>
              <div class="q">« {g.best.text} »</div>
              <p>Signé {g.best.authors.map((id) => byId(g.players, id)?.name).join(' et ')}, a piégé {g.best.fooled} joueur{g.best.fooled > 1 ? 's' : ''}.</p>
            </div>
          )}
          <div class="row sticky-cta">
            <button class="btn grow" onClick={() => set((s) => nextMytho(s, { ...ui, game: newGame(s.players, ui.total) }))}>Rejouer</button>
            <button class="ghost grow" onClick={leave}>Accueil</button>
          </div>
          <ShareBlock game="Mytho" color="#ffd23a" headline={winLine(ranked)} ranked={ranked}
            quote={g.best ? { label: 'Le mytho de la soirée', text: g.best.text } : undefined}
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
  return (
    <div class="stack-lg">
      <Top title="Mytho" onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      <div class="paper stack">
        <h2>Mytho</h2>
        <p>Une question à trou. Chacun invente une fausse réponse crédible, puis tout le monde cherche la vraie. Vous marquez quand vous trouvez la vérité, et quand votre mensonge piège quelqu’un.</p>
      </div>
      <div class="paper stack">
        <strong>Joueurs</strong>
        <div class="row">{S.players.map((p) => <Chip key={p.id} p={p} />)}</div>
        {!enough && <p role="alert">Il faut au moins 3 joueurs pour Mytho.</p>}
        <button class="ghost" onClick={() => set((s) => ({ ...s, screen: 'players' }))}>Modifier les joueurs</button>
      </div>
      <div class="paper stack">
        <strong>Questions</strong>
        <div class="options">
          {MODES.map((m) => (
            <button key={m.id} class="option" aria-pressed={ui.mode === m.id} onClick={() => up((u) => ({ ...u, mode: m.id }))}>
              {m.label}<br /><small>{m.hint}</small>
            </button>
          ))}
        </div>
        <strong>Manches</strong>
        <div class="row">
          {[5, 8, 12].map((n) => <button key={n} class="ghost" aria-pressed={ui.total === n} onClick={() => up((u) => ({ ...u, total: n }))}>{n}</button>)}
        </div>
      </div>
      <div class="paper stack">
        <strong>Packs</strong>
        {MYTHO_PACKS.map((p) => {
          const owned = owns(S.ent, p.id);
          const on = ui.packs.includes(p.id);
          return (
            <div class="row between" key={p.id}>
              <div><strong>{p.name}</strong><br /><small>{p.note}</small></div>
              {p.id === 'free' ? <span class="owned">Inclus</span> : owned ? (
                <button class="ghost" aria-pressed={on} onClick={() => up((u) => ({ ...u, packs: on ? u.packs.filter((x) => x !== p.id) : [...u.packs, p.id] }))}>{on ? 'Activé' : 'Activer'}</button>
              ) : (
                <button class="ghost" onClick={() => set((s) => ({ ...s, sheet: p.id }))}>Débloquer</button>
              )}
            </div>
          );
        })}
      </div>
      {hasDossiers && ui.packs.includes('dossiers') && (
        <div class="paper stack">
          <strong>Vos questions perso</strong>
          <p class="muted">Écrivez « {'{nom}'} » pour le joueur visé et « ___ » pour le blanc.</p>
          {S.customQ.map((q, i) => (
            <div class="row between" key={i}><span>{q.replace('{nom}', '…')}</span><button class="link" onClick={() => set((s) => ({ ...s, customQ: s.customQ.filter((_, j) => j !== i) }))}>Retirer</button></div>
          ))}
          <input class="field" value={custom} placeholder="Le pire souvenir de vacances de {nom} : ___" onInput={(e) => setCustom((e.target as HTMLInputElement).value)} />
          <div class="row">
            <button class="ghost" onClick={() => setCustom((c) => c + '{nom}')}>Insérer {'{nom}'}</button>
            <button class="ghost" onClick={() => setCustom((c) => c + ' ___')}>Insérer ___</button>
            <button class="btn small" disabled={!custom.includes('{nom}')} onClick={() => {
              const t = custom.includes('___') ? custom : custom + ' : ___';
              set((s) => ({ ...s, customQ: [...s.customQ, t.slice(0, 140)] }));
              setCustom('');
            }}>Ajouter</button>
          </div>
        </div>
      )}
      <button class="btn block sticky-cta" disabled={!enough} onClick={() => set((s) => nextMytho(s, { ...ui, game: newGame(s.players, ui.total) }))}>Lancer la partie</button>
      {ONLINE && <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => ({ ...s, screen: 'host' }))}>Jouer chacun sur son téléphone (bêta)</button>}
    </div>
  );
}
