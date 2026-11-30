// La campagne en arbre de l'édition itch (Jérôme, 24 nov. ; lot 5, 30 nov. : la carte à étages, la longueur choisie, trois boss sur l'existant,
// les galons en difficulté qui monte). La règle est dans js/campagne-arbre.js ; ici, les nombres et les noms. Tout ce qui change une partie
// passe par un levier qui existe déjà dans le moteur (l'effectif d'en face, le rythme de son IA, sa posture, ses chars, un caprice imposé,
// la saison, l'eau du terrain, ce qui est coupé) : aucune mécanique neuve. Les nombres sont des PROPOSITIONS, à régler d'après la mesure.

// La longueur, choisie au départ (Jérôme, 30 nov.) : les rangs joués. La première campagne est courte d'office.
export const LONGUEURS = {
  courte: { rangs: [1, 2, 5] },
  longue: { rangs: [1, 2, 3, 4, 5] },
};
export const LONGUEUR_DEFAUT = 'courte';

// Les rangs (DESIGN.md, « La campagne ») : la taille (nos régiments, les leurs, 94 hommes chacun ; la carte reste de 400 × 300, le générateur
// ne fait que celle-là), les jours (tirés de la graine entre les deux), les secteurs offerts à l'étage, le rapport de forces et le rythme d'en face.
// `elite` : l'adversaire spécial du rang 3 ; `etrange` : la partie étrange du rang 4 ; `boss` : le dernier étage.
export const RANGS = {
  1: { regiments: 2, jours: [1, 2], noeuds: [1, 1], forces: 1.2, ia: 1.3, mission: 'tenir', saison: 'ete' },      // (l'arrivée : l'été, ni hiver ni particularité de saison)
  2: { regiments: 3, jours: [2, 3], noeuds: [2, 3], forces: 1, ia: 1 },
  3: { regiments: 4, jours: [3, 3], noeuds: [2, 3], forces: 0.95, ia: 0.9, elite: true },
  4: { regiments: 5, jours: [2, 4], noeuds: [2, 3], forces: 0.9, ia: 0.85, etrange: true },
  5: { regiments: 8, jours: [4, 5], noeuds: [1, 1], forces: 0.85, ia: 0.8, boss: true },
};
export const HOMMES_PAR_REGIMENT = 94;
export const MISSIONS_ARBRE = ['tenir', 'prendre'];

// Les mécaniques, dans un ordre tiré à la création : la partie 1 n'en a aucune (l'infanterie et le 75), chaque étage suivant en ajoute une,
// le boss les a toutes. Une mécanique coupée : ses ordres (les deux camps), ses caprices, ses objets parachutés et ses cartes du soir.
export const MECANIQUES = {
  chars:  { calibres: ['char'], caprices: ['charsPerdus'], categories: ['char'], cartes: ['ftMatin', 'moteur', 'charsFous'], iaChars: true },
  avions: { calibres: ['avion'], caprices: ['as', 'zeppelin'], categories: ['avion'], cartes: ['escadrille', 'as', 'zeppelin'] },
  gaz:    { caprices: ['gaz'] },
  mines:  { caprices: ['mine'], cartes: ['mine'] },
  nuit:   { caprices: ['eclipse'] },               // la nuit en plein jour (l'éclipse)
  eau:    { sansEau: true },                       // fleuves, lacs et marécages du terrain généré
  gros:   { calibres: ['155', '220'] },            // le 155 et le 220 (la partie 1 n'a que le 75)
};
// Le 155 et le 220 arrivent à la partie 2 quel que soit l'ordre tiré : seules les six autres se tirent.
export const MECANIQUES_TIREES = ['chars', 'avions', 'gaz', 'mines', 'nuit', 'eau'];
export const MECANIQUES_TOUJOURS = { 1: [], 2: ['gros'] };      // (au-delà du rang 2, `gros` reste ouverte)

// Les particularités (une par secteur, cachée jusqu'au premier matin) : un caprice imposé au jour 1, une saison, ou le terrain.
export const PARTICULARITES = [
  { id: 'as', caprice: 'as', meca: 'avions' },
  { id: 'zeppelin', caprice: 'zeppelin', meca: 'avions' },
  { id: 'heros', caprice: 'heros' },
  { id: 'caisses', caprice: 'pluieCaisses' },
  { id: 'obus', caprice: 'obusPerdus' },
  { id: 'ordre', caprice: 'ordreAbsurde' },
  { id: 'chars', caprice: 'charsPerdus', meca: 'chars' },
  { id: 'eclipse', caprice: 'eclipse', meca: 'nuit' },
  { id: 'seisme', caprice: 'seisme' },
  { id: 'hiver', saison: 'hiver' },
  { id: 'ete', saison: 'ete' },
  { id: 'rivieres', eau: true, meca: 'eau' },
];

// L'élite (rang 3) et l'étrange (rang 4) : des leviers d'en face ou du terrain
export const ELITES = [
  { id: 'assaut', ia: { offensive: 0.6 } },                  // les troupes d'assaut : ils sortent souvent
  { id: 'nids', stance: 'retenu', forces: 0.9 },             // le nid fortifié : nombreux, feu retenu
  { id: 'artillerie', ia: { barrage: 0.6 } },                // la grosse artillerie
];
export const ETRANGES = [
  { id: 'nuit', caprices: 'eclipse' },                       // la nuit permanente : l'éclipse chaque jour
  { id: 'hiver', saison: 'hiver' },
  { id: 'seisme', caprices: 'seisme' },                      // le front qui tremble chaque jour
  { id: 'caisses', caprices: 'pluieCaisses' },               // la foire : des caisses chaque jour
];

// Les trois boss (Jérôme, 30 nov. : sur l'existant ; la Grosse Bertha attend sa mécanique)
export const BOSS = {
  offensive: { forces: 0.6, ia: { barrage: 0.8, offensive: 0.5 }, mission: 'tenir' },     // l'Offensive du printemps : une vague énorme
  fort:      { forces: 0.8, stance: 'retenu', ia: { barrage: 0.7, offensive: 1.2 }, mission: 'prendre' },   // le Fort : à prendre, ils tiennent et tirent
  gaz:       { forces: 0.9, caprices: 'gaz', camp: 1, mission: 'tenir' },                    // le Gaz : une nappe chaque jour, lâchée d'en face
};
export const ORDRE_BOSS = ['offensive', 'fort', 'gaz'];

// Le général adverse (un nom, une doctrine) : la doctrine pousse un levier à chaque partie
export const GENERAUX = ['von Brandt', 'von Kessel', 'Hartmann', 'von Lindau', 'Steiger', 'von Arnim', 'Reuter', 'von Falk'];
export const DOCTRINES_ADVERSES = {
  artilleur: { ia: { barrage: 0.8 } },
  sapeur:    { forces: 0.9 },
  gazeur:    { gaz: true },                        // dès que le gaz est arrivé, il en lâche une nappe le premier jour
  cavalier:  { ia: { offensive: 0.75 } },
  prudent:   { stance: 'retenu', ia: { offensive: 1.25 } },
};
// Le général apprend (DESIGN.md) : il contre ce qu'on a le plus utilisé à la partie d'avant (nos ordres comptés par calibre)
export const CONTRES = {
  artillerie: { ia: { barrage: 0.8 } },            // il rend coup pour coup
  chars:      { iaChars: true, ia: { barrage: 0.9 } },   // il sort les siens
  avions:     { ia: { barrage: 0.85 } },
  infanterie: { stance: 'retenu' },                // peu d'artillerie, des assauts : il tient ses tranchées, feu retenu
};
export const APPRENDRE = { artillerie: ['75', '155', '220'], chars: ['char'], avions: ['avion'], seuil: 6 };   // sous `seuil` ordres en tout : l'infanterie

// Les doctrines de départ (on en choisit une parmi trois, tirées de la graine) : une carte du soir tenue d'emblée, contre un défaut visible
export const DOCTRINES = {
  artilleur: { carte: 'roulant', cout: { forces: 0.9 } },
  grenadier: { carte: 'grenadiers', cout: { ia: { offensive: 0.9 } } },
  tireur:    { carte: 'lunette', cout: { ia: { barrage: 0.9 } } },
  sapeur:    { carte: 'nidMatin', cout: { forces: 0.9 } },
  fataliste: { carte: 'bonneEtoile', cout: { maudite: 'artilleursIvres' } },
};
export const DOCTRINES_OFFERTES = 3;

// La récompense d'un secteur (visible avant de le choisir) : une carte à cette rareté, si la mission est remplie
export const RECOMPENSES = { tenir: 'peuCommun', prendre: 'rare', boss: 'legendaire' };

// Les galons (Jérôme, 30 nov. : une difficulté qui monte) : finir une campagne au galon n ouvre le galon n+1 ; chacun ajoute sa contrainte aux précédentes
export const GALONS = [
  {},                                          // 0 : sans galon
  { forces: 0.9 },                             // 1 : en face plus nombreux
  { ia: { barrage: 0.85, offensive: 0.85 } },  // 2 : en face plus vif
  { maudite: 'chargeFolle' },                  // 3 : une maudite dès le départ
  { stance: 'retenu' },                        // 4 : en face tient ses tranchées
  { boss: 0.8 },                               // 5 : le boss a des renforts
];

// Les cartes à débloquer pour de bon (DESIGN.md : chaque campagne finie ajoute au paquet des cartes plus folles) : absentes du tirage
// jusqu'à leur déblocage ; une par campagne finie, dans l'ordre que tire la graine de la campagne.
export const CARTES_A_DEBLOQUER = ['quatreCents', 'revenant', 'obusDeTous', 'foireCaisses', 'crapouillot', 'tromblon'];
