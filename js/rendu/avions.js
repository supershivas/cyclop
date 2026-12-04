// Les avions de mitraillage dessinés (Jérôme, v0.55.0) : un biplan en volumes, à l'échelle (le SPAD de 8 m pour nous, l'Albatros de 9 m pour eux), par vol de `B.etat.mitraillages`,
// posé à son altitude (avions.js : `positionDe`), cabré ou piqué selon sa pente, avec son ombre sur le sol. En tirant, ses traceurs tombent devant lui et la terre gicle le long de
// la bande ; touché, il fume, il tombe en vrille et laisse une épave qui fume. Le dessin seulement : tout vient de l'état de la bataille, rien n'y est écrit.
// Fabrique `creerAvions({ THREE, scene, bataille, hauteur, effets })` : la bataille change à chaque partie, on la lit à chaque image. `effets` : ceux de eclats.js.
import { atelier } from './engins.js?v=0.176.15';
import { AVIONS_JEU } from './avions-modeles.js?v=0.176.15';
import { positionDe, balayage } from '../avions.js?v=0.176.15';
import { MITRAILLAGE as M } from '../data/mitraillage.js?v=0.176.15';
import { PALETTE as P } from '../palette.js?v=0.176.15';
import { monterEpaveAvion } from './epaves.js?v=0.176.15';

const DUREE_DISPERSION = 1.8;               // s : de l'instant où la carcasse touche le sol à celui où ses pièces ont fini de rouler

const MODELE = ['spad', 'albatros'];     // par camp : nous, en face
const SOL = 1.7;                          // m entre le centre du modèle et le bas de ses roues

export function creerAvions({ THREE, scene, bataille, hauteur, effets }) {
  let A = null, lumiere = null, ombreGeo = null, ombreMat = null;
  const modeles = new Map();              // id du vol → { pivot, modele, ombre, lPrec, fumee, rafale }
  let tAff = -1;                          // le temps de jeu dessiné : il rattrape celui de la bataille en douceur (les pas de 1/30 s ne saccadent pas)
  const lampe = () => {                   // une seule lumière pour la scène, partagée avec les chars et les ponts (`scene.userData.lumiere`)
    if (scene.userData.lumiere) { lumiere = scene.userData.lumiere; return; }
    lumiere = new THREE.Group();
    lumiere.add(new THREE.AmbientLight(0xffffff, 1.6));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.7); soleil.position.set(-6, 12, 5); lumiere.add(soleil);
    scene.add(lumiere); scene.userData.lumiere = lumiere;
  };
  function vider() { for (const m of modeles.values()) { scene.remove(m.pivot); scene.remove(m.ombre); } modeles.clear(); tAff = -1; }
  // l'épave : l'avion entier cède la place à ses pièces dispersées (rendu/epaves.js), disposées selon un hachage de l'avion et de la graine de la bataille
  function disperser(m, v, B, sol, hauteur) {
    m.pivot.remove(m.modele.groupe);
    m.epave = monterEpaveAvion(THREE, A, MODELE[v.camp], (B.etat.graine ^ Math.imul(v.id + 1, 7919)) | 0);
    m.pivot.add(m.epave.racine); m.crashT = m.enChute ? tAff : -1e9; m.posee = false;
  }
  function creer(v) {
    A ??= atelier(THREE);
    if (!ombreGeo) {
      ombreGeo = new THREE.CircleGeometry(1, 14); ombreGeo.rotateX(-Math.PI / 2);
      ombreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.t), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }
    const modele = AVIONS_JEU[MODELE[v.camp]](A), pivot = new THREE.Group(); pivot.add(modele.groupe); scene.add(pivot);
    const ombre = new THREE.Mesh(ombreGeo, ombreMat); ombre.renderOrder = 2; scene.add(ombre);
    const m = { pivot, modele, ombre, lPrec: null, fumee: 0, vrille: 0 }; modeles.set(v.id, m);
    return m;
  }
  function maj(dt, sombre = 0) {
    const B = bataille(); if (!B) return;
    const vols = B.etat.mitraillages ?? [];
    if (!vols.length) { if (modeles.size) vider(); return; }
    if (!lumiere) lampe();
    for (const l of lumiere.children) if (l.isLight) l.intensity = (l.isAmbientLight ? 1.6 : 1.7) * (1 - 0.75 * Math.min(1, sombre));
    const temps = B.etat.temps, jour = B.etat.phase === 'jour';
    const avant = tAff;
    tAff = tAff < 0 || temps < tAff || temps - tAff > 0.5 ? temps : Math.min(temps, tAff + (temps - tAff) * Math.min(1, dt * 18));
    const avance = tAff > avant + 1e-6;       // le jeu va (la pause fige les traceurs)
    const vus = new Set();
    for (const v of vols) {
      vus.add(v.id);
      const m = modeles.get(v.id) ?? creer(v);
      const p = positionDe(v, tAff);
      let sol = hauteur(p.x, p.y);
      if (p.piste) {      // le décollage : la piste est un socle plat posé sur le point le plus haut de l'aérodrome (rendu/camp.js) ; l'avion y roule, puis quitte ce niveau en montant
        if (m.hPiste === undefined) { let h = -Infinity; const a = v.av; for (let dx = -a.w / 2; dx <= a.w / 2 + 0.01; dx += 4) for (let dz = -a.d / 2; dz <= a.d / 2 + 0.01; dz += 4) h = Math.max(h, hauteur(a.cx + dx, a.cy + dz)); m.hPiste = h + 0.25; }
        sol = m.hPiste + (sol - m.hPiste) * Math.min(1, p.h / 15);
      }
      m.pivot.visible = jour || p.etat === 'epave'; m.ombre.visible = jour && p.etat !== 'epave';      // une épave reste là, la nuit aussi
      m.pivot.position.set(p.x, sol + p.h + SOL, p.y);
      m.pivot.rotation.set(0, -p.cap, 0);
      m.modele.groupe.rotation.set(p.roulis ?? 0, 0, p.pente);      // incliné dans les virages (vers le centre), cabré ou piqué selon sa pente
      if (p.etat === 'vol') m.modele.helice.rotation.x += dt * 70;
      if (p.etat === 'chute') { m.vrille += dt * 5; m.modele.groupe.rotation.x = m.vrille; m.modele.groupe.rotation.z = p.pente; }
      if (p.etat === 'chute') m.enChute = true;
      if (p.etat === 'epave') {
        if (!m.epave) disperser(m, v, B, sol);
        m.pivot.position.set(p.x, sol, p.y);
        if (!m.posee) { m.epave.poser((x, z) => hauteur(x, z) - sol); m.posee = true; m.u = -1; }
        const u = (tAff - m.crashT) / DUREE_DISPERSION;
        if (u < 1 || m.u < 1) { m.epave.animer(u); m.u = Math.min(1, u); }
      }
      // l'ombre : sur le sol, sous lui, plus large et plus pâle quand il est haut
      const haut = p.etat === 'epave' ? 0 : p.h;
      m.ombre.position.set(p.x + 0.5 + haut * 0.12, sol + 0.12, p.y + haut * 0.05);
      m.ombre.rotation.y = -p.cap;
      m.ombre.scale.set(m.modele.envergure * 0.5 * (1 + haut * 0.004), 1, m.modele.longueur * 0.5);
      if (!jour) continue;
      if (!avance && p.etat !== 'epave') continue;
      // touché, il fume ; abattu ou épave, plus noir
      if (p.etat === 'chute' || p.etat === 'epave' || (p.etat === 'vol' && v.pv < M.pv * 0.5)) {
        m.fumee -= dt;
        if (m.fumee <= 0 && !(p.etat === 'epave' && temps - (v.chute?.ti ?? 0) > M.epave.fumee)) {      // (l'épave fume un moment, puis reste là, éteinte)
          m.fumee = p.etat === 'epave' ? 0.3 : 0.07; effets.fumeeAvion(p.x, sol + p.h + SOL, p.y, p.etat === 'vol' ? 1 : 2); }
      }
      // la rafale : ses traceurs tombent devant lui, la terre gicle le long de la bande
      const b = balayage(v, tAff);
      if (b.actif && v.main) {      // à la main (v0.166.0) : la même rafale, le long de la ligne que balaient ses balles (le point d'impact suit sa course, pas la bande d'une passe)
        const co = Math.cos(p.cap), si = Math.sin(p.cap), lat = [-2.2, 2.2], px0 = m.gPrec?.[0] ?? b.x, py0 = m.gPrec?.[1] ?? b.y, L = Math.hypot(b.x - px0, b.y - py0);
        for (const dz of lat) { const tx = b.x - si * dz, ty = b.y + co * dz; effets.mitraille(p.x + co * 2 - si * dz * 0.8, sol + p.h + SOL - 0.3, p.y + si * 2 + co * dz * 0.8, tx, hauteur(tx, ty) + 0.2, ty); }
        if (L < 30) for (let l = 0; l < L; l += 1.2) for (const dz of lat) {
          const f = L > 0 ? l / L : 0, k = (m.gN = (m.gN ?? 0) + 1), gx = px0 + (b.x - px0) * f - si * (dz + (((k * 7.3) % 1) - 0.5) * 2), gy = py0 + (b.y - py0) * f + co * (dz + (((k * 3.1) % 1) - 0.5) * 2);
          effets.gerbeSol(gx, hauteur(gx, gy), gy);
        }
        effets.douilles(p.x, sol + p.h + SOL - 0.6, p.y, L);
        m.gPrec = [b.x, b.y]; m.lPrec = null;
      } else if (b.actif) {
        const bx = v.ux, by = v.uy, lat = [-2.2, 2.2], lPrec = m.lPrec ?? b.l - 0.5;
        const hb = hauteur(b.x, b.y);
        for (const dz of lat) {
          const tx = b.x - by * dz, ty = b.y + bx * dz;
          effets.mitraille(p.x + bx * 2 - by * dz * 0.8, sol + p.h + SOL - 0.3, p.y + by * 2 + bx * dz * 0.8, tx, hauteur(tx, ty) + 0.2, ty);
        }
        for (let l = lPrec; l < b.l; l += 1.2) for (const dz of lat) {
          const gx = v.x1 + bx * l - by * (dz + (((l * 7.3) % 1) - 0.5) * 2), gy = v.y1 + by * l + bx * (dz + (((l * 3.1) % 1) - 0.5) * 2);
          effets.gerbeSol(gx, hauteur(gx, gy), gy);
        }
        effets.douilles(p.x, sol + p.h + SOL - 0.6, p.y, b.l - lPrec);
        void hb;
        m.lPrec = b.l;
      } else { m.lPrec = null; m.gPrec = null; }
    }
    for (const [id, m] of modeles) if (!vus.has(id)) { scene.remove(m.pivot); scene.remove(m.ombre); modeles.delete(id); }
  }
  return { maj, vider, casteurs() { return [...modeles.values()].map(m => m.pivot); }, ombresSol() { return [...modeles.values()].map(m => m.ombre); } };      // les avions projettent dans la carte d'ombre, qui remplace leur disque au sol (session 3)
}
