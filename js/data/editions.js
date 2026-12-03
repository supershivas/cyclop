// Les deux éditions du jeu, un seul code (Jérôme, 24 nov. ; ROADMAP.md, lot 0) : ce que chaque édition branche. Le choix se lit à UN seul
// endroit (main.js, au démarrage), jamais par des `if (itch)` semés dans les règles : un système qui diffère a son module, et l'édition dit lequel.
//   cle      : le préfixe de ses sauvegardes (localStorage) : une partie, des réglages et une vitrine par édition
//   cartes   : les cartes du soir sont dans la bataille (`etat.cartes` ; leurs effets en jeu : cartes-effets.js, lot 1, S1 ; leur écran : hud/cartes-soir.js, S2)
//   soir     : ce qui s'ouvre le soir ('soiree' : les trois étapes de hud/soiree.js ; 'cartes' : le tirage de trois cartes, hud/cartes-soir.js, lot 1 S2)
//   campagne : 'fixe' (data/campagne.js : trois secteurs) ; 'arbre' (lot 5 : la campagne en arbre, hud/campagne-arbre.js ; ni partie libre ni secteurs fixes)
//   allege   : l'écran allégé (lot 2, v0.172.0) : la frise du jour se replie, le survol du billet la rouvre ; les ordres jamais (v0.176.6) (hud/edition.js pose `body.allege`, css/style.css, « L'écran allégé »)
//   personne : le bouton et la touche V qui entrent dans un homme ou un engin (lot 3, v0.173.0 ; hud/entrer.js)
//   guide    : le premier jour guidé : quatre consignes d'une ligne (lot 4, v0.174.0 ; hud/guide.js, data/guide.js)
//   deux     : le jeu à deux est offert sur l'écran titre
export const EDITIONS = {
  classique: { cle: 'cyclopeen', cartes: false, soir: 'soiree', campagne: 'fixe', allege: false, personne: false, guide: false, deux: true },
  itch: { cle: 'cyclopeen-itch', cartes: true, soir: 'cartes', campagne: 'arbre', allege: true, personne: true, guide: true, deux: false },
};
export const EDITION_DEFAUT = 'classique';
// l'édition demandée par l'adresse (?edition=itch), ou celle par défaut
export const editionDe = params => (EDITIONS[params.get('edition')] ? params.get('edition') : EDITION_DEFAUT);
