import { useEffect, useState } from 'preact/hooks';
import {
  bump, type Ambiance, GAME_IDS, GAME_NAMES, inProgress, MIN_PLAYERS, nameTaken, newPlayer, owns, PACKS, PASSES, PLUS,
  type GameId, type Props, type SetS,
} from '../store';
import { ENDONYM, LANG_SETTINGS, lang, quote, T } from '../i18n';
import { ONLINE, STORE } from '../native';
import * as iap from '../native/purchases';
import { HTML_LANG } from '../i18n/core';
import { Chip, Sheet, Top, withLang } from './kit';
import { LegalLink, LegalLinks } from './legal';
import { Reminder } from './reminder';
import { Dot } from './Dot';
import { Gobo, Logo } from './icons';

const CARD_CLS: Record<GameId, string> = {
  mytho: 'g-mytho', meche: 'g-meche', ecart: 'g-ecart', invites: 'g-invites', synchro: 'g-synchro', trait: 'g-trait', coup: 'g-coup',
};

/** Opens a game, or the players screen first when the group is too small for it. */
export function openGame(set: SetS, g: GameId) {
  set((s) => (s.players.length >= MIN_PLAYERS[g] ? { ...s, screen: g, pending: null } : { ...s, screen: 'players', pending: g }));
}

const AMBS: Ambiance[] = ['auto', 'salon', 'jour'];

/** Switching language changes the height of what is above: the tapped button stays under the finger. */
function keepInPlace(el: HTMLElement, act: () => void) {
  const top = el.getBoundingClientRect().top;
  act();
  requestAnimationFrame(() => window.scrollBy(0, el.getBoundingClientRect().top - top));
}

/** Segmented control: one radio per option, arrow keys move the selection and the focus. */
function Radios<V extends string>({ id, cls, title, options, value, label, langOf, onPick }: {
  id: string; cls: string; title: string; options: readonly V[]; value: V; label: (v: V) => string; langOf?: (v: V) => string | undefined; onPick: (v: V) => void;
}) {
  return (
    <div class={cls}>
      <span id={id}>{title}</span>
      <div role="radiogroup" aria-labelledby={id}>
        {options.map((v, i) => (
          <button key={v} role="radio" lang={langOf?.(v)} aria-checked={value === v} tabIndex={value === v ? 0 : -1}
            onClick={(e) => keepInPlace(e.currentTarget as HTMLElement, () => onPick(v))}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const n = (i + d + options.length) % options.length;
              onPick(options[n]);
              ((e.currentTarget as HTMLElement).parentElement?.children[n] as HTMLElement | undefined)?.focus();
            }}>{label(v)}</button>
        ))}
      </div>
    </div>
  );
}

export function Home({ S, set }: Props) {
  const first = S.stats.opens <= 2 && S.players.length === 0;
  const go = (screen: 'players' | 'join' | 'shop') => set((s) => ({ ...s, screen }));
  return (
    <div>
      <div class="brand">
        <Logo />
        <h1>Complices</h1>
        {__BETA__ && <span class="pill">{T.demo.badge}</span>}
        <p>{T.home.intro(GAME_IDS.length)}</p>
      </div>
      {S.players.length > 0 && (
        <div class="roster on-table">
          <div class="dots" aria-hidden="true">{S.players.map((p) => <Dot key={p.id} p={p} size={28} />)}</div>
          <span class="grow">{T.home.roster(S.players.length, S.players.map((p) => p.name))}</span>
          <button class="ghost" onClick={() => go('players')}>{T.home.edit}</button>
        </div>
      )}
      <nav class="hand" aria-label={T.home.games}>
        {GAME_IDS.map((g) => (
          <button key={g} class={'gamecard ' + CARD_CLS[g] + (inProgress(S, g) ? ' live' : '') + (g === 'mytho' && first ? ' first' : '')} onClick={() => openGame(set, g)} aria-labelledby={`gc-${g}-n` + (inProgress(S, g) ? ` gc-${g}-r` : '')} aria-describedby={`gc-${g}-m gc-${g}-p`}>
            <span class="proj" aria-hidden="true"><Gobo game={g} /></span>
            <span class="gobo" aria-hidden="true"><Gobo game={g} /></span>
            <span class="gc-body">
              {g === 'mytho' && first && <span class="first-tag">{T.home.startHere}</span>}
              <span class="meta" id={`gc-${g}-m`}>{T.home.cards[g].meta}</span>
              <span class="gc-name" id={`gc-${g}-n`}>{GAME_NAMES[g]}</span>
              <span class="gc-pitch" id={`gc-${g}-p`}>{T.home.cards[g].pitch}</span>
              {inProgress(S, g) && <span class="resume" id={`gc-${g}-r`}>{T.home.resume}</span>}
            </span>
          </button>
        ))}
      </nav>
      <div class="homefoot">
        {ONLINE && <button class="btn paper-btn" onClick={() => go('join')}>{T.demo.joinRoom}</button>}
        <button class="btn paper-btn" onClick={() => go('shop')}>{T.home.shop}</button>
      </div>
      {!STORE && <p class="disclaimer">{T.demo.disclaimer}</p>}
      <Radios id="amb-label" cls="amb" title={T.home.ambLabel} options={AMBS} value={S.amb} label={(v) => T.home.amb[v]}
        onPick={(amb) => set((s) => ({ ...s, amb }))} />
      <Radios id="lang-label" cls="amb langs" title={T.common.langLabel} options={LANG_SETTINGS} value={S.lang}
        label={(v) => (v === 'auto' ? T.common.langAuto : ENDONYM[v])} langOf={(v) => (v === 'auto' ? undefined : HTML_LANG[v])}
        onPick={(l) => set((s) => ({ ...s, lang: l }))} />
      {S.lang === 'auto' && <p class="hint lang-hint">{withLang(T.common.langAutoHint(ENDONYM[lang]), [ENDONYM[lang]], HTML_LANG[lang])}</p>}
      {__NET__ === 'native' && <Reminder S={S} set={set} />}
      <LegalLinks />
      <p class="signature">{STORE ? 'by TheLeXaa' : __BETA__ ? 'beta FR·EN·PT by TheLeXaa' : 'beta by TheLeXaa'}</p>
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
    if (nameTaken(n, S.players)) { setErr(T.home.nameTaken); return; }
    set((s) => ({ ...s, players: [...s.players, newPlayer(n, s.players)] }));
    setName('');
    setErr('');
  };
  const done = () => set((s) => ({ ...s, screen: s.pending ?? 'home', pending: null }));
  return (
    <div class="stack-lg">
      <Top title={T.home.players} onBack={() => set((s) => ({ ...s, screen: 'home', pending: null }))} />
      <div class="paper stack">
        <h2>{T.home.whoPlays}</h2>
        {S.players.length === 0 && <p>{T.home.typeNames}</p>}
        {S.players.map((p) => (
          <div class="row between" key={p.id}>
            <Chip p={p} />
            <button class="link" onClick={() => set((s) => ({ ...s, players: s.players.filter((x) => x.id !== p.id) }))} aria-label={T.home.removeName(p.name)}>{T.home.remove}</button>
          </div>
        ))}
        <form class="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input class="field grow" placeholder={T.home.namePlaceholder} maxLength={14} value={name} autoFocus enterKeyHint="next"
            onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); }} aria-label={T.home.nameLabel} aria-describedby="name-err" />
          <button class="btn small" type="submit" disabled={!name.trim() || S.players.length >= 12}>{T.home.add}</button>
        </form>
        <p id="name-err" class="hint" role="alert">{err}</p>
        {S.players.length >= 12 && <p class="muted">{T.home.maxPlayers}</p>}
      </div>
      {S.players.length === 0 && (
        <button class="ghost" style={{ width: '100%' }} onClick={() => set((s) => {
          let players = s.players;
          for (const n of T.home.sampleNames) players = [...players, newPlayer(n, players)];
          return { ...s, players };
        })}>{__NET__ === 'native' ? T.home.fillSample : T.demo.fillDemo}</button>
      )}
      <button class="btn block" disabled={missing > 0} onClick={done}>
        {pending ? T.home.play(GAME_NAMES[pending]) : T.home.done}
      </button>
      {missing > 0 && <p class="center on-table">{T.home.moreNames(missing, pending ? GAME_NAMES[pending] : '')}</p>}
    </div>
  );
}

export function buy(id: string, set: Props['set']) {
  set((s) => {
    const ent = { ...s.ent };
    if (id === 'pass24') ent.passUntil = Date.now() + 24 * 3600 * 1000;
    else if (id === 'lifetime') ent.lifetime = true;
    else ent.packs = [...new Set([...ent.packs, id])];
    return { ...s, ent, sheet: null, stats: bump(s.stats, 'purchases', id), toast: T.demo.simulatedUnlocked };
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
      if (r === 'ok') set((s) => ({ ...s, sheet: null, stats: bump(s.stats, 'purchases', id), toast: T.shop.unlocked }));
      if (r === 'pending') return T.shop.pending;
      return r === 'error' ? T.shop.buyFailed : '';
    }),
    restore: () => run(async () => {
      const r = await iap.restore();
      if (r === 'ok') set((s) => ({ ...s, sheet: null, toast: T.shop.restored }));
      if (r === 'empty') return T.shop.nothingToRestore;
      return r === 'error' ? T.shop.restoreFailed : '';
    }),
    manage: () => run(async () => ((await iap.manageSubscriptions()) ? '' : T.shop.manageFailed)),
  };
}
type StoreFront = ReturnType<typeof useStoreFront>;

function StoreStatus({ store }: { store: StoreFront }) {
  return (
    <>
      <p class="muted" role="status">{store.busy ? T.shop.connecting : store.loading ? T.shop.loadingPrices : ''}</p>
      {store.error && <p role="alert" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><strong>{store.error}</strong></p>}
    </>
  );
}

function Retry({ store }: { store: StoreFront }) {
  return store.missing ? <button class="ghost" onClick={store.reload}>{T.shop.retryPrice}</button> : null;
}

function ManageButton({ store, cls }: { store: StoreFront; cls: string }) {
  return <button class={cls} disabled={store.busy} onClick={() => void store.manage()}>{T.shop.manage}</button>;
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
      {price && !active && <p><strong>{trial ? T.shop.trialPrice(price) : T.shop.yearPrice(price)}</strong></p>}
      {active ? (
        <>
          <span class="owned">{T.shop.subActive}</span>
          <ManageButton store={store} cls="btn block" />
        </>
      ) : (
        <button class={quiet ? 'btn paper-btn block' : 'btn block'} disabled={store.busy || !price} onClick={() => void store.buy(PLUS.id)}>
          {!price ? T.shop.subscribePlus : trial ? T.shop.subscribeTrial(price) : T.shop.subscribe(price)}
        </button>
      )}
      <p class="muted"><small>
        {T.shop.renewTerms(trial)}
      </small></p>
      {!active && <ManageButton store={store} cls="link" />}
      {/* In the shop these links are at the bottom of the page; the sheet needs its own. */}
      {quiet && (
        <div class="legal">
          <LegalLink page="conditions">{T.home.termsOfUse}</LegalLink>
          <LegalLink page="confidentialite">{T.common.privacy}</LegalLink>
        </div>
      )}
    </div>
  );
}

function Checkout({ item, onConfirm, onClose }: { item: { name: string; price: string }; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet label={T.demo.checkoutLabel} onClose={onClose}>
      <div class="stack">
        <h3>{item.name}</h3>
        <p class="display" style={{ fontSize: '30px' }}>{item.price}</p>
        <p class="muted">{T.demo.checkoutNote}</p>
        <button class="btn block" onClick={onConfirm}>{T.demo.confirmDemo}</button>
        <button class="ghost" style={{ width: '100%' }} onClick={onClose}>{T.demo.cancel}</button>
      </div>
    </Sheet>
  );
}

export function Shop(props: Props) {
  return STORE ? <NativeShop {...props} /> : <ShopView {...props} />;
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
      aria-label={store ? [T.shop.buyLabel(p.name), store.price(p)].filter(Boolean).join(', ') : undefined}
      onClick={() => (store ? void store.buy(p.id) : setCheckout(p.id))}>{T.shop.buy}</button>
  );
  return (
    <div class="stack-lg">
      <Top title={T.shop.title} onBack={() => set((s) => ({ ...s, screen: 'home' }))} />
      {store && (
        <div class="paper stack">
          <StoreStatus store={store} />
          {everything ? (
            <>
              <h2>{T.shop.allUnlocked}</h2>
              <p>{T.shop.lifetimeCovers}</p>
              {subscribed && (
                <>
                  <p><strong>{T.shop.stillSubscribed}</strong></p>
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
          <button class="ghost" disabled={store.busy} onClick={() => void store.restore()}>{T.shop.restore}</button>
        </div>
      )}
      {!everything && <div class="paper stack">
        <h2>{T.shop.passes}</h2>
        <p class="muted">{T.shop.passesIntro(ONLINE, GAME_NAMES.mytho)}</p>
        {subscribed && <p><strong>{T.shop.cancelAfterLifetime}</strong></p>}
        {PASSES.filter((p) => !(subscribed && p.id === 'pass24')).map((p) => {
          const active = p.id === 'lifetime' ? S.ent.lifetime : passLeft > 0;
          return (
            <div class="pack pass" key={p.id}>
              <h3>{p.name}</h3><span class="price">{price(p)}</span>
              <small>{p.desc}</small>
              {active ? <span class="owned">{p.id === 'pass24' ? T.shop.activeHours(Math.ceil(passLeft / 3600000)) : T.shop.active}</span> : buyButton(p)}
            </div>
          );
        })}
      </div>}
      {!everything && !subscribed && <div class="paper stack">
        <h2>{T.shop.packs}</h2>
        {PACKS.map((p) => (
          <div class="pack" key={p.id}>
            <h3>{p.name}</h3><span class="price">{!STORE && p.soon ? T.demo.soon : price(p)}</span>
            <small>{T.shop.packLine(p.game, p.desc)}</small>
            {!STORE && p.soon ? (
              <button class="ghost" aria-pressed={(S.stats.interests[p.id] ?? 0) > 0}
                onClick={() => set((s) => ({ ...s, stats: bump(s.stats, 'interests', p.id), toast: T.demo.interestToast }))}>
                {(S.stats.interests[p.id] ?? 0) > 0 ? T.demo.interestNoted : T.demo.interested}
              </button>
            ) : owns(S.ent, p.id, now) ? <span class="owned">{T.shop.owned}</span> : buyButton(p)}
          </div>
        ))}
      </div>}
      <p class="center on-table">{T.shop.privacyNote(ONLINE)}</p>
      <LegalLinks />
      {!STORE && <details class="paper stack">
        <summary><strong>{T.demo.stats}</strong></summary>
        <p class="muted">{T.demo.statsNote}</p>
        <textarea class="field statbox" readOnly value={statsJson} aria-label={T.demo.stats} />
        <button class="ghost" onClick={async () => {
          try { await navigator.clipboard.writeText(statsJson); set((s) => ({ ...s, toast: T.demo.statsCopied })); }
          catch { set((s) => ({ ...s, toast: T.demo.statsCopyFailed })); }
        }}>{T.demo.copyStats}</button>
        {resetAsk ? (
          <div class="row">
            <button class="btn red grow" onClick={() => { set((s) => ({ ...s, ent: { packs: [], passUntil: 0, lifetime: false, subUntil: 0 }, toast: T.demo.resetDone })); setResetAsk(false); }}>{T.demo.resetConfirm}</button>
            <button class="ghost grow" onClick={() => setResetAsk(false)}>{T.demo.cancel}</button>
          </div>
        ) : <button class="link" onClick={() => setResetAsk(true)}>{T.demo.reset}</button>}
      </details>}
      {!STORE && item && <Checkout item={item} onClose={() => setCheckout(null)} onConfirm={() => { buy(item.id, set); setCheckout(null); }} />}
    </div>
  );
}

/** Paywall sheet shown when a locked pack is tapped inside a game. */
export function Paywall(props: Props) {
  if (!PACKS.some((p) => p.id === props.S.sheet)) return null;
  return STORE ? <NativePaywall {...props} /> : <PaywallView {...props} />;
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
  const priced = (label: string, price?: string) => (price ? T.shop.withPrice(label, price) : label);
  const about = (
    <div class="stack">
      <p>{pack.desc}</p>
      {pack.samples && (
        <div class="stack">
          <strong>{T.shop.example}</strong>
          {pack.samples.map((x) => <p key={x} class="hint">{quote(lang, x)}</p>)}
        </div>
      )}
    </div>
  );
  return (
    <Sheet label={T.shop.unlockLabel(pack.name)} onClose={close}>
      <div class="stack">
        <span class="pill">{pack.game}</span>
        <h3>{pack.name}</h3>
        {/* Opened in the middle of a game: the one-evening pass for the whole table comes first. */}
        <p><strong>{T.shop.forEveryone(pass.name)}</strong></p>
        {STORE && store ? (
          <>
            <Retry store={store} />
            <button class="btn block" disabled={store.busy || !store.price(pass)} onClick={() => void store.buy(pass.id)}>{priced(T.shop.unlockTonight, store.price(pass))}</button>
            <Plus S={S} store={store} quiet />
            {about}
            <button class="btn paper-btn block" disabled={store.busy || !store.price(pack)} onClick={() => void store.buy(pack.id)}>{priced(T.shop.onlyThisPack, store.price(pack))}</button>
            <button class="link" disabled={store.busy || !store.price(life)} onClick={() => void store.buy(life.id)}>{priced(T.shop.orLifetime, store.price(life))}</button>
            <button class="link" disabled={store.busy} onClick={() => void store.restore()}>{T.shop.restore}</button>
            <StoreStatus store={store} />
          </>
        ) : !STORE && (
          <>
            <button class="btn block" onClick={() => buy(pass.id, set)}>{T.demo.demoPrice(T.shop.unlockTonight, pass.price)}</button>
            {about}
            <button class="btn paper-btn block" onClick={() => buy(pack.id, set)}>{T.demo.demoPrice(T.shop.onlyThisPack, pack.price)}</button>
            <button class="link" onClick={() => buy(life.id, set)}>{T.demo.demoPrice(T.shop.orLifetime, life.price)}</button>
            <p class="muted"><small>{T.demo.simulatedNote}</small></p>
          </>
        )}
        <button class="ghost" style={{ width: '100%' }} onClick={close}>{T.shop.later}</button>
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
      <div><strong>{T.shop.offerTitle}</strong><br /><small>{T.shop.packLine(p.name, p.samples?.[0] ? quote(lang, p.samples[0]) : p.desc)}</small></div>
      <div class="row">
        <button class="btn small paper-btn" onClick={() => set((s) => ({ ...s, offered: true, sheet: pack, stats: bump(s.stats, 'paywall', pack) }))}>{T.shop.offerSee}</button>
        <button class="link" aria-label={T.shop.offerClose} onClick={() => set((s) => ({ ...s, offered: true }))}>{T.shop.offerNo}</button>
      </div>
    </div>
  );
}
