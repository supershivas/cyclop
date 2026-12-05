# Le prototype « Destruction »

**Demande (Jérôme, 5 déc. 2026)** : « Génère un village (10-15 maisons, des chemins, une église) dans lequel il y a une garnison (2 ou 3 régiments) sur
un terrain immense (deux ou trois fois la taille du champ de bataille habituel, avec bords noirs). Le curseur est limité à un carré central qui fait
la taille habituelle. On a infiniment de tir (3 puissances + puissance extra qui se charge). Une barre de vie des régiments. Juste pour voir si le
côté destruction est fun. » L'idée derrière : un jeu où l'on incarne la Guerre (*Der Krieg* de Heym, l'œil de Balor), qui rase villages, ponts et
régiments face au flux des hommes.

Choix tranchés avant le code (Jérôme) : terrain de **1 200 × 900 m** ; **3 régiments qui fuient** ; le **coup géant** (un cratère trois fois plus
large, l'onde de choc) **plus tard** — en attendant, la quatrième puissance est une salve concentrée de gros obus.

## Où, quoi

- `destruction.html` (racine : l'estampille de version la tient à jour) ; `destruction/index.html` y renvoie, pour l'adresse courte
  `…/cyclop/destruction/`. `css/destruction.css`.
- `js/destruction.js` : la page (boucle à pas fixes, caméra, visée, tirs, HUD). `js/data/destruction.js` : tous les nombres (terrain, village,
  chemins, garnison, puissances, colère, heure, secousse, seuil « rasé »).
- **Le moteur tel quel, le jeu intact** : ni `main.js`, ni `bataille.js`, ni aucun module partagé n'a changé. `nouvelleBataille` reçoit le secteur
  par `taille` (il n'entre pas dans `SECTEURS`, donc pas dans la liste des parties) ; comme les maquettes du labo (`labo-arcade.js`), la page ôte
  nos régiments (`compacter`), fait taire l'IA (`R.ia.barrage = R.ia.offensive = 1e12`), fige l'heure (`tickJour` remis à 11 h à chaque pas : pas
  de nuit, pas de fin) et met la dispersion des calibres à 0 (le dieu vise juste ; la page est la seule à charger ce module dans son onglet).
- La garnison : trois régiments de 100 dans la grand-rue et sur la place (`GARNISON.places`) ; leur « départ » est un point à 110 m au nord du
  carré : en déroute, ils y fuient (la règle du moral du jeu), hors de portée.
- Les chemins : les routes du moteur (`routes` du secteur, `js/routes.js` : pavés, platanes, trous des obus).
- Le curseur : la visée suit le rayon de l'écran jusqu'à la première pièce debout d'un bâtiment (un toit visé est touché), sinon le sol, puis elle
  est ramenée dans le carré (un clic hors du carré tombe sur son bord).

## Commandes

Clic : tirer (aucune recharge) ; 1, 2, 3 : Pierre (75), Poing (155), Masse (220) ; 4 : Colère (10 obus de 220 sur 16 m en 1,2 s, se charge en 20 s
de jeu, refusée à voix haute avant) ; molette : zoom ; clic droit glissé : déplacer ; ZQSD ou flèches : déplacer ; A/E : tourner ; R/F : incliner ;
Espace : pause (aussi à la perte du focus) ; N : un autre village (autre graine). `?seed=7` impose la graine. Aucune sauvegarde, aucun son.

## Mesures (v0.185.0, rendu logiciel du conteneur, 1 280 × 800)

`node outils/destruction.mjs` : 16 bâtiments posés, 300 hommes ; 60 obus et une colère : ~35 hommes tués, ~660 pièces tombées, 2 bâtiments rasés,
le feu gagne un bois. Temps d'image : ~95 à 135 ms au départ, ~120 ms tout dézoomé (à comparer d'une version à l'autre seulement).

## Piège

- **Cadrer après la mise en page** : la page dimensionnait le canvas après avoir placé la vue ; selon le moment, `borner` (rendu3d.js) voyait un
  canvas qui n'avait pas sa taille, jugeait que la vue ne tenait pas dans le terrain et rapprochait la caméra jusqu'au zoom 5, ailleurs que sur le
  village (une ouverture sur deux, à peu près). Désormais : une image d'attente, `redimensionner()`, puis le cadrage ; l'outil le vérifie.

## Ce qu'on voit, ce qui reste à décider

- **Les bords noirs** : le bord `noir` du rendu (le terrain se fond dans `t` sur 60 m) ; la caméra (`borner`) ne laisse voir qu'une lisière
  au-delà du terrain, si bien que tout dézoomé on voit à peine le noir.
- **Peu de morts par obus** sur des hommes en ordre dispersé dans les rues ; aucune déroute dans le scénario de l'outil (les obus visaient les
  maisons). Si le jeu se décide, la terreur comme ressource (`DESIGN` de l'idée : la Guerre se nourrit de la fuite) demandera un réglage du moral.
- À venir si l'on continue : le coup géant ; le flux des hommes qui attaquent ; les sceaux ; un son.
