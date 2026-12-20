# Journal des modifications

## Bêta 1.1 (20 décembre 2026) : audit « œil neuf » et revérification

### Nouveaux jeux
- **La Mèche** : on donne une réponse au thème et on passe le téléphone avant que la mèche cachée (15 à 45 s) n'explose. Chacun pour soi (vies) ou en équipes. Niveaux Facile, Corsé, Épicé (gênant), Perso. Tic-tac sonore qui accélère, pause automatique en cas d'appel, « Autre thème ».
- **Le Grand Écart** : un dilemme, un pronostiqueur qui annonce combien choisiront A, vote au pouce sur 3-2-1, bonus « seul contre tous ». Niveaux Tranquille, Épicé, Perso, « Autre dilemme ».

### Prise en main et ergonomie
- Choisir un jeu d'abord : l'appli demande les prénoms puis lance directement ce jeu (« Jouer à … »), avec le minimum de joueurs par jeu.
- Pause sans perte : chaque partie peut être mise en pause et reprise depuis l'accueil (badge « Partie en cours ») ; « Abandonner » est un choix séparé.
- Écran « Passe le téléphone » protégé contre les doubles appuis (bouton armé après 0,65 s) ; pause possible depuis le ticket.
- Secret « Maintiens le doigt » masqué dès que le téléphone sonne ou change d'appli.
- Reprise après rechargement ou pause : retour au ticket, jamais sur un écran secret.
- Trait pour Trait : trait à valider ou refaire, un seul doigt, trait trop court refusé, « À toi, … » en grand, 12 couleurs.
- Lisibilité à distance (textes de question et de vote agrandis), contrastes corrigés, cibles tactiles de 48 px, thème sombre automatique selon le téléphone, écran maintenu allumé pendant les parties, mise en page paysage, zones sûres des iPhone.
- Bouton retour Android : met le jeu en pause au lieu de quitter le site.
- Boutons de lancement toujours visibles en bas des réglages.

### Règles et contenus
- Mytho : les questions déjà jouées ne reviennent plus d'une partie à l'autre ; « Changer de question » ; manches réduites à 5 par défaut à partir de 7 joueurs ; votre propre réponse apparaît grisée au vote ; la cible d'un potin ne marque que si quelqu'un trouve sa vérité (plafonné à 3) ; le bonus « vérité trouvée » ne compte qu'au premier essai ; formulations alternatives acceptées ; les nombres doivent être exacts.
- Faits nuancés ou remplacés (Joconde, guerre la plus courte, Pringles, hippopotame), question sur le vol retirée, missions de Coup Monté sans verre ni toast ni confidences intimes, faussaire mieux récompensé à 7 joueurs et plus.

### Partage, boutique, mesures
- Image de partage avec l'adresse du jeu et la signature, bouton « Partager l'image » sur le site.
- Fenêtre d'achat plus claire (exemples du pack, pass soirée en premier), prix revus (pass soirée 2,49 €, pass à vie 5,99 €), boutons « Ça m'intéresse » sur les packs à venir, offre discrète en fin de partie (une fois par session).
- Mesures de la bêta, locales et copiables depuis la boutique (parties lancées, paywall vu, achats simulés, partages, intérêts).

### Robustesse
- Écran de secours si un écran plante ; sauvegardes anciennes ou abîmées réparées au chargement ; avertissement si la sauvegarde est impossible ; synchronisation entre deux onglets.
- Mode en ligne : l'hôte garde sa place même dans un nouvel onglet, réponses de la partie précédente ignorées, données réseau vérifiées, usurpation de joueur bloquée, vérité invisible avant la révélation, présence limitée en octets, détection d'hôte parti et de connexion impossible, code de salle déjà pris remplacé automatiquement.

### Outils et tests
- Linter oxlint, couverture Vitest, tests de propriétés fast-check (600 parties simulées par lancement), audit d'accessibilité axe-core sur 26 écrans, 10 scénarios limites Playwright, test en ligne à 3 navigateurs. Commande unique : `npm run check`.
