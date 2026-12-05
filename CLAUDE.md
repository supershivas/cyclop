@.claude/conventions-jeu.md

# Cyclopéen

<!-- Ce fichier ne décrit QUE le jeu actuel (section 15 des conventions).
     Ce qui a été essayé puis retiré part dans docs/archives/, avec sa raison.
     Chaque règle porte son coût : le bug, la mesure ou la raison qui l'a fait naître. -->

## Description

Titre de travail (tiré du lexique rare). On commande un secteur du front en
1914-18, à l'échelle de milliers de soldats, pendant une bataille de plusieurs
jours. La bataille est un terrain qui se transforme : les obus creusent, la pluie
fait la boue, l'eau monte dans les trous. La promesse (Jérôme, 24 nov.) : destruction, folie,
immersion ; ton : la danse macabre. L'intention est dans `DESIGN.md`.

- **Production** : https://supershivas.github.io/cyclop/ (le dépôt s'appelle
  `supershivas/cyclop`)
- **Labo** : https://supershivas.github.io/cyclop/labo.html ; **Labo lumière** (une page à part, v0.111.0) : https://supershivas.github.io/cyclop/labo-lumiere.html
- **Genre** : stratégie et gestion, temps réel avec pause active. Boucle
  principale : la bataille de plusieurs jours (jour : ordres et barrages ; nuit :
  l'évolution du terrain en lot).
- **Vue et rendu** : 3D low poly cubique, three.js, **perspective** à angle étroit (30°), plongée de 54°, tournée de 9° (Jérôme, v0.3.0 : « l'angle ») ;
  **la caméra ne passe jamais sous le sol** (règle impérative : `borner` la relève, `GARDE_SOL`). Zoom par facteurs entiers au point visé (1 à 32 pixels
  par mètre ; aux zooms 1 et 2, chaque soldat est un point) ; sol en cubes et soldats en boîtes (Jérôme, v0.2.0) ; de près, dès 12 px/m, les 250 plus
  proches ont un squelette, un visage et un aspect à eux (`ARTICULE`, v0.105.0). La lumière, la boue, le sang, les allures, les gestes, les morts,
  le ciel, la caméra qui respire : `docs/domaines/rendu.md`, « Vue et rendu ». Profil game-system : `profils/pixel-3d-three.md`.
- **Cible** : ordinateur uniquement (souris, sélection au cadre, raccourcis,
  pause). Pas d'interface tactile ni d'aperçu téléphone (Jérôme, v0.1.0) : sur un
  écran tactile, l'écran titre dit que le jeu se joue sur un ordinateur.
- **Public** : joueur averti ; l'édition itch.io vise plus large (premier jour guidé, écran allégé : `DESIGN.md`).
- **Difficulté** (Jérôme, v0.70.0) : trois niveaux au choix du secteur (`DIFFICULTES` de data/difficulte.js), qui ne changent que l'adversaire ; le dernier choix est gardé dans `prefs.difficulte`. Détail : `docs/domaines/bataille.md`.
- **Session** : dans le jeu actuel, une bataille de 10 à 15 jours sur un secteur (Jérôme, v0.9.0), une mission (`etat.mission` : tenir, prendre ; `juger` ; « prendre » se gagne aussi avant, v0.77.0 ; `etat.issue`), une réserve de régiments frais (`etat.reserves`, la relève, la caserne : `docs/domaines/bataille.md`) ; l'ordre de mission au premier matin (pas en debug). **Dans l'édition itch** (v0.175.0) : une campagne en arbre de 3 ou 5 parties de 1 à 5 jours, les mécaniques une à une, les galons et les cartes débloquées (`cyclopeen-itch:meta`) : `docs/domaines/campagne.md`.
- **La soirée** (Jérôme, 18 nov., v0.150.0, `hud/soiree.js`) : trois étapes le soir (la journée, le camp et ses arbres `data/ameliorations.js` / `camp.js`, les régiments et leurs paquets de 10), « Continuer la bataille » ; détail : `docs/domaines/bataille.md` et `interface.md`.
- **Les largages** (Jérôme, 23 nov., v0.162.0) : des caisses parachutées au-dessus du no man's land, 35 objets à six raretés (`data/largages.js`), le premier homme qui l'atteint le prend ; la musette (touches 7, 8, 9) ; la vitrine (`cyclopeen:decouvertes`). Règle : `largages.js` ; détail : `docs/domaines/bataille.md`, « Les largages ».
- **Les caprices du front** (Jérôme, 23 nov., v0.163.0) : un par jour, tiré de la graine parmi douze (`data/caprices.js`), annoncé 12 s avant. Règle : `caprices.js` ; détail : `docs/domaines/bataille.md`, « Les caprices du front ».
- **Le cap** (Jérôme, 24 nov.) : une **édition itch.io** (cartes du soir, campagne en arbre, premier jour guidé, écran allégé, sans jeu à deux) à côté du **jeu actuel** (qui garde le jeu à deux), **un seul code** (`data/editions.js`, v0.170.0 ; textes nouveaux par `t()` : `docs/domaines/interface.md`) ; pas de Steam sauf surprise. Intention : `DESIGN.md` ; lots et garde-fous contre la dette (un module par système nouveau, `main.js` ne grossit plus, le moteur vérifié dans les deux éditions, le labo seulement pour le visuel) : `ROADMAP.md`.
- **Steam** : pas prévu, sauf grosse surprise (Jérôme, 24 nov.) ; la section 22 reste une porte ouverte. Manette : seulement le menu (`gamepad.js`).
- **Interface** (Jérôme, v0.127.1) : on visualise (barres, tuiles, icônes), pas de bloc de texte ; aucun bouton nu ; un id est unique ; détail dans `docs/design-system.md`.
- **Langue** : français seulement ; l'anglais est prévu (`ROADMAP.md`, lots 0 et 6). **Son** (v0.75.0) : synthétisé en Web Audio (repli) et bruitages CC0 en mp3 (`assets/sons/`, v0.99.6), `js/audio.js`, détail dans `docs/domaines/interface.md`.
- Pas de sous-titre (conventions, section 3).

### Palette « Boue et ciel bas » (js/palette.js, variables --jeu-*)

Choisie par Jérôme (v0.1.0). Lettres : `t s b g h e r o` (terre, boue, glaise, herbe morte, eau, brume, os), `n` bleu horizon (nous), `x` vert kaki clair (en face), `v w` (herbe qui reprend). **Palette libre hors de l'interface de base** (Jérôme, 4 déc. 2026, pour les bâtiments) ; avant, aucune autre couleur, hors les exceptions (alertes de l'interface, feuilles d'automne et de printemps, verts d'été par essence d'arbre (v0.138.0), le feu (v0.139.0), le sang (v0.140.2), raretés des objets parachutés (v0.161.0), reflets du brillant (v0.176.14), ciels (v0.135.1), fuselage sombre des avions, fondus continus, fond des dialogues, voile de nuit). Valeurs, rôles, exceptions datées et mesures de lisibilité : `docs/domaines/rendu.md`, « Palette ». Toute couleur nouvelle se vérifie avec `outils/lisibilite.mjs`.

### Échelle

- Une case = 1 m. Hauteurs en quarts (25 cm). Cartes jusqu'à 800 × 500 (`plaine`, v0.110.0 : `docs/domaines/bataille.md`). Secteur du lot minimal : 400 × 300
  cases, au milieu d'un terrain de 840 × 640 (des marges de 220 et 170 m, sans
  régiments, où les ordres ne vont pas) : tout dézoomé, la vue reste sur le
  terrain (Jérôme, v0.3.0).
- Soldat : 0,5 × 1,7 × 0,35 m (une boîte dont on ne dessine que le dessus et la
  face sud, plus son ombre). Arbre : 6 à 9 m.
- Image : basse résolution (hauteur ≈ 400 pixels, facteur entier
  `round(hauteur / 400)`), agrandie sans lissage. À 1 280 × 800 : 640 × 400 ×2.
- Caméra (`CAMERA` de rendu3d.js) : `fov` 30°, `tangage` 0,95 rad (0,7 à 1,35),
  `yaw` 0,15 rad (±0,6) ; à la distance où un mètre du point visé fait `ppm`
  pixels. Planche d'échelle : sujet « Échelle » du labo.

### Commandes

Souris et clavier (choisir, marcher, barrages 1-2-3, avion 4, génie 6, musette 7-8-9, pause Espace, caméra flèches/ZQSD, A/E/R/F, C, molette, Échap/clic droit pour annuler). Le tableau complet est dans `docs/domaines/interface.md`, « Commandes ».

## Stack

- Vanilla JS, modules ES, sans build ; GitHub Pages par le workflow
  `.github/workflows/pages.yml` (tests avant publication).
- **three.js 0.170.0** (accord de Jérôme, v0.1.0), copié dans `vendor/` avec sa
  licence ; `js/three-lib.js` le charge et coupe la gestion des couleurs. Aucun CDN.
- Modules de game-system dans `js/lib/` (tenus à jour par
  `scripts/sync-game-system.sh`) : app-update, debug, game.css, gamepad,
  gh-publish, keys, labo-shell, loop, pointer, rng, save, sprites. Outils dans
  `outils/`.
- Données : `localStorage`, clés `cyclopeen:partie`, `cyclopeen:prefs` (le zoom,
  la caméra),
  `cyclopeen:atelier` (brouillon), `cyclopeen:decouvertes` (la vitrine des objets parachutés), `cyclopeen:gh-token` (jamais exporté). Export /
  import JSON dans les réglages.

## Où lire quoi (le détail est hors de ce fichier, pour le garder court)

**Avant de toucher à un domaine, lis son fichier** : il porte les décisions datées, les mesures et les pièges (et leur coût) de ce domaine. Un `CLAUDE.md` de dossier charge tout seul le fichier de `js/rendu/`, `js/hud/` et `js/reseau/` dès qu'on y lit un fichier ; ailleurs, c'est à toi de l'ouvrir.

| Si tu touches à… | Lis |
|---|---|
| `js/army.js`, `bataille.js`, `nuit.js`, `tranchees.js`, `champs.js`, `identite.js`, `data/` : tir, moral, postures, corvées, mêlée de nuit, tranchées, champs de coûts, équilibrage, sauvegarde rejouée | `docs/domaines/bataille.md` |
| `js/rendu3d.js`, `js/rendu/` : caméra, sol, soldats, nuit et ciel, effets, performances du dessin (chargé seul dans `js/rendu/`) | `docs/domaines/rendu.md` |
| `js/main.js`, `js/hud/`, `index.html`, `css/` : cartes, fiche, carte, papier de la nuit, haut de l'écran, survol, choix du secteur (chargé seul dans `js/hud/`) | `docs/domaines/interface.md` (+ `docs/design-system.md`, `docs/ui-cible.md`) |
| `js/campagne.js`, `data/campagne.js`, `js/campagne-arbre.js`, `js/meta.js` : registre, papier de campagne, reconstitution, identité portable, la campagne en arbre (itch) | `docs/domaines/campagne.md` |
| `js/eaux.js`, `generateur.js`, saisons, secteurs, ponts, `js/chars.js`, `js/avions.js`, mitraillage aérien | `docs/domaines/terrain-engins.md` |
| `js/reseau/`, le jeu à deux, `lancerMarche`, `executerCmd` (chargé seul dans `js/reseau/`) | `docs/domaines/reseau.md` |
| `labo.html`, `js/labo*.js`, `atelier.html`, `atelier-animation.html`, `js/atelier*.js`, `js/pose-soldat.js`, `design-store.js`, contenu publié | `docs/domaines/labo-atelier.md` |
| `labo-lumiere.html`, `js/labo-lumiere.js`, `js/lumiere/` : la lumière en voxels, ses étapes, ses mesures | `js/lumiere/README.md` (+ `labo-atelier.md`) |
| `test/`, `outils/fumee.mjs`, `outils/rendu-empreinte.mjs`, `scripts/` : références, mesures | `docs/domaines/tests.md` |

Autres : `DESIGN.md` (l'intention), `ROADMAP.md` (`docs/archives/pistes-avancees.md` : les pistes non construites), `docs/archives/` (ce qui a été retiré), `docs/refonte-rendu3d.md`.

## Structure (une ligne par module ; le détail est dans le fichier du domaine)

- Logique pure (aucun DOM, aucune horloge, aucun hasard hors de la graine ; testée dans Node) : `terrain.js`, `army.js` (la foule), `tranchees.js`, `nuit.js` (corvées), `champs.js` (coûts de marche), `bataille.js` (état, règles, ordres, sauvegarde), `formes.js`, `objets.js`, `secteur-terrain.js`, `identite.js`, `eaux.js`, `generateur.js`, `chars.js`, `avions.js`, `nids.js`, `moments.js`, `epaves.js`, `fil.js`, `largages.js`, `caprices.js`, `bati.js`, `bati-bataille.js` (bâtiments), `routes.js` (routes et chemins), `passe.js` et `vestiges.js` (le passé du secteur, ses barbelés et ses tombes), `objectifs.js` (l'objectif du no man's land), `cartes.js` (les cartes du soir, lot 1 : la règle), `campagne-arbre.js` et `meta.js` (la campagne en arbre de l'édition itch, lot 5 ; écran : `hud/campagne-arbre.js`), `cartes-effets.js` (leurs effets en jeu, S1 ; l'écran du soir de l'édition itch : `hud/cartes-soir.js`, S2), `campagne.js`, `reseau/lockstep.js`, `data/` (les nombres et les textes) ; une ligne par module : `docs/domaines/bataille.md`, « Les modules ».
- Rendu : `rendu3d.js` (three.js, la caméra, l'API) + `rendu/` (soldats, sol, ciel, temps, effets, ponts, chars, avions). Les ouvrages des tranchées : `rendu/tranchee-modeles.js` (trois niveaux de détail, choisis selon le zoom : `rendu.niveauTranchees` vaut `'auto'`, v0.88.1 ; échelles : `data/tranchees.js`) et `rendu/troncons.js` (le dessin d'avant, niveau 0, au labo). La barre de solidité d'une tranchée : `solidite` de `tranchees.js`. Le rendu ne modifie jamais l'état.
- Interface : `main.js` (écran titre → bataille → nuit → fin, commandes, boucle ; il ne fait que brancher les modules : ROADMAP, « Garde-fous » ; `ouvrirSoir` : le seul point d'entrée du soir), `hud/` (un module par morceau d'écran : papiers, rangée, étiquettes, visées, survol, batteries, fin…), `reseau/partie.js` (l'appairage à deux), `debug-jeu.js` (`window.__jeu`), `index.html`, `css/style.css`.
- Outils de contenu : `labo.html` + `js/labo.js` + un `js/labo-*.js` par sujet (40 sujets en 6 familles), `atelier.html` + `js/atelier*.js` + `design-store.js` ; la liste des sujets et leurs fichiers : `docs/domaines/labo-atelier.md`, « Les sujets du labo ».
- Atelier animation (page à part) : `atelier-animation.html` + `js/atelier-animation.js` (curseurs, poignées `atelier-poignees.js`, frise `atelier-frise.js`) ; logique pure : `pose-soldat.js`, `anim-edition.js`, `anim-modeles.js`, `data/poses-soldat.js` ; détail : `docs/domaines/labo-atelier.md` ; pas encore dans le jeu : `docs/chantiers/animations-vers-le-jeu.md`.
- Labo lumière (v0.111.0, page à part) : `labo-lumiere.html` + `js/labo-lumiere.js` + `js/lumiere/` (la lumière en voxels, logique pure ; `README.md` du dossier ; le plan vers le jeu : `docs/chantiers/lumiere-vers-le-jeu.md`) ; ne touche ni au jeu ni au labo principal.
- Vérification : `test/` (règles, `fumee.json` et `rendu.json` : des références), `outils/`, `scripts/`, `lisibilite.config.mjs`.

## Mode debug et mesure

- `?debug=1` : `window.__jeu` (`state`, `stats`, `avancer(n, passerNuits)`,
  `barrage(cal, x, y, camp)`, `marche(ids, x, y)`, `zoom(i)`, `camera(yaw, k)`, `teleport`,
  `bataille()`, `rendu()`, `fiche()`, `survol(x, y)`, `nuit()` : ouvre la nuit, `fin()` : la fin, `raconter(ev)` : des événements au carnet), `&seed=7`. F9 masque le panneau. Les
  coordonnées du mode debug sont celles du **secteur** (0..400, 0..300) : les marges
  s'ajoutent dans `main.js`.
- `?debug=1&grades=fanion` (ou `jumelles`, `galons`) : les grades à l'écran (v0.68.0, sujet du labo archivé : sans ce paramètre tous les soldats sont pareils).
- `?soldats=8000` : une bataille de 8 000 soldats (les deux camps).
- `?perf=1` : un compteur de performances à copier (`js/compteur-perf.js`, v0.134.1).
- `?mesure=1` : chaque image attend la fin du dessin (lecture d'un pixel) ;
  `cyclopStats().ms.renduFini`. Sans lui, `rendu` est le temps côté jeu (comme
  `pierreStats()` de Pierre).

## Vérifier et livrer

**Économe en tokens** : lis par plages (Grep, Read offset/limit), sans sous-agent ni capture inutiles.

**Ne lance que ce que le changement touche** (les tests de règles durent ~5 min en tout) :

| Tu as touché… | Lance |
|---|---|
| `army.js`, tir, moral, postures | `node outils/test-run.mjs --court test/armee.test.mjs test/stances.test.mjs` (~35 s) |
| `terrain.js`, eaux, formes, générateur, saisons | `... test/terrain.test.mjs` (~13 s) |
| `bataille.js`, `nuit.js`, `tranchees.js`, `champs.js`, sauvegarde | `... test/bataille.test.mjs` (~195 s) ; `--filtre <mot>` pour un test |
| `campagne.js`, `data/campagne.js` | `... test/campagne.test.mjs` (~46 s) |
| `campagne-arbre.js`, `meta.js`, `data/campagne-arbre.js` | `... test/campagne-arbre.test.mjs` (~12 s) puis `node outils/campagne-arbre.mjs` (~1 min, édition itch) |
| `js/reseau/` | `... test/lockstep.test.mjs` (~9 s) puis `node outils/deux.mjs` |
| le dessin | `node outils/rendu-empreinte.mjs` ; le HUD : `fumee.mjs` et `fumee-itch.mjs` |
| `js/lumiere/`, `labo-lumiere.html` | `... test/lumiere.test.mjs` (~1 s) puis `node outils/lumiere.mjs` (~1 min ; `--banc` : le coût GPU de chaque étape) |
| avant de pousser une règle | `node outils/test-run.mjs --court` (tous) |

`--court` n'imprime que les échecs et le bilan ; `rendu-empreinte` et `fumee` aussi (une ligne si tout est identique, `--detail` pour la liste).

```bash
node outils/test-run.mjs                 # règles, sauvegarde, pureté
node outils/rendu-empreinte.mjs           # le dessin : 37 images à horloge et hasard truqués, hachées au pixel près (test/rendu.json)
node outils/fumee.mjs                    # le jeu dans le navigateur : un scénario fixe, aucune erreur console, l'empreinte du HUD (test/fumee.json)
node outils/captures.mjs --page index.html --page labo.html --page atelier.html
node outils/audit-ecran.mjs --page index.html --page labo.html --page atelier.html
node outils/lisibilite.mjs               # contraste, tuiles en gris
node outils/audit-boutons.mjs            # le design system des boutons et unités : 44 px, ombre, casse, liseré, ordre des barres (~40 s, --edition itch)
node outils/deux.mjs                     # le jeu à deux : deux pages s'appairent, jouent, aucune désynchronisation (~30 s)
node scripts/mesure.mjs                  # 8 000 soldats : simulation et rendu
node scripts/trois-jours.mjs             # trois jours de bataille, captures chaque soir
node outils/trailer.mjs --essai          # le trailer tourné dans le moteur (plans : outils/trailer-plans.mjs ; sans --essai : toutes les images puis le mp4, ffmpeg)
node outils/cartes-images.mjs --planche  # les images des cartes du soir, une scène du moteur par carte (~15 min) ; les armes : cartes-rotations
node outils/stamp.mjs                    # après chaque changement de version.json (l'outil de game-system, puis les exemples des commentaires de js/lib remis sans `?v=` : la synchronisation les défait)
```

## Exceptions aux conventions

- **Les sauvegardes d'avant peuvent casser** (Jérôme : « on peut changer les sauvegardes, pas de parties en cours ») : les conventions (sections 1 et 11) demandent de prévenir avant de pousser un
  changement qui casse les sauvegardes, et des migrations ; ici, tant qu'aucune partie réelle n'est en cours, on monte `VERSION` (bataille.js) sans écrire de `??=` pour l'ancien format et sans prévenir.
  Ce qui reste exigé : le format est versionné, et une partie sauvegardée puis relue dans la même version est la même partie (tests « relue au milieu », « relue après une nuit »).
- **Pas d'aperçu téléphone** (`apercu.html` retiré) : le jeu est pour ordinateur
  seulement (Jérôme, v0.1.0). Les deux URL d'une livraison sont le jeu et le labo.
- La manette n'ouvre que le menu (stratégie à la souris) : la section 22 demande
  plus le jour où le portage Steam se décide.
- Police : celle du système (mono), en attendant une police d'identité auto-hébergée.
- Les morceaux du sol font 25 × 25 cases, pas ~128 × 128 comme demandé au départ :
  mesuré (rendu logiciel), voir Pièges.

## Ce qui a été retiré

| Quoi | Version | Pourquoi (ce que ça coûtait) |
|---|---|---|
| Ombrage du sol en damier selon la pente | 0.1.0 (avant livraison) | du bruit partout : chaque bosse se lisait comme un cratère |
| Le sol plat des zooms 1 et 2, les facettes de 5 m au loin | 0.12.0 | Jérôme veut la même résolution du terrain à tous les zooms ; coût : tout dézoomé, 8 000 soldats, rendu logiciel, 49 → 88 ms (12 800 → 88 000 triangles) ; zooms 4 et 8 inchangés |
| Sol à facettes, soldats en sprites (labo) | 0.1.1 → 0.2.0 | non retenus par Jérôme ; facettes : +30 % de triangles sur un champ labouré, trame bruyante (`docs/archives/sol-facettes-et-soldats-sprites.md`) |
| Les niveaux et chantiers du camp, le panier, l'équipement en corvées, « Gérer les régiments », le papier de la nuit en deux colonnes | 0.150.0 | remplacés par la soirée du troisième jet (arbres, achat au clic, Infanterie, paquets) : `docs/archives/soiree-troisieme-jet.md` |
| Les corvées « réparer », « inhumer » et « abris » (`etat.travaux`, `etat.abris`, `abriDe`) | 0.77.1 | Jérôme : « inutiles » (`docs/archives/corvees-retirees.md`) |
| Les corvées « caillebotis » et « coup de main » (`T.caille`, `etat.prisonniers`, `capturer`, `nuit.coup*`) | 0.38.3 | Jérôme : « il y en a trop » ; presque aucun effet, ou des hommes perdus pour rien (`docs/archives/corvees-retirees.md`) |
| L'herbe dense (touffes de sept brins tirées case par case, `js/data/herbe.js`) | 0.138.0 (jamais en jeu) | Jérôme : abandonnée ; +24 à +82 % de rendu logiciel à 8 000 soldats (chaque brin plus fin qu'un pixel se paie) ; le grain du sol fait les brins vus de haut (`docs/archives/labo-archive.md`) |
| Les sujets tranchés du labo (HUD, moteur, ponts, avions, arcade : caisses, obus ratés, sapes, gaz) et leurs scripts `mesure-*-labo.mjs` | nettoyage du labo (v0.99.0) | tranchés et en jeu, ou jamais retenus ; le labo ne garde que l'ouvert et les références (`docs/archives/labo-archive.md`) |

## Pièges connus

Rangés par domaine dans `docs/domaines/` (voir « Où lire quoi ») : chacun dit son coût (le bug, la mesure). Un piège nouveau s'écrit dans le fichier de son domaine, pas ici.
