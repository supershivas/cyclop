// Les images des cartes du soir, tournées dans le moteur du jeu (Jérôme, 2 déc. : « ajouter les captures d'écran qui représentent l'image de la carte »).
// Une scène par carte (`SCENES`, de la donnée) : une bataille préparée en mode debug, ce qu'on y provoque (`avant`), le temps qu'on laisse passer, la
// caméra ; l'horloge du navigateur est truquée comme dans trailer.mjs (chaque scène se rejoue à l'identique). L'image est le milieu du canevas
// (le pixel du jeu, sans lissage), au format de l'image d'une carte, écrite dans assets/cartes/<id>.png.
//
//   node outils/cartes-images.mjs                 → toutes les cartes
//   node outils/cartes-images.mjs --carte zeppelin,as   → quelques-unes
//   node outils/cartes-images.mjs --planche       → aussi captures/cartes-images.png : toutes les images côte à côte (pour juger d'un coup d'œil)
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { servir, lancerChromium, options } from './navigateur.mjs';

const o = options(process.argv.slice(2), { carte: '', graine: '3' });
const PLANCHE = process.argv.includes('--planche');
const V = JSON.parse(await readFile('version.json', 'utf8')).version;
export const FORMAT = { l: 292, h: 224 };      // l'image d'une carte : 146 × 112 px affichés, ici au double

// Coordonnées du SECTEUR (0..400 × 0..300) : notre première ligne vers y = 215, la leur vers y = 85. `zoom` : l'indice de ZOOMS (rendu3d.js ; 6 = 8 px/m,
// 8 = 24 px/m). `avant(M)` et `camera(M)` sont envoyées au navigateur : M = { B, m (les marges), z (la zone), cap, lg, ch, av, nous (index de nos
// soldats vivants), pres(x, y, camp) (le soldat le plus proche) }. Un caprice s'annonce 12 s avant de tomber : compter 13 s de plus. `t` : les secondes de jeu qu'on laisse passer (à quatre fois la vitesse).
export const SCENES = {
  depot: { t: 9, avant: M => { M.lg.lacherCaisse(M.B, M.z, M.B.etat.temps, { x: 200 + M.m.x, y: 160 + M.m.y }); }, camera: M => { const c = M.B.etat.largages.caisses.at(-1), p = c && M.lg.positionCaisse(c, M.B.etat.temps); return p ? { ...M.cam(p.x - M.m.x, p.y - M.m.y, 16, 7, 0.4, 0.3), haut: p.h } : M.cam(200, 160, 16, 7); } },
  roulant: { t: 7, avant: M => { for (let k = 0; k < 9; k++) M.barrage('75', 130 + k * 17, 150 + (k % 2) * 3); }, camera: M => M.cam(200, 162, 120, 5, 0.1, 0.45) },
  quatreCents: { t: 5, avant: M => { M.barrage('220', 200, 120); }, camera: M => M.cam(200, 125, 60, 6, 0.2, 0.5) },
  bonneEtoile: { t: 30, avant: M => { M.cap.forcerCaprice(M.B, 'eclipse'); }, camera: M => M.cam(200, 140, 90, 5, 0.05, 0.12) },      // (l'éclipse, un caprice : le ciel noir et ses étoiles en plein jour ; la vraie nuit ne tombe qu'avec le papier du soir)
  heros: { t: 28, avant: M => { M.cap.forcerCaprice(M.B, 'heros'); }, camera: M => M.suivre('heros', 7, 9, 0.55) },
  zeppelin: { t: 25, avant: M => { M.cap.forcerCaprice(M.B, 'zeppelin'); }, camera: M => M.suivre('zeppelin', 70, 5, 0.3) },
  as: { t: 20, avant: M => { M.cap.forcerCaprice(M.B, 'as'); }, camera: M => M.suivre('as', 26, 7, 0.45) },
  mine: { t: 3, avant: M => { M.cap.forcerCaprice(M.B, 'mine', 1); }, camera: M => M.suivre('mine', 45, 6, 0.55) },      // (camp 1 : la mine saute sous LEUR tranchée, comme la carte la fait sauter pour nous ; un caprice forcé part tout de suite, et la mine dure 6 s)
  renforts: { t: 30, avant: M => { M.marcher(0, 200, 230); }, camera: M => M.cam(200, 240, 26, 8, 0.6, 0.6) },
  clairon: { t: 25, avant: M => { M.marcher(0, 200, 120); }, camera: M => M.surRegiment(0, 18, 8, 0.4, 0.55) },
  flammes: { t: 4, avant: M => M.auContact(230, 'lanceflammes'), camera: M => M.cam(M.contact.x, M.contact.y + 2, 14, 8, 0.35, 0.6) },      // (quatre des nôtres portés à 10 m de leur tranchée, le lance-flammes en main)
  grenadiers: { t: 6, avant: M => { M.barrage('75', 196, 86); }, camera: M => M.cam(200, 92, 34, 7, 0.25, 0.6) },
  artilleursIvres: { t: 6, avant: M => { [[150, 210], [230, 160], [180, 100], [260, 230], [120, 140]].forEach(([x, y]) => M.barrage('155', x, y)); }, camera: M => M.cam(195, 165, 150, 4, 0.0, 0.7) },
  ventQuiTourne: { t: 30, avant: M => { M.cap.forcerCaprice(M.B, 'gaz'); }, camera: M => M.suivre('gaz', 80, 5, 0.6) },
  chargeFolle: { t: 35, avant: M => { for (let r = 0; r < 4; r++) M.marcher(r, 150 + r * 30, 110); }, camera: M => M.cam(200, 175, 60, 6, 0.2, 0.45) },
  charsFous: { t: 30, avant: M => { M.char(200, 120); M.barrage('75', 200, 205); M.barrage('75', 190, 200); }, camera: M => M.surChar(16, 7, 0.5) },
  ftMatin: { t: 25, avant: M => { M.char(200, 200); }, camera: M => M.surChar(12, 8, 0.7, 0.6) },
  moteur: { t: 30, avant: M => { M.char(220, 190); }, pendant: M => M.fumeeSurChar(), camera: M => M.surChar(9, 8, 0.9, 0.5) },
  crapouillot: { t: 6, avant: M => { M.barrage('155', 190, 86); M.barrage('155', 212, 84); }, camera: M => M.cam(200, 94, 40, 6, 0.2, 0.6) },
  nidMatin: { t: 3, avant: M => { M.lg.poserNid(M.B, 0, 200 + M.m.x, 213 + M.m.y); }, camera: M => M.cam(200, 214, 10, 9, 0.5, 0.6) },
  escadrille: { t: 8, avant: M => { for (const x of [170, 200, 230]) M.avion(x); }, camera: M => M.surAvion(45, 6, 0.45) },
  revenant: { t: 6, avant: M => { M.barrage('75', 212, 222); }, camera: M => M.surSoldat(200, 216, 5, 9, 0.2, 0.35) },
  chauchat: { t: 2, avant: () => {}, camera: M => M.surSoldat(180, 214, 4, 9, 0.8, 0.5) },
  tromblon: { t: 6, avant: M => { M.barrage('75', 220, 120); }, camera: M => M.surSoldat(240, 214, 6, 9, -0.5, 0.4) },
  lunette: { t: 2, avant: () => {}, camera: M => M.surSoldat(150, 214, 4, 9, 0.2, 0.7) },
  canonnier: { t: 5, avant: M => { M.barrage('75', 268, 210); }, camera: M => M.surSoldat(240, 214, 6, 8, -0.4, 0.5) },
  obusDeTous: { t: 6, avant: M => { [[170, 90, 1], [230, 95, 1], [200, 215, 0], [150, 205, 0], [250, 150, 1]].forEach(([x, y]) => M.barrage('155', x, y)); }, camera: M => M.cam(200, 155, 150, 4, -0.2, 0.6) },
  foireCaisses: { t: 17, avant: M => { M.cap.forcerCaprice(M.B, 'pluieCaisses'); }, camera: M => M.surCaisses(18, 7, 0.3) },
};

// (une carte dont le modèle tourne, outils/cartes-rotations.mjs, n'a plus besoin de sa scène : elle n'est tournée que sur demande, --carte)
const tours = (await import('node:fs')).readdirSync('assets/cartes').filter(n => n.endsWith('-tour.png'));
const ids = o.carte ? o.carte.split(',') : Object.keys(SCENES).filter(id => !tours.some(n => n === `${id}-tour.png` || n.startsWith(`${id}-`)));
await mkdir('assets/cartes', { recursive: true });
const srv = await servir('.');
const nav = await lancerChromium();
const page = await (await nav.newContext({ viewport: { width: 960, height: 600 }, reducedMotion: 'reduce' })).newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(`exception : ${e.message}`));
page.on('console', m => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });
await page.addInitScript(() => {
  let a = 0x2545f491;
  Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let maintenant = 0, file = [];
  performance.now = () => maintenant;
  window.requestAnimationFrame = f => { file.push(f); return file.length; };
  window.cancelAnimationFrame = () => {};
  window.__images = n => { for (let k = 0; k < n; k++) { maintenant += 1000 / 24; const f = file; file = []; for (const g of f) g(maintenant); } };
});

// une bataille neuve par scène : rien d'une scène ne déborde sur la suivante
async function preparer() {
  await page.goto(`${srv.base}index.html?debug=1&seed=${o.graine}`);
  await page.waitForFunction(() => window.__jeu?.setSeed, null, { polling: 100 });
  await page.evaluate(g => __jeu.setSeed(g), +o.graine);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__images(2));
  await page.evaluate(async V => {
    const imp = f => import(`./js/${f}.js?v=${V}`);
    const [cap, lg, ch, av, bat, dav] = await Promise.all(['caprices', 'largages', 'chars', 'avions', 'bataille', 'data/mitraillage'].map(imp)), AVION = dav.AVION;
    const B = __jeu.bataille(), r = __jeu.rendu(), m = B.etat.marges;
    r.decor = true; r.eclairage = 'haut'; B.etat.meteo[0] = 'sec';
    B.etat.tickJour = Math.round(bat.ticksParJour(B.R) * 0.4);      // le milieu de la matinée : la brume du matin est levée
    const s = document.createElement('style'); s.textContent = '#hud, #etiquettes, #retours, #chars-etiq, #visee, #equerres, #repere, #bulle, #toast, .infobulle, .papier, dialog { display: none !important; }'; document.head.append(s);
    const A = B.armee, vivant = i => !A.mort[i];
    const M = window.__M = {
      B, m, cap, lg, ch, av, z: bat.zone(B),
      // (la batterie est rechargée d'office : une scène tire plusieurs fois du même calibre)
      barrage: (cal, x, y, camp = 0, x2, y2) => { const b = camp === 0 ? B.etat.batteries : B.etat.batteriesEux; if (b) b[cal] = -1; return __jeu.barrage(cal, x, y, camp, x2, y2); },
      soir: () => { B.etat.tickJour = Math.round(bat.ticksParJour(B.R) * 0.995); },
      pres(x, y, camp = 0) { let k = -1, d = 1e9; for (let i = 0; i < A.n; i++) { if (A.camp[i] !== camp || !vivant(i)) continue; const e = (A.x[i] - x - m.x) ** 2 + (A.y[i] - y - m.y) ** 2; if (e < d) { d = e; k = i; } } return k; },
      marcher(r, x, y) { const reg = B.etat.regiments.filter(q => q.camp === 0)[r]; if (reg) __jeu.marche([reg.id], x, y); },
      char(x, y) { const r = M.barrage('char', x, y); M.dernierChar = B.etat.chars.at(-1); return r; },
      avion(x) { return M.barrage(AVION, x, 130, 0, x, 70); },
      fumeeSurChar() { const c = M.dernierChar; if (c && !(M.tic = (M.tic ?? 0) + 1) % 40) __jeu.barrage('75', c.x - m.x + 6, c.y - m.y + 4); },
      cam: (x, y, dist, zoom, yaw = 0.15, tangage = 0.95) => ({ x, y, dist, zoom, yaw, tangage }),
      suivre(id, dist, zoom, tangage = 0.6) { const a = cap.capriceActif(B.etat), p = a ? cap.lieuCaprice(B, M.z) : null, va = a?.id === 'as' ? B.etat.mitraillages.filter(q => q.as === a.t0).at(-1) : null, haut = a?.id === 'zeppelin' ? cap.positionZeppelin(a, B.etat.temps).h : va ? av.positionDe(va, B.etat.temps).h : 0; return p ? { ...M.cam(p.x - m.x, p.y - m.y, dist, zoom, 0.2, tangage), haut } : M.cam(200, 150, dist, zoom, 0.2, tangage); },      // (le zeppelin : la caméra vise son altitude)
      surRegiment(r, dist, zoom, yaw, tangage) { const reg = B.etat.regiments.filter(q => q.camp === 0)[r]; let sx = 0, sy = 0, n = 0; for (let i = 0; i < A.n; i++) if (reg && A.reg[i] === reg.id && A.camp[i] === 0 && !A.mort[i]) { sx += A.x[i]; sy += A.y[i]; n++; } const k = n ? M.pres(sx / n - m.x, sy / n - m.y) : -1; return k >= 0 ? M.cam(A.x[k] - m.x, A.y[k] - m.y, dist, zoom, yaw, tangage) : M.cam(200, 200, dist, zoom, yaw, tangage); },
      surChar(dist, zoom, yaw = 0.4, tangage = 0.55) { const c = M.dernierChar ?? B.etat.chars.find(q => q.camp === 0); return c ? M.cam(c.x - m.x, c.y - m.y, dist, zoom, yaw, tangage) : M.cam(200, 200, dist, zoom, yaw, tangage); },
      surAvion(dist, zoom, tangage) { const v = B.etat.mitraillages.filter(q => q.etat === 'vol' || !q.etat).at(-1) ?? B.etat.mitraillages.at(-1), p = v ? av.positionDe(v, B.etat.temps) : null; return p ? { ...M.cam(p.x - m.x, p.y - m.y, dist, zoom, 0.2, tangage), haut: p.h } : M.cam(200, 150, dist, zoom, 0.2, tangage); },      // (la caméra vise l'avion à son altitude : sinon il sort du cadre, on ne voit que son ombre)
      surCaisses(dist, zoom, tangage) { const t = B.etat.temps, p = (B.etat.largages?.caisses ?? []).map(c => lg.positionCaisse(c, t)).filter(q => q && q.phase === 'corolle').sort((a, b) => a.h - b.h)[0]; return p ? { ...M.cam(p.x - m.x, p.y - m.y, dist, zoom, 0.1, tangage), haut: p.h } : M.cam(200, 150, dist, zoom, 0.1, tangage); },      // (la plus basse des caisses sous leur parachute : elles tombent loin les unes des autres, leur milieu ne montre rien)
      auContact(x, objet) { const k = M.pres(x, 85, 1); if (k < 0) return; const cx = A.x[k], cy = A.y[k] + 7; M.contact = { x: cx - m.x, y: cy - m.y }; const LG = B.etat.largages; let n = 0; for (let i = 0; i < A.n && n < 4; i++) { if (A.camp[i] !== 0 || A.mort[i]) continue; A.x[i] = cx - 4.5 + n * 3; A.y[i] = cy + (n % 2); A.vx && (A.vx[i] = 0); A.vy && (A.vy[i] = 0); if (LG) LG.soldats.push({ id: A.id[i], o: objet, fin: B.etat.temps + 120, coups: null }); n++; } },      // (une mise en scène : des hommes posés au contact, l'objet en main)
      surSoldat(x, y, dist, zoom, yaw, tangage) { const k = M.pres(x, y); return k >= 0 ? M.cam(A.x[k] - m.x, A.y[k] - m.y, dist, zoom, yaw, tangage) : M.cam(x, y, dist, zoom, yaw, tangage); },
    };
  }, V);
}

const poser = P => page.evaluate(P => {
  const v = __jeu.rendu().vue, m = __M.m;
  v.cx = P.x + m.x; v.cz = P.y + m.y; v.dist = P.dist; v.haut = P.haut ?? 0; v.fov = 30; v.portee = 900; v.garde = 0.6;
  v.zoom = P.zoom; v.cible.yaw = v.yaw = P.yaw; v.cible.tangage = v.tangage = P.tangage;
}, P);

const faites = [];
for (const id of ids) {
  const S = SCENES[id];
  if (!S) { console.log(`✗ ${id} : pas de scène`); continue; }
  await preparer();
  await page.evaluate(`(${S.avant})(__M)`);
  const n = Math.ceil(S.t * 24 / 4);
  for (let i = 0; i < n; i++) {
    if (S.pendant) await page.evaluate(`(${S.pendant})(__M)`);
    if (i % 6 === 0 || i === n - 1) await poser(await page.evaluate(`(${S.camera})(__M)`));
    await page.evaluate(() => { __jeu.avancer(3, false); window.__images(1); });      // (trois pas de plus par image : le temps passe à quatre fois la vitesse)
  }
  await poser(await page.evaluate(`(${S.camera})(__M)`));
  for (let k = 0; k < (S.fondu ?? 0); k += 6) await page.evaluate(() => window.__images(6));      // (la nuit tombe à l'écran : du temps d'images, sans pas de jeu)
  // le milieu du canevas, au format de l'image d'une carte, agrandi sans lissage (lu dans le même appel que le dessin : le canevas WebGL s'efface ensuite)
  const png = await page.evaluate(F => {
    window.__images(2);
    const c = document.getElementById('canvas'), r = F.l / F.h;
    const h = Math.min(c.height, Math.round(c.width / r)), l = Math.round(h * r);
    const o = document.createElement('canvas'); o.width = F.l; o.height = F.h;
    const g = o.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(c, (c.width - l) / 2, (c.height - h) / 2, l, h, 0, 0, F.l, F.h);
    return o.toDataURL('image/png');
  }, FORMAT);
  await writeFile(`assets/cartes/${id}.png`, Buffer.from(png.split(',')[1], 'base64'));
  faites.push(id);
  console.log(`✓ ${id}`, JSON.stringify(await page.evaluate(() => { const s = __jeu.state(); return [s.heure, s.minute, s.phase, s.pause, __M.B.etat.temps, __M.B.etat.barrages.length, __M.B.etat.impacts.length]; })));
}

// les listes des images qui existent (le dessin des cartes ne demande que celles-là : pas de requête qui échoue) ; les rotations : outils/cartes-rotations.mjs
{
  const { readdir } = await import('node:fs/promises');
  const f = (await readdir('assets/cartes')).filter(n => n.endsWith('.png'));
  const fixes = f.filter(n => !n.endsWith('-tour.png')).map(n => n.slice(0, -4)).sort(), tours = f.filter(n => n.endsWith('-tour.png')).map(n => n.slice(0, -9)).sort();
  const vues = (await readFile('js/data/cartes-images.js', 'utf8').catch(() => '')).match(/VUES_ROTATION = (\d+)/)?.[1] ?? 32;
  await writeFile('js/data/cartes-images.js', `// Les cartes dont l'image est tournée dans le moteur (assets/cartes/<id>.png) et celles dont le modèle tourne (assets/cartes/<id>-tour.png, ${vues} vues) :\n// écrit par outils/cartes-images.mjs et outils/cartes-rotations.mjs, ne pas retoucher à la main.\nexport const IMAGES_CARTES = [${fixes.map(i => `'${i}'`).join(', ')}];\nexport const ROTATIONS_CARTES = [${tours.map(i => `'${i}'`).join(', ')}];\nexport const VUES_ROTATION = ${vues};\n`);
}

if (PLANCHE) {
  await page.setContent(`<body style="margin:0;background:#16130f;display:flex;flex-wrap:wrap;gap:6px;padding:6px;font:11px monospace;color:#e4dfd0">${faites.map(id => `<figure style="margin:0"><img src="${srv.base}assets/cartes/${id}.png" width="${FORMAT.l}" height="${FORMAT.h}" style="image-rendering:pixelated;display:block"><figcaption>${id}</figcaption></figure>`).join('')}</body>`);
  await page.setViewportSize({ width: 6 + 7 * (FORMAT.l + 6), height: 800 });
  await page.waitForTimeout(300);
  await mkdir('captures', { recursive: true });
  await page.screenshot({ path: 'captures/cartes-images.png', fullPage: true });
  console.log('✓ captures/cartes-images.png');
}
await nav.close(); await srv.close();
if (erreurs.length) console.log('✗ erreurs :', [...new Set(erreurs)].slice(0, 6));
