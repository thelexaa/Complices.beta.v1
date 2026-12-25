# Complices

Sept jeux de soirée sur un seul téléphone, que l'on se passe : **Mytho**, **La Mèche**, **Le Grand Écart**, **Spécial Invités**, **Synchro**, **Trait pour Trait** et **Coup Monté**. Version 1.3 (voir `docs/CHANGELOG.md`).

Le contenu est entièrement réécrit : chaque fait est prouvé par une phrase de fr.wikipedia.org, les autres jeux ont de 50 à 160 entrées chacun. La charte graphique « Projecteur » donne à chaque jeu sa couleur de lumière, avec une ambiance Auto, Salon ou Jour. Accessibilité auditée : 0 violation sur 36 écrans.

## Jouer

Ouvrez le site sur un téléphone, ajoutez les prénoms des joueurs et choisissez un jeu. Rien à installer, aucun compte.

Mytho se joue aussi **chacun sur son téléphone** : l'hôte ouvre une salle, les autres scannent le QR code. Les téléphones communiquent directement entre eux (WebRTC, mise en relation par le serveur public gratuit de PeerJS).

## Applications natives

Les applications iOS et Android (Capacitor 9.2) sont préparées, pas encore publiées. Elles n'ont pas le mode en ligne et proposent des achats intégrés réels.

## Limites de la bêta

- Sur le site, les achats de la boutique sont simulés : aucun paiement réel.
- Les contenus n'ont pas encore été testés en vrais soirées : les votes de l'Écart et les tailles de la Mèche sont des estimations.
- Le serveur de mise en relation PeerJS est gratuit et sans garantie de disponibilité. Sur certains réseaux mobiles, la connexion directe peut échouer.
- Les parties sont enregistrées uniquement dans le navigateur du téléphone.
- Les applications natives n'ont pas été testées sur appareil et iOS n'a pas encore été compilé.

## Développer

```bash
npm ci
npm run dev          # serveur de développement
npm run check        # types, linter, tests, simulations, builds, parcours, scénarios limites, accessibilité, test en ligne, test natif
npm run build:web    # version site web dans dist-web/
npm run build:native # version applications dans dist-native/
```

Le site est publié automatiquement sur GitHub Pages à chaque envoi sur `main` (voir `.github/workflows/pages.yml`).

La CLI Capacitor demande Node 24 (`npx cap sync`). `.github/workflows/android.yml` produit un APK à chaque envoi et un AAB signé avec les secrets. `.github/workflows/ios.yml` compile pour le simulateur avec Xcode 27 et envoie sur TestFlight à la demande.
