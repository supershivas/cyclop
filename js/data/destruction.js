// Le prototype « Destruction » (Jérôme, 5 déc. 2026 : « juste pour voir si le côté destruction est fun ») : on est le dieu de la guerre, on rase un
// village et sa garnison, à tirs infinis. Page à part : destruction.html (js/destruction.js) ; le jeu n'en sait rien.
// Coordonnées du village : en mètres, dans le carré central (0..400 × 0..300, le secteur) ; les marges l'entourent.

// Le terrain : le carré central (le secteur, la taille habituelle : le curseur n'en sort pas) au milieu de marges qui le triplent de chaque côté
// (Jérôme : « 1 200 × 900 m »). Passé à `nouvelleBataille` par `taille` : rien de ce prototype n'entre dans SECTEURS (la liste des parties).
export const TERRAIN_DESTRUCTION = {
  largeur: 400, hauteur: 300, marges: { x: 400, y: 300 },
  regiments: 3, soldats: 300,               // par camp : la garnison (trois régiments de 100) ; les nôtres sont ôtés au départ
  tranchees: null, missions: null, reserves: 0, jours: 1, joursFixes: true,
  relief: { bosses: 0.5, ondulation: 0.6, nappe: 0 },
  arbres: 60, bois: 1, haies: 4, buissons: 120,      // dans le carré ; les marges en ont autant à surface égale (× 9 en tout)
  saison: 'ete',
};

// Le village : treize maisons le long de la grand-rue, l'église au nord de la place, deux fermes aux bouts. Intact (usure 0). Chaque bâtiment glisse
// de ± 8 m selon la graine (`BATIS_BATAILLE.jeu`) : les façades restent à plus de 4 m de la chaussée (rue à y = 150, maisons à 22 m de son axe).
export const VILLAGE = [
  { s: 'eglise', x: 200, y: 120 },
  { s: 'maison', x: 92, y: 128 }, { s: 'maison', x: 120, y: 128 }, { s: 'maison', x: 148, y: 128 },
  { s: 'maison', x: 252, y: 128 }, { s: 'maison', x: 280, y: 128 }, { s: 'maison', x: 308, y: 128 },
  { s: 'maison', x: 110, y: 172 }, { s: 'maison', x: 138, y: 172 }, { s: 'maison', x: 166, y: 172 },
  { s: 'maison', x: 234, y: 172 }, { s: 'maison', x: 262, y: 172 }, { s: 'maison', x: 290, y: 172 }, { s: 'maison', x: 318, y: 172 },
  { s: 'ferme', x: 48, y: 110 }, { s: 'ferme', x: 352, y: 196 },
].map(P => ({ usure: 0, ...P }));

// Les chemins (les routes du moteur, js/routes.js : la chaussée, ses pavés, les platanes, les trous des obus) : en coordonnées du carré ; un point peut
// être dans les marges. La grand-rue traverse tout le terrain d'ouest en est.
export const CHEMINS = [
  { s: 'pavee', points: [[-390, 152], [10, 150], [200, 151], [390, 151], [790, 149]] },
  { s: 'chemin', points: [[200, 152], [198, 230], [196, 298]] },          // vers le sud, entre les maisons, par la place
  { s: 'chemin', points: [[336, 148], [346, 80], [356, 4]] },             // vers le nord-est, après la dernière maison
];

// La garnison : le centre de chaque régiment (dans les rues, sur la place) et sa largeur de rang (m) ; en déroute, elle fuit vers le nord, hors du carré
export const GARNISON = {
  places: [{ x: 120, y: 150, cols: 20 }, { x: 200, y: 158, cols: 14 }, { x: 280, y: 150, cols: 20 }],
  fuite: { x: 200, y: -110 },
};

// Les puissances : un clic, un obus (sans recharge) ; touches 1, 2, 3. La quatrième se charge, puis part au clic : une salve concentrée de gros obus
// (Jérôme : le coup géant viendra plus tard).
export const PUISSANCES = [
  { touche: '1', nom: 'Pierre', cal: '75' },
  { touche: '2', nom: 'Poing', cal: '155' },
  { touche: '3', nom: 'Masse', cal: '220' },
];
export const EXTRA = { touche: '4', nom: 'Colère', cal: '220', charge: 20, obus: 10, rayon: 16, duree: 1.2 };
export const VOL = 0.3;                      // s : entre le clic et l'éclatement (presque tout de suite ; le moteur fait la gerbe et le cratère)
export const HEURE = 11;                     // le jour ne finit pas : l'heure reste figée (pas de nuit dans le prototype)
export const SECOUSSE = { '75': 0.004, '155': 0.009, '220': 0.016, duree: 0.35 };     // rad : la vue tremble au coup (le dessin seulement)
export const RASE = 0.4;                     // un bâtiment compte pour rasé quand il lui reste moins de 40 % de ses pièces debout
