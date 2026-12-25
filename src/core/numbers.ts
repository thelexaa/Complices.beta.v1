/**
 * Numeric content of a normalized answer (lowercase, no accent): digits, fr/en/pt number words, months and units.
 * Numbers are compared by value, never as typos of each other.
 */
import type { Lang } from '../i18n/core';

const table = (spec: string) => new Map(spec.split(' ').map((e) => e.split(':') as [string, string]));

/** Number words of each language: a new language needs its table here (tests/util.test.ts). */
export const NUMBER_WORDS: Record<Lang, string> = {
  en: 'zero:0 one:1 two:2 three:3 four:4 five:5 six:6 seven:7 eight:8 nine:9 ten:10 eleven:11 twelve:12 thirteen:13 fourteen:14 fifteen:15 sixteen:16 seventeen:17 eighteen:18 nineteen:19 twenty:20 thirty:30 forty:40 fifty:50 sixty:60 seventy:70 eighty:80 ninety:90',
  fr: 'deux:2 trois:3 quatre:4 cinq:5 sept:7 huit:8 neuf:9 dix:10 onze:11 douze:12 treize:13 quatorze:14 quinze:15 seize:16 vingt:20 vingts:20 trente:30 quarante:40 cinquante:50 soixante:60 septante:70 nonante:90',
  pt: 'dois:2 duas:2 tres:3 quatro:4 cinco:5 seis:6 sete:7 oito:8 nove:9 dez:10 doze:12 treze:13 catorze:14 dezasseis:16 dezassete:17 dezoito:18 dezanove:19 vinte:20 trinta:30 quarenta:40 cinquenta:50 sessenta:60 setenta:70 oitenta:80 noventa:90 ' +
    'duzentos:200 duzentas:200 trezentos:300 trezentas:300 quatrocentos:400 quatrocentas:400 quinhentos:500 quinhentas:500 seiscentos:600 seiscentas:600 setecentos:700 setecentas:700 oitocentos:800 oitocentas:800 novecentos:900 novecentas:900',
};
/** Every table at once: answers may not be in the language of the content. */
const CARDINAL = table(Object.values(NUMBER_WORDS).join(' '));
const HUNDRED = /^(hundred|cem|cento)$/;
/** « cent » is also a coin: a hundred only in French content, and never after digits (« 50 cent »). */
const CENT = /^cents?$/;
const SCALE = table('thousand:1000 mille:1000 millier:1000 milliers:1000 mil:1000 million:1000000 millions:1000000 milhao:1000000 milhoes:1000000 billion:1000000000 milliard:1000000000 milliards:1000000000 bilhao:1000000000 bilhoes:1000000000 biliao:1000000000000 bilioes:1000000000000');
const HALF = /^(half|demi|demie|moitie|meio|meia|metade)$/;
/** « un » is mostly an article: a number only alone, before a unit, or inside a number. */
const ONE = /^(un|une|um|uma)$/;
/** Ordinals, fractions and months: kept apart from the cardinals, compared as they are. */
const OTHER = table(
  'first:o1 third:o3 fourth:o4 fifth:o5 sixth:o6 seventh:o7 eighth:o8 ninth:o9 tenth:o10 quarter:o4 ' +
  'premier:o1 premiere:o1 deuxieme:o2 troisieme:o3 quatrieme:o4 cinquieme:o5 sixieme:o6 septieme:o7 huitieme:o8 neuvieme:o9 dixieme:o10 tiers:o3 quart:o4 ' +
  'primeiro:o1 primeira:o1 terceiro:o3 quinto:o5 sexto:o6 setimo:o7 oitavo:o8 nono:o9 decimo:o10 ' +
  'january:m1 february:m2 march:m3 april:m4 may:m5 june:m6 july:m7 august:m8 september:m9 october:m10 november:m11 december:m12 ' +
  'janvier:m1 fevrier:m2 mars:m3 avril:m4 mai:m5 juin:m6 juillet:m7 aout:m8 septembre:m9 octobre:m10 novembre:m11 decembre:m12 ' +
  'janeiro:m1 fevereiro:m2 marco:m3 abril:m4 maio:m5 junho:m6 julho:m7 agosto:m8 setembro:m9 outubro:m10 dezembro:m12 novembro:m11');
const UNIT = table(
  'm:m meter:m meters:m metre:m metres:m metro:m metros:m km:km kms:km kilometer:km kilometers:km kilometre:km kilometres:km quilometro:km quilometros:km ' +
  'min:min mins:min mn:min minute:min minutes:min minuto:min minutos:min h:h hr:h hrs:h hour:h hours:h heure:h heures:h hora:h horas:h ft:ft foot:ft feet:ft ' +
  'day:d days:d jour:d jours:d dia:d dias:d yr:y yrs:y year:y years:y an:y ans:y ano:y anos:y');
const JOIN = /^(and|et|e)$/;
const DIGITS = /^\d+(\.\d+)?$/;

export interface Reading {
  /** Numeric values in order, '' when the text has none. */
  numbers: string;
  /** The other words as typed, and with their units under one name. */
  words: string;
  units: string;
}

export function read(s: string, lang: Lang): Reading {
  const t = s.split(' ');
  const numbers: (number | string)[] = [];
  const words: string[] = [];
  const units: string[] = [];
  let total = 0;
  let cur: number | null = null;
  let open = false;
  let last = -1;
  const flush = () => {
    if (open) { numbers.push(total + (cur ?? 0)); last = numbers.length - 1; }
    total = 0; cur = null; open = false;
  };
  const isHundred = (i: number) => HUNDRED.test(t[i]) || (lang === 'fr' && CENT.test(t[i]) && !DIGITS.test(t[i - 1] ?? ''));
  const isNumber = (i: number, w = t[i] ?? '') => DIGITS.test(w) || CARDINAL.has(w) || (w !== '' && isHundred(i)) || SCALE.has(w) || HALF.test(w) || OTHER.has(w);
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    const card = CARDINAL.has(w) ? Number(CARDINAL.get(w)) : ONE.test(w) && (t.length === 1 || open || UNIT.has(t[i + 1]) || isNumber(i + 1)) ? 1 : undefined;
    if (DIGITS.test(w)) { flush(); cur = Number(w); open = true; }
    else if (card !== undefined) {
      const c: number = cur ?? 0;
      const r = c % 100;
      if (card === 20 && r === 4) cur = c + 76; // quatre-vingt
      else if (cur !== null && ((r === 0 && c > 0 && card < 100) || (r >= 20 && r % 10 === 0 && card < 10) || ((r === 60 || r === 80) && card < 20) || ((r === 10 || r === 70 || r === 90) && card >= 7 && card <= 9))) cur = c + card;
      else { if (cur !== null) flush(); cur = card; }
      open = true;
    } else if (isHundred(i)) {
      const c: number = cur ?? 0;
      cur = c - (c % 100) + (c % 100 || 1) * 100;
      open = true;
    } else if (SCALE.has(w)) {
      const scale = Number(SCALE.get(w));
      // A larger scale multiplies what is read so far (« mil milhões »), a smaller one adds to it.
      total = total > 0 && total < scale ? (total + (cur ?? 0)) * scale : total + (cur ?? 1) * scale;
      cur = null; open = true;
    } else if (HALF.test(w)) {
      cur = (cur ?? 0) + 0.5;
      open = true;
    } else if (open && JOIN.test(w) && (isNumber(i + 1) || ONE.test(t[i + 1] ?? '') || (t[i + 1] === 'a' && HALF.test(t[i + 2] ?? '')))) {
      // « six hundred and thirty », « ten and a half », « vingt et un ».
      if ((t[i + 1] === 'a' || ONE.test(t[i + 1])) && HALF.test(t[i + 2] ?? '')) i++;
    } else if (open && w === 'a' && HALF.test(t[i + 1] ?? '')) {
      continue;
    } else {
      flush();
      if (OTHER.has(w)) { numbers.push(OTHER.get(w)!); continue; }
      let unit = UNIT.get(w);
      // Kilometres are counted in metres when a number goes with them.
      if (unit === 'km' && last >= 0 && typeof numbers[last] === 'number') {
        numbers[last] = Math.round((numbers[last] as number) * 1e9) / 1e6;
        unit = 'm';
      }
      words.push(w);
      units.push(unit ?? w);
    }
  }
  flush();
  return { numbers: numbers.join(' '), words: words.join(' '), units: units.join(' ') };
}
