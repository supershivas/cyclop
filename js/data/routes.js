// Les routes et les chemins du champ (Jérôme, 4 déc. 2026 : « ajouter aussi des chemins et/ou routes pavées » ; au labo seulement, sujet « Les bâtiments
// du champ »). La règle : js/routes.js ; le dessin : js/rendu/routes.js. Des propositions, non mesurées pour le jeu.

// largeur (m) ; cellule : le côté d'un pavé ou d'une case du chemin ; bordure : un rang de bordures de chaque côté ; bornes : une borne tous les N m ;
// ornieres : deux sillons et l'herbe au milieu
export const ROUTES = {
  pavee: { nom: 'Route pavée', largeur: 5.4, cellule: 0.5, bordure: true, bornes: 100 },
  chemin: { nom: 'Chemin de terre', largeur: 3.2, cellule: 0.5, ornieres: true },
};

// Un obus qui tombe sur la chaussée : les pavés sont arrachés dans ce rayon (m, à ±15 % près), déchaussés et soulevés jusqu'à `dechausse` × ce rayon ;
// une part des arrachés (`projetes`) est jetée autour. Les trous s'additionnent : un pavé déchaussé par deux coups l'est davantage.
export const TROUS_ROUTE = { '75': 1.4, '155': 2.5, '220': 3.4, dechausse: 1.75, projetes: 0.18 };
