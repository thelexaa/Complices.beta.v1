/** Beta only (every use is behind `!STORE`): the feedback sheet and the export of what was saved. No server. */
import { useState } from 'preact/hooks';
import { STORE } from '../build';
import { exportText, areaName, refOf } from '../feedback';
import { lang, T } from '../i18n';
import { ONLINE } from '../native';
import { clip, FEEDBACK_AREAS, FEEDBACK_MAX, FEEDBACK_TEXT_MAX, type FeedbackArea, type GameId, type Props, type SetS } from '../store';
import { Radios, Sheet } from './kit';

const RATINGS = ['1', '2', '3', '4', '5'] as const;

export function FeedbackExport({ S, set }: Props) {
  const [ask, setAsk] = useState(false);
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState(false);
  const t = T.demo.fb;
  if (!S.feedback.length) return <p class="muted" role="status">{t.count(0)}</p>;
  const text = () => exportText(S.feedback, __BUILD__);
  return (
    <div class="stack">
      <p class="muted">{t.count(S.feedback.length)}</p>
      <button class="ghost" onClick={async () => {
        try { await navigator.clipboard.writeText(text()); setStatus(t.copied); }
        catch { setStatus(t.copyFailed); setManual(true); }
      }}>{t.copy}</button>
      {typeof navigator.share === 'function' && (
        <button class="ghost" onClick={() => { void navigator.share({ text: text() }).catch(() => {}); }}>{t.share}</button>
      )}
      <p class="hint" role="status">{status}</p>
      {manual && <textarea class="field statbox" readOnly value={text()} aria-label={t.copy} />}
      {ask ? (
        <div class="row">
          <button class="btn outline-bad grow" onClick={() => { set((s) => ({ ...s, feedback: [] })); setAsk(false); }}>{t.clearConfirm}</button>
          <button class="ghost grow" onClick={() => setAsk(false)}>{T.demo.cancel}</button>
        </div>
      ) : <button class="link" onClick={() => setAsk(true)}>{t.clear}</button>}
    </div>
  );
}

export function FeedbackSheet({ S, set, area: from, refId, onClose }: Props & { area: FeedbackArea; refId?: string; onClose: () => void }) {
  const [area, setArea] = useState(from);
  const [rating, setRating] = useState<(typeof RATINGS)[number] | ''>('');
  const [text, setText] = useState('');
  const [wording, setWording] = useState(false);
  const t = T.demo.fb;
  // The reference belongs to the screen the sheet was opened from, not to another area picked afterwards.
  const ref = area === from ? refId : undefined;
  const save = () => {
    set((s) => ({
      ...s, toast: t.saved,
      feedback: [...s.feedback, { at: Date.now(), lang, area, ...(rating ? { rating: Number(rating) } : {}), text: clip(text, FEEDBACK_TEXT_MAX), wording, ...(ref ? { ref } : {}) }].slice(-FEEDBACK_MAX),
    }));
    onClose();
  };
  return (
    // A tap beside the sheet, Escape or the back button must not throw away a typed comment.
    <Sheet label={t.title} onClose={() => { if (!text.trim()) onClose(); }}>
      <div class="stack">
        <h3>{t.title}</h3>
        <label class="lbl" for="fb-area">{t.areaLabel}</label>
        <select id="fb-area" class="field" value={area} onChange={(e) => setArea((e.target as HTMLSelectElement).value as FeedbackArea)}>
          {FEEDBACK_AREAS.filter((a) => a !== 'online' || ONLINE).map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
        </select>
        <Radios id="fb-rating" cls="amb" title={t.rating} options={RATINGS} value={rating as (typeof RATINGS)[number]} label={(v) => v} onPick={setRating} />
        <label class="lbl" for="fb-text">{t.textLabel}</label>
        <textarea id="fb-text" class="field" maxLength={FEEDBACK_TEXT_MAX} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <label class="checkline"><input type="checkbox" checked={wording} onChange={(e) => setWording((e.target as HTMLInputElement).checked)} />{t.wording}</label>
        {ref && <p class="hint">{t.ref(ref)}</p>}
        <button class="btn block" disabled={!rating && !text.trim() && !wording} onClick={save}>{t.save}</button>
        <button class="ghost" style={{ width: '100%' }} onClick={onClose}>{T.common.close}</button>
        <p class="muted"><small>{t.note}</small></p>
        <FeedbackExport S={S} set={set} />
      </div>
    </Sheet>
  );
}

/** For the pause sheet of a game (`QuitTop`): pre-filled with the game and what is on screen. */
export function reportSheet(S: Props['S'], set: SetS, game: GameId) {
  if (STORE) return undefined;
  return (close: () => void) => <FeedbackSheet S={S} set={set} area={game} refId={refOf(S, game)} onClose={close} />;
}
