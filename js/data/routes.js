// Les routes et les chemins du champ (Jérôme, 4 déc. 2026 : « ajouter aussi des chemins et/ou routes pavées » ; au labo d'abord, sujet « Les bâtiments
// du champ » ; en jeu v0.182.0, Jérôme : « routes et chemins »). La règle : js/routes.js ; le dessin : js/rendu/routes.js et rendu/routes-jeu.js.

// largeur (m) ; cellule : le côté d'un pavé ou d'une case du chemin ; bordure : un rang de bordures de chaque côté ; bornes : une borne tous les N m ;
// ornieres : deux sillons et l'herbe au milieu
export const ROUTES = {
  pavee: { nom: 'Route pavée', largeur: 5.4, cellule: 0.5, bordure: true, bornes: 100 },
  chemin: { nom: 'Chemin de terre', largeur: 3.2, cellule: 0.5, ornieres: true },
};

// Un obus qui tombe sur la chaussée : les pavés sont arrachés dans ce rayon (m, à ±15 % près), déchaussés et soulevés jusqu'à `dechausse` × ce rayon ;
// une part des arrachés (`projetes`) est jetée autour. Les trous s'additionnent : un pavé déchaussé par deux coups l'est davantage.
export const TROUS_ROUTE = { '75': 1.4, '155': 2.5, '220': 3.4, dechausse: 1.75, projetes: 0.18 };

/* La pose dans le jeu (v0.182.0, `poserRoutes` de routes.js) : le tracé ondule de `ondule` m entre deux points de la carte ; ni arbre ni buisson sur la
   chaussée ni à `degage` m de son bord ; une route pavée est bordée de platanes (un tous les `pas` m de chaque côté, à `ecart` m du bord, `part` des
   places plantées : il en manque, comme sur les vraies routes du front). */
export const POSE_ROUTES = { ondule: 3, degage: 1.5, platanes: { pas: 11, ecart: 1.6, part: 0.8 },
  // un chemin creux (v0.182.1, une place `creux: true`) : la chaussée descend de `prof` quarts (1 m), un talus de `talus` m de chaque côté
  // à mi-hauteur, et le creux s'efface sur `bouts` m à chaque bout ; on y est à l'abri des éclats comme dans un cratère (`T.creux`)
  creux: { prof: 4, talus: 1.5, bouts: 18, abriDes: 2 } };
