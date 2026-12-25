// WCAG contrast of the design tokens in src/styles.css, both themes. Exits 1 when a pair fails.
// Text pairs need 4.5:1, interface components (borders, focus, rings) need 3:1.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const store = readFileSync(new URL('../src/store.ts', import.meta.url), 'utf8');

/** Custom properties declared in the first rule whose selector starts with `sel`. */
function tokens(sel) {
  const i = css.indexOf(sel);
  if (i < 0) throw new Error('selector not found: ' + sel);
  const body = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const base = tokens(':root {');
const themes = {
  jour: { ...base },
  salon: { ...base, ...tokens(":root[data-amb='salon']") },
};
// The explicit light block must carry the same values as the default one.
const jourBlock = tokens(":root[data-amb='jour']");
for (const k of Object.keys(jourBlock)) if (jourBlock[k] !== base[k]) { console.error(`CONTRAST: data-amb=jour differs from :root on ${k}`); process.exit(1); }

// The dark block used when the phone is dark (no explicit choice) must carry the same values as the Salon block.
const salonBlock = tokens(":root[data-amb='salon']");
const mediaBlock = tokens(":root:not([data-theme]):not([data-amb='jour'])");
for (const k of new Set([...Object.keys(salonBlock), ...Object.keys(mediaBlock)])) if (salonBlock[k] !== mediaBlock[k]) { console.error(`CONTRAST: the @media dark block differs from the Salon block on ${k}`); process.exit(1); }

const COLORS = [...store.match(/export const COLORS = \[([^\]]+)\]/)[1].matchAll(/'(#[0-9a-f]{6})'/g)].map((m) => m[1]);

const parse = (c) => {
  c = c.trim();
  let m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = /^rgba?\(([^)]+)\)$/.exec(c);
  if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; }
  throw new Error('colour? ' + c);
};
const over = (fg, bg) => { const [r, g, b, a] = fg; return [0, 1, 2].map((i) => [r, g, b][i] * a + bg[i] * (1 - a)).concat(1); };
const mix = (x, y, pct) => [0, 1, 2].map((i) => x[i] * pct + y[i] * (1 - pct)).concat(1);
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

let bad = 0, n = 0;
for (const [name, T] of Object.entries(themes)) {
  const c = (k) => parse(T[k]);
  const solid = (k, on) => over(c(k), on);
  const check = (label, fg, bg, min) => {
    n++;
    const r = ratio(fg, bg);
    if (r < min) { bad++; console.log(`FAIL ${name}: ${label} ${r.toFixed(2)} < ${min}`); }
  };
  const grounds = ['--bg', '--surface', '--surface-2'];
  const games = ['mytho', 'meche', 'ecart', 'invites', 'synchro', 'trait', 'coup'];
  for (const g of grounds) {
    const bg = c(g);
    for (const k of ['--text', '--text-soft', '--ok', '--bad']) check(`${k} on ${g}`, c(k), bg, 4.5);
    for (const k of ['--line-strong', '--focus']) check(`${k} on ${g}`, c(k), bg, 3);
    check(`--dot-ring on ${g}`, solid('--dot-ring', bg), bg, 3);
    for (const x of games) check(`--gt-${x} on ${g}`, c('--gt-' + x), bg, 4.5);
    // Player marks: the fill alone in the dark theme, the ring in the light one (checked above).
    if (name === 'salon' && g !== '--bg') for (const col of COLORS) check(`player ${col} on ${g}`, parse(col), bg, 3);
  }
  check('--text-soft on --field (placeholder)', c('--text-soft'), c('--field'), 4.5);
  check('--line-strong on --field', c('--line-strong'), c('--field'), 3);
  check('--text on --field', c('--text'), c('--field'), 4.5);
  check('--cta-fg on --cta-bg', c('--cta-fg'), c('--cta-bg'), 4.5);
  check('--on-gel on --cta-bg', c('--on-gel'), c('--cta-bg'), 4.5);
  // Disabled main button: the label stays at full strength on the faded fill.
  check('--cta-fg on disabled CTA', c('--cta-fg'), mix(c('--cta-bg'), c('--bg'), 0.65), 4.5);
  // The CTA must stand out from the page: by its border (light) or by its fill (dark).
  const edge = T['--cta-border'] === 'transparent' ? c('--cta-bg') : c('--cta-border');
  check('CTA edge on --bg', edge, c('--bg'), 3);
  check('--on-bad on --bad', c('--on-bad'), c('--bad'), 4.5);
  // Boom: both states of the flash (no state under 4.5:1), and the button text on its cream fill.
  for (const k of ['--boom-bg', '--boom-bg-2']) check(`white on ${k}`, [255, 255, 255, 1], c(k), 4.5);
  check('boom button text', parse('#1B1613'), parse('#FFF4E4'), 4.5);
  // Focus ring on the boom screen: cream on both states of the flash (the same in both themes).
  for (const k of ['--boom-bg', '--boom-bg-2']) check(`boom focus ring on ${k}`, parse('#FFF4E4'), c(k), 3);
  check('--toast-fg on --toast-bg', c('--toast-fg'), c('--toast-bg'), 4.5);
  for (const x of games) {
    const gel = c('--g-' + x);
    check(`--on-gel on --g-${x}`, c('--on-gel'), gel, 4.5);
    // Halo behind the passing screen (--halo of gel over the surface) and the page cone.
    const halo = mix(gel, c('--surface'), parseFloat(T['--halo']) / 100);
    check(`--text on halo ${x}`, c('--text'), halo, 4.5);
    // Game card: the gel veil on the surface, then the projected gobo (the worst case is under the text).
    const card = mix(gel, c('--surface'), parseFloat(T['--tint']) / 100);
    const proj = mix(gel, card, parseFloat(T['--proj']));
    for (const [what, bgc] of [['card', card], ['card+gobo', proj]]) {
      for (const k of ['--text', '--text-soft']) check(`${k} on ${what} ${x}`, c(k), bgc, 4.5);
      check(`--gt-${x} on ${what}`, c('--gt-' + x), bgc, 4.5);
    }
    const cone = mix(gel, c('--bg'), parseFloat(T['--cone']));
    check(`--text on cone ${x}`, c('--text'), cone, 4.5);
    check(`--text-soft on cone ${x}`, c('--text-soft'), cone, 4.5);
  }
  // Stamps: coloured word on its tinted background.
  for (const k of ['--bad', '--ok']) check(`stamp ${k}`, c(k), mix(c(k), c('--surface'), 0.14), 4.5);
  // B7: rank label (--text-soft on a score row), « piégés » line (gel text on the card), amber edge of the passes, shop text.
  check('rank label on --surface-2 row', c('--text-soft'), c('--surface-2'), 4.5);
  check('--gt-mytho piégés on --surface', c('--gt-mytho'), c('--surface'), 4.5);
  check('--gt-mytho pass edge on --surface', c('--gt-mytho'), c('--surface'), 3);
  check('shop text --text-soft on --surface', c('--text-soft'), c('--surface'), 4.5);
  // Selected setting (Ambiance, Langue): inverted ink, label and fill versus its track.
  check('selected setting --bg on --text', c('--bg'), c('--text'), 4.5);
  check('selected setting --text on --surface-2 track', c('--text'), c('--surface-2'), 3);
  // Selected state fill versus page, tick and label use --cta-fg on --cta-bg (checked above).
}
console.log(`CONTRAST: ${n} paires, ${bad} échec${bad > 1 ? 's' : ''}`);
process.exit(bad ? 1 : 0);
