import { useEffect, useState } from 'preact/hooks';
import {
  bump, type Ambiance, GAME_IDS, GAME_NAMES, inProgress, MIN_PLAYERS, nameTaken, newPlayer, owns, PACKS, PASSES, PLUS,
  type GameId, type Props, type SetS,
} from '../store';
import { ONLINE } from '../native';
import * as iap from '../native/purchases';
import { Chip, Sheet, Top } from './kit';
import { LegalLink, LegalLinks } from './legal';
import { Reminder } from './reminder';
import { Dot } from './Dot';
import { Gobo, Logo } from './icons';

const CARDS: Record<GameId, { cls: string; pitch: string; meta: string }> = {
  mytho: { cls: 'g-mytho', pitch: 'Inventez de fausses réponses, trouvez la vraie, piégez vos amis.', meta: '3 à 12 joueurs, 20 min' },
  meche: { cls: 'g-meche', pitch: 'Une réponse et on passe le téléphone, avant que ça explose.', meta: '3 à 12 joueurs, 10 min' },
  ecart: { cls: 'g-ecart', pitch: 'Un dilemme, un pronostic : qui connaît vraiment le groupe ?', meta: '3 à 12 joueurs, 15 min' },
  invites: { cls: 'g-invites', pitch: 'Le quiz dont vous êtes les questions.', meta: '3 à 12 joueurs, 25 min' },
  synchro: { cls: 'g-synchro', pitch: '3, 2, 1… dites le même mot, en même temps.', meta: '2 à 12 joueurs, 10 min' },
  trait: { cls: 'g-trait', pitch: 'Un dessin à plusieurs mains, et un faussaire qui ne connaît pas le mot.', meta: '3 à 12 joueurs, 15 min' },
  coup: { cls: 'g-coup', pitch: 'Une cible, une mission secrète, toute la soirée pour la piéger.', meta: '3 à 12 joueurs, toute la soirée' },
};

/** Opens a game, or the players screen first when the group is too small for it. */
export function openGame(set: SetS, g: GameId) {
  set((s) => (s.players.length >= MIN_PLAYERS[g] ? { ...s, screen: g, pending: null } : { ...s, screen: 'players', pending: g }));
}

const AMBS: [Ambiance, string][] = [['auto', 'Auto'], ['salon', 'Salon'], ['jour', 'Jour']];

export function Home({ S, set }: Props) {
  const first = S.stats.opens <= 2 && S.players.length === 0;
  const go = (screen: 'players' | 'join' | 'shop') => set((s) => ({ ...s, screen }));
  return (
    <div>
      <div class="brand">
        <Logo />
        <h1>Complices</h1>
        <p>{GAME_IDS.length} jeux de soirée sur un seul téléphone. Choisis-en un, on te demandera les prénoms.</p>
      </div>
      {S.players.length > 0 && (
        <div class="roster on-table">
          <div class="dots" aria-hidden="true">{S.players.map((p) => <Dot key={p.id} p={p} size={28} />)}</div>
          <span class="grow">{S.players.length} joueur{S.players.length > 1 ? 's' : ''} : {S.players.map((p) => p.name).join(', ')}</span>
          <button class="ghost" onClick={() => go('players')}>Modifier</button>
        </div>
      )}
      <nav class="hand" aria-label="Jeux">
        {GAME_IDS.map((g) => (
          <button key={g} class={'gamecard ' + CARDS[g].cls + (inProgress(S, g) ? ' live' : '') + (g === 'mytho' && first ? ' first' : '')} onClick={() => openGame(set, g)} aria-labelledby={`gc-${g}-n` + (inProgress(S, g) ? ` gc-${g}-r` : '')} aria-describedby={`gc-${g}-m gc-${g}-p`}>
            <span class="proj" aria-hidden="true"><Gobo game={g} /></span>
            <span class="gobo" aria-hidden="true"><Gobo game={g} /></span>
            <span class="gc-body">
              {g === 'mytho' && first && <span class="first-tag">Pour commencer</span>}
              <span class="meta" id={`gc-${g}-m`}>{CARDS[g].meta}</span>
              <span class="gc-name" id={`gc-${g}-n`}>{GAME_NAMES[g]}</span>
              <span class="gc-pitch" id={`gc-${g}-p`}>{CARDS[g].pitch}</span>
              {inProgress(S, g) && <span class="resume" id={`gc-${g}-r`}>Reprendre</span>}
            </span>
          </button>
        ))}
      </nav>
      <div class="homefoot">
        {ONLINE && <button class="btn paper-btn" onClick={() => go('join')}>Rejoindre une salle</button>}
        <button class="btn paper-btn" onClick={() => go('shop')}>Boutique</button>
      </div>
      {__NET__ !== 'native' && <p class="disclaimer">Version bêta de démonstration. Les achats sont simulés : aucun paiement réel.</p>}
      <div class="amb">
        <span id="amb-label">Ambiance</span>
        <div role="radiogroup" aria-labelledby="amb-label">
          {AMBS.map(([v, label], i) => (
            <button key={v} role="radio" aria-checked={S.amb === v} tabIndex={S.amb === v ? 0 : -1}
              onClick={() => set((s) => ({ ...s, amb: v }))}
              onKeyDown={(e) => {
                const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const next = AMBS[(i + d + AMBS.length) % AMBS.length][0];
                set((s) => ({ ...s, amb: next }));
                ((e.currentTarget as HTMLElement).parentElement?.children[(i + d + AMBS.length) % AMBS.length] as HTMLElement | undefined)?.focus();
              }}>{label}</button>
          ))}
        </div>
      </div>
      {__NET__ === 'native' && <Reminder S={S} set={set} />}
      <LegalLinks />
      <p class="signature">{__NET__ === 'native' ? 'by TheLeXaa' : 'beta by TheLeXaa'}</p>
    </div>
  );
}

export function Players({ S, set }: Props) {
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const pending = S.pending;
  const need = pending ? MIN_PLAYERS[pending] : 2;
  const missing = Math.max(0, need - S.players.length);
  const add = () => {
    const n = name.trim();
    if (!n || S.players.length >= 12) return;
    if (nameTaken(n, S.players)) { setErr('Ce prénom est déjà pris : ajoute une initiale.'); return; }
    set((s) => ({ ...s, players: [...s.players, newPlayer(n, s.players)] }));
    setName('');
    setErr('');
  };
  const done = () => set((s) => ({ ...s, screen: s.pending ?? 'home', pending: null }));
  return (
    <div class="stack-lg">
      <Top title="Joueurs" onBack={() => set((s) => ({ ...s, screen: 'home', pending: null }))} />
      <div class="paper stack">
        <h2>Qui joue ce soir ?</h2>
        {S.players.length === 0 && <p>Tape un prénom puis Entrée, et recommence pour chaque joueur.</p>}
        {S.players.map((p) => (
          <div class="row between" key={p.id}>
            <Chip p={p} />
            <button class="link" onClick={() => set((s) => ({ ...s, players: s.players.filter((x) => x.id !== p.id) }))} aria-label={`Retirer ${p.name}`}>Retirer</button>
          </div>
        ))}
        <form class="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input class="field grow" placeholder="Prénom" maxLength={14} value={name} autoFocus enterKeyHint="next"
            onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); }} aria-label="Prénom du joueur" aria-describedby="name-err" />
          <button class="btn small" type="submit" disabled={!name.trim() || S.players.length >= 12}>Ajouter</button>
        </form>
        <p id="name-err" class="hint" role="alert">{err}</p>
        {S.players.length >= 12 && <p class="muted">12 joueurs maximum.</p>}
      </div>
      {S.players.length === 0 && (
        <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => {
          let players = s.players;
          for (const n of ['Inès', 'Hugo', 'Maya', 'Tom']) players = [...players, newPlayer(n, players)];
          return { ...s, players };
        })}>{__NET__ === 'native' ? 'Remplir avec 4 joueurs d’exemple' : 'Remplir avec 4 joueurs de démo'}</button>
      )}
      <button class="btn block" disabled={missing > 0} onClick={done}>
        {pending ? `Jouer à ${GAME_NAMES[pending]}` : 'C’est bon'}
      </button>
      {missing > 0 && <p class="center on-table">Encore {missing} prénom{missing > 1 ? 's' : ''}{pending ? ` pour ${GAME_NAMES[pending]}` : ''}.</p>}
    </div>
  );
}

export function buy(id: string, set: Props['set']) {
  set((s) => {
    const ent = { ...s.ent };
    if (id === 'pass24') ent.passUntil = Date.now() + 24 * 3600 * 1000;
    else if (id === 'lifetime') ent.lifetime = true;
    else ent.packs = [...new Set([...ent.packs, id])];
    return { ...s, ent, sheet: null, stats: bump(s.stats, 'purchases', id), toast: 'Achat simulé : c’est débloqué.' };
  });
}

/** Native app: localised prices, and the state of the purchase or restore in progress. */
function useStoreFront(set: SetS) {
  const [info, setInfo] = useState<Record<string, iap.ProductInfo> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reload = () => { setInfo(null); void iap.loadProducts().then(setInfo); };
  useEffect(reload, []);
  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setError('');
    const msg = await task();
    setBusy(false);
    setError(msg);
  };
  return {
    busy,
    error,
    reload,
    loading: !info,
    /** Some price the store did not give: nothing can be bought without its real price. */
    missing: !!info && Object.keys(iap.SKUS).some((id) => !info[id]),
    plus: info?.plus,
    price: (item: { id: string }) => info?.[item.id]?.price,
    buy: (id: string) => run(async () => {
      const r = await iap.buy(id);
      if (r === 'ok') set((s) => ({ ...s, sheet: null, stats: bump(s.stats, 'purchases', id), toast: 'C’est débloqué, merci !' }));
      if (r === 'pending') return 'Achat en attente de validation : il se débloquera dès que le paiement sera approuvé.';
      return r === 'error' ? 'L’achat n’a pas abouti. Vérifie ta connexion, puis réessaie.' : '';
    }),
    restore: () => run(async () => {
      const r = await iap.restore();
      if (r === 'ok') set((s) => ({ ...s, sheet: null, toast: 'Achats restaurés.' }));
      if (r === 'empty') return 'Aucun achat à restaurer sur ce compte.';
      return r === 'error' ? 'Restauration impossible. Vérifie ta connexion, puis réessaie.' : '';
    }),
    manage: () => run(async () => ((await iap.manageSubscriptions()) ? '' : 'Ouverture impossible : passe par les réglages de ton compte Apple ou Google.')),
  };
}
type StoreFront = ReturnType<typeof useStoreFront>;

function StoreStatus({ store }: { store: StoreFront }) {
  return (
    <>
      <p class="muted" role="status">{store.busy ? 'Connexion à la boutique…' : store.loading ? 'Chargement des prix…' : ''}</p>
      {store.error && <p role="alert" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><strong>{store.error}</strong></p>}
    </>
  );
}

function Retry({ store }: { store: StoreFront }) {
  return store.missing ? <button class="ghost" onClick={store.reload}>Prix indisponible, réessayer</button> : null;
}

function ManageButton({ store, cls }: { store: StoreFront; cls: string }) {
  return <button class={cls} disabled={store.busy} onClick={() => void store.manage()}>Gérer mon abonnement</button>;
}

/** Complices+ with the terms Apple and Google require next to a subscription's buy button. */
function Plus({ S, store, quiet }: { S: Props['S']; store: StoreFront; quiet?: boolean }) {
  const price = store.price(PLUS);
  const trial = !!store.plus?.trial;
  const [now] = useState(() => Date.now());
  const active = S.ent.subUntil > now;
  return (
    <div class="stack">
      <h3>{PLUS.name}</h3>
      <p>{PLUS.desc}</p>
      {price && !active && <p><strong>{trial ? `3 jours d’essai gratuit, puis ${price} par an` : `${price} par an`}</strong></p>}
      {active ? (
        <>
          <span class="owned">Abonnement actif</span>
          <ManageButton store={store} cls="btn block" />
        </>
      ) : (
        <button class={quiet ? 'btn paper-btn block' : 'btn block'} disabled={store.busy || !price} onClick={() => void store.buy(PLUS.id)}>
          {!price ? 'S’abonner à Complices+' : trial ? `S’abonner : 3 jours gratuits, puis ${price}/an` : `S’abonner : ${price}/an`}
        </button>
      )}
      <p class="muted"><small>
        Abonnement d’un an, renouvelé automatiquement au même prix sauf résiliation au moins 24 h avant la fin de la période{trial ? ' (ou de l’essai)' : ''}.
        Gestion et résiliation dans les réglages de ton compte Apple ou Google.
      </small></p>
      {!active && <ManageButton store={store} cls="link" />}
      {/* In the shop these links are at the bottom of the page; the sheet needs its own. */}
      {quiet && (
        <div class="legal">
          <LegalLink page="conditions">Conditions d’utilisation</LegalLink>
          <LegalLink page="confidentialite">Confidentialité</LegalLink>
        </div>
      )}
    </div>
  );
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

export function Shop(props: Props) {
  return __NET__ === 'native' ? <NativeShop {...props} /> : <ShopView {...props} />;
}

function NativeShop(props: Props) {
  return <ShopView {...props} store={useStoreFront(props.set)} />;
}

function ShopView({ S, set, store }: Props & { store?: StoreFront }) {
  const [checkout, setCheckout] = useState<string | null>(null);
  const [resetAsk, setResetAsk] = useState(false);
  const [now] = useState(() => Date.now());
  const item = [...PACKS, ...PASSES].find((x) => x.id === checkout);
  const passLeft = S.ent.passUntil - now;
  const statsJson = JSON.stringify({ ...S.stats, players: S.players.length }, null, 1);
  const price = (p: { id: string; price: string }) => (store ? store.price(p) : p.price);
  // Store app: what is already covered is not offered again.
  const everything = !!store && S.ent.lifetime;
  const subscribed = !!store && S.ent.subUntil > now;
  const buyButton = (p: { id: string; name: string; price: string }) => (
    <button class={store ? 'btn small paper-btn' : 'btn small'} disabled={store && (store.busy || !store.price(p))}
      aria-label={store ? ['Acheter ' + p.name, store.price(p)].filter(Boolean).join(', ') : undefined}
      onClick={() => (store ? void store.buy(p.id) : setCheckout(p.id))}>Acheter</button>
  );
  return (
    <div class="stack-lg">
      <Top title="Boutique" onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      {store && (
        <div class="paper stack">
          <StoreStatus store={store} />
          {everything ? (
            <>
              <h2>Tout est débloqué</h2>
              <p>Le pass à vie ouvre tous les packs, présents et à venir, sur ce téléphone.</p>
              {subscribed && (
                <>
                  <p><strong>Ton abonnement Complices+ est encore actif : résilie-le pour ne plus être prélevé.</strong></p>
                  <ManageButton store={store} cls="btn block" />
                </>
              )}
            </>
          ) : (
            <>
              <Retry store={store} />
              <Plus S={S} store={store} />
            </>
          )}
          <button class="ghost" disabled={store.busy} onClick={() => void store.restore()}>Restaurer mes achats</button>
        </div>
      )}
      {!everything && <div class="paper stack">
        <h2>Les passes</h2>
        <p class="muted">Un seul achat pour tout le groupe : sur le téléphone qu’on se passe{ONLINE ? ', et pour toute la salle quand chacun rejoint Mytho en ligne' : ''}.</p>
        {subscribed && <p><strong>Tu es abonné : si tu prends le pass à vie, résilie ensuite ton abonnement (bouton « Gérer mon abonnement »).</strong></p>}
        {PASSES.filter((p) => !(subscribed && p.id === 'pass24')).map((p) => {
          const active = p.id === 'lifetime' ? S.ent.lifetime : passLeft > 0;
          return (
            <div class="pack pass" key={p.id}>
              <h3>{p.name}</h3><span class="price">{price(p)}</span>
              <small>{p.desc}</small>
              {active ? <span class="owned">{p.id === 'pass24' ? `Actif encore ${Math.ceil(passLeft / 3600000)} h` : 'Actif'}</span> : buyButton(p)}
            </div>
          );
        })}
      </div>}
      {!everything && !subscribed && <div class="paper stack">
        <h2>Les packs</h2>
        {PACKS.map((p) => (
          <div class="pack" key={p.id}>
            <h3>{p.name}</h3><span class="price">{__NET__ !== 'native' && p.soon ? 'Bientôt' : price(p)}</span>
            <small>{p.game} : {p.desc}</small>
            {__NET__ !== 'native' && p.soon ? (
              <button class="ghost" aria-pressed={(S.stats.interests[p.id] ?? 0) > 0}
                onClick={() => set((s) => ({ ...s, stats: bump(s.stats, 'interests', p.id), toast: 'Noté : merci, ça nous aide à choisir le prochain pack.' }))}>
                {(S.stats.interests[p.id] ?? 0) > 0 ? 'Intérêt noté' : 'Ça m’intéresse'}
              </button>
            ) : owns(S.ent, p.id, now) ? <span class="owned">Débloqué</span> : buyButton(p)}
          </div>
        ))}
      </div>}
      <p class="center on-table">Aucun compte, aucune pub. Les prénoms restent sur ce téléphone{ONLINE ? ' (sauf pendant une partie en ligne)' : ''}.</p>
      <LegalLinks />
      {__NET__ !== 'native' && <details class="paper stack">
        <summary><strong>Mesures de la bêta</strong></summary>
        <p class="muted">Ces compteurs restent sur ce téléphone. Copie-les pour les envoyer après une soirée de test.</p>
        <textarea class="field statbox" readOnly value={statsJson} aria-label="Mesures de la bêta" />
        <button class="ghost" onClick={async () => {
          try { await navigator.clipboard.writeText(statsJson); set((s) => ({ ...s, toast: 'Mesures copiées.' })); }
          catch { set((s) => ({ ...s, toast: 'Copie impossible ici : sélectionne le texte à la main.' })); }
        }}>Copier les mesures</button>
        {resetAsk ? (
          <div class="row">
            <button class="btn red grow" onClick={() => { set((s) => ({ ...s, ent: { packs: [], passUntil: 0, lifetime: false, subUntil: 0 }, toast: 'Achats de démo réinitialisés.' })); setResetAsk(false); }}>Oui, tout réinitialiser</button>
            <button class="ghost grow" onClick={() => setResetAsk(false)}>Annuler</button>
          </div>
        ) : <button class="link" onClick={() => setResetAsk(true)}>Réinitialiser les achats de démo</button>}
      </details>}
      {__NET__ !== 'native' && item && <Checkout item={item} onClose={() => setCheckout(null)} onConfirm={() => { buy(item.id, set); setCheckout(null); }} />}
    </div>
  );
}

/** Paywall sheet shown when a locked pack is tapped inside a game. */
export function Paywall(props: Props) {
  if (!PACKS.some((p) => p.id === props.S.sheet)) return null;
  return __NET__ === 'native' ? <NativePaywall {...props} /> : <PaywallView {...props} />;
}

function NativePaywall(props: Props) {
  return <PaywallView {...props} store={useStoreFront(props.set)} />;
}

function PaywallView({ S, set, store }: Props & { store?: StoreFront }) {
  const pack = PACKS.find((p) => p.id === S.sheet);
  if (!pack) return null;
  const close = () => set((s) => ({ ...s, sheet: null }));
  const pass = PASSES[0];
  const life = PASSES[1];
  const about = (
    <div class="stack">
      <p>{pack.desc}</p>
      {pack.samples && (
        <div class="stack">
          <strong>Par exemple</strong>
          {pack.samples.map((x) => <p key={x} class="hint">« {x} »</p>)}
        </div>
      )}
    </div>
  );
  return (
    <Sheet label={`Débloquer ${pack.name}`} onClose={close}>
      <div class="stack">
        <span class="pill">{pack.game}</span>
        <h3>{pack.name}</h3>
        {/* Opened in the middle of a game: the one-evening pass for the whole table comes first. */}
        <p><strong>{pass.name}, pour tout le groupe</strong></p>
        {__NET__ === 'native' && store ? (
          <>
            <Retry store={store} />
            <button class="btn block" disabled={store.busy || !store.price(pass)} onClick={() => void store.buy(pass.id)}>{['Tout débloquer ce soir', store.price(pass)].filter(Boolean).join(' : ')}</button>
            <Plus S={S} store={store} quiet />
            {about}
            <button class="btn paper-btn block" disabled={store.busy || !store.price(pack)} onClick={() => void store.buy(pack.id)}>{['Seulement ce pack, pour toujours', store.price(pack)].filter(Boolean).join(' : ')}</button>
            <button class="link" disabled={store.busy || !store.price(life)} onClick={() => void store.buy(life.id)}>{['Ou le pass à vie, tous les packs', store.price(life)].filter(Boolean).join(' : ')}</button>
            <button class="link" disabled={store.busy} onClick={() => void store.restore()}>Restaurer mes achats</button>
            <StoreStatus store={store} />
          </>
        ) : __NET__ !== 'native' && (
          <>
            <button class="btn block" onClick={() => buy(pass.id, set)}>Tout débloquer ce soir : {pass.price} (démo)</button>
            {about}
            <button class="btn paper-btn block" onClick={() => buy(pack.id, set)}>Seulement ce pack, pour toujours : {pack.price} (démo)</button>
            <button class="link" onClick={() => buy(life.id, set)}>Ou le pass à vie, tous les packs : {life.price} (démo)</button>
            <p class="muted"><small>Paiement simulé : rien n’est débité. Un seul achat suffit pour tout le groupe.</small></p>
          </>
        )}
        <button class="ghost" style={{ width: '100%' }} onClick={close}>Plus tard</button>
      </div>
    </Sheet>
  );
}

/** Discreet offer after a finished game, shown at most once per session. */
export function Offer({ S, set, pack }: Props & { pack: string }) {
  const p = PACKS.find((x) => x.id === pack);
  if (!p || S.offered || owns(S.ent, pack)) return null;
  return (
    <div class="offer">
      <div><strong>Envie de pimenter la prochaine ?</strong><br /><small>{p.name} : {p.samples?.[0] ? `« ${p.samples[0]} »` : p.desc}</small></div>
      <div class="row">
        <button class="btn small paper-btn" onClick={() => set((s) => ({ ...s, offered: true, sheet: pack, stats: bump(s.stats, 'paywall', pack) }))}>Voir</button>
        <button class="link" aria-label="Fermer l’offre" onClick={() => set((s) => ({ ...s, offered: true }))}>Non merci</button>
      </div>
    </div>
  );
}
