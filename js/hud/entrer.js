/* Entrer dans un homme ou un engin (Jérôme, 24 nov. : « on saute dans un homme : la vue à la personne est au centre du jeu, pas un bonus caché : une touche, un bouton, dès la première
   partie » ; ROADMAP, lot 3). Une touche (V) et un bouton toujours visibles (en bas à gauche), qui mènent à la vue à la personne de ce qu'on regarde, sans passer par la fiche :
   1. l'engin choisi (char, poste de mitrailleuse, avion en vol) ; 2. l'homme sous le pointeur, de près ; 3. un homme des régiments choisis, le plus près du centre de l'image ;
   4. un homme de chez nous, le plus près du centre de l'image. La vue elle-même est celle du suivi (hud/suivi.js : `verrouiller(genre, id, 'personne')`), qui dit ses refus.
   Le dessin seulement : rien n'écrit dans la bataille. `ctx` : { $, bataille, moi, rendu, suivi, choix() → { char, nid, avion, regs }, sous() → indice de l'homme sous le pointeur ou -1, dire }.
   Le bouton se montre le jour, hors d'une vue verrouillée, d'une fenêtre ouverte ou d'une nuit. */
import { t } from '../textes.js?v=0.176.15';

export function creerEntrer(ctx) {
  const { $, bataille, moi, rendu, suivi, choix, sous, dire } = ctx, b = $('entrer');
  b.querySelector('span').textContent = t('entrer.bouton');
  b.dataset.info = t('entrer.info');

  // l'homme de chez nous, debout, le plus près du centre de l'image (parmi `regs` s'il y en a ; sinon tous)
  function leMoinsLoin(B, regs) {
    const A = B.armee, [cx, cy] = rendu.versTerrain(innerWidth / 2, innerHeight / 2);
    let best = -1, bd = Infinity;
    for (let i = 0; i < A.n; i++) {
      if (A.mort[i] || A.blessure[i] || A.camp[i] !== moi() || (regs?.size && !regs.has(A.reg[i]))) continue;
      const d = (A.x[i] - cx) ** 2 + (A.y[i] - cy) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  // ce qu'on rejoint : { genre, id } ou null
  function cible() {
    const B = bataille(); if (!B) return null;
    const c = choix();
    if (c.char != null) return { genre: 'char', id: c.char };
    if (c.nid != null) return { genre: 'nid', id: c.nid };
    if (c.avion != null) return { genre: 'avion', id: c.avion };
    const A = B.armee, p = sous();
    if (p >= 0 && !A.mort[p] && A.camp[p] === moi()) return { genre: 'soldat', id: A.id[p] };
    let i = c.regs?.size ? leMoinsLoin(B, c.regs) : -1;
    if (i < 0) i = leMoinsLoin(B, null);
    return i < 0 ? null : { genre: 'soldat', id: A.id[i] };
  }
  function entrer() {
    const c = cible();
    if (!c) return dire({ refus: t('entrer.personne') });
    suivi.verrouiller(c.genre, c.id, 'personne');
  }
  b.onclick = entrer;
  // visible le jour, quand rien ne le recouvre
  const maj = visible => { b.hidden = !visible || !!suivi.actif || !!document.querySelector('dialog[open]'); };
  return { entrer, cible, maj };
}
