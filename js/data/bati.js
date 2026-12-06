// Les bâtiments du champ (proposition du 4 déc. 2026, docs/chantiers/batiments-et-cartes.md ; au labo seulement, sujet « Les bâtiments du champ ») :
// les matériaux, les sortes et leurs fourchettes, les dégâts des obus. Des propositions, non mesurées pour le jeu. La règle : js/bati.js.

// pv : la solidité d'une pièce de ce matériau ; ep : l'épaisseur d'un mur (m) ; couleur : la face ; dessous : ce qu'on voit quand elle s'écaille (couleurs de COULEURS_BATI)
export const MATERIAUX = {
  pierre:    { pv: 260, ep: 0.55, couleur: 'pierre', dessous: 'pierreSombre', nom: 'pierre de taille' },
  moellon:   { pv: 210, ep: 0.5, couleur: 'crepi', dessous: 'moellon', nom: 'moellons crépis' },
  brique:    { pv: 170, ep: 0.35, couleur: 'brique', dessous: 'briqueSombre', nom: 'brique' },
  colombage: { pv: 95, ep: 0.22, couleur: 'torchis', dessous: 'boisClair', pans: 'bois', nom: 'colombages et torchis' },
  planches:  { pv: 55, ep: 0.1, couleur: 'planche', dessous: 'plancheGrise', nom: 'planches' },
  beton:     { pv: 900, ep: 0.8, couleur: 'beton', dessous: 'pierreSombre', nom: 'béton' },
  tuile:     { pv: 30, ep: 0.12, couleur: 'tuile', dessous: 'tuileSombre', nom: 'tuiles' },
  ardoise:   { pv: 34, ep: 0.1, couleur: 'ardoise', dessous: 'ardoiseClaire', nom: 'ardoise' },
  chaume:    { pv: 45, ep: 0.35, couleur: 'chaume', dessous: 'chaumeSombre', nom: 'chaume' },
  charpente: { pv: 90, couleur: 'bois' },
  plancher:  { pv: 75, ep: 0.2, couleur: 'plancher' },
  meuble:    { pv: 25 },
  cheminee:  { pv: 200 },
};

// Un obus : rayon (m) où il abîme encore, dégâts au point d'éclatement ; au-delà, la perte décroît en (1 − d/r)^1,5. Un 75 crève un toit et troue
// un mur, un 155 abat les pans touchés et ce qu'ils portent, un 220 éventre la maison.
export const DEGATS_BATI = { '75': { r: 3.2, d: 130 }, '155': { r: 5.5, d: 320 }, '220': { r: 8, d: 560 } };

// Les gravats s'usent sous les coups suivants (Jérôme, 4 déc. : « les débris doivent rester visibles, se détériorer au fur et à mesure des destructions ») :
// un obus à moins de `portee` × son rayon ajoute de l'usure (par calibre, au centre) et pousse le tas de `pousse` m au plus ; usé, un tas se brise
// en morceaux plus petits et plus nombreux, s'étale et s'aplatit ; un pan couché se casse dès `casse`.
export const USURE_GRAVATS = { '75': 0.6, '155': 1.2, '220': 2, portee: 1.3, pousse: 1.4, casse: 0.6 };

// les états d'une pièce selon la part de pv qui lui reste : intact, ébréché, troué (0 : effondré)
export const SEUILS_BATI = { ebreche: 0.8, troue: 0.45 };

// Les meubles : leur encombrement (l × h × p, m) ; le dessin est dans rendu/bati.js
export const MEUBLES = {
  table: [1.6, 0.8, 0.9], chaise: [0.45, 0.95, 0.45], buffet: [1.4, 1.9, 0.5], armoire: [1.2, 2.0, 0.6], lit: [1.95, 1.0, 1.4], poele: [0.6, 0.8, 0.6],
  horloge: [0.45, 2.0, 0.35], coffre: [0.9, 0.5, 0.5], tonneau: [0.65, 0.9, 0.65], foin: [1.0, 1.0, 1.0], charrette: [2.4, 1.3, 1.4], mangeoire: [3.0, 0.6, 0.6],
  banc: [2.6, 0.9, 0.45], autel: [2.4, 1.2, 1.6], chaire: [1.1, 2.2, 1.1], cloche: [1.1, 1.2, 1.1], etabli: [2.0, 0.9, 0.7], comptoir: [3.0, 1.1, 0.6],
};

// Les sortes. Fourchettes [min, max] tirées de la graine ; un tableau de chaînes : un choix. `plan` dit comment les corps s'assemblent (bati.js).
export const SORTES_BATI = {
  maison: {
    nom: 'Maison de village', plan: 'simple',
    L: [8, 15], P: [6, 8], etages: [1, 2], hEtage: [2.6, 3.0], pente: [0.6, 0.9], debord: [0.25, 0.5],
    mats: ['moellon', 'moellon', 'brique', 'colombage', 'pierre'], toits: ['tuile', 'tuile', 'ardoise', 'chaume'],
    travees: [3, 5], volets: ['ouverts', 'ouverts', 'fermes', 'arraches', 'aucun'], cheminees: [1, 2], lucarnes: [0, 2], appentis: 0.45, chainage: 0.5, soubassement: 0.6,
    meubles: { bas: ['table', 'chaise', 'chaise', 'chaise', 'buffet', 'poele', 'horloge', 'coffre'], haut: ['lit', 'lit', 'armoire', 'coffre', 'chaise'] },
  },
  ferme: {
    nom: 'Ferme à cour fermée', plan: 'cour',
    cour: [16, 26], profondeur: [16, 24],
    logis: { P: [6, 8], etages: [1, 2], hEtage: [2.7, 3.0], mats: ['moellon', 'brique', 'pierre'], toits: ['tuile', 'ardoise'] },
    grange: { P: [8, 11], hEtage: [4.5, 5.5], mats: ['brique', 'planches', 'colombage', 'moellon'], toits: ['tuile', 'chaume', 'ardoise'] },
    etable: { P: [5, 7], hEtage: [2.6, 3.0], mats: ['brique', 'colombage', 'moellon'], toits: ['tuile', 'chaume'] },
    pente: [0.6, 0.85], debord: [0.25, 0.45], volets: ['ouverts', 'fermes', 'arraches'], murCour: [2.0, 2.6],
    meubles: { logis: ['table', 'chaise', 'chaise', 'buffet', 'poele', 'horloge', 'coffre'], haut: ['lit', 'armoire', 'lit'], grange: ['foin', 'foin', 'foin', 'foin', 'charrette', 'tonneau', 'tonneau'], etable: ['mangeoire', 'foin', 'tonneau'] },
  },
  // une charrette laissée dehors (prototype « Destruction », Jérôme, 6 déc. 2026 : « des charrettes ») ; chargée de foin une fois sur deux
  charrette: { nom: 'Charrette', plan: 'objet', objet: 'charrette', L: 3, P: 2, avec: { meuble: 'foin', part: 0.5 } },
  eglise: {
    nom: 'Église de village', plan: 'eglise',
    L: [15, 22], P: [8, 11], hNef: [7, 9], pente: [0.85, 1.0], debord: [0.3, 0.5], mats: ['pierre', 'pierre', 'moellon', 'brique'], toits: ['ardoise', 'ardoise', 'tuile'],
    choeur: { L: [4, 7], retrait: [1, 2] }, clocher: { cote: [4, 6], niveaux: [4, 6], hNiveau: [3.2, 3.8], fleche: [6, 11] },
    meubles: { nef: ['banc'], choeur: ['autel', 'chaire'] },
  },
};

// Le feu (Jérôme, 4 déc. : « il y a des incendies à ajouter »). Un obus allume parfois ce qui brûle ; le feu ronge la pièce, gagne ses voisines
// (plus vite vers le haut), noircit la pierre autour ; une pièce rongée tombe, et ce qu'elle portait avec elle ; ses gravats couvent un moment.
// Des durées de labo, en secondes (un vrai incendie dure des heures) : une maison de bois brûle en deux à trois minutes.
export const FEU_BATI = {
  pas: 0.5,                                                     // la règle avance par pas fixes (rejouable : même dt cumulé, mêmes pas)
  // ce qui brûle, et combien (0 : rien) ; les murs de pierre ne brûlent pas, ils noircissent (`suie`)
  combustible: { plancher: 1, charpente: 1.1, meuble: 1, foin: 2.2, chaume: 1.6, planches: 1.2, colombage: 0.6, tuile: 0, ardoise: 0 },
  allumage: { '75': 0.18, '155': 0.3, '220': 0.42 },           // la chance qu'un coup allume une pièce qui brûle (× combustible × la force du coup)
  duree: { meuble: 35, plancher: 70, ferme: 85, toit: 45, mur: 90, pignon: 90, lucarne: 45, fleche: 80, autre: 60 },
  tenue: 0.8,                                                   // une pièce tombe quand elle a brûlé 80 % de sa durée
  gagne: 0.016,                                                 // par seconde et par voisine qui brûle (× son combustible)
  monte: 2.2,                                                   // vers le haut, le feu gagne plus vite
  portee: 0.7,                                                  // deux pièces se touchent si leurs centres sont à moins de r + r' + portee
  suie: 0.05,                                                   // la pierre qui touche une pièce en feu noircit de tant par seconde
  braises: 45,                                                  // les gravats de ce qui a brûlé couvent (s)
  // d'un bâtiment à l'autre, et vers les arbres (Jérôme, 4 déc. : « le feu passe d'un bâtiment à l'autre et aux arbres ») : la chaleur et les
  // brandons d'un foyer allument, à moins de `saut` m, ce qui brûle chez le voisin ; la chance décroît en (1 − d / saut)², par seconde
  saut: 24, sautGagne: 0.004,
  arbres: { portee: 14, gagne: 0.03 },                          // un foyer allume un arbre à moins de 14 m (par seconde, × (1 − d / portee)²)
};

// ─── Les bâtiments dans la bataille (Jérôme, 4 déc. : « intègre des bâtiments sur quelques cartes, différents niveaux de destruction » ;
// « le feu touche les hommes dedans ») ; la règle : js/bati-bataille.js. Les placements sont dans les secteurs (`batis` de data/secteur.js).
export const BATIS_BATAILLE = {
  jeu: 16,                    // m : un bâtiment glisse de ± jeu/2 autour de sa place, selon la graine de la bataille (deux parties ne se ressemblent pas)
  degage: 5,                  // m autour des murs : ni arbre ni buisson (à 3 m, la couronne d'un arbre couvrait la façade)
  decale: 12,                 // m : la place tombe sur une tranchée, dans l'eau ou sur une route : le bâtiment glisse à l'est, à l'ouest, par pas de 12 m (9 essais, au plus près d'abord), sinon il n'est pas posé
  // les hommes sous ce qui tombe (`eboulement`) : la chance d'être touché, par sorte de pièce (le reste : `autre`) ; marge : m autour de la pièce
  eboulement: { mur: 0.6, pignon: 0.6, cheminee: 0.6, fleche: 0.8, toit: 0.45, plancher: 0.45, ferme: 0.35, lucarne: 0.3, meuble: 0, autre: 0.3, marge: 0.4 },
  // le feu touche les hommes dedans : à chaque pas du feu (0,5 s), chaque homme à moins de `portee` m d'une pièce qui brûle (à moins de `haut` m du sol)
  // reçoit de la chaleur (1 au pied de la pièce, 0 à la portée) ; il est touché avec la chance `chance` × chaleur (au plus `max`), blessé ou tué
  // (`gravite`) ; ceux qui sont dans l'emprise d'un bâtiment en flammes ont peur (`peur`)
  incendie: { portee: 2.5, haut: 4, chance: 0.1, max: 0.45, gravite: 0.35, peur: 0.05 },
  nuit: 1800,                 // s de feu que la nuit fait passer (les tas qui couvent s'éteignent au matin)
  passe: 60,                  // s du feu qu'a allumé l'usure d'avant la bataille, avant qu'on l'éteigne (un peu de bois charbonné ; plus long, presque tout brûlait)
  chaleur: 40,                // m : au-delà, un bâtiment en flammes ne chauffe pas son voisin (le saut lui-même : FEU_BATI.saut)
};
