import { STORE } from '../build';
import { lang, quote as quoted, T } from '../i18n';

/** Public address of the game, printed on shared images. */
export const PUBLIC_URL = `https://thelexaa.github.io/Complices.beta.v1/${__BETA__ ? 'beta/' : ''}`;

/** Draws a 9:16 share image and returns it as a data URL (shown in an <img> so people can long-press to save). */
export interface ShareInput {
  game: string;
  color: string;
  headline: string;
  lines: { name: string; score: string }[];
  quote?: { label: string; text: string };
}

export function mask(name: string): string {
  return name.slice(0, 1).toUpperCase() + '•••';
}

/** Masks every player's first name inside a free text (title, quote), whole words only, longest names first. */
export function maskNames(text: string, names: readonly string[]): string {
  const esc = (n: string) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...new Set(names.filter((n) => n.trim()))]
    .sort((a, b) => b.length - a.length)
    .reduce((t, n) => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(?![\\p{L}\\p{N}])`, 'giu'), () => mask(n)), text);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** Loads the two fonts the image uses; the canvas needs them ready before it draws. */
export function shareFonts(): Promise<unknown> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return Promise.all([document.fonts.load('800 86px "Bricolage Grotesque"'), document.fonts.load('700 54px "Atkinson Hyperlegible Next"')]).catch(() => {});
}
void shareFonts();

export function shareCard(input: ShareInput): string {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const display = '"Bricolage Grotesque", "Arial Black", sans-serif';
  const body = '"Atkinson Hyperlegible Next", system-ui, sans-serif';
  // Stage: the dark room, no pattern.
  ctx.fillStyle = '#1B1613';
  ctx.fillRect(0, 0, W, H);
  // Card: measure the content first so the card fits it.
  const x = 90, w = W - 180;
  let y = 330;
  ctx.font = `800 86px ${display}`;
  const head = wrap(ctx, input.headline, w - 120);
  ctx.font = `800 58px ${display}`;
  const quote = input.quote ? wrap(ctx, quoted(lang, input.quote.text), w - 120).slice(0, 4) : [];
  const rows = input.lines.slice(0, 5);
  const h = Math.min(H - 590, 140 + head.length * 96 + 20 + rows.length * 76 + (quote.length ? 100 + quote.length * 70 : 0) + 40);
  // Centre brand + card + footer vertically.
  y = Math.max(330, Math.round((H - h) / 2 + 40));
  // Brand
  ctx.textAlign = 'center';
  ctx.font = `800 140px ${display}`;
  ctx.fillStyle = '#FFF4E4';
  ctx.fillText('Complices', W / 2, y - 130);
  // Card in the gel colour of the game.
  ctx.fillStyle = input.color;
  roundRect(ctx, x, y, w, h, 40); ctx.fill();
  ctx.fillStyle = '#1B1613';
  ctx.textAlign = 'left';
  ctx.font = `800 44px ${body}`;
  ctx.fillText(input.game, x + 60, y + 100);
  ctx.font = `800 86px ${display}`;
  let yy = y + 210;
  for (const l of head) { ctx.fillText(l, x + 60, yy); yy += 96; }
  yy += 20;
  ctx.font = `700 54px ${body}`;
  rows.forEach((l, i) => {
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${l.name}`, x + 60, yy);
    ctx.textAlign = 'right';
    ctx.fillText(l.score, x + w - 60, yy);
    yy += 76;
  });
  if (input.quote) {
    yy += 30;
    ctx.textAlign = 'left';
    ctx.font = `800 40px ${body}`;
    ctx.fillText(input.quote.label, x + 60, yy);
    yy += 70;
    ctx.font = `800 58px ${display}`;
    for (const l of quote) { ctx.fillText(l, x + 60, yy); yy += 70; }
  }
  // Footer just under the card.
  const footY = Math.min(H - 200, y + h + 130);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFF4E4';
  ctx.font = `700 44px ${body}`;
  ctx.fillText(T.common.tagline, W / 2, footY);
  // The native app does not print the website's address.
  if (__NET__ !== 'native') {
    ctx.font = `800 38px ${body}`;
    ctx.fillText(PUBLIC_URL.replace('https://', '').replace(/\/$/, ''), W / 2, footY + 60);
  }
  ctx.font = `800 34px ${display}`;
  ctx.fillText(STORE ? 'by TheLeXaa' : __BETA__ ? 'beta FR·EN·PT by TheLeXaa' : 'beta by TheLeXaa', W / 2, footY + 115);
  return c.toDataURL('image/png');
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
