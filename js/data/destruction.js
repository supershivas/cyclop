// Le prototype « Destruction » (Jérôme, 5 déc. 2026 : « juste pour voir si le côté destruction est fun ») : on est le dieu de la guerre, on rase un
// bourg et sa garnison, à tirs infinis. Page à part : destruction.html (js/destruction.js) ; le jeu n'en sait rien.
// Coordonnées : en mètres, dans le carré central (0..400 × 0..300, le secteur) ; les marges l'entourent (un point peut y être).

// Le terrain : le carré central (le secteur, la taille habituelle : le curseur n'en sort pas) au milieu de marges qui le triplent de chaque côté
// (Jérôme : « 1 200 × 900 m »). Passé à `nouvelleBataille` par `taille` : rien de ce prototype n'entre dans SECTEURS (la liste des parties).
// `reserves` ne sert qu'à la place dans l'armée (sa capacité est fixée au départ) : les renforts y entrent.
export const TERRAIN_DESTRUCTION = {
  largeur: 400, hauteur: 300, marges: { x: 400, y: 300 },
  regiments: 3, soldats: 300,               // par camp : la garnison (trois régiments de 100) ; les nôtres sont ôtés au départ
  tranchees: null, missions: null, reserves: 10, jours: 1, joursFixes: true,
  relief: { bosses: 0.5, ondulation: 0.6, nappe: 0 },
  arbres: 60, bois: 1, haies: 4, buissons: 120,      // dans le carré ; les marges en ont autant à surface égale (× 9 en tout)
  saison: 'ete',
};

// Le bourg (Jérôme, 5 déc. : « plus de routes et de bâtiments ») : un carrefour de deux routes pavées, la grand-rue (y = 150) et la route du nord au
// sud (x = 230) ; l'église au coin nord-ouest du carrefour ; des maisons le long des deux routes ; trois fermes au bout des chemins. Intact (usure 0).
// Chaque bâtiment glisse de ± 8 m selon la graine (`BATIS_BATAILLE.jeu`) : les façades restent à plus de 4 m des chaussées (maisons à 22 m de l'axe).
const M = (x, y) => ({ s: 'maison', x, y });
export const VILLAGE = [
  { s: 'eglise', x: 190, y: 118 },
  // la grand-rue, côté nord, puis côté sud (le carrefour laissé libre)
  M(60, 128), M(88, 128), M(116, 128), M(144, 128), M(280, 128), M(308, 128), M(336, 128),
  M(70, 172), M(98, 172), M(126, 172), M(154, 172), M(290, 172), M(318, 172), M(346, 172),
  // la route du nord au sud, de part et d'autre
  M(208, 72), M(208, 42), M(252, 95), M(252, 65), M(252, 35),
  M(208, 205), M(208, 235), M(252, 205), M(252, 235), M(252, 265),
  { s: 'ferme', x: 60, y: 228 }, { s: 'ferme', x: 345, y: 58 }, { s: 'ferme', x: 120, y: 40 },
].map(P => ({ usure: 0, ...P }));

// Les routes et les chemins (les routes du moteur, js/routes.js : la chaussée, ses pavés, les platanes, les trous des obus)
export const CHEMINS = [
  { s: 'pavee', points: [[-390, 152], [10, 150], [230, 151], [390, 151], [790, 149]] },      // la grand-rue, d'un bord du terrain à l'autre
  { s: 'pavee', points: [[231, -290], [230, 0], [230, 151], [229, 300], [231, 590]] },      // la route du nord au sud
  { s: 'chemin', points: [[20, 152], [18, 230], [10, 300], [-40, 420]] },                   // vers la ferme du sud-ouest
  { s: 'chemin', points: [[385, 148], [388, 60], [392, 0], [420, -120]] },                  // vers la ferme du nord-est
  { s: 'chemin', points: [[40, 148], [30, 90], [60, 50], [70, -100]] },                    // vers le nord-ouest, à l'ouest de la ferme du nord
];

// La garnison : le centre de chaque régiment au départ (dans les rues, au carrefour) et sa largeur de rang (m)
export const GARNISON = {
  places: [{ x: 110, y: 150, cols: 20 }, { x: 230, y: 160, cols: 12 }, { x: 320, y: 150, cols: 20 }],
};

// Les postes : où un régiment se met à couvert (au pied d'un bâtiment encore debout) ou se poste en arrivant (Jérôme : « des comportements pour les
// soldats ») ; un poste dont les bâtiments voisins sont rasés ne couvre plus.
export const POSTES = [
  [74, 150], [130, 150], [175, 150], [200, 145], [262, 150], [300, 150], [340, 150],
  [230, 100], [230, 60], [230, 210], [230, 250], [60, 205], [345, 85], [120, 70],
];

// Les comportements de la garnison (js/destruction-garnison.js), lus toutes les `pas` s de jeu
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
  entrees: [{ x: 0, y: 151, sens: [-1, 0] }, { x: 400, y: 151, sens: [1, 0] }, { x: 230, y: 300, sens: [0, 1] }, { x: 230, y: 0, sens: [0, -1] }],
};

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
  // la jauge : une pièce de bâtiment tombée vaut `piece`, un homme tué `homme` ; pleine à `seuil` points depuis la dernière ; ce qui tombe pendant
  // l'explosion (les `apres` premières secondes) ne la remplit pas
  piece: 1, homme: 5, seuil: 450, apres: 6,
  delai: 0.6,                                // s : du clic à l'éclair (le ciel se fend)
  // le cratère : des obus de 220 tombés ensemble, en anneaux autour du point (rayon m, nombre)
  cratere: [[0, 3], [6, 6], [12, 10], [18, 12]],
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
export const CHAMPIGNON = {
  cubes: 1600,
  boule: { duree: 1.4, rayon: 20, n: 220 },                    // la boule de feu : elle gonfle, blanchit puis rougit
  colonne: { hauteur: 120, montee: 7, largeur: 9, n: 260 },     // le pied : il monte avec le chapeau
  chapeau: { rayon: 34, epaisseur: 16, n: 520, tour: 0.6 },     // le chapeau : un tore qui roule sur lui-même
  jupe: { rayon: 160, duree: 3, n: 360 },                       // la poussière soulevée par l'onde, au ras du sol
  debris: { n: 240, vitesse: 70 },                              // ce qui est jeté en l'air
  anneau: { rayon: 220, duree: 2.4 },                           // l'onde au sol : un anneau clair qui s'élargit
  vie: 16,                                                      // tout se dissipe en 16 s
  eclair: 0.5,                                                  // s : le blanc de l'éclair sur tout l'écran
  couleurs: { blanc: '#fff6e0', jaune: '#ffd36a', orange: '#f08a2a', rouge: '#a83a1e', fumee: '#4a4038', poussiere: '#8a7a62', cendre: '#2a2420' },
};
