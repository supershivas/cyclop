// Le passé du secteur (Jérôme, 4 déc. 2026 : « le passé du secteur », après les routes) : le même terrain, deux histoires. Un secteur « neuf » commence
// vert et intact ; un secteur « ancien » a déjà vu passer la guerre : des cratères d'avant, que l'herbe a repris, des tranchées abandonnées à demi
// comblées, des arbres fauchés. La règle : js/passe.js (`poserPasse`, avant les tranchées du jour) ; le dessin des trous herbus : couleurCase d'apparence.js.
// Un secteur dit son passé par `passe: 'ancien'` (absent : neuf) ; une carte tirée le tire de la graine (data/generateur.js, `passe`).

export const PASSES = {
  neuf: { nom: 'Un secteur neuf' },
  ancien: {
    nom: 'Un vieux secteur',
    // les cratères d'avant : `bande` cratères pour 100 m de front entre les premières lignes (et `deborde` m au-delà de chacune), `ailleurs` pour
    // 100 m de front sur tout le reste du terrain ; le calibre tiré selon `calibres` (sa part) ; `comble` : la part du trou que la terre a refermée,
    // `levre` : la part de la terre jetée qui reste ; l'herbe y repousse (`herbe` : de 1 à 2, la valeur de `T.herbe`). Jamais sur une route, dans
    // l'eau profonde, ni à `bati` m d'un bâtiment.
    crateres: { bande: 90, deborde: 25, ailleurs: 10, calibres: { '75': 0.55, '155': 0.35, '220': 0.1 }, comble: 0.35, levre: 0.5, herbe: [1, 2], bati: 14 },
    // les tranchées abandonnées : `n` tronçons dans le no man's land (à une hauteur tirée entre `place` des deux premières lignes), longs de `longueur`
    // m, larges de `largeur` m, en créneaux de `creneau` m tous les `pas` m ; à demi comblées (`prof` quarts : on y est à l'abri des éclats, `T.creux`),
    // l'herbe dessus.
    tranchees: { n: 2, place: [0.3, 0.7], longueur: [70, 180], largeur: 2, creneau: 3, pas: 9, prof: 4, herbe: 1 },
    // les arbres fauchés : la part des arbres déjà abattus (des souches) entre les premières lignes, et ailleurs
    arbres: { bande: 0.7, ailleurs: 0.2 },
  },
};
