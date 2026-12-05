// L'objectif du no man's land dans le jeu (5 déc. 2026 ; la règle : js/objectifs.js, `B.objectif`, `etat.objectif`) : un mât planté au centre, un fanion
// aux couleurs de qui le tient (os : personne), qui flotte ; un anneau discret posé sur le sol, son rayon (pointillé tant que personne ne le tient).
// Tout est créé au premier besoin (un objet de three de plus dès le départ décale les identifiants, et les images de référence). Le rendu ne modifie jamais l'état.
import { PALETTE as P } from '../palette.js?v=0.185.0';

export const OBJECTIF_JEU = {
  mat: { h: 9, l: 0.16 },                 // m
  fanion: { l: 2.6, h: 1.6, vent: 2.2 },  // m ; rad/s : le battement
  anneau: { pas: 72, haut: 0.12, tiret: 1.6, opacite: 0.55 },   // segments ; m au-dessus du sol ; m : un tiret quand personne ne le tient
};

export function creerObjectifJeu({ THREE, scene, bataille, surface }) {
  const OJ = OBJECTIF_JEU;
  let pour = null, racine = null, mat = null, fanion = null, fanMat = null, anneau = null, anMat = null, tenuVu = null, t = 0;
  function vider() {
    if (!racine) return;
    scene.remove(racine);
    for (const o of [mat, fanion, anneau]) o?.geometry.dispose();
    fanMat?.dispose(); anMat?.dispose(); mat?.material.dispose();
    racine = mat = fanion = anneau = fanMat = anMat = null; tenuVu = null;
  }
  function monter(O) {
    racine = new THREE.Group(); scene.add(racine);
    const y = surface(O.x, O.y);
    mat = new THREE.Mesh(new THREE.BoxGeometry(OJ.mat.l, OJ.mat.h, OJ.mat.l), new THREE.MeshBasicMaterial({ color: P.g }));
    mat.position.set(O.x, y + OJ.mat.h / 2, O.y); racine.add(mat);
    // le fanion : accroché par son bord au haut du mât (le pivot est sur le mât)
    const g = new THREE.PlaneGeometry(OJ.fanion.l, OJ.fanion.h, 6, 1); g.translate(OJ.fanion.l / 2, -OJ.fanion.h / 2, 0);
    fanMat = new THREE.MeshBasicMaterial({ color: P.o, side: THREE.DoubleSide });
    fanion = new THREE.Mesh(g, fanMat); fanion.position.set(O.x, y + OJ.mat.h, O.y); racine.add(fanion);
    fanion.userData.base = Float32Array.from(g.attributes.position.array);
    // l'anneau, au ras du sol, qui suit le relief
    const pts = [];
    for (let k = 0; k <= OJ.anneau.pas; k++) { const a = (k / OJ.anneau.pas) * Math.PI * 2, x = O.x + Math.cos(a) * O.r, z = O.y + Math.sin(a) * O.r; pts.push(x, surface(x, z) + OJ.anneau.haut, z); }
    const ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    anMat = new THREE.LineDashedMaterial({ color: P.o, dashSize: OJ.anneau.tiret, gapSize: OJ.anneau.tiret, transparent: true, opacity: OJ.anneau.opacite });
    anneau = new THREE.Line(ga, anMat); anneau.computeLineDistances(); anneau.frustumCulled = false; racine.add(anneau);
  }
  function maj(dt = 0, sombre = 0) {
    const B = bataille(), O = B?.objectif ?? null;
    if (O !== pour) { vider(); pour = O; if (O) monter(O); }
    if (!O) return;
    const tenu = B.etat.objectif?.tenu ?? -1;
    if (tenu !== tenuVu) {
      tenuVu = tenu;
      const c = tenu < 0 ? P.o : tenu === 0 ? P.n : P.x;
      fanMat.color.set(c); anMat.color.set(c);
      anMat.gapSize = tenu < 0 ? OJ.anneau.tiret : 0.001;      // plein quand on le tient
    }
    const k = 1 - 0.6 * Math.min(1, sombre);
    fanMat.color.set(tenu < 0 ? P.o : tenu === 0 ? P.n : P.x).multiplyScalar(k); anMat.color.copy(fanMat.color);
    // le battement : une onde du mât vers le bout (l'horloge du dessin : figée à la pause)
    t += dt;
    const pos = fanion.geometry.attributes.position, b = fanion.userData.base;
    for (let i = 0; i < pos.count; i++) { const x = b[i * 3], u = x / OJ.fanion.l; pos.array[i * 3 + 2] = Math.sin(t * OJ.fanion.vent - x * 1.4) * 0.35 * u; }
    pos.needsUpdate = true;
  }
  return { maj, vider: () => { vider(); pour = null; }, get monte() { return !!racine; } };
}
