// Le premier jour guidé (Jérôme, 24 nov. ; DESIGN.md, « Apprendre à jouer » ; ROADMAP, lot 4) : quatre consignes d'une ligne, au moment où elles servent, qui s'effacent
// seules et se coupent dans les réglages. Une consigne attend la précédente (on ne parle pas de barrage à qui n'a rien choisi). La règle : hud/guide.js ; les textes : `t(texte)`.
//   texte : la clé du texte (data/textes/fr.js)
//   fait  : ce qui la remplit, lu par `faite` de hud/guide.js : 'choisi' (un régiment est choisi), 'marche' (un de nos régiments a reçu un ordre de marche),
//           'barrage' (un barrage est parti ou son canon se recharge), 'personne' (on est entré dans un homme ou un engin)
export const GUIDE = {
  duree: 14,        // s : une consigne s'efface seule après ce temps (elle revient à la suivante)
  consignes: [
    { texte: 'guide.choisir', fait: 'choisi' },
    { texte: 'guide.marcher', fait: 'marche' },
    { texte: 'guide.barrage', fait: 'barrage' },
    { texte: 'guide.personne', fait: 'personne' },
  ],
};
