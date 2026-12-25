import { useState } from 'preact/hooks';
import { cancelReminder, nextSoiree, scheduleReminder } from '../native/reminder';
import type { Props } from '../store';
import { Sheet } from './kit';

const DAYS: [number, string][] = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [0, 'Dimanche']];
const two = (n: number) => String(n).padStart(2, '0');
const when = (at: number) => new Date(at).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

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
    if (!Number.isInteger(h) || !Number.isInteger(m)) { setError('Choisis une heure.'); return; }
    setBusy(true);
    const at = nextSoiree(day, h, m);
    const r = await scheduleReminder(at);
    setBusy(false);
    setNow(Date.now());
    setError(r === 'denied' ? 'Les notifications sont bloquées : autorise-les pour Complices dans les réglages du téléphone.' : r === 'error' ? 'Impossible de programmer le rappel.' : '');
    if (r === 'ok') set((s) => ({ ...s, reminderAt: at }));
  };
  const cancel = async () => {
    if (await cancelReminder()) { setError(''); set((s) => ({ ...s, reminderAt: 0 })); }
    else setError('Impossible d’annuler le rappel.');
  };
  return (
    <>
      <button class="link remind" onClick={() => { setNow(Date.now()); setError(''); setOpen(true); }}>Me rappeler une soirée</button>
      {open && (
        <Sheet label="Me rappeler une soirée" onClose={() => setOpen(false)}>
          <div class="stack">
            <h3>Me rappeler une soirée</h3>
            <p>Une seule notification, avec une idée de jeu. Rien d’autre.</p>
            <label class="remind-field">Jour
              <select class="field" value={day} onChange={(e) => setDay(Number((e.target as HTMLSelectElement).value))}>
                {DAYS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label class="remind-field">Heure
              <input class="field" type="time" value={time} onInput={(e) => setTime((e.target as HTMLInputElement).value)} />
            </label>
            <p role="status">{planned ? <strong>Rappel prévu {when(planned.getTime())}.</strong> : 'Aucun rappel prévu.'}</p>
            {error && <p role="alert"><strong>{error}</strong></p>}
            <button class="btn block" disabled={busy} onClick={() => void save()}>{planned ? 'Changer le rappel' : 'Programmer le rappel'}</button>
            {planned && <button class="ghost" style={{ width: '100%' }} onClick={() => void cancel()}>Annuler le rappel</button>}
            <button class="link" onClick={() => setOpen(false)}>Fermer</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
