# Complices Beta (branche `beta/i18n`)

Bêta multilingue de Complices : français, anglais (en-US) et portugais du Portugal (pt-PT).
Elle vit à part de la production. Plan détaillé, barème d'audit et journal : `11-beta-i18n/PLAN-BETA.md` dans le dépôt privé `thelexaa/complices-etudes`.

## Isolation

| | Production (ne pas toucher) | Bêta |
|---|---|---|
| Branche | `main`, `claude/stores-p0` | `beta/i18n` |
| Dossier de travail | `Complices.beta.v1/` | `complices-beta/` (worktree git du même dépôt) |
| Identifiant d'app | `io.github.thelexaa.complices` | `io.github.thelexaa.complices.beta` (s'installe à côté de l'app du store) |
| Nom affiché | Complices | Web : « Complices Beta FR·EN·PT » (titre, signature) ; app native : « Complices Beta » |
| Icône | normale | bandeau ambre « BETA » (`scripts/beta-icon.py`, puis `npm run assets`) |
| Achats | réels dans l'app native | simulés partout (`__BETA__`, `STORE` dans `src/build.ts`) |
| CI | `android.yml`, `ios.yml`, `pages.yml` | `beta-android.yml` seulement, déclenché par `beta/**` : APK bêta téléchargeable dans l'onglet Actions |
| Site | <https://thelexaa.github.io/Complices.beta.v1/> | <https://thelexaa.github.io/Complices.beta.v1/beta/>, non indexé, sauvegarde séparée (`complices.intl.v1`) |

Les trois workflows de production sont **supprimés** sur cette branche : rien ici ne peut signer ou publier l'app du store.

## Site de la bêta

La bêta est publiée dans `/beta/` par le `pages.yml` de **`main`** : un job `beta` à part, en lecture seule, construit `beta/i18n` (`npm run build:web`) ; son échec ne bloque pas la production (la bêta est alors absente du site, avec un avertissement). Un envoi sur `beta/i18n` ne republie rien : relancer le workflow « Publier le site » (onglet Actions) pour mettre la bêta en ligne. À l'inverse, **chaque** exécution de « Publier le site » (y compris sur un envoi sur `main`) republie la tête de `beta/i18n` à ce moment-là : la version en ligne peut changer pendant une campagne de test. Ce job ne lance que les types, les tests et le build (ni garde-fou, ni e2e, ni budget). La version servie se lit en bas de la feuille « Dar a minha opinião » (`1.0.0 (commit)`) ; l'annoncer aux testeurs avec le lien.

La bêta web a sa propre sauvegarde (`complices.intl.v1`), sa propre adresse de partage, le nom « Complices Beta FR·EN·PT » et `noindex`. Un sous-dossier n'est pas une frontière de sécurité : tout code publié dans `/beta/` peut lire et écrire le stockage de la production (même origine).

## Contrôles du contenu et du poids

`tests/content-i18n.test.ts` (longueurs, tabous, valeurs, doublons, exemples de packs de en et pt) tourne avec `vitest` ; `e2e/budget.mjs` limite le gzip de chaque build (`dist/` et `dist-native/` 265 000 o, `dist-web/` 290 000 o). Détails : `docs/i18n.md`.

La bêta a ses propres salons en ligne (préfixe PeerJS `complices-intl-v1-`) et ses pages légales portent `noindex`.

## Garde-fous

- `npm run beta:guard` (`scripts/beta-guard.sh`) vérifie l'identité bêta (valeurs actives, hors commentaires, sans surcharge dans `values-*`, `InfoPlist.strings` ou un autre fichier Gradle), les langues iOS, les achats simulés (`__BETA__`, `STORE` dans `src/build.ts`, `src/main.tsx`), que `.github/workflows/` ne contient que des `beta-*.yml` (déclencheurs `push` et `workflow_dispatch` seulement, sans `tags:`, sans le mot `secrets`, en lecture seule ; relus aussi en YAML si le paquet `yaml` ou PyYAML est présent), que `BETA` ne vaut pas `0` (ni écrit dans `package.json` hors de `check`, un workflow ou `vite.config.ts`), que les `android:label` renvoient aux chaînes, que la CI garde son contrôle du bundle (sans `if:` ni `continue-on-error`) et que la branche est `beta/*`. Il tourne en tête de `npm run check` et dans la CI bêta. `npm run beta:test` essaie les contournements connus et la synchronisation sur des dépôts jetables.
- La branche n'a **pas** de branche amont : `git push` sans argument n'envoie rien vers `main`. Envoi : `git -c push.negotiate=true push origin beta/i18n`.
- `npm run beta:sync` (`scripts/beta-sync.sh`) fusionne `origin/main` dans la bêta, dans ce sens seulement. Les fichiers d'identité sont fusionnés à trois voies après application de l'identité bêta (`scripts/beta-identity.sh`) à la base commune et à la version de `main` : les lignes propres à la bêta et les changements de `main` sont conservés. Pour les icônes il garde la version bêta ; tout vrai conflit l'arrête, à résoudre à la main. Il ne garde que les workflows `beta-*.yml` que la bêta avait déjà, dans leur version bêta (un workflow venu de `main` est retiré et signalé), et ne commite que si le garde-fou, les types et les tests passent. `--push` envoie ensuite la branche bêta courante.
- **Après chaque synchronisation**, tout texte français écrit en dur arrivé de `main` doit passer dans `src/i18n/ns/` (`fr` à l’identique, plus `en` et `pt`) : ni le garde-fou ni les tests ne le voient. Pour le repérer, sur le commit de fusion : `git diff HEAD^1 HEAD -- 'src/games/*.tsx' 'src/ui/*.tsx' src/main.tsx | grep -nE '^\+.*([éèêàâçîïôûœ’«»]|>[^<{]*[A-Za-z]{3})'` (indicatif : relire aussi le diff).
- `workflow_dispatch` de `beta-android.yml` ne fait que construire l'APK bêta (GitHub ne propose le bouton que si le fichier existe aussi sur la branche par défaut, ce qui n'est pas le cas).
- Rien ne repart de la bêta vers `main` sans une décision explicite du propriétaire.

## Plugin d'achat présent dans l'APK (accepté)

L'APK bêta et le projet iOS embarquent encore le plugin natif `@capgo/native-purchases`. C'est accepté : aucun chemin JavaScript de la bêta ne l'appelle (la CI vérifie que le bundle ne contient pas `NativePurchases`), et le retirer ferait diverger `android/` et `ios/` de `main`.

## Tester au Portugal

Plan de test en conditions réelles, grille de retours et retour de testeur intégré (« Dar a minha opinião », « Assinalar um texto », export par copie ou partage) : `docs/PLAN-TEST-PT.md`.

## Installer l'APK bêta (Android)

1. Onglet **Actions** du dépôt, workflow **Bêta Android**, dernière exécution verte.
2. Télécharger l'artefact `complices-beta-apk`, le dézipper, ouvrir le `.apk` sur le téléphone (autoriser l'installation depuis cette source).
3. L'app « Complices Beta » s'installe à côté de « Complices » : identifiant différent, données séparées.

L'APK est construit par la CI mais **pas encore distribué** aux testeurs, qui passent par la page web (`docs/PLAN-TEST-PT.md`).

**Mise à jour d'un APK.** Chaque exécution de la CI signe avec une clé de débogage neuve (aucune clé n'est versionnée : règle du projet). Un nouvel APK ne peut donc pas remplacer le précédent : **exporter les avis** (Copier ou Partager), **désinstaller**, puis installer le nouveau. La désinstallation efface les données de l'app.

## Phases

Voir `PLAN-BETA.md`. P0 isolation · P1 architecture i18n et interface · P2 contenu en et pt-PT · P3 diffusion pour les tests au Portugal · P4 rapport final.

## Retour vers main (décision du propriétaire seulement)

Ne jamais fusionner `beta/i18n` telle quelle dans `main`. À annuler ou adapter d'abord :

1. `__BETA__` : la valeur par défaut doit devenir `false` (ou le `define` disparaître, avec `STORE` et `src/main.tsx` adaptés). Aujourd'hui, sans `BETA=0`, l'app native a des achats **simulés**.
2. Fichiers d'identité (`capacitor.config.ts`, `android/app/build.gradle`, `strings.xml`, `Info.plist`, `project.pbxproj`) et icônes : reprendre les valeurs de `main` (garder `CFBundleLocalizations`).
3. Restaurer `android.yml`, `ios.yml` et `pages.yml` supprimés ici ; retirer `beta-android.yml`.
4. Retirer de `npm run check` les scripts bêta (`beta-guard.sh`, `beta:test`, le second build natif et `e2e/beta.mjs`, sans `BETA=0` devant le premier), ainsi que `scripts/beta-*` et `scripts/test-*`. Retirer aussi `e2e/feedback.mjs` des scripts `check` **et `e2e`** de `package.json`, et supprimer `e2e/feedback.mjs` et `tests/feedback.test.ts` : sur un build `BETA=0` le retour de testeur n'existe pas, ils échoueraient.
5. Retirer le paragraphe bêta de `CLAUDE.md`.
6. `vite.config.ts`, `webMeta` : il lit `BETA` à part du `define` (`const beta = process.env.BETA !== '0'`). Sans le changer, le site de production s'appellerait « Complices Beta », avec `noindex` et l'adresse `/beta/`.
7. `index.html` : le script de démarrage lit `complices.intl.v1` avant `complices.v1` ; ne garder que la clé de la production (et vérifier la clé dans `src/store.ts`).
8. `src/net/peer.ts` : le préfixe de salon dépend de `__BETA__` (`complices-v1-` en production) : vérifier qu'il vaut bien celui de `main`.
9. Budget de poids (`e2e/budget.mjs`) : le contenu en et pt ajoute environ 50 Ko gzip à la production ; le garder dans `check` ou ajuster les limites. Retirer aussi le job `beta` du `pages.yml` de `main`, et ne pas fusionner `docs/i18n-brief-P1.md` (consigne locale).
10. Clé de sauvegarde écrite en dur dans les e2e : `complices.intl.v1` dans `e2e/scenarios.mjs` et `e2e/i18n.mjs`, à remettre à `complices.v1` avec celle de `src/store.ts` (`e2e/native.mjs`, sur build `BETA=0`, utilise déjà `complices.v1`).
11. Retour de testeur (« Dar a minha opinião », « Assinalar um texto ») : gardé par `FEEDBACK = __BETA__` (`src/build.ts`), un build `BETA=0` n'en montre rien. Retirer `e2e/feedback.mjs` (des scripts `check` et `e2e` aussi) et `tests/feedback.test.ts` est obligatoire (point 4). `e2e/a11y.mjs` reste : il saute les étapes de retour quand leurs boutons sont absents. Pour retirer aussi le code : `src/feedback.ts`, `src/ui/feedback.tsx`, `src/i18n/ns/feedback.ts`, `Store.feedback`, `feedbackDrafts`, `refused` et `keepRefused` (`src/store.ts`), la reprise de `refused` dans l'écouteur `storage` de `src/main.tsx`, la prop `report` de `QuitTop`, `__BUILD__` (`vite.config.ts`), `docs/PLAN-TEST-PT.md` et `docs/FOLHA-TESTE-PT.md`.
12. Changement de comportement à **garder** en cas de retour : `useArmed` (`src/ui/kit.tsx`) fait que `ArmedButton` prend réellement le focus une fois armé (en production, `focus()` visait un bouton encore désactivé ; Entrée et Espace l'activent désormais).

Pour résoudre une référence, partir de la version écrite sur la ligne de l'avis (`Version : 1.0.0 (commit)`) : `git checkout <commit>`, car l'index change quand le contenu change. La référence exportée (`pt/faits#17`) est l'index, à partir de 0, dans `src/content/data/<langue>/faits.json` (`src/content/data/faits.json` pour `fr`) ; `synchro#` désigne la liste `words`, `regles#` la liste `rules` de `synchro.json`.

## Cache npm du job bêta (résolu)

Le job `beta` du `pages.yml` de `main` n'utilise plus le cache npm partagé avec la production : retiré sur décision du propriétaire le 26 décembre 2026 (`main` `7cc1146`).

## Réglages GitHub recommandés (au propriétaire, non faits)

`main` n'est pas protégée et les secrets du dépôt sont lisibles par un workflow poussé sur n'importe quelle branche. Activer la protection de branche sur `main`, et déplacer les secrets de signature dans un « environment » limité à `main` et aux tags `v*`.
