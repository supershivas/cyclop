# Des bâtiments sur le champ, des cartes qui se distinguent, un faux terrain qui prolonge le vrai

Proposition (4 déc. 2026), **rien n'est construit**. Jérôme : « les cartes sont trop similaires ; une manière de les
différencier : des bâtiments sur le champ de bataille (maisons, fermes, églises) destructibles de manière réaliste ».
Trois parties : (A) les bâtiments, (B) d'autres moyens de différencier les cartes, (C) le faux terrain.

À ne pas confondre : les **bâtiments du camp** (`data/batiments.js`, `rendu/camp-modeles.js`, dans la marge arrière,
indestructibles) restent ce qu'ils sont. Ici, ce sont les **bâtiments du champ** : un nouveau système, donc un module
à lui (garde-fou de `ROADMAP.md`).

**Décisions (Jérôme, 4 déc. 2026)** : (1) **la palette n'est plus limitée hors de l'interface de base** : les
bâtiments prennent leurs vraies couleurs (brique, tuile, ardoise, crépi) ; chaque couleur nouvelle passe encore par
`outils/lisibilite.mjs` ; (2) on commence par **le labo des bâtiments (B0)** ; (3) **pas de corvée de plus** : le génie
ne fortifie ni ne déblaie les maisons, les bâtiments servent de couvert, d'abri et d'observatoire tels quels.

---

## A. Les bâtiments du champ

**État (v0.178.0, 4 déc.)** : B0 au labo (`labo.html#bati-A` à `D`). La règle pure de B1 est déjà écrite pour le labo (`js/bati.js`, `test/bati.test.mjs`) : pièces, appuis, cascade, gravats qui **restent et s'usent** sous les coups suivants (Jérôme : « les débris doivent rester visibles, se détériorer au fur et à mesure »), rejouable par la liste des coups. Ajouté à la demande (Jérôme : « des chemins et/ou routes pavées ») : `js/routes.js` (route pavée, chemin de terre ; les trous arrachent, déchaussent et projettent les pavés). **Le feu (v0.178.1, Jérôme : « il y a des incendies à ajouter »)** : `bruler(b, dt)` de `js/bati.js` (pas fixes de 0,5 s : rejouable, testé à 1 s et à 1/64 s), nombres dans `FEU_BATI` de `data/bati.js` : un obus allume parfois ce qui brûle (plancher, charpente, meubles, foin, chaume, planches, colombage ; × la force du coup), le feu gagne les pièces voisines (plus vite vers le haut), ronge leurs points, une pièce rongée tombe (`cause` « feu ») et la cascade suit ; la pierre ne brûle pas, elle noircit (`suie`) ; les gravats de ce qui est tombé en flammes couvent 45 s (braises). Durées de labo : une maison brûle en deux à trois minutes ; l'église résiste (les bancs ne touchent pas la charpente). Dessin : le bois vers le charbon, la pierre vers la suie, par quarts ; les flammes et la fumée sont celles du feu des arbres du jeu (`rendu.feu`, une par case de 2,5 m, 36 au plus). **D'un bâtiment à l'autre et aux arbres (v0.178.2, Jérôme : « le feu passe d'un bâtiment à l'autre et aux arbres »)** : `chauffer(b, sources, dt)` de `js/bati.js` : les foyers des autres bâtiments et les arbres en flammes chauffent, à moins de `saut` (24 m) et en (1 − d/saut)² ; **une seule chance par bâtiment et par pas**, celle de sa pièce la plus exposée (sinon une grande maison, plus de pièces, prenait plus vite), et **au carré de la chaleur** (un début de feu ne porte pas, un brasier oui ; au premier réglage, linéaire et par pièce, tout le village de douze maisons prenait en 90 s, la voisine à 14 m en 10 s). Mesuré (Node, le village du sujet D, voisins à 13-15 m) : le feu gagne le village de proche en proche en deux à quatre minutes, et pas à chaque fois ; maison voisine à 6 m : ~30 s, à 12 m : ~50 s, une ferme en pierre résiste plus. Vers les arbres : un foyer allume un arbre à moins de 14 m (`FEU_BATI.arbres` ; le moteur : `rendu.allumerArbre`, puis le feu des arbres du jeu gagne les arbres voisins) ; les arbres en flammes (`rendu.feux()`, `arbre`) chauffent les bâtiments. Au labo, des vergers : trois à six arbres par bâtiment à 5-10 m de ses murs (l'arbre le plus proche était à 22 m).
**Firefox figé (v0.178.2, Jérôme)** : non reproduit (pas de Firefox dans l'environnement) ; cause mesurée dans Chromium en comptant les appels WebGL par image : chaque boîte d'une pièce qui tombe était un objet à part (barrage en blocs de 25 cm : 2 551 appels par image en médiane, 4 668 au pire) et chaque teinte (suie, charbon) un maillage de plus, recréé à chaque pas du feu. `monterBati` dessine maintenant trois lots par bâtiment, une couleur par instance (`instanceColor`) : debout et à terre, braises, ce qui tombe ; tampons réutilisés. **272 appels par image pendant le barrage** (le terrain du moteur en fait 264 au repos). À confirmer par Jérôme sur Firefox.
**En jeu (v0.179.0, Jérôme : « intègre des bâtiments sur quelques cartes, différents niveaux de destruction » ; « le feu touche les hommes dedans »)** : B2 et une part de B3 et B6. **Les places** : `batis` des secteurs (`data/secteur.js` : Les labours, un hameau de trois maisons et une ferme dans le no man's land ; La crête, une église, une maison en ruine, une maison intacte ; La grande plaine, un village de sept bâtiments, du presque intact au rasé, une maison qui brûle au premier matin ; pas sur les autres cartes ; les cartes tirées : voir plus bas, v0.180.0), recopié dans `etat.sol` au départ. **La règle** : `js/bati-bataille.js` (pur ; nombres : `BATIS_BATAILLE` de `data/bati.js`) : `poserBatis` (à chaque `monter` : graine du bâtiment tirée de celle de la bataille, ± 8 m de jeu, glisse vers l'est par 12 m s'il tombe sur une tranchée, un boyau, l'eau ou un pont ; arbres et buissons ôtés à 5 m des murs), `userBatis` (le niveau de destruction : `usure` coups de décor des mêmes règles (`user`), puis le feu qu'ils ont allumé brûle 60 s et s'éteint : du bois charbonné ; plus long, presque tout brûlait), `degatsBatis` (dans `tomber` : un obus éclate sur ce qu'il touche d'abord, `sommet`), `pasBatis` (toutes les 0,5 s : le feu, la chaleur d'un bâtiment à l'autre à moins de 40 m), `nuitBatis` (à l'aube : 30 min de feu sans les hommes, puis tout s'éteint). **Les hommes** : ce qui tombe écrase ceux qui sont dessous ou là où la pièce s'abat (cause `eboulement`, « sous un mur effondré » : chance 0,6 pour un mur, 0,8 pour une flèche, 0,45 pour un toit ou un plancher ; puis `frapper`, tué une fois sur deux, sinon blessé) ; **le feu touche les hommes dedans** : à chaque pas du feu, chaleur = somme de (1 − d/2,5 m) des pièces qui brûlent à moins de 4 m du sol, chance 0,1 × chaleur (au plus 0,45) d'être touché, tué une fois sur trois (cause `incendie`, « dans une maison en feu ») ; peur dans l'emprise d'un bâtiment en flammes. **La sauvegarde** (`VERSION` 43) : `batisEtat` de `photo` (par bâtiment, les pièces qui ont changé, les gravats, les compteurs des tirages) relu sur un bâtiment neuf ; test : relue au milieu d'un incendie et d'un bombardement, la même partie (`test/bati-bataille.test.mjs`). **Le dessin** : `js/rendu/batis-jeu.js` (dégâts en blocs de 50 cm, la variante B du labo ; la lumière des engins ; la chute jouée par l'événement `bati` ; les flammes des foyers, 40 au plus ; le feu gagne les arbres proches pour l'œil seulement). **Le survol** dit le bâtiment et son état (abîmée, en ruine, rasée, en flammes). **Pas fait** : le couvert (un mur n'arrête pas les balles), la marche (on traverse les murs), les caves-abris, l'observatoire du clocher, la règle des arbres en feu (les arbres brûlent pour l'œil).

**La chute en éclats, les cartes tirées (v0.180.0, Jérôme : « les parties détruites basculent puis disparaissent. Comment le rendre plus réaliste ? » ; choix : « éclats + poussière » ; « oui, sur les cartes tirées »)** : **(1) la chute** (`tomber` et `animer` de `js/rendu/bati.js`, au labo et en jeu) : une pièce bascule d'un bloc autour de son pied (un plancher, un meuble descendent) comme avant, puis **se brise en ses blocs**, qui se détachent l'un après l'autre (de 35 à 80 % du temps de bascule pour un mur), partent avec la vitesse qu'avait leur place dans la bascule, tournent et **se posent chacun sur un morceau du tas** que la pièce laisse (`boitesGravat` de son gravat : un chemin d'Hermite de la pose de départ à la pose du morceau, la rotation interpolée plus un tour qui s'annule à l'arrivée) ; **la fin de la chute est le tas, sans saut** (mesuré au labo : le volume dessiné ne bouge plus quand la chute finit ; avant, la pièce basculée disparaissait et le tas apparaissait). Les blocs de trop se posent près d'un morceau et s'y tassent (rapetissent en 0,45 s) ; les gros morceaux (le tas bas, plus de 0,25 m³) montent du sol du premier impact à la fin. **La poussière** : deux bouffées par pièce (au premier impact, puis au plus fort de la chute), `poussiere` d'`eclats.js` (sorte 11 : des bouffées d'os puis de brume, qui roulent au ras du sol, s'étalent et retombent en 3,5 à 6,5 s ; `monterBati(…, { poussiere })`, `rendu.poussiere` pour le labo). Le dessin seulement : les nombres viennent du hachage du numéro de la pièce, aucune règle ne change. **(2) les cartes tirées** (`tirerBatis` de `generateur.js`, `GENERATEUR.batis` de `data/generateur.js`) : **6 cartes sur 10** ont un hameau (3 à 5 maisons, 45 %), une ferme isolée (35 %) ou une église et 1 à 3 maisons (20 %), dans le no man's land (rangées 118 à 182), à 16 m au moins de l'eau (fleuve, lac, marécage), l'usure de chacun de 0 à 30 coups, une fois sur huit une maison qui brûle au premier matin ; **un générateur à part** (`fork('batis')`) : le reste de la carte d'une graine ne change pas. Donc aussi dans les parties de l'édition itch. Test : « les cartes tirées » (`test/bati-bataille.test.mjs`, 24 graines : ni tranchée, ni pont, ni eau sous un bâtiment ; les trois sortes ; des niveaux différents).
À décider pour le jeu : le feu gagne-t-il les hommes ?
À trancher : le style de dégâts (A, B ou C).

### A1. Ce sur quoi on s'appuie (ce qui existe déjà)

| Besoin | Déjà dans le jeu | Ce qu'on en reprend |
|---|---|---|
| Un ouvrage qui perd des points sous les obus, refait par le rejeu | les ponts (`abimerPont`, `PONTS_PV`, `PONTS_DEGATS` ; « refaits par le rejeu des impacts, rien de plus n'est sauvegardé ») | **le même principe** : l'état d'un bâtiment = graine + impacts rejoués ; la sauvegarde ne grossit pas |
| Des ruines dessinées depuis le vrai modèle | `ruine` de `rendu/ponts.js` (le modèle entier, coupé par des plans) | les ruines d'un bâtiment sont ses pièces restées debout, pas un modèle à part |
| Une case couverte | `terrain.toit` (les toits de bois des tranchées : le dessin et le tir le lisent) | une case sous un plancher ou une voûte de cave est couverte |
| La terre jetée | `levreJetee` de `cratere.js`, le `diff` du terrain | **les gravats** sont de la terre jetée : le sol monte, il ralentit, il couvre |
| Des coûts de marche | `champs.js` | un mur debout = un mur ; une porte, une fenêtre basse, une brèche = un passage |
| Le feu | les flammes (v0.139.0, `rendu/flammes.js`) | charpente, chaume, grange de foin brûlent |
| Un tirage stable par objet | `hash2(x, y, graine)` partout | chaque bâtiment est tiré de `hash2(id, graine)` : même graine, même village, au jeu à deux aussi |

### A2. Le modèle : un bâtiment est fait de **pièces**

Un bâtiment n'est ni un bloc ni des voxels de 10 cm : c'est une liste de **pièces** d'une taille qui tient dans la
grille du jeu (1 m, quarts de 25 cm).

- **Pan de mur** : 1 m de large × la hauteur d'un étage (2,5 à 3 m) × l'épaisseur du matériau (pierre 50 cm, brique
  35, torchis 20, planches 5). Il porte : rien, une fenêtre, une porte, une porte cochère (2 pans), un soupirail.
- **Chaînage / pilier d'angle** : un pan plus solide aux coins ; c'est souvent ce qui reste debout (l'image classique
  du pignon seul).
- **Plancher** : une dalle de 1 × 1 m par étage (bois sur solives ; voûte de pierre pour une cave ou une église).
- **Pan de toit** : 1 m le long du faîtage × un versant (tuiles, ardoise, chaume, tôle), sur une **ferme** de charpente
  tous les 3 à 4 m.
- **Cheminée, clocher, lucarne** : des pièces à part, qui tombent d'un bloc.
- **Mobilier** : des objets posés sur un plancher, sans rôle de structure (voir A4).

Ordre de grandeur : une maison de village de 10 × 7 m à un étage ≈ 70 pans de mur, 70 dalles, 40 pans de toit, 15 à 30
meubles, soit **~200 pièces** ; une église ≈ 600 ; une ferme à cour ≈ 800. Un village de 20 bâtiments ≈ 6 000 pièces :
dessinées en **instances** (un `InstancedMesh` par sorte de pièce et par état), c'est l'ordre des 8 000 soldats, pas
au-delà. À mesurer avant tout (`scripts/mesure.mjs`).

**Pourquoi des pans et pas des voxels** : en voxels de 25 cm, une maison fait 20 000 cubes ; le rendu logiciel du
conteneur et la sauvegarde rejouée ne le tiennent pas. Les pans de 1 m suffisent pour l'image que l'on voit à 4 à 16
px/m ; **le détail du dégât est dans le dessin du pan**, pas dans la logique (A3).

### A3. La destruction « réaliste » : solidité, appuis, effondrement, gravats

Logique pure, testée dans Node (`js/bati.js`, données `js/data/bati.js`) :

1. **Le coup** : un obus (le même `impact` que le terrain) ôte des points aux pièces dans son rayon, selon le calibre
   (75 : peu, 155 : beaucoup, 220 : tout), la distance, et la **résistance du matériau** (planches < torchis < brique <
   pierre < béton). Un tir de fusil ne fait rien ; une mitrailleuse écorne (dessin seulement) ; un char qui force
   abat les pans qu'il touche (comme il fait céder un pont).
2. **Quatre états par pan** : intact, **ébréché** (le crépi tombe, la brique se voit), **troué** (un trou à travers :
   on y tire, on y voit), **effondré** (la pièce part en gravats). Chaque état a ses variantes de dessin tirées du
   hachage de la pièce : deux pans troués ne se ressemblent pas.
3. **Les appuis** : chaque pièce sait ce qui la porte (un pan d'étage : le pan du dessous ; une dalle : deux murs
   ou des solives ; une ferme : deux murs ; un pan de toit : deux fermes). Après chaque coup, une passe tombe tout ce
   qui n'est plus porté, **en cascade** : un pan de rez-de-chaussée crevé emporte le pan d'étage au-dessus, deux
   murs perdus emportent la ferme, la ferme emporte ses pans de toit, le toit crève le plancher s'il pèse assez.
   C'est ce qui rend la ruine crédible : **ce qui reste debout est ce qui était porté** (le pignon, les angles, le mur
   de refend, la cave voûtée).
4. **Les gravats** : une pièce effondrée jette son volume en terre (`diff`) au pied du mur, du côté où elle tombe
   (opposé au souffle). Les décombres font une **pente praticable**, lente, et un couvert ; à terme, un tas de pierres
   et de poutres dans la boue, comme le reste du champ.
5. **Le feu** : chaume, charpente, grange de foin, mobilier de bois prennent sous un obus (chance par matériau, plus
   forte par temps sec), brûlent quelques heures de jeu, la fumée monte (les flammes et la fumée existent) ; le feu
   ronge les planchers et les fermes, donc fait tomber le toit sans obus de plus.
6. **Le rejeu** : rien de plus dans la sauvegarde que les impacts déjà écrits ; `etapesRejouer` refait les dégâts,
   comme pour les ponts. Le test « relue au milieu » doit tenir. Le feu suit le générateur de la bataille (`fork`).

Côté dessin (`js/rendu/bati.js`) : une pièce qui tombe bascule en 0,6 à 1,5 s (comme l'arbre abattu, le temps du
dessin, aucun hasard), un nuage de poussière (la fumée existante, couleur brume), puis le tas de gravats du sol la
remplace. Le toit parti, **on voit l'intérieur d'en haut** : les planchers, les meubles renversés ; c'est la caméra
plongeante du jeu qui en fait un spectacle.

### A4. Ce que les bâtiments changent pour le joueur

- **Couvert** : un homme derrière un pan intact n'est pas visé ; derrière un pan troué, il tire par l'ouverture, à
  moitié couvert ; dans les gravats, couvert comme dans un trou d'obus.
- **Abri** : une cave voûtée est un abri (cases couvertes, comme les toits de bois) : les hommes y tiennent sous le
  barrage, jusqu'à ce que la voûte cède (un 220 dessus).
- **Observation** : un clocher, un moulin, un château d'eau voient loin ; un camp qui tient un observatoire debout
  règle mieux son artillerie (dispersion réduite dans un rayon). Le clocher est donc **la première cible** de l'autre
  camp : sa chute est un moment (« le clocher de … est tombé », au carnet et au papier de la nuit).
- **Point d'appui** : une ferme à cour fermée tenue par une mitrailleuse est un fortin ; la prendre est une mission
  (la « ferme fortifiée » des particularités de la campagne, `DESIGN.md`).
- **Marche** : les murs bloquent (`champs.js`), les portes et les brèches passent ; un village intact canalise, un
  village en ruines se traverse lentement partout.
- **Le pillage des largages** : une cave ou une église peut cacher un objet (une variante des largages), pour
  donner une raison d'y aller.

### A5. Le plan d'intégration, par lots

Chaque lot se livre seul ; le labo pour le visuel, le moteur vérifié dans les deux éditions (ROADMAP, garde-fous).

| Lot | Contenu | Où | Vérification |
|---|---|---|---|
| **B0. Le labo** | un sujet « Bâtiments du champ » : le générateur (A6) dessine une maison, une ferme, une église à la graine qu'on choisit ; un bouton « obus » (75/155/220) au clic ; trois variantes de dessin des dégâts côte à côte. **Rien en jeu.** | `js/labo-bati.js` | Jérôme choisit le rendu |
| **B1. La règle** | `js/bati.js` (pur) : génération des pièces, `abimerBati(B, impact)`, appuis et cascade, gravats dans `diff`, rejeu ; `data/bati.js` (matériaux, points, calibres) | logique | `test/bati.test.mjs` : même graine même village ; cascade (un pan d'angle crevé fait tomber le toit) ; relue au milieu = même ruine ; rien ne bouge sans impact |
| **B2. En jeu, sans effet sur les hommes** | un hameau dans 2 secteurs (`objets: [{ o: 'bati', … }]` de `data/secteur.js`), dessiné, détruit par les obus ; arbres et tranchées écartés de l'emprise (comme `terrainsDeBase`) | `rendu/bati.js`, `terrain.js` | `rendu-empreinte` (images nouvelles), `scripts/mesure.mjs` (8 000 soldats + village), `fumee` |
| **B3. Les hommes** | couvert, marche (murs, portes, brèches), caves-abris, gravats | `army.js`, `champs.js` | `armee.test`, `bataille.test` ; mesure : pertes d'une attaque sur un village contre en plaine |
| **B4. Le sens** | observatoires, ferme fortifiée (mission), clocher au carnet et au papier de la nuit, bulle de survol (nom, solidité, comme les ponts) | `bataille.js`, `hud/` | `fumee`, `fumee-itch` |
| **B5. Le générateur** | villages tirés dans `generateur.js` (un bourg sur une route, des fermes isolées, une église sur la hauteur) ; « ville en ruines » du carrefour de la campagne | `generateur.js`, `data/generateur.js` | 3 000 graines : jamais de bâtiment sur une tranchée, ni à moins de 20 m de l'eau |
| **B6. Le feu** | incendies (pas de corvée de génie : décision du 4 déc.) | `bati.js`, `rendu/flammes.js` | rejeu du feu, `rendu-empreinte` |

`VERSION` de bataille.js monte en B1 (les sauvegardes d'avant peuvent casser : exception du `CLAUDE.md`).

**La palette** (décision du 4 déc.) : brique, tuile, ardoise et crépi dans leurs couleurs, déclarées dans `palette.js`
(une table à part des matériaux), chacune mesurée avec `outils/lisibilite.mjs` contre la boue et les deux camps.

### A6. Que chaque bâtiment soit différent : une grammaire tirée de la graine

Un bâtiment = une **sorte** (A7) + des paramètres tirés de `hash2(id, graine, k)` dans les fourchettes de sa sorte
(données, pas de code par bâtiment). Les étages de la grammaire, dans l'ordre :

1. **Le plan** : rectangle, en L, en U, cour fermée (ferme), avec ou sans appentis, annexe, porche ; longueur et
   profondeur en mètres entiers ; **orienté sur la route ou la rue** quand il y en a une (pignon ou long pan sur rue,
   par région).
2. **Les niveaux** : cave (voûtée ou non, soupirail), rez-de-chaussée, 0 à 2 étages, comble ; hauteur sous plafond.
3. **Le matériau** : pierre de taille, moellons crépis, brique, torchis à colombages (le pan de bois se dessine), planches
   (granges, baraques), béton (blockhaus) ; un **soubassement** et des **chaînes d'angle** d'un autre matériau.
4. **La façade** : un rythme de **travées** (3 à 7), la porte au milieu ou de côté, une porte cochère, des fenêtres
   alignées ou non, une **imposte**, des **volets** (fermés, ouverts, un battant arraché, absents), un **œil-de-bœuf**,
   une enseigne peinte (café, épicerie : un mot du lexique), un banc, un tas de fagots contre le mur.
5. **Le toit** : deux pans, croupes, demi-croupes, mansarde, appentis ; pente (30° à 55° selon le matériau) ; tuiles,
   ardoise, chaume, tôle ondulée ; **lucarnes** (0 à 3), **cheminées** (1 à 3, sur pignon ou sur faîtage),
   girouette, **coq** du clocher.
6. **L'intérieur** : une **distribution** en pièces (cuisine, salle, chambres, étable, grenier) tirée selon la sorte ;
   chaque pièce reçoit son **mobilier** dans une liste de la donnée : table, chaises, buffet, poêle, lit, armoire,
   horloge, crucifix, tonneaux, charrette, râteliers, bottes de foin, comptoir et tables du café, bancs et autel de
   l'église, pupitres de l'école ; posés le long des murs sans couvrir une porte (règle simple et testée).
7. **L'usure d'avant la bataille** : un secteur qui a déjà vu la guerre (selon la carte, ou le jour où on y entre en
   campagne) commence avec des pans déjà ébréchés, un toit déjà crevé, une façade tombée, des meubles dehors :
   **les mêmes règles appliquées à des impacts de décor** tirés de la graine (pas de modèle « ruine » à part).
8. **Les abords** : un mur de clôture, une haie, un puits, un tas de fumier, un verger, un potager, une croix, un
   chien de garde mort ; tirés comme les buissons (`objets.js`).

Tout est **donnée** (`data/bati.js` : les sortes, leurs fourchettes, leurs meubles) ; le code ne connaît pas les noms
(section 12). Un bâtiment peut aussi être **dessiné à la main à l'atelier** (posé comme un arbre : sorte + graine +
orientation), comme les objets des secteurs aujourd'hui.

### A7. La liste des bâtiments proposés (Nord-Est de la France, 1914-18)

| Sorte | Taille | Ce qu'elle apporte au jeu |
|---|---|---|
| Maison de village (longère, rez + comble) | 10–16 × 6–8 m | le grain du village ; cave-abri |
| Maison de bourg (un ou deux étages, sur rue) | 7–10 × 8–10 m | des rues, des fenêtres d'étage pour tirer |
| Ferme à cour fermée (logis, grange, étable, porche) | 30–45 × 25–40 m | **le fortin** : une mission « prendre la ferme » |
| Grange isolée, hangar | 15–25 × 8–12 m | brûle (foin) ; un abri contre la vue, pas contre les obus |
| Église et clocher | 25–40 × 12–18 m, clocher 20–35 m | **l'observatoire** ; la chute du clocher est un moment ; voûtes ; cimetière autour |
| Chapelle, calvaire | 5–8 m ; une croix | repère, petit couvert |
| Mairie-école (avec préau) | 15–20 × 9 m | une grande salle, un drapeau |
| Café-estaminet | 9 × 8 m | une enseigne, un comptoir ; QG d'un régiment (idée) |
| Moulin à vent | tour 6 m de diamètre, 12 m | observatoire, ailes qui tournent puis qui tombent |
| Moulin à eau / lavoir | sur un ruisseau | lie les bâtiments aux eaux (`eaux.js`) |
| Gare de campagne et quai, maison de garde-barrière | 12–20 m | va avec une voie ferrée (B ci-dessous) |
| Sucrerie, brasserie (cheminée de brique 25–35 m) | 40–60 m | un repère qu'on voit de partout ; un grand champ de ruines |
| Château ou manoir, son parc et son mur | 25–30 m + parc | QG, caves profondes, mur d'enceinte à brèches |
| Fort (casemates enterrées, fossé) | 80–150 m | une carte entière autour (cf. B) |
| Blockhaus de béton | 5–8 m | presque indestructible, sauf au 220 ; en face surtout |
| Poste de secours (dans une cave, un drapeau à croix) | — | lien avec l'hôpital et les blessés |
| Ruines anciennes (abbaye, murs) | — | du couvert sans toit dès le premier jour |

Pour le lot B2, trois suffisent : **maison de village, ferme à cour, église**.

---

## B. D'autres moyens de différencier les cartes

Classés du moins cher (données dans `data/secteur.js` et `generateur.js`) au plus cher.

1. **Des régions, pas seulement des secteurs** : un jeu de paramètres par région qui tire tout le reste : Flandres
   (plat, nappe haute, saules, polders, fermes de brique, moulins), Artois (crassiers, corons, puits de mine), Somme
   (craie, champs ouverts, villages groupés, bois en bosquets), Champagne (craie blanche, sapins plantés, pas d'eau),
   Argonne (forêt dense, ravins), Verdun (côtes, forts, bois rasés), Vosges (montagne, neige tôt, sapins, rochers).
   **Le sol de craie** est la différence la plus forte à l'œil : des trous blancs dans la boue (un ton de la palette :
   os `o`, ou un mélange os–brume).
2. **Des routes et des chemins** (**en jeu v0.182.0, la règle en v0.182.1** : plus vite sur la route, le chemin creux qui abrite ; `docs/domaines/bataille.md`, « Les routes et les chemins ») : une route pavée bordée de platanes (les arbres alignés se lisent de loin), un chemin
   creux (un fossé naturel qui sert de tranchée), un carrefour ; ils orientent les villages (A6) et la marche (un peu
   plus rapide sur route). Les « routes » sont dans les « non fait » du générateur.
3. **Les cultures** : champs de blé, de betteraves, prairies, vergers, vignes (Champagne), houblonnières (Flandres) ;
   un parcellaire (bandes de 20 à 60 m, des tons qui changent de l'un à l'autre) que les obus effacent jour après
   jour : **on voit la campagne mourir**. Selon la saison (blé haut en été, labours en automne).
4. **Une voie ferrée** (talus, ballast, gare, wagons renversés) ou une **voie de 60** (wagonnets de ravitaillement
   derrière nos lignes) : une ligne droite qui coupe la carte, un remblai qui couvre.
5. **Un canal** avec écluse et chemin de halage (droit, à berges hautes : l'inverse d'un fleuve), et **l'inondation
   tendue** (l'Yser : une plaine noyée qu'on ne traverse que sur des digues).
6. **Le passé du secteur** (fait, v0.183.0 : cratères d'avant herbus, tranchées abandonnées, arbres fauchés ; puis les barbelés rouillés et les tombes, v0.184.0) : un secteur « ancien » commence déjà labouré (champ de cratères de décor tiré de la
   graine), avec d'anciennes tranchées abandonnées, des réseaux de barbelés rouillés, des tombes ; un secteur « neuf »
   commence vert et intact. **Le même terrain, deux histoires** : c'est la différenciation la plus forte et la moins
   chère (les impacts de décor existent déjà pour l'écran titre).
7. **Le dessous** : des carrières et des creutes (Chemin des Dames : des abris immenses sous le plateau), des
   entonnoirs de mines (Les Éparges, la Boisselle : des cratères de 30 à 50 m pré-creusés, et la guerre des mines comme
   caprice ou mission).
8. **Des repères de l'horizon** (fait, v0.184.2 : les saucisses, le village et son clocher, la sucrerie, le crassier ; pas le fort, `rendu/reperes.js`) : une saucisse (ballon captif) de chaque côté, la cheminée d'une sucrerie, un clocher,
   un crassier, un fort sur la hauteur : on reconnaît la carte à sa silhouette (voir C5).
9. **Le nom** (en partie, v0.184.1 : le nom du lieu selon ce que la carte porte, les bâtiments nommés ; reste la carte d'état-major) : chaque carte tirée a un nom de lieu (« Bois de … », « Ferme de la … », « Cote 304 ») tiré de
   `data/noms.js`, une **carte d'état-major** au premier matin (les courbes, le village, l'église : le briefing),
   et les bâtiments ont un nom (« la ferme Navarin ») dans la bulle, comme les ponts.
10. **Une asymétrie forte** : l'un tient la hauteur, l'autre le village ; un fleuve derrière une seule ligne ; un front
    en coude (le saillant existe). Une carte = **une question tactique** dite en une phrase dans son résumé.
11. **L'objectif posé dans le terrain** : un fort, une cote, une ferme, un pont, un observatoire à prendre ou tenir ;
    la mission tire sa cible des bâtiments (A4). **Fait (v0.185.0)** : la cote, la ferme, l'observatoire (`js/objectifs.js`, `bataille.md`) ; le pont écarté, le fort pas fait.

Recommandation : **6 (le passé du secteur) et 2 (routes)** avec les bâtiments, puis 1 (régions) qui les assemble.

---

## C. Mieux intégrer le faux terrain au terrain jouable

**Aujourd'hui** (`rendu3d.js`, bord `faux-ciel`) : le terrain réel fait 840 × 640 m (le secteur et ses marges, en
cases de 1 m, avec relief, arbres, eau) ; au-delà, un **plan immense et plat**, de plaques couleur du sol, posé juste
sous le terrain, qui se perd dans la couleur du ciel. Ce qui se voit : une **marche** au bord (le relief s'arrête net
sur un sol plat), **plus d'arbres, plus de cratères, plus d'eau**, une couleur uniforme, et une ligne où le jeu finit.

Propositions, de la moins chère à la plus chère :

1. **Le relief continue** : le faux terrain devient une grille grossière (cases de 4 m près du bord, 16 m plus loin, en
   anneaux) dont la hauteur est **le même bruit** que le terrain (`bruit` de `terrain.js`, mêmes échelles, même graine),
   lissé. Sur une bande de 20 à 40 m le long du bord, le vrai terrain et le faux se **fondent** (le bord du vrai
   terrain recolle exactement à la première rangée du faux) : plus de marche. Les collines et montagnes du générateur,
   tirées hors du secteur, continuent pour de vrai.
2. **Le sol continue** : même nuanceur que le sol (grain, verdure, saison, humidité moyenne, ombre des nuages, voile
   de nuit), lisant une texture basse résolution des états moyens ; les cultures (B3) et les routes (B2) s'y
   prolongent.
3. **La végétation continue** : des bois en masses (un volume par bois, pas par arbre), des arbres isolés en impostures
   d'une boîte, des haies en bandes ; tirés de la même graine que ceux des marges, avec la même densité près du bord.
4. **L'eau continue** : un fleuve, un canal, une côte qui sortent du terrain se prolongent dans le faux terrain (un
   ruban plat) ; aujourd'hui le fleuve dépasse de 320 m puis s'arrête.
5. **La guerre continue** : la ligne de front ne s'arrête pas au bord. Les **tranchées des secteurs voisins**
   (dessinées en sillons simples, sans hommes ou avec des points), des **cratères de décor** de plus en plus denses
   vers le no man's land, des **lueurs d'obus et des fusées au loin** la nuit, des fumées de jour, le grondement (le
   son existe). C'est la promesse « destruction, folie, immersion » : on n'est qu'un secteur d'un front de 700 km.
6. **L'horizon** : une bande de silhouettes (collines, clochers, la cheminée de la sucrerie, une saucisse) peinte sur
   le ciel (`rendu/ciel.js`), tirée de la région ; la brume monte avec la distance **et baisse avec la hauteur**
   (un fond de vallée noyé, des crêtes qui en sortent) au lieu d'un fondu fixe à 500 m.
7. **La limite dite par le monde** : la frontière des ordres (le bord du secteur) se lit dans le terrain plutôt que par
   une coupure : piquets de secteur, une route de ravitaillement, un boyau de liaison ; et quand un ordre vise dehors,
   la zone se voile un instant (la règle existe : « les ordres n'y vont pas »).
8. **Les marges vivent** : convois sur les routes de l'arrière, batteries de décor qui tirent (lueurs de départ), un
   village de cantonnement, des ambulances ; elles existent déjà en partie avec le camp.

Mesure à tenir : le faux terrain doit coûter peu (une grille de ~20 000 triangles en anneaux, une seule géométrie
refaite au changement de carte) ; `scripts/mesure.mjs` au zoom 1 (tout dézoomé, là où on le voit le plus) avant et
après. Recommandation : **1 + 2 + 5** d'abord (le relief qui continue, le sol qui continue, le front qui continue),
au labo (sujet « Le bord de la carte », qui existe), puis en jeu.

### Au labo (v0.181.0, Jérôme, 4 déc. : « le bord de la carte », C1 + C2 + C5)

Sujet `bord` de la famille Terrain et engins (`vuesDuBord` de `js/labo.js`, le secteur de la crête), trois variantes :
**A** le bord d'aujourd'hui (`faux-ciel`), **B** le relief et le sol continuent (`relief`), **C** et le front continue
(`front`). **En jeu depuis la v0.181.1** (Jérôme, 4 déc. : « C : relief + front ») : `main.js` et l'atelier de terrain posent `front` ; les sept images `z1` de `test/rendu.json` réécrites (seules à voir au-delà du bord). La caméra : hors du terrain, `sousCamera` lit aussi le relief tiré (+0,5 m) ; mesuré sur 800 vues (deux secteurs, 4 zooms, 4 inclinaisons, 5 directions, 5 points hors du terrain) : au moins 3,6 m au-dessus du sol. Le vide des marges reste (non tranché).

- **Le relief** : `T.reliefLoin(i, j)` de `terrain.js` (m, coordonnées du terrain, valable dehors) refait le relief tiré
  (`naturel` : le bruit de la graine, la crête du secteur) et ses retouches (`formesEn` de `formes.js`, la même formule que
  `appliquerFormes` en un point) ; dedans, il rend la `base` à 0,5 m près hors de l'eau (test « le relief tiré hors du
  terrain »). Sans l'eau, les tranchées ni les cratères.
- **La grille** : `grilleFaux` de `rendu/faux-terrain.js` (logique pure) : lignes à 16 m le long du terrain, 4 m jusqu'à
  64 m du bord, 16 m jusqu'à 320, 240 m jusqu'à 3 km ; aucune case sous le terrain ; collée à 0,8 m sous le bord du champ
  (`hauteurVueM` de la case la plus proche ; ses parois descendent au socle et cachent la couture), elle rejoint le
  relief tiré en 40 m. **17 780 sommets, 30 788 triangles** pour 840 × 640 (×1,15 sur les ~200 000 du labo tout dézoomé ;
  une fois par bataille). L'eau : une case du bord en eau profonde continue à son niveau, un lac qui déborde du terrain
  aussi, et les fleuves qui sortent (`fleuvesSortants`) creusent leur lit au niveau de leur sortie (`dansRiviere`, le
  même tracé que le nuanceur).
- **Le nuanceur** (`fauxRelief` de `rendu/shaders.js`) : les plaques et les saisons de `fauxMat`, un ombrage doux selon
  la pente (×0,72 à ×1,08, la lumière du nord-ouest), l'eau (`aEau` et les méandres), la brume à 500 m.
- **Le front** : à l'est et à l'ouest seulement, chaque ligne de `B.lignes` suit son propre tracé au-delà du bord
  (`ligneY` lu dans une texture flottante d'un échantillon tous les 2 m, de −1 500 à W + 1 500) ; une traverse tous les
  10 m, un boyau tous les ~70 m ; des cratères peints, denses dans le no man's land, de plus en plus rares jusqu'à
  1 400 m. **Limite** : les lignes reprennent au bord du terrain ; dans les marges (220 m), il n'y a pas de tranchée :
  un vide entre le bout des nôtres et celles des voisins. Pas encore : les lueurs d'obus la nuit, les fumées.
- Vu de l'ouest au-delà du bord (la vue « Le bord, de dehors ») : A montre le champ posé comme une dalle (sa paroi),
  B le relief qui continue sans marche.

---

## Ordre proposé

1. **B0** : le labo des bâtiments (choisi par Jérôme le 4 déc.).
2. **C1–C2** au labo puis en jeu (petit, très visible, sans risque pour les règles).
3. **B1 → B3** (la règle, le jeu sans effet, puis les hommes), avec **B.6** (le passé du secteur) qui réutilise les
   impacts de décor pour l'usure des bâtiments.
4. **B4–B5**, puis les routes, les régions, le front qui continue (C5).
