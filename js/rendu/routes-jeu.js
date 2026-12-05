// Les routes et les chemins dans le jeu (v0.182.0 ; la règle : js/routes.js, `T.routes` ; le dessin d'une route : rendu/routes.js, partagé avec le labo).
// De loin, la chaussée est peinte dans le sol (`routesLigne` de rendu3d.js) ; de près (dès `PRES` px/m), ses pavés, ses bordures, ses bornes et les
// ornières des chemins sont des boîtes, rangées par morceaux de `MORCEAU_R` m pour que three ne dessine que ceux qu'on voit. Un trou (un obus,
// `route.version`) refait la route. Le rendu ne modifie jamais l'état.
import { boitesRoute } from './routes.js?v=0.186.0';

export const ROUTES_JEU = { pres: 8, morceau: 32 };      // px/m : à partir de là, les pavés ; m : le côté d'un morceau

export function creerRoutesJeu({ THREE, scene, bataille, surface, ppm }) {
  let pour = null, liste = [], lumiere = null;
  // (créés au premier besoin : un objet de three de plus dès le départ décale les identifiants, et les images de référence)
  let geo = null, mat = null, racine = null, m4, q4, e3, v3, s3, cc;
  const preparer = () => {
    if (racine) return;
    geo = new THREE.BoxGeometry(1, 1, 1); mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    m4 = new THREE.Matrix4(); q4 = new THREE.Quaternion(); e3 = new THREE.Euler(0, 0, 0, 'YXZ'); v3 = new THREE.Vector3(); s3 = new THREE.Vector3(); cc = new THREE.Color();
    racine = new THREE.Group(); scene.add(racine);
  };
  const lampe = () => {                     // la lumière des volumes, partagée avec les bâtiments, les chars, les ponts et le camp (`scene.userData.lumiere`)
    if (scene.userData.lumiere) { lumiere = scene.userData.lumiere; return; }
    lumiere = new THREE.Group();
    lumiere.add(new THREE.AmbientLight(0xffffff, 1.6));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.7); soleil.position.set(-6, 12, 5); lumiere.add(soleil);
    scene.add(lumiere); scene.userData.lumiere = lumiere;
  };
  function viderRoute(x) { for (const m of x.meshes) { racine.remove(m); m.dispose(); } x.meshes = []; x.fait = false; }
  function vider() { for (const x of liste) viderRoute(x); liste = []; pour = null; }
  // les boîtes d'une route, par morceau : un maillage instancié chacun, ses couleurs par instance
  function monterRoute(x, T) {
    viderRoute(x);
    const garde = (px, pz) => {
      const i = Math.floor(px), j = Math.floor(pz);
      if (i < 0 || j < 0 || i >= T.W || j >= T.H) return false;
      const c = j * T.W + i;
      return !T.profond[c] && !T.pont[c] && !(T.troncon && T.troncon[c] !== -1);
    };
    const par = new Map(), M = ROUTES_JEU.morceau;
    for (const o of boitesRoute(x.r, surface, garde)) {
      const k = `${Math.floor(o.x / M)},${Math.floor(o.z / M)}`;
      if (!par.has(k)) par.set(k, []);
      par.get(k).push(o);
    }
    for (const l of par.values()) {
      const im = new THREE.InstancedMesh(geo, mat, l.length);
      l.forEach((o, n) => { e3.set(o.rx, o.ry, 0); q4.setFromEuler(e3); im.setMatrixAt(n, m4.compose(v3.set(o.x, o.y, o.z), q4, s3.set(o.w, o.h, o.d))); im.setColorAt(n, cc.set(o.c)); });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();          // (three ne dessine que les morceaux dans la vue)
      racine.add(im); x.meshes.push(im);
    }
    x.version = x.r.version; x.fait = true;
  }
  function maj(sombre = 0) {
    const B = bataille(), T = B?.terrain;
    if (!T || T.routes !== pour) { vider(); if (T?.routes?.length) { pour = T.routes; liste = pour.map(r => ({ r, meshes: [], version: -1, fait: false })); lampe(); } }
    const pres = liste.length > 0 && ppm() >= ROUTES_JEU.pres;
    if (racine) racine.visible = pres;
    if (!pres) return;
    preparer();
    for (const x of liste) if (!x.fait || x.version !== x.r.version) monterRoute(x, T);      // (au premier regard de près, puis après chaque trou)
    for (const l of lumiere.children) if (l.isLight) l.intensity = (l.isAmbientLight ? 1.6 : 1.7) * (1 - 0.75 * Math.min(1, sombre));
  }
  return {
    maj, vider,
    get instances() { return liste.reduce((a, x) => a + x.meshes.reduce((b, m) => b + m.count, 0), 0); },
    detruire() { vider(); if (racine) { scene.remove(racine); geo.dispose(); mat.dispose(); } },
  };
}
