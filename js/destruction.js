/* Le prototype « Destruction » (Jérôme, 5 déc. 2026) : on est le dieu de la guerre. Un bourg, sa garnison de trois régiments et ses renforts, un
   terrain de 1 200 × 900 m aux bords noirs ; le curseur ne sort pas du carré central (600 × 450 m, v0.187.0) ; des tirs infinis (trois
   puissances) et la Colère, qui se remplit de ce qu'on détruit et éclate en champignon ; une barre de vie au-dessus de chaque régiment.
   « Juste pour voir si le côté destruction est fun. » La Colère : destruction-colere.js (la règle) et destruction-champignon.js (le dessin) ;
   les comportements et les renforts : destruction-garnison.js.

   Le moteur est celui du jeu, tel quel : `nouvelleBataille` monte un secteur à part (passé par `taille`, il n'entre pas dans la liste des parties),
   `avancer` fait tomber les obus (cratères, pavés arrachés, bâtiments qui s'abattent, feu, hommes tués, moral, déroute). Comme les maquettes du labo (labo-arcade.js),
   la page ôte nos régiments, fait taire l'IA d'en face et fige l'heure : pas de nuit, pas de fin. Les chemins sont les routes
   du moteur. Aucune sauvegarde. Le jeu (main.js) n'en sait rien. */
import { PALETTE, ALERTES } from './palette.js?v=0.188.3';
import { nouvelleBataille, avancer, zone, PAS, NOUS, EUX } from './bataille.js?v=0.188.3';
import { compacter, place } from './army.js?v=0.188.3';
import { creerRendu, ZOOMS } from './rendu3d.js?v=0.188.3';
// le zoom le plus proche (32 px/m) est retiré (Jérôme, 6 déc. 2026 : « parfois le zoom fait recharger la page » : la mémoire du navigateur)
const ZOOM_MAX = ZOOMS.length - 2;
import { loadThree } from './three-lib.js?v=0.188.3';
import { REGLAGES } from './data/reglages.js?v=0.188.3';
import { CALIBRES } from './data/calibres.js?v=0.188.3';
import { SOLEIL_JEU } from './data/soleil.js?v=0.188.3';
import { ARTICULE, BOUE_SOLDATS, SANG, VARIETE_SOLDATS } from './data/aspect-soldat.js?v=0.188.3';
import { contient, debout } from './bati.js?v=0.188.3';
import { hash2 } from './lib/rng.js?v=0.188.3';
import { TERRAIN_DESTRUCTION, PUISSANCES, COLERE, CHAMPIGNON, VOL, HEURE, SECOUSSE, RASE, QUALITE } from './data/destruction.js?v=0.188.3';
import { creerColere, chargeColere, declencher, pasColere } from './destruction-colere.js?v=0.188.3';
import { creerChampignons } from './destruction-champignon.js?v=0.188.3';
import { creerGarnison, pasGarnison } from './destruction-garnison.js?v=0.188.3';
import { genererBourg } from './destruction-bourg.js?v=0.188.3';
import { amenager } from './destruction-campagne.js?v=0.188.3';
import { creerVaches, pasVaches, creerDessinVaches } from './destruction-vaches.js?v=0.188.3';

const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const params = new URLSearchParams(location.search);

// les couleurs de l'interface : celles de la palette
for (const [k, v] of Object.entries({ t: PALETTE.t, s: PALETTE.s, b: PALETTE.b, o: PALETTE.o, x: PALETTE.x, rouge: ALERTES.rouge, orange: ALERTES.orange })) document.body.style.setProperty(`--de-${k}`, v);

// le dieu vise juste : aucun écart (la page est à part, le jeu ne charge pas ce module)
for (const C of Object.values(CALIBRES)) C.dispersion = 0;

const R = structuredClone(REGLAGES);
R.ia.barrage = R.ia.offensive = 1e12;            // l'IA d'en face se tait : la garnison encaisse, tient, puis fuit (le moral du jeu)

const canvas = $('de-scene'), calque = $('de-calque'), boiteBarres = $('de-barres');
const rendu = await creerRendu(canvas, { bord: 'noir', mesure: params.has('mesure') });      // (`?mesure=1` : chaque image attend la fin du dessin, `rendu.stats.ms.renduFini`)
rendu.ombresRelief = true; rendu.ombresNuages = true; rendu.soleilReglage = { ...SOLEIL_JEU }; rendu.eclairage = 'moyen';
rendu.articule = ARTICULE; rendu.sangSoldats = SANG.force; rendu.reposVivant = true; rendu.demarches = true;
rendu.varieteSoldats = VARIETE_SOLDATS; rendu.boueSoldats = BOUE_SOLDATS; rendu.finesseDes = 4;
// la qualité : le niveau 0 est celui du jeu ; `regler(n)` applique les niveaux 1..n (QUALITE de data/destruction.js)
const qualite = { niveau: 0, force: params.has('qualite'), t: 0, n: 0, somme: 0 };
function regler(n) {
  qualite.niveau = Math.max(0, Math.min(QUALITE.niveaux.length - 1, n));
  for (let k = 1; k <= qualite.niveau; k++) for (const [cle, v] of Object.entries(QUALITE.niveaux[k])) rendu[cle] = v;
}
if (qualite.force) regler(+params.get('qualite') || 0);
const THREE = await loadThree();
const champignons = creerChampignons(THREE, rendu.scene, (x, z) => rendu.hauteurSol(x, z));
const dessinVaches = creerDessinVaches(THREE, rendu.scene, (x, z) => rendu.hauteurSol(x, z));

// ─── Une partie : le village, la garnison, les chemins ───
let B = null, Z = null, bourg = null, vaches = null, tick0 = 0, nCoup = 0, graine = +(params.get('seed') ?? 0) || Math.floor(Date.now() % 1e6);
let puissance = 0, colere = null, garnison = null, horlogeJeu = 0, eclair = 0, pause = false, secousse = 0, secousseForce = 0;
const barresReg = new Map();

function monterPartie() {
  bourg = genererBourg(graine, TERRAIN_DESTRUCTION);      // (les routes qui serpentent, les maisons tournées vers elles : destruction-bourg.js)
  B = nouvelleBataille(graine, R, { taille: { ...TERRAIN_DESTRUCTION, batis: bourg.batis, routes: bourg.routes }, largages: false, caprices: false, jours: 1 });
  Z = zone(B);
  amenager(B.terrain, bourg, TERRAIN_DESTRUCTION.marges, graine);      // les champs, les prés, le cimetière (destruction-campagne.js)
  const { etat, armee: A } = B;
  etat.meteo = etat.meteo.map(() => 'sec');
  // l'heure figée (le jour ne finit pas) : `tickJour` tourne sur une seconde à partir de là (multiple de 30 : le moral du moteur se calcule
  // quand `tickJour % 30 === 0` ; figé tout net, il ne se calculait jamais et personne ne fuyait)
  tick0 = etat.tickJour = 30 * Math.round(R.jour.duree / (R.jour.heureFin - R.jour.heureDebut) / PAS * (HEURE - R.jour.heureDebut) / 30);
  // nos régiments sont ôtés : il ne reste que la garnison
  for (let i = 0; i < A.n; i++) if (A.camp[i] === NOUS) A.mort[i] = 1;
  for (const r of etat.regiments) if (r.camp === NOUS) r.effectif = 0;      // (leur `initial` reste : les numéros des renforts suivent ceux de tous les régiments)
  compacter(A);
  // la garnison dans les rues et au carrefour (où elle fuit en déroute : destruction-garnison.js le tient à jour)
  const eux = etat.regiments.filter(r => r.camp === EUX), p = [0, 0];
  eux.forEach((reg, k) => {
    const P = bourg.garnison[k % bourg.garnison.length];
    reg.ordre = { ...reg.ordre, x: Z.x0 + P.x, y: Z.y0 + P.y, cols: 12, fx: 0, fy: 1 };
    reg.depart = { ...reg.ordre, y: Z.y0 - 110 };
    for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id) { place(reg.ordre, A.slot[i], p); A.x[i] = p[0] + (hash2(i, graine, 3) - 0.5) * 0.6; A.y[i] = p[1] + (hash2(i, graine, 4) - 0.5) * 0.6; A.vx[i] = A.vy[i] = 0; }
  });
  rendu.attacher(B);
  vaches = B.vaches = creerVaches(bourg, TERRAIN_DESTRUCTION.marges, graine); dessinVaches.monter(vaches);      // (`B.vaches` : la jauge de la Colère compte les mortes)
  // la vue : tout le village
  rendu.vue.cx = Z.x0 + bourg.centre[0]; rendu.vue.cz = Z.y0 + bourg.centre[1]; rendu.vue.zoom = 1;      // (un indice de ZOOMS : 2 px/m, le cœur du bourg)
  nCoup = 0; colere = creerColere(B); garnison = creerGarnison(B, Z, bourg);
  for (const el of barresReg.values()) el.remove();
  barresReg.clear();
  window.__destruction = { viseAu: (...a) => viseAu(...a), B, Z, bourg, vaches, tirer, tirerExtra, rendu, colere, garnison, champignons, qualite, get coups() { return nCoup; } };       // pour les outils (outils/destruction.mjs) : lecture et tirs
}

// ─── Les tirs ───
const obus = (cal, x, y, delai) => B.etat.barrages.push({ camp: NOUS, cal, x, y, reste: 1, prochain: B.etat.temps + delai });
const dansCarre = (x, y) => [Math.min(Z.x1 - 0.5, Math.max(Z.x0 + 0.5, x)), Math.min(Z.y1 - 0.5, Math.max(Z.y0 + 0.5, y))];
const chargeExtra = () => chargeColere(colere, B);
function tirer(cal, x, y) { [x, y] = dansCarre(x, y); obus(cal, x, y, VOL); nCoup++; }
function tirerExtra(x, y) { [x, y] = dansCarre(x, y); return declencher(colere, B, x, y); }

// Le point visé : le rayon de l'écran, jusqu'à la première pièce debout d'un bâtiment (un toit visé est touché), sinon le sol ; ramené dans le carré
function viseAu(px, py) {
  const G = rendu.versTerrain(px, py); if (G[0] < -1e4) return null;
  // le haut du rayon : 40 m au-dessus du sol, mais toujours sous la caméra (de près, à 16 px/m, elle n'est qu'à ~38 m du sol : un point plus haut
  // qu'elle n'a pas d'image, le calcul divergeait et la marche le long du rayon partait sur des kilomètres, jusqu'à 21 s pour une image : v0.188.2)
  const v = rendu.vue, D = (v.vh / 2) / Math.tan(v.fov * Math.PI / 360) / ZOOMS[v.zoom], hCam = D * Math.sin(v.tangage);
  const h0 = rendu.hauteurSol(G[0], G[1]), hH = h0 + Math.min(40, 0.6 * hCam);
  let x = G[0], z = G[1];
  for (let it = 0; it < 8; it++) {       // le point à 40 m au-dessus du sol qui tombe sur le même pixel (le jacobien sol → écran)
    const [a, b] = rendu.versEcran(x, z, hH), [ax, bx] = rendu.versEcran(x + 0.5, z, hH), [az, bz] = rendu.versEcran(x, z + 0.5, hH);
    const j11 = (ax - a) / 0.5, j12 = (az - a) / 0.5, j21 = (bx - b) / 0.5, j22 = (bz - b) / 0.5, det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < 1e-6) break;
    const ex = px - a, ey = py - b; x += (j22 * ex - j12 * ey) / det; z += (-j21 * ex + j11 * ey) / det;
  }
  if (!Number.isFinite(x + z) || Math.hypot(G[0] - x, G[1] - z) > 3 * (hH - h0) + 20) return dansCarre(G[0], G[1]);      // (un garde-fou : le calcul n'a pas convergé)
  const L = Math.hypot(G[0] - x, h0 - hH, G[1] - z), n = Math.ceil(L / 0.3);
  for (let q = 0; q <= n; q++) {
    const u = q / n, X = x + (G[0] - x) * u, Y = hH + (h0 - hH) * u, W = z + (G[1] - z) * u;
    for (const Bt of B.batis) {
      const e = Bt.b.emprise, bx = X - Bt.wx, bz = W - Bt.wz;
      if (bx < e.x0 - 1 || bx > e.x1 + 1 || bz < e.z0 - 1 || bz > e.z1 + 1) continue;      // (hors de sa boîte : rien à chercher ; chaque image, 46 bâtiments)
      if (contient(Bt.b, bx, Y - Bt.base, bz)) return dansCarre(X, W);
    }
  }
  return dansCarre(G[0], G[1]);
}

// ─── Les puissances (tuiles) ───
const tuiles = [...PUISSANCES, COLERE].map((P, k) => {
  const b = document.createElement('button');
  b.className = 'de-puissance'; b.type = 'button'; b.title = `${P.nom} (touche ${P.touche})`;
  const d = k === 3 ? 30 : 8 + Math.sqrt(CALIBRES[P.cal].rayon) * 4;
  b.innerHTML = `<span class="de-touche">${P.touche}</span><span class="de-disque" style="width:${d.toFixed(0)}px;height:${d.toFixed(0)}px"></span><span>${P.nom}</span>${k === 3 ? '<span class="de-charge"></span>' : ''}`;
  b.addEventListener('click', () => choisir(k));
  $('de-puissances').append(b);
  return b;
});
function choisir(k) { puissance = k; tuiles.forEach((b, q) => b.setAttribute('aria-pressed', q === k ? 'true' : 'false')); }
choisir(0);

let toastT = 0;
function dire(texte) { const t = $('de-toast'); t.textContent = texte; t.hidden = false; toastT = 2; }

// ─── La souris, le doigt et le clavier ───
// Souris : clic = tirer, clic droit glissé = déplacer, molette = zoom. Doigt (téléphone, tablette ; Jérôme, 6 déc. 2026) : toucher = tirer (le
// réticule suit le doigt tant qu'il est posé), un doigt glissé = déplacer, deux doigts : pincer = zoom, tourner = tourner la vue, glisser = déplacer ;
// toucher en pause = reprendre. Aucun appui long ne fait rien (ni menu, ni sélection, ni recherche du navigateur : `contextmenu` et `selectstart`
// sont refusés, et le CSS coupe la sélection et le menu d'iOS).
let survol = null, glisse = null, geste = null;
const doigts = new Map();
const posCanvas = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const TAP = { souris: 4, doigt: 12 }, PINCE = 1.35;      // px avant qu'un appui devienne un glissé ; rapport d'écart des deux doigts pour un cran de zoom
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('selectstart', e => e.preventDefault());
const parEcran = () => (window.devicePixelRatio || 1) / rendu.vue.facteur / rendu.ppm;
function deuxDoigts() {
  const [a, b] = [...doigts.values()];
  return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
canvas.addEventListener('pointerdown', e => {
  const doigt = e.pointerType !== 'mouse';
  canvas.setPointerCapture(e.pointerId);
  doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (doigts.size === 2) { if (glisse) glisse.bouge = true; geste = deuxDoigts(); survol = null; return; }
  if (doigts.size > 2) return;
  glisse = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, bouton: e.button, bouge: false, doigt };
  if (doigt) survol = posCanvas(e);
});
canvas.addEventListener('pointermove', e => {
  const f = doigts.get(e.pointerId);
  if (f) { f.x = e.clientX; f.y = e.clientY; }
  if (geste && doigts.size >= 2) {
    const g = deuxDoigts(), k = parEcran();
    rendu.deplacerEcran(-(g.x - geste.x) * k, -(g.y - geste.y) * k);
    let da = g.a - geste.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    rendu.tourner(-da, 0);
    geste.x = g.x; geste.y = g.y; geste.a = g.a;
    if (g.d / geste.d > PINCE || g.d / geste.d < 1 / PINCE) {
      const r = canvas.getBoundingClientRect();
      zoomer(g.d > geste.d ? 1 : -1, [g.x - r.left, g.y - r.top]); geste.d = g.d;
    }
    return;
  }
  if (!glisse || glisse.doigt || e.pointerType === 'mouse') survol = posCanvas(e);
  if (!glisse) return;
  const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y; glisse.x = e.clientX; glisse.y = e.clientY;
  if (Math.abs(e.clientX - glisse.x0) + Math.abs(e.clientY - glisse.y0) > (glisse.doigt ? TAP.doigt : TAP.souris)) glisse.bouge = true;
  if (glisse.bouton !== 0 || (glisse.doigt && glisse.bouge)) { const k = parEcran(); rendu.deplacerEcran(-dx * k, -dy * k); }
});
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') survol = null; });
function lacher(e, tirerSiTape) {
  doigts.delete(e.pointerId);
  if (doigts.size < 2) geste = null;
  if (doigts.size) { if (glisse) glisse.bouge = true; return; }
  const g = glisse; glisse = null;
  if (g?.doigt) survol = null;
  if (!tirerSiTape || !g || g.bouton !== 0 || g.bouge) return;
  if (pause) { if (g.doigt) basculerPause(); return; }
  const v = viseAu(...posCanvas(e)); if (!v) return;
  if (puissance === 3) { const r = tirerExtra(...v); if (r.refus) dire(r.refus); }
  else tirer(PUISSANCES[puissance].cal, ...v);
}
canvas.addEventListener('pointerup', e => lacher(e, true));
canvas.addEventListener('pointercancel', e => lacher(e, false));
const zoomer = (d, ancre) => { if (d > 0 && rendu.vue.zoom >= ZOOM_MAX) return; rendu.zoomer(d, ancre); };
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomer(e.deltaY < 0 ? 1 : -1, posCanvas(e)); }, { passive: false });

const tenues = new Set();
addEventListener('keydown', e => {
  if (e.repeat && !/^(Arrow|Key)/.test(e.code)) return;
  tenues.add(e.code);
  const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (k >= 0) choisir(k);
  if (e.code === 'Space') { e.preventDefault(); basculerPause(); }
  if (e.code === 'KeyN') { graine = (graine * 7 + 13) % 1e6; monterPartie(); dire('Un autre village.'); }
  if (e.code === 'Escape' && pause) basculerPause();
});
addEventListener('keyup', e => tenues.delete(e.code));
addEventListener('blur', () => { tenues.clear(); if (!pause) basculerPause(); });
function basculerPause() { pause = !pause; $('de-pause').hidden = !pause; }
const tenu = c => tenues.has(c);

// ─── Le HUD : le carré, le réticule, les barres ───
function chemin(pts) { return 'M' + pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L'); }
const proj = (x, y, h = 0) => rendu.versEcran(x, y, rendu.hauteurSol(x, y) + h);
function dessinerCalque() {
  calque.replaceChildren();
  // le carré central : le liseré du sol, échantillonné tous les 25 m (le relief le courbe ; tous les 10 m, 210 projections par image)
  const pts = [], P = 25;
  for (let x = Z.x0; x <= Z.x1; x += P) pts.push(proj(x, Z.y0));
  for (let y = Z.y0; y <= Z.y1; y += P) pts.push(proj(Z.x1, y));
  for (let x = Z.x1; x >= Z.x0; x -= P) pts.push(proj(x, Z.y1));
  for (let y = Z.y1; y >= Z.y0; y -= P) pts.push(proj(Z.x0, y));
  calque.append(svgEl('path', { d: chemin(pts) + 'Z', fill: 'none', stroke: PALETTE.o, 'stroke-opacity': 0.55, 'stroke-width': 1, 'stroke-dasharray': '6 5' }));
  // le réticule : le rayon où l'obus tue, au point visé (collé au bord du carré si la souris en sort)
  if (!survol || glisse?.bouge) return;
  const v = viseAu(...survol); if (!v) return;
  const extra = puissance === 3, r = extra ? COLERE.onde.mortel : CALIBRES[PUISSANCES[puissance].cal].rayon;
  const prete = !extra || chargeExtra() >= 1, couleur = extra ? (prete ? ALERTES.rouge : ALERTES.orange) : PALETTE.o;
  const cercle = []; for (let q = 0; q <= 36; q++) { const a = q / 36 * Math.PI * 2; cercle.push(proj(v[0] + Math.cos(a) * r, v[1] + Math.sin(a) * r)); }
  calque.append(svgEl('path', { d: chemin(cercle), fill: couleur, 'fill-opacity': 0.08, stroke: couleur, 'stroke-width': 1.5, 'stroke-dasharray': prete ? '' : '3 3' }));
  const [cx, cy] = proj(v[0], v[1]);
  calque.append(svgEl('path', { d: `M${cx - 6} ${cy}h12M${cx} ${cy - 6}v12`, stroke: couleur, 'stroke-width': 1.5 }));
}

const sommes = new Map();
function majBarres() {
  const A = B.armee;
  sommes.clear();
  for (let i = 0; i < A.n; i++) { if (A.mort[i] || A.camp[i] !== EUX) continue; const s = sommes.get(A.reg[i]) ?? [0, 0, 0]; s[0] += A.x[i]; s[1] += A.y[i]; s[2]++; sommes.set(A.reg[i], s); }
  for (const reg of B.etat.regiments) {
    if (reg.camp !== EUX) continue;
    let el = barresReg.get(reg.id);
    const s = sommes.get(reg.id);
    if (!s || reg.effectif <= 0) { if (el) el.hidden = true; continue; }
    if (!el) { el = document.createElement('div'); el.className = 'de-reg'; el.innerHTML = '<span class="de-vie"><span></span></span><span class="de-n"></span>'; boiteBarres.append(el); barresReg.set(reg.id, el); }
    const x = s[0] / s[2], y = s[1] / s[2], [px, py] = proj(x, y, 6);
    el.hidden = false; el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;      // (une transformation : ni mise en page ni reflow, à chaque image)
    el.firstChild.firstChild.style.width = `${(100 * reg.effectif / reg.initial).toFixed(1)}%`;
    el.lastChild.textContent = reg.deroute ? `${reg.effectif} fuient` : String(reg.effectif);
    el.classList.toggle('deroute', reg.deroute); el.classList.toggle('ebranle', !reg.deroute && reg.moral < R.moral.ebranle);
  }
}
function majBilan() {
  const eux = B.etat.regiments.filter(r => r.camp === EUX), vivants = eux.reduce((a, r) => a + r.effectif, 0), total = eux.reduce((a, r) => a + r.initial, 0);
  const maisons = B.batis.filter(Bt => Bt.b.sorte !== 'charrette'), tiennent = maisons.filter(Bt => debout(Bt.b) >= RASE * Bt.b.pieces.length).length;
  $('de-hommes').textContent = vivants; $('de-hommes-barre').style.width = `${(100 * vivants / Math.max(1, total)).toFixed(1)}%`;
  $('de-maisons').textContent = `${tiennent}/${maisons.length}`; $('de-maisons-barre').style.width = `${(100 * tiennent / Math.max(1, maisons.length)).toFixed(1)}%`;
  const c = chargeExtra(), t4 = tuiles[3];
  t4.querySelector('.de-charge').style.width = `${(100 * c).toFixed(1)}%`;
  t4.classList.toggle('prete', c >= 1); t4.classList.toggle('vide', c < 1);
}

// ─── La boucle : la bataille à pas fixes (1/30 s), le dessin à chaque image ───
await new Promise(requestAnimationFrame);      // (la mise en page finie : la taille du canvas est la bonne)
rendu.redimensionner();      // (avant le cadrage : sur un canvas pas encore à sa taille, `borner` rapprochait la vue jusqu'au zoom 5, selon le moment)
monterPartie();
addEventListener('resize', () => rendu.redimensionner());
$('de-chargement').hidden = true;

let avant = performance.now(), acc = 0, hudT = 0;
// le coût de chaque morceau de l'image (ms, moyenne glissante) : `window.__destruction.perf` (outils/destruction-perf.mjs)
const perf = { sim: 0, colere: 0, vaches: 0, garnison: 0, dessin: 0, vachesDessin: 0, calque: 0, barres: 0, bilan: 0, image: 0, pas: 0 };
const perfMax = {};      // le pire de chaque morceau depuis la dernière lecture (un gel se voit là, pas dans la moyenne)
const chrono = (k, t0) => { const t = performance.now(); perf[k] = perf[k] * 0.9 + (t - t0) * 0.1; perfMax[k] = Math.max(perfMax[k] ?? 0, t - t0); return t; };
perf.max = perfMax;
window.__perfDestruction = perf;
function image(now) {
  const tImage = performance.now(); let t0 = tImage, sim = 0, col = 0, vac = 0, gar = 0, npas = 0;
  const brut = now - avant, dt = Math.min(0.1, brut / 1000); avant = now;
  // la qualité qui s'adapte : la moyenne des intervalles sur une fenêtre, en jeu seulement (ni en pause, ni après un onglet caché)
  if (!qualite.force && !pause && brut < 500 && qualite.niveau < QUALITE.niveaux.length - 1 && (qualite.t += brut / 1000) > QUALITE.chauffe) {
    qualite.somme += brut; qualite.n++;
    if (qualite.t > QUALITE.chauffe + QUALITE.fenetre) {
      if (qualite.somme / qualite.n > QUALITE.lent) { regler(qualite.niveau + 1); dire('Moins de détails, pour la fluidité.'); }
      qualite.t = QUALITE.chauffe; qualite.somme = qualite.n = 0;
    }
  }
  let ev = [];
  if (!pause) {
    acc += dt;
    for (let n = 0; acc >= PAS && n < 3; n++, acc -= PAS) {
      let t = performance.now(); npas++;
      const pas = avancer(B).slice(), n0 = B.evenements.length;
      B.etat.tickJour = tick0 + (B.etat.tickJour - tick0) % 30; horlogeJeu += PAS;
      sim += -t + (t = performance.now());
      // la Colère (l'éclair, l'onde) puis le commandant de la garnison ; les morts de l'onde (`mourir`) sont aussi des événements du pas
      const c = pasColere(colere, B);
      pas.push(...B.evenements.slice(n0), ...c.evenements);
      for (const k of c.arbres) rendu.allumerArbre(k);
      col += -t + (t = performance.now());
      pasVaches(vaches, B, pas, colere.onde, PAS);
      vac += -t + (t = performance.now());
      for (const m of pasGarnison(garnison, B, pas)) if (m.type === 'renfort') dire(`Des renforts par la route ${m.entree}.`);
      gar += -t + (t = performance.now());
      ev = ev.concat(pas);
    }
    if (acc > 3 * PAS) acc = 0;
  }
  // les coups : la vue tremble ; la Colère : l'éclair, le champignon, la vue qui tremble longtemps
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const e of ev) {
    if (e.type === 'impact') { const f = SECOUSSE[e.cal] ?? 0; if (f >= secousseForce * (secousse / SECOUSSE.duree)) { secousseForce = f; secousse = SECOUSSE.duree; } }
    if (e.type === 'colere') { champignons.declencher(e.x, e.y, colere.n); eclair = CHAMPIGNON.eclair; secousseForce = SECOUSSE.colere * SECOUSSE.duree / SECOUSSE.dureeColere; secousse = SECOUSSE.dureeColere; }
  }
  secousse = Math.max(0, secousse - dt);
  rendu.vue.secousse = calme ? 0 : secousseForce * (secousse / SECOUSSE.duree);
  champignons.maj(pause ? 0 : dt);
  eclair = Math.max(0, eclair - dt);
  $('de-eclair').style.opacity = (eclair / CHAMPIGNON.eclair * (calme ? 0.3 : 1)).toFixed(3);
  // la caméra au clavier : ZQSD ou les flèches déplacent, A et E tournent, R et F inclinent (touches physiques, comme le jeu)
  const ax = (tenu('KeyD') || tenu('ArrowRight') ? 1 : 0) - (tenu('KeyA') || tenu('ArrowLeft') ? 1 : 0), ay = (tenu('KeyS') || tenu('ArrowDown') ? 1 : 0) - (tenu('KeyW') || tenu('ArrowUp') ? 1 : 0);
  if (ax || ay) rendu.deplacerEcran(ax * dt * 260 / rendu.ppm, ay * dt * 260 / rendu.ppm);
  const tour = (tenu('KeyE') ? 1 : 0) - (tenu('KeyQ') ? 1 : 0), incl = (tenu('KeyF') ? 1 : 0) - (tenu('KeyR') ? 1 : 0);
  if (tour || incl) rendu.tourner(tour * dt * 0.9, incl * dt * 0.5);
  for (const [k, v] of [['sim', sim], ['colere', col], ['vaches', vac], ['garnison', gar], ['pas', npas]]) { perf[k] = perf[k] * 0.9 + v * 0.1; perfMax[k] = Math.max(perfMax[k] ?? 0, v); }
  rendu.gele = pause;
  t0 = performance.now();
  rendu.dessiner(dt, ev); t0 = chrono('dessin', t0);
  dessinVaches.maj(vaches); t0 = chrono('vachesDessin', t0);
  dessinerCalque(); t0 = chrono('calque', t0);
  majBarres(); t0 = chrono('barres', t0);
  if ((hudT -= dt) <= 0) { hudT = 0.2; majBilan(); t0 = chrono('bilan', t0); }
  chrono('image', tImage);
  if (toastT > 0 && (toastT -= dt) <= 0) $('de-toast').hidden = true;
  requestAnimationFrame(image);
}
requestAnimationFrame(image);
