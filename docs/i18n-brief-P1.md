# Consigne P1 : extraire et traduire les textes d'interface

Dépôt de travail : `/home/user/complices-beta` (branche `beta/i18n`). **Ne commite pas, ne pousse pas**, ne touche pas à `main`.
Lis d'abord `docs/i18n.md` (architecture, règles en-US et pt-PT, glossaire) et `src/i18n/core.ts`, `src/i18n/index.ts`.

## Ce que tu fais

1. Dans les fichiers source qui te sont attribués, remplace **chaque texte visible par l'utilisateur** (texte JSX, `aria-label`, `title`, `placeholder`, toasts, messages d'erreur, textes construits par template) par une lecture de `T.<espace>.<clé>` (`import { T } from '../i18n';`, chemin relatif adapté).
2. Remplis le fichier d'espace de noms qui t'est attribué (`src/i18n/ns/<espace>.ts`) : `fr` reçoit le texte français **exactement identique à l'actuel** (caractère pour caractère, y compris espaces et apostrophes), `en` et `pt` reçoivent l'adaptation selon `docs/i18n.md`.
3. Textes à paramètres : des fonctions fléchées typées (`turn: (name: string) => \`Au tour de ${name}\``). Pour le français, si le texte actuel utilise `deNom(name)` (élision « de Anne » → « d’Anne »), garde `deNom` dans la fonction `fr` : `turn: (name: string) => \`Au tour ${deNom(name)}\`` (import depuis `../../core/util`). En anglais et en portugais, écris la phrase entière (`${name}’s turn`, `É a vez de ${name}` ou `Vez de ${name}`).
4. Pluriels : une fonction par texte (`(n: number) => ...`). Français : singulier à 0 et 1. Anglais et portugais : singulier à 1 seulement.
5. Texte JSX mêlé de balises (`<strong>`, `<br/>`) : découpe en clés qui gardent la structure dans le composant, ou utilise une fonction qui reçoit les morceaux. Ne mets jamais de HTML dans une chaîne.
6. Guillemets écrits dans le code (« … ») autour d'un texte variable : utilise `quote(lang, x)` (`import { T, lang, quote } from '../i18n'`). Les guillemets fixes à l'intérieur d'une chaîne française restent tels quels dans `fr`, et deviennent “ ” en `en`, « » sans espaces en `pt`.
7. Les noms des jeux, packs et passes viennent de `T.common` (espace `common`), pas de copies locales.
8. Ne lis pas `T` au niveau du module (constantes calculées au chargement) : uniquement dans les fonctions et les rendus, sinon le changement de langue ne s'applique pas. Une constante qui contient du texte devient une fonction ou un tableau de clés.
9. Ne change aucun comportement, aucune classe CSS, aucun `id`, aucune logique. Seuls les textes passent par `T`.

## Qualité attendue des traductions

- **en-US** naturel et drôle, casse de phrase, “ ”, contractions bienvenues, libellés de boutons courts.
- **pt-PT** irréprochable : tutoiement à l'impératif (*passa, toca, escolhe, escreve*), *telemóvel, ecrã, partilhar, guardar, equipa, ficheiro*, « estás a jogar », enclise (*diz-me*), Accord de 1990, « » sans espaces. **Aucun brésilianisme** : pas de *você, celular, tela, compartilhar, salvar, time, usuário, legal (fixe), a gente, -ndo progressif, registro, contato, fato*.
- Longueur : un bouton anglais ou portugais ne doit pas dépasser d'environ 30 % le français. Si c'est le cas, trouve une formule plus courte.

## Vérifications avant de rendre la main

- `cd /home/user/complices-beta && npx tsc --noEmit -p .` : aucune erreur **dans tes fichiers** (d'autres agents travaillent en parallèle sur d'autres fichiers ; si une erreur vient d'un fichier qui n'est pas à toi, signale-la sans la corriger).
- `npx vitest run` doit rester vert pour les tests qui concernent tes fichiers.
- `grep -nP "[«»]|[A-Za-zÀ-ÿ]{3,} [a-zà-ÿ]{3,}" <tes fichiers .tsx>` : vérifie qu'il ne reste aucun texte français visible en dur (les commentaires et les identifiants ne comptent pas).
- Ne lance pas les tests e2e (`e2e/*.mjs`) : l'orchestrateur s'en charge.

## Rapport

Termine par la liste des fichiers modifiés, le nombre de clés par langue, les choix de traduction discutables (avec la clé), et tout texte que tu n'as pas pu extraire.
