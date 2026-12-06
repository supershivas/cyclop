// Les repères de l'horizon (v0.184.2, Jérôme, 5 déc. 2026 : « les repères de l'horizon », la piste B.8 de docs/chantiers/batiments-et-cartes.md) :
// au-delà du bord, sur le faux terrain, ce qui fait reconnaître une carte à sa silhouette : la saucisse d'en face (un ballon captif d'observation,
// au bout de son câble) et souvent la nôtre, un village et son clocher, la sucrerie et sa cheminée, parfois un crassier. Tirés de la graine
// (`tirerReperes`, logique pure, testée : test/reperes.test.mjs), jamais dans l'eau ; dessinés dans la brume du faux terrain (le même fondu que lui,
// `uBrume` et `PORTEE`), assombris la nuit. Du décor : rien dans la bataille, rien dans la sauvegarde ; le rendu ne modifie jamais l'état.
import { hash2 } from '../lib/rng.js?v=0.187.0';

export const REPERES = {
  ecart: 140,                                   // m : entre deux repères au sol, au moins
  essais: 14,
  // [chance, côtés possibles, distance au bord (m ; négative : dedans, au-dessus des marges de l'arrière, que la vue atteint)] ; `ruine` : la part en ruine (la flèche ou la cheminée tronquée)
  saucisseEux: { chance: 1, cotes: ['nord'], loin: [-125, -70], alt: [34, 46] },
  saucisseNous: { chance: 0.7, cotes: ['sud'], loin: [-90, -45], alt: [28, 38] },
  village: { chance: 0.85, cotes: ['nord', 'est', 'ouest'], loin: [50, 140], maisons: [4, 7], ruine: 0.35 },
  sucrerie: { chance: 0.6, cotes: ['nord', 'est', 'ouest'], loin: [45, 150], ruine: 0.4 },
  crassier: { chance: 0.3, cotes: ['nord', 'est', 'ouest'], loin: [110, 220], rayon: [55, 80], haut: [24, 38] },
  couleurs: {
    pierre: '#a39883', pierreSombre: '#7f7565', tuile: '#7c4a37', ardoise: '#4d5158', brique: '#7a4535', toitUsine: '#3f3b38',
    crassier: '#2f2c2a', saucisseEux: '#8b8960', saucisseNous: '#8a929c', nacelle: '#4b3b2a', treuil: '#3d4035', cable: '#2b2a28',
  },
};
const PORTEE = 500;      // m : le fondu dans la brume, le même que le faux terrain (`uPortee`)

const COTES = { nord: [0, -1], sud: [0, 1], est: [1, 0], ouest: [-1, 0] };

/* → [{ sorte, x, z, sol, ... }] : les repères d'une carte (m, coordonnées du terrain ; hors de lui). `sol(x, z)` : la hauteur du faux terrain ;
   `eau(x, z)` : le niveau d'une eau qui couvre ce point, ou null. */
export function tirerReperes({ graine, W, H, sol, eau = () => null }, P = REPERES) {
  const g = (graine | 0) + 7717, out = [];
  let n = 0;
  const u = () => hash2(n++, 3, g);
  const dans = ([a, b]) => a + u() * (b - a);
  const placer = (sorte, R, rayon) => {
    for (let essai = 0; essai < P.essais; essai++) {
      const cote = R.cotes[Math.floor(u() * R.cotes.length)], [dx, dz] = COTES[cote], d = dans(R.loin), t = 0.12 + u() * 0.76;
      const x = dx ? (dx > 0 ? W + d : -d) : t * W, z = dz ? (dz > 0 ? H + d : -d) : t * H;
      const sec = [[0, 0], [rayon, 0], [-rayon, 0], [0, rayon], [0, -rayon]].every(([a, b]) => eau(x + a, z + b) === null);
      const loin = sorte.startsWith('saucisse') || out.every(r => r.sorte.startsWith('saucisse') || Math.hypot(r.x - x, r.z - z) > P.ecart);
      if (sec && loin) return { sorte, x, z, cote, loin: d, sol: sol(x, z) };
    }
    return null;
  };
  const pose = (sorte, rayon, plus) => { const R = P[sorte]; if (u() >= R.chance) return; const r = placer(sorte, R, rayon); if (r) out.push(Object.assign(r, plus(R))); };
  pose('saucisseEux', 4, R => ({ alt: dans(R.alt), cap: u() * Math.PI * 2 }));
  pose('saucisseNous', 4, R => ({ alt: dans(R.alt), cap: u() * Math.PI * 2 }));
  pose('village', 40, R => ({ ruine: u() < R.ruine, maisons: Math.round(dans(R.maisons)), cap: (u() - 0.5) * 0.8, tire: Math.floor(u() * 1e6) }));
  pose('sucrerie', 30, R => ({ ruine: u() < R.ruine, cap: (u() - 0.5) * 1.2 }));
  pose('crassier', 60, R => ({ rayon: dans(R.rayon), haut: dans(R.haut) }));
  return out;
}

// ─── Le dessin ───
const VS = `attribute float aLoin; varying vec3 vC; varying vec3 vN; varying float vL;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vC = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
  #endif
  vN = normalize(mat3(modelMatrix) * n); vL = aLoin;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
}`;
const FS = `uniform vec3 uBrume; uniform float uLum, uPortee; varying vec3 vC; varying vec3 vN; varying float vL;
void main() {
  float l = max(dot(normalize(vN), normalize(vec3(-0.45, 1.0, 0.35))), 0.0);
  vec3 c = vC * (0.62 + 0.5 * l) * uLum;
  gl_FragColor = vec4(mix(c, uBrume, smoothstep(30.0, uPortee, vL) * 0.92), 1.0);
}`;

export function creerReperes({ THREE }) {
  const C = REPERES.couleurs;
  let racine = null, mats = [], geos = [], ballons = [], cables = null, uni = null;
  function vider(scene) {
    if (racine) { scene.remove(racine); for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); }
    racine = null; mats = []; geos = []; ballons = []; cables = null; uni = null;
  }
  // un lot de pièces d'une même forme : une InstancedMesh, chaque pièce sa place, sa taille, sa couleur et sa distance au bord (la brume)
  function lot(geo, pieces) {
    if (!pieces.length) return null;
    geos.push(geo);
    const m = new THREE.InstancedMesh(geo, mats[0], pieces.length), loin = new Float32Array(pieces.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), cc = new THREE.Color();
    pieces.forEach((p, k) => { e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0); q.setFromEuler(e); m.setMatrixAt(k, m4.compose(v.set(p.x, p.y, p.z), q, s.set(p.w, p.h, p.d))); m.setColorAt(k, cc.set(p.c)); loin[k] = p.loin; });
    geo.setAttribute('aLoin', new THREE.InstancedBufferAttribute(loin, 1));
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = false;
    racine.add(m);
    return m;
  }
  // `T` le terrain (`reliefLoin`), `graine`, `eau(x, z)`, `brume` : l'uniforme de la brume du faux terrain (partagé : il suit le temps qu'il fait)
  function monter(scene, { T, graine, eau, brume }) {
    vider(scene);
    const W = T.W, H = T.H, liste = tirerReperes({ graine, W, H, sol: (x, z) => T.reliefLoin(x, z), eau });
    if (!liste.length) return liste;
    racine = new THREE.Group(); scene.add(racine);
    uni = { uBrume: brume, uLum: { value: 1 }, uPortee: { value: PORTEE } };
    mats.push(new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FS }));
    const boites = [], cones = [], toits = [], cylindres = [], ellipses = [], lignes = [];
    const dist = (x, z) => Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - H));
    // une pièce dans le repère d'un ensemble posé en (ox, oz), tourné de `cap` (autour de y) : (px, pz) dans ce repère
    const dans = (r, px, pz) => { const c = Math.cos(r.cap ?? 0), s = Math.sin(r.cap ?? 0), x = r.x + px * c + pz * s, z = r.z - px * s + pz * c; return [x, z, dist(x, z)]; };
    const sol = (x, z) => T.reliefLoin(x, z);
    for (const r of liste) {
      const h = k => hash2(r.x * 7 + k, r.z * 3, graine | 0);
      if (r.sorte === 'village') {
        // l'église : la nef, la tour, la flèche (tronquée en ruine) ; les maisons autour, toit de tuile ou d'ardoise
        const [ex, ez, el] = dans(r, 0, 0), y0 = sol(ex, ez);
        boites.push({ x: ex, y: y0 + 4.5, z: ez, w: 22, h: 9, d: 10, ry: r.cap, c: C.pierre, loin: el });
        toits.push({ x: ex, y: y0 + 9 + 2.5, z: ez, w: 22 / Math.SQRT2, h: 5, d: 10 / Math.SQRT2, ry: r.cap + Math.PI / 4, c: C.ardoise, loin: el, nef: true });
        const [tx, tz, tl] = dans(r, -13, 0), yt = sol(tx, tz);
        boites.push({ x: tx, y: yt + 9, z: tz, w: 5.5, h: 18, d: 5.5, ry: r.cap, c: C.pierreSombre, loin: tl });
        if (!r.ruine) cones.push({ x: tx, y: yt + 18 + 7, z: tz, w: 3.9, h: 14, d: 3.9, ry: r.cap + Math.PI / 4, c: C.ardoise, loin: tl });
        else boites.push({ x: tx + 0.8, y: yt + 18 + 1.2, z: tz, w: 3, h: 2.4, d: 5.5, ry: r.cap, rz: 0.2, c: C.pierreSombre, loin: tl });
        for (let k = 0; k < r.maisons; k++) {
          const a = h(k) * Math.PI * 2, d = 18 + h(k + 50) * 26, [mx, mz, ml] = dans(r, Math.cos(a) * d, Math.sin(a) * d * 0.8), ym = sol(mx, mz);
          const w = 8 + h(k + 90) * 4, p = 6 + h(k + 130) * 2.5, cap = r.cap + (h(k + 170) < 0.5 ? 0 : Math.PI / 2), detruite = r.ruine && h(k + 210) < 0.5;
          boites.push({ x: mx, y: ym + (detruite ? 1.5 : 2.6), z: mz, w, h: detruite ? 3 : 5.2, d: p, ry: cap, c: C.pierre, loin: ml });
          if (!detruite) toits.push({ x: mx, y: ym + 5.2 + 1.8, z: mz, w: w / Math.SQRT2, h: 3.6, d: p / Math.SQRT2, ry: cap + Math.PI / 4, c: h(k + 250) < 0.6 ? C.tuile : C.ardoise, loin: ml });
        }
      } else if (r.sorte === 'sucrerie') {
        // la halle de brique, son toit, la cheminée (32 m ; tronquée à 15 en ruine)
        const [hx, hz, hl] = dans(r, 0, 0), y0 = sol(hx, hz), mur = r.ruine ? 5 : 9;
        boites.push({ x: hx, y: y0 + mur / 2, z: hz, w: 44, h: mur, d: 16, ry: r.cap, c: C.brique, loin: hl });
        if (!r.ruine) toits.push({ x: hx, y: y0 + 9 + 2.2, z: hz, w: 44 / Math.SQRT2, h: 4.4, d: 16 / Math.SQRT2, ry: r.cap + Math.PI / 4, c: C.toitUsine, loin: hl });
        const [bx, bz, bl] = dans(r, 10, 14), yb = sol(bx, bz);
        boites.push({ x: bx, y: yb + 3.5, z: bz, w: 16, h: 7, d: 10, ry: r.cap, c: C.brique, loin: bl });
        const [cx, cz, cl] = dans(r, 26, 4), yc = sol(cx, cz), hc = r.ruine ? 15 : 32;
        cylindres.push({ x: cx, y: yc + hc / 2, z: cz, w: 1, h: hc, d: 1, c: C.brique, loin: cl, haut: r.ruine ? 1.45 : 1.05 });
      } else if (r.sorte === 'crassier') {
        cones.push({ x: r.x, y: r.sol + r.haut / 2 - 1, z: r.z, w: r.rayon, h: r.haut, d: r.rayon, ry: 0, c: C.crassier, loin: r.loin, rond: true });
      } else {
        // la saucisse : un ballon allongé, trois ailerons, la nacelle, le câble jusqu'au treuil
        const nous = r.sorte === 'saucisseNous', y = r.sol + r.alt, c = nous ? C.saucisseNous : C.saucisseEux;
        ballons.push({ x: r.x, y, z: r.z, cap: r.cap, n: ballons.length });
        ellipses.push({ x: r.x, y, z: r.z, w: 12, h: 4, d: 4, ry: r.cap, c, loin: r.loin });
        const [ax, az] = [r.x - Math.cos(r.cap) * 10, r.z + Math.sin(r.cap) * 10];
        boites.push({ x: ax, y: y + 2.4, z: az, w: 3.2, h: 3, d: 0.25, ry: r.cap, c, loin: r.loin });
        boites.push({ x: ax, y: y - 0.6, z: az, w: 3.2, h: 0.25, d: 2.6, ry: r.cap, c, loin: r.loin, rx: 0.5 });
        boites.push({ x: ax, y: y - 0.6, z: az, w: 3.2, h: 0.25, d: 2.6, ry: r.cap, c, loin: r.loin, rx: -0.5 });
        boites.push({ x: r.x, y: y - 6, z: r.z, w: 1.2, h: 1, d: 1.2, ry: r.cap, c: C.nacelle, loin: r.loin });
        boites.push({ x: r.x + 3, y: r.sol + 1, z: r.z + 2, w: 4, h: 2, d: 2.2, ry: r.cap, c: C.treuil, loin: r.loin });
        lignes.push(r.x, y - 4.2, r.z, r.x + 3, r.sol + 2, r.z + 2);
      }
    }
    lot(new THREE.BoxGeometry(1, 1, 1), boites);
    lot(new THREE.ConeGeometry(1, 1, 4), [...cones.filter(p => !p.rond), ...toits.map(p => ({ ...p }))]);
    lot(new THREE.ConeGeometry(1, 1, 12), cones.filter(p => p.rond));
    for (const p of cylindres) lot(new THREE.CylinderGeometry(p.haut, 1.7, 1, 8), [p]);
    lot(new THREE.SphereGeometry(1, 12, 8), ellipses);
    if (lignes.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lignes, 3)); geos.push(g);
      const lm = new THREE.LineBasicMaterial({ color: C.cable }); mats.push(lm);
      cables = new THREE.LineSegments(g, lm); cables.frustumCulled = false; racine.add(cables);
    }
    return liste;
  }
  // la nuit assombrit ; la brume suit déjà le temps (l'uniforme partagé)
  function maj(sombre = 0) {
    if (!uni) return;
    uni.uLum.value = 1 - 0.75 * Math.min(1, sombre);
  }
  return { monter, maj, vider, get n() { return racine ? racine.children.length : 0; } };
}
