/* Le champignon de la Colère (prototype « Destruction », Jérôme, 5 déc. 2026 : « une mini explosion atomique : champignon, ondes, poussière ») :
   le dessin seulement, il ne touche jamais à la bataille. Des cubes, comme tout le reste : la boule de feu, le pied qui monte, le chapeau qui roule
   sur lui-même (un tore), la poussière soulevée au ras du sol, les débris jetés, l'anneau clair de l'onde au sol. Le temps est celui du dessin (dt),
   arrêté quand la page est en pause. Les nombres : `CHAMPIGNON` de js/data/destruction.js (palette libre : le feu et la fumée). */
import { CHAMPIGNON as K } from './data/destruction.js?v=0.188.2';
import { hash2 } from './lib/rng.js?v=0.188.2';

const BOULE = 0, PIED = 1, CHAPEAU = 2, JUPE = 3, DEBRIS = 4;

export function creerChampignons(THREE, scene, sol) {
  const geo = new THREE.BoxGeometry(1, 1, 1), actifs = [];
  const C = Object.fromEntries(Object.entries(K.couleurs).map(([k, v]) => [k, new THREE.Color(v)]));
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
  // une teinte le long d'une suite de couleurs (u de 0 à 1)
  const teinte = (suite, u) => { u = Math.max(0, Math.min(0.999, u)) * (suite.length - 1); const k = Math.floor(u); return col.copy(C[suite[k]]).lerp(C[suite[k + 1]], u - k); };

  function declencher(x, z, graine = 1) {
    const y0 = sol(x, z), n = K.cubes, mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, col.set(0xffffff));
    // les cubes, par rôle : chacun garde ses tirages (des hachages : la même graine, le même champignon)
    const P = [], role = (r, nb) => { for (let k = 0; k < nb && P.length < n; k++) { const h = q => hash2(P.length, graine, 300 + q); P.push({ r, a: h(1), b: h(2), c: h(3), d: h(4), vx: 0, vy: 0, vz: 0, x: x, y: y0, z: z, pose: false }); } };
    role(BOULE, K.boule.n); role(PIED, K.colonne.n); role(CHAPEAU, K.chapeau.n); role(JUPE, K.jupe.n); role(DEBRIS, K.debris.n);
    for (const p of P) if (p.r === DEBRIS) {
      const a = p.a * Math.PI * 2, el = 0.35 + p.b * 1.0, v = K.debris.vitesse * (0.35 + 0.65 * p.c);
      p.vx = Math.cos(a) * Math.cos(el) * v; p.vz = Math.sin(a) * Math.cos(el) * v; p.vy = Math.sin(el) * v; p.y = y0 + 2;
    }
    const anneau = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), new THREE.MeshBasicMaterial({ color: C.blanc, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    anneau.rotation.x = -Math.PI / 2; anneau.position.set(x, y0 + 1.5, z);
    scene.add(mesh, anneau);
    actifs.push({ x, z, y0, t: 0, mesh, anneau, P });
  }

  function maj(dt) {
    for (let q = actifs.length - 1; q >= 0; q--) {
      const E = actifs[q]; E.t += dt;
      const t = E.t, fin = Math.max(0, 1 - Math.max(0, t - K.vie * 0.7) / (K.vie * 0.3));      // tout se dissipe sur le dernier tiers
      if (t > K.vie) { E.mesh.parent?.remove(E.mesh); E.anneau.parent?.remove(E.anneau); E.mesh.material.dispose(); E.anneau.geometry.dispose(); E.anneau.material.dispose(); E.mesh.dispose(); actifs.splice(q, 1); continue; }
      // l'onde au sol
      const ua = t / K.anneau.duree;
      E.anneau.visible = ua < 1;
      if (ua < 1) { const r = K.anneau.rayon * Math.pow(ua, 0.7) + 1; E.anneau.scale.set(r, r, 1); E.anneau.material.opacity = 0.85 * (1 - ua); }
      // le chapeau monte vite puis ralentit ; il s'élargit
      const Cc = K.colonne, H = Cc.hauteur * (1 - Math.exp(-t * 2.6 / Cc.montee)), croit = Math.min(1, t / Cc.montee);
      const Rc = K.chapeau.rayon * (0.3 + 0.7 * croit) * (1 + 0.03 * Math.max(0, t - Cc.montee)), Rt = K.chapeau.epaisseur * (0.35 + 0.65 * croit);
      const chaud = Math.max(0, 1 - t / 5);      // la chaleur : elle passe en cinq secondes
      E.P.forEach((p, k) => {
        let x, y, z, s, c;
        if (p.r === BOULE) {
          const u = t / K.boule.duree;
          if (u > 1.3) { s = 0; x = E.x; y = E.y0; z = E.z; c = C.blanc; }
          else {
            const th = p.a * Math.PI * 2, ph = Math.acos(2 * p.b - 1), rb = K.boule.rayon * Math.min(1, t * 3) * (0.55 + 0.45 * p.c);
            x = E.x + Math.sin(ph) * Math.cos(th) * rb; z = E.z + Math.sin(ph) * Math.sin(th) * rb; y = E.y0 + Math.max(rb, H * 0.8) + Math.cos(ph) * rb * 0.8;
            s = (3 + 4 * p.d) * (u < 1 ? 1 : 1 - (u - 1) / 0.3); c = teinte(['blanc', 'blanc', 'jaune', 'orange', 'rouge'], u * (0.8 + 0.2 * p.d));
          }
        } else if (p.r === PIED) {
          const h = p.a, th = p.b * Math.PI * 2 + t * (0.6 + p.c), large = Cc.largeur * (0.55 + 0.9 * Math.abs(h - 0.5) ** 1.5 * 2) * (0.5 + 0.5 * p.d);
          const haut = Math.max(0, H - Rt * 0.6);
          x = E.x + Math.cos(th) * large; z = E.z + Math.sin(th) * large; y = E.y0 + h * haut;
          s = (2.5 + 3.5 * p.c) * Math.min(1, t * 2); c = teinte(h > 0.5 ? ['jaune', 'orange', 'rouge', 'fumee', 'cendre'] : ['orange', 'poussiere', 'poussiere', 'fumee'], (1 - chaud) * (0.85 + 0.15 * p.d));
        } else if (p.r === CHAPEAU) {
          // un tore qui roule : vers le haut à l'intérieur, vers le bas à l'extérieur
          const th = p.a * Math.PI * 2 + t * 0.05, ph = p.b * Math.PI * 2 - t * K.chapeau.tour * (1.2 - 0.5 * croit), rt = Rt * (0.45 + 0.55 * p.c);
          const R = Rc + Math.cos(ph) * rt;
          x = E.x + Math.cos(th) * R; z = E.z + Math.sin(th) * R; y = E.y0 + H + Math.sin(ph) * rt * 0.7 + p.d * Rt * 0.3;
          s = (4 + 5 * p.d) * Math.min(1, t * 1.5);
          const dessous = Math.sin(ph) < -0.2 ? 0.6 : 0;      // le dessous du chapeau garde la lueur du feu plus longtemps
          c = teinte(['blanc', 'jaune', 'orange', 'rouge', 'fumee', 'fumee', 'cendre'], Math.min(1, (1 - chaud) * (1 - 0.4 * dessous) + 0.08 * p.d));
          const clair = 0.75 + 0.25 * Math.sin(ph); c.multiplyScalar(clair);
        } else if (p.r === JUPE) {
          const th = p.a * Math.PI * 2, Rj = K.jupe.rayon * (0.35 + 0.65 * p.b) * (1 - Math.exp(-t * 2 / K.jupe.duree));
          x = E.x + Math.cos(th) * Rj; z = E.z + Math.sin(th) * Rj; y = sol(x, z) + 1 + p.c * 5 + t * 0.6 * p.d;
          s = (3 + 5 * p.d) * Math.min(1, t * 2.5) * (0.6 + 0.4 * (1 - Rj / K.jupe.rayon)); c = teinte(['poussiere', 'poussiere', 'fumee'], t / K.vie);
        } else {
          if (!p.pose) {
            p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 19.6 * dt;
            const g = sol(p.x, p.z); if (p.y <= g && p.vy < 0) { p.y = g + 0.3; p.pose = true; }
          }
          x = p.x; y = p.y; z = p.z; s = (0.8 + 1.8 * p.d) * (p.pose ? Math.max(0, 1 - (t - 4) / 4) : 1); c = teinte(['jaune', 'rouge', 'cendre'], Math.min(1, t / 2));
        }
        s = Math.max(0, s * fin);
        e3.set(p.a * 6 + t * 0.3 * p.c, p.b * 6, p.c * 6); q4.setFromEuler(e3);
        m4.compose(v3.set(x, y, z), q4, s3.set(s, s, s));
        E.mesh.setMatrixAt(k, m4); E.mesh.setColorAt(k, c);
      });
      E.mesh.instanceMatrix.needsUpdate = true; E.mesh.instanceColor.needsUpdate = true;
    }
  }
  return { declencher, maj, get actifs() { return actifs.length; } };
}
