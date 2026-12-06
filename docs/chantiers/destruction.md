# Le prototype « Destruction »

**Demande (Jérôme, 5 déc. 2026)** : « Génère un village (10-15 maisons, des chemins, une église) dans lequel il y a une garnison (2 ou 3 régiments) sur
un terrain immense (deux ou trois fois la taille du champ de bataille habituel, avec bords noirs). Le curseur est limité à un carré central qui fait
la taille habituelle. On a infiniment de tir (3 puissances + puissance extra qui se charge). Une barre de vie des régiments. Juste pour voir si le
côté destruction est fun. » L'idée derrière : un jeu où l'on incarne la Guerre (*Der Krieg* de Heym, l'œil de Balor), qui rase villages, ponts et
régiments face au flux des hommes.

Choix tranchés avant le code (Jérôme) : terrain de **1 200 × 900 m** (860 × 650 depuis la v0.188.1) ; **3 régiments qui fuient** ; le coup géant plus tard (v0.185.0).

**Deuxième jet (Jérôme, 5 déc., v0.186.0)** : « L'extra se remplit avec la destruction. Il agit comme une mini explosion atomique (champignon,
ondes, poussière, etc). Ajouter des comportements pour les soldats, des renforts. Plus de routes et de bâtiments. »

## Où, quoi

- `destruction.html` (racine : l'estampille de version la tient à jour) ; `destruction/index.html` y renvoie, pour l'adresse courte
  `…/cyclop/destruction/`. `css/destruction.css`.
- `js/destruction.js` : la page (boucle à pas fixes, caméra, visée, tirs, HUD). `js/data/destruction.js` : tous les nombres (terrain, village,
  chemins, garnison, postes, comportements, renforts, puissances, colère, champignon, heure, secousse, seuil « rasé »).
- `js/destruction-colere.js` : la règle de la Colère (pure). La jauge = pièces tombées × 1 + hommes tués × 5 + vaches tuées × 5 (v0.188.1, `B.vaches`) depuis la dernière, pleine à 450 ;
  ce que l'explosion abat (et les 6 s qui suivent) ne compte pas. L'explosion : 31 obus de 220 ensemble en anneaux (le cratère, par le moteur),
  puis une onde à 90 m/s qui tue sur 55 m et jette les corps (`mourir`), abat les bâtiments sur 75 m (`abimer`, jusqu'à 9 coups) et y met le feu,
  allume les arbres sur 60 m ; à l'éclair, la peur sur 260 m et le moral des régiments à moins de 160 m tombe à 0,12 (la déroute du moteur).
- `js/destruction-champignon.js` : le dessin seul (1 600 cubes instanciés) : boule de feu, pied, chapeau en tore qui roule, poussière au ras du
  sol, débris balistiques, anneau clair de l'onde ; dissipé en 16 s ; un éclair blanc sur l'écran (`#de-eclair`, atténué sous
  `prefers-reduced-motion`).
- `js/destruction-garnison.js` : le commandant d'en face, une fois par seconde de jeu, par les ordres du moteur (`ordonnerMarche`) : sous le feu
  (6 % perdus en 4 s) au poste couvert le plus proche (un bâtiment à moitié debout à moins de 22 m) ; en déroute, fuite à l'opposé du dernier coup,
  140 m au-delà du bord du carré (`depart` tenu à jour) ; rallié, au poste libre le plus proche ; réduit au tiers, il rejoint les siens. Les
  renforts (`creerRegiment` de nuit.js) : un régiment de 100 par une des quatre routes, à 20 s puis toutes les 28 s (14 s sous 150 hommes), 8 au
  plus, vers le poste libre le plus loin des coups.
- **Le moteur tel quel, le jeu intact** : ni `main.js`, ni `bataille.js`, ni aucun module partagé n'a changé. `nouvelleBataille` reçoit le secteur
  par `taille` (il n'entre pas dans `SECTEURS`, donc pas dans la liste des parties) ; comme les maquettes du labo (`labo-arcade.js`), la page ôte
  nos régiments (`compacter`), fait taire l'IA (`R.ia.barrage = R.ia.offensive = 1e12`), fige l'heure (`tickJour` remis à 11 h à chaque pas : pas
  de nuit, pas de fin) et met la dispersion des calibres à 0 (le dieu vise juste ; la page est la seule à charger ce module dans son onglet).
- **Le bourg, tiré de la graine** (Jérôme, 6 déc. 2026, v0.187.0 : « augmenter l'aire de jeu, rendre les chemins et les routes plus organiques
  (pas lignes droites) ; plus de maisons le long des routes, orientations plus organiques ») : `js/destruction-bourg.js` (pur), nombres dans `BOURG`.
  Le carré passe à **600 × 450 m** ; le terrain garde 1 200 × 900 m (le même coût de dessin ; 300 m de bords ; réduit à 860 × 650 en v0.188.1, voir « Les performances »). Deux routes pavées qui serpentent
  (Catmull-Rom par des points de passage qui ondulent sur deux fréquences) se croisent au carrefour ; quatre chemins partent d'elles en tournant,
  un cinquième fait une boucle d'une route à l'autre. Les maisons suivent les routes des deux côtés, plus serrées près du carrefour (une place
  libre de 26 m), chacune **tournée vers sa route** (façade ou, une fois sur quatre, pignon sur rue, de travers de quelques degrés) ; l'église au
  coin de la place, la nef le long de la grand-rue ; une à trois fermes au bord des chemins. 40 à 50 bâtiments selon la graine (28 avant).
  Chaque bâtiment est tiré dans le générateur tel que le moteur le tirera (même graine, même angle) : sa boîte ne touche ni une case de chaussée
  (la règle de `poserBatis`, case par case) ni un autre bâtiment ; tous ceux qui sont tirés sont posés (l'outil le vérifie).
  La garnison (deux régiments dans la grand-rue, un sur la place), les postes (tous les 45 m le long des routes) et les entrées des renforts (où
  les routes pavées sortent du carré) viennent du bourg.
- **Troisième jet (Jérôme, 6 déc. 2026, v0.188.0)** : « Réduire un peu la durée d'évaporation de la fumée du champignon. L'explosion de colère
  doit générer un énorme cratère, pas plein de petits cratères. Le sol des fermes doit se détruire plus facilement. Ajouter champs, cimetières,
  plus de relief, des charrettes, des vaches. Retirer un niveau de zoom (parfois le zoom fait recharger la page). » Tranché avec lui : le sol de la
  cour (pas les murs), des vaches vivantes, le zoom le plus proche retiré.
  - Le champignon se dissipe en 10 s (16 avant).
  - **Un seul cratère** : creusé d'un coup dans le terrain à l'éclair (`creuser` de destruction-colere.js) : 26 m de rayon, une cuvette jusqu'à
    6 m (le plancher des obus), une lèvre de terre jetée, un bord qui ondule ; les arbres, les buissons et les pavés partis. Les 31 obus de 220
    en anneaux sont retirés.
  - **La cour des fermes** : le dessin posait sous la cour une dalle de 2,4 m (le socle du corps « cour », `rendu/bati.js`) qui cachait les
    cratères ; une place `courNue` n'en a pas : le sol du terrain s'y creuse à vue.
  - **Le relief** : bosses 1,15, ondulation 1,0 (0,5 et 0,6).
  - **Les champs, les prés, le cimetière** (`js/destruction-campagne.js`, nombres `CAMPAGNE`, `BOURG.champs`, `BOURG.cimetiere`) : des enclos
    tournés le long des routes, derrière les maisons, puis dans la campagne entre les routes ; un labour (terre nue, une rangée sur deux creusée
    d'un quart : les sillons), un chaume (bandes d'herbe rase), un pré (herbe drue, une haie avec une entrée) ; trois prés au moins. Le cimetière
    derrière l'église : les tombes du moteur (`T.vestiges` : un obus couche les croix), une haie autour.
  - **Les charrettes** : une sorte de bâtiment `charrette` (`SORTES_BATI`, plan `objet` de bati.js : un corps sans murs, le meuble charrette, du
    foin une fois sur deux) : elle se renverse, brûle, compte dans la jauge ; ni dans le décompte des maisons, ni comme couvert.
  - **Les vaches** (`js/destruction-vaches.js`, `VACHES`) : un troupeau de 5 à 9 par pré ; elles broutent (la tête baissée), marchent, rentrent
    dans leur pré, évitent les murs ; un coup à moins de 70 m (la Colère : 320 m) les fait fuir au galop ; un obus les tue à 1,15 × le rayon où il
    tue les hommes ; l'onde de la Colère les tue et les jette en l'air ; mortes, couchées sur le flanc. Sept boîtes par vache, quatre robes.
  - **Le zoom** : la molette et le pincement s'arrêtent à 24 px/m (le 32 px/m est retiré : le navigateur rechargeait la page, sans doute faute
    de mémoire).
- **Deux ajouts au moteur, sans effet sur le jeu** : `genererBati(sorte, graine, tour)` tourne tout le bâtiment d'un angle libre (en quarts de
  tour, fractionnaire ; un `rot` entier passe toujours par la table, au bit près ; le dessin, `rendu/bati.js`, prend l'angle) et une place de
  bâtiment `fixe` n'a ni jeu ni glissement ; une place de route peut porter son `ondule` (0 : le tracé est gardé tel quel ; à 3 m sur des tronçons
  de 6 m, la route zigzaguait).
- La garnison : trois régiments de 100 dans la grand-rue et au carrefour (`GARNISON.places`).
- Le curseur : la visée suit le rayon de l'écran jusqu'à la première pièce debout d'un bâtiment (un toit visé est touché), sinon le sol, puis elle
  est ramenée dans le carré (un clic hors du carré tombe sur son bord).

## Commandes

Clic : tirer (aucune recharge) ; 1, 2, 3 : Pierre (75), Poing (155), Masse (220) ; 4 : Colère (se remplit de la destruction, refusée à voix haute
avant) ; molette : zoom ; clic droit glissé : déplacer ; ZQSD ou flèches : déplacer ; A/E : tourner ; R/F : incliner ;
Espace : pause (aussi à la perte du focus) ; N : un autre village (autre graine). `?seed=7` impose la graine. Aucune sauvegarde, aucun son.

**Au doigt (Jérôme, 6 déc. 2026, v0.186.1 : « active la possibilité de jouer sur mobile / iPad ; désactive la recherche Firefox par longue
touche »)** : seule cette page ; le jeu reste pour ordinateur. Toucher : tirer (le réticule suit le doigt posé) ; un doigt glissé (plus de 12 px) :
déplacer ; deux doigts : pincer = un cran de zoom par rapport d'écart de 1,35, tourner = tourner la vue, glisser = déplacer ; toucher en pause :
reprendre. Aucun appui long n'agit : `contextmenu` et `selectstart` refusés sur toute la page, `user-select: none`, `-webkit-touch-callout: none`,
`touch-action: none` (pas de zoom de page ni de défilement) ; viewport sans zoom. Sur un écran de moins de 640 px, le nom se raccourcit et les
barres se resserrent ; les numéros des touches disparaissent au doigt. L'outil vérifie un téléphone (390 × 844) et une tablette (1 024 × 768) :
un toucher tire, pincer zoome, le HUD tient sans chevauchement.

## Mesures (v0.186.0, rendu logiciel du conteneur, 1 280 × 800)

v0.187.0, graine 7 : 46 bâtiments tirés et posés, 7 routes et chemins ; temps d'image ~140 à 160 ms au départ, ~180 ms tout dézoomé (le bourg plus grand). Avant (v0.186.0) : 28 bâtiments posés, 300 hommes ; 60 obus remplissent ~60 % de la jauge (282 pièces, l'outil la force ensuite) ;
un renfort entré à 20 s ; la Colère au carrefour : ~30 hommes tués, ~450 pièces tombées de plus, 3 bâtiments rasés, les trois régiments proches en
déroute. Temps d'image : ~100 à 120 ms au départ, ~120 à 140 ms tout dézoomé, champignon compris (à comparer d'une version à l'autre seulement).

### Les performances (v0.188.1 ; Jérôme, 6 déc. 2026 : « le proto rame trop, freeze, reset »)

`node outils/destruction-perf.mjs [--qualite N]` : le coût de chaque morceau de l'image (`window.__perfDestruction`, moyenne glissante, et
`max` : le pire depuis la lecture), les écarts entre deux images, triangles, appels, tas JS, dans un scénario fixe (repos à 2 px/m puis tout
dézoomé, 120 obus, le feu, la Colère, après). Le rendu logiciel du conteneur domine l'écart entre deux images (~120 à 200 ms) : on y compare
le temps JS et ses pics, d'une version à l'autre.

- **Le terrain réduit** : 1 200 × 900 m (1,08 million de cases, deux fois le jeu) → **860 × 650 m** (marges de 130 et 100 m au lieu de 300 et 225).
  Tout ce qui suit le terrain se divise par deux : triangles 205 000 → 105 000, simulation 3,7 → 2,4 ms par image (la grille des voisins de
  l'armée, l'eau, les coûts de marche), tas JS 157 → 116 Mo ; les pics : pire image 45 → 18 ms tout dézoomé, 64 → 34 ms sous 120 obus, 78 →
  26 ms après la Colère (le sol refait et son ombrage). Tout dézoomé, la vue reste sur le carré : `borner` laisse voir le faux terrain au bord.
- **La qualité qui s'adapte** (`QUALITE`) : après 4 s de jeu, si les images arrivent en moyenne à plus de 40 ms d'écart sur 3 s, la page coupe un
  niveau (1 : l'éclairage bas, sans ombre des nuages, sans repos vivant ni démarches ; 2 : sans ombres du relief, sans soldats articulés, le sol
  jamais au demi-mètre), le dit d'un mot, et ne remonte jamais. `?qualite=N` l'impose ; `__destruction.qualite`.
- **Le HUD** : le liseré du carré échantillonné tous les 25 m (84 projections par image au lieu de 210) ; les barres des régiments placées par
  `transform` (ni mise en page ni reflow à chaque image).

- **Le zoom** (v0.188.2 ; Jérôme : « ça rame encore sur mon MacBook Pro 13 2023 au zoom ») : un banc cran par cran
  (`__destruction.viseAu`, `__perfDestruction.max`) a montré deux choses.
  - **La visée gelait la page de près.** Elle remontait le rayon de la souris jusqu'à 40 m au-dessus du sol. À 16 px/m, la caméra n'est qu'à
    ~38 m du sol : le calcul divergeait, et la marche le long du rayon partait sur des kilomètres, jusqu'à 21 s pour une seule image. Le haut du
    rayon reste maintenant sous la caméra (60 % de sa hauteur), avec un garde-fou. La visée prend 0,1 ms à tous les zooms et touche toujours les
    murs.
  - **Chaque passage à 4 px/m réécrivait la texture fine du sol entière** (rendu3d.js, `reglerFinesse`) : 110 à 160 ms à chaque cran. Seules
    les rangées changées pendant qu'on était au mètre sont réécrites (`finRetard`) : 12 ms. Le jeu en profite aussi, à image identique
    (`rendu-empreinte`). Le premier passage reste plein (la texture naît), comme la première venue à 8 px/m (~120 ms, une fois).

- **Le zoom, encore** (v0.188.3 ; Jérôme : « quand on zoome, l'app se met à ramer »). Le JS ne grossit pas de près (3 à 6 ms par image à tous
  les crans) et l'image fait 588 × 368 pixels. Ce qui grossit, c'est l'envoi à la carte graphique : dès 4 px/m, le sol lit sa texture fine
  (1 720 × 2 600 texels, 18 Mo), que three.js renvoyait **entière** à chaque ombre ou cratère, plusieurs fois par seconde. rendu3d.js
  (`envoyerBande`) n'envoie plus que la bande des rangées réécrites, par `texSubImage2D` (three.js garde le premier envoi et tout envoi entier
  en attente). La texture au mètre suit le même chemin. Mesure (20 obus de 155 en 8 s sur le carrefour, octets passés à
  `texImage2D` / `texSubImage2D`) : de près, 29 → 6 Mo/s ; de loin, 14 → 6,5 Mo/s. Rendu identique (`rendu-empreinte`).

## Pièges

- **Une visée plus haute que la caméra** (v0.188.2) : de près, chercher un point du rayon à 40 m au-dessus du sol (plus haut que la caméra)
  faisait diverger le calcul ; 21 s pour une image. Toute hauteur de visée se borne à celle de la caméra.

- **Un terrain deux fois le jeu** (v0.185.0 à v0.188.0) : 300 m de bords autour du carré, que personne ne regardait, doublaient tout ce qui
  suit le terrain (dessin, mémoire, simulation) ; sur une machine modeste, la page gelait puis se rechargeait. 130 et 100 m suffisent.

- **Les champs cherchaient partout** (v0.188.0) : chaque point d'un champ essayé mesurait sa distance à tous les segments de route ; le bourg
  prenait 13 s à tirer. Une grille de 20 m des segments : ~0,3 s.
- **La visée à chaque image** (v0.187.0) : `viseAu` suit le rayon de l'écran par pas de 30 cm et demandait à chaque bâtiment si le point était
  dans une de ses pièces ; à 46 bâtiments, de près, l'image ne venait plus (la capture de l'outil attendait plus de deux minutes). Désormais la
  boîte du bâtiment d'abord.
- **L'heure figée bloquait le moral** (v0.186.0) : le moteur ne calcule le moral que quand `tickJour % 30 === 0` ; la page remettait `tickJour`
  à la même valeur à chaque pas, qui n'était pas un multiple de 30 : aucun régiment ne fuyait jamais. Désormais `tickJour` tourne sur une seconde
  à partir d'un multiple de 30 (l'heure ne bouge pas à l'œil) ; l'outil imprime les moraux après l'éclair.
- **Cadrer après la mise en page** : la page dimensionnait le canvas après avoir placé la vue ; selon le moment, `borner` (rendu3d.js) voyait un
  canvas qui n'avait pas sa taille, jugeait que la vue ne tenait pas dans le terrain et rapprochait la caméra jusqu'au zoom 5, ailleurs que sur le
  village (une ouverture sur deux, à peu près). Désormais : une image d'attente, `redimensionner()`, puis le cadrage ; l'outil le vérifie.

## Ce qu'on voit, ce qui reste à décider

- **Les bords noirs** : le bord `noir` du rendu (le terrain se fond dans `t` sur 60 m) ; la caméra (`borner`) ne laisse voir qu'une lisière
  au-delà du terrain, si bien que tout dézoomé on voit à peine le noir.
- **Peu de morts par obus** sur des hommes en ordre dispersé dans les rues. La jauge (450 points) n'est pas encore réglée sur une vraie partie.
- À venir si l'on continue : le flux des hommes qui attaquent ; la terreur comme ressource ; les sceaux ; un son.
