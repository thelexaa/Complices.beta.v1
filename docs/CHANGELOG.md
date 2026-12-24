# Journal des modifications

## Version 1.2 (24 décembre 2026) : contenu vérifié et charte « Projecteur »

### Contenu réécrit
- Toute la bibliothèque est réécrite par un pipeline éditorial séquentiel : bible éditoriale, auteurs, critiques, éditeurs, vérification des faits, correction orthographique LanguageTool, relecture en jeu.
- Mytho : 50 faits gratuits, 40 potins gratuits, 20 potins « Dossiers » et 21 questions « Famille & fêtes » (13 faits, 8 potins).
- Spécial Invités : 50 questions, dont 25 en duel.
- La Mèche : 130 thèmes (60 faciles, 40 corsés, 30 épicés).
- Le Grand Écart : 105 dilemmes (70 tranquilles, 35 épicés).
- Synchro : 100 mots et 10 contraintes.
- Trait pour Trait : 160 mots en 10 catégories.
- Coup Monté : 90 missions (30 par niveau), chacune avec sa règle de réussite.
- Chaque fait est prouvé par une phrase de fr.wikipedia.org copiée dans `quote`. Le script `verify_quotes.py` (dépôt privé d'études) retrouve chaque citation mot pour mot dans l'article. Les faits contestés portent un `caveat`, affiché avec la source. Ce ne sont plus des faits « de démo à vérifier ».
- Le contenu est en JSON dans `src/content/data/*.json`, avec des champs de contrôle éditorial (quote, checkedAt, sample, votes, features, theme, difficulty, kind…). `tests/content.test.ts` valide volumes, longueurs, formats et typographie. Le plugin Vite `stripContentQa` (`vite.config.ts`) retire ces champs du HTML publié.
- Élision automatique du prénom (« d’Inès », « qu’Hugo ») dans le contenu (`fill`) et dans l'interface (`deNom`).

### Nouveaux affichages
- Mytho : une note « en plus » après certains faits.
- Spécial Invités : un indice de réponse, et des duels tirés parmi les questions prévues pour ça.
- Coup Monté : « Ce qui compte » sous chaque mission.
- Le Grand Écart : une amorce de contexte.
- Trait pour Trait : les synonymes acceptés.
- Synchro, Invités et Trait : un historique anti-répétition par identifiant.

### Charte graphique « Projecteur »
- Fond sombre et chaud (Salon) ou lilas clair (Jour). Chaque jeu a sa gélatine (couleur de lumière) et son gobo (pictogramme projeté). Le logo est fait de deux disques de lumière qui se croisent.
- Polices Bricolage Grotesque (titres) et Atkinson Hyperlegible Next (texte), embarquées en woff2, sans CDN.
- Réglage Ambiance Auto / Salon / Jour, mémorisé.
- Joueurs identifiés par une forme (12 formes en SVG) en plus de la couleur. Les anciennes couleurs sont migrées.
- Boutons principaux collés en bas, à portée de pouce. Un seul bouton ambre par écran.
- Moment « lumières » (450 ms) sur les verdicts de Mytho, Trait et Écart, absent en mouvement réduit.
- La Mèche : sans défilement, pouls sans flash, Boum mis en scène (secousse, vibration, prénom du perdant).
- Mytho : « N piégés ! » sur un mensonge réussi. Podiums avec égalités « ex æquo ».

### Accessibilité
- `e2e/contrast.mjs` vérifie 288 paires de couleurs.
- `e2e/a11y.mjs` audite 36 écrans dans les deux thèmes, avec 0 violation.
- Verdicts annoncés aux lecteurs d'écran, cibles de 48 px.

### Corrections d'usage
- Prénoms quasi identiques refusés (« Inès » et « ines »).
- Toasts sous l'en-tête et effacés au changement d'écran.
- Pack « Limite limite » renommé « Après minuit », pour ne pas reprendre le nom d'un jeu commercial.
- Bouton Retour du navigateur testé dans le build web.

### Build web
- Build web uniquement (`webMeta` dans `vite.config.ts`) : aperçu de lien Open Graph (`public/og.jpg`), manifeste d'application installable, icônes. Les deux builds ont un favicon SVG et une meta description.
- Lighthouse, mesuré en local avant le déploiement : accessibilité 100, bonnes pratiques 100, SEO 100. La performance (72 en local, serveur sans compression) sera remesurée en ligne.

### Process
- Pipeline multi-agents séquentiel : chaque agent critique le précédent, aucun ne valide son propre travail. Rapports dans le dépôt privé `complices-etudes/08-pipeline-v1.2/`.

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
