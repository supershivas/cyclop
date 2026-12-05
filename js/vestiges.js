/* Les vestiges d'un vieux secteur (v0.184.0 ; posés par `poserPasse` de passe.js, réglages : `PASSES.ancien` de data/passe.js) : des réseaux de barbelés
   rouillés dans le no man's land, qui empêtrent qui les traverse (`T.ronce`, lu par `vitesseCase` de terrain.js), et des tombes. Un obus coupe les travées
   et couche les croix (`toucherVestiges`, appelé par `impact` : rejoué avec les impacts quand une partie est relue, rien de plus dans la sauvegarde).
   `T.vestiges` = { fils: [{ pts: [[x, z]…] (un piquet chacun), rompu: Uint8Array (une travée chacune) }], tombes: [{ x, z, ry, cim, tombee }], version }.
   Logique pure : aucun DOM, aucune horloge, aucun hasard. */
import { CALIBRES } from './data/calibres.js?v=0.184.1';
import { PASSES } from './data/passe.js?v=0.184.1';

const P = PASSES.ancien;

// la distance d'un point à la travée k d'un réseau
function distTravee(f, k, x, z) {
  const [x0, z0] = f.pts[k], [x1, z1] = f.pts[k + 1], dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
  const u = l2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l2)) : 0;
  return Math.hypot(x - x0 - dx * u, z - z0 - dz * u);
}

// pose (1) ou ôte (0) la bande de ronces d'une travée ; ôtée, une case reste empêtrée si une travée voisine encore debout la couvre
export function ronceTravee(T, f, k, v) {
  const demi = P.barbeles.largeur / 2, [x0, z0] = f.pts[k], [x1, z1] = f.pts[k + 1];
  for (let j = Math.max(0, Math.floor(Math.min(z0, z1) - demi)); j <= Math.min(T.H - 1, Math.floor(Math.max(z0, z1) + demi)); j++)
    for (let i = Math.max(0, Math.floor(Math.min(x0, x1) - demi)); i <= Math.min(T.W - 1, Math.floor(Math.max(x0, x1) + demi)); i++) {
      const c = j * T.W + i;
      if (T.route?.[c] || T.profond[c] || distTravee(f, k, i + 0.5, j + 0.5) >= demi) continue;
      if (v) { T.ronce[c] = 1; continue; }
      const voisine = [k - 1, k + 1].some(q => q >= 0 && q < f.rompu.length && !f.rompu[q] && distTravee(f, q, i + 0.5, j + 0.5) < demi);
      if (!voisine) T.ronce[c] = 0;
    }
}

// un obus de calibre `nomCal` tombe en (x, y) : les travées à portée sont coupées, les croix proches couchées
export function toucherVestiges(T, x, y, nomCal) {
  const V = T.vestiges, cal = CALIBRES[nomCal];
  if (!V || !cal) return;
  const r = cal.rayon * P.barbeles.coupe;
  let change = false;
  for (const f of V.fils) {
    for (let k = 0; k < f.rompu.length; k++) {
      if (f.rompu[k] || distTravee(f, k, x, y) >= r) continue;
      f.rompu[k] = 1; ronceTravee(T, f, k, 0); change = true;
    }
  }
  for (const t of V.tombes) if (!t.tombee && Math.hypot(t.x - x, t.z - y) < P.tombes.renverse) { t.tombee = 1; change = true; }
  if (change) V.version++;
}

// le vestige sous un point (le survol) : 'ronce', 'tombe', 'croix couchée' ou null
export function vestigeSous(T, x, y) {
  const V = T.vestiges;
  if (!V) return null;
  const t = V.tombes.find(q => Math.abs(q.x - x) < 0.8 && Math.abs(q.z - y) < 0.8);
  if (t) return t.tombee ? 'Une croix renversée' : t.cim ? 'Une tombe' : 'Une croix de bois, là où un homme est tombé';
  const c = Math.floor(y) * T.W + Math.floor(x);
  return T.ronce?.[c] ? 'Des barbelés rouillés : on s\'y empêtre' : null;
}
