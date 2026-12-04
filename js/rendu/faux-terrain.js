// Le faux terrain en relief (v0.181.0, Jérôme, 4 déc. 2026 : « le bord de la carte », la proposition C1-C2-C5 de
// docs/chantiers/batiments-et-cartes.md) : au-delà du terrain jouable, une grille dont la hauteur est LE MÊME relief que le champ
// (`T.reliefLoin` de terrain.js : le bruit de la graine, la crête, les retouches), au lieu d'un plan plat posé sous lui. Plus de marche au
// bord : collé sous le bord du champ (les parois du champ descendent au socle et cachent la couture), il rejoint le relief tiré en 40 m.
// Les cases sont fines près du bord (4 m), puis de plus en plus grandes (16 m, 240 m) : la brume mange le lointain.
// Logique pure (aucun THREE) : rend des tableaux ; rendu3d.js en fait un maillage. Testé : test/faux-terrain.test.mjs.

export const FAUX_RELIEF = {
  dedans: 16,                                 // m : le pas le long du terrain (dans sa largeur ou sa hauteur ; le relief tiré ondule sur 150 m)
  anneaux: [[64, 4], [320, 16], [3000, 240]], // [jusqu'à d m du bord, pas] : de plus en plus grossier en s'éloignant
  colle: 40,                                  // m : la bande où il passe de « collé sous le bord » au relief tiré
  sous: 0.8,                                  // m : de combien il reste sous le bord du champ (le sol dessiné est arrondi au mètre)
};

// les abscisses (ou ordonnées) des lignes de la grille, de −3000 à L + 3000
export function lignesFaux(L, F = FAUX_RELIEF) {
  const dehors = [];
  let d = 0;
  for (const [jusqua, pas] of F.anneaux) while (d + pas <= jusqua + 1e-9) { d += pas; dehors.push(d); }
  const out = dehors.slice().reverse().map(v => -v);
  const n = Math.max(1, Math.round(L / F.dedans));
  for (let k = 0; k <= n; k++) out.push(k * L / n);
  for (const v of dehors) out.push(L + v);
  return out;
}

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* { W, H } le terrain ; `relief(x, z)` le relief tiré (m) ; `bord(x, z)` la hauteur dessinée de la case du bord la plus proche (m) ;
   `eau(x, z)` : le niveau de l'eau qui couvre ce point (un lac, un fleuve qui sort), ou null.
   → { positions, normales, eau, index, sommets, triangles } ; seules les cases hors du terrain sont faites. */
export function grilleFaux({ W, H, relief, bord, eau = () => null }, F = FAUX_RELIEF) {
  const xs = lignesFaux(W, F), zs = lignesFaux(H, F), nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), mouille = new Float32Array(nx * nz), hs = new Float32Array(nx * nz);
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
    const x = xs[a], z = zs[b], k = b * nx + a;
    const dx = Math.max(0, -x, x - W), dz = Math.max(0, -z, z - H), d = Math.hypot(dx, dz);
    const hn = relief(x, z);
    let h = hn;
    if (d < F.colle) { const hb = bord(Math.max(0.5, Math.min(W - 0.5, x)), Math.max(0.5, Math.min(H - 0.5, z))); h = Math.min(hn, hb) - F.sous + (hn - Math.min(hn, hb) + F.sous) * lisse(0, F.colle, d); }
    const e = eau(x, z);
    if (e !== null && e < h) { h = e; mouille[k] = 1; }
    hs[k] = h; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
  }
  // les normales : la pente de la grille autour de chaque sommet
  const nor = new Float32Array(nx * nz * 3);
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
    const a0 = Math.max(0, a - 1), a1 = Math.min(nx - 1, a + 1), b0 = Math.max(0, b - 1), b1 = Math.min(nz - 1, b + 1);
    const gx = (hs[b * nx + a1] - hs[b * nx + a0]) / (xs[a1] - xs[a0]), gz = (hs[b1 * nx + a] - hs[b0 * nx + a]) / (zs[b1] - zs[b0]);
    const l = Math.hypot(gx, 1, gz), k = (b * nx + a) * 3;
    nor[k] = -gx / l; nor[k + 1] = 1 / l; nor[k + 2] = -gz / l;
  }
  const idx = [];
  for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) {
    const cx = (xs[a] + xs[a + 1]) / 2, cz = (zs[b] + zs[b + 1]) / 2;
    if (cx > 0 && cx < W && cz > 0 && cz < H) continue;                 // sous le terrain : rien
    const k = b * nx + a;
    idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const index = nx * nz > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  return { positions: pos, normales: nor, eau: mouille, index, sommets: nx * nz, triangles: idx.length / 3 };
}

/* Un fleuve qui sort du terrain, prolongé en méandres : le même tracé que le nuanceur du faux terrain (`fauxMat`, uRiv) ;
   `a` = [sortie x, z, direction x, z], `b` = [demi-largeur, phase, amplitude, graine]. Rend vrai si (x, z) est dans son lit. */
export function dansRiviere(a, b, x, z) {
  const rx = x - a[0], rz = z - a[1], dx = a[2], dz = a[3], t = rx * dx + rz * dz, o = rx * -dz + rz * dx;
  if (!(t > -30 && t < 3500)) return false;
  const tt = Math.max(t, 0), ramp = lisse(0, 80, tt), lam = 190 + 110 * b[3], lam2 = lam * 0.37;
  const cen = ramp * b[2] * (Math.sin(tt / lam + b[1]) - Math.sin(b[1]) + 0.4 * (Math.sin(tt / lam2 + b[1] * 2.3) - Math.sin(b[1] * 2.3)));
  const pente = ramp * b[2] * (Math.cos(tt / lam + b[1]) / lam + 0.4 * Math.cos(tt / lam2 + b[1] * 2.3) / lam2);
  const larg = b[0] * (1 + 0.3 * ramp * Math.sin(tt / 137 + b[3] * 6)) * Math.sqrt(1 + pente * pente);
  return Math.abs(o - cen) < larg + 2;              // (2 m de berge : le sommet le plus proche du lit descend aussi)
}
