/**
 * Mirror of tools/check.py (private studies repo, 11-beta-i18n): keep both in step.
 * Maximum lengths are the French ones, +10 % in English and +15 % in Portuguese (rounded down).
 */
import { words } from './words';

export const LENGTH_PERCENT = { en: 110, pt: 115 };

/** French maximum per displayed field. */
export const MAX: Record<string, Record<string, number>> = {
  faits: { text: 110, truth: 40, decoys: 40, note: 120, caveat: 90 },
  potins: { text: 110, decoys: 40 },
  meche: { text: 38 },
  ecart: { a: 46, b: 46, setup: 60 },
  invites: { text: 70, sample: 40 },
  synchro: { word: 13, label: 70, short: 38 },
  trait: { word: 16, category: 32 },
  coup: { text: 90, rule: 80 },
};

/** Theme ids are the French ones in every language. */
export const THEMES: Record<string, string> = {
  faits: 'histoire animaux nourriture langue geographie sciences culture objets fetes',
  potins: 'quotidien gouts souvenirs autres imaginaire dossiers fetes',
  meche: 'alimentation maison nature lieux culture quotidien mots initiale sons syllabes messages sociabilite travail famille',
  ecart: 'temperament maison voyage travail numerique fantaisie temps gene amitie aveux fetes',
  invites: 'objets souvenirs gouts anecdotes convictions projections',
  synchro: 'nature maison nourriture voyage ecole fetes objets sensations animaux',
};

/** Trait categories are translated. */
export const CATEGORIES = {
  en: ['Wild animal', 'Pet or farm animal', 'Household object', 'Kitchen', 'Sports and games', 'Job',
    'Place or landmark', 'Vehicle or machine', 'Nature and weather', 'Parties, vacations and hobbies'],
  pt: ['Animal selvagem', 'Animal de estimação ou de quinta', 'Objeto da casa', 'Cozinha', 'Desporto e jogos',
    'Profissão', 'Lugar ou monumento', 'Transporte e máquina', 'Natureza e meteorologia', 'Festas, férias e lazer'],
};

/** Alcohol and explicit words of check.py, plus physical contact. Matched without accents, in every game. */
export const FORBIDDEN = {
  en: words('alcohol\\w*|champagnes?|gins?|rums?|beers?|wines?|vodkas?|whiske?ys?|drunk\\w*|booz\\w*|cocktails?|tequilas?|sex|sexy|sexual\\w*|nudes?|naked|porn\\w*|orgasm\\w*|kiss\\w*|hugs?|hugging|high[- ]five'),
  pt: words('alcool\\w*|champanhes?|champagnes?|espumantes?|gins?|rum|whisk(y|ies)|uisques?|tequilas?|cocktails?|copos|cervejas?|vinhos?|vodkas?|bebad[oa]s?|shots?|ginjinhas?|licor(es)?|aguardentes?|sangrias?|sexo|sexy|sexua(l|is)|nu(a|s|as)?|porno\\w*|orgasmos?|beij\\w*|abrac\\w*'),
};
