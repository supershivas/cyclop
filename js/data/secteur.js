// Les secteurs du front : trois cartes à choisir en début de partie (v0.29.0). Même taille, mêmes lignes (400 × 300 m, quatre lignes par camp) : ce qui change
// est le sol, l'eau et ce qui pousse. `resume` et `profil` (une coupe nord-sud du sol, de la 4e ligne d'en face à la nôtre, 0 bas, 1 haut) disent
// la carte au joueur ; `relief` est lu par creerTerrain (bosses et ondulation : des facteurs, `crete`, `nappe` : m de plus ou de moins sous le sol).
const ESSAI = {
    nom: 'Les labours',
    resume: 'Un champ plat et ouvert, quelques bosquets : le front tel qu\'on l\'imagine, sans un pli pour s\'abriter. La boue vient avec la pluie.',
    profil: Array(12).fill(0.5),
    relief: { bosses: 0, ondulation: 0, nappe: 0 },          // un terrain plat (Jérôme, v0.61.0)
    largeur: 400,           // cases de 1 m
    hauteur: 300,
    jours: { min: 10, max: 15 },   // la durée de la bataille, tirée de la graine (trois jours avant la v0.9.0)
    reserves: 4,            // régiments frais en réserve, par camp : la relève (v0.9.0)
    // la mission, tirée de la graine, jugée à la fin (v0.9.0)
    missions: ['tenir', 'prendre'],
    pluieAuMoins: 2,        // jours de pluie garantis dans la chaîne (la boue doit venir)
    arbres: 150,            // dans le secteur (les marges en ont autant, à surface égale ; 40 avant la v0.7.0, 70 avant la v0.8.0)
    bois: 3,                // des bois serrés (une trentaine d'arbres chacun), dans le secteur ; autant dans les marges, à surface égale
    haies: 5,               // des lignes de buissons, dans tout le terrain (v0.7.0)
    buissons: 160,          // des buissons épars, dans tout le terrain
    regiments: 8,           // par camp : un régiment par secteur de 50 m (Jérôme, v0.14.0 ; six avant, huit avant la v0.7.0)
    soldats: 750,           // par camp (huit régiments de 94) (la mesure en charge 4 000 : ?soldats=8000)
    ligne: { eux: 70, nous: 230 },   // rangée de cases où chaque camp se tient au départ (dans le secteur)
    // le terrain déborde du secteur : des marges sans régiments, pour que la vue reste toujours sur le
    // terrain, même tout dézoomée (Jérôme, v0.3.0). En perspective (30°, plongée de 54°), le zoom 1 d'une
    // image de 640 × 400 pixels voit ~790 × 610 m de sol : 400 + 2 × 220 = 840, 300 + 2 × 170 = 640.
    marges: { x: 220, y: 170 },
    // les tranchées (lot 1, v0.4.0) : quatre lignes par camp (rangées du secteur, la première d'abord),
    // en créneaux, des boyaux de l'une à l'autre ; 130 m de no man's land entre les premières lignes
    tranchees: {
      lignes: { nous: [215, 235, 256, 278], eux: [85, 65, 44, 22] },
      profondeur: 6,        // quarts : 1,5 m (à 2 m, on n'en sortirait qu'à force)
      parapet: 1,           // quart de terre jetée du côté de l'ennemi
      creneau: 1.5,         // m : les baies alternent de part et d'autre du tracé
      baie: 10,             // m : la longueur d'une baie
      troncon: 25,          // m : un tronçon, ce qui se prend et se perd
      boyaux: 4,            // par camp
      // au départ : les rangs de lignes où se tiennent les régiments (de gauche à droite, autant par rang)
      depart: [0, 1],       // la moitié des régiments en 1re ligne, la moitié en 2e (Jérôme, v0.17.0 ; les huit sur la 1re ligne en v0.14.0)
    },
};

// Le modèle d'une carte « from scratch » de l'atelier (v0.38.0) : un champ presque plat, sans arbre, haie ni buisson, les mêmes lignes de tranchées. Un modèle, pas un secteur : il n'est pas dans la liste des parties.
export const VIERGE = {
  ...ESSAI, nom: 'Nouvelle carte', resume: '', profil: Array(12).fill(0.5),
  relief: { bosses: 0, ondulation: 0.4, nappe: 0 }, pluieAuMoins: 0, arbres: 0, bois: 0, haies: 0, buissons: 0,
};

// Les bâtiments du champ (Jérôme, 4 déc. 2026 : « intègre des bâtiments sur quelques cartes, différents niveaux de destruction ») : la sorte, le centre (m, repère
// du secteur ; il glisse de ± 8 m selon la graine, et vers l'est s'il tombe sur une tranchée ou dans l'eau), `usure` : les coups reçus avant la bataille (0 : intact ;
// une maison est en ruine vers 10, rasée vers 25 ; une ferme ou une église encaisse deux à trois fois plus), `feu` : il brûle encore au premier matin.
// La règle : js/bati-bataille.js. Seulement sur quelques cartes : les autres n'en ont pas (`batis` absent).
const HAMEAU_LABOURS = [
  { s: 'maison', x: 115, y: 142, usure: 12 }, { s: 'maison', x: 148, y: 163, usure: 3 }, { s: 'maison', x: 178, y: 136, usure: 28 },
  { s: 'ferme', x: 300, y: 150, usure: 14 },
];
export const SECTEURS = {
  // les routes (v0.182.0, js/routes.js) : une route pavée du nord au sud, d'un bord du terrain à l'autre, à travers les lignes ; un chemin creux
  // (v0.182.1 : en contrebas, un abri) qui en part vers la ferme. Coordonnées du secteur (les marges sont au-delà de 0 et de la largeur, de la hauteur).
  essai: { ...ESSAI, batis: HAMEAU_LABOURS, routes: [
    { s: 'pavee', points: [[150, -170], [138, 60], [132, 150], [146, 240], [160, 470]] },
    { s: 'chemin', creux: true, points: [[134, 152], [220, 151], [284, 153]] },      // un chemin creux à travers le no man's land : on s'y abrite
  ] },
  // Une crête tenue par l'ennemi : il faut monter. Du relief, peu d'arbres, des haies, peu d'eau.
  crete: {
    ...ESSAI,
    nom: 'La crête',
    passe: 'ancien',      // le passé du secteur (v0.183.0, data/passe.js) : on s'y bat depuis longtemps
    objectif: { sorte: 'cote' },      // l'objectif (5 déc. 2026, js/objectifs.js) : le plus haut du no man's land
    resume: 'Une crête haute de 16 m court devant leurs lignes : ils la tiennent, il faut la monter. Des bosses fortes, des haies, peu de bois, un sol qui boit.',
    profil: [0.50, 0.78, 0.98, 0.84, 0.52, 0.34, 0.30, 0.26, 0.30, 0.24, 0.26, 0.22],
    relief: { bosses: 1.6, ondulation: 1.2, crete: { y: 62, hauteur: 16, largeur: 64 }, nappe: 0.8 },
    pluieAuMoins: 1, arbres: 60, bois: 2, haies: 9, buissons: 230,
    // une église au pied de la crête, un presbytère en ruine, une maison restée debout
    batis: [{ s: 'eglise', x: 205, y: 128, usure: 10 }, { s: 'maison', x: 245, y: 150, usure: 16 }, { s: 'maison', x: 75, y: 150, usure: 0 }],
    routes: [      // la route monte la crête en passant devant l'église ; un chemin mène à la maison de l'ouest
      { s: 'pavee', points: [[232, -170], [227, 40], [226, 140], [222, 300], [215, 470]] },
      { s: 'chemin', points: [[223, 168], [150, 172], [86, 160]] },
    ],
  },
  // Un fond de vallée : plat, la nappe affleure, la pluie noie vite les trous.
  marais: {
    ...ESSAI,
    nom: 'Le marais',
    resume: 'Un fond plat où la nappe affleure : des marais partout, de petits lacs, le moindre trou se remplit, la boue vient dès le deuxième jour. Peu de relief, des saules, des haies basses.',
    profil: [0.30, 0.28, 0.30, 0.27, 0.29, 0.28, 0.30, 0.27, 0.29, 0.28, 0.30, 0.28],
    relief: { bosses: 0.45, ondulation: 0.55, nappe: -1.4 },
    pluieAuMoins: 4, arbres: 90, bois: 1, haies: 3, buissons: 320,
    // beaucoup de marécages (dans le no man's land, derrière les lignes, sur les flancs) et de petits lacs (Jérôme, v0.61.0) ; l'eau reste à 20 m des tranchées (`validerSecteur`)
    objets: [
      { o: 'marecage', x: 60, y: 150, r: 28 }, { o: 'marecage', x: 170, y: 148, r: 24 }, { o: 'marecage', x: 270, y: 150, r: 30 }, { o: 'marecage', x: 350, y: 150, r: 22 },
      { o: 'marecage', x: 115, y: 160, r: 20 }, { o: 'marecage', x: 220, y: 162, r: 18 },
      { o: 'marecage', x: 80, y: 335, r: 30 }, { o: 'marecage', x: 320, y: 345, r: 28 }, { o: 'marecage', x: 200, y: -40, r: 30 }, { o: 'marecage', x: 60, y: -55, r: 26 }, { o: 'marecage', x: 340, y: -50, r: 24 },
      { o: 'lac', x: 30, y: 135, r: 12 }, { o: 'lac', x: 125, y: 127, r: 10 }, { o: 'lac', x: 205, y: 135, r: 11 }, { o: 'lac', x: 240, y: 175, r: 13 }, { o: 'lac', x: 330, y: 127, r: 11 }, { o: 'lac', x: 150, y: 183, r: 10 }, { o: 'lac', x: 380, y: 172, r: 12 },
    ],
  },
  // Des lignes qui épousent un coude du terrain (Jérôme, v0.109.0 : « les lignes peuvent être courbes, moins linéaires » ; « no man's land plus longs ou plus courts ») : la courbe de chaque camp est
  // une grande onde (`tranchees.courbe`, termes de `arcY`), en opposition de phase d'un camp à l'autre, plus une onde courte : le no man's land passe de ~70 m, où un poste de mitrailleuse couvre tout, à ~190 m, où l'on n'est sous le feu que de l'artillerie.
  meandres: {
    ...ESSAI,
    nom: 'Le méandre',
    resume: 'Les lignes suivent le coude d\'un ruisseau à sec : elles ondulent, et le no man\'s land s\'étrangle à 70 m au milieu avant de s\'ouvrir à 190 m sur les ailes. Les mitrailleuses y couvrent tout le goulet.',
    profil: [0.55, 0.50, 0.44, 0.40, 0.38, 0.36, 0.36, 0.38, 0.40, 0.44, 0.50, 0.55],
    relief: { bosses: 0.8, ondulation: 0.8, nappe: 0 },
    pluieAuMoins: 2, arbres: 110, bois: 3, haies: 6, buissons: 200,
    tranchees: {
      ...ESSAI.tranchees,
      courbe: {
        nous: [{ amp: 25, long: 400, dec: 0 }, { amp: 8, long: 150, dec: 20 }],
        eux: [{ amp: -25, long: 400, dec: 0 }, { amp: -6, long: 170, dec: 60 }],
      },
    },
  },
  // La contre-attaque éclair (Jérôme, v0.109.0, parmi les missions proposées) : notre ligne fait un saillant que l'ennemi vient de prendre (`contre` : de x0 à x1 m du bord ouest, un régiment d'en face y est
  // entré, le nôtre a reculé à la 3e ligne). Une seule journée : il faut reprendre tous les tronçons perdus avant la nuit (la mission `contre`, jugée par `juger`), ou la ligne est perdue.
  saillant: {
    ...ESSAI,
    nom: 'Le saillant',
    passe: 'ancien',
    resume: 'Notre ligne fait un saillant ; l\'ennemi vient de le prendre. Une journée pour reprendre les tranchées perdues, avant que leurs renforts n\'arrivent. Les lignes avancent en bosse vers l\'ennemi : le no man\'s land n\'y fait plus que 95 m.',
    profil: [0.50, 0.50, 0.50, 0.50, 0.52, 0.55, 0.55, 0.52, 0.50, 0.50, 0.50, 0.50],
    relief: { bosses: 0.6, ondulation: 0.7, nappe: 0 },
    jours: 1, joursFixes: true, missions: ['contre'], reserves: 2, pluieAuMoins: 0, arbres: 90, bois: 2, haies: 4, buissons: 150,
    contre: { x0: 100, x1: 200 },
    tranchees: {
      ...ESSAI.tranchees,
      courbe: { nous: [{ bosse: true, x: 150, l: 70, h: -34 }] },
    },
  },
  // Une grande carte (Jérôme, v0.110.0 : « cartes plus grandes », 800 × 500 au plus) : seize régiments par camp, un no man's land de 160 à 240 m (plus que les ~130 m ordinaires : on le traverse sous l'artillerie,
  // un poste de mitrailleuse de 80 m n'en couvre que le bord), des lignes qui ondulent à peine. Le camp se pose derrière le bord sud du secteur (`planDe`, camp.js) ; les noms de régiments passent à vingt.
  plaine: {
    ...ESSAI,
    nom: 'La grande plaine',
    resume: 'Un front de 800 m, seize régiments par camp et un no man\'s land de 160 à 240 m : on le traverse sous les obus, les mitrailleuses n\'en couvrent que les bords. Des lignes qui ondulent, de la place pour manœuvrer.',
    profil: [0.52, 0.50, 0.48, 0.46, 0.45, 0.44, 0.44, 0.45, 0.46, 0.48, 0.50, 0.52],
    relief: { bosses: 0.7, ondulation: 0.7, nappe: 0 },
    largeur: 800, hauteur: 500, regiments: 16, soldats: 1500, reserves: 6,      // (soldats : par camp, 94 par régiment comme ailleurs)
    objectif: { sorte: 'ferme' },      // l'objectif (5 déc. 2026) : la ferme au bout du village
    jours: { min: 10, max: 15 }, pluieAuMoins: 2, arbres: 400, bois: 8, haies: 14, buissons: 420,
    // un village au milieu du no man's land, du presque intact au rasé ; une maison brûle encore au premier matin
    batis: [
      { s: 'maison', x: 330, y: 232, usure: 2 }, { s: 'maison', x: 352, y: 268, usure: 9, feu: true }, { s: 'maison', x: 382, y: 236, usure: 18 },
      { s: 'eglise', x: 420, y: 262, usure: 20 }, { s: 'maison', x: 462, y: 232, usure: 30 }, { s: 'ferme', x: 520, y: 252, usure: 30 },
      { s: 'maison', x: 250, y: 255, usure: 6 },
    ],
    routes: [      // la grand-route traverse le village du nord au sud ; un chemin le long des maisons, vers la ferme
      { s: 'pavee', points: [[400, -170], [397, 120], [400, 250], [404, 380], [410, 670]] },
      { s: 'chemin', creux: true, points: [[402, 214], [470, 216], [540, 230]] },
    ],
    tranchees: {
      ...ESSAI.tranchees,
      lignes: { nous: [350, 371, 393, 416], eux: [150, 129, 107, 84] },
      boyaux: 8,
      courbe: {
        nous: [{ amp: 14, long: 520, dec: 0 }, { amp: 5, long: 190, dec: 30 }],
        eux: [{ amp: -14, long: 520, dec: 0 }, { amp: -5, long: 230, dec: 80 }],
      },
    },
  },
};
