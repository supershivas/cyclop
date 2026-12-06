/* La campagne du prototype « Destruction » (Jérôme, 6 déc. 2026 : « ajouter champs, cimetières ») : ce que le bourg a tracé (destruction-bourg.js),
   posé dans le terrain de la bataille, une fois, avant le premier dessin. Logique pure : aucun DOM, aucun hasard hors de `hash2`.

   - Un labour : la terre nue, des sillons (une rangée sur deux creusée d'un quart, le long de l'axe du champ) ; les obus y creusent comme ailleurs.
   - Un chaume : des bandes d'herbe rase et de terre, de deux mètres.
   - Un pré : l'herbe drue, une haie autour (des buissons du terrain, avec des trous) ; les vaches y paissent.
   - Le cimetière : les tombes du moteur (`T.vestiges`, vestiges.js : un obus couche les croix), une haie autour.
   Ni arbre ni buisson dans un champ ; quelques arbres restent dans les prés. Les nombres : `CAMPAGNE` de js/data/destruction.js. */
import { hash2 } from './lib/rng.js?v=0.188.2';
import { CAMPAGNE as K } from './data/destruction.js?v=0.188.2';

export function amenager(T, bourg, marges, graine) {
  const ox = marges.x, oy = marges.y, W = T.W;
  const dansRect = (Z, x, y) => { const dx = x - Z.cx, dy = y - Z.cy; return Math.abs(dx * Z.ux + dy * Z.uy) < Z.a && Math.abs(-dx * Z.uy + dy * Z.ux) < Z.b; };
  const haie = [];
  bourg.champs.forEach((Z, k) => {
    const r = Math.hypot(Z.a, Z.b) + 1;
    for (let j = Math.floor(Z.cy - r); j <= Math.ceil(Z.cy + r); j++) for (let i = Math.floor(Z.cx - r); i <= Math.ceil(Z.cx + r); i++) {
      const x = i + 0.5, y = j + 0.5;
      if (!dansRect(Z, x, y)) continue;
      const c = (j + oy) * W + i + ox, v = -(x - Z.cx) * Z.uy + (y - Z.cy) * Z.ux + Z.b;      // v : en travers de l'axe, de 0 à 2b
      if (T.route?.[c]) continue;
      if (Z.sorte === 'labour') { T.herbe[c] = 0; if (Math.floor(v / K.sillon) % 2 === 0) T.diff[c] = Math.min(T.diff[c], -1); }
      else if (Z.sorte === 'chaume') T.herbe[c] = Math.floor(v / K.bande) % 2 ? 1 : 0;
      else T.herbe[c] = 3;
    }
    // ni arbre ni buisson dans un champ (un pré garde quelques arbres)
    const dans = (q) => dansRect(Z, q.i + 0.5 - ox, q.j + 0.5 - oy);
    T.buissons = T.buissons.filter(b => !dans(b));
    T.arbres = T.arbres.filter((a, q) => !dans(a) || (Z.sorte === 'pre' && hash2(q, k, 131) < K.arbresPre));
    if (Z.sorte === 'pre') haie.push(...bordure(Z, k, K.haiePre));
  });
  // le cimetière : les tombes, la haie
  const Ci = bourg.cimetiere;
  if (Ci) {
    T.vestiges = { fils: T.vestiges?.fils ?? [], tombes: [...(T.vestiges?.tombes ?? []), ...Ci.tombes.map(t => ({ x: t.x + ox, z: t.y + oy, ry: t.ry, cim: 1, tombee: 0 }))], version: (T.vestiges?.version ?? 0) + 1 };
    for (const [x, y] of Ci.haie) haie.push([x, y]);
    T.arbres = T.arbres.filter(a => !dansRect({ ...Ci, a: Ci.a + 1, b: Ci.b + 1 }, a.i + 0.5 - ox, a.j + 0.5 - oy));
    T.buissons = T.buissons.filter(b => !dansRect({ ...Ci, a: Ci.a + 1, b: Ci.b + 1 }, b.i + 0.5 - ox, b.j + 0.5 - oy));
  }
  for (const [x, y] of haie) {
    const i = Math.floor(x) + ox, j = Math.floor(y) + oy;
    if (i < 0 || j < 0 || i >= W || j >= T.H || T.route?.[j * W + i]) continue;
    T.buissons.push({ i, j, v: Math.floor(hash2(i, j, graine + 132) * 3), detruit: 0 });
  }
  T.versionHerbe++; T.version++;

  // une haie le long du bord d'un enclos, un buisson tous les `pas` m, avec des trous (`trous`) ; l'entrée du pré, côté route, reste ouverte
  function bordure(Z, k, H) {
    const out = [];
    const tour = [[-Z.a, -Z.b, Z.a, -Z.b], [Z.a, -Z.b, Z.a, Z.b], [Z.a, Z.b, -Z.a, Z.b], [-Z.a, Z.b, -Z.a, -Z.b]];
    tour.forEach(([u0, v0, u1, v1], cote) => {
      const L = Math.hypot(u1 - u0, v1 - v0);
      for (let s = 0, q = 0; s < L; s += H.pas, q++) {
        if (hash2(k * 4 + cote, q, 133) < H.trous) continue;
        if (cote === 0 && Math.abs(u0 + (u1 - u0) * s / L) < H.entree) continue;
        const u = u0 + (u1 - u0) * s / L, v = v0 + (v1 - v0) * s / L;
        out.push([Z.cx + Z.ux * u - Z.uy * v, Z.cy + Z.uy * u + Z.ux * v]);
      }
    });
    return out;
  }
}
