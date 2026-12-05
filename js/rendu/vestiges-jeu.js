// Les vestiges d'un vieux secteur dans le jeu (v0.184.0 ; la règle : js/vestiges.js, `T.vestiges`) : les barbelés rouillés (des piquets de bois penchés,
// trois brins et des fils en croix d'un piquet à l'autre ; une travée coupée ne laisse que deux bouts à terre) et les tombes (une croix de bois sur un
// tertre au cimetière, une croix grise là où un homme est tombé ; couchée par un obus). Dès `pres` px/m. Refait quand un obus touche un vestige
// (`T.vestiges.version`). Le rendu ne modifie jamais l'état.
import { hash2 } from '../lib/rng.js?v=0.184.1';

export const VESTIGES_JEU = {
  pres: 4,                                          // px/m : à partir de là
  piquet: { h: 1.15, l: 0.11, penche: 0.22 },       // m ; rad : le plus qu'un vieux piquet penche
  brins: [0.3, 0.68, 1.05],                         // m : la hauteur des trois brins
  couleurs: { piquet: '#4b3b2a', rouille: '#7c4a2c', croix: '#d8d0bc', croixIsolee: '#8f8670', tertre: '#5e5141' },
};

export function creerVestigesJeu({ THREE, scene, bataille, surface, ppm }) {
  const VJ = VESTIGES_JEU;
  let pour = null, version = -1, lumiere = null;
  // (créés au premier besoin : un objet de three de plus dès le départ décale les identifiants, et les images de référence)
  let geo = null, mat = null, racine = null, boites = null, fils = null, filMat = null, m4, q4, e3, v3, s3, cc;
  const preparer = () => {
    if (racine) return;
    geo = new THREE.BoxGeometry(1, 1, 1); mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    filMat = new THREE.LineBasicMaterial({ color: VJ.couleurs.rouille });
    m4 = new THREE.Matrix4(); q4 = new THREE.Quaternion(); e3 = new THREE.Euler(0, 0, 0, 'YXZ'); v3 = new THREE.Vector3(); s3 = new THREE.Vector3(); cc = new THREE.Color();
    racine = new THREE.Group(); scene.add(racine);
  };
  const lampe = () => {                     // la lumière des volumes, partagée (`scene.userData.lumiere`)
    if (scene.userData.lumiere) { lumiere = scene.userData.lumiere; return; }
    lumiere = new THREE.Group();
    lumiere.add(new THREE.AmbientLight(0xffffff, 1.6));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.7); soleil.position.set(-6, 12, 5); lumiere.add(soleil);
    scene.add(lumiere); scene.userData.lumiere = lumiere;
  };
  function vider() {
    if (boites) { racine.remove(boites); boites.dispose(); boites = null; }
    if (fils) { racine.remove(fils); fils.geometry.dispose(); fils = null; }
    version = -1;
  }
  function monter(T) {
    vider();
    const V = T.vestiges, o = [], seg = [];
    const visible = (x, z) => {
      const i = Math.floor(x), j = Math.floor(z);
      if (i < 0 || j < 0 || i >= T.W || j >= T.H) return false;
      const c = j * T.W + i;
      return !T.profond[c] && !(T.troncon && T.troncon[c] !== -1);
    };
    const boite = (x, y, z, w, h, d, rx, ry, rz, c) => o.push({ x, y, z, w, h, d, rx, ry, rz, c });
    // les barbelés : un piquet penché à chaque point, ses brins vers le suivant si la travée tient
    V.fils.forEach((f, nf) => {
      const tetes = f.pts.map(([x, z], q) => {
        if (!visible(x, z)) return null;
        const y = surface(x, z), px = (hash2(nf * 131 + q, 1, 77) - 0.5) * 2 * VJ.piquet.penche, pz = (hash2(nf * 131 + q, 2, 77) - 0.5) * 2 * VJ.piquet.penche, h = VJ.piquet.h;
        boite(x + Math.sin(pz) * h / 2, y + h / 2, z - Math.sin(px) * h / 2, VJ.piquet.l, h, VJ.piquet.l, px, 0, pz, VJ.couleurs.piquet);
        return { x, y, z, dx: Math.sin(pz), dz: -Math.sin(px) };      // le piquet penche : un brin à la hauteur h est décalé de h × (dx, dz)
      });
      for (let k = 0; k < f.rompu.length; k++) {
        const a = tetes[k], b = tetes[k + 1];
        if (!a || !b) continue;
        const pa = h => [a.x + a.dx * h, a.y + h, a.z + a.dz * h], pb = h => [b.x + b.dx * h, b.y + h, b.z + b.dz * h];
        if (f.rompu[k]) {      // coupée : deux bouts à terre
          const mx = a.x + (b.x - a.x) * 0.35, mz = a.z + (b.z - a.z) * 0.35, nx = a.x + (b.x - a.x) * 0.65, nz = a.z + (b.z - a.z) * 0.65;
          seg.push(...pa(VJ.brins[0]), mx, surface(mx, mz) + 0.05, mz + 0.3, ...pb(VJ.brins[1]), nx, surface(nx, nz) + 0.05, nz - 0.25);
          continue;
        }
        for (const h of VJ.brins) seg.push(...pa(h), ...pb(h));
        seg.push(...pa(VJ.brins[0]), ...pb(VJ.brins[2]), ...pa(VJ.brins[2]), ...pb(VJ.brins[0]));      // les fils en croix
      }
    });
    // les tombes : la croix (un montant, une traverse), le tertre au cimetière ; couchée à terre si un obus l'a renversée
    for (const t of V.tombes) {
      if (!visible(t.x, t.z)) continue;
      const y = surface(t.x, t.z), c = t.cim ? VJ.couleurs.croix : VJ.couleurs.croixIsolee;
      if (t.cim) boite(t.x, y + 0.08, t.z + 0.85, 0.7, 0.16, 1.5, 0, t.ry, 0, VJ.couleurs.tertre);
      if (t.tombee) {
        boite(t.x, y + 0.06, t.z + 0.45, 0.13, 0.09, 1.1, 0, t.ry, 0, c);
        boite(t.x, y + 0.06, t.z + 0.2, 0.62, 0.09, 0.11, 0, t.ry, 0, c);
      } else {
        boite(t.x, y + 0.55, t.z, 0.13, 1.1, 0.09, 0, t.ry, 0, c);
        boite(t.x, y + 0.82, t.z, 0.62, 0.11, 0.09, 0, t.ry, 0, c);
      }
    }
    if (o.length) {
      boites = new THREE.InstancedMesh(geo, mat, o.length);
      o.forEach((b, n) => { e3.set(b.rx, b.ry, b.rz); q4.setFromEuler(e3); boites.setMatrixAt(n, m4.compose(v3.set(b.x, b.y, b.z), q4, s3.set(b.w, b.h, b.d))); boites.setColorAt(n, cc.set(b.c)); });
      boites.instanceMatrix.needsUpdate = true; boites.instanceColor.needsUpdate = true; boites.computeBoundingSphere();
      racine.add(boites);
    }
    if (seg.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
      fils = new THREE.LineSegments(g, filMat); fils.frustumCulled = false; racine.add(fils);
    }
    version = V.version;
  }
  function maj(sombre = 0) {
    const B = bataille(), T = B?.terrain, V = T?.vestiges;
    if (V !== pour) { if (racine) vider(); pour = V; if (V) lampe(); }
    const pres = !!V && ppm() >= VJ.pres;
    if (racine) racine.visible = pres;
    if (!pres) return;
    preparer();
    if (version !== V.version) monter(T);      // (au premier regard de près, puis à chaque vestige touché)
    filMat.color.set(VJ.couleurs.rouille).multiplyScalar(1 - 0.75 * Math.min(1, sombre));
    for (const l of lumiere.children) if (l.isLight) l.intensity = (l.isAmbientLight ? 1.6 : 1.7) * (1 - 0.75 * Math.min(1, sombre));
  }
  return {
    maj, vider: () => { if (racine) vider(); pour = null; },
    get instances() { return boites?.count ?? 0; },
    detruire() { if (racine) { vider(); scene.remove(racine); geo.dispose(); mat.dispose(); filMat.dispose(); } },
  };
}
