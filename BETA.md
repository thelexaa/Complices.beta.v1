# Complices Beta (branche `beta/i18n`)

Bêta multilingue de Complices : français, anglais (en-US) et portugais du Portugal (pt-PT).
Elle vit à part de la production. Plan détaillé, barème d'audit et journal : `11-beta-i18n/PLAN-BETA.md` dans le dépôt privé `thelexaa/complices-etudes`.

## Isolation

| | Production (ne pas toucher) | Bêta |
|---|---|---|
| Branche | `main`, `claude/stores-p0` | `beta/i18n` |
| Dossier de travail | `Complices.beta.v1/` | `complices-beta/` (worktree git du même dépôt) |
| Identifiant d'app | `io.github.thelexaa.complices` | `io.github.thelexaa.complices.beta` (s'installe à côté de l'app du store) |
| Nom affiché | Complices | Complices Beta |
| Icône | normale | bandeau ambre « BETA » (`scripts/beta-icon.py`, puis `npm run assets`) |
| Achats | réels dans l'app native | simulés partout (`__BETA__`, `STORE` dans `src/native/index.ts`) |
| CI | `android.yml`, `ios.yml`, `pages.yml` | `beta-android.yml` seulement, déclenché par `beta/**` : APK bêta téléchargeable dans l'onglet Actions |
| Site | GitHub Pages depuis `main` | aucun déploiement Pages |

Les trois workflows de production sont **supprimés** sur cette branche : rien ici ne peut signer, publier ou déployer l'app du store ni le site.

## Garde-fous

- `npm run beta:guard` (`scripts/beta-guard.sh`) vérifie l'identité bêta (appId, nom, bundle iOS, `__BETA__`), l'absence des workflows de production et la branche. Il tourne en tête de `npm run check` et dans la CI bêta.
- La branche n'a **pas** de branche amont : `git push` sans argument n'envoie rien vers `main`. Envoi : `git -c push.negotiate=true push origin beta/i18n`.
- `npm run beta:sync` (`scripts/beta-sync.sh`) fusionne `origin/main` dans la bêta, dans ce sens seulement. Il garde la version bêta des fichiers d'identité et des icônes, retire les workflows de production, puis lance le garde-fou, les types et les tests. `--push` envoie ensuite `beta/i18n`.
- Rien ne repart de la bêta vers `main` sans une décision explicite du propriétaire.

## Installer l'APK bêta (Android)

1. Onglet **Actions** du dépôt, workflow **Bêta Android**, dernière exécution verte.
2. Télécharger l'artefact `complices-beta-apk`, le dézipper, ouvrir le `.apk` sur le téléphone (autoriser l'installation depuis cette source).
3. L'app « Complices Beta » s'installe à côté de « Complices » : identifiant différent, données séparées.

## Phases

Voir `PLAN-BETA.md`. P0 isolation · P1 architecture i18n et interface · P2 contenu en et pt-PT · P3 diffusion pour les tests au Portugal · P4 rapport final.
