# Complices

Cinq jeux de soirée sur un seul téléphone, que l'on se passe : **Mytho**, **Spécial Invités**, **Synchro**, **Trait pour Trait** et **Coup Monté**. Prototype bêta.

## Jouer

Ouvrez le site sur un téléphone, ajoutez les prénoms des joueurs et choisissez un jeu. Rien à installer, aucun compte.

Mytho se joue aussi **chacun sur son téléphone** : l'hôte ouvre une salle, les autres scannent le QR code. Les téléphones communiquent directement entre eux (WebRTC, mise en relation par le serveur public gratuit de PeerJS).

## Limites de la bêta

- Les achats de la boutique sont simulés : aucun paiement réel.
- Les contenus sont des contenus de démonstration ; les faits insolites doivent être revérifiés.
- Le serveur de mise en relation PeerJS est gratuit et sans garantie de disponibilité. Sur certains réseaux mobiles, la connexion directe peut échouer.
- Les parties sont enregistrées uniquement dans le navigateur du téléphone.

## Développer

```bash
npm ci
npm run dev          # serveur de développement
npm run check        # types, tests, builds et tests de bout en bout (Playwright)
npm run build:web    # version site web dans dist-web/
```

Le site est publié automatiquement sur GitHub Pages à chaque envoi sur `main` (voir `.github/workflows/pages.yml`).
