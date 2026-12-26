# Plan de test en conditions réelles (Portugal)

Bêta « Complices Beta FR·EN·PT » : https://thelexaa.github.io/Complices.beta.v1/beta/
À ouvrir sur chaque téléphone dans Safari ou Chrome. **À remettre aux testeurs : `docs/FOLHA-TESTE-PT.md` (en portugais).** Aucun compte, aucune installation. Pour la garder sous la main : menu du navigateur, « Ajouter à l'écran d'accueil ».

## Objectifs

1. Le portugais sonne-t-il **naturel pour des Portugais** (pas brésilien, pas traduit du français) ?
2. Les contenus font-ils **rire et jouer** une vraie tablée ?
3. L'anglais fonctionne-t-il avec des amis anglophones ou une tablée mixte ?
4. Rien ne casse sur de vrais téléphones (iPhone et Android, 4G et Wi-Fi).

## Avant la soirée (5 minutes)

- Ouvrir la page sur votre téléphone. Vérifier que l'accueil est en portugais (langue du téléphone) ; sinon : en bas de l'accueil, **Idioma → Português**.
- Vérifier le badge « Beta multilingue · FR · EN · PT » sous le logo : c'est bien la bêta, pas le site de production.
- Vérifier la version : accueil → **Dar a minha opinião**, petite ligne « Versão: … » en bas de la fenêtre. Elle doit être celle annoncée avec le lien (sur le web : `1.0.0 (xxxxxxx)`, le commit publié de `beta/i18n`). Sinon, recharger la page.
- Prévoir 4 à 8 joueurs, de préférence des Portugais qui ne connaissent pas le jeu.

## Déroulé conseillé (1 h 30 environ)

| Ordre | Jeu (pt) | Durée | Ce qu'on observe |
|---|---|---|---|
| 0 | Cilada | toute la soirée | À distribuer **au début** : on y revient entre deux jeux. Les missions passent-elles inaperçues ? Aucune n'est gênante ? |
| 1 | Petas | 20 min | Les faits surprennent-ils ? Les fausses réponses sont-elles crédibles ? Les questions « coscuvilhices » font-elles rire ? |
| 2 | Ou Sim ou Sopas | 10 min | Les dilemmes divisent-ils la table ? Un dilemme tombe-t-il à plat ? |
| 3 | Rastilho | 10 min | Le thème est-il assez large pour enchaîner les réponses ? Le niveau « Puxado » est-il jouable ? |
| 4 | Em Sintonia | 10 min | Les mots de départ donnent-ils des associations évidentes ? |
| 5 | Traço a Traço | 15 min | Les mots se dessinent-ils en une minute ? |
| 6 | Convidado de Honra | 15 min | Les questions sur les invités donnent-elles de bonnes histoires ? |

Pendant le jeu, un tap sur **Pausa → Assinalar um texto** note la phrase qui sonne faux, avec le jeu et la question concernés.

## Après la soirée (10 minutes)

1. Accueil → **Dar a minha opinião** : pour chaque point de la grille, choisir le sujet dans « É sobre o quê? », une note (1 = mau, 5 = ótimo), un commentaire, **Guardar** ; le sujet suivant s'affiche aussitôt.
2. **Copiar as minhas opiniões** (ou **Partilhar**), puis envoyer le texte (WhatsApp, e-mail) au porteur du projet, en précisant le modèle de téléphone et le navigateur. L'export indique la langue, la version et, pour un texte signalé, une référence neutre (`pt/faits#17`) qui ne dévoile pas la réponse.
3. Si possible, faire de même sur un deuxième téléphone, avec un autre joueur.

## Grille de retours (sujets de « É sobre o quê? »)

1. **Primeiras impressões** : accueil, nom des jeux en portugais, badge bêta.
2. **Un sujet par jeu** (Petas, Rastilho, Ou Sim ou Sopas, Convidado de Honra, Em Sintonia, Traço a Traço, Cilada) : ce qui marche, ce qui bloque, ce qui manque.
3. **Ecrã «Passa o telemóvel»** : pratique ou lourd ?
4. **Loja e preços** (achats simulés, rien n'est débité) : prix, packs, moment où l'offre apparaît.
5. **Textos e traduções** : ton, naturel du portugais, mots ou tournures brésiliennes, références qui tombent à plat.
6. **Modo online** (chacun sur son téléphone) : connexion, attente, déroulé.

## Tests techniques (à faire une fois)

- [ ] iPhone (Safari) et Android (Chrome), écran petit si possible.
- [ ] Changer de langue en pleine partie (Pausar e ir ao início → Idioma → reprendre la partie) : le jeu reprend sans erreur.
- [ ] Mode avion après le chargement : une manche de Em Sintonia se joue.
- [ ] Mode en ligne entre deux téléphones sur des réseaux différents (4G et Wi-Fi) : Petas, « Cada um no seu telemóvel (beta) ».
- [ ] Tablée mixte : un téléphone en anglais, un en portugais, même salle en ligne.
- [ ] La page de production (https://thelexaa.github.io/Complices.beta.v1/) n'a pas perdu ses joueurs ni ses achats simulés : les deux pages ont chacune leur sauvegarde.

## Limites connues de la bêta

- « Assinalar um texto » n'existe que là où il y a une pause ou une sortie : pas sur les écrans de préparation ni dans le salon en ligne de l'hôte (les invités l'ont en salle d'attente), de passage (sauf Rastilho), au compte à rebours d'Em Sintonia, de résultats d'Ou Sim ou Sopas, Em Sintonia et Traço a Traço, de fin de partie (sauf en ligne), d'explosion du Rastilho, ni sur certains écrans de Cilada. Là, passer par **Dar a minha opinião → Textos e traduções**.
- Sur iPhone, une icône « Adicionar ao ecrã principal » garde ses propres données, séparées de Safari : saisir et exporter les avis depuis le même endroit.
- Les pages légales (Privacidade, Condições…) ne sont qu'en français, signalées « (em francês) ».
- Achats simulés : rien n'est débité.
- Les votes du Ou Sim ou Sopas et les tailles du Rastilho sont des estimations, à confirmer en jeu.
- L'application Android bêta (APK) est construite par la CI mais pas encore distribuée aux testeurs : elle viendra après ces retours (voir `BETA.md`, « Installer l'APK bêta »).
