import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { castVote, submitAnswer } from '../core/mytho';
import { similar } from '../core/util';
import { QUESTIONS } from '../content/mytho';
import {
  advance, fit, fold, hostNew, hostStart, newCode, nextRound, parsePub, players, pruneLobby, pub,
  type HostGame, type Pub,
} from '../net/mythoNet';
import { openTransport, type Peer, type Transport } from '../net/transport';
import { COLORS, owns, PACKS, type Props, type SetS, type Store } from '../store';
import { byId, Chip, Podium, Scores, Top, QuitTop } from '../ui/kit';
import { buildPool, MODES, QuestionCard, RevealCard, ShareBlock, VoteList, WriteBox } from './mytho';

export interface HostUI { h: HostGame }
export interface GuestUI { code: string; joined: boolean }

declare const __SHARE_URL__: string;

export function joinLink(code: string): string {
  const base = (typeof __SHARE_URL__ === 'string' && __SHARE_URL__) || location.href.split('#')[0];
  return `${base}#salle-${code}`;
}

/* ------------------------------ shared view ------------------------------- */

function PlayView({ p, me, onAnswer, onVote, sending, host, mineText }: {
  p: Pub; me: string; mineText?: string; onAnswer: (t: string) => void; onVote: (id: string) => void; sending: 'a' | 'v' | null;
  host?: { force: () => void; nextCard: () => void; nextRound: () => void; end: () => void };
}) {
  const pl = players(p);
  const mine = byId(pl, me);
  const name = (id: string) => byId(pl, id)?.name ?? '?';
  if (!mine) return <div class="paper"><p>Cette partie a commencé sans toi. Attends la prochaine.</p></div>;
  const target = byId(pl, p.tg);
  const waiting = pl.filter((x) => !p.dn.includes(x.id) && (p.ph !== 'vote' || x.id !== p.tg));

  const waitBox = (msg: string) => (
    <div class="paper stack">
      <strong>{msg}</strong>
      {waiting.length > 0 && <p class="muted">En attente de {waiting.map((x) => x.name).join(', ')}.</p>}
      {host && waiting.length > 0 && <button class="ghost" onClick={host.force}>Continuer sans eux</button>}
    </div>
  );

  if (p.ph === 'write') {
    const done = p.dn.includes(me);
    return (
      <div class="stack-lg">
        <QuestionCard text={p.q} kind={p.k} index={p.ri} total={p.tot} target={target} />
        {done ? waitBox('Réponse envoyée.') : sending === 'a' ? waitBox('Envoi…') : (
          <WriteBox key={p.ri + String(p.fd.includes(me))} me={mine} kind={p.k} isTarget={p.tg === me} targetName={target?.name} decoys={p.dc}
            note={p.fd.includes(me) ? 'truth' : null} onSubmit={onAnswer} />
        )}
      </div>
    );
  }
  if (p.ph === 'vote') {
    const done = p.dn.includes(me);
    return (
      <div class="stack-lg">
        <QuestionCard text={p.q} kind={p.k} index={p.ri} total={p.tot} target={target} />
        {p.tg === me ? waitBox('C’est ta vérité qui est en jeu : regarde-les voter.') : done ? waitBox('Vote envoyé.') : sending === 'v' ? waitBox('Envoi…') : (
          <VoteList key={p.ri} title="Laquelle est la vraie ?" options={p.op.map((o) => ({ id: o.id, text: o.t, mine: !!mineText && similar(mineText, o.t) }))} onVote={onVote} />
        )}
      </div>
    );
  }
  if (p.ph === 'reveal') {
    const o = p.rv[Math.min(p.rvi, p.rv.length - 1)];
    if (!o) return null;
    const last = p.rvi >= p.rv.length - 1;
    const fq = o.tr ? QUESTIONS.find((x) => x.id === p.qid) : undefined;
    return (
      <div class="stack-lg">
        <QuestionCard text={p.q} kind={p.k} index={p.ri} total={p.tot} />
        <RevealCard key={p.rvi} kind={p.k} source={fq?.source} note={fq?.note} caveat={fq?.caveat}
          item={{ text: o.t, truth: o.tr, authors: o.au.map((id) => byId(pl, id)!).filter(Boolean), voters: o.vo.map((id) => byId(pl, id)!).filter(Boolean) }} />
        {host ? <button class="btn block sticky-cta" onClick={host.nextCard}>{last ? 'Voir les points' : 'Réponse suivante'}</button> : <p class="center muted">L’hôte révèle les réponses.</p>}
      </div>
    );
  }
  if (p.ph === 'scores') {
    const gains = Object.fromEntries(p.g.map((x) => [x.id, x.v]));
    const scores = Object.fromEntries(p.pl.map((x) => [x.id, x.s]));
    return (
      <div class="stack-lg">
        <div class="paper stack">
          <h2>Les points</h2>
          {p.fd.length > 0 && <p>Ont deviné la vérité en écrivant : {p.fd.map(name).join(', ')} (+2).</p>}
          <Scores players={pl} scores={scores} gains={gains} />
        </div>
        {host ? (
          p.ri + 1 >= p.tot ? <button class="btn block sticky-cta" onClick={host.end}>Voir le podium</button> : <button class="btn block sticky-cta" onClick={host.nextRound}>Manche suivante</button>
        ) : <p class="center muted">L’hôte lance la suite.</p>}
      </div>
    );
  }
  if (p.ph === 'end') {
    const ranked = pl.map((x) => ({ player: x, score: p.pl.find((y) => y.id === x.id)!.s })).sort((a, b) => b.score - a.score);
    return (
      <div class="stack-lg">
        <div class="paper stack">
          <h2 class="center">Le podium</h2>
          <Podium ranked={ranked} />
        </div>
        {p.best && (
          <div class="paper stack">
            <strong>Le mytho de la soirée</strong>
            <div class="q">« {p.best.t} »</div>
            <p>Signé {p.best.au.map(name).join(' et ')}, a piégé {p.best.f} joueur{p.best.f > 1 ? 's' : ''}.</p>
          </div>
        )}
        <ShareBlock game="Mytho" color="#ffd23a" headline={`${ranked[0].player.name} remporte la partie`} ranked={ranked}
          quote={p.best ? { label: 'Le mytho de la soirée', text: p.best.t } : undefined} />
      </div>
    );
  }
  return null;
}

function Connection({ kind, online }: { kind: Transport['kind'] | null; online?: boolean }) {
  if (!kind) return <p class="muted">Connexion…</p>;
  if (kind === 'peer') {
    return <p class="muted"><small>{online ? 'Connecté. Les téléphones communiquent directement entre eux.' : 'Connexion au serveur de mise en relation…'}</small></p>;
  }
  return kind === 'room' ? (
    <p class="muted"><small>Salle en ligne active. Chaque joueur doit être connecté à son compte Claude et avoir accès à cette page.</small></p>
  ) : (
    <p class="muted"><small>Mode démo : la salle ne fonctionne qu’entre onglets de ce navigateur.</small></p>
  );
}

function useTransport(code: string | undefined, cid: string, role: 'host' | 'guest', onPeers: (peers: Peer[]) => void, onProblem?: (c: 'taken' | 'unreachable') => void) {
  const ref = useRef<Transport | null>(null);
  const [kind, setKind] = useState<Transport['kind'] | null>(null);
  const [online, setOnline] = useState(false);
  const cbRef = useRef(onPeers);
  useEffect(() => { cbRef.current = onPeers; });
  const pbRef = useRef(onProblem);
  useEffect(() => { pbRef.current = onProblem; });
  useEffect(() => {
    if (!code) return;
    let alive = true;
    let off: (() => void) | undefined;
    let offConn: (() => void) | undefined;
    let offProb: (() => void) | undefined;
    openTransport(code, cid, role).then((t) => {
      if (!alive) { t.leave(); return; }
      ref.current = t;
      setKind(t.kind);
      off = t.onPeers((peers) => cbRef.current(peers));
      offConn = t.onConnection(setOnline);
      offProb = t.onProblem?.((c) => pbRef.current?.(c));
      cbRef.current(t.peers());
    });
    return () => { alive = false; off?.(); offConn?.(); offProb?.(); ref.current?.leave(); ref.current = null; };
  }, [code, cid]);
  return { ref, kind, online };
}

/* --------------------------------- host ----------------------------------- */

export function Host({ S, set }: Props) {
  const me = S.me;
  useEffect(() => {
    if (!S.host) {
      const name = me.name || S.players[0]?.name || 'Hôte';
      set((s) => ({ ...s, me: { ...s.me, name }, host: { h: hostNew(newCode(), { id: s.me.cid, name, color: COLORS[0] }) } }));
    }
  }, []);
  const h = S.host?.h;
  const [notice, setNotice] = useState('');
  const { ref, kind, online } = useTransport(h?.code, me.cid, 'host', (peers) =>
    set((s) => {
      if (!s.host) return s;
      const h = fold(pruneLobby(s.host.h, peers, s.me.cid), peers);
      // Nothing changed: keep the same state object (no re-render, no save).
      return h === s.host.h ? s : { ...s, host: { h } };
    }),
  (c) => {
    if (c !== 'taken') return;
    set((s) => (s.host && !s.host.h.game ? { ...s, host: { h: { ...s.host.h, code: newCode() } } } : s));
    setNotice('Ce code était déjà utilisé : la salle a un nouveau code.');
  });
  const p = useMemo(() => (h ? fit(pub(h)) : null), [h]);
  useEffect(() => { if (p) ref.current?.setPresence({ role: 'host', cid: me.cid, st: p as unknown as Record<string, unknown> }); }, [p, kind]);

  if (!h || !p) return null;
  const upH = (f: (h: HostGame, s: Store) => HostGame) => set((s) => (s.host ? { ...s, host: { h: f(s.host.h, s) } } : s));
  const close = () => set((s) => ({ ...s, host: null, screen: 'mytho' }));

  if (!h.game) return <Lobby S={S} set={set} h={h} notice={notice} kind={kind} online={online} upH={upH} close={close} />;

  return (
    <div class="stack-lg">
      <QuitTop title={`Salle ${h.code.toUpperCase()}`} label="Fermer" onQuit={close} />
      <PlayView p={p} me={me.cid} sending={null} mineText={h.game.round?.answers[me.cid]}
        onAnswer={(t) => upH((x) => advance({ ...x, game: submitAnswer(x.game!, me.cid, t).state }))}
        onVote={(id) => upH((x) => advance({ ...x, game: castVote(x.game!, me.cid, id) }))}
        host={{
          force: () => upH((x) => advance(x, true)),
          nextCard: () => upH((x) => (x.rvi >= pub(x).rv.length - 1 ? { ...x, after: 'scores' } : { ...x, rvi: x.rvi + 1 })),
          nextRound: () => upH((x, s) => nextRound(x, buildPool(s, s.mytho?.packs ?? ['free']))),
          end: () => upH((x) => ({ ...x, after: 'end' })),
        }} />
      {p.ph === 'end' && (
        <div class="row sticky-cta">
          <button class="btn grow" onClick={() => upH((x) => ({ ...hostNew(x.code, x.lobby[0]), bind: x.bind, lobby: x.lobby, mode: x.mode, total: x.total }))}>Nouvelle partie</button>
          <button class="ghost grow" onClick={close}>Fermer la salle</button>
        </div>
      )}
      {kind === 'peer' && !online && <p class="center muted">Connexion perdue, nouvelle tentative…</p>}
      <Connection kind={kind} online={online} />
    </div>
  );
}

function Lobby({ S, set, h, notice, kind, online, upH, close }: Props & { h: HostGame; notice: string; kind: Transport['kind'] | null; online: boolean; upH: (f: (h: HostGame, s: Store) => HostGame) => void; close: () => void }) {
  const link = joinLink(h.code);
  const qr = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(link);
    q.make();
    return q.createDataURL(6, 2);
  }, [link]);
  const [copied, setCopied] = useState(false);
  return (
    <div class="stack-lg">
      <Top title="Salle Mytho" onBack={close} backLabel="Fermer" />
      {notice && <p class="paper" role="status">{notice}</p>}
      <div class="paper stack center">
        <p>Code de la salle</p>
        <div class="code" data-testid="room-code">{h.code.toUpperCase()}</div>
        <div class="qr"><img src={qr} alt="QR code pour rejoindre la salle" /></div>
        <p class="muted"><small>Scannez le QR code, ou ouvrez Complices et touchez « Rejoindre une partie ».</small></p>
        <button class="ghost" onClick={async () => {
          try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
        }}>{copied ? 'Lien copié' : 'Copier le lien'}</button>
      </div>
      <div class="paper stack">
        <label class="lbl" for="hostname">Ton prénom</label>
        <input id="hostname" class="field" maxLength={14} value={S.me.name} onInput={(e) => {
          const name = (e.target as HTMLInputElement).value.slice(0, 14);
          set((s) => ({ ...s, me: { ...s.me, name }, host: s.host && { h: { ...s.host.h, lobby: s.host.h.lobby.map((p) => (p.id === s.me.cid ? { ...p, name: name || 'Hôte' } : p)) } } }));
        }} />
        <strong class="stack-gap">Dans la salle ({h.lobby.length})</strong>
        <div class="row" data-testid="lobby">{h.lobby.map((p) => <Chip key={p.id} p={p} />)}</div>
        {h.lobby.length < 3 && <p class="muted">Il faut au moins 3 joueurs.</p>}
      </div>
      <div class="paper stack">
        <strong>Questions</strong>
        <div class="row">
          {MODES.map((m) => <button key={m.id} class="ghost" aria-pressed={h.mode === m.id} onClick={() => upH((x) => ({ ...x, mode: m.id }))}>{m.label}</button>)}
        </div>
        <strong class="stack-gap">Manches</strong>
        <div class="row">
          {[5, 8, 12].map((n) => <button key={n} class="ghost" aria-pressed={h.total === n} onClick={() => upH((x) => ({ ...x, total: n }))}>{n}</button>)}
        </div>
        <p class="muted"><small>Packs actifs pour toute la salle : {['Découverte', ...PACKS.filter((x) => !x.soon && owns(S.ent, x.id)).map((x) => x.name)].join(', ')}</small></p>
      </div>
      <button class="btn block sticky-cta" disabled={h.lobby.length < 3} onClick={() => upH((x, s) => hostStart(x, buildPool(s, s.mytho?.packs ?? ['free'])))}>Lancer la partie</button>
      <Connection kind={kind} online={online} />
    </div>
  );
}

/* --------------------------------- guest ---------------------------------- */

export function Join({ S, set }: Props) {
  const g = S.guest;
  if (!g?.joined) return <JoinForm S={S} set={set} />;
  return <GuestRoom S={S} set={set} code={g.code} />;
}

function JoinForm({ S, set }: Props) {
  const [code, setCode] = useState(S.guest?.code ?? '');
  const [name, setName] = useState(S.me.name);
  const ok = /^[a-z]{4}$/.test(code) && name.trim().length > 0;
  return (
    <div class="stack-lg">
      <Top title="Rejoindre" onBack={() => set((s) => ({ ...s, screen: 'home', guest: null }))} />
      <div class="paper stack">
        <h2>Rejoindre une salle</h2>
        <p>L’hôte voit le code sur son téléphone, dans Mytho, « Jouer chacun sur son téléphone ».</p>
        <label class="lbl" for="code">Code de la salle</label>
        <input id="code" class="field" autoComplete="off" autoCapitalize="characters" maxLength={4} value={code.toUpperCase()}
          onInput={(e) => setCode((e.target as HTMLInputElement).value.toLowerCase().replace(/[^a-z]/g, ''))} />
        <label class="lbl" for="name">Ton prénom</label>
        <input id="name" class="field" maxLength={14} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <button class="btn block sticky-cta" disabled={!ok} onClick={() => set((s) => ({ ...s, me: { ...s.me, name: name.trim() }, guest: { code, joined: true } }))}>Entrer dans la salle</button>
      </div>
    </div>
  );
}

function GuestRoom({ S, set, code }: Props & { code: string }) {
  const [hostPub, setHostPub] = useState<Pub | null>(null);
  const [lost, setLost] = useState(false);
  const [unreach, setUnreach] = useState(false);
  const [late, setLate] = useState(false);
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState<{ kind: 'a' | 'v'; r: number; n: number } | null>(null);
  const [mine, setMine] = useState<{ r: number; t: string } | null>(null);
  const { ref, kind, online } = useTransport(code, S.me.cid, 'guest', (peers) => {
    const hostPeer = peers.find((x) => !x.isMe && (x.presence as Record<string, unknown>).role === 'host' && (x.presence.st as Pub | undefined)?.code === code);
    if (hostPeer) { setLost(false); setUnreach(false); setHostPub(parsePub(hostPeer.presence.st)); } else setLost(true);
  }, (c) => { if (c === 'unreachable') setUnreach(true); });
  useEffect(() => { ref.current?.setPresence({ role: 'guest', cid: S.me.cid, name: S.me.name }); }, [kind, S.me.name]);
  useEffect(() => { const t = setTimeout(() => setLate(true), 9000); return () => clearTimeout(t); }, []);
  const leave = () => {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
    set((s) => ({ ...s, guest: null, screen: 'home' }));
  };
  const p = hostPub;
  const me = S.me.cid;

  let sending: 'a' | 'v' | null = null;
  if (p && sent && sent.r === p.ri) {
    if (p.ph === 'write' && sent.kind === 'a' && !p.dn.includes(me) && !(p.fd.includes(me) && sent.n === 1)) sending = 'a';
    if (p.ph === 'vote' && sent.kind === 'v' && !p.dn.includes(me)) sending = 'v';
  }
  useEffect(() => {
    if (!sending) return;
    const t = setTimeout(() => {
      setSent(null);
      setNotice(sending === 'a' ? 'Réponse non reçue par l’hôte, renvoie-la.' : 'Vote non reçu par l’hôte, renvoie-le.');
    }, 8000);
    return () => clearTimeout(t);
  }, [sending, sent]);

  return (
    <div class="stack-lg">
      <QuitTop title={`Salle ${code.toUpperCase()}`} label="Quitter" onQuit={leave} />
      {notice && !sending && <p class="paper" role="status">{notice}</p>}
      {lost && p && <p class="paper" role="status">Hôte injoignable, nouvelle tentative…</p>}
      {!p ? (
        <div class="paper stack">
          <strong>{unreach ? 'Impossible de joindre l’hôte. Mettez tout le monde sur le même Wi-Fi, puis réessayez.' : late ? 'Salle introuvable' : 'Recherche de la salle…'}</strong>
          {late && !unreach && <p>Vérifie le code avec l’hôte, et que son écran de salle est ouvert.</p>}
        </div>
      ) : p.ph === 'lobby' ? (
        <div class="paper stack">
          <h2>Tu es dans la salle</h2>
          <div class="row" data-testid="guest-lobby">{players(p).map((x) => <Chip key={x.id} p={x} />)}</div>
          <p class="muted">{p.pl.some((x) => x.id === me) ? 'L’hôte va lancer la partie.' : 'Connexion à l’hôte…'}</p>
        </div>
      ) : (
        <PlayView p={p} me={me} sending={sending} mineText={mine && mine.r === p.ri ? mine.t : undefined}
          onAnswer={(t) => {
            const n = sent && sent.kind === 'a' && sent.r === p.ri ? sent.n + 1 : 1;
            const text = t.trim().slice(0, 80);
            setMine({ r: p.ri, t: text });
            setNotice('');
            setSent({ kind: 'a', r: p.ri, n });
            ref.current?.setPresence({ a: { g: p.gid, r: p.ri, t: text } });
          }}
          onVote={(id) => { setNotice(''); setSent({ kind: 'v', r: p.ri, n: 1 }); ref.current?.setPresence({ v: { g: p.gid, r: p.ri, o: id } }); }} />
      )}
      <Connection kind={kind} online={online} />
    </div>
  );
}

export type { SetS };
