// Le générateur de carte (Jérôme, v0.49.0 : « un générateur de carte dans le jeu, une carte aléatoire dans la nouvelle partie, avec des fleuves, des côtes, des montagnes »).
// Les nombres et les mots de `generateur.js` : des fourchettes tirées de la graine. Tout est dans les mètres du SECTEUR (400 × 300 ; les marges sont aux négatifs et au-delà).
export const ID_ALEATOIRE = 'aleatoire';
export const GENERATEUR = {
  // ce qui est possible (chance de chaque trait, tirée l'un après l'autre)
  chances: { fleuve: 0.4, fleuveArriere: 0.15, cote: 0.4, montagne: 0.55, chaine: 0.3, collines: 0.7, plateau: 0.3, lac: 0.3, marecage: 0.15 },
  relief: { bosses: [0.4, 1.8], ondulation: [0.4, 1.4], nappe: [-1.4, 0.8] },
  vegetation: { arbres: [40, 260], bois: [0, 5], haies: [1, 10], buissons: [80, 360] },
  pluieAuMoins: [0, 4],
  saisons: { automne: 0.35, hiver: 0.2, ete: 0.2, printemps: 0.25 },     // la saison de la carte (météo, neige, sol sec, terre gorgée : data/meteo.js ; le printemps depuis la v0.135.0)
  // le fleuve du no man's land : demi-largeur, rangée de son milieu, pente (m d'écart entre l'ouest et l'est), ponts (au moins trois, dont deux portent un char : Jérôme, v0.61.0)
  fleuve: { r: [5, 9], yMilieu: [135, 165], pente: 8, ponts: [3, 5], pontLargeur: 3, pontMarge: 5, debord: 320 },       // debord : de combien un fleuve dépasse le secteur de chaque côté (le terrain déborde de 220 m : il doit en sortir, pour que le dessin hors carte le continue)
  // la côte : un grand disque d'eau hors du secteur, d'un des quatre côtés, dont la rive est un arc (rayon, marge laissée aux tranchées)
  cote: { r: [170, 300], marge: 10, decalage: 70 },
  lac: { r: [18, 45] },
  marecage: { r: [22, 40], n: [1, 3] },        // des marécages : dans le no man's land (entre les bandes de tranchées), derrière les lignes ou sur les flancs
  // montagnes : une bosse haute (rayon, hauteur) hors du secteur ou sur ses flancs ; chaînes : une crête le long d'un segment ; collines et plateaux : dans le secteur
  montagne: { r: [55, 110], h: [9, 20] },
  chaine: { r: [30, 55], h: [8, 15], longueur: [120, 260] },
  collines: { n: [2, 5], r: [30, 70], h: [2, 6] },
  plateau: { r: [30, 60], h: [1, 4] },
  // les bâtiments (Jérôme, 4 déc. : « sur les cartes tirées ») : un hameau, une ferme isolée ou une église et ses maisons, sur une partie des cartes,
  // dans le no man's land (rangées `y`), loin de l'eau (`eau` m de la rive) ; l'usure de chacun tirée dans `usure` (0 : presque intact, 30 : rasé),
  // un sur `feu` qui brûle au premier matin. Un générateur à part (`fork('batis')`) : les autres tirages de la carte ne bougent pas.
  batis: {
    chance: 0.6,
    gabarits: { hameau: 0.45, ferme: 0.35, eglise: 0.2 },
    hameau: { n: [3, 5], rayon: 38 }, eglise: { maisons: [1, 3], rayon: 34 },
    x: [60, 340], y: [118, 182], eau: 16, ecart: 22, essais: 10,
    usure: [0, 30], feu: 0.12,
  },
  // les routes des cartes tirées (v0.182.0, js/routes.js) : souvent une route pavée du nord au sud, d'un bord du terrain à l'autre ; elle passe
  // à côté des bâtiments (à `bati` m au moins de leur centre), loin des lacs (`lac` m au-delà de la rive) ; un chemin de terre la relie au bâtiment
  // le plus éloigné (s'il est à `cheminDes` m au moins), et s'arrête à `devant` m de lui
  passe: { ancien: 0.5, resume: 'On s\'y est déjà battu : de vieux cratères, des tranchées abandonnées.' },      // le passé du secteur (v0.183.0, data/passe.js) : la part des cartes tirées qui ont déjà vu la guerre
  routes: { chance: 0.7, x: [50, 350], bati: 16, lac: 12, essais: 12, ondule: 12, cheminDes: 30, devant: 10, creux: 0.5 },      // creux : la part des chemins en contrebas (v0.182.1)
  arriere: 20,           // m : l'eau reste à 20 m au moins de la bande des tranchées (les blessés qui marchent et la relève s'arrêtent à 12 m derrière)
  essais: 24,            // tirages d'une carte avant de renoncer aux eaux et de rendre une plaine
  // les noms (v0.185.0 : le lieu dit ce que la carte porte) : `lieux`, le complément d'un nom de lieu ; le nom vient de ce qui domine, dans l'ordre :
  // l'eau (`cote`, `fleuve`, `marecage` : un nom commun), les bâtiments (`ferme`, `eglise`, `hameau`), la hauteur
  // (« Cote 304 » : une cote tirée dans `cote`, en mètres), les étangs des marges (`lac`), un grand bois (`bois` bois et plus), sinon `plaine`. Les bâtiments d'une carte tirée portent le même lieu (`batis`).
  noms: {
    cote: ['La grève', 'Le littoral', 'Les dunes'], fleuve: ['La rivière', 'Le fleuve', 'Le gué'],
    marecage: ['Les marais', 'Le marécage', 'Les roselières'], lac: ['Les étangs', 'Le lac'], plaine: ['La plaine', 'Les champs', 'Les friches'],
    hauteur: { cote: [146, 388], noms: ['Cote'] },
    ferme: ['La ferme', 'La ferme fortifiée'], eglise: ['Le village', 'Le clocher'], hameau: ['Le hameau', 'Les maisons'],
    bois: { au: 4, noms: ['Le bois', 'La corne du bois', 'Le bosquet'] },
    batis: { ferme: 'La ferme', eglise: "L'église", maison: 'Une maison' },
    lieux: ['de Verdelle', 'de Montmorel', 'de Sarrazin', 'de la Vauxbelle', 'des Corbeaux', 'de Rouvreuil', 'de Maucourt', 'de Brandelot', 'des Pendus', 'de Haute-Eau', 'de Sainte-Ursule', 'de Quinquin',
      'de la Folie', 'des Loges', 'de Morteau', 'de la Malmaison', 'des Chaumes', 'de Vauquois-le-Haut', 'de Beaurepaire', 'de Fontenelle', 'du Mort-Homme', 'de la Croix-Blanche',
      'des Quatre-Vents', 'de Gravelotte-sur-Aisne', 'de la Caillette', 'de Saint-Hilaire', 'des Éparges-Basses', 'de Moulinvert', 'de la Tuilerie', 'des Fusillés', 'de Grandpré', 'de Bellecroix'],
  },
};
