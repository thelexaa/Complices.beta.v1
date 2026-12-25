import { useState } from 'preact/hooks';
import { lang, LOCALE, T } from '../i18n';
import { cancelReminder, nextSoiree, scheduleReminder } from '../native/reminder';
import type { Props } from '../store';
import { Sheet } from './kit';

/** Monday first, as Date.getDay numbers. */
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const two = (n: number) => String(n).padStart(2, '0');
const when = (at: number) => new Date(at).toLocaleString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', ...(lang === 'en' ? {} : { hourCycle: 'h23' as const }) });

export function Reminder({ S, set }: Props) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const planned = S.reminderAt > now ? new Date(S.reminderAt) : null;
  const [day, setDay] = useState(planned?.getDay() ?? 5);
  const [time, setTime] = useState(planned ? `${two(planned.getHours())}:${two(planned.getMinutes())}` : '20:00');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const [h, m] = time.split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) { setError(T.common.pickTime); return; }
    setBusy(true);
    const at = nextSoiree(day, h, m);
    const r = await scheduleReminder(at);
    setBusy(false);
    setNow(Date.now());
    setError(r === 'denied' ? T.common.notifBlocked : r === 'error' ? T.common.remindFailed : '');
    if (r === 'ok') set((s) => ({ ...s, reminderAt: at }));
  };
  const cancel = async () => {
    if (await cancelReminder()) { setError(''); set((s) => ({ ...s, reminderAt: 0 })); }
    else setError(T.common.cancelFailed);
  };
  return (
    <>
      <button class="link remind" onClick={() => { setNow(Date.now()); setError(''); setOpen(true); }}>{T.common.remind}</button>
      {open && (
        <Sheet label={T.common.remind} onClose={() => setOpen(false)}>
          <div class="stack">
            <h3>{T.common.remind}</h3>
            <p>{T.common.remindText}</p>
            <label class="remind-field">{T.common.day}
              <select class="field" value={day} onChange={(e) => setDay(Number((e.target as HTMLSelectElement).value))}>
                {DAYS.map((v) => <option key={v} value={v}>{T.common.days[v]}</option>)}
              </select>
            </label>
            <label class="remind-field">{T.common.time}
              <input class="field" type="time" value={time} onInput={(e) => setTime((e.target as HTMLInputElement).value)} />
            </label>
            <p role="status">{planned ? <strong>{T.common.remindPlanned(when(planned.getTime()))}</strong> : T.common.remindNone}</p>
            {error && <p role="alert"><strong>{error}</strong></p>}
            <button class="btn block" disabled={busy} onClick={() => void save()}>{planned ? T.common.remindChange : T.common.remindSet}</button>
            {planned && <button class="ghost" style={{ width: '100%' }} onClick={() => void cancel()}>{T.common.remindCancel}</button>}
            <button class="link" onClick={() => setOpen(false)}>{T.common.close}</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
