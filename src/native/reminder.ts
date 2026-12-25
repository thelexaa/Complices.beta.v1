/** « Me rappeler une soirée »: one local notification, native app only. */
import { GAME_IDS, GAME_NAMES, type GameId } from '../store';
import { isNative } from './index';

const ID = 1;

const LINES: Record<GameId, string> = {
  mytho: 'Qui mentira le mieux ce soir ?',
  meche: 'La mèche est prête. Qui l’aura en main quand ça saute ?',
  ecart: 'Vous pensez bien connaître le groupe ? À prouver.',
  invites: 'Ce soir, le quiz, c’est vous.',
  synchro: '3, 2, 1… le même mot, en même temps.',
  trait: 'Un faussaire se glisse dans le dessin. Saurez-vous le repérer ?',
  coup: 'Une mission secrète vous attend. Restez naturels.',
};

/** Next date falling on `weekday` (0 = Sunday, as Date.getDay) at the given time, strictly after `now`. */
export function nextSoiree(weekday: number, hour: number, minute: number, now = Date.now()): number {
  const d = new Date(now);
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7));
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() <= now) { d.setDate(d.getDate() + 7); d.setHours(hour, minute, 0, 0); }
  return d.getTime();
}

export function reminderText(rnd = Math.random): { title: string; body: string } {
  const g = GAME_IDS[Math.floor(rnd() * GAME_IDS.length)];
  return { title: `Soirée ${GAME_NAMES[g]} ?`, body: LINES[g] };
}

/** Replaces any earlier reminder. The permission is asked here, and only here. */
export async function scheduleReminder(at: number): Promise<'ok' | 'denied' | 'error'> {
  if (!(__NET__ === 'native' && isNative())) return 'error';
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    if ((await LocalNotifications.requestPermissions()).display !== 'granted') return 'denied';
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    // Inexact alarm: a few minutes late is fine, and it needs no special Android permission.
    await LocalNotifications.schedule({ notifications: [{ id: ID, ...reminderText(), schedule: { at: new Date(at), allowWhileIdle: true }, isExactNotification: false }] });
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function cancelReminder(): Promise<boolean> {
  if (!(__NET__ === 'native' && isNative())) return false;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    return true;
  } catch {
    return false;
  }
}
