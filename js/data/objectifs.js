// L'objectif posé dans le terrain (Jérôme, 5 déc. 2026 : « l'objectif dans le terrain », « mission + avantage », « fanion + jauge ») : un lieu du no man's land
// que l'on prend et que l'on tient. Le tenir au dernier soir est une mission secondaire (`points`) ; le tenir donne un avantage selon sa sorte. La règle :
// js/objectifs.js ; un secteur le dit par `objectif: { sorte }` (et `x`, `y` du secteur, `nom` s'il veut), une carte tirée le tire (data/generateur.js).

export const OBJECTIFS = {
  // dispersion : × `valeur` sur la dispersion des barrages du camp qui le tient (on règle le tir de là-haut)
  observatoire: { nom: "L'observatoire", rayon: 22, effet: 'dispersion', valeur: 0.7, dit: 'Nos barrages y gagnent en précision', ditEux: 'Leurs barrages y gagnent en précision' },
  // abri : × `valeur` sur la gravité des obus pour les hommes du camp qui la tient, dans le rayon (ses murs, ses caves)
  ferme: { nom: 'La ferme', rayon: 26, effet: 'abri', valeur: 0.6, dit: 'Ses murs et ses caves abritent des éclats ceux qui la tiennent' },
  // portée : × `valeur` sur la portée du fusil des hommes du camp qui la tient, dans le rayon (on domine) ; le nom est « Cote » et la hauteur en mètres
  cote: { nom: 'Cote', rayon: 25, effet: 'portee', valeur: 1.25, base: 180, dit: 'De là-haut, on tire plus loin' },
};

// qui le tient : chaque seconde de jeu, les hommes debout dans le rayon ; un camp le prend avec au moins `min` hommes et `rapport` fois plus que l'autre,
// il le garde tant qu'il y reste un homme et que l'autre n'y est pas `rapport` fois plus nombreux
export const CONTROLE_OBJECTIF = {
  min: 5, rapport: 2, intervalle: 30,     // pas de jeu (30 : une seconde)
  points: 50,                              // la mission secondaire : le tenir au dernier soir
  texte: 'Tenir {nom} au dernier soir.',
  // l'IA d'en face va le chercher : tous les `pause` s (± 30 %), si elle ne le tient pas, un régiment de sa première ligne encore fort y marche
  ia: { depuis: 60, pause: 260, fort: 0.6 },
  // cartes tirées : la part qui en a un ; la sorte : la ferme si la carte en a une, la cote si elle a des hauteurs, sinon l'observatoire
  chance: 0.75,
};
