# Mémoire du projet Complices

Ce fichier sert de mémoire entre les sessions de travail. Une nouvelle session commence par le lire, puis le met à jour en fin de session (état, décisions, prochaines étapes).

Dernière mise à jour : 16 décembre 2026.

## Liens

- Site (version de référence) : https://thelexaa.github.io/Complices.beta.v1/
- Dépôt : https://github.com/thelexaa/Complices.beta.v1 (public, publication automatique à chaque envoi sur `main`)
- Ancienne version sur claude.ai (page privée, jeu en ligne réservé aux comptes Claude invités) : https://claude.ai/artifact/RoKvPbCPGPEVzsVTKPXzDV

## Comment on en est arrivé là

1. Étude de marché : applis du top américain sans équivalent en France, puis marché des jeux mobiles.
2. Étude de faisabilité de deux pistes, dont un jeu de soirée. L'idée d'un blind test ciné et séries branché sur Netflix, Disney+ ou Prime a été écartée : techniquement impossible (pas d'accès, protection des contenus) et illégale (droit d'auteur). Contrainte retenue : tout se passe dans l'appli, sans télé ni abonnement.
3. Dix concepts de jeux de soirée proposés. Retenus : Coup Monté, Trait pour Trait, Spécial Invités et Synchro.
4. Projet de jeu de bluff et potins proposé par le porteur du projet (type « invente une fausse réponse », rejoindre par QR code sans installation, packs payants, un seul payeur par groupe, image de partage 9:16, questions perso). Intégré sous le nom **Mytho**, et passé en premier.
5. Décision : une seule appli, « Complices », qui réunit les 5 jeux. Ordre de sortie prévu au plan : Mytho, puis Spécial Invités, Coup Monté, Synchro et Trait pour Trait.
6. 16 décembre 2026 : prototype V1 bêta des 5 jeux, développé en autonomie, sans service à compte ni clé d'API.

## Contenu de la V1 bêta

- Les 5 jeux en mode « on se passe le téléphone », avec un écran « Passe le téléphone à… » qui cache les secrets.
- Mytho : modes Insolite, Potins et Mélange ; « Mens pour moi » ; votes secrets ; révélation ; podium ; image à partager (prénoms masqués par défaut) ; questions perso (pack payant).
- Mytho « chacun sur son téléphone » : salle avec code et QR code, connexion directe entre téléphones via PeerJS (serveur public gratuit, sans compte).
- Boutique simulée : 3 packs, Pass soirée 24 h, Pass à vie, fenêtre « à débloquer ». Aucun paiement réel.
- Signature « beta by TheLeXaa » en bas de l'accueil.
- Contenus de démo : 30 faits insolites avec source, 34 potins, 9 questions de fêtes, 80 mots à dessiner, 30 questions Invités, 60 missions sur 3 niveaux.

Détails techniques et commandes : voir `CLAUDE.md` et `README.md`.

## Choix assumés de la V1

- Nom, identité visuelle (table de jeu bleu cobalt, cartes papier, ticket jaune) et textes décidés en autonomie, à valider par les retours.
- Aucune donnée sur un serveur : parties et achats simulés restent dans le navigateur du téléphone.
- Missions de Coup Monté : jamais de contact physique, d'alcool ni de gage humiliant.

## Limites connues et points à vérifier

- Jeu en ligne testé entre navigateurs sur une même machine, et sur le vrai site via le serveur public PeerJS. **Pas encore testé entre vrais téléphones sur des réseaux différents** (4G et Wi-Fi) : c'est le premier test à faire.
- Le serveur PeerJS gratuit n'est pas garanti. Pour une vraie sortie, prévoir un service temps réel fiable.
- Les faits insolites sont du contenu de démo : à revérifier avant toute sortie publique.
- Spécial Invités : le lien d'invitation avant la soirée est simulé (écran de démonstration).

## Prochaines étapes

1. Tester une vraie soirée avec le site, et recueillir les retours point par point (grille ci-dessous).
2. Tester le jeu en ligne entre téléphones sur des réseaux différents.
3. Corriger et ajuster selon les retours.
4. Ensuite, selon le plan de développement : contenus définitifs vérifiés, vrai paiement, appli mobile, lancement.

## Grille de retours

1. Premières impressions : accueil, identité visuelle, nom.
2. Mytho : rythme, clarté des règles, points, révélation, image de partage.
3. Chacun des 4 autres jeux : ce qui marche, ce qui bloque, ce qui manque.
4. Écran « Passe le téléphone » : pratique ou lourd ?
5. Boutique : prix, packs, moment où le paiement apparaît.
6. Textes : ton, formulations, contenus à couper ou à ajouter.
7. Mode en ligne : connexion, attente, déroulé.

## Rapports d'étude

Six rapports détaillés ont été rédigés avant le développement : faisabilité, concepts de jeux (deux séries), deux versions du plan de développement, préparation de la session de développement. Ils ne sont pas dans ce dépôt public, car ils contiennent la stratégie, les prix et le budget : ils sont rangés dans le dépôt **privé** `thelexaa/complices-etudes`. Pour les relire dans une session, ajouter ce dépôt à la session.

Les deux premières études (marché des applis US, marché des jeux mobiles) ont été perdues lors d'une réinitialisation de l'espace de travail ; seules leurs conclusions figurent ci-dessus.
