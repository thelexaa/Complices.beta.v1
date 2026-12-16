import { useState } from 'preact/hooks';
import { newPlayer, owns, PACKS, type Props, type Screen } from '../store';
import { Chip, Sheet, Top } from './kit';

const GAMES: { id: Screen; cls: string; name: string; pitch: string; meta: string }[] = [
  { id: 'mytho', cls: 'g-mytho', name: 'Mytho', pitch: 'Inventez de fausses réponses, trouvez la vraie, piégez vos amis.', meta: '3 à 10' },
  { id: 'invites', cls: 'g-invites', name: 'Spécial Invités', pitch: 'Le quiz dont vous êtes les questions.', meta: '3 à 12' },
  { id: 'synchro', cls: 'g-synchro', name: 'Synchro', pitch: '3, 2, 1… dites le même mot, en même temps.', meta: '2 à 10' },
  { id: 'trait', cls: 'g-trait', name: 'Trait pour Trait', pitch: 'Un dessin à plusieurs mains, et un faussaire qui ne connaît pas le mot.', meta: '3 à 10' },
  { id: 'coup', cls: 'g-coup', name: 'Coup Monté', pitch: 'Une cible, une mission secrète, toute la soirée pour la piéger.', meta: '3 à 12' },
];

export function Home({ S, set }: Props) {
  const go = (screen: Screen) => set((s) => ({ ...s, screen }));
  return (
    <div>
      <div class="brand">
        <h1>Complices</h1>
        <p>Cinq jeux de soirée. Un seul téléphone, que l’on se passe.</p>
      </div>
      <div class="roster on-table">
        {S.players.length > 0 ? (
          <>
            <div class="dots" aria-hidden="true">{S.players.map((p) => <span key={p.id} style={{ background: p.color }} />)}</div>
            <span class="grow">{S.players.length} joueur{S.players.length > 1 ? 's' : ''} : {S.players.map((p) => p.name).join(', ')}</span>
            <button class="ghost" onClick={() => go('players')}>Modifier</button>
          </>
        ) : (
          <button class="btn block" onClick={() => go('players')}>Ajouter les joueurs</button>
        )}
      </div>
      <nav class="hand" aria-label="Jeux">
        {GAMES.map((g) => (
          <button key={g.id} class={'gamecard ' + g.cls} onClick={() => go(S.players.length ? g.id : 'players')}>
            <span class="meta">{g.meta} joueurs</span>
            <h2>{g.name}</h2>
            <p>{g.pitch}</p>
          </button>
        ))}
      </nav>
      <div class="homefoot">
        <button class="btn paper-btn" onClick={() => go('join')}>Rejoindre une salle</button>
        <button class="btn paper-btn" onClick={() => go('shop')}>Boutique</button>
      </div>
      <p class="disclaimer">Version bêta de démonstration. Les achats sont simulés : aucun paiement réel.</p>
      <p class="signature">beta by TheLeXaa</p>
    </div>
  );
}

export function Players({ S, set }: Props) {
  const [name, setName] = useState('');
  const add = () => {
    const n = name.trim();
    if (!n || S.players.length >= 12) return;
    set((s) => ({ ...s, players: [...s.players, newPlayer(n, s.players)] }));
    setName('');
  };
  return (
    <div class="stack-lg">
      <Top title="Joueurs" onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      <div class="paper stack">
        <h2>Qui joue ce soir ?</h2>
        {S.players.length === 0 && <p>Ajoutez au moins 3 prénoms pour profiter de tous les jeux.</p>}
        {S.players.map((p) => (
          <div class="row between" key={p.id}>
            <Chip p={p} />
            <button class="link" onClick={() => set((s) => ({ ...s, players: s.players.filter((x) => x.id !== p.id) }))} aria-label={`Retirer ${p.name}`}>Retirer</button>
          </div>
        ))}
        <form class="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input class="field grow" placeholder="Prénom" maxLength={14} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-label="Prénom du joueur" />
          <button class="btn small" type="submit" disabled={!name.trim() || S.players.length >= 12}>Ajouter</button>
        </form>
        {S.players.length >= 12 && <p class="muted">12 joueurs maximum.</p>}
      </div>
      {S.players.length === 0 && (
        <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => {
          let players = s.players;
          for (const n of ['Inès', 'Hugo', 'Maya', 'Tom']) players = [...players, newPlayer(n, players)];
          return { ...s, players };
        })}>Remplir avec 4 joueurs de démo</button>
      )}
      <button class="btn block" disabled={S.players.length < 2} onClick={() => set((s) => ({ ...s, screen: 'home' }))}>C’est bon</button>
    </div>
  );
}

const PASSES = [
  { id: 'pass24', name: 'Pass soirée 24 h', price: '1,49 €', desc: 'Tout débloqué pendant 24 heures. Un seul achat pour tout le groupe.' },
  { id: 'lifetime', name: 'Pass à vie', price: '7,99 €', desc: 'Tous les packs, présents et à venir.' },
];

export function buy(id: string, set: Props['set']) {
  set((s) => {
    const ent = { ...s.ent };
    if (id === 'pass24') ent.passUntil = Date.now() + 24 * 3600 * 1000;
    else if (id === 'lifetime') ent.lifetime = true;
    else ent.packs = [...new Set([...ent.packs, id])];
    return { ...s, ent, sheet: null, toast: 'Achat simulé : débloqué.' };
  });
}

function Checkout({ item, onConfirm, onClose }: { item: { name: string; price: string }; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet label="Paiement simulé" onClose={onClose}>
      <div class="stack">
        <h3>{item.name}</h3>
        <p class="display" style={{ fontSize: '30px' }}>{item.price}</p>
        <p class="muted">Paiement simulé pour la démo : rien n’est débité, aucune donnée bancaire n’est demandée.</p>
        <button class="btn block" onClick={onConfirm}>Confirmer l’achat (démo)</button>
        <button class="ghost" style={{ width: '100%' }} onClick={onClose}>Annuler</button>
      </div>
    </Sheet>
  );
}

export function Shop({ S, set }: Props) {
  const [checkout, setCheckout] = useState<string | null>(null);
  const item = [...PACKS, ...PASSES].find((x) => x.id === checkout);
  const passLeft = S.ent.passUntil - Date.now();
  return (
    <div class="stack-lg">
      <Top title="Boutique" onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      <div class="paper stack">
        <h2>Les passes</h2>
        <p class="muted">Un seul payeur suffit : tout le monde joue sur son téléphone.</p>
        {PASSES.map((p) => {
          const active = p.id === 'lifetime' ? S.ent.lifetime : passLeft > 0;
          return (
            <div class="pack" key={p.id}>
              <h3>{p.name}</h3><span class="price">{p.price}</span>
              <small>{p.desc}</small>
              {active ? <span class="owned">{p.id === 'pass24' ? `Actif encore ${Math.ceil(passLeft / 3600000)} h` : 'Actif'}</span> : <button class="btn small" onClick={() => setCheckout(p.id)}>Acheter</button>}
            </div>
          );
        })}
      </div>
      <div class="paper stack">
        <h2>Les packs</h2>
        {PACKS.map((p) => (
          <div class="pack" key={p.id}>
            <h3>{p.name}</h3><span class="price">{p.price}</span>
            <small>{p.game} : {p.desc}</small>
            {p.soon ? <span class="lock">Bientôt</span> : owns(S.ent, p.id) ? <span class="owned">Débloqué</span> : <button class="btn small" onClick={() => setCheckout(p.id)}>Acheter</button>}
          </div>
        ))}
      </div>
      <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => ({ ...s, ent: { packs: [], passUntil: 0, lifetime: false }, toast: 'Achats de démo réinitialisés.' }))}>Réinitialiser les achats de démo</button>
      {item && <Checkout item={item} onClose={() => setCheckout(null)} onConfirm={() => { buy(item.id, set); setCheckout(null); }} />}
    </div>
  );
}

/** Paywall sheet shown when a locked pack is tapped inside a game. */
export function Paywall({ S, set }: Props) {
  const pack = PACKS.find((p) => p.id === S.sheet);
  if (!pack) return null;
  const close = () => set((s) => ({ ...s, sheet: null }));
  return (
    <Sheet label={`Débloquer ${pack.name}`} onClose={close}>
      <div class="stack">
        <span class="pill">{pack.game}</span>
        <h3>{pack.name}</h3>
        <p>{pack.desc}</p>
        <button class="btn block" onClick={() => buy(pack.id, set)}>Débloquer pour {pack.price} (démo)</button>
        <button class="btn paper-btn block" onClick={() => buy('pass24', set)}>Pass soirée 24 h, tout débloqué : 1,49 € (démo)</button>
        <p class="muted"><small>Paiement simulé : rien n’est débité.</small></p>
        <button class="ghost" style={{ width: '100%' }} onClick={close}>Plus tard</button>
      </div>
    </Sheet>
  );
}
