/** Beta only (every use is behind `FEEDBACK`): the feedback sheet and the export of what was saved. No server. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { FEEDBACK } from '../build';
import { exportText, areaName, refOf, refsOf } from '../feedback';
import { lang, T } from '../i18n';
import { isNative, ONLINE, share } from '../native';
import { clip, draftKey, keepDraft, keepRefused, FEEDBACK_AREAS, FEEDBACK_MAX, FEEDBACK_TEXT_MAX, save as persist, type Feedback, type FeedbackArea, type FeedbackDraft, type GameId, type Props, type SetS, type Store } from '../store';
import { ArmedButton, Radios, Sheet, useArmed } from './kit';

const RATINGS = ['1', '2', '3', '4', '5'] as const;

/** What can be copied: the saved entries, then those the phone refused. */
const copyable = (S: Store) => [...S.feedback, ...S.refused.map((r) => r.entry)];

/** `rescuing`: the sheet already shows its own « Copy » button, with the same content. */
export function FeedbackExport({ S, set, rescuing }: Props & { rescuing?: boolean }) {
  const [ask, setAsk] = useState(false);
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState(false);
  // The button that had the focus disappears with the confirmation: put it back somewhere in the dialog.
  const refocusRef = useRef<'cancelled' | 'deleted' | null>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (ask) cancelRef.current?.focus({ preventScroll: true }); }, [ask]);
  useEffect(() => {
    // The list and the question may re-render in either order: wait for the one that was changed.
    if (refocusRef.current === 'cancelled' ? !ask : refocusRef.current === 'deleted' && !copyable(S).length) {
      targetRef.current?.focus();
      refocusRef.current = null;
    }
  });
  const t = T.fb;
  const at = (el: HTMLElement | null) => { if (el) targetRef.current = el; };
  const all = copyable(S);
  const unsaved = all.length - S.feedback.length;
  if (!all.length) return <p class="muted" role="status" tabIndex={-1} ref={at}>{t.count(0)}</p>;
  const text = () => exportText(all, __BUILD__);
  const failed = () => { setStatus(t.copyFailed); setManual(true); };
  return (
    <div class="stack">
      <p class="muted">{t.count(S.feedback.length)}</p>
      {unsaved > 0 && <p class="hint">{t.unsaved(unsaved)}</p>}
      {S.feedback.length >= FEEDBACK_MAX - 20 && <p class="hint">{t.nearCap(FEEDBACK_MAX)}</p>}
      {!rescuing && <button class="ghost" onClick={async () => {
        try { await navigator.clipboard.writeText(text()); setStatus(t.copied); }
        catch { failed(); }
      }}>{t.copy}</button>}
      {(isNative() || typeof navigator.share === 'function') && (
        <button class="ghost" onClick={async () => {
          const result = await share({ title: 'Complices', text: text() });
          if (result === 'copied') setStatus(t.copied);
          else if (result === 'unavailable') failed();
        }}>{t.share}</button>
      )}
      <p class="hint" role="status">{status}</p>
      {manual && <textarea class="field statbox" readOnly value={text()} aria-label={t.copy} />}
      {ask ? (
        // « Cancel » takes the place of the link, so a double tap deletes nothing.
        <div class="stack">
          <button ref={cancelRef} class="ghost" onClick={() => { refocusRef.current = 'cancelled'; setAsk(false); }}>{T.demo.cancel}</button>
          <ArmedButton focus={false} cls="btn outline-bad block" onClick={() => { refocusRef.current = 'deleted'; set((s) => ({ ...s, feedback: [], feedbackDrafts: {}, refused: [] })); setAsk(false); }}>{t.clearConfirm}</ArmedButton>
        </div>
      ) : <button class="link" ref={at} onClick={() => setAsk(true)}>{t.clear}</button>}
    </div>
  );
}

/** Shown when the phone refused to save: the only way to get the text out before the page is closed. */
function Rescue({ text }: { text: string }) {
  const [copied, setCopied] = useState<boolean>();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' });
    box.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  const t = T.fb;
  return (
    <div class="stack" ref={box}>
      <p class="paper" role="alert">{t.failed}</p>
      <button class="ghost" onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); }
        catch { setCopied(false); }
      }}>{t.copyNow}</button>
      <p class="hint" role="status">{copied === undefined ? '' : copied ? t.copied : t.copyFailed}</p>
      {copied === false && <textarea class="field statbox" readOnly value={text} aria-label={t.copyNow} />}
    </div>
  );
}

/** The areas offered here: online play only exists on the web builds. */
const areas = () => FEEDBACK_AREAS.filter((a) => a !== 'online' || ONLINE);

/**
 * `report`: opened to flag a text from a game (box already ticked, closes once saved). Otherwise the sheet
 * stays open after a save, on the next area. What is typed is kept in the store until saved
 * (see `draftKey` for reports).
 */
export function FeedbackSheet({ S, set, area: from, refId, report = false, onClose }: Props & { area: FeedbackArea; refId?: string; report?: boolean; onClose: () => void }) {
  const [status, setStatus] = useState('');
  /** Where the entry the phone just refused is kept in `S.refused`. */
  const [failed, setFailed] = useState<string>();
  /** Saves made with the sheet staying open. */
  const [saves, setSaves] = useState(0);
  /** Saves, refused ones included, that left the sheet open: each one moves it under the finger. */
  const [attempts, setAttempts] = useState(0);
  const settled = useArmed(600, attempts);
  const armed = !attempts || settled;
  const message = useRef<HTMLParagraphElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  const t = T.fb;
  // What is on screen as the sheet opens.
  const [onScreen] = useState(refId);
  const key = report ? draftKey(from, onScreen) : from;
  const saved = S.feedbackDrafts[key];
  const [picked, setPicked] = useState(from);
  // Erasing the entries also takes the alert away.
  const rescuing = S.refused.some((r) => r.key === failed);
  // A toast still showing would cover the title, or the error (the delayed save raises one too).
  const coverError = rescuing && !!S.toast;
  // Runs on open and when an error meets a toast, not on every toast: deliberate dependencies.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (S.toast) set((s) => ({ ...s, toast: null })); }, [coverError]);
  // The next area is ready: keep the form in view (small phones), below the message.
  useEffect(() => {
    if (!saves) return;
    message.current?.scrollIntoView({ block: 'start' });
    select.current?.focus({ preventScroll: true });
  }, [saves]);
  const written = !!saved && (saved.rating !== undefined || !!saved.text.trim() || saved.wording !== report);
  // A report opens on the current game and question, unless something was already entered.
  const kept: FeedbackDraft = written || (saved && !report) ? saved : { area: from, text: '', wording: report };
  // A report starts on the area it was opened from, whatever an older draft had picked.
  const draft = report ? { ...kept, area: picked } : kept;
  const { area, rating, text, wording } = draft;
  // The reference belongs to the screen the sheet was opened from, not to another area picked afterwards.
  const ref = area === from ? onScreen : undefined;
  const edit = (change: Partial<FeedbackDraft>) => {
    setStatus('');
    setFailed(undefined);
    const next = { ...draft, ...change };
    set((s) => ({ ...s, feedbackDrafts: keepDraft(s.feedbackDrafts, key, next) }));
  };
  // All subjects of the home sheet share one draft: their refused entries are kept apart.
  const refusedKey = report ? key : `${key}:${area}`;
  const empty = !rating && !text.trim() && !wording;
  const save = () => {
    const entry: Feedback = { at: Date.now(), lang, area, ...(rating ? { rating } : {}), text: clip(text, FEEDBACK_TEXT_MAX), wording, ...(ref ? { ref } : {}), build: __BUILD__ };
    const list = areas();
    // The quick grid ends on the last area instead of starting over.
    const last = list.indexOf(area) === list.length - 1;
    const next: FeedbackDraft = { area: last ? area : list[list.indexOf(area) + 1], text: '', wording: false };
    const add = (s: Store): Store => {
      const { [key]: _, ...others } = s.feedbackDrafts;
      return { ...s, refused: keepRefused(s.refused, refusedKey), feedback: [...s.feedback, entry].slice(-FEEDBACK_MAX), feedbackDrafts: report ? others : keepDraft(others, from, next) };
    };
    // Written now, so that « saved » is only said when it is true. Otherwise the text stays in the field.
    if (!persist(add(S))) {
      setStatus('');
      setFailed(refusedKey);
      setAttempts((n) => n + 1);
      set((s) => ({ ...s, refused: keepRefused(s.refused, refusedKey, entry) }));
      return;
    }
    set((s) => ({ ...add(s), ...(report ? { toast: t.saved } : {}) }));
    if (report) { onClose(); return; }
    setFailed(undefined);
    setStatus(last ? t.done : t.saved);
    setSaves((n) => n + 1);
    setAttempts((n) => n + 1);
  };
  const heading = report ? t.report : t.title;
  return (
    <Sheet label={heading} onClose={onClose}>
      {/* Just after a save, taps fall on the dialog itself and do nothing. */}
      <div class="stack" style={armed ? undefined : { pointerEvents: 'none' }}>
        <h3>{heading}</h3>
        {!report && <FeedbackExport S={S} set={set} rescuing={rescuing} />}
        {/* Always in the accessibility tree, so that its text is announced when it arrives. */}
        <p ref={message} class={status ? 'paper' : 'sr'} role="status">{status}</p>
        <label class="lbl" for="fb-area">{t.areaLabel}</label>
        <select ref={select} id="fb-area" class="field" value={area} onChange={(e) => { const a = (e.target as HTMLSelectElement).value as FeedbackArea; setPicked(a); edit({ area: a }); }}>
          {areas().map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
        </select>
        <Radios id="fb-rating" cls="amb" title={t.rating} options={RATINGS} value={String(rating ?? '') as (typeof RATINGS)[number]} label={(v) => v} onPick={(v) => edit({ rating: Number(v) })} />
        {rating !== undefined && <button class="link" onClick={() => {
          // This button goes away: the focus stays in the dialog.
          document.querySelector<HTMLElement>('#fb-rating + [role=radiogroup] [role=radio]')?.focus();
          edit({ rating: undefined });
        }}>{t.noRating}</button>}
        <label class="lbl" for="fb-text">{t.textLabel}</label>
        <textarea id="fb-text" class="field" maxLength={FEEDBACK_TEXT_MAX} value={text} onInput={(e) => edit({ text: (e.target as HTMLTextAreaElement).value })} />
        {text.length >= FEEDBACK_TEXT_MAX - 200 && <p class="hint" role="status">{text.length}/{FEEDBACK_TEXT_MAX}</p>}
        <label style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '48px', fontWeight: 700 }}><input type="checkbox" checked={wording} onChange={(e) => edit({ wording: (e.target as HTMLInputElement).checked })} />{t.wording}</label>
        {ref && <p class="hint">{t.attached}</p>}
        {rescuing && <Rescue key={attempts} text={exportText(copyable(S), __BUILD__)} />}
        <button class="btn block" disabled={empty} aria-describedby={empty ? 'fb-needed' : undefined} onClick={save}>{t.save}</button>
        {empty && <p class="hint" id="fb-needed">{t.needed}</p>}
        <button class="ghost" style={{ width: '100%' }} onClick={onClose}>{T.common.close}</button>
        <p class="muted"><small>{t.note}<br />{t.version(__BUILD__)}</small></p>
      </div>
    </Sheet>
  );
}

/** For the pause sheet of a game (`QuitTop`): pre-filled with the game and what is on screen. */
export function reportSheet(S: Props['S'], set: SetS, game: GameId) {
  if (!FEEDBACK) return undefined;
  return (close: () => void) => <FeedbackSheet S={S} set={set} area={game} refId={refOf(S, game)} report onClose={close} />;
}

/** Same, for the online game: its question is not in the store on a guest's phone. */
export function onlineReportSheet(S: Props['S'], set: SetS, questionId: string | undefined) {
  if (!FEEDBACK) return undefined;
  return (close: () => void) => <FeedbackSheet S={S} set={set} area="online" refId={refsOf([questionId])} report onClose={close} />;
}
