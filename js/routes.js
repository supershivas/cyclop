/* Les routes et les chemins du champ (au labo : sujet « Les bâtiments du champ »). Logique pure : aucun DOM, aucune horloge, aucun hasard hors de
   `hash2`. Une route = un tracé (des points du monde, x et z) et sa sorte (data/routes.js) ; ses dégâts = la liste de ses trous, un par obus tombé
   sur la chaussée (rejouables : rien d'autre ne se garde). Le dessin (rendu/routes.js) lit la route et ses trous ; le cratère est celui du terrain. */
import { hash2 } from './lib/rng.js?v=0.188.2';
import { ROUTES, TROUS_ROUTE, POSE_ROUTES as P } from './data/routes.js?v=0.188.2';

// Un tracé qui ondule un peu entre deux bouts, tiré de la graine (un point par mètre)
export function trace(x0, z0, x1, z1, graine, ampleur = 3) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L)), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, pts = [];
  const ph = hash2(graine, 1, 701) * 6.28, ph2 = hash2(graine, 2, 701) * 6.28;
  for (let k = 0; k <= n; k++) {
    const u = k / n, o = ampleur * (Math.sin(u * Math.PI * 1.3 + ph) * 0.7 + Math.sin(u * Math.PI * 3.1 + ph2) * 0.3) * Math.sin(u * Math.PI);
    pts.push([x0 + (x1 - x0) * u + nx * o, z0 + (z1 - z0) * u + nz * o]);
  }
  return pts;
}

export function genererRoute(sorte, points, graine) {
  const troncons = []; let s = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const [x0, z0] = points[k], [x1, z1] = points[k + 1], l = Math.hypot(x1 - x0, z1 - z0);
    troncons.push({ x0, z0, x1, z1, l, s0: s, tx: (x1 - x0) / l, tz: (z1 - z0) / l }); s += l;
  }
  return { sorte, nom: ROUTES[sorte].nom, graine: graine | 0, points, troncons, longueur: s, trous: [], version: 0 };
}

// la distance d'un point au tracé, et l'abscisse le long du tracé du point le plus proche
export function projeterRoute(r, x, z) {
  let m = Infinity, sm = 0;
  for (const t of r.troncons) {
    const u = Math.max(0, Math.min(t.l, (x - t.x0) * t.tx + (z - t.z0) * t.tz)), d = Math.hypot(x - t.x0 - t.tx * u, z - t.z0 - t.tz * u);
    if (d < m) { m = d; sm = t.s0 + u; }
  }
  return { d: m, s: sm };
}
// la distance d'un point au tracé
export function distanceRoute(r, x, z) {
  let m = Infinity;
  for (const t of r.troncons) {
    const u = Math.max(0, Math.min(t.l, (x - t.x0) * t.tx + (z - t.z0) * t.tz));
    m = Math.min(m, Math.hypot(x - t.x0 - t.tx * u, z - t.z0 - t.tz * u));
  }
  return m;
}

// Un obus éclate en (x, z) : s'il touche la chaussée (ou son bord, à un rayon près), un trou de plus. Rend le trou, ou null.
export function abimerRoute(r, x, z, cal, n) {
  if (!TROUS_ROUTE[cal]) return null;                  // (un calibre sans trou de route : la balle de la mitrailleuse à la main)
  const R = TROUS_ROUTE[cal] * (0.85 + 0.3 * hash2(n, r.graine, 702));
  if (distanceRoute(r, x, z) > ROUTES[r.sorte].largeur / 2 + R * TROUS_ROUTE.dechausse) return null;
  const t = { x, z, r: R, n };
  r.trous.push(t); r.version++;
  return t;
}

// Les cellules de la chaussée (pavés ou cases du chemin), dans l'ordre du tracé : { x, z, s, o (décalage en travers), tx, tz }
export function cellules(r) {
  const S = ROUTES[r.sorte], c = S.cellule, out = [], demi = S.largeur / 2;
  let rang = 0;
  for (let s = c / 2; s < r.longueur; s += c, rang++) {
    const t = r.troncons.find(q => s >= q.s0 && s <= q.s0 + q.l) ?? r.troncons[r.troncons.length - 1], u = s - t.s0;
    const cx = t.x0 + t.tx * u, cz = t.z0 + t.tz * u, decal = r.sorte === 'pavee' && rang % 2 ? c / 2 : 0;
    for (let o = -demi + c / 2 + decal; o < demi - c / 4; o += c) out.push({ x: cx - t.tz * o, z: cz + t.tx * o, s, o, tx: t.tx, tz: t.tz, rang });
  }
  return out;
}

/* Ce que les trous font à une cellule : 'arrache' (elle n'est plus là), 'dechausse' (soulevée, de travers, d'autant plus que les trous s'ajoutent)
   ou null. Le bord d'un trou est irrégulier (un hachage par cellule). */
export function etatCellule(r, cel, k) {
  let force = 0;
  for (const t of r.trous) {
    const d = Math.hypot(cel.x - t.x, cel.z - t.z) / t.r;
    if (d < 1 + 0.3 * (hash2(k, t.n, 703) - 0.5)) return { etat: 'arrache', trou: t };
    if (d < TROUS_ROUTE.dechausse) force += 1 - (d - 1) / (TROUS_ROUTE.dechausse - 1);
  }
  return force > 0 ? { etat: 'dechausse', force: Math.min(2, force) } : null;
}

/* Les routes d'un secteur posées sur son terrain (v0.182.0) : `places` = [{ s: 'pavee' | 'chemin', points: [[x, y], …] }] en coordonnées du
   secteur (un point peut être dans les marges, jusqu'au bord du terrain). Pose `T.routes` (les routes, en coordonnées du terrain ; leurs trous
   viennent des obus : `impact` de terrain.js) et `T.route` (Uint8Array : 1 la chaussée d'une route pavée, 2 un chemin, 0 ailleurs) ; ôte les
   arbres et les buissons de la chaussée et de ses abords ; plante les platanes des routes pavées. Le même terrain pour la même graine. */
export function poserRoutes(T, places, marges, graine) {
  T.routes = []; T.route = new Uint8Array(T.W * T.H);
  if (!places?.length) return T.routes;
  places.forEach((Pl, k) => {
    if (!ROUTES[Pl.s] || !(Pl.points?.length >= 2)) return;
    const g = Math.floor(hash2(graine | 0, k, 721) * 1e6), pts = [];
    for (let q = 0; q + 1 < Pl.points.length; q++) {
      const [x0, y0] = Pl.points[q], [x1, y1] = Pl.points[q + 1];
      const t = trace(x0 + marges.x, y0 + marges.y, x1 + marges.x, y1 + marges.y, g + q, Pl.ondule ?? P.ondule);      // (`ondule` d'une place : un tracé déjà dessiné à la main, prototype « Destruction »)
      pts.push(...(q ? t.slice(1) : t));
    }
    // (dans le terrain seulement : un tracé qui en sort est coupé au bord)
    const dedans = pts.filter(([x, z]) => x >= 0 && z >= 0 && x <= T.W && z <= T.H);
    if (dedans.length >= 2) T.routes.push({ ...genererRoute(Pl.s, dedans, g), k });      // (k : sa place dans le secteur)
  });
  // la chaussée, case par case ; ce qui pousse dessus s'en va
  for (const r of T.routes) {
    const demi = ROUTES[r.sorte].largeur / 2, code = r.sorte === 'pavee' ? 1 : 2;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of r.points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const m = demi + P.degage + 1;
    for (let j = Math.max(0, Math.floor(z0 - m)); j < Math.min(T.H, Math.ceil(z1 + m)); j++) for (let i = Math.max(0, Math.floor(x0 - m)); i < Math.min(T.W, Math.ceil(x1 + m)); i++) {
      const d = distanceRoute(r, i + 0.5, j + 0.5);
      if (d < demi && !T.profond[j * T.W + i] && T.route[j * T.W + i] !== 1) T.route[j * T.W + i] = code;      // (une route pavée passe avant un chemin)
    }
    for (const L of [T.arbres, T.buissons]) if (L) for (let q = L.length - 1; q >= 0; q--) if (distanceRoute(r, L[q].i + 0.5, L[q].j + 0.5) < demi + P.degage) L.splice(q, 1);
  }
  // les chemins creux : la chaussée et ses talus descendent (la base du terrain : ce n'est pas un trou d'obus) ; `T.creux` : les cases à l'abri
  const C = P.creux;
  T.creux = null;
  T.routes.forEach((r, k) => {
    if (!places[r.k]?.creux) return;
    T.creux ??= new Uint8Array(T.W * T.H);
    const demi = ROUTES[r.sorte].largeur / 2, m = demi + C.talus + 1;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of r.points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let j = Math.max(0, Math.floor(z0 - m)); j < Math.min(T.H, Math.ceil(z1 + m)); j++) for (let i = Math.max(0, Math.floor(x0 - m)); i < Math.min(T.W, Math.ceil(x1 + m)); i++) {
      const c = j * T.W + i;
      if (T.profond[c]) continue;
      const { d, s } = projeterRoute(r, i + 0.5, j + 0.5);
      if (d >= demi + C.talus) continue;
      const bout = Math.min(1, s / C.bouts, (r.longueur - s) / C.bouts), prof = Math.round(C.prof * bout * (d < demi ? 1 : 0.5));
      if (prof <= 0) continue;
      T.base[c] -= prof;
      if (d < demi && prof >= C.abriDes) T.creux[c] = 1;
    }
  });
  // les platanes des routes pavées : en rangs, des deux côtés, pas dans l'eau ni sur une autre chaussée
  const A = P.platanes;
  T.routes.forEach((r, k) => {
    if (r.sorte !== 'pavee') return;
    const ecart = ROUTES.pavee.largeur / 2 + A.ecart;
    for (const t of r.troncons) for (let s = Math.ceil(t.s0 / A.pas) * A.pas; s < t.s0 + t.l; s += A.pas) for (const cote of [-1, 1]) {
      const u = s - t.s0, x = t.x0 + t.tx * u - t.tz * ecart * cote, z = t.z0 + t.tz * u + t.tx * ecart * cote, i = Math.floor(x), j = Math.floor(z);
      if (i < 0 || j < 0 || i >= T.W || j >= T.H || hash2(Math.round(s), k * 2 + (cote > 0 ? 1 : 0), 722) > A.part) continue;
      const c = j * T.W + i;
      if (T.profond[c] || T.route[c] || T.routes.some(o => distanceRoute(o, i + 0.5, j + 0.5) < ROUTES[o.sorte].largeur / 2 + 0.5)) continue;
      T.arbres.push({ i, j, v: Math.floor(hash2(i, j, 723) * 4), abattu: 0, platane: 1 });
    }
  });
  return T.routes;
}

// Un obus sur le terrain : un trou dans chaque route touchée (appelé par `impact` de terrain.js, en jeu comme au rejeu d'une partie relue)
export function trouerRoutes(T, x, y, cal, n) {
  for (const r of T.routes ?? []) abimerRoute(r, x, y, cal, n);
}
