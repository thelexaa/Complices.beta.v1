# Mémoire du projet Complices

Ce fichier sert de mémoire entre les sessions de travail. Une nouvelle session commence par le lire, puis le met à jour en fin de session (état, décisions, prochaines étapes).

Dernière mise à jour : 20 décembre 2026 (bêta 1.1).

## Liens

- Site (version de référence) : https://thelexaa.github.io/Complices.beta.v1/
- Dépôt : https://github.com/thelexaa/Complices.beta.v1 (public, publication automatique à chaque envoi sur `main`)
- Ancienne version sur claude.ai (page privée, jeu en ligne réservé aux comptes Claude invités) : https://claude.ai/artifact/RoKvPbCPGPEVzsVTKPXzDV
- Études, plans et rapports d'audit : dépôt **privé** `thelexaa/complices-etudes` (à ajouter à la session pour les relire).
- Détail des changements : `docs/CHANGELOG.md`.

## Comment on en est arrivé là

1. Étude de marché : applis du top américain sans équivalent en France, puis marché des jeux mobiles.
2. Étude de faisabilité de deux pistes, dont un jeu de soirée. Le blind test ciné et séries branché sur les plateformes de streaming a été écarté (impossible techniquement, illégal). Contrainte retenue : tout se passe dans l'appli, sans télé ni abonnement.
3. Dix concepts de jeux proposés ; retenus : Coup Monté, Trait pour Trait, Spécial Invités, Synchro.
4. Projet de jeu de bluff et potins proposé par le porteur du projet, intégré sous le nom **Mytho** et passé en premier.
5. Une seule appli, « Complices ». Ordre de sortie prévu au plan : Mytho, Spécial Invités, Coup Monté, Synchro, Trait pour Trait.
6. 16 décembre 2026 : prototype V1 bêta des 5 jeux, sans service à compte ni clé d'API. Mise en ligne sur GitHub Pages, signature « beta by TheLeXaa ».
7. 20 décembre 2026 : audit « œil neuf » par 5 agents indépendants (architecture, UX de soirée, game design, produit, QA adversaire), correctifs, 2 nouveaux jeux (La Mèche, Le Grand Écart), revue croisée par d'autres agents, revérification complète. Rapport complet dans le dépôt privé (« 07 - Audit œil neuf… »).

## Contenu de la bêta 1.1

- 7 jeux, tous jouables en se passant un seul téléphone : Mytho, La Mèche, Le Grand Écart, Spécial Invités, Synchro, Trait pour Trait, Coup Monté. Mytho se joue aussi chacun sur son téléphone (salle, code, QR, connexion directe PeerJS).
- Pause et reprise de chaque partie depuis l'accueil ; écran de secours si un écran plante.
- Boutique simulée : 3 packs, Pass soirée 24 h (2,49 €), Pass à vie (5,99 €), offre discrète en fin de partie. Aucun paiement réel.
- Mesures de la bêta, locales, copiables depuis la boutique (« Mesures de la bêta »).

## Choix assumés

- Nom, identité visuelle (table bleu cobalt, cartes papier, ticket jaune) et textes décidés en autonomie.
- Aucune donnée sur un serveur ; prénoms et parties restent sur le téléphone (hors partie en ligne).
- Jamais d'incitation à boire, de contact physique ou de gage humiliant.
- Les prix sont des hypothèses à tester en soirée (voir le rapport d'audit, expériences de monétisation).

## Limites connues

- **Pas encore testé entre vrais téléphones sur des réseaux différents** (4G et Wi-Fi) : c'est le premier test à faire. Le serveur PeerJS gratuit et ses relais publics ne sont pas garantis.
- Faits insolites : contenu de démo, à revérifier avant toute sortie publique.
- Spécial Invités : le lien d'invitation avant la soirée est simulé.
- Reporté (voir rapport) : réglage d'ambiance global, manche « Mytho ou rien », Synchro en équipes, Spécial Invités sans saisie, serveur relais propre (exige un compte).

## Prochaines étapes

1. Soirées de test réelles avec le site ; copier les « Mesures de la bêta » après chaque soirée.
2. Test du mode en ligne entre téléphones sur des réseaux différents.
3. Retours point par point (grille ci-dessous), puis corrections.
4. Ensuite, selon le plan : contenus vérifiés, vrai paiement, appli mobile, lancement.

## Grille de retours

1. Premières impressions : accueil, identité visuelle, nom.
2. Mytho : rythme, règles, points, révélation, image de partage.
3. Chacun des 6 autres jeux : ce qui marche, ce qui bloque, ce qui manque.
4. Écran « Passe le téléphone » : pratique ou lourd ?
5. Boutique : prix, packs, moment où l'offre apparaît.
6. Textes : ton, formulations, contenus à couper ou à ajouter.
7. Mode en ligne : connexion, attente, déroulé.

## Pour travailler sur le code

`npm run check` lance tout : types, linter, tests unitaires et simulations, builds, parcours complet des 7 jeux, scénarios limites, accessibilité et test en ligne à 3 navigateurs. Détails techniques : `CLAUDE.md` et `README.md`.

## Passe de corrections « Projecteur » (B5)

Pouls de La Mèche sans changement de luminosité (anneau + scale 1,03), focus et armement de l'écran Boum, verdicts en `role="status"`, « lumières » sorties des cartes animées, `Sheet` qui rend le reste inerte, cibles de 48 px, débordements à 320 px, script `data-amb` dans le `<head>`. Côté direction artistique : gélatine du jeu dans le cône et le filet de la barre, un seul bouton ambre par écran, podium en projecteur (liste limitée aux rangs 4 et suivants), passage recentré, accueil allégé. `contrast.mjs` vérifie le bloc sombre `@media`, le focus du Boum et le halo ; `a11y.mjs` audite 35 écrans (Mèche en jeu, Boum, feuille, tampon, podium). Limite connue : le zéro barré vient d'Atkinson Hyperlegible Next, aucune option de la police ne l'enlève.
