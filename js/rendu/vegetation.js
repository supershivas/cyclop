// La végétation : les arbres (un tronc, quelques branches nues ; abattus, une souche), les buissons (deux ou trois boîtes basses ; arrachés, il
// n'en reste rien) et l'herbe (des touffes de cinq brins, seulement de près, qui ondulent au vent). Seulement ce qu'on voit est dessiné : tous,
// ils coûtaient des dizaines de milliers de triangles (docs/domaines/rendu.md, « Les arbres et les buissons dessinés partout »). Le dessin seulement.
import * as SH from './shaders.js?v=0.176.14';
import { creerGeometries } from './geometries.js?v=0.176.14';
import { hash2 } from '../lib/rng.js?v=0.176.14';
import { BUISSONS_FORMES, BUISSONS_SAISONS, BUISSONS_TIRAGES } from '../data/buissons.js?v=0.176.14';
import { ARBRES_FONDU, ARBRES_GRAPPES, ARBRES_FAMILLES, ARBRES_ESSENCES, ARBRES_TIRAGES, ARBRES_ECHELLE, ARBRES_AUTOMNE, ARBRES_PPM_FEUILLES, ARBRES_FEUILLES, ARBRES_VARIANTES, ARBRES_COUCHE, ARBRES_GROSSIER } from '../data/arbres.js?v=0.176.14';
import { dansLEcran } from './vue-ecran.js?v=0.176.14';

// `THREE`, `scene`, `col`, `camera`, `vue`, `solY` (la hauteur moyenne du sol), `distance(zoom)`, `surface(x, z)` et `petit()` (aux zooms où un soldat n'est qu'un point)
// viennent de creerRendu ; `terrain()`, `vide()` et `ombres()` sont lus à chaque appel (le terrain change à chaque bataille). `ombres()` rend `{ ARBRES_OMBRES, aoPos, aoGeo, soleil }` :
// les arbres vus remplissent le tampon des ombres, qui reste à rendu3d.js avec le soleil (il passera ici avec lui).
export function creerVegetation({ THREE, scene, col, camera, vue, solY: SOL_Y, distance, surface, petit, terrain, vide, ombres, ppm, saison, arbres: optsArbres = null, buissons: optsBuissons = null }) {
  const { geometrieArbre, geometrieBuisson, geometrieBuissonVarie, geometrieTroncs, geometrieTroncLoin, geometrieFeuilles, geometrieSouche } = creerGeometries(THREE, col);
  // `arbres` : null, les arbres d'avant (un tronc, quatre branches) ; sinon (labo « Des arbres plus variés ») `{ formes, feuilles, chute, abattus }` : des familles de formes, des feuilles
  // selon la saison (`saison()` rend l'horloge de la bataille ou null), la chute des feuilles au fil des jours, les abattus longs. `ppm()` : les pixels par mètre du zoom.
  let opts = optsArbres, forcee = null, trisArbres = 0, nbArbres = 0, msArbres = 0;
  // ─── Les arbres : un tronc, quelques branches nues ; abattus, une souche ───
  const arbresMesh = [];
  // le vent (Jérôme, v0.84.0) : sa force × son sens (x, z), lu par l'herbe, les roseaux et les arbres ; (0, 0) : l'air est calme (le labo, et d'avant)
  const vent = { uVent: { value: new THREE.Vector2() }, uTV: { value: 0 } };
  // les arbres plient : un déplacement du monde qui grandit avec le carré de la hauteur au-dessus du pied (le tronc plie peu, la cime beaucoup), dans le sens du vent, avec des rafales ; les instances tournent, d'où le décalage après leur matrice
  const plierAuVent = (mat) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uVent = vent.uVent; sh.uniforms.uTV = vent.uTV;
      sh.vertexShader = 'uniform vec2 uVent; uniform float uTV;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float hArb = max(transformed.y, 0.0);
        float rafaleArb = 0.75 + 0.25 * sin(uTV * 1.7 + mvPosition.x * 0.21 + mvPosition.z * 0.17);
        mvPosition.xz += uVent * hArb * hArb * 0.014 * rafaleArb;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    mat.customProgramCacheKey = () => 'vent-arbre';
    return mat;
  };
  // les feuilles des arbres variés : le vent, et le fondu en trame entre deux niveaux de détail (ARBRES_FONDU) : `aFondu` par instance vaut 1 (toujours dessiné),
  // f dans [0, 1[ (dessiné là où la trame de Bayer 4 × 4 est sous f) ou 2 + f (là où elle ne l'est pas) : les deux niveaux d'un même arbre se partagent les pixels
  const plierFondu = (mat) => {
    plierAuVent(mat);
    const vent = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      vent(sh);
      sh.vertexShader = 'attribute float aFondu; varying float vFondu;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n        vFondu = aFondu;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying float vFondu;
      float bayer4(vec2 p) { vec2 q = mod(floor(p), 4.0); float a = mod(q.x, 2.0), b = mod(q.y, 2.0), c = floor(q.x / 2.0), d = floor(q.y / 2.0);
        return (4.0 * (2.0 * abs(a - b) + b) + (2.0 * abs(c - d) + d) + 0.5) / 16.0; }
      void main() {
        if (vFondu < 1.5) { if (bayer4(gl_FragCoord.xy) >= vFondu) discard; } else if (bayer4(gl_FragCoord.xy) < vFondu - 2.0) discard;`);
    };
    mat.customProgramCacheKey = () => 'vent-feuille-fondu';
    return mat;
  };
  // n instances de m sont prêtes : seules leurs n matrices partent vers la carte graphique (sans plage, three.js renvoie tout le tampon, prévu pour tous les arbres ou buissons de la carte :
  // ~140 maillages × 1 619 arbres × 64 octets, ~14 Mo par image, vides compris ; chantier terrain-végétation, lot 0)
  const envoyer = (m, n) => {
    m.count = n;
    if (!n) return;
    const im = m.instanceMatrix; im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true;
  };
  const arbreMat = plierAuVent(new THREE.MeshBasicMaterial({ color: col('s'), side: THREE.DoubleSide }));
  function preparerArbres() {
    const T = terrain();
    arbresMesh.forEach(m => { scene.remove(m); m.geometry.dispose(); });
    arbresMesh.length = 0;
    if (opts) { preparerArbresVaries(T); return; }
    for (const loin of [false, true]) for (const abattu of [0, 1]) for (let v = 0; v < 4; v++) {
      const m = new THREE.InstancedMesh(geometrieArbre(v, abattu, loin), arbreMat, Math.max(1, T.arbres.length));
      m.count = 0; m.frustumCulled = false; m.userData = { abattu, v, loin, tri: m.geometry.attributes.position.count / 3 };
      arbresMesh.push(m); scene.add(m);
    }
  }
  // un objet posé en (x, z), haut de `h` m et large de `r` m de rayon, tombe-t-il dans l'écran (avec une marge) ? Son pied ET son sommet comptent : un arbre dont le pied est sorti par le bas
  // de l'écran garde sa cime à l'écran (v0.94.2, Jérôme : « les éléments au premier plan disparaissent » : le pied seul, avec 30 % de marge, retirait un arbre de 9 m dont le pied était à 60 pixels
  // sous l'écran, alors qu'à 16 px/m sa cime y montait de 85 à 110 pixels) ; la marge de côté suit son rayon
  const dansLaVue = (x, z, e, b, h = 0, r = 0) => {
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return false;
    return dansLEcran(e, x, surface(x, z), z, h, r);       // (à sa vraie hauteur : une colline du premier plan monte à l'écran, v0.73.1)
  };
  // la hauteur et le rayon qu'on lui donne pour la vue : un arbre (cime comprise ; les arbres variés : leur hauteur, au plus ×1,5 pour les grands, et la couronne)
  const ARBRE_RAYON = 5;
  // les arbres et les buissons : seulement ceux qu'on voit (tous, ils coûtaient des dizaines de milliers de triangles)
  function majArbres(e, b) {
    const t0 = performance.now();
    if (opts) majArbresVaries(e, b); else majArbresActuels(e, b);
    msArbres += (performance.now() - t0 - msArbres) * 0.05;
  }
  function majArbresActuels(e, b) {
    const T = terrain(), { ARBRES_OMBRES, aoPos, aoGeo, soleil } = ombres();
    const m4 = new THREE.Matrix4();
    let o = 0;
    trisArbres = 0;
    // de loin (le sol à plat, ou plus loin de la caméra que le point visé, de 30 %, et 160 m au moins), un arbre n'est qu'un tronc
    const cp = camera.position, lim = Math.max(160, distance(vue.zoom) * 1.3) ** 2;
    const loin = a => petit() || (a.i - cp.x) ** 2 + (SOL_Y - cp.y) ** 2 + (a.j - cp.z) ** 2 > lim;
    for (const m of arbresMesh) {
      let n = 0;
      for (const a of T.arbres) {
        if (a.abattu !== m.userData.abattu || a.v !== m.userData.v || loin(a) !== m.userData.loin || !dansLaVue(a.i + 0.5, a.j + 0.5, e, b, a.abattu ? 2 : 6 + a.v + 3, ARBRE_RAYON)) continue;
        const y = surface(a.i + 0.5, a.j + 0.5);
        m4.makeTranslation(a.i + 0.5, y, a.j + 0.5);
        m.setMatrixAt(n++, m4);
        if (o < ARBRES_OMBRES && !m.userData.loin) { aoPos[o * 4] = a.i + 0.5; aoPos[o * 4 + 1] = y; aoPos[o * 4 + 2] = a.j + 0.5; aoPos[o * 4 + 3] = a.abattu ? 1.2 : 6 + a.v; o++; }
      }
      envoyer(m, n);
      trisArbres += n * m.userData.tri;
    }
    const at = aoGeo.attributes.aPos; at.clearUpdateRanges(); at.addUpdateRange(0, o * 4); at.needsUpdate = true;
    aoGeo.instanceCount = soleil.lengthSq() > 0.01 && !petit() ? o : 0;     // (de loin, pas d'ombres d'arbres)
  }

  // ─── Les arbres variés (labo « Des arbres plus variés », v0.52.6) ───
  // Un maillage de tronc par famille (et un tronc de loin, deux abattus), des maillages de feuilles par (famille, dégarni) refaits quand la saison change.
  // Famille, taille, sens et chute de chaque arbre : le hachage de sa position, tiré une fois par bataille (`infos`, parallèle à `T.arbres` : on n'écrit rien dans le terrain).
  let couronnes = [], couronneMode = null, couronneCoul = [];       // un maillage par teinte (6 au plus) : pas de couleur par instance, qui restait blanche sur certaines cartes graphiques
  let FAMS = ARBRES_FAMILLES;      // les familles de formes, ou les essences (`opts.essences`, labo « Des arbres réalistes »)
  let infos = [], troncs = [], feuilles = [], feuillesG = [], feuillesR = [], loinMesh = null, abattuMesh = [null, null], modeVu = null;
  const tire = (a, graine) => hash2(a.i, a.j, graine);
  function preparerArbresVaries(T) {
    FAMS = opts.essences ? ARBRES_ESSENCES : ARBRES_FAMILLES;
    const poids = FAMS.reduce((s, f) => s + f.poids, 0), cap = Math.max(1, T.arbres.length);
    const [h0, h1] = ARBRES_ECHELLE.hauteur, [w0, w1] = ARBRES_ECHELLE.largeur;
    vuArbre = new Uint8Array(T.arbres.length); chutes.clear(); atterri.clear(); gisants = null;
    infos = T.arbres.map(a => {
      let r = tire(a, ARBRES_TIRAGES.famille) * poids, fam = 0;
      while (fam < FAMS.length - 1 && r >= FAMS[fam].poids) r -= FAMS[fam++].poids;
      const F = FAMS[fam], t = tire(a, ARBRES_TIRAGES.taille), hr = (F.h + a.v * F.dh) / F.h * (h0 + (h1 - h0) * t);
      const sxz = (w0 + (w1 - w0) * tire(a, ARBRES_TIRAGES.taille + 100)) * (1 + (hr - 1) * 0.5), yaw = tire(a, ARBRES_TIRAGES.sens) * Math.PI * 2;
      return { fam, sx: sxz, sy: hr, H: F.h * hr, c: Math.cos(yaw), s: Math.sin(yaw), d: tire(a, ARBRES_TIRAGES.feuilles), t: tire(a, ARBRES_TIRAGES.chute), va: Math.floor(tire(a, ARBRES_TIRAGES.variante) * ARBRES_VARIANTES.n), fb: tire(a, ARBRES_TIRAGES.brule) < ARBRES_COUCHE.brule, u: tire(a, ARBRES_TIRAGES.couche) };
    });
    feuilleMat ??= plierFondu(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const ajouter = (geo, userData) => {
      const m = new THREE.InstancedMesh(geo, userData.couronne ? plierAuVent(new THREE.MeshBasicMaterial()) : userData.feuilles ? feuilleMat : userData.tronc && userData.tronc !== 's' ? plierAuVent(new THREE.MeshBasicMaterial({ color: col(userData.tronc), side: THREE.DoubleSide })) : arbreMat, cap);
      m.count = 0; m.frustumCulled = false; m.userData = { ...userData, tri: geo.attributes.position.count / 3 };
      arbresMesh.push(m); scene.add(m); return m;
    };
    troncs = FAMS.map(F => ajouter(geometrieTroncs(F.id), { tronc: F.tronc }));
    loinMesh = ajouter(geometrieTroncLoin(), {});
    // la couronne de loin (ou en dessous de 4 pixels par mètre) : un seul cube par arbre, à la couleur de la saison (Jérôme, v0.59.3 : les feuilles se voient à tous les zooms)
    const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
    couronnes = Array.from({ length: 6 }, () => ajouter(cube, { couronne: true }));
    couronneMode = null;
    abattuMesh = [null, null];
    // (créés au premier besoin : un objet de plus dans la scène tire des identifiants avec `Math.random`, voir « Piège » plus haut)
    feuilles = FAMS.map(() => Array.from({ length: ARBRES_VARIANTES.n }, () => [null, null]));
    feuillesG = FAMS.map(() => Array.from({ length: ARBRES_VARIANTES.n }, () => [null, null]));      // le feuillage grossier (ARBRES_GROSSIER)
    feuillesR = FAMS.map(() => Array.from({ length: ARBRES_VARIANTES.n }, () => [null, null]));      // avec les grappes : les touffes rondes d'un arbre moyen (sous ARBRES_GRAPPES.ppm)
    modeVu = null;
  }
  // les feuilles de la saison : la saison de la bataille (été, automne, hiver nu, hiver sous la neige), ou celle qu'on force (le printemps du labo)
  function modeFeuilles() {
    if (forcee) return forcee;
    if (!opts.feuilles) return 'nu';
    const h = saison?.();
    if (!h) return 'automne';
    return h.enneige ? 'neige' : h.saison === 'hiver' ? 'nu' : h.saison === 'ete' ? 'ete' : h.saison === 'printemps' ? 'printemps' : 'automne';
  }
  function refaireFeuilles(mode) {
    modeVu = mode;
    FAMS.forEach((F, f) => Array.from({ length: ARBRES_VARIANTES.n }, (_, va) => [va, 0]).concat(Array.from({ length: ARBRES_VARIANTES.n }, (_, va) => [va, 1])).forEach(([va, d]) => {
      // les feuilles de près ; les grossières (de loin) ; avec les grappes, l'intermédiaire : les mêmes grappes en boules grossières (v0.139.1)
      for (const [tab, grossier, grappes, res] of [[feuilles, false, !!opts.grappes, 'moyen'], [feuillesG, true, false, true], ...(opts.grappes ? [[feuillesR, false, true, true]] : [])]) {
        const g = mode === 'nu' ? null : geometrieFeuilles(F.id, mode, d, opts.chanfrein ?? 0, !!opts.rond, va, grossier, opts.essences ? { grappes, teintes: opts.teintes ?? null, res } : null);
        if (g) g.setAttribute('aFondu', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, terrain().arbres.length)).fill(1), 1).setUsage(THREE.DynamicDrawUsage));
        let m = tab[f][va][d];
        if (!g) { if (m) m.userData.vide = true; continue; }
        if (!m) {
          m = new THREE.InstancedMesh(g, feuilleMat, Math.max(1, terrain().arbres.length));
          m.count = 0; m.frustumCulled = false; m.userData = { feuilles: true };
          tab[f][va][d] = m; arbresMesh.push(m); scene.add(m);
        } else { m.geometry.dispose(); m.geometry = g; }
        m.userData.vide = false; m.userData.tri = g.attributes.position.count / 3;
      }
    }));
    gisants?.synchro();
  }
  // 0 : touffu, 1 : dégarni, 2 : nu. En automne, un arbre sur trois est dégarni ; avec la chute (labo), la part de nus et de dégarnis grandit de jour en jour.
  function etatFeuilles(inf, mode, h) {
    if (mode === 'printemps') return inf.d < 0.5 ? 1 : 0;
    if (mode !== 'automne') return 0;
    if (opts.chute && h) { const p = h.jours > 1 ? (h.jour - 1) / (h.jours - 1) : 0; return inf.t < p ? 2 : inf.t < p + ARBRES_AUTOMNE.margeChute ? 1 : 0; }
    return inf.d < ARBRES_AUTOMNE.degarni ? 1 : 0;
  }
  // La chute (Jérôme, retours du 30 octobre, v0.99.11 : « une animation de chute sous un bombardement ») : un arbre vu debout qu'on retrouve abattu bascule pendant `DUREE_CHUTE` s autour de son pied
  // (de plus en plus vite), puis il est remplacé par le tronc couché. Le dessin seulement : le temps du dessin (gelé par la pause), aucun hasard ; un arbre déjà abattu au premier regard (partie chargée) ne tombe pas.
  const DUREE_CHUTE = 1.5;
  let tVeg = 0, vuArbre = new Uint8Array(0);      // vuArbre : 1 vu debout, 2 vu abattu
  const chutes = new Map();                       // numéro de l'arbre → instant où il commence à tomber
  const atterri = new Map();                      // numéro de l'arbre abattu → instant où il a touché le sol (ou, vu déjà couché : un instant fictif, plus ou moins ancien)
  // Les arbres couchés (Jérôme, 1er novembre : « l'arbre reste au sol de la manière dont il est tombé : même axe, même largeur de tronc, même feuillage à moitié enterré ; il peut brûler, ou non ;
  // le feuillage disparaît doucement s'il n'a pas brûlé ») : les mêmes troncs et les mêmes feuilles que debout, basculés de 90° autour de leur pied, enfoncés d'une part du tronc ; des maillages à part
  // (sans le vent, qui plierait un tronc couché), créés au premier besoin. Le feuillage rapetisse vers le centre de la couronne.
  let gisants = null;
  function creerGisants() {
    const clair = new THREE.MeshBasicMaterial({ color: col('s'), side: THREE.DoubleSide }), noir = new THREE.MeshBasicMaterial({ color: col('t'), side: THREE.DoubleSide });
    const fm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), cap = Math.max(1, terrain().arbres.length);
    const mesh = (geo, mat, extra = {}) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.userData = { ...extra, n: 0, tri: geo.attributes.position.count / 3 }; arbresMesh.push(m); scene.add(m); return m; };
    const G = {
      troncs: FAMS.map((F, f) => [mesh(troncs[f].geometry, clair), mesh(troncs[f].geometry, noir)]),
      feuilles: FAMS.map(() => Array.from({ length: ARBRES_VARIANTES.n }, () => [null, null])),
      loin: [mesh(loinMesh.geometry, clair), mesh(loinMesh.geometry, noir)],
      souches: [mesh(geometrieSouche(), clair), mesh(geometrieSouche(), noir)],
      synchro() {                                      // les feuilles ont changé de saison : les couchés reprennent leurs géométries
        feuilles.forEach((par, f) => par.forEach((ds, va) => ds.forEach((src, d) => {
          if (!src) return;
          let m = G.feuilles[f][va][d];
          if (!m) m = G.feuilles[f][va][d] = mesh(src.geometry, fm);
          else m.geometry = src.geometry;
          m.userData.tri = src.userData.tri; m.userData.vide = src.userData.vide;
        })));
      },
    };
    G.synchro();
    return G;
  }
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), axeChute = new THREE.Vector3();
  let feuilleMat = null;                  // (au premier besoin : un objet de plus dans la scène change l'empreinte)
  const m4v = new THREE.Matrix4();
  function majArbresVaries(e, b) {
    const T = terrain(), { ARBRES_OMBRES, aoPos, aoGeo, soleil } = ombres();
    if (!infos.length && T.arbres.length) return;
    const mode = modeFeuilles(), pm = ppm(), feuillu = pm >= ARBRES_PPM_FEUILLES && mode !== 'nu';
    if (feuillu && mode !== modeVu) refaireFeuilles(mode);
    const h = saison?.() || null;
    if (mode !== 'nu' && mode !== couronneMode) { couronneCoul = (ARBRES_FEUILLES[mode]?.dessus ?? []).map(c => c[0] === '#' ? new THREE.Color(c) : col(c)); couronneMode = mode; couronnes.forEach((m, i) => m.material.color.copy(couronneCoul[i % couronneCoul.length] ?? col('o'))); }
    for (const m of arbresMesh) m.userData.n = 0;
    const cp = camera.position, lim = Math.max(160, distance(vue.zoom) * 1.3) ** 2, pose = petit();
    let o = 0;
    const couronne = (k, x, y, z, inf) => {
      if (mode === 'nu' || !couronneCoul.length) return;
      const d = etatFeuilles(inf, mode, h); if (d >= 2) return;
      const w = inf.sx * 4.2 * (d ? 0.7 : 1), m = couronnes[(k % couronneCoul.length) % couronnes.length];
      m4v.set(w, 0, 0, x, 0, inf.H * 0.45, 0, y + inf.H * 0.55, 0, 0, w, z, 0, 0, 0, 1);
      m.setMatrixAt(m.userData.n++, m4v);
    };
    // un arbre couché : basculé de `th` rad autour de son pied (vers (−s, c)), enfoncé de `bas` m ; `echelle` rapetisse la couronne vers son centre (hauteur `hc` dans la forme de la famille)
    const mCouche = new THREE.Matrix4();
    const mettreCouche = (m, x, y, z, inf, th, bas, echelle = 1, hc = 0) => {
      axeChute.set(inf.c, 0, inf.s);
      mA.makeRotationAxis(axeChute, th);
      mB.set(inf.c * inf.sx, 0, inf.s * inf.sx, 0, 0, inf.sy, 0, 0, -inf.s * inf.sx, 0, inf.c * inf.sx, 0, 0, 0, 0, 1);
      mA.multiply(mB);
      if (echelle !== 1) { mCouche.set(echelle, 0, 0, 0, 0, echelle, 0, hc * (1 - echelle), 0, 0, echelle, 0, 0, 0, 0, 1); mA.multiply(mCouche); }
      mA.elements[12] += x; mA.elements[13] += y - bas; mA.elements[14] += z;
      m.setMatrixAt(m.userData.n++, mA);
    };
    const mettre = (m, x, y, z, inf) => {
      m4v.set(inf.c * inf.sx, 0, inf.s * inf.sx, x, 0, inf.sy, 0, y, -inf.s * inf.sx, 0, inf.c * inf.sx, z, 0, 0, 0, 1);
      m.setMatrixAt(m.userData.n++, m4v);
    };
    for (let k = 0; k < T.arbres.length; k++) {
      const a = T.arbres[k], inf = infos[k];
      if (!dansLaVue(a.i + 0.5, a.j + 0.5, e, b, a.abattu ? 2 : inf.H * 1.3, ARBRE_RAYON)) continue;
      const loin = (a.i - cp.x) ** 2 + (SOL_Y - cp.y) ** 2 + (a.j - cp.z) ** 2 > lim;       // (le détail à tous les zooms : seuls les arbres au-delà de la portée n'ont qu'un cube)
      const x = a.i + 0.5, z = a.j + 0.5, y = surface(x, z);
      if (a.abattu) { if (vuArbre[k] === 1 && !chutes.has(k)) chutes.set(k, tVeg); else if (vuArbre[k] === 0 && !atterri.has(k)) atterri.set(k, tVeg - inf.u * (ARBRES_COUCHE.tient + ARBRES_COUCHE.fane) * 1.35); vuArbre[k] = 2; } else vuArbre[k] = 1;
      let tombe = -1, th = 0;
      if (a.abattu) {
        gisants ??= creerGisants();
        // son axe : il s'incline du bas de la pente vers le haut (le tronc suit le sol : sa pointe se pose sur la hauteur du terrain à 80 % de sa longueur)
        const L = inf.H * 0.8, hp = surface(x - inf.s * L, z + inf.c * L), phi = Math.max(-0.5, Math.min(0.5, Math.atan2(hp - y, L)));
        th = Math.PI / 2 - phi;
        if (chutes.has(k) && !loin) {
          tombe = (tVeg - chutes.get(k)) / DUREE_CHUTE;
          if (tombe >= 1) { chutes.delete(k); atterri.set(k, tVeg - (tombe - 1) * DUREE_CHUTE); tombe = -1; }
        }
        const bas = ARBRES_COUCHE.enfonce * inf.sx * (tombe >= 0 ? tombe * tombe : 1), ang = tombe >= 0 ? th * tombe * tombe : th;
        const br = inf.fb ? 1 : 0;
        if (loin) { mettreCouche(gisants.loin[br], x, y, z, { ...inf, sx: inf.sx, sy: inf.H }, ang, bas); }
        else {
          mettreCouche(gisants.troncs[inf.fam][br], x, y, z, inf, ang, bas);
          mettreCouche(gisants.souches[br], x, y, z, { ...inf, sy: 1 }, 0, 0.1);
          if (feuillu) {
            const age = tombe >= 0 ? 0 : tVeg - (atterri.get(k) ?? tVeg), C = ARBRES_COUCHE;
            const f = inf.fb ? 1 - Math.min(1, age / C.brulure) : age < C.tient ? 1 : 1 - Math.min(1, (age - C.tient) / C.fane);
            const d = etatFeuilles(inf, mode, h);
            const src = d < 2 ? feuilles[inf.fam][inf.va][d] : null, m = f > 0.04 && src && !src.userData.vide ? gisants.feuilles[inf.fam][inf.va][d] : null;
            if (m) mettreCouche(m, x, y, z, inf, ang, bas, 0.35 + 0.65 * f * f, FAMS[inf.fam].h * 0.75);
          }
        }
      }
      if (a.abattu) { /* (dessiné ci-dessus) */ }
      // (v0.141.3, Jérôme : « des arbres très peu détaillés à côté d'arbres très détaillés » : un arbre debout plus loin que 1,3 fois le point visé n'était qu'un tronc et un cube ;
      //  son niveau ne dépend plus que de ses pixels par mètre à l'écran, ci-dessous : grappes, intermédiaire, grossier)
      else {
        // le niveau de l'arbre selon ses pixels par mètre à l'écran (q) : grappes (près), intermédiaire, grossier (loin) ; autour de chaque seuil, les deux niveaux en trame (ARBRES_FONDU)
        const q = pm * distance(vue.zoom) / Math.max(1e-3, Math.hypot(a.i - cp.x, y - cp.y, a.j - cp.z)), B = ARBRES_FONDU.bande;
        if (q >= ARBRES_GROSSIER.ppm) mettre(troncs[inf.fam], x, y, z, inf);
        else { m4v.set(inf.sx, 0, 0, x, 0, inf.H, 0, y, 0, 0, inf.sx, z, 0, 0, 0, 1); loinMesh.setMatrixAt(loinMesh.userData.n++, m4v); }        // quelques pixels : le tronc seul
        if (!feuillu) couronne(k, x, y, z, inf);
        else {
          const d = etatFeuilles(inf, mode, h);
          if (d < 2) {
            const prés = feuilles, moyen = opts.grappes ? feuillesR : feuilles;
            const poser = (tab, f) => { const m = tab[inf.fam][inf.va][d]; if (!m || m.userData.vide) return; const n = m.userData.n; mettre(m, x, y, z, inf); m.geometry.attributes.aFondu.array[n] = f; };
            const s1 = ARBRES_GRAPPES.ppm, s0 = ARBRES_GROSSIER.ppm;
            if (q >= s1 * (1 + B)) poser(prés, 1);
            else if (q > s1 * (1 - B)) { const t = (q - s1 * (1 - B)) / (2 * B * s1); if (moyen === prés) poser(prés, 1); else { poser(prés, t); poser(moyen, 2 + t); } }
            else if (q >= s0 * (1 + B)) poser(moyen, 1);
            else if (q > s0 * (1 - B)) { const t = (q - s0 * (1 - B)) / (2 * B * s0); poser(moyen, t); poser(feuillesG, 2 + t); }
            else poser(feuillesG, 1);
          }
        }
      }
      if (o < ARBRES_OMBRES && !loin) { aoPos[o * 4] = x; aoPos[o * 4 + 1] = y; aoPos[o * 4 + 2] = z; aoPos[o * 4 + 3] = a.abattu ? 1.2 : inf.H; o++; }
    }
    trisArbres = 0; nbArbres = 0;
    for (const m of arbresMesh) { const af = m.geometry.attributes.aFondu; if (af && m.userData.n) { af.clearUpdateRanges(); af.addUpdateRange(0, m.userData.n); af.needsUpdate = true; } }
    for (const m of arbresMesh) { envoyer(m, m.userData.n); trisArbres += m.count * m.userData.tri; nbArbres += m.count; }
    const at = aoGeo.attributes.aPos; at.clearUpdateRanges(); at.addUpdateRange(0, o * 4); at.needsUpdate = true;
    aoGeo.instanceCount = soleil.lengthSq() > 0.01 && !pose ? o : 0;
  }

  // ─── Les buissons : deux ou trois boîtes basses ; arrachés, il n'en reste rien ───
  // le dessus du feuillage plus clair (la glaise), les flancs sombres (la boue)
  const buissonsMesh = [];
  const buissonMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // Les buissons variés (`optsBuissons` ; null : ceux d'avant) : une forme par buisson (le hachage de sa position), un maillage par forme, refait quand la saison change ; la taille suit son `v`
  let optsB = optsBuissons, infosB = [], modeB = null, teintesB = 0;
  function preparerBuissons() {
    const T = terrain();
    buissonsMesh.forEach(m => { scene.remove(m); m.geometry.dispose(); });
    buissonsMesh.length = 0; modeB = null;
    if (optsB) {
      const poids = BUISSONS_FORMES.reduce((a, F) => a + F.poids, 0);
      infosB = T.buissons.map(b => {
        let r = hash2(b.i, b.j, BUISSONS_TIRAGES.forme) * poids, f = 0;
        while (f < BUISSONS_FORMES.length - 1 && r >= BUISSONS_FORMES[f].poids) r -= BUISSONS_FORMES[f++].poids;
        return { f, rot: Math.floor(hash2(b.i, b.j, BUISSONS_TIRAGES.rotation) * 4), t: hash2(b.i, b.j, BUISSONS_TIRAGES.taille) };
      });
      BUISSONS_FORMES.forEach((F, f) => {
        const m = new THREE.InstancedMesh(new THREE.BufferGeometry(), buissonMat, Math.max(1, T.buissons.length));
        m.count = 0; m.frustumCulled = false; m.userData = { f }; buissonsMesh.push(m); scene.add(m);
      });
      return;
    }
    for (let v = 0; v < 3; v++) {
      const m = new THREE.InstancedMesh(geometrieBuisson(v), buissonMat, Math.max(1, T.buissons.length));
      m.count = 0; m.frustumCulled = false; m.userData = { v };
      buissonsMesh.push(m); scene.add(m);
    }
  }
  function majBuissons(e, bornes) {
    const T = terrain();
    // de loin (le sol à plat), un buisson ne fait que deux pixels : on ne les dessine pas (tout le champ : ~25 000 triangles)
    if (petit()) { for (const m of buissonsMesh) m.count = 0; return; }
    const m4 = new THREE.Matrix4();
    if (optsB) {
      const h = saison?.(), mode = forcee || (!h ? 'automne' : h.enneige ? 'neige' : h.saison === 'hiver' ? 'nu' : h.saison === 'ete' ? 'ete' : h.saison === 'printemps' ? 'printemps' : 'automne'), P = BUISSONS_SAISONS[mode] ?? BUISSONS_SAISONS.nu;
      if (mode !== modeB) {            // la saison a changé : les formes se refont dans ses couleurs
        modeB = mode; teintesB = P.dessus.length;
        for (const m of buissonsMesh) { m.geometry.dispose(); m.geometry = geometrieBuissonVarie(BUISSONS_FORMES[m.userData.f], P, 0, !!optsB.rond); }
      }
      for (const m of buissonsMesh) m.count = 0;
      for (let k = 0; k < T.buissons.length; k++) {
        const b = T.buissons[k], inf = infosB[k];
        if (b.detruit || !dansLaVue(b.i + 0.5, b.j + 0.5, e, bornes, 3, 3)) continue;
        const m = buissonsMesh[inf.f], s = (0.85 + 0.2 * b.v) * (0.9 + 0.2 * inf.t), c = [1, 0, -1, 0][inf.rot], sn = [0, 1, 0, -1][inf.rot];
        m4.set(c * s, 0, sn * s, b.i + 0.5, 0, s, 0, surface(b.i + 0.5, b.j + 0.5), -sn * s, 0, c * s, b.j + 0.5, 0, 0, 0, 1);
        m.setMatrixAt(m.count++, m4);
      }
      for (const m of buissonsMesh) envoyer(m, m.count);
      return;
    }
    for (const m of buissonsMesh) {
      let n = 0;
      for (const b of T.buissons) {
        if (b.detruit || b.v !== m.userData.v || !dansLaVue(b.i + 0.5, b.j + 0.5, e, bornes, 3, 3)) continue;
        m4.makeTranslation(b.i + 0.5, surface(b.i + 0.5, b.j + 0.5), b.j + 0.5);
        m.setMatrixAt(n++, m4);
      }
      envoyer(m, n);
    }
  }

  // ─── L'herbe : des touffes de cinq brins (seulement de près), qui ondulent au vent ;
  // une touffe disparaît quand l'herbe de sa case meurt (obus, boue) ───
  let touffes = null;                 // { x, z, c } : les touffes possibles (tirées une fois, l'aspect seulement)
  const TOUFFES_MAX = 6000;
  const tPos = new Float32Array(TOUFFES_MAX * 3);
  const herbeGeo = new THREE.InstancedBufferGeometry();
  {
    const p = [], h = [];
    for (const [x, l, ht] of [[-0.34, -0.2, 0.5], [-0.15, -0.06, 0.75], [0.02, 0.04, 0.9], [0.2, 0.12, 0.7], [0.36, 0.22, 0.45]]) {
      p.push(x - 0.07, 0, 0, x + 0.07, 0, 0, x + l, ht, 0); h.push(0, 0, 1);
    }
    herbeGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    herbeGeo.setAttribute('aHaut', new THREE.Float32BufferAttribute(h, 1));
    herbeGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage));
    herbeGeo.instanceCount = 0;
  }
  const herbeMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uVent: vent.uVent, uBas: { value: col('g') }, uHaut: { value: col('h') } },
    vertexShader: SH.herbeMat.v,
    fragmentShader: SH.herbeMat.f,
    side: THREE.DoubleSide,
  });
  const herbeMesh = new THREE.Mesh(herbeGeo, herbeMat); herbeMesh.frustumCulled = false; herbeMesh.renderOrder = 1;
  scene.add(herbeMesh);
  function preparerHerbe() {
    const T = terrain();
    // une touffe pour ~10 m² d'herbe drue (moins pour l'herbe rare), placée par un hachage de la case
    const xs = [], zs = [], cs = [];
    for (let j = 0; j < T.H; j++) for (let i = 0; i < T.W; i++) {
      const c = j * T.W + i, d = T.herbe[c];
      if (!d) continue;
      const hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
      if ((hsh % 1000) / 1000 >= d * 0.035) continue;
      xs.push(i + ((hsh >>> 10) % 100) / 100); zs.push(j + ((hsh >>> 17) % 100) / 100); cs.push(c);
    }
    touffes = { x: Float32Array.from(xs), z: Float32Array.from(zs), c: Int32Array.from(cs) };
  }
  function majHerbe(x0, x1, z0, z1, e, masquee) {
    const T = terrain();
    if (masquee || !touffes) { herbeMesh.visible = false; vuesHerbe = 0; return; }
    if (!vide()) herbeMesh.visible = true;
    let k = 0;
    const { x: X, z: Z, c: Cc } = touffes;
    // (pas plus loin de la caméra que le point visé, de 25 % : au-delà, une touffe ne fait qu'un pixel ; au ras du sol,
    // sans cette limite, il y en avait 3 000 jusqu'à l'horizon)
    const cp = camera.position, lim = (distance(vue.zoom) * 1.25) ** 2;
    for (let n = 0; n < X.length && k < TOUFFES_MAX; n++) {
      const x = X[n], y = Z[n];
      if (x < x0 || x > x1 || y < z0 || y > z1 || !T.herbe[Cc[n]] || (x - cp.x) ** 2 + (SOL_Y - cp.y) ** 2 + (y - cp.z) ** 2 > lim) continue;
      const hs = surface(x, y);
      const cxp = e[0] * x + e[4] * hs + e[8] * y + e[12], cyp = e[1] * x + e[5] * hs + e[9] * y + e[13], cw = e[3] * x + e[7] * hs + e[11] * y + e[15];
      if (cxp < -1.05 * cw || cxp > 1.05 * cw || cyp < -1.1 * cw || cyp > 1.1 * cw) continue;
      tPos[k * 3] = x; tPos[k * 3 + 1] = hs; tPos[k * 3 + 2] = y;
      k++;
    }
    const a = herbeGeo.attributes.aPos; a.clearUpdateRanges(); a.addUpdateRange(0, k * 3); a.needsUpdate = true;
    herbeGeo.instanceCount = k;
    vuesHerbe = k;
  }
  let vuesHerbe = 0;

  // ─── Les roseaux des marécages (v0.51.0) : de hautes touffes (1,3 à 2,2 m) de brins serrés, aux pointes plus claires, qui ondulent plus que l'herbe ; seulement de près et dans l'écran ───
  let roseaux = null;                  // { x, z, c } : une touffe par case de roseaux (`T.roseaux`), tirée une fois
  const ROSEAUX_MAX = 3000;
  const rPos = new Float32Array(ROSEAUX_MAX * 3);
  // le maillage n'est créé qu'au premier marécage vu : un objet de plus dans la scène tire des identifiants avec `Math.random` (three.js), et l'ordre de ces tirages fait l'empreinte du dessin (CLAUDE.md)
  let roseauGeo = null, roseauMat = null, roseauMesh = null;
  function creerRoseaux() {
    roseauGeo = new THREE.InstancedBufferGeometry();
    const p = [], h = [];
    for (const [x, l, ht] of [[-0.4, -0.15, 1.5], [-0.26, 0.1, 1.9], [-0.12, -0.08, 2.2], [0.02, 0.12, 1.7], [0.14, -0.1, 2.0], [0.27, 0.1, 1.4], [0.4, 0.16, 1.8]]) {
      p.push(x - 0.05, 0, 0, x + 0.05, 0, 0, x + l, ht, 0); h.push(0, 0, 1);
    }
    roseauGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    roseauGeo.setAttribute('aHaut', new THREE.Float32BufferAttribute(h, 1));
    roseauGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(rPos, 3).setUsage(THREE.DynamicDrawUsage));
    roseauGeo.instanceCount = 0;
    roseauMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uVent: vent.uVent, uBas: { value: col('w') }, uHaut: { value: col('h') } },
      vertexShader: SH.herbeMat.v, fragmentShader: SH.herbeMat.f, side: THREE.DoubleSide,
    });
    roseauMesh = new THREE.Mesh(roseauGeo, roseauMat); roseauMesh.frustumCulled = false; roseauMesh.renderOrder = 1;
    scene.add(roseauMesh);
  }
  function preparerRoseaux() {
    const T = terrain(), xs = [], zs = [], cs = [];
    for (const c of T.roseaux || []) {
      const i = c % T.W, j = (c / T.W) | 0, hsh = ((i * 2246822519) ^ (j * 3266489917)) >>> 0;
      xs.push(i + ((hsh >>> 8) % 100) / 100); zs.push(j + ((hsh >>> 16) % 100) / 100); cs.push(c);
    }
    roseaux = { x: Float32Array.from(xs), z: Float32Array.from(zs), c: Int32Array.from(cs) };
  }
  function majRoseaux(x0, x1, z0, z1, e, masquee) {
    const T = terrain();
    if (masquee || !roseaux || !roseaux.x.length) { if (roseauMesh) roseauMesh.visible = false; return; }
    if (!roseauMesh) creerRoseaux();
    if (!vide()) roseauMesh.visible = true;
    let k = 0;
    const { x: X, z: Z, c: Cc } = roseaux, cp = camera.position, lim = (distance(vue.zoom) * 1.4) ** 2;
    for (let n = 0; n < X.length && k < ROSEAUX_MAX; n++) {
      const x = X[n], y = Z[n];
      if (x < x0 || x > x1 || y < z0 || y > z1 || T.diff[Cc[n]] < -1 || T.profond[Cc[n]] || (x - cp.x) ** 2 + (SOL_Y - cp.y) ** 2 + (y - cp.z) ** 2 > lim) continue;      // (un cratère profond les arrache)
      const hs = surface(x, y);
      const cxp = e[0] * x + e[4] * hs + e[8] * y + e[12], cyp = e[1] * x + e[5] * hs + e[9] * y + e[13], cw = e[3] * x + e[7] * hs + e[11] * y + e[15];
      if (cxp < -1.05 * cw || cxp > 1.05 * cw || cyp < -1.2 * cw || cyp > 1.1 * cw) continue;
      rPos[k * 3] = x; rPos[k * 3 + 1] = hs; rPos[k * 3 + 2] = y;
      k++;
    }
    const a = roseauGeo.attributes.aPos; a.clearUpdateRanges(); a.addUpdateRange(0, k * 3); a.needsUpdate = true;
    roseauGeo.instanceCount = k;
  }

  return {
    casteurs() { return [...arbresMesh, ...buissonsMesh]; },      // les arbres et les buissons qu'on voit : ils projettent dans la carte d'ombre (session 3)
    preparer() { preparerArbres(); preparerBuissons(); preparerHerbe(); preparerRoseaux(); },      // une bataille est branchée
    majArbres, majBuissons, majHerbe, majRoseaux,
    setTemps(t) { tVeg = t; herbeMat.uniforms.uT.value = t; vent.uTV.value = t; if (roseauMat) roseauMat.uniforms.uT.value = t * 1.3; },                              // le vent
    setVent(x, z) { vent.uVent.value.set(x, z); },                                                       // sa force × son sens
    get vuesHerbe() { return vuesHerbe; },
    get arbresVus() { return nbArbres; },                                        // les arbres dessinés à cette image (les arbres variés ; mesure du premier plan)
    get trianglesArbres() { return trisArbres; },                                // les triangles des arbres dessinés à cette image (pour les stats)
    get msArbres() { return msArbres; },                                         // le tri des arbres, ms par image (lissé)
    regler(o) { opts = o; if (terrain()) preparerArbres(); },
    reglerBuissons(o) { optsB = o; if (terrain()) preparerBuissons(); },        // les buissons variés (null : ceux d'avant), à chaud                    // les arbres variés (null : ceux d'avant), à chaud
    forcer(mode) { forcee = mode; },                                             // les feuilles d'une saison qui n'en est pas une (le printemps du labo)                                       // les touffes dessinées (pour les stats)
  };
}
