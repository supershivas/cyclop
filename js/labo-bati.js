// Les bâtiments du champ, au labo (Jérôme, 4 déc. 2026 : « commence le labo des bâtiments » ; la proposition : docs/chantiers/batiments-et-cartes.md).
// Une maison, une ferme à cour, une église et une seconde maison, tirées de leur graine (js/bati.js), posées sur le sol du moteur du jeu. Un clic tire
// un obus là où l'on vise (le toit, un mur, le sol) : les pièces touchées s'abîment, celles qui n'ont plus de points tombent, puis tout ce qui n'est
// plus porté tombe à son tour. Trois façons de dessiner les dégâts (les variantes A, B, C) ; une douzaine de maisons pour voir la variété (D).
// Une route pavée devant eux et un chemin de terre à ornières (Jérôme, 4 déc. : « ajouter aussi des chemins et/ou routes pavées ») : un obus
// arrache les pavés, déchausse ceux du bord, en jette autour ; les gravats des bâtiments restent et s'usent sous les coups suivants.
// La caméra : glisser pour tourner, Maj ou le bouton droit pour déplacer, la molette pour zoomer. Rien n'est dans le jeu, rien n'est sauvegardé.
import { loadThree } from './three-lib.js?v=0.178.0';
import { ZOOMS, ZOOMS_JEU } from './rendu3d.js?v=0.178.0';
import { bouton, scene, maquette, texteSvg } from './labo-arcade.js?v=0.178.0';
import { genererBati, abimer, user, contient, debout, sommet } from './bati.js?v=0.178.0';
import { monterBati } from './rendu/bati.js?v=0.178.0';
import { genererRoute, abimerRoute, trace, distanceRoute } from './routes.js?v=0.178.0';
import { ROUTES } from './data/routes.js?v=0.178.0';
import { monterRoute } from './rendu/routes.js?v=0.178.0';
import { hash2 } from './lib/rng.js?v=0.178.0';

let tirage = 0, calibre = '155';                     // gardés d'un « Rejouer » à l'autre

const LOTS = {
  trois: g => [['maison', g + 1], ['ferme', g + 2], ['eglise', g + 3], ['maison', g + 4]],
  village: g => Array.from({ length: 12 }, (_, k) => ['maison', g + k + 1]),
};

export function maquetteBati(stage, R, { style = { bloc: 0.5 }, lot = 'trois' } = {}) {
  if (ZOOMS.length === ZOOMS_JEU) ZOOMS.push(32, 48, 64);
  const nettoyer = maquette(stage, ui => {
    let ctx0 = null, bats = [], routes = [], places = [], traces = [], refaire = null, coupe = false, dernier = 'Un clic : un obus là où l\'on vise.', nCoup = 0;
    const file = [];                                  // le barrage : { t, k (bâtiment), x, z }
    const cal = {};
    for (const c of ['75', '155', '220']) cal[c] = bouton(`Obus de ${c}`, () => { calibre = c; marquer(); });
    const marquer = () => { for (const [c, b] of Object.entries(cal)) b.setAttribute('aria-pressed', c === calibre ? 'true' : 'false'); };
    marquer();
    ui.haut.append(
      ...Object.values(cal),
      bouton('Barrage (12 obus)', () => { if (!ctx0) return; for (let q = 0; q < 12; q++) { const k = Math.floor(hash2(nCoup, q, 11) * bats.length), e = bats[k].b.emprise; file.push({ t: ctx0.t + q * 0.35, k, x: e.x0 + hash2(nCoup, q, 12) * (e.x1 - e.x0), z: e.z0 + hash2(nCoup, q, 13) * (e.z1 - e.z0) }); } nCoup++; }),
      bouton('Usure d\'avant la bataille', () => { for (const B of bats) { user(B.b, B.b.graine + nCoup * 7, 6); B.m.maj(); } nCoup++; dernier = 'L\'usure : six coups de décor par bâtiment, avec les mêmes règles.'; }),
      bouton('Voir dedans', () => { coupe = !coupe; for (const B of bats) B.m.regler({ coupe }); }),
      bouton('Autres graines', () => { tirage += 20; ui.rejouer(); }),
      bouton('Mêmes graines', () => { tirage = 0; ui.rejouer(); }),
      bouton('Tout relever', ui.rejouer),
      bouton('De près', () => { if (ctx0) { ctx0.rendu.placerCamera(0.5, 0.55); ctx0.rendu.vue.zoom = 6; } }),
      bouton('Vue d\'ensemble', () => { if (ctx0) { ctx0.rendu.placerCamera(ctx0.vue0.yaw, ctx0.vue0.tangage); Object.assign(ctx0.rendu.vue, { zoom: ctx0.vue0.zoom, cx: ctx0.vue0.cx, cz: ctx0.vue0.cz }); } }));

    // un obus éclate au point (x, y, z) du monde : chaque bâtiment l'encaisse dans son repère ; le moteur fait l'éclair, la fumée et le cratère
    const eclater = (x, y, z, c) => {
      let tombees = 0, appuis = 0, touchees = 0;
      for (const B of bats) {
        const res = abimer(B.b, x - B.wx, y - B.base, z - B.wz, c, 1000 * (tirage + 1) + nCoup++);
        B.m.tomber(res, ctx0.t); tombees += res.tombees.length; appuis += res.tombees.filter(t => t.cause === 'appui').length; touchees += res.touchees;
      }
      let trous = 0;
      for (const Rt of routes) if (abimerRoute(Rt.r, x, z, c, 1000 * (tirage + 1) + nCoup)) trous++;
      ctx0.tirer(c, x, z, 0);
      refaire = ctx0.t + 0.3;                         // le cratère se creuse au pas suivant : gravats et pavés se reposent alors sur le sol neuf
      dernier = `Obus de ${c} : ${touchees} pièces touchées, ${tombees} tombées${appuis ? `, dont ${appuis} faute d'appui` : ''}${trous ? ', un trou dans la chaussée' : ''}.`;
    };
    // le clic : le rayon de l'écran (deux points du sol et de 40 m plus haut qui tombent sur le même pixel), parcouru jusqu'à la première pièce debout
    const tirerAu = (px, py) => {
      const R = ctx0.rendu, G = R.versTerrain(px, py); if (G[0] < -1e4) return;
      const h0 = R.hauteurSol(G[0], G[1]), hH = h0 + 40;
      let x = G[0], z = G[1];
      for (let it = 0; it < 8; it++) {
        const [a, b] = R.versEcran(x, z, hH), [ax, bx] = R.versEcran(x + 0.5, z, hH), [az, bz] = R.versEcran(x, z + 0.5, hH);
        const j11 = (ax - a) / 0.5, j12 = (az - a) / 0.5, j21 = (bx - b) / 0.5, j22 = (bz - b) / 0.5, det = j11 * j22 - j12 * j21;
        if (Math.abs(det) < 1e-6) break;
        const ex = px - a, ey = py - b; x += (j22 * ex - j12 * ey) / det; z += (-j21 * ex + j11 * ey) / det;
      }
      const L = Math.hypot(G[0] - x, h0 - hH, G[1] - z), n = Math.ceil(L / 0.15);
      for (let q = 0; q <= n; q++) {
        const u = q / n, X = x + (G[0] - x) * u, Y = hH + (h0 - hH) * u, Z = z + (G[1] - z) * u;
        for (const B of bats) { const p = contient(B.b, X - B.wx, Y - B.base, Z - B.wz); if (p) { eclater(X, Y, Z, calibre); return; } }
      }
      eclater(G[0], h0, G[1], calibre);
    };

    return scene(ui.stage, R, {
      bloc: false, zoom: lot === 'village' ? 2 : 3, cz: 130, libre: { yaw: 0.35, tangage: 0.85 },
      // avant le premier dessin : les bâtiments et les routes sont placés, et le terrain dégagé (ni arbre ni buisson dans une maison ou sur la chaussée)
      avant: ctx => {
        const liste = LOTS[lot](tirage), zc = ctx.M.y + 130, bs = liste.map(([s, g]) => genererBati(s, g));
        if (lot === 'village') bs.forEach((b, k) => { const e = b.emprise, cx = ctx.X + ((k % 4) - 1.5) * 27, cz = zc + (Math.floor(k / 4) - 1) * 22; places.push({ b, wx: cx - (e.x0 + e.x1) / 2, wz: cz - (e.z0 + e.z1) / 2 }); });
        else {
          const larg = bs.reduce((a, b) => a + b.emprise.x1 - b.emprise.x0, 0) + 12 * (bs.length - 1);
          let cur = ctx.X - larg / 2;
          for (const b of bs) { const e = b.emprise; places.push({ b, wx: cur - e.x0, wz: zc - (e.z0 + e.z1) / 2 }); cur += e.x1 - e.x0 + 12; }
        }
        // la route pavée au sud des bâtiments, d'un bout à l'autre ; le chemin de terre qui en part vers le nord, au-delà du dernier bâtiment
        const xMax = Math.max(...places.map(p => p.wx + p.b.emprise.x1)), xMin = Math.min(...places.map(p => p.wx + p.b.emprise.x0));
        const zSud = lot === 'village' ? zc + 11 : Math.max(...places.map(p => p.wz + p.b.emprise.z1)) + 6, xc = lot === 'village' ? xMin - 10 : xMax + 9;
        traces.push(genererRoute('pavee', trace(xMin - 40, zSud, xMax + 40, zSud + 2, tirage + 5, lot === 'village' ? 0.6 : 3), tirage + 5));
        traces.push(genererRoute('chemin', trace(xc, zSud, xc + 12, zc - 70, tirage + 6, 5), tirage + 6));
        const T = ctx.B.terrain, libre = (x, z) => !places.some(p => { const e = p.b.emprise; return x > p.wx + e.x0 - 3 && x < p.wx + e.x1 + 3 && z > p.wz + e.z0 - 3 && z < p.wz + e.z1 + 3; })
          && !traces.some(r => distanceRoute(r, x, z) < ROUTES[r.sorte].largeur / 2 + 2.5);
        for (let k = T.arbres.length - 1; k >= 0; k--) if (!libre(T.arbres[k].i + 0.5, T.arbres[k].j + 0.5)) T.arbres.splice(k, 1);
        for (let k = T.buissons.length - 1; k >= 0; k--) if (!libre(T.buissons[k].i + 0.5, T.buissons[k].j + 0.5)) T.buissons.splice(k, 1);
      },
      apres: async ctx => {
        ctx0 = ctx;
        const THREE = await loadThree(), R3 = ctx.rendu;
        const lumiere = new THREE.Group(); lumiere.add(new THREE.AmbientLight(0xffffff, 1.5)); const soleil = new THREE.DirectionalLight(0xffffff, 1.9); soleil.position.set(-40, 90, 55); lumiere.add(soleil);
        R3.scene.add(lumiere);
        for (const { b, wx, wz } of places) {
          const e = b.emprise; let base = -Infinity;
          for (let x = e.x0; x <= e.x1 + 0.01; x += 2) for (let z = e.z0; z <= e.z1 + 0.01; z += 2) base = Math.max(base, R3.hauteurSol(wx + x, wz + z));
          const B = { b, wx, wz, base };
          B.m = monterBati(THREE, b, style, (x, z) => R3.hauteurSol(wx + x, wz + z) - base);
          B.m.racine.position.set(wx, base, wz); R3.scene.add(B.m.racine);
          bats.push(B);
        }
        const sol = (x, z) => R3.hauteurDessinee(x, z);
        for (const r of traces) { const m = monterRoute(THREE, r, sol); R3.scene.add(m.racine); routes.push({ r, m }); }
        // le clic (sans glisser) tire ; glisser tourne la caméra (la scène s'en charge)
        let bas = null;
        ctx.boite.addEventListener('pointerdown', e => { bas = e.button === 0 && !e.shiftKey ? [e.clientX, e.clientY] : null; });
        ctx.boite.addEventListener('pointerup', e => {
          if (!bas || Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) > 5) return;
          const r = R3.renderer.domElement.getBoundingClientRect(); tirerAu(e.clientX - r.left, e.clientY - r.top);
        });
      },
      image(dt, ctx) {
        while (file.length && file[0].t <= ctx.t) { const f = file.shift(), B = bats[f.k], y = sommet(B.b, f.x, f.z); eclater(B.wx + f.x, B.base + y, B.wz + f.z, calibre); }
        if (refaire !== null && ctx.t >= refaire) { refaire = null; for (const B of bats) B.m.maj(); for (const Rt of routes) Rt.m.maj(); }
        for (const B of bats) B.m.animer(ctx.t);
        if (lot !== 'village') for (const B of bats) {
          const e = B.b.emprise, [sx, sy] = ctx.proj(B.wx + (e.x0 + e.x1) / 2, B.wz + e.z0 - 2);
          texteSvg(ctx.svg, sx, sy, `${B.b.nom} n° ${B.b.graine}`, 11);
        }
        const boites = bats.reduce((a, B) => a + B.m.instances, 0) + routes.reduce((a, R) => a + R.m.instances, 0);
        ctx.dire([
          dernier,
          `${routes.map(R => `${R.r.nom} : ${Math.round(R.r.longueur)} m, ${R.r.trous.length} trou${R.r.trous.length > 1 ? 's' : ''}`).join(' · ')} · gravats : ${bats.reduce((a, B) => a + B.b.gravats.length, 0)} tas, ${bats.reduce((a, B) => a + B.b.gravats.filter(g => (g.usure ?? 0) > 0).length, 0)} usés`,
          `Dégâts : ${style.bloc ? `blocs de ${style.bloc * 100} cm` : 'pans d\'un mètre'} · ${boites} boîtes dessinées${coupe ? ' · vu dedans (sans toits ni étages)' : ''}`,
          ...bats.slice(0, lot === 'village' ? 4 : 4).map(B => { const r = B.b.resume; return `${B.b.nom} n° ${B.b.graine} : ${r.L} × ${r.P} m, ${r.mat}, toit de ${r.toit}, ${r.etages} niveau${r.etages > 1 ? 'x' : ''}${r.volets ? `, volets ${r.volets}` : ''}, ${r.meubles} meubles · ${debout(B.b)} / ${B.b.pieces.length} pièces debout`; }),
        ]);
      },
    });
  });
  return () => { nettoyer(); ZOOMS.length = ZOOMS_JEU; };
}
