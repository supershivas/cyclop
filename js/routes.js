/* Les routes et les chemins du champ (au labo : sujet « Les bâtiments du champ »). Logique pure : aucun DOM, aucune horloge, aucun hasard hors de
   `hash2`. Une route = un tracé (des points du monde, x et z) et sa sorte (data/routes.js) ; ses dégâts = la liste de ses trous, un par obus tombé
   sur la chaussée (rejouables : rien d'autre ne se garde). Le dessin (rendu/routes.js) lit la route et ses trous ; le cratère est celui du terrain. */
import { hash2 } from './lib/rng.js?v=0.181.0';
import { ROUTES, TROUS_ROUTE } from './data/routes.js?v=0.181.0';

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
