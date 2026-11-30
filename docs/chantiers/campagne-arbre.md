# La campagne en arbre (lot 5, édition itch) — livré (v0.175.0)

Le plan d'avant le code (29 nov.) et les choix de Jérôme (30 nov.). Ce qui est construit, ses mesures et ses limites : `docs/domaines/campagne.md`, « La campagne en arbre ».

- **Choix tranchés** (AskUserQuestion, 30 nov.) : la carte à étages ; la longueur choisie au départ (courte 3 parties, longue 5 ; la première courte) ; trois boss sur l'existant (la Grosse Bertha attend) ; les galons en difficulté qui monte, les cartes débloquées à part.
- **Fichiers** : `js/campagne-arbre.js`, `js/data/campagne-arbre.js`, `js/meta.js`, `js/hud/campagne-arbre.js` (nouveaux) ; `js/bataille.js` (options `taille`, `carte`, `coupes`, `imposes`, `iaChars`, `iaStance`, `usage`, `cartesTenues`), `camp.js` (`refusOrdre`), `caprices.js`, `largages.js`, `cartes.js`, `generateur.js` (`sansEau`), `campagne.js` (deux exports), `data/editions.js`, `main.js` (le branchement), `debug-jeu.js` (`__jeu.arbre`, `__jeu.papierArbre`), `index.html`, `css/style.css`, `data/textes/fr.js`.
- **État** : `VERSION` 41 (`etat.coupes`, `imposes`, `iaChars`, `usage`, `sol.regiments/soldats/reserves`), sans migration (exception de `CLAUDE.md`) ; registres `cyclopeen-itch:arbre` (v1) et `cyclopeen-itch:meta` (v1).
- **Tests** : `test/campagne-arbre.test.mjs` ; `outils/campagne-arbre.mjs` (navigateur, édition itch).
- **Retiré dans l'édition itch** : « Nouvelle partie » (le choix du secteur, les trois secteurs fixes, les durées de 10 à 15 jours) ; rien n'est supprimé du code (le jeu actuel les garde).
