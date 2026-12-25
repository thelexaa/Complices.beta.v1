---
name: localiser-complices
description: Ajouter ou corriger une langue dans Complices (interface et contenu des 7 jeux). À utiliser pour traduire un texte d'interface, ajouter une langue (es, de…), localiser un fichier de contenu ou vérifier la qualité d'une langue (pt-PT, en-US).
---

# Localiser Complices

Référence complète : `docs/i18n.md` (architecture, règles par langue, glossaire). Lis-la d'abord.

## Ajouter un texte d'interface

1. Choisis l'espace de noms dans `src/i18n/ns/` (`common`, `home`, `shop`, un par jeu ; `demo` pour tout texte qui ne doit jamais apparaître dans le build store : démo, bêta, achat simulé, packs annoncés).
2. Ajoute la clé dans `fr`, `en` et `pt` (le compilateur refuse une langue incomplète). Paramètres : fonction fléchée. Pluriel : fonction de `n`.
3. Dans le composant : `T.<espace>.<clé>`, lu au rendu, jamais au chargement du module.
4. `npx tsc && npx vitest run tests/i18n.test.ts`.

## Ajouter une langue (exemple : `es`)

**Aujourd'hui, les tests et les outils ne connaissent que fr, en et pt** : l'étape 0 les étend à la nouvelle langue avant d'écrire du contenu.

0. Outils (dépôt privé, `11-beta-i18n/tools/`) : `check.py` (`LENGTH_PERCENT`, `BLACKLISTS`, `CATEGORIES`, `TARGET`, `NOT_IMPERATIVE`, `THING`, typographie dans `typo` et `text_checks`, nom de Wikipédia dans `check_faits`), `langcheck.py` (`LANGS`), `verify_quotes.py` (`URL_RE`), `wiki.py` (aide). Tests : `tests/words.ts` (liste noire de la variante à éviter), `tests/limits.ts` (miroir de `check.py` : `LENGTH_PERCENT`, `CATEGORIES`, `FORBIDDEN`), `tests/content-i18n.test.ts` (`LANGS`, `TYPO`, `name` des exemples de packs, `NUMBER`/`NUMERIC` pour les réponses chiffrées, motif `(en|pt)`). Un dossier `data/<lang>` absent de `LANGS` fait échouer ce test.

Puis tous les endroits à toucher ci-dessous ; le compilateur n'en signale qu'une partie (les `Record<Lang, …>`).

1. `src/i18n/core.ts` : `Lang`, `LANGS`, `LANG_SETTINGS`, `LOCALE` (`es-ES`), `HTML_LANG` (attribut `lang` du document et des textes d'une autre langue), `ENDONYM` (`Español`), `Ns` et `defineNs`, `detect()` (sinon l'espagnol retombe sur l'anglais), `quote()` (et `euros()` si la typographie diffère).
2. Chaque `src/i18n/ns/*.ts` : un bloc `es`. Les `samples` des packs (`ns/common.ts`) citent de vrais textes du contenu `es` (vérifié par `tests/content-i18n.test.ts`).
3. `src/i18n/index.ts` : `es` dans `EMPTY_DEMO` (sinon le build store plante).
4. `src/core/util.ts` : `ARTICLES` (articles ignorés dans les réponses), `THOUSANDS` (séparateurs de milliers) et `NAME_TOKEN` (le jeton du prénom tel qu’on le tape, par exemple `{nombre}` ; sinon il n’est pas remplacé et rien ne le signale). Et `src/core/numbers.ts` : ajouter les mots-nombres de la langue à `NUMBER_WORDS` (plus, dans le même fichier, `HUNDRED`, `SCALE`, `HALF`, `ONE`, les mois et les unités) et deux nombres proches à `tests/util.test.ts`, qui échoue tant que c’est absent.
5. `src/content/localized.ts` : rien à changer. `idLang` lit la langue dans le préfixe de l'identifiant (`es-…`) pour toute langue de `LANGS` (donc pas d'élision française sur l'espagnol), et le glob prend tout dossier `data/<lang>/`. Ces identifiants doivent bien commencer par `es-`.
6. `vite.config.ts` : rien à changer (`stripContentQa` prend tout dossier à deux lettres).
7. Contenu : `src/content/data/es/*.json`, produit par le pipeline éditorial ci-dessous.
8. Tests : ceux de l'étape 0 (dont `KINDS`/`TARGET` de Coup Monté dans `tests/content-i18n.test.ts`), plus `tests/i18n.test.ts` (détection, formats) et `tests/i18n-structure.test.ts` (liste `['en', 'pt']`).
9. e2e : `e2e/i18n.mjs` (noms des jeux, libellés, locale `es-ES`).
10. iOS : `CFBundleLocalizations` dans `ios/App/App/Info.plist`, et la liste correspondante dans `scripts/beta-identity.sh`, `scripts/beta-guard.sh` et `scripts/test-beta-sync.sh` (ligne 76, liste attendue `fr,en,pt-PT`).
11. Poids : `e2e/budget.mjs` limite le gzip de chaque build (`dist/` et `dist-native/` 265 000 o, `dist-web/` 290 000 o). Les trois langues en occupent l'essentiel : une 4e langue dépasse probablement la limite, et la relever demande l'accord du propriétaire.

Android ne déclare pas encore de langues par application (`localeConfig`) : c'est facultatif, le réglage Langue de l'app suffit.

## Contenu : pipeline éditorial par langue (celui de la P2)

Tout est dans le dépôt privé `complices-etudes`, dossier `11-beta-i18n/`. Les consignes `contenu/BRIEF-A*.md` nomment en-US et pt-PT et des chemins de la machine d'origine : adapte langue et chemins.

1. **A1, bible** : `11-beta-i18n/contenu/<lang>/A1-bible.md` (volumes, formats, ton, références locales, tabous, typographie ; prendre celle de `en` ou `pt` comme canevas).
2. **A2, auteurs** (`contenu/BRIEF-A2.md`) : ils **écrivent** dans la langue (adapter, jamais traduire), ~10 % de surplus, `contenu/<lang>/A2-<jeu>.json`.
3. **A3, critiques natifs** (`contenu/BRIEF-A3.md`) : un verdict par élément (garder, retoucher, écarter), `A3-critique-<groupe>.md`.
4. **A4, éditeurs finaux** (`contenu/BRIEF-A4.md`) : volumes exacts, format du fichier français, `A4-<jeu>.json` et rapport.
5. **Intégration** : copier chaque `A4-<jeu>.json` en `src/content/data/<lang>/<jeu>.json` (les 8 jeux), mettre à jour les `samples` des packs, puis `npx tsc && npx vitest run && npx vite build && node e2e/i18n.mjs`. `tests/content-i18n.test.ts` contrôle volumes, longueurs, tabous, valeurs, doublons, sources et exemples de packs. Une retouche ultérieure se fait dans les deux dépôts.

Outils, lancés depuis `11-beta-i18n/tools/` (voir son `README.md`) : `check.py <jeu> <fichier> --lang <lang> --fix` à 0 ERREUR, `langcheck.py <fichier> --lang <en-US|pt-PT>`, `wiki.py --lang <lang>`, `verify_quotes.py <fichier>` à 0 FAIL (faits sourcés sur `<lang>.wikipedia.org`, phrase-preuve exacte dans `quote`).

Garder les mêmes `id` d'un élément à l'autre n'est **pas** requis (contenu adapté). Règle pour la P2 : les identifiants du contenu `en` et `pt` sont préfixés par la langue (`en-f-…`, `pt-p-…`), pour ne jamais entrer en collision avec le français ni entre eux. Les recherches par identifiant d'une partie en cours passent par les helpers de `src/content/` (`findQuestion`, `findMission`, `missionPool`, `findSynchroRule`, `findTraitWord`), qui cherchent dans la langue courante puis dans toutes les autres : ne jamais faire `LISTE.find(…)` sur un identifiant sorti de l'état.

## Contrôles finaux

`npm run check` (inclut `e2e/i18n.mjs`), puis captures `e2e/shots/i18n-*.png` relues à l'œil en 320 px.
