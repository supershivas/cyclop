/* Le passé du secteur (data/passe.js) : un secteur « ancien » a déjà vu la guerre avant le premier matin. Des cratères d'avant, à demi refermés et repris
   par l'herbe ; des tranchées abandonnées, à demi comblées (on s'y abrite des éclats : `T.creux`) ; des arbres fauchés ; des barbelés rouillés et des tombes (`T.vestiges`, vestiges.js, v0.184.0). Posé une fois, à la création du
   terrain, entre les routes et les tranchées du jour (qui le recoupent) : la sauvegarde n'en garde rien, la graine et le secteur le refont.
   Logique pure : aucun DOM, aucune horloge, aucun hasard hors de `hash2`. */
import { hash2 } from './lib/rng.js?v=0.184.2';
import { impact } from './terrain.js?v=0.184.2';
import { lignesDu, ligneY } from './tranchees.js?v=0.184.2';
import { PASSES } from './data/passe.js?v=0.184.2';
import { ronceTravee } from './vestiges.js?v=0.184.2';

const FENETRE = 7;      // m : autour d'un cratère, ce que l'obus a pu toucher (le motif du 220 et son herbe soufflée)

// → le nombre de cratères posés (0 pour un secteur neuf)
export function poserPasse(T, S, marges, graine, R) {
  const P = PASSES[S.passe];
  if (!P?.crateres) return 0;
  const g = (graine | 0) + 4409, ox = marges.x, oy = marges.y, W = T.W;
  const lignes = lignesDu(S, ox, oy, graine);
  const premiere = camp => lignes.find(L => L.camp === camp && L.rang === 0);
  const nous = premiere(0), eux = premiere(1);
  // le no man's land à l'abscisse x : [y d'en face, y de chez nous]
  const bande = x => [ligneY(eux, x), ligneY(nous, x)];
  const batis = (S.batis ?? []).map(b => [ox + b.x, oy + b.y]);
  const C = P.crateres, cals = Object.entries(C.calibres);
  const calibre = u => { for (const [c, p] of cals) { if (u < p) return c; u -= p; } return cals[cals.length - 1][0]; };
  const libre = (x, y) => {
    const i0 = Math.floor(x), j0 = Math.floor(y);
    if (i0 < 1 || j0 < 1 || i0 >= W - 1 || j0 >= T.H - 1) return false;
    if (batis.some(([bx, by]) => Math.hypot(bx - x, by - y) < C.bati)) return false;
    for (let j = j0 - 5; j <= j0 + 5; j++) for (let i = i0 - 5; i <= i0 + 5; i++) {
      if (i < 0 || j < 0 || i >= W || j >= T.H) continue;
      const c = j * W + i;
      if (T.profond[c] || T.pont[c] || T.route?.[c]) return false;
    }
    return true;
  };
  const places = [];
  const nBande = Math.round(C.bande * S.largeur / 100), nAilleurs = Math.round(C.ailleurs * W / 100);
  for (let k = 0; k < nBande; k++) {
    const x = ox + hash2(k, 1, g) * S.largeur, [y0, y1] = bande(x);
    places.push([x, y0 - C.deborde + hash2(k, 2, g) * (y1 - y0 + 2 * C.deborde), hash2(k, 3, g)]);
  }
  for (let k = 0; k < nAilleurs; k++) places.push([hash2(k, 4, g) * W, hash2(k, 5, g) * T.H, hash2(k, 6, g)]);
  const avD = new Int8Array((2 * FENETRE + 1) ** 2), avH = new Uint8Array(avD.length);
  const vieux = T.vieux = new Uint8Array(W * T.H);      // les cases que le passé a touchées : le dessin les peint en trous herbus tant que l'herbe y est
  let n = 0;
  places.forEach(([x, y, u], k) => {
    if (!libre(x, y)) return;
    const i0 = Math.floor(x), j0 = Math.floor(y), L = 2 * FENETRE + 1;
    for (let dj = -FENETRE; dj <= FENETRE; dj++) for (let di = -FENETRE; di <= FENETRE; di++) {
      const i = i0 + di, j = j0 + dj, q = (dj + FENETRE) * L + di + FENETRE;
      if (i < 0 || j < 0 || i >= W || j >= T.H) { avD[q] = 0; avH[q] = 0; continue; }
      avD[q] = T.diff[j * W + i]; avH[q] = T.herbe[j * W + i];
    }
    impact(T, x, y, calibre(u), R, 90000 + k);
    // le temps a passé : le trou s'est à demi refermé, la lèvre s'est tassée, l'herbe a repris
    for (let dj = -FENETRE; dj <= FENETRE; dj++) for (let di = -FENETRE; di <= FENETRE; di++) {
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= W || j >= T.H) continue;
      const c = j * W + i, q = (dj + FENETRE) * L + di + FENETRE, a = avD[q], d = T.diff[c] - a;
      if (d < 0) T.diff[c] = a + Math.round(d * (1 - C.comble));
      else if (d > 0) T.diff[c] = a + Math.round(d * C.levre);
      const h = C.herbe[0] + Math.floor(hash2(i, j, g + 1) * (C.herbe[1] - C.herbe[0] + 1));
      if (T.diff[c] !== a || (avH[q] && !T.herbe[c])) { T.herbe[c] = h; vieux[c] = 1; }
    }
    n++;
  });
  // les tranchées abandonnées : en créneaux, à travers le no man's land, que l'herbe a reprises
  const Tr = P.tranchees;
  for (let k = 0; k < Tr.n; k++) {
    const f = Tr.place[0] + hash2(k, 7, g) * (Tr.place[1] - Tr.place[0]);
    const long = Tr.longueur[0] + hash2(k, 8, g) * (Tr.longueur[1] - Tr.longueur[0]);
    const x0 = Math.floor(ox + hash2(k, 9, g) * Math.max(1, S.largeur - long)), x1 = Math.floor(x0 + long);
    const decale = i => Math.floor((i - x0) / Tr.pas) % 2 ? Tr.creneau : 0;
    let avant = null;
    for (let i = x0; i < x1 && i < W; i++) {
      const [y0, y1] = bande(i + 0.5), yc = Math.round(y0 + f * (y1 - y0) + decale(i));
      const ja = avant === null ? yc : Math.min(avant, yc), jb = (avant === null ? yc : Math.max(avant, yc)) + Tr.largeur;
      for (let j = Math.max(0, ja); j < Math.min(T.H, jb); j++) {
        const c = j * W + i;
        if (T.profond[c] || T.pont[c] || T.route?.[c]) continue;
        if (T.diff[c] > -Tr.prof) T.diff[c] = -Tr.prof;
        T.herbe[c] = Math.max(T.herbe[c], Tr.herbe); vieux[c] = 1;
        if (Tr.prof >= 2) (T.creux ??= new Uint8Array(W * T.H))[c] = 1;
      }
      avant = yc;
    }
  }
  // les arbres fauchés : des souches
  const A = P.arbres;
  for (const a of T.arbres) {
    if (a.abattu) continue;
    const x = a.i + 0.5, [y0, y1] = bande(x), dans = x >= ox && x < ox + S.largeur && a.j + 0.5 > y0 - C.deborde && a.j + 0.5 < y1 + C.deborde;
    if (hash2(a.i, a.j, g + 2) < (dans ? A.bande : A.ailleurs)) a.abattu = 1;
  }
  // les barbelés rouillés : des réseaux à travers le no man's land, des travées déjà rompues ; on s'empêtre dans ce qui tient (`T.ronce`, vestiges.js)
  const Fb = P.barbeles, fils = [];
  T.ronce = new Uint8Array(W * T.H);
  for (let k = 0; k < Fb.n; k++) {
    const f = Fb.place[0] + hash2(k, 11, g) * (Fb.place[1] - Fb.place[0]);
    const long = Fb.longueur[0] + hash2(k, 12, g) * (Fb.longueur[1] - Fb.longueur[0]);
    const x0 = ox + hash2(k, 13, g) * Math.max(1, S.largeur - long), pts = [];
    for (let q = 0; q * Fb.pas <= long; q++) {
      const x = x0 + q * Fb.pas, [y0, y1] = bande(x);
      pts.push([x, y0 + f * (y1 - y0) + (hash2(k * 97 + q, 14, g) - 0.5) * 2 * Fb.devie]);
    }
    const rompu = new Uint8Array(pts.length - 1).map((_, q) => hash2(k * 97 + q, 15, g) < Fb.rompus ? 1 : 0);
    fils.push({ pts, rompu });
  }
  // les tombes : un petit cimetière derrière la dernière ligne de chaque camp, des croix isolées entre les premières lignes
  const Tb = P.tombes, tombes = [];
  for (const camp of [0, 1]) {
    const L = lignes.filter(l => l.camp === camp).reduce((a, l) => l.rang > a.rang ? l : a), dos = -L.face;
    const larg = (Tb.colonnes - 1) * Tb.ecart[0], prof = (Tb.rangs - 1) * Tb.ecart[1];
    for (let essai = 0; essai < 8; essai++) {
      const x = ox + 20 + hash2(camp, 16 + essai, g) * Math.max(1, S.largeur - 40 - larg), y = ligneY(L, x) + dos * Tb.recul;
      const coins = [[x, y], [x + larg, y], [x, y + dos * prof], [x + larg, y + dos * prof]];
      if (!coins.every(([a, b]) => libre(a, b))) continue;
      for (let r = 0; r < Tb.rangs; r++) for (let q = 0; q < Tb.colonnes; q++)
        tombes.push({ x: x + q * Tb.ecart[0], z: y + dos * r * Tb.ecart[1], ry: (hash2(r * 31 + q, 17 + camp, g) - 0.5) * 0.12, cim: 1, tombee: 0 });
      break;
    }
  }
  for (let k = 0; k < Tb.isolees; k++) {
    const x = ox + hash2(k, 18, g) * S.largeur, [y0, y1] = bande(x), y = y0 + 8 + hash2(k, 19, g) * Math.max(1, y1 - y0 - 16);
    if (libre(x, y)) tombes.push({ x, z: y, ry: (hash2(k, 20, g) - 0.5) * 0.6, cim: 0, tombee: hash2(k, 21, g) < 0.3 ? 1 : 0 });
  }
  T.vestiges = { fils, tombes, version: 0 };
  for (const f of fils) for (let k = 0; k < f.rompu.length; k++) if (!f.rompu[k]) ronceTravee(T, f, k, 1);
  return n;
}
