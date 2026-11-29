// Les textes du jeu en français (ROADMAP.md, lot 0 : le mécanisme ; les anciens textes, encore dans le code, migrent au lot 6).
// Une clé par texte, rangée par écran ; `{nom}` est remplacé par la valeur donnée à `t` (js/textes.js).
export const TEXTES = {
  'titre.edition.itch': 'Édition itch.io',
  'titre.edition.itch.info': 'L\'édition en préparation pour itch.io : ses parties et ses réglages sont à part.',
  'titre.edition.classique': 'Le jeu actuel',
  'titre.edition.classique.info': 'Revenir au jeu actuel, avec le jeu à deux : ses parties et ses réglages sont à part.',
  'titre.edition.marque': 'Édition itch.io',
  // Le soir de l'édition itch : les cartes (hud/cartes-soir.js)
  'soir.titre': 'Le soir du jour {jour}',
  'soir.choisir.sous': 'Choisissez un paquet : on le déchire, on garde une carte jusqu\'à la fin.',
  'soir.choisir': 'Choisissez un paquet',
  'soir.choisir.info': '# Choisissez un paquet\nTrois paquets | **un seul s\'ouvre**\nLes autres | sont perdus',
  'soir.ouvert': 'Le paquet s\'ouvre…',
  'soir.garder': 'Gardez une carte : elle joue jusqu\'à la fin de la partie.',
  'soir.garder.dit': 'Cliquez la carte à garder',
  'soir.choisie': 'Choisie : {nom} ({rarete})',
  'soir.garder.bouton': 'Garder {nom} et continuer',
  'soir.garder.info': '# Garder cette carte\nLa carte | **joue chaque jour, jusqu\'à la fin**\nLa nuit | commence',
  'soir.gardee': 'Gardée : {nom}',
  'soir.continuer': 'Continuer la bataille',
  'soir.continuer.info': '# Continuer la bataille\nLa nuit | **les régiments se reposent**\nÀ l\'aube | la carte joue',
  'soir.paquet.nature': 'Paquet',
  'soir.paquet.dit': 'Contient',
  'soir.sans': 'Pas de cartes dans cette partie.',
  'soir.vide': 'Plus aucune carte à tirer : la collection est complète.',
  // Entrer dans un homme ou un engin (hud/entrer.js, lot 3)
  'entrer.bouton': 'À la personne',
  'entrer.info': '# À la personne (V)\nL\'engin choisi | **ou l\'homme sous le pointeur**\nSinon | un homme du régiment choisi\nSortir | Échap',
  'entrer.personne': 'Personne à rejoindre : aucun homme de chez nous n\'est debout.',
  // Le premier jour guidé (hud/guide.js, lot 4)
  'guide.choisir': 'Cliquez un régiment en bas (ou T pour tous) pour le choisir.',
  'guide.marcher': 'Cliquez sur le terrain : le régiment choisi y marche. Espace arrête le temps.',
  'guide.barrage': 'Touche 1 : un barrage de 75. Cliquez où il doit tomber.',
  'guide.personne': 'Touche V : sautez dans un homme. Échap pour en sortir.',
};
