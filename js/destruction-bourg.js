/* Le bourg du prototype « Destruction », tiré de la graine (Jérôme, 6 déc. 2026 : « rendre les chemins et les routes plus organiques (pas lignes
   droites) ; plus de maisons le long des routes, orientations plus organiques »). Logique pure : aucun DOM, aucun hasard hors de `hash2`.

   Deux routes pavées qui serpentent, d'un bord du terrain à l'autre, se croisent au milieu (le carrefour, la place) ; des chemins partent d'elles
   en tournant, l'un d'eux fait une boucle d'une route à l'autre. Les maisons suivent les routes, des deux côtés, d'autant plus serrées qu'on est
   près du carrefour, chacune tournée vers sa route (façade ou pignon sur rue, quelques degrés de travers) ; l'église au coin de la place ; les fermes
   au bord des chemins, loin. Chaque bâtiment est tiré ici tel que le moteur le tirera (`genererBati`, même graine, même angle) : sa boîte ne touche
   ni une route ni un autre bâtiment, sinon il n'est pas posé. Rend ce que `nouvelleBataille` prend (`batis`, `routes`) et ce que la page et la
   garnison lisent (le carrefour, les places de la garnison, les postes, les entrées des renforts). Coordonnées : celles du secteur (le carré). */
import { hash2 } from './lib/rng.js?v=0.187.0';
import { genererBati } from './bati.js?v=0.187.0';
import { ROUTES } from './data/routes.js?v=0.187.0';
import { BOURG as K } from './data/destruction.js?v=0.187.0';

// Une courbe lisse (Catmull-Rom) par des points de passage, échantillonnée tous les `pas` m
function lisser(ctrl, pas) {
  const out = [];
  for (let k = 0; k + 1 < ctrl.length; k++) {
    const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(ctrl.length - 1, k + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / pas));
    for (let q = k ? 1 : 0; q <= n; q++) {
      const t = q / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

// Le long d'un tracé : le point et la tangente à l'abscisse s (m)
function le_long(pts, s) {
  for (let k = 0; k + 1 < pts.length; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], l = Math.hypot(x1 - x0, y1 - y0);
    if (s <= l || k + 2 === pts.length) { const u = Math.min(1, s / l); return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, tx: (x1 - x0) / l, ty: (y1 - y0) / l }; }
    s -= l;
  }
  return null;
}
const longueur = pts => pts.reduce((a, p, k) => a + (k ? Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0);
function distSeg(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
}

export function genererBourg(graine, T) {
  const h = (k, q) => hash2(graine | 0, k, 900 + q);
  const W = T.largeur, H = T.hauteur, mx = T.marges.x, my = T.marges.y, R = K.routes;
  // ─── les deux routes pavées : des points de passage tous les `pas` m, qui ondulent sur deux fréquences ───
  const ph = [h(1, 1), h(1, 2), h(1, 3), h(1, 4)].map(u => u * 6.28);
  const ctrlA = [], ctrlB = [];
  for (let x = -mx, k = 0; x <= W + mx + 1; x += R.pas, k++)
    ctrlA.push([x + (h(k, 5) - 0.5) * R.pas * 0.3, H * R.yA + R.ample * Math.sin(x / R.onde + ph[0]) + R.ample2 * Math.sin(x / (R.onde * 0.37) + ph[1]) + (h(k, 6) - 0.5) * R.bruit]);
  for (let y = -my, k = 0; y <= H + my + 1; y += R.pas, k++)
    ctrlB.push([W * R.xB + R.ample * Math.sin(y / R.onde + ph[2]) + R.ample2 * Math.sin(y / (R.onde * 0.37) + ph[3]) + (h(k, 7) - 0.5) * R.bruit, y + (h(k, 8) - 0.5) * R.pas * 0.3]);
  const A = lisser(ctrlA, R.echantillon), Bv = lisser(ctrlB, R.echantillon);
  // le carrefour : le point de A le plus proche de B
  let C = null, dC = Infinity, sA = 0, sB = 0;
  { let s = 0; for (let k = 0; k < A.length; k++) { if (k) s += Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1]); let t = 0;
    for (let q = 0; q < Bv.length; q++) { if (q) t += Math.hypot(Bv[q][0] - Bv[q - 1][0], Bv[q][1] - Bv[q - 1][1]); const d = Math.hypot(A[k][0] - Bv[q][0], A[k][1] - Bv[q][1]); if (d < dC) { dC = d; C = [A[k][0], A[k][1]]; sA = s; sB = t; } } } }
  const routes = [{ s: 'pavee', points: A, ondule: 0 }, { s: 'pavee', points: Bv, ondule: 0 }];      // (`ondule` 0 : le moteur garde le tracé tel quel)
  // ─── les chemins : ils partent d'une route pavée, de travers, et tournent en marchant ───
  K.chemins.forEach((Ch, k) => {
    const base = Ch.route === 0 ? A : Bv, s0 = (Ch.route === 0 ? sA : sB) + Ch.depuis * (0.85 + 0.3 * h(k, 20));
    const P = le_long(base, s0); if (!P) return;
    let a = Math.atan2(P.ty, P.tx) + Ch.cote * (Math.PI / 2) + (h(k, 21) - 0.5) * 0.7;
    const ctrl = [[P.x, P.y]];
    let x = P.x, y = P.y;
    if (Ch.rejoint !== undefined) {
      // la boucle : elle s'écarte en arc, puis finit sur l'autre route pavée, au point le plus proche de là où elle allait
      const autre = Ch.rejoint === 0 ? A : Bv, vx = P.x + Math.cos(a) * Ch.longueur, vy = P.y + Math.sin(a) * Ch.longueur;
      let best = null, bd = Infinity;
      for (const p of autre) { const d = Math.hypot(p[0] - vx, p[1] - vy); if (d < bd) { bd = d; best = p; } }
      const mx2 = (P.x + best[0]) / 2, my2 = (P.y + best[1]) / 2, dx = best[0] - P.x, dy = best[1] - P.y, l = Math.hypot(dx, dy) || 1;
      const bombe = (0.18 + 0.12 * h(k, 22)) * l * (h(k, 23) < 0.5 ? -1 : 1);
      ctrl.push([P.x + dx * 0.25 + (-dy / l) * bombe * 0.7, P.y + dy * 0.25 + (dx / l) * bombe * 0.7], [mx2 + (-dy / l) * bombe, my2 + (dx / l) * bombe],
        [P.x + dx * 0.75 + (-dy / l) * bombe * 0.6, P.y + dy * 0.75 + (dx / l) * bombe * 0.6], [best[0], best[1]]);
    } else for (let q = 0; q < Ch.longueur / K.cheminPas; q++) {
      a += (h(k, 30 + q) - 0.5) * K.cheminTourne; x += Math.cos(a) * K.cheminPas; y += Math.sin(a) * K.cheminPas;
      ctrl.push([x, y]);
      if (x < -mx || y < -my || x > W + mx || y > H + my) break;
    }
    routes.push({ s: 'chemin', points: lisser(ctrl, R.echantillon), ondule: 0 });
  });
  // les segments des routes, pour les distances (avec leur demi-largeur)
  const segs = [];
  routes.forEach((r, k) => { const d = ROUTES[r.s].largeur / 2; for (let q = 0; q + 1 < r.points.length; q++) segs.push({ a: r.points[q], b: r.points[q + 1], d, k }); });
  // aucune case de chaussée sous la boîte d'un bâtiment, ni à un mètre autour (la règle de `poserBatis` : les cases entières, leur centre)
  const loinDesRoutes = (x0, y0, x1, y1) => {
    const proches = segs.filter(S => Math.min(S.a[0], S.b[0]) < x1 + 12 && Math.max(S.a[0], S.b[0]) > x0 - 12 && Math.min(S.a[1], S.b[1]) < y1 + 12 && Math.max(S.a[1], S.b[1]) > y0 - 12);
    if (!proches.length) return true;
    for (let j = Math.floor(y0 - 1); j <= Math.ceil(y1 + 1); j++) for (let i = Math.floor(x0 - 1); i <= Math.ceil(x1 + 1); i++)
      for (const S of proches) if (distSeg(i + 0.5, j + 0.5, S.a, S.b) < S.d + 0.3) return false;
    return true;
  };

  // ─── les bâtiments : tirés comme le moteur les tirera (graine de la place, angle), posés s'ils ne touchent rien ───
  const batis = [], boites = [];
  const dans = (x, y, m) => x > m && y > m && x < W - m && y < H - m;
  function poser(s, x, y, tour) {
    const k = batis.length, b = genererBati(s, Math.floor(hash2(graine | 0, k, 661) * 1e6), tour), e = b.emprise;
    const w = (e.x1 - e.x0) / 2, d = (e.z1 - e.z0) / 2, bx = [x - w, y - d, x + w, y + d];
    if (!dans(x, y, K.bord) || boites.some(o => bx[0] < o[2] + K.entre && bx[2] > o[0] - K.entre && bx[1] < o[3] + K.entre && bx[3] > o[1] - K.entre)) return false;
    if (!loinDesRoutes(...bx)) return false;
    batis.push({ s, x, y, tour, fixe: true, usure: 0 }); boites.push(bx);
    return true;
  }
  // la demi-étendue d'une boîte (demi-côtés a le long de son x, b le long de son z, tournée de θ) dans la direction (nx, ny)
  const etendue = (a, b, th, nx, ny) => a * Math.abs(Math.cos(th) * nx - Math.sin(th) * ny) + b * Math.abs(Math.sin(th) * nx + Math.cos(th) * ny);
  // le quart de tour qui tourne le z du bâtiment (sa façade) vers (ux, uy)
  const versFace = (ux, uy) => Math.atan2(ux, uy) / (Math.PI / 2);

  // l'église au coin de la place, la nef le long de la grand-rue
  {
    const n0 = Math.sign(h(2, 1) - 0.5) || 1, d0 = h(2, 2) < 0.5 ? -1 : 1;
    essais: for (const n of [n0, -n0]) for (const d of [d0, -d0]) for (const recul of [K.eglise.recul, K.eglise.recul + 8, K.eglise.recul + 16]) {
      const Q = le_long(A, sA + K.eglise.decale * d), ox = -Q.ty * n, oy = Q.tx * n, x = Q.x + ox * recul, y = Q.y + oy * recul;
      if (poser('eglise', x, y, versFace(-ox, -oy) + (h(2, 3) - 0.5) * 0.06)) break essais;
    }
  }
  // les fermes : au bord des chemins, loin du carrefour
  let nf = 0;
  [...routes.slice(2), ...routes.slice(0, 2)].forEach((r, k) => {
    if (nf >= K.fermes.n) return;
    const L = longueur(r.points), dl = ROUTES[r.s].largeur / 2;
    for (let q = 0; q < 12 && nf < K.fermes.n; q++) {
      const s = L * (0.2 + 0.065 * q + 0.05 * h(k, 60 + q)), P = le_long(r.points, s);
      if (!P || Math.hypot(P.x - C[0], P.y - C[1]) < K.fermes.loin) continue;
      const cote = h(k, 70 + q) < 0.5 ? -1 : 1, nx = -P.ty * cote, ny = P.tx * cote, tour = versFace(-nx, -ny) + (h(k, 80 + q) - 0.5) * 0.1;
      const b0 = genererBati('ferme', Math.floor(hash2(graine | 0, batis.length, 661) * 1e6)), e = b0.emprise;
      const recul = dl + 3 + etendue((e.x1 - e.x0) / 2, (e.z1 - e.z0) / 2, tour * Math.PI / 2, nx, ny);
      if (poser('ferme', P.x + nx * recul, P.y + ny * recul, tour)) { nf++; break; }
    }
  });

  // les maisons le long des routes : des deux côtés, à pas irréguliers ; plus serrées près du carrefour
  routes.forEach((r, k) => {
    const pavee = r.s === 'pavee', dl = ROUTES[r.s].largeur / 2, L = longueur(r.points), D = pavee ? K.maisons.pavee : K.maisons.chemin;
    for (const cote of [-1, 1]) {
      let s = D.pas[0] * h(k * 7 + cote, 40), q = 0;
      while (s < L) {
        q++;
        const P = le_long(r.points, s), u = h(k * 131 + q, 41 + cote);
        s += D.pas[0] + (D.pas[1] - D.pas[0]) * h(k * 131 + q, 43 + cote);
        if (!P) break;
        const dCentre = Math.hypot(P.x - C[0], P.y - C[1]);
        if (dCentre < K.place) continue;      // (la place du carrefour reste libre)
        if (u > Math.max(0, Math.min(D.max, D.pres - dCentre / D.portee))) continue;
        const nx = -P.ty * cote, ny = P.tx * cote;                     // vers le côté
        // façade sur rue, ou pignon sur rue (un quart de tour de plus), de travers de quelques degrés
        const pignon = h(k * 131 + q, 44 + cote) < K.maisons.pignon;
        const tour = versFace(-nx, -ny) + (pignon ? 1 : 0) + (h(k * 131 + q, 45 + cote) - 0.5) * K.maisons.travers;
        const b0 = genererBati('maison', Math.floor(hash2(graine | 0, batis.length, 661) * 1e6)), e = b0.emprise;
        const ext = etendue((e.x1 - e.x0) / 2, (e.z1 - e.z0) / 2, tour * Math.PI / 2, nx, ny);
        const recul = dl + K.maisons.trottoir + ext + h(k * 131 + q, 46 + cote) * K.maisons.recul;
        poser('maison', P.x + nx * recul, P.y + ny * recul, tour);
      }
    }
  });
  // ─── la garnison, les postes, les entrées ───
  const surA = s => { const P = le_long(A, s); return P && dans(P.x, P.y, 20) ? P : null; };
  const surB = s => { const P = le_long(Bv, s); return P && dans(P.x, P.y, 20) ? P : null; };
  const garnison = [surA(sA - K.garnison.ecart), { x: C[0], y: C[1] }, surA(sA + K.garnison.ecart)].map((P, k) => P ?? surB(sB + (k - 1) * K.garnison.ecart) ?? { x: C[0] + (k - 1) * 40, y: C[1] });
  const postes = [];
  for (const r of routes) {
    const L = longueur(r.points);
    for (let s = 0; s < L; s += K.postes) { const P = le_long(r.points, s); if (P && dans(P.x, P.y, 15) && !postes.some(([x, y]) => Math.hypot(x - P.x, y - P.y) < K.postes * 0.6)) postes.push([P.x, P.y]); }
  }
  // les entrées des renforts : où chaque route pavée sort du carré (le côté du carré donne le sens de la marche)
  const entrees = [];
  for (const r of routes.slice(0, 2)) for (const bout of [0, 1]) {
    const pts = bout ? [...r.points].reverse() : r.points;
    const k = pts.findIndex(([x, y]) => dans(x, y, 0)); if (k <= 0) continue;
    const [x, y] = pts[k], dg = x, dd = W - x, dh = y, db = H - y, m = Math.min(dg, dd, dh, db);
    entrees.push({ x, y, sens: m === dg ? [-1, 0] : m === dd ? [1, 0] : m === dh ? [0, -1] : [0, 1] });
  }
  return { batis, routes, centre: C, garnison, postes, entrees };
}
