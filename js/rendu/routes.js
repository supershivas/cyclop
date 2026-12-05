// Le dessin des routes et des chemins (labo ; la règle : js/routes.js). Pavés posés en rangs décalés sur le sol dessiné, bordures, bornes ;
// chemin de terre en cases, deux ornières, l'herbe au milieu. Un trou ôte les pavés, déchausse ceux du bord (de travers, soulevés : davantage
// à chaque coup), en jette quelques-uns autour. Le rendu ne modifie jamais l'état.
import { COULEURS_BATI as K } from '../palette.js?v=0.185.0';
import { ROUTES, TROUS_ROUTE } from '../data/routes.js?v=0.185.0';
import { cellules, etatCellule } from '../routes.js?v=0.185.0';
import { hash2 } from '../lib/rng.js?v=0.185.0';

// Les boîtes d'une route : { x, y, z, w, h, d, rx, ry, c } dans le monde ; `sol(x, z)` : la hauteur du sol dessiné
// `garde(x, z)` (le jeu) : faux là où rien ne se pose (une tranchée, l'eau : la chaussée y est coupée)
export function boitesRoute(r, sol, garde = null) {
  const S = ROUTES[r.sorte], c = S.cellule, out = [], cels = cellules(r);
  const B = (x, y, z, w, h, d, col, rx = 0, ry = 0) => { if (!garde || garde(x, z)) out.push({ x, y, z, w, h, d, c: col, rx, ry }); };
  cels.forEach((cel, k) => {
    const e = etatCellule(r, cel, k), ry = Math.atan2(cel.tx, cel.tz);
    let col, h, w = c - 0.04;
    if (r.sorte === 'pavee') { const q = hash2(k, r.graine, 711); col = q < 0.18 ? K.paveSombre : q > 0.88 ? K.paveClair : K.pave; h = 0.16; }
    else {
      const a = Math.abs(cel.o); h = 0.06; w = c;
      col = a > 0.5 && a < 1.0 ? K.orniere : a < 0.3 ? K.herbeChemin : (hash2(k, r.graine, 712) < 0.3 ? K.cheminClair : K.chemin);
      if (a > 0.5 && a < 1.0) h = 0.03;
    }
    if (e?.etat === 'arrache') {
      // une part des pavés arrachés est jetée autour du trou, couchée de travers
      if (r.sorte === 'pavee' && hash2(k, e.trou.n, 713) < TROUS_ROUTE.projetes) {
        const a = Math.atan2(cel.z - e.trou.z, cel.x - e.trou.x) + (hash2(k, e.trou.n, 714) - 0.5), d = e.trou.r * (1.3 + 1.6 * hash2(k, e.trou.n, 715));
        const x = e.trou.x + Math.cos(a) * d, z = e.trou.z + Math.sin(a) * d;
        B(x, sol(x, z) + 0.12, z, w, h, w, col, (hash2(k, 1, 716) - 0.5) * 1.6, a);
      }
      return;
    }
    let y = sol(cel.x, cel.z) + h / 2 + 0.02, rx = 0, ry2 = ry, x = cel.x, z = cel.z;
    if (e?.etat === 'dechausse') {
      const f = e.force;
      rx = (hash2(k, 2, 716) - 0.5) * 0.9 * f; ry2 += (hash2(k, 3, 716) - 0.5) * 0.8 * f; y += 0.1 * f * hash2(k, 4, 716);
      x += (hash2(k, 5, 716) - 0.5) * 0.2 * f; z += (hash2(k, 6, 716) - 0.5) * 0.2 * f;
      if (r.sorte === 'chemin') col = hash2(k, 7, 716) < 0.5 * f ? K.orniere : col;
    }
    B(x, y, z, w, h, w, col, rx, ry2);
  });
  // les bordures (un bloc d'un mètre de chaque côté) et les bornes
  if (S.bordure || S.bornes) {
    const demi = S.largeur / 2 + 0.15;
    for (const t of r.troncons) for (let u = 0.5; u < t.l; u += 1) {
      const s = t.s0 + u, cx = t.x0 + t.tx * u, cz = t.z0 + t.tz * u, ry = Math.atan2(t.tx, t.tz);
      for (const cote of [-1, 1]) {
        const x = cx - t.tz * demi * cote, z = cz + t.tx * demi * cote, k = Math.round(s) * 2 + (cote > 0 ? 1 : 0);
        const e = etatCellule(r, { x, z }, k + 90000);
        if (e?.etat === 'arrache') continue;
        const f = e?.force ?? 0;
        if (S.bordure) B(x, sol(x, z) + 0.12 + 0.06 * f, z, 0.28, 0.26, 0.98, K.bordure, (hash2(k, 8, 716) - 0.5) * 0.5 * f, ry + (hash2(k, 9, 716) - 0.5) * 0.5 * f);
        if (S.bornes && cote > 0 && Math.abs(s % S.bornes - S.bornes / 2) < 0.5) {
          const xb = cx - t.tz * (demi + 0.6), zb = cz + t.tx * (demi + 0.6), yb = sol(xb, zb);
          B(xb, yb + 0.35, zb, 0.42, 0.7, 0.26, K.bordure, 0, ry); B(xb, yb + 0.75, zb, 0.44, 0.16, 0.28, K.borneRouge, 0, ry);
        }
      }
    }
  }
  return out;
}

// La route dans la scène : des instances par couleur, refaites par `maj()` (après un trou, une fois le cratère creusé)
export function monterRoute(THREE, r, sol) {
  const racine = new THREE.Group(), geo = new THREE.BoxGeometry(1, 1, 1), mats = new Map();
  const mat = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: new THREE.Color(c) })); return mats.get(c); };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  let instances = 0;
  function maj() {
    const par = new Map();
    for (const o of boitesRoute(r, sol)) { if (!par.has(o.c)) par.set(o.c, []); e3.set(o.rx, o.ry, 0); q4.setFromEuler(e3); par.get(o.c).push(m4.compose(v3.set(o.x, o.y, o.z), q4, s3.set(o.w, o.h, o.d)).clone()); }
    for (const m of racine.children) m.dispose?.();
    racine.clear(); instances = 0;
    for (const [c, l] of par) { const im = new THREE.InstancedMesh(geo, mat(c), l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; racine.add(im); instances += l.length; }
  }
  maj();
  return { racine, maj, get instances() { return instances; }, detruire() { geo.dispose(); for (const m of mats.values()) m.dispose(); } };
}
