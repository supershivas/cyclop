/* Les vaches du prototype « Destruction » (Jérôme, 6 déc. 2026 : « des vaches », « vivantes ») : la règle, puis le dessin (`creerDessinVaches`).
   Un troupeau par pré du bourg. Au calme, elles broutent, font quelques pas, reviennent dans leur pré. Un coup tombé près d'elles les fait fuir à
   l'opposé, au galop, puis elles se calment où elles sont et rentrent au pas. Un obus les tue (un peu plus loin que les hommes : elles sont
   grosses) ; l'onde de la Colère les tue comme les hommes et les jette en l'air, d'autant plus loin qu'elles étaient près. Mortes, elles restent
   couchées sur le flanc. Elles évitent les murs (la boîte des bâtiments). La règle n'a aucun hasard hors de `hash2` et ne lit que la bataille
   (les coups, l'onde) ; le dessin ne la modifie jamais. Nombres : `VACHES` de js/data/destruction.js. */
import { hash2 } from './lib/rng.js?v=0.188.3';
import { CALIBRES } from './data/calibres.js?v=0.188.3';
import { VACHES as K, COLERE } from './data/destruction.js?v=0.188.3';

const CALME = 0, FUITE = 1, MORTE = 2;

export function creerVaches(bourg, marges, graine) {
  const V = [], pres = bourg.champs.filter(Z => Z.sorte === 'pre').map(Z => ({ ...Z, cx: Z.cx + marges.x, cy: Z.cy + marges.y }));
  pres.forEach((Z, p) => {
    const n = K.troupeau[0] + Math.floor(hash2(graine, p, 141) * (K.troupeau[1] - K.troupeau[0] + 1));
    for (let q = 0; q < n; q++) {
      const k = V.length, u = (hash2(k, graine, 142) - 0.5) * 1.6 * Z.a, v = (hash2(k, graine, 143) - 0.5) * 1.6 * Z.b;
      V.push({ k, pre: p, x: Z.cx + Z.ux * u - Z.uy * v, y: Z.cy + Z.uy * u + Z.ux * v, cap: hash2(k, graine, 144) * 6.283, etat: CALME, t: 0,
        marche: false, robe: Math.floor(hash2(k, graine, 145) * K.robes.length), z: 0, vx: 0, vy: 0, vz: 0, tourne: 0, roule: 0, phase: hash2(k, graine, 146) * 6.283 });
    }
  });
  return { liste: V, pres, ondeT: null, ondeR: 0, temps: 0, mortes: 0 };
}

const dansPre = (Z, x, y, m = 0) => { const dx = x - Z.cx, dy = y - Z.cy; return Math.abs(dx * Z.ux + dy * Z.uy) < Z.a + m && Math.abs(-dx * Z.uy + dy * Z.ux) < Z.b + m; };

/* Un pas (dt s, celui de la bataille) : `evenements` les coups du pas ; `onde` celle de la Colère en cours (ou null). */
export function pasVaches(V, B, evenements, onde, dt) {
  V.temps += dt;
  const tuer = (c, ux, uy, jet, haut) => { c.etat = MORTE; c.vx = ux * jet; c.vy = uy * jet; c.vz = haut; c.tourne = (hash2(c.k, V.mortes, 147) - 0.5) * 8; V.mortes++; };
  for (const e of evenements) {
    if (e.type !== 'impact' && e.type !== 'colere') continue;
    const peur = e.type === 'colere' ? K.peurColere : K.peur, letal = e.type === 'impact' ? (CALIBRES[e.cal]?.rayon ?? 0) * K.tue : 0;
    for (const c of V.liste) {
      if (c.etat === MORTE) continue;
      const dx = c.x - e.x, dy = c.y - e.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < letal) { tuer(c, dx / d, dy / d, 3 + 6 * (1 - d / letal), 4 + 5 * (1 - d / letal)); continue; }
      if (d < peur) { c.etat = FUITE; c.cap = Math.atan2(dy, dx) + (hash2(c.k, Math.round(V.temps * 10), 148) - 0.5) * 0.8; c.t = K.panique[0] + hash2(c.k, Math.round(V.temps), 149) * (K.panique[1] - K.panique[0]); }
    }
  }
  // l'onde de la Colère : l'anneau qui avance tue et jette, comme pour les hommes
  if (onde && onde.eclate) {
    if (V.ondeT !== onde.t) { V.ondeT = onde.t; V.ondeR = 0; }
    const r0 = V.ondeR, r1 = V.ondeR = onde.r, W = COLERE.onde;
    for (const c of V.liste) {
      if (c.etat === MORTE) continue;
      const dx = c.x - onde.x, dy = c.y - onde.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < r0 || d >= r1 || d >= W.mortel * 1.2) continue;
      if (hash2(c.k, onde.t * 7 | 0, 150) < W.tue * (1 - d / (W.mortel * 1.2)) ** W.courbe) tuer(c, dx / d, dy / d, K.jet * (1 - d / (W.mortel * 1.2)) + 4, 6 + 14 * (1 - d / W.mortel));
    }
  }
  const batis = B.batis;
  for (const c of V.liste) {
    if (c.etat === MORTE) {
      if (c.z > 0 || c.vz > 0) {      // en l'air : jetée, elle retombe en tournant, roule un peu au sol
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 9.8 * dt; c.roule += c.tourne * dt;
        if (c.z <= 0) { c.z = 0; c.vz = 0; c.vx = c.vy = 0; c.roule = Math.round(c.roule / Math.PI) * Math.PI + Math.PI / 2; }
      } else if (!c.couchee) { c.couchee = true; if (!c.roule) c.roule = Math.PI / 2 * (hash2(c.k, 1, 151) < 0.5 ? 1 : -1); }
      continue;
    }
    const Z = V.pres[c.pre];
    let v = 0;
    if (c.etat === FUITE) {
      v = K.fuite; c.cap += (hash2(c.k, Math.round(V.temps * 4), 152) - 0.5) * 0.6 * dt;
      if ((c.t -= dt) <= 0) c.etat = CALME;
    } else {
      // au calme : une décision toutes les ~3 s (brouter sur place ou faire quelques pas) ; hors de son pré, elle y revient au pas
      const tr = Math.floor(V.temps / 3 + c.phase), dehors = !dansPre(Z, c.x, c.y, -2);
      c.marche = dehors || hash2(c.k, tr, 153) < K.marche;
      if (dehors) { const a = Math.atan2(Z.cy - c.y, Z.cx - c.x); let da = a - c.cap; da = Math.atan2(Math.sin(da), Math.cos(da)); c.cap += Math.max(-1, Math.min(1, da)) * dt; }
      else if (c.marche) c.cap += (hash2(c.k, tr, 154) - 0.5) * 0.5 * dt;
      v = c.marche ? K.pas * (dehors ? 2 : 1) : 0;
    }
    if (!v) continue;
    const nx = c.x + Math.cos(c.cap) * v * dt, ny = c.y + Math.sin(c.cap) * v * dt;
    // un mur devant : elle tourne
    const mur = batis.some(Bt => { const e = Bt.b.emprise, bx = nx - Bt.wx, bz = ny - Bt.wz; return bx > e.x0 - 0.8 && bx < e.x1 + 0.8 && bz > e.z0 - 0.8 && bz < e.z1 + 0.8 && Bt.b.sorte !== 'charrette'; });
    if (mur || nx < 2 || ny < 2 || nx > B.terrain.W - 2 || ny > B.terrain.H - 2) { c.cap += Math.PI / 2 * (hash2(c.k, Math.round(V.temps), 155) < 0.5 ? 1 : -1); continue; }
    c.x = nx; c.y = ny; c.phase += v * dt * 2.2;
  }
}

/* Le dessin : sept boîtes par vache (le corps, sa tache, la tête, quatre pattes), en instances. `sol(x, z)` : la hauteur du sol dessiné. */
export function creerDessinVaches(THREE, scene, sol) {
  let mesh = null, n = 0;
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const T = K.taille, robes = K.robes.map(r => ({ corps: new THREE.Color(r.corps), tache: new THREE.Color(r.tache), tete: new THREE.Color(r.tete) })), pattes = new THREE.Color(K.pattes), sang = new THREE.Color(K.sang);
  function monter(V) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    n = V.liste.length * 7;
    mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, n));
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  function poser(k, x, y, z, rx, rz, w, h, d, c) {
    e.set(rx, 0, rz); q.setFromEuler(e); part.compose(p.set(x, y, z), q, s.set(w, h, d));
    m4.multiplyMatrices(base, part); mesh.setMatrixAt(k, m4); mesh.setColorAt(k, c);
  }
  function maj(V) {
    if (!mesh) return;
    let k = 0;
    for (const c of V.liste) {
      const morte = c.etat === 2, L = T.long, H = T.haut, l = T.large, hp = T.pattes;
      // debout : posée au sol ; morte : couchée sur le flanc (tournée autour de sa longueur, le corps à mi-largeur du sol), ou en l'air
      e.set(0, -c.cap, 0); q.setFromEuler(e);
      base.compose(p.set(c.x, sol(c.x, c.y) + c.z + (morte ? l / 2 : 0), c.y), q, s.set(1, 1, 1));
      if (morte) { base.multiply(part.makeRotationX(c.roule)); base.multiply(part.makeTranslation(0, -(hp + H / 2), 0)); }
      const R = robes[c.robe], fuit = c.etat === 1, marche = c.marche || fuit, broute = !marche && !morte;
      const y0 = hp + H / 2, swing = marche ? Math.sin(c.phase * (fuit ? 2.2 : 1)) * (fuit ? 0.7 : 0.35) : 0;
      poser(k++, 0, y0, 0, 0, 0, L, H, l, morte ? col.copy(R.corps).lerp(sang, 0.25) : R.corps);
      poser(k++, -L * 0.12, y0 + H * 0.05, 0, 0, 0, L * 0.42, H * 1.04, l * 1.04, R.tache);
      const [tw, th, td] = T.tete, tx = L / 2 + tw * 0.35, ty = broute ? hp * 0.45 : y0 + H * 0.35;
      poser(k++, tx, ty, 0, 0, broute ? -0.9 : 0, tw, th, td, R.tete);
      for (const [px, pz, sgn] of [[L * 0.36, l * 0.3, 1], [L * 0.36, -l * 0.3, -1], [-L * 0.36, l * 0.3, -1], [-L * 0.36, -l * 0.3, 1]]) {
        const a = swing * sgn;
        poser(k++, px + Math.sin(a) * hp / 2, hp / 2, pz, 0, a, 0.17, hp, 0.17, pattes);
      }
    }
    for (; k < n; k++) { mesh.setMatrixAt(k, m4.makeScale(0, 0, 0)); }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { monter, maj };
}
