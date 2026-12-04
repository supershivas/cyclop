// Les images en rotation des cartes d'arme et d'engin (Jérôme, 4 déc. : « si c'est une arme, on doit voir l'arme en gros plan, sans fond, si possible une
// animation de rotation ; idem s'il s'agit d'un véhicule »). Les modèles 3D du jeu (les objets parachutés, le Schneider, le SPAD, le zeppelin), tournés UNE
// fois ici : `VUES` vues d'un tour, à fond transparent, côte à côte dans une bande (assets/cartes/<id>-tour.png) ; la carte fait défiler la bande en boucle
// (aucune 3D en direct). Le pixel du jeu : chaque vue est dessinée à la moitié de FORMAT puis agrandie sans lissage, comme les images tournées dans le moteur.
// La liste des cartes tournées est écrite dans js/data/cartes-images.js (ROTATIONS_CARTES) avec celle des images fixes.
//
//   node outils/cartes-rotations.mjs                    → toutes
//   node outils/cartes-rotations.mjs --carte chauchat   → quelques-unes
//   node outils/cartes-rotations.mjs --planche          → aussi captures/cartes-rotations.png (--sortie autre.png) : une vue de chacune
import { writeFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { servir, lancerChromium, options } from './navigateur.mjs';

const o = options(process.argv.slice(2), { carte: '', sortie: 'captures/cartes-rotations.png' });
const PLANCHE = process.argv.includes('--planche');
const FORMAT = { l: 292, h: 224 };      // le format de l'image d'une carte (celui de cartes-images.mjs)
const V = JSON.parse(await readFile('version.json', 'utf8')).version;
export const VUES = 32;
const HAUT_VU = 0.92;      // la part de la hauteur de l'image où l'objet reste (la carte montre l'image entière, 146 × 112 ; l'ombre au sol en dessous)      // vues d'un tour (la carte les passe en 3,2 s : 10 images par seconde)

// Une carte → son modèle : `objet` (un objet parachuté, data/largages.js), `char`, `avion` ou `zeppelin`. `site` : la plongée de la caméra (radians) ;
// `penche` : l'objet penché sur son axe long (une arme couchée se lit mieux de trois quarts) ;
// `couche` : un objet debout couché en biais, qui tourne sur son propre axe (l'image est large : debout, il y serait tout petit).
export const MODELES = {
  chauchat: { objet: 'chauchat', site: 0.35, penche: 0.12 },
  lunette: { objet: 'lunette', site: 0.35, penche: 0.12 },
  canonnier: { objet: 'canonnier', site: 0.35, penche: 0.12 },
  tromblon: { objet: 'vb', site: 0.3, couche: 1.1 },
  flammes: { objet: 'lanceflammes', site: 0.3 },
  grenadiers: { objet: 'citrons', site: 0.45 },
  crapouillot: { objet: 'crapouillot', site: 0.3 },
  nidMatin: { objet: 'hotchkiss', site: 0.35 },
  quatreCents: { objet: 'obus400', site: 0.25, couche: 1.15 },
  clairon: { objet: 'clairon', site: 0.35 },
  moteur: { objet: 'moteur', site: 0.4 },
  ftMatin: { char: true, site: 0.35 },
  charsFous: { char: true, site: 0.35 },
  escadrille: { avion: true, site: 0.4 },
  as: { avion: true, site: 0.3 },
  zeppelin: { zeppelin: true, site: 0.25 },
  // les cartes sans arme ni engin, par l'objet du jeu qui les dit (Jérôme, 4 déc. : « beaucoup d'images de cartes ne sont pas explicites »)
  depot: { objet: 'obus220', site: 0.4 },
  roulant: { objet: 'barrageRoulant', site: 0.4 },
  obusDeTous: { objet: 'tirLourd', site: 0.4 },
  revenant: { foule: 1, vit: 0, tir: 1, cap: 1.2, site: 0.2, tourne: true },      // (debout, il épaule ; la caméra tourne autour de lui)
  coureurs: { foule: 1, course: true, cap: 1.57, site: 0.2 },      // (Jérôme, 4 déc. : « un homme qui court » ; le jeu n'a pas d'allure de course : `course` la fait ici)
  piloteAmi: { avion: true, site: 0.35 },
  cheddite: { objet: 'cheddite', site: 0.4 },
  mecano: { objet: 'outils', site: 0.4 },
  aasen: { objet: 'aasen', site: 0.35 },
  blindage: { objet: 'blindage', site: 0.4 },
  musetteProfonde: { objet: 'cartouches', site: 0.4 },
  foireCaisses: { parachute: true, site: 0.2 },
  // des hommes du jeu (le soldat articulé) : ils ne tournent pas, ils marchent sur place en boucle, vus de trois quarts
  heros: { foule: 1, vit: 1.4, tir: 2.6, cap: 1.2, site: 0.2 },      // (il charge, la baïonnette en avant)
  ...Object.fromEntries([['commun', 10], ['rare', 20], ['epique', 30], ['legendaire', 40], ['relique', 80]].map(([t, n]) => [`renforts-${t}`, { foule: n, vit: 1.4, cap: 1.57, site: 0.42 }])),
};

const ids = o.carte ? o.carte.split(',') : Object.keys(MODELES);
await mkdir('assets/cartes', { recursive: true });
const srv = await servir('.');
const nav = await lancerChromium();
const page = await (await nav.newContext({ viewport: { width: 400, height: 300 } })).newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(`exception : ${e.message}`));
page.on('console', m => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });
await page.goto(`${srv.base}version.json`);

for (const id of ids) {
  const M = MODELES[id];
  if (!M) { console.log(`✗ ${id} : pas de modèle`); continue; }
  const png = await page.evaluate(async ({ base, V, M, F, VUES, HAUT_VU }) => {
    const imp = f => import(`${base}js/${f}.js?v=${V}`);
    const [{ loadThree }, lm, dl, eng, avm, cap, pal, sa, asp, ps, am] = await Promise.all(['three-lib', 'rendu/largages-modeles', 'data/largages', 'rendu/engins', 'rendu/avions-modeles', 'rendu/caprices', 'palette', 'rendu/soldat-articule', 'aspect-soldat', 'pose-soldat', 'anim-modeles'].map(imp));
    const THREE = await loadThree(), P = pal.PALETTE;
    const l = F.l / 2, h = F.h / 2;      // (le pixel du jeu : la moitié, agrandie sans lissage)
    const toile = document.createElement('canvas'); toile.width = l; toile.height = h;
    const r = new THREE.WebGLRenderer({ canvas: toile, antialias: false, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(l, h, false); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(new THREE.Color(P.o), new THREE.Color(P.b), 1.2));
    const soleil = new THREE.DirectionalLight(new THREE.Color(P.o), 1.7); soleil.position.set(-4, 7, 5); scene.add(soleil);
    if (M.foule) return foule();
    // le modèle, centré sur l'origine
    let modele;
    if (M.objet) modele = lm.construireObjet(THREE, dl.OBJET[M.objet], 1, lm.cacheModeles(THREE)).groupe;
    else if (M.char) modele = eng.schneider(eng.atelier(THREE)).groupe;
    else if (M.avion) modele = avm.AVIONS_JEU.spad(eng.atelier(THREE)).groupe;
    else if (M.parachute) { const pa = lm.creerParachute(THREE, lm.cacheModeles(THREE)); pa.poser({ phase: 'corolle', ts: 4, tl: 0, ta: 0, balancement: 0.15 }); modele = pa.groupe; }
    else { modele = cap.zeppelinModele(THREE); modele.userData.marque.material.color.set(P.n); }
    const boite = new THREE.Box3().setFromObject(modele), c = boite.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group(), penche = new THREE.Group();
    modele.position.sub(c);
    if (M.couche) { pivot.add(modele); penche.add(pivot); penche.rotation.set(0, 0.5, M.couche); scene.add(penche); }      // (couché : il tourne sur son propre axe)
    else { penche.add(modele); penche.rotation.x = M.penche ?? 0; pivot.add(penche); scene.add(pivot); }
    // la caméra : à la distance où la plus grande longueur tient dans l'image, quelle que soit la vue
    const rayon = boite.getSize(new THREE.Vector3()).length() / 2, cam = new THREE.PerspectiveCamera(30, l / h, rayon / 20, rayon * 20);
    // la distance : celle où l'objet, sur tout son tour, tient dans l'image VUE sur la carte (sous `HAUT_VU`)
    const site = M.site ?? 0.35, poserCam = d => { cam.position.set(0, Math.sin(site) * d, Math.cos(site) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); };
    let d = rayon / Math.sin(15 * Math.PI / 180);
    for (let essai = 0; essai < 3; essai++) {
      poserCam(d); let m = 0;
      for (let k = 0; k < VUES; k += 2) {
        pivot.rotation.y = k / VUES * Math.PI * 2; pivot.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(modele);
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const v = new THREE.Vector3(x, y, z).project(cam); m = Math.max(m, Math.abs(v.x) / 0.9, Math.abs(v.y) / (0.86 * HAUT_VU)); }
      }
      d *= m;
    }
    poserCam(d);
    const bande = document.createElement('canvas'); bande.width = F.l * VUES; bande.height = F.h;
    const g = bande.getContext('2d'); g.imageSmoothingEnabled = false;
    for (let k = 0; k < VUES; k++) {
      pivot.rotation.y = k / VUES * Math.PI * 2;
      r.render(scene, cam);
      g.drawImage(toile, 0, 0, l, h, k * F.l, 0, F.l, F.h);
    }
    r.dispose();
    return bande.toDataURL('image/png');

    // la course : la marche du jeu, amplifiée (de grandes foulées, le genou haut derrière, le buste penché, le corps qui monte à chaque appui), le fusil tenu à deux mains
    function course(ph) {
      const m = ps.poseDe({ vit: 1, phase: ph }), sn = Math.sin(ph), cs = Math.cos(ph);
      const p = { ...m };
      for (const [g, sg] of [['G', 1], ['D', -1]]) {
        p['hanche' + g] = sg * sn * 1.05 + 0.15;
        p['genou' + g] = 0.25 + 1.9 * Math.max(0, -sg * cs) ** 1.4 + 0.3 * Math.max(0, sg * sn);
        p['cheville' + g] = (p['genou' + g] - p['hanche' + g]) * 0.5;
      }
      p.buste = 0.32; p.tete = -0.18; p.descente = -0.06 * Math.abs(Math.cos(ph));
      return am.porterArme(p);
    }

    // une foule d'hommes du jeu : le nuanceur pose chaque homme lui-même (il ignore la matrice de l'objet) : la caméra tourne, pas la foule
    function foule() {
      const n = M.foule, col = c => new THREE.Color(P[c]);
      const S = sa.creerSoldatArticule(THREE, col, { complet: true, ombrage: 0.5 }), lot = S.instances(n); scene.add(lot.mesh);
      const hache = k => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
      // en colonne par quatre (deux colonnes côte à côte au-delà de 40), un pas de travers pour chacun
      const rangs = [], cols = n > 40 ? 2 : 1, parCol = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const c = Math.floor(i / parCol), j = i % parCol, f = j % 4, r = Math.floor(j / 4);
        rangs.push({ x: (f - 1.5) * 0.85 + c * 4.2 + (hache(i) - 0.5) * 0.25, z: -r * 1.1 + (hache(i + 99) - 0.5) * 0.3 });
      }
      const cx = rangs.reduce((a, h) => a + h.x, 0) / n, cz = rangs.reduce((a, h) => a + h.z, 0) / n;
      for (const h of rangs) { h.x -= cx; h.z -= cz; }
      // l'ombre de chacun, une tache sous ses pieds
      const tache = new THREE.MeshBasicMaterial({ color: col('t'), transparent: true, opacity: 0.45, depthWrite: false });
      for (const h of rangs) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), tache); o.rotation.x = -Math.PI / 2; o.scale.y = 0.7; o.position.set(h.x, 0.01, h.z); scene.add(o); }
      const site = M.site, cam = new THREE.PerspectiveCamera(30, l / h, 0.1, 400);
      let lacet = 0.75;
      const poserCam = d => { cam.position.set(Math.sin(lacet) * Math.cos(site) * d, 0.9 + Math.sin(site) * d, Math.cos(lacet) * Math.cos(site) * d); cam.lookAt(0, 0.9, 0); cam.updateMatrixWorld(); };
      let d = 10;
      for (let essai = 0; essai < 4; essai++) {
        poserCam(d); let m = 0;
        for (let t = 0; t < (M.tourne ? 8 : 1); t++) { if (M.tourne) { lacet = t / 8 * Math.PI * 2; poserCam(d); }
        for (const hh of rangs) for (const y of [0, 1.85]) for (const [ex, ez] of M.tourne ? [[-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5]] : [[0, 0]]) { const v = new THREE.Vector3(hh.x + ex, y, hh.z + ez).project(cam); m = Math.max(m, Math.abs(v.x) / 0.9, Math.abs(v.y) / (0.86 * HAUT_VU)); } }
        d *= m;
      }
      poserCam(d); cam.near = d / 20; cam.far = d * 4; cam.updateProjectionMatrix();
      const aspects = rangs.map((_, i) => asp.aspect(300 + i, 0, 7, i === 0 && n > 1 ? 5 : 7, 20 + (i * 7) % 18));
      const bande = document.createElement('canvas'); bande.width = F.l * VUES; bande.height = F.h;
      const g = bande.getContext('2d'); g.imageSmoothingEnabled = false;
      const periode = Math.PI * 2 / 8, cycles = 4;      // (pose-jeu.js : la phase de la marche est 8 × le temps ; quatre pas complets sur le tour de la bande)
      for (let k = 0; k < VUES; k++) {
        const temps = k / VUES * periode * cycles;
        if (M.tourne) { lacet = 0.75 + k / VUES * Math.PI * 2; poserCam(d); }
        rangs.forEach((hh, i) => lot.ecrire(i, { x: hh.x, y: 0, z: hh.z, camp: 0, vit: M.vit, tir: M.tir ?? 0, tapi: 0, couche: 0, blessure: 0, cap: M.cap ?? -Math.PI / 2, temps: temps - (hh.x * 1.7 + hh.z * 1.3) / 8 + hache(i + 7) * 0.3, aspect: aspects[i] }));
        if (M.course) sa.poserLibre(S.materiel, course(k / VUES * Math.PI * 2 * 4));
        lot.envoyer(n);
        r.render(scene, cam);
        g.drawImage(toile, 0, 0, l, h, k * F.l, 0, F.l, F.h);
      }
      r.dispose();
      return bande.toDataURL('image/png');
    }
  }, { base: srv.base, V, M, F: FORMAT, VUES, HAUT_VU });
  await writeFile(`assets/cartes/${id}-tour.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log(`✓ ${id}`);
}

// les listes (le dessin des cartes ne demande que ce qui existe : pas de requête qui échoue)
{
  const f = (await readdir('assets/cartes')).filter(n => n.endsWith('.png'));
  const fixes = f.filter(n => !n.endsWith('-tour.png')).map(n => n.slice(0, -4)).sort(), tours = f.filter(n => n.endsWith('-tour.png')).map(n => n.slice(0, -9)).sort();
  await writeFile('js/data/cartes-images.js', `// Les cartes dont l'image est tournée dans le moteur (assets/cartes/<id>.png) et celles dont le modèle tourne (assets/cartes/<id>-tour.png, ${VUES} vues) :\n// écrit par outils/cartes-images.mjs et outils/cartes-rotations.mjs, ne pas retoucher à la main.\nexport const IMAGES_CARTES = [${fixes.map(i => `'${i}'`).join(', ')}];\nexport const ROTATIONS_CARTES = [${tours.map(i => `'${i}'`).join(', ')}];\nexport const VUES_ROTATION = ${VUES};\n`);
}

if (PLANCHE) {
  const faites = ids.filter(i => MODELES[i]);
  await page.setViewportSize({ width: 6 + 6 * (FORMAT.l + 6), height: 900 });
  await page.setContent(`<body style="margin:0;background:#8a8478;display:flex;flex-wrap:wrap;gap:6px;padding:6px;font:11px monospace">${faites.map(id => `<figure style="margin:0;width:${FORMAT.l}px;height:${FORMAT.h + 14}px;overflow:hidden"><div style="width:${FORMAT.l}px;height:${FORMAT.h}px;background:url(${srv.base}assets/cartes/${id}-tour.png) -${FORMAT.l * 5}px 0"></div>${id}</figure>`).join('')}</body>`);
  await page.waitForTimeout(500);
  await mkdir(o.sortie.replace(/\/[^/]*$/, ''), { recursive: true });
  await page.screenshot({ path: o.sortie, fullPage: true });
  console.log(`✓ ${o.sortie}`);
}
await nav.close(); await srv.close();
if (erreurs.length) { console.log('✗ erreurs :', [...new Set(erreurs)].slice(0, 6)); process.exit(1); }
