/* L'objectif posé dans le terrain (data/objectifs.js) : un lieu du no man's land, tenu par le camp qui y a le plus d'hommes debout. Le tenir au dernier soir
   est une mission secondaire (`id: 'objectif'`, bataille.js) ; le tenir donne son avantage : l'observatoire règle les barrages (`facteurDispersion`),
   la ferme abrite des obus (`facteurAbri`), la cote fait tirer plus loin (`facteurPortee`). Sa place se refait de la graine et du secteur (`poserObjectif`,
   dans `monter` : `B.objectif`) ; ce qui change est dans `etat.objectif` = { tenu: −1 | 0 | 1, n: [nous, eux] } (la sauvegarde).
   Logique pure : aucun DOM, aucune horloge, aucun hasard hors de `hash2`. */
import { hash2 } from './lib/rng.js?v=0.185.0';
import { hauteurM } from './terrain.js?v=0.185.0';
import { ligneY } from './tranchees.js?v=0.185.0';
import { OBJECTIFS, CONTROLE_OBJECTIF as C } from './data/objectifs.js?v=0.185.0';

/* → { sorte, x, y, r, nom, effet, valeur } (m, repère du terrain) ou null. `lignes` : celles de la bataille ; `batis` : ceux de `poserBatis`. */
export function poserObjectif(T, S, marges, graine, lignes, batis = []) {
  const D = S.objectif, O = D && OBJECTIFS[D.sorte];
  if (!O) return null;
  const g = (graine | 0) + 5501, ox = marges.x, oy = marges.y, L = S.largeur;
  const premiere = camp => lignes.find(l => l.camp === camp && l.rang === 0);
  const nous = premiere(0), eux = premiere(1);
  const bande = x => (nous && eux ? [ligneY(eux, x), ligneY(nous, x)] : [oy + S.hauteur * 0.4, oy + S.hauteur * 0.6]);
  const sec = (x, y) => { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < T.W && j < T.H && !T.profond[j * T.W + i]; };
  let x = null, y = null, nom = O.nom;
  if (D.x !== undefined) { x = ox + D.x; y = oy + D.y; }
  else if (D.sorte === 'ferme') {
    const f = batis.find(b => b.b.sorte === 'ferme');
    if (f) { const e = f.b.emprise; x = f.wx + (e.x0 + e.x1) / 2; y = f.wz + (e.z0 + e.z1) / 2; nom = f.nom ?? nom; }
  }
  if (x === null && D.sorte === 'cote') {
    // le plus haut du no man's land (entre 30 et 70 % de sa profondeur, loin des flancs), tous les 2 m
    let h = -Infinity;
    for (let xi = ox + L * 0.15; xi < ox + L * 0.85; xi += 2) {
      const [y0, y1] = bande(xi);
      for (let yi = y0 + (y1 - y0) * 0.3; yi < y0 + (y1 - y0) * 0.7; yi += 2) {
        if (!sec(xi, yi)) continue;
        const v = hauteurM(T, Math.floor(yi) * T.W + Math.floor(xi));
        if (v > h + 1e-6) { h = v; x = xi; y = yi; }
      }
    }
    if (x !== null) nom = `${O.nom} ${Math.round(O.base + h)}`;
  }
  if (x === null) {      // l'observatoire (ou une ferme, une cote qui n'ont pas trouvé leur place) : au milieu du no man's land, d'un côté ou de l'autre
    for (let k = 0; k < 8 && x === null; k++) {
      const xi = ox + L * (0.25 + 0.5 * hash2(k, 1, g)), [y0, y1] = bande(xi), yi = y0 + (y1 - y0) * (0.4 + 0.2 * hash2(k, 2, g));
      if (sec(xi, yi)) { x = xi; y = yi; }
    }
    if (x === null) return null;
  }
  return { sorte: D.sorte, x, y, r: O.rayon, nom: D.nom ?? nom, effet: O.effet, valeur: O.valeur };
}

// « Tenir la ferme des Fusillés » : le nom dans une phrase
export function nomDans(nom) {
  return nom.replace(/^Cote /, 'la cote ').replace(/^(La |Le |Les |L')/, m => m.toLowerCase());
}

/* Chaque seconde : les hommes debout dans le rayon, et qui le tient. → le camp qui vient de le prendre, ou null. */
export function compterObjectif(B) {
  const O = B.objectif, E = B.etat.objectif, A = B.armee;
  if (!O || !E) return null;
  const n = [0, 0], r2 = O.r * O.r;
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i]) continue;
    const dx = A.x[i] - O.x, dy = A.y[i] - O.y;
    if (dx * dx + dy * dy < r2) n[A.camp[i]]++;
  }
  E.n = n;
  const avant = E.tenu;
  for (const c of [0, 1]) if (c !== E.tenu && n[c] >= C.min && n[c] >= C.rapport * Math.max(1, n[1 - c])) E.tenu = c;
  if (E.tenu >= 0 && !n[E.tenu] && !n[1 - E.tenu]) { /* vide : celui qui le tenait le garde */ }
  return E.tenu !== avant ? E.tenu : null;
}

const tient = (B, camp, effet) => B.objectif?.effet === effet && B.etat.objectif?.tenu === camp;
const dedans = (O, x, y) => (x - O.x) ** 2 + (y - O.y) ** 2 < O.r * O.r;
// l'observatoire : la dispersion des barrages du camp qui le tient
export const facteurDispersion = (B, camp) => (tient(B, camp, 'dispersion') ? B.objectif.valeur : 1);
// la ferme : la gravité d'un obus pour un homme du camp qui la tient, dans le rayon
export const facteurAbri = (B, camp, x, y) => (tient(B, camp, 'abri') && dedans(B.objectif, x, y) ? B.objectif.valeur : 1);
// la cote : la portée du fusil d'un homme du camp qui la tient, dans le rayon (null : aucune, `pasArmee` ne demande rien)
export function porteeObjectif(B) {
  const O = B.objectif, c = B.etat.objectif?.tenu;
  if (O?.effet !== 'portee' || c < 0) return null;
  const A = B.armee;
  return i => (A.camp[i] === c && dedans(O, A.x[i], A.y[i]) ? O.valeur : 1);
}
