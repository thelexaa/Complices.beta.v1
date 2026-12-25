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

Tous les endroits à toucher ; le compilateur n'en signale qu'une partie (les `Record<Lang, …>`).

1. `src/i18n/core.ts` : `Lang`, `LANGS`, `LANG_SETTINGS`, `LOCALE` (`es-ES`), `ENDONYM` (`Español`), `Ns` et `defineNs`, `detect()` (sinon l'espagnol retombe sur l'anglais), `quote()` (et `euros()` si la typographie diffère).
2. Chaque `src/i18n/ns/*.ts` : un bloc `es`.
3. `src/i18n/index.ts` : `es` dans `EMPTY_DEMO` (sinon le build store plante).
4. `src/main.tsx` : `HTML_LANG` (attribut `lang` du document).
5. `src/ui/screens.tsx` : le `langOf` du réglage Langue (attribut `lang` de chaque choix).
6. `src/core/util.ts` : `ARTICLES` (articles ignorés dans les réponses) et `NAME_TOKEN` (le jeton du prénom tel qu’on le tape, par exemple `{nombre}` ; sinon il n’est pas remplacé et rien ne le signale).
7. `src/content/localized.ts` : le glob `./data/{en,pt}/*.json` et la liste de `localizedLangs`.
8. `vite.config.ts` : l'expression régulière `(?:en|pt)` de `stripContentQa` (sinon les champs de relecture partent dans l'app).
9. Contenu : `src/content/data/es/*.json`, produit par le pipeline éditorial ci-dessous.
10. Tests : `tests/i18n.test.ts` (détection, formats, liste noire de la variante à éviter), `tests/i18n-structure.test.ts` (liste `['en', 'pt']`).
11. e2e : `e2e/i18n.mjs` (noms des jeux, libellés, locale `es-ES`).
12. iOS : `CFBundleLocalizations` dans `ios/App/App/Info.plist`, et la liste correspondante dans `scripts/beta-identity.sh` et `scripts/beta-guard.sh`.

Android ne déclare pas encore de langues par application (`localeConfig`) : c'est facultatif, le réglage Langue de l'app suffit.

## Contenu : pipeline éditorial par langue

Modèle : `08-pipeline-v1.2/` du dépôt privé `complices-etudes` (bible A1, auteurs A2, critiques A3, éditeurs A4, intégration A5, relecture A6). Pour chaque langue :

- une **bible** adaptée (références culturelles locales, humour, tabous, typographie) ;
- des auteurs qui **écrivent** dans la langue (adapter, jamais traduire mot à mot) ;
- des critiques natifs exigeants, puis un éditeur final ;
- faits sourcés sur `<lang>.wikipedia.org`, phrase-preuve exacte dans `quote`, vérifiée par `verify_quotes.py` ;
- outils : `check.py <jeu> <fichier> --lang <lang>`, `langcheck.py --lang <lang>` (LanguageTool), `wiki.py --lang <lang>`.

Garder les mêmes `id` d'un élément à l'autre n'est **pas** requis (contenu adapté). Règle pour la P2 : les identifiants du contenu `en` et `pt` sont préfixés par la langue (`en-f-…`, `pt-p-…`), pour ne jamais entrer en collision avec le français ni entre eux. Les recherches par identifiant d'une partie en cours passent par les helpers de `src/content/` (`findQuestion`, `findMission`, `missionPool`, `findSynchroRule`, `findTraitWord`), qui cherchent dans la langue courante puis dans toutes les autres : ne jamais faire `LISTE.find(…)` sur un identifiant sorti de l'état.

## Contrôles finaux

`npm run check` (inclut `e2e/i18n.mjs`), puis captures `e2e/shots/i18n-*.png` relues à l'œil en 320 px.
