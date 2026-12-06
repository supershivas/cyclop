// Le prototype « Destruction » (Jérôme, 5 déc. 2026 : « juste pour voir si le côté destruction est fun ») : on est le dieu de la guerre, on rase un
// bourg et sa garnison, à tirs infinis. Page à part : destruction.html (js/destruction.js) ; le jeu n'en sait rien.
// Coordonnées : en mètres, dans le carré central (0..400 × 0..300, le secteur) ; les marges l'entourent (un point peut y être).

// Le terrain : le carré central (le curseur n'en sort pas) au milieu de marges qui le doublent (Jérôme, 6 déc. 2026 : « augmenter l'aire de
// jeu » : le carré passe de 400 × 300 à 600 × 450 m). Le terrain fait 860 × 650 m (v0.188.1 : avec 300 et 225 m de bords, 1 200 × 900 m doublaient
// le coût du dessin, de la mémoire et de la simulation, et la page gelait : docs/chantiers/destruction.md, « Les performances »).
// Passé à `nouvelleBataille` par `taille` : rien de ce prototype n'entre dans SECTEURS (la liste des parties).
// `reserves` ne sert qu'à la place dans l'armée (sa capacité est fixée au départ) : les renforts y entrent.
export const TERRAIN_DESTRUCTION = {
  largeur: 600, hauteur: 450, marges: { x: 130, y: 100 },
  regiments: 3, soldats: 300,               // par camp : la garnison (trois régiments de 100) ; les nôtres sont ôtés au départ
  tranchees: null, missions: null, reserves: 10, jours: 1, joursFixes: true,
  relief: { bosses: 1.15, ondulation: 1.0, nappe: 0 },      // (0,5 et 0,6 avant la v0.188.0 : Jérôme, « plus de relief »)
  arbres: 110, bois: 1, haies: 6, buissons: 220,     // dans le carré ; les marges en ont autant à surface égale
  saison: 'ete',
};

// Le bourg, tiré de la graine (js/destruction-bourg.js ; Jérôme, 6 déc. : « rendre les chemins et les routes plus organiques (pas lignes
// droites) ; plus de maisons le long des routes, orientations plus organiques »). Distances en m.
export const BOURG = {
  // les deux routes pavées : des points de passage tous les `pas` m, une ondulation lente (`ample`, sur `onde` m) et une plus vive (`ample2`), un
  // bruit ; la grand-rue d'ouest en est à `yA` de la hauteur du carré, la route du nord au sud à `xB` de sa largeur ; échantillonnées tous les 6 m
  routes: { pas: 70, ample: 46, ample2: 16, onde: 170, bruit: 14, yA: 0.5, xB: 0.52, echantillon: 6 },
  // les chemins : ils partent d'une route pavée (0 la grand-rue, 1 l'autre) à `depuis` m du carrefour, d'un côté, et tournent en marchant
  // (`cheminTourne` rad au plus tous les `cheminPas` m) ; `rejoint` : il finit sur l'autre route (une boucle)
  chemins: [
    { route: 0, depuis: -190, cote: 1, longueur: 380 },
    { route: 0, depuis: 210, cote: -1, longueur: 380 },
    { route: 1, depuis: -150, cote: -1, longueur: 340 },
    { route: 1, depuis: 170, cote: 1, longueur: 360 },
    { route: 0, depuis: -95, cote: -1, longueur: 150, rejoint: 1 },
  ],
  cheminPas: 35, cheminTourne: 0.9,
  place: 26,                // m autour du carrefour : la place, sans maison
  bord: 14,                 // m : aucun bâtiment à moins de ça du bord du carré
  entre: 6.5,               // m entre deux boîtes de bâtiments, au moins (le moteur en veut 4, plus un mètre d'arrondi de chaque côté)
  // les maisons : un pas irrégulier le long de la route (m), la chance d'en poser une = pres − distance au carrefour / portee (au plus max) ;
  // `trottoir` m entre la chaussée et la façade, plus jusqu'à `recul` m ; `pignon` : la part des maisons pignon sur rue ; `travers` : en quarts de tour
  maisons: { pavee: { pas: [13, 20], pres: 1.7, portee: 270, max: 1 }, chemin: { pas: [15, 25], pres: 1.2, portee: 380, max: 0.8 },
    trottoir: 1.5, recul: 4, pignon: 0.25, travers: 0.12 },
  eglise: { recul: 16, decale: 30 },
  // le cimetière derrière l'église (Jérôme, 6 déc. : « des cimetières ») : demi-côtés `a` (le long de la route) et `b` ; à `derriere` m de plus que
  // l'église ; une tombe tous les `pas` m, un rang tous les `rang` m, `vides` : la part des places sans tombe ; une haie autour
  cimetiere: { a: 14, b: 10, derriere: 12, pas: 2.2, rang: 2.8, vides: 0.18 },
  // les champs (Jérôme, 6 déc. : « des champs ») : un essai tous les `pas` m le long des routes, entre `loin` m du carrefour ; demi-côtés `long`
  // (le long de la route) et `large` ; à `recul` m de la chaussée (derrière les maisons) ; `parts` : labour, pré (les vaches), le reste en chaume
  champs: { pas: 70, loin: [90, 560], long: [28, 55], large: [18, 34], recul: 26, max: 18, grille: 60, pres: 3, parts: { labour: 0.42, pre: 0.36 } },
  charrettes: { n: 12, pas: 45, part: 0.35 },      // au plus `n` charrettes au bord des routes, un essai tous les ~`pas` m, posée une fois sur trois
  fermes: { n: 3, loin: 120 },
  garnison: { ecart: 120 },  // m : deux régiments dans la grand-rue de part et d'autre du carrefour, le troisième sur la place
  postes: 45,               // m : un poste tous les 45 m le long des routes, dans le carré
};

// La campagne posée dans le terrain (js/destruction-campagne.js) : `sillon` m d'un sillon à l'autre (une rangée sur deux creusée d'un quart) ;
// `bande` m de chaume ; `arbresPre` : la part des arbres gardés dans un pré ; la haie d'un pré : un buisson tous les `pas` m, `trous` la part
// des places vides, une entrée large de 2 × `entree` m
export const CAMPAGNE = { sillon: 1, bande: 2, arbresPre: 0.35, haiePre: { pas: 1.6, trous: 0.3, entree: 4 } };

// Les vaches (Jérôme, 6 déc. 2026 : « des vaches » ; « vivantes ») : js/destruction-vaches.js (la règle) ; un troupeau par pré.
// `troupeau` vaches par pré (au plus) ; au calme elles broutent (`pas` m/s quand elles marchent, une fois sur `marche`) ; un coup à moins de
// `peur` m (la Colère : `peurColere`) les fait fuir à `fuite` m/s pendant `panique` s ; un obus les tue à `tue` × le rayon où il tue les hommes ;
// l'onde de la Colère les tue comme les hommes et les jette (`jet` m/s au plus). Le dessin : des boîtes, `couleurs` par robe.
export const VACHES = {
  troupeau: [5, 9], pas: 0.35, marche: 0.4, peur: 70, peurColere: 320, fuite: 5.5, panique: [5, 9], tue: 1.15, jet: 26,
  taille: { long: 2.1, haut: 0.85, large: 0.8, pattes: 0.7, tete: [0.55, 0.45, 0.42] },
  robes: [
    { corps: '#ece6d8', tache: '#1f1c1a', tete: '#ece6d8' },      // la pie noire
    { corps: '#8a4a2a', tache: '#ece6d8', tete: '#8a4a2a' },      // la pie rouge
    { corps: '#c9a46a', tache: '#c9a46a', tete: '#b8925a' },      // la blonde
    { corps: '#2a2522', tache: '#2a2522', tete: '#2a2522' },      // la noire
  ],
  pattes: '#3a302a', museau: '#d9a8a0', sang: '#6a1612',
};

// Les comportements de la garnison (js/destruction-garnison.js), lus toutes les `pas` s de jeu ; ses postes sont ceux du bourg (`postes`) : un
// poste couvre s'il a un bâtiment encore debout tout près
export const COMPORTEMENTS = {
  pas: 1,
  // sous le feu : un régiment qui a perdu au moins `part` de son effectif depuis `fenetre` s quitte la place pour le poste couvert le plus proche
  // (à `min` m au moins, `max` au plus), sauf s'il vient de bouger (`repos` s)
  abri: { fenetre: 4, part: 0.06, min: 25, max: 120, repos: 8 },
  couvert: { rayon: 22, debout: 0.5 },      // un poste couvre s'il a un bâtiment debout (plus de 50 % de ses pièces) à moins de 22 m
  ralliement: { forme: 'bloc' },            // un régiment rallié revient au poste libre le plus proche
  fuite: 140,                               // m : en déroute, il fuit à l'opposé du dernier coup, à cette distance au-delà du bord du carré
  // un régiment réduit au tiers rejoint le plus proche des siens (les deux restent : le moteur n'en fond pas deux en un)
  rejoindre: { part: 0.33, rayon: 120 },
};

// Les renforts (Jérôme : « des renforts ») : un régiment entre par une route, à `hors` m au-delà du bord du carré, toutes les `intervalle` s
// (plus vite quand la garnison est réduite), jusqu'à `max` régiments en vie ; il marche en colonne jusqu'au poste libre le plus loin des coups.
export const RENFORTS = {
  premier: 20, intervalle: 28, presse: 14, seuilPresse: 150, max: 8, effectif: 100, hors: 70, forme: 'colonne',
};      // (les entrées : où les routes pavées sortent du carré, `entrees` du bourg)

// Les puissances : un clic, un obus (sans recharge) ; touches 1, 2, 3.
export const PUISSANCES = [
  { touche: '1', nom: 'Pierre', cal: '75' },
  { touche: '2', nom: 'Poing', cal: '155' },
  { touche: '3', nom: 'Masse', cal: '220' },
];

// La Colère (Jérôme, 5 déc. : « l'extra se remplit avec la destruction ; il agit comme une mini explosion atomique : champignon, ondes,
// poussière ») : la règle dans js/destruction-colere.js, le dessin dans js/destruction-champignon.js.
export const COLERE = {
  touche: '4', nom: 'Colère',
  // la jauge : une pièce de bâtiment tombée vaut `piece`, un homme tué `homme`, une vache tuée `vache` (Jérôme, 6 déc. 2026 : « les vaches doivent
  // compter dans la jauge ») ; pleine à `seuil` points depuis la dernière ; ce qui tombe pendant
  // l'explosion (les `apres` premières secondes) ne la remplit pas
  piece: 1, homme: 5, vache: 5, seuil: 450, apres: 6,
  delai: 0.6,                                // s : du clic à l'éclair (le ciel se fend)
  // le cratère, un seul (Jérôme, 6 déc. : « un énorme cratère, pas plein de petits ») : `rayon` m ; `prof` quarts au centre (24 : 6 m, le plancher
  // des obus) ; une lèvre de `levre` quarts au plus, large de `levreLarge` × le rayon
  cratere: { rayon: 26, prof: 24, levre: 7, levreLarge: 0.45 },
  // l'onde de choc : elle part du point à `vitesse` m/s ; tue sur `mortel` m (chance `tue` au centre, nulle au bord, à la puissance `courbe`), jette
  // les corps ; abat les bâtiments sur `bati` m (au plus `coups` coups de 220 au centre) et met le feu (chance `feu`) ; allume les arbres sur `arbres` m
  onde: { vitesse: 90, portee: 220, mortel: 55, tue: 0.95, courbe: 1.3, bati: 75, coups: 9, feu: 0.5, arbres: 60 },
  // la terreur : la peur de chaque homme sur `peur` m ; le moral des régiments à moins de `moral` m tombe à `plancher` (la déroute)
  peur: 260, frayeur: 1, moral: 160, plancher: 0.12,
};

export const VOL = 0.3;                      // s : entre le clic et l'éclatement (presque tout de suite ; le moteur fait la gerbe et le cratère)
export const HEURE = 11;                     // le jour ne finit pas : l'heure reste figée (pas de nuit dans le prototype)
export const SECOUSSE = { '75': 0.004, '155': 0.009, '220': 0.016, colere: 0.06, duree: 0.35, dureeColere: 2.2 };     // rad : la vue tremble au coup (le dessin seulement)
export const RASE = 0.4;                     // un bâtiment compte pour rasé quand il lui reste moins de 40 % de ses pièces debout

// Le champignon (le dessin seulement, js/destruction-champignon.js) : des cubes, comme tout le reste. Durées en s, tailles en m.
// La qualité qui s'adapte (Jérôme, 6 déc. 2026 : « le proto rame trop, freeze, reset ») : après `chauffe` s de jeu, l'intervalle moyen entre deux
// images est mesuré sur `fenetre` s ; au-dessus de `lent` ms (moins de 25 images/s), la page descend d'un niveau (jamais elle ne remonte : la
// qualité ne clignote pas). `?qualite=N` impose un niveau. Chaque niveau garde les réglages du précédent et en coupe d'autres (rendu3d.js).
export const QUALITE = {
  chauffe: 4, fenetre: 3, lent: 40,
  niveaux: [
    {},
    { eclairage: 'bas', ombresNuages: false, reposVivant: false, demarches: false },
    { ombresRelief: false, articule: null, finesseDes: 99 },
  ],
};

export const CHAMPIGNON = {
  cubes: 1600,
  boule: { duree: 1.4, rayon: 20, n: 220 },                    // la boule de feu : elle gonfle, blanchit puis rougit
  colonne: { hauteur: 120, montee: 7, largeur: 9, n: 260 },     // le pied : il monte avec le chapeau
  chapeau: { rayon: 34, epaisseur: 16, n: 520, tour: 0.6 },     // le chapeau : un tore qui roule sur lui-même
  jupe: { rayon: 160, duree: 3, n: 360 },                       // la poussière soulevée par l'onde, au ras du sol
  debris: { n: 240, vitesse: 70 },                              // ce qui est jeté en l'air
  anneau: { rayon: 220, duree: 2.4 },                           // l'onde au sol : un anneau clair qui s'élargit
  vie: 10,                                                      // tout se dissipe en 10 s (16 avant la v0.188.0 : Jérôme, « réduire un peu »)
  eclair: 0.5,                                                  // s : le blanc de l'éclair sur tout l'écran
  couleurs: { blanc: '#fff6e0', jaune: '#ffd36a', orange: '#f08a2a', rouge: '#a83a1e', fumee: '#4a4038', poussiere: '#8a7a62', cendre: '#2a2420' },
};
