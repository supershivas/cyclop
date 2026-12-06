// Les bâtiments du champ dans le jeu (4 déc. 2026 ; la règle : js/bati-bataille.js, le dessin d'un bâtiment : rendu/bati.js, partagé avec le labo).
// Le rendu ne modifie jamais l'état : il lit `B.batis` (les bâtiments, leur `version`), les événements `bati` (ce qui tombe : la chute jouée) et
// les foyers (`foyers` de bati.js) pour les flammes du moteur (`effets.feux`, les mêmes que les arbres en feu). Le feu gagne aussi les arbres
// voisins, pour l'œil seulement (comme au labo : la règle ne connaît pas l'arbre qui brûle).
import { monterBati } from './bati.js?v=0.188.3';
import { foyers } from '../bati.js?v=0.188.3';
import { FEU_BATI } from '../data/bati.js?v=0.188.3';
import { hash2 } from '../lib/rng.js?v=0.188.3';

export const STYLE_BATIS_JEU = { bloc: 0.5 };      // les dégâts en blocs de 50 cm (la variante B du labo)
const FLAMMES = { max: 40, tous: 0.25, duree: 9 };  // au plus 40 foyers dessinés (les plus vifs), revus tous les quarts de seconde, chacun tenu 9 s après le dernier vu

export function creerBatisJeu({ THREE, scene, bataille, surface, effets }) {
  let pour = null, liste = [], lumiere = null, t = 0, prochain = 0, tick = 0;
  const flammes = new Map();
  const lampe = () => {                     // la lumière des volumes, partagée avec les chars, les ponts et le camp (`scene.userData.lumiere`)
    if (scene.userData.lumiere) { lumiere = scene.userData.lumiere; return; }
    lumiere = new THREE.Group();
    lumiere.add(new THREE.AmbientLight(0xffffff, 1.6));
    const soleil = new THREE.DirectionalLight(0xffffff, 1.7); soleil.position.set(-6, 12, 5); lumiere.add(soleil);
    scene.add(lumiere); scene.userData.lumiere = lumiere;
  };
  function vider() {
    for (const x of liste) { scene.remove(x.m.racine); x.m.detruire(); }
    liste = []; flammes.clear(); pour = null;
  }
  function monter(B) {
    vider(); pour = B.batis;
    if (!pour?.length) return;
    lampe();
    for (const Bt of pour) {
      // posé sur le sol dessiné (le plus haut sous son emprise : le sol dessiné est arrondi au mètre, la règle lit le quart)
      const e = Bt.b.emprise; let base = -Infinity;
      for (let x = e.x0; x <= e.x1 + 0.01; x += 1) for (let z = e.z0; z <= e.z1 + 0.01; z += 1) base = Math.max(base, surface(Bt.wx + x, Bt.wz + z));
      const m = monterBati(THREE, Bt.b, STYLE_BATIS_JEU, (x, z) => surface(Bt.wx + x, Bt.wz + z) - base, { poussiere: (x, y, z, v) => effets.poussiere(Bt.wx + x, base + y, Bt.wz + z, v), courNue: !!Bt.place?.courNue });
      m.racine.position.set(Bt.wx, base, Bt.wz); scene.add(m.racine);
      liste.push({ Bt, m, base, version: Bt.b.version });
    }
  }
  function maj(dt, evenements, sombre = 0) {
    const B = bataille();
    if (!B || B.batis !== pour) { if (B) monter(B); else vider(); }
    if (!liste.length) return;
    t += dt;
    for (const e of evenements) if (e.type === 'bati' && liste[e.k]) liste[e.k].m.tomber({ tombees: e.tombees }, t);
    for (const x of liste) { if (x.Bt.b.version !== x.version) { x.version = x.Bt.b.version; x.m.maj(); } x.m.animer(t); }
    for (const l of lumiere.children) if (l.isLight) l.intensity = (l.isAmbientLight ? 1.6 : 1.7) * (1 - 0.75 * Math.min(1, sombre));
    if (t < prochain) return;
    prochain = t + FLAMMES.tous; tick++;
    // les flammes : les foyers de chaque bâtiment, les plus vifs ; le feu gagne les arbres proches (l'œil seulement)
    const vus = [];
    liste.forEach(({ Bt, base }, i) => { for (const f of foyers(Bt.b)) vus.push({ x: Bt.wx + f.x, y: base + f.y, z: Bt.wz + f.z, n: f.n, cle: `${i}:${f.cle}` }); });
    const T = B.terrain, A = FEU_BATI.arbres;
    for (const s of vus) T.arbres.forEach((a, k) => {
      if (a.abattu) return;
      const d = Math.hypot(a.i + 0.5 - s.x, a.j + 0.5 - s.z);
      if (d < A.portee && hash2(tick, k, 631) < A.gagne * s.n * (1 - d / A.portee) ** 2 * FLAMMES.tous) effets.allumerArbre(k);
    });
    vus.sort((a, b) => b.n - a.n).length = Math.min(vus.length, FLAMMES.max);
    for (const f of vus) {
      let e = flammes.get(f.cle);
      if (!e) { e = { x: f.x, z: f.z, h: Math.max(0.3, f.y - surface(f.x, f.z)), fin: 0, t: 0, f: 0 }; effets.feux.push(e); flammes.set(f.cle, e); }
      e.fin = e.t + FLAMMES.duree;
    }
    for (const [c, e] of flammes) if (e.t > e.fin + 8) flammes.delete(c);
  }
  return { maj, vider, get nombre() { return liste.length; }, get instances() { return liste.reduce((a, x) => a + x.m.instances, 0); } };
}
