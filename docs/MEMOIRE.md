# Mémoire du projet Complices

Ce fichier sert de mémoire entre les sessions de travail. Une nouvelle session commence par le lire, puis le met à jour en fin de session (état, décisions, prochaines étapes).

Dernière mise à jour : 25 décembre 2026 (version 1.3).

## Liens

- Site (version de référence) : https://thelexaa.github.io/Complices.beta.v1/
- Dépôt : https://github.com/thelexaa/Complices.beta.v1 (public, publication automatique à chaque envoi sur `main`)
- Ancienne version sur claude.ai (page privée, jeu en ligne réservé aux comptes Claude invités) : https://claude.ai/artifact/RoKvPbCPGPEVzsVTKPXzDV
- Études, plans et rapports d'audit : dépôt **privé** `thelexaa/complices-etudes` (à ajouter à la session pour les relire). Rapports de la v1.2 : `08-pipeline-v1.2/`. Le script `verify_quotes.py` y est aussi.
- Version 1.3 (même dépôt privé, `10-stores/`) : `PLAN.md` (avec journal), rapports, `fiche/`, `visuels/`, `GUIDE-PUBLICATION.md`.
- Détail des changements : `docs/CHANGELOG.md`.

## Bêta multilingue (branche `beta/i18n`)

- Depuis le 25 décembre 2026, une bêta en français, anglais (en-US) et portugais du Portugal vit à part : branche `beta/i18n`, dossier `complices-beta/` (worktree), app « Complices Beta » (`io.github.thelexaa.complices.beta`), achats simulés, CI `beta-android.yml` seule. Voir `BETA.md` et `docs/i18n.md` sur cette branche.
- Plan, audits et journal : `11-beta-i18n/` du dépôt privé `complices-etudes`.
- Avis des testeurs (P3, builds bêta seuls) : bouton sur l’accueil et « Signaler un texte » dans la feuille Pause ; les avis restent dans la sauvegarde du téléphone, à copier ou partager (aucun serveur).
- Rien ne revient dans `main` sans décision explicite du propriétaire.
- **État au 26 décembre 2026 : chantier bêta clos (P3 et P4).** En ligne : https://thelexaa.github.io/Complices.beta.v1/beta/ (version `b2a4536`). Retour de testeur (P3) terminé. Audits P3, 6 tours : PT 9,5 (tour 3), sécurité 9,5 (tour 2), performance 9,5 (tour 1), architecture 9,5 (tour 5), UX 9,5 et QA 9,5 (tour 6).
- Restes cosmétiques connus (stockage plein seulement) : sur la clé partagée de Cilada, un second signalement refusé remplace le premier dans la copie ; après un refus, enregistrer sous un autre thème laisse un doublon et « Ainda por guardar : 1 » ; un signalement refusé, retouché mais non réenregistré, garde son ancien texte dans la copie.
- Prochaines étapes, au propriétaire : tests sur de vrais téléphones au Portugal (`docs/FOLHA-TESTE-PT.md`) ; APK bêta plus tard (`beta-android.yml` existe, clé de debug propre à chaque exécution : désinstaller entre deux versions) ; décider du retour de la traduction dans `main` (`BETA.md`, « Retour vers main »).

## Comment on en est arrivé là

1. Étude de marché : applis du top américain sans équivalent en France, puis marché des jeux mobiles.
2. Étude de faisabilité de deux pistes, dont un jeu de soirée. Le blind test ciné et séries branché sur les plateformes de streaming a été écarté (impossible techniquement, illégal). Contrainte retenue : tout se passe dans l'appli, sans télé ni abonnement.
3. Dix concepts de jeux proposés ; retenus : Coup Monté, Trait pour Trait, Spécial Invités, Synchro.
4. Projet de jeu de bluff et potins proposé par le porteur du projet, intégré sous le nom **Mytho** et passé en premier.
5. Une seule appli, « Complices ». Ordre de sortie prévu au plan : Mytho, Spécial Invités, Coup Monté, Synchro, Trait pour Trait.
6. 16 décembre 2026 : prototype V1 bêta des 5 jeux, sans service à compte ni clé d'API. Mise en ligne sur GitHub Pages, signature « beta by TheLeXaa ».
7. 20 décembre 2026 : audit « œil neuf » par 5 agents indépendants (architecture, UX de soirée, game design, produit, QA adversaire), correctifs, 2 nouveaux jeux (La Mèche, Le Grand Écart), revue croisée par d'autres agents, revérification complète. Rapport complet dans le dépôt privé (« 07 - Audit œil neuf… »).

8. 24 décembre 2026 : version 1.2. Contenu entièrement réécrit et sourcé, nouvelle charte « Projecteur », pipeline multi-agents (voir la section dédiée plus bas).
9. 25 décembre 2026 : version 1.3, chantiers P0 de l'audit pour l'App Store et Google Play (applications natives, achats réels, fiche store). Travail sur la branche `claude/stores-p0`.

## État actuel (version 1.3)

- Trois builds : artefact, web (`NET=peer`) et natif (`NET=native`, Capacitor 9.2, projets `android/` et `ios/`, iPhone seulement). Le natif masque le mode en ligne.
- Code natif dans `src/native/` uniquement, avec repli web. Capacitor n'est jamais importé ailleurs.
- Achats réels dans le natif (`@capgo/native-purchases`), validés sur le téléphone seulement. Règle : accorder, sauvegarder, puis terminer. Simulés sur le web et l'artefact.
- Build natif sans « bêta » ni « démo », signé « by TheLeXaa ».
- Ajouts : demande d'avis, rappel de soirée (notification locale), pages légales `public/legal/`, `PrivacyInfo.xcprivacy`. La Mèche se suspend pendant la pause.
- CI : `android.yml` (APK à chaque envoi, AAB signé avec les secrets) et `ios.yml` (image `xcode-27`, simulateur, TestFlight avec une clé API). Node 24 pour la CLI Capacitor.
- Vérification : 135 tests unitaires, parcours complet OK, 11 scénarios, 288 contrastes, 36 écrans a11y avec 0 violation, web et natif OK. L'APK de debug compile. iOS n'a encore jamais été compilé.
- Fiche store prête dans `10-stores/` : « Complices : jeux de soirée », sous-titre « 7 jeux, un seul téléphone ».

### Socle de la version 1.2

- Contenu : faits prouvés par une phrase de fr.wikipedia.org (`quote`), vérifiée mot pour mot par `verify_quotes.py`. Faits contestés : `caveat` affiché avec la source. JSON dans `src/content/data/*.json`, validé par `tests/content.test.ts`, champs de contrôle retirés au build par `stripContentQa`.
- Volumes : Mytho 50 faits et 40 potins gratuits, 20 potins « Dossiers », 21 questions « Famille & fêtes ». Invités 50 questions (25 en duel). Mèche 130 thèmes. Écart 105 dilemmes. Synchro 100 mots et 10 contraintes. Trait 160 mots. Coup Monté 90 missions.
- Charte « Projecteur » : ambiance Auto / Salon / Jour, gélatine et gobo par jeu, polices embarquées, joueurs reconnus par une forme, un seul bouton ambre par écran.
- Accessibilité : 288 paires de couleurs vérifiées, 36 écrans audités dans les deux thèmes, 0 violation.
- Lighthouse sur le site en ligne (mobile, 24 décembre 2026) : performance 98, accessibilité 100, bonnes pratiques 100, SEO 100.
- Pack « Limite limite » renommé « Après minuit ».
- Détail : `docs/CHANGELOG.md`.

## Contenu (socle de la bêta 1.1)

- 7 jeux, tous jouables en se passant un seul téléphone : Mytho, La Mèche, Le Grand Écart, Spécial Invités, Synchro, Trait pour Trait, Coup Monté. Mytho se joue aussi chacun sur son téléphone (salle, code, QR, connexion directe PeerJS).
- Pause et reprise de chaque partie depuis l'accueil ; écran de secours si un écran plante.
- Boutique : 3 packs, Pass soirée 24 h (2,99 €), Pass à vie (19,99 €), Complices+ (14,99 € par an), offre discrète en fin de partie. Paiement réel dans les applications natives seulement.
- Mesures de la bêta, locales, copiables depuis la boutique (« Mesures de la bêta »), hors build natif.

## Choix assumés

- Nom, identité visuelle et textes décidés en autonomie. La table bleu cobalt, les cartes papier et le ticket jaune de la bêta 1.1 ont été remplacés par la charte « Projecteur » en 1.2.
- Aucune donnée sur un serveur ; prénoms et parties restent sur le téléphone (hors partie en ligne).
- Jamais d'incitation à boire, de contact physique ou de gage humiliant.
- Les prix sont des hypothèses à tester en soirée (voir le rapport d'audit, expériences de monétisation).
- Ne pas mettre l'accent sur « sans alcool » dans la fiche ni le marketing, pour ne pas diviser la cible (décision de l'utilisateur, 25 décembre 2026). Le contenu reste sans alcool.
- Achats validés sur le téléphone seulement, sans serveur : contournables, et un pack ou un pass à vie remboursé reste débloqué.
- Retrait de « bêta » et « démo » dans le build natif, signature « by TheLeXaa » : validé par l’utilisateur le 25 décembre 2026.

## Limites connues

- Aucun achat testé sur appareil ni en bac à sable. Avis, notification et navigateur système non testés sur appareil.
- iOS jamais compilé. AAB signé jamais produit. L'envoi TestFlight n'a jamais été essayé.
- Google Play ne donne pas d'expiration : un abonnement vu actif reste ouvert 35 jours sans nouvelle réponse du store.
- Pages légales : textes non relus par un juriste, champs `[À COMPLÉTER]`. Elles ne sont publiées que depuis `main`.
- **Pas encore testé entre vrais téléphones sur des réseaux différents** (4G et Wi-Fi) : c'est le premier test à faire. Le serveur PeerJS gratuit et ses relais publics ne sont pas garantis.
- Contenus jamais joués en vrai : les votes de l'Écart et les tailles de la Mèche sont des estimations.
- Pas de test sur de vrais téléphones pour iOS, la vibration et `inert`.
- Le zéro barré d'Atkinson Hyperlegible Next dans les scores : aucune option de la police ne l'enlève.
- Spécial Invités : le lien d'invitation avant la soirée est simulé.
- Reporté (voir rapport) : manche « Mytho ou rien », Synchro en équipes, Spécial Invités sans saisie, serveur relais propre (exige un compte). Le réglage d'ambiance global est fait en 1.2.

## Prochaines étapes

À faire par l'utilisateur (détail dans `GUIDE-PUBLICATION.md`) :

1. Ouvrir les comptes Apple et Google, avec contrat des apps payantes et profil de paiement.
2. Remplir l'identité légale dans les pages légales, puis vérifier leurs liens après publication sur `main`.
3. Renseigner l'URL App Store (`STORE_URL_IOS`) dans `src/native/links.ts`.
4. Tester sur appareil et en bac à sable (achat, annulation, restauration, remboursement, mode avion, renouvellement).
5. Faire le test fermé Google, exigé pour les comptes personnels (12 testeurs pendant 14 jours, à vérifier).

Ensuite :

6. Soirées de test réelles, avec les retours point par point (grille ci-dessous) et les « Mesures de la bêta » du site.
7. Test du mode en ligne entre téléphones sur des réseaux différents.
8. Tests de jeu réels des contenus (votes de l'Écart, tailles de la Mèche).
9. Pistes : rituel d'ouverture de partie, palmarès de soirée partageable, ton « régisseur » des libellés.

## Grille de retours

1. Premières impressions : accueil, identité visuelle, nom.
2. Mytho : rythme, règles, points, révélation, image de partage.
3. Chacun des 6 autres jeux : ce qui marche, ce qui bloque, ce qui manque.
4. Écran « Passe le téléphone » : pratique ou lourd ?
5. Boutique : prix, packs, moment où l'offre apparaît.
6. Textes : ton, formulations, contenus à couper ou à ajouter.
7. Mode en ligne : connexion, attente, déroulé.

## Pour travailler sur le code

`npm run check` lance tout : types, linter, tests unitaires et simulations, les trois builds, parcours complet des 7 jeux, scénarios limites, accessibilité, test en ligne à 3 navigateurs et test natif (`e2e/native.mjs`). La CLI Capacitor demande Node 24. Détails techniques : `CLAUDE.md` et `README.md`.

## Pipeline de la version 1.2

Pipeline multi-agents séquentiel. Chaque agent critique le précédent et aucun ne valide son propre travail. Rapports dans `complices-etudes/08-pipeline-v1.2/` (dépôt privé).

- Contenu : A1 bible éditoriale, A2 auteurs, A3 critiques, A4 éditeurs, A5 intégration.
- Design : B1 directeur artistique, B2 designer UX, B3 intégrateurs, B4a relecteur accessibilité, B4b second directeur artistique, B5 corrections, B6 revue « œil neuf » en jouant (avec les extensions UI Design Review et Game UI Design), B7 passe finale.

## Passe de corrections « Projecteur » (B5)

Pouls de La Mèche sans changement de luminosité (anneau + scale 1,03), focus et armement de l'écran Boum, verdicts en `role="status"`, « lumières » sorties des cartes animées, `Sheet` qui rend le reste inerte, cibles de 48 px, débordements à 320 px, script `data-amb` dans le `<head>`. Côté direction artistique : gélatine du jeu dans le cône et le filet de la barre, un seul bouton ambre par écran, podium en projecteur (liste limitée aux rangs 4 et suivants), passage recentré, accueil allégé. `contrast.mjs` vérifie le bloc sombre `@media`, le focus du Boum et le halo ; `a11y.mjs` audite 35 écrans (Mèche en jeu, Boum, feuille, tampon, podium). Limite connue : le zéro barré vient d'Atkinson Hyperlegible Next, aucune option de la police ne l'enlève.
