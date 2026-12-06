// Vérifie le prototype « Destruction » (destruction.html) dans le vrai navigateur (Chromium, rendu logiciel) :
//   node outils/destruction.mjs                → la page se charge sans erreur console ; le bourg (28 bâtiments) et la garnison (3 régiments) sont là ;
//                                                60 obus des trois puissances : la Colère se remplit ; elle éclate (champignon, onde, morts, bâtiments) ;
//                                                la garnison se met à couvert, des renforts arrivent ; le temps d'image ; captures dans --sortie (défaut : /tmp)
// Code de sortie 1 s'il y a une erreur de console, une exception, ou une règle non tenue.
import { servir, lancerChromium, options } from './navigateur.mjs';
import { mkdirSync } from 'node:fs';

const o = options();
const sortie = typeof o.sortie === 'string' ? o.sortie : '/tmp';
mkdirSync(sortie, { recursive: true });
const srv = await servir(process.cwd());
const b = await lancerChromium({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const erreurs = [], echecs = [];
p.on('console', m => { if (m.type() === 'error') erreurs.push(`${m.type()}: ${m.text()}`); });
p.on('pageerror', e => erreurs.push(`exception: ${e.stack || e.message}`));
const Z_ok = d => d.Z.x1 - d.Z.x0 === 600 && d.Z.y1 - d.Z.y0 === 450;
const verifier = (ok, texte) => { console.log(`${ok ? 'ok  ' : 'ÉCHEC'} ${texte}`); if (!ok) echecs.push(texte); };
const J = (f, arg) => p.evaluate(f, arg);
const image = nom => p.screenshot({ path: `${sortie}/destruction-${nom}.png`, timeout: 120000 });

await p.goto(srv.base + 'destruction/?seed=7');
await p.waitForFunction(() => window.__destruction, null, { timeout: 90000 });
await p.waitForTimeout(2500);
const depart = await J(() => { const { B, Z, bourg } = window.__destruction; const eux = B.etat.regiments.filter(r => r.camp === 1);
  return { prevus: bourg.batis.length, routes: bourg.routes.length, angles: bourg.batis.filter(P => !Number.isInteger(P.tour)).length, batis: B.batis.length, regs: eux.length, hommes: eux.reduce((a, r) => a + r.effectif, 0), nous: B.armee.camp.filter((c, i) => i < B.armee.n && c === 0).length, W: B.terrain.W, H: B.terrain.H, Z }; });
verifier(depart.W === 860 && depart.H === 650, `le terrain fait 860 × 650 m, le carré et 130 et 100 m de bords (${depart.W} × ${depart.H})`);
verifier(Z_ok(depart), `le carré fait 600 × 450 m`);
verifier(depart.prevus >= 35 && depart.batis === depart.prevus, `le bourg : ${depart.batis} bâtiments posés sur ${depart.prevus} tirés, ${depart.routes} routes et chemins`);
const campagne = await J(() => { const { B, bourg, vaches } = window.__destruction;
  return { champs: bourg.champs.length, pres: bourg.champs.filter(z => z.sorte === 'pre').length, tombes: B.terrain.vestiges?.tombes.length ?? 0, charrettes: B.batis.filter(Bt => Bt.b.sorte === 'charrette').length, vaches: vaches.liste.length }; });
verifier(campagne.champs >= 6 && campagne.pres >= 2, `la campagne : ${campagne.champs} champs, dont ${campagne.pres} prés`);
verifier(campagne.tombes >= 20, `le cimetière : ${campagne.tombes} tombes`);
verifier(campagne.charrettes >= 2, `des charrettes au bord des routes : ${campagne.charrettes}`);
verifier(campagne.vaches >= 10, `des vaches dans les prés : ${campagne.vaches}`);
verifier(depart.angles >= depart.batis * 0.8, `les bâtiments tournés vers leur route (${depart.angles} d'un angle libre)`);
verifier(depart.regs === 3 && depart.hommes >= 290, `la garnison : 3 régiments, ${depart.hommes} hommes`);
verifier(depart.nous === 0, 'aucun homme de notre camp');
verifier(await J(() => document.querySelectorAll('.de-puissance').length === 4), 'quatre tuiles de puissance');
const vue = await J(() => { const { rendu, Z, bourg } = window.__destruction, v = rendu.vue; return { zoom: v.zoom, dx: v.cx - Z.x0 - bourg.centre[0], dz: v.cz - Z.y0 - bourg.centre[1] }; });
verifier(vue.zoom === 1 && Math.abs(vue.dx) < 1 && Math.abs(vue.dz) < 1, `la vue de départ cadre le carrefour à 2 px/m (zoom ${vue.zoom}, écart ${vue.dx.toFixed(0)}, ${vue.dz.toFixed(0)} m)`);
await image('depart');

// une vache tuée remplit la jauge de la Colère (COLERE.vache points), même loin des maisons et des hommes
const vacheTuee = await J(async () => {
  const d = window.__destruction, c = d.vaches.liste.find(v => v.etat === 0), m0 = d.vaches.mortes;
  const jauge = () => +document.querySelector('.de-puissance:nth-child(4) .de-charge').style.width.replace('%', '');
  const j0 = jauge(); d.tirer('220', c.x, c.y);
  for (let k = 0; k < 40 && d.vaches.mortes === m0; k++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 400));
  return { mortes: d.vaches.mortes - m0, j0, j1: jauge() };
});
verifier(vacheTuee.mortes > 0 && vacheTuee.j1 > vacheTuee.j0, `une vache tuée remplit la jauge : ${vacheTuee.mortes} morte(s), ${vacheTuee.j0.toFixed(1)} → ${vacheTuee.j1.toFixed(1)} %`);

// le temps d'image, tout le village à l'écran (rendu logiciel : à comparer d'une version à l'autre, jamais en absolu)
const ms = await J(() => new Promise(res => { let n = 0, t0 = 0; const f = t => { if (n === 5) t0 = t; if (++n < 35) requestAnimationFrame(f); else res((t - t0) / 30); }; requestAnimationFrame(f); }));
console.log(`     temps d'image (logiciel) : ${ms.toFixed(0)} ms`);

// un tir hors du carré est ramené au bord
await J(() => { const { Z, tirer } = window.__destruction; tirer('75', Z.x0 - 200, Z.y0 + 150); });
const bord = await J(() => window.__destruction.B.etat.barrages.at(-1));
verifier(bord && bord.x >= depart.Z.x0 && bord.x <= depart.Z.x0 + 1, `un tir visé hors du carré tombe sur son bord (x = ${bord?.x})`);

// 60 obus sur le village, les trois puissances
await J(() => { const { Z, bourg, tirer } = window.__destruction, [cx, cy] = bourg.centre; for (let q = 0; q < 60; q++) tirer(['75', '155', '220'][q % 3], Z.x0 + cx - 120 + (q * 37) % 240, Z.y0 + cy - 40 + (q * 23) % 80); });
await p.waitForTimeout(6000);
// la Colère : vide au départ et refusée, elle se remplit de ce qui tombe ; on la remplit ensuite pour la faire éclater
const ch = await J(() => window.__destruction.colere && { charge: (() => { const d = window.__destruction; return d.B.batis.reduce((a, Bt) => a + Bt.b.pieces.filter(q => q.tombe).length, 0); })() });
const refus = await J(() => { const d = window.__destruction; d.colere.base = 1e9; const r = d.tirerExtra(d.Z.x0 + d.bourg.centre[0], d.Z.y0 + d.bourg.centre[1]); d.colere.base = 0; return r; });
verifier(!!refus.refus, `la Colère refusée tant qu'elle n'est pas pleine (« ${refus.refus ?? ''} »)`);
const jauge = await J(() => +document.querySelector('.de-puissance:nth-child(4) .de-charge').style.width.replace('%', ''));
verifier(jauge > 0, `la jauge se remplit de la destruction : ${jauge.toFixed(0)} % après 60 obus (${ch.charge} pièces tombées)`);
await p.waitForTimeout(16000);
await p.waitForFunction(() => window.__destruction.B.etat.regiments.filter(r => r.camp === 1 && r.effectif > 0).length > 3, null, { timeout: 120000 }).catch(() => {});
const avantC = await J(() => { const { B } = window.__destruction; const eux = B.etat.regiments.filter(r => r.camp === 1);
  return { hommes: eux.reduce((a, r) => a + r.effectif, 0), morts: eux.reduce((a, r) => a + r.pertes, 0), tombees: B.batis.reduce((a, Bt) => a + Bt.b.pieces.filter(q => q.tombe).length, 0), regs: eux.length,
    abris: eux.filter(r => r.ordre && !r.deroute && Math.hypot(r.ordre.x - r.depart.x, r.ordre.y - r.depart.y) > 0).length }; });
verifier(avantC.regs > 3, `des renforts sont arrivés : ${avantC.regs} régiments d'en face`);
const extra = await J(() => { const d = window.__destruction; d.colere.base = -1e6; return d.tirerExtra(d.Z.x0 + d.bourg.centre[0], d.Z.y0 + d.bourg.centre[1]); });
verifier(!!extra.ok, 'la Colère part une fois pleine');
await p.waitForTimeout(2500);
await image('colere');
console.log('  moraux après l\'éclair :', await J(() => { const { B } = window.__destruction; return B.etat.regiments.filter(r => r.camp === 1 && r.effectif > 0).map(r => `${r.moral.toFixed(2)}${r.deroute ? 'D' : ''}`).join(' ') + ` (t=${B.etat.temps.toFixed(1)}, onde=${!!window.__destruction.colere.onde})`; }));
verifier(await J(() => window.__destruction.champignons.actifs >= 1), 'le champignon monte');
await p.waitForTimeout(4000);
await image('apres');
const apres = await J(() => { const { B } = window.__destruction; const eux = B.etat.regiments.filter(r => r.camp === 1);
  return { hommes: eux.reduce((a, r) => a + r.effectif, 0), morts: eux.reduce((a, r) => a + r.pertes, 0), deroutes: eux.filter(r => r.deroute).length, tombees: B.batis.reduce((a, Bt) => a + Bt.b.pieces.filter(q => q.tombe).length, 0), barres: document.querySelectorAll('.de-reg:not([hidden])').length,
    rases: B.batis.filter(Bt => Bt.b.pieces.filter(q => !q.tombe).length < 0.4 * Bt.b.pieces.length).length }; });
verifier(apres.morts > avantC.morts + 10, `la Colère tue : ${apres.morts - avantC.morts} hommes de plus, ${apres.deroutes} régiment(s) en déroute`);
verifier(apres.tombees > avantC.tombees + 200, `la Colère abat : ${avantC.tombees} → ${apres.tombees} pièces tombées, ${apres.rases} bâtiments rasés`);
const trou = await J(() => { const { B, Z, bourg } = window.__destruction, T = B.terrain, x = Z.x0 + bourg.centre[0], y = Z.y0 + bourg.centre[1];
  let creux = 0; for (let j = Math.floor(y - 35); j < y + 35; j++) for (let i = Math.floor(x - 35); i < x + 35; i++) if (T.diff[j * T.W + i] <= -8) creux++;
  return { centre: T.diff[Math.floor(y) * T.W + Math.floor(x)], creux }; });
verifier(trou.centre <= -20 && trou.creux > 900, `un seul cratère énorme : ${trou.centre / 4} m au centre, ${trou.creux} m² à plus de 2 m de fond`);
const btes = await J(() => { const L = window.__destruction.vaches.liste; return { mortes: L.filter(c => c.etat === 2).length, fuient: L.filter(c => c.etat === 1).length, n: L.length }; });
verifier(btes.mortes + btes.fuient > 0, `les vaches : ${btes.mortes} mortes, ${btes.fuient} qui fuient, sur ${btes.n}`);
verifier(apres.barres >= 1, `les barres de vie au-dessus des régiments (${apres.barres})`);

// tout dézoomé : les bords noirs, le carré au milieu ; le temps d'image le pire
await J(() => { const { rendu, Z } = window.__destruction; rendu.vue.zoom = 0; rendu.vue.cx = Z.x0 + 300; rendu.vue.cz = Z.y0 + 225; });
await p.waitForTimeout(2500);
const msLoin = await J(() => new Promise(res => { let n = 0, t0 = 0; const f = t => { if (n === 5) t0 = t; if (++n < 25) requestAnimationFrame(f); else res((t - t0) / 20); }; requestAnimationFrame(f); }));
console.log(`     temps d'image tout dézoomé (logiciel) : ${msLoin.toFixed(0)} ms`);
await image('ensemble');

// le zoom le plus proche est retiré : la molette s'arrête un cran avant
await p.mouse.move(640, 400);
for (let q = 0; q < 14; q++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(40); }
const zmax = await J(() => window.__destruction.rendu.vue.zoom);
verifier(zmax === 8, `le zoom le plus proche (32 px/m) est retiré : la molette s'arrête à l'indice ${zmax}`);

// de près, le réticule
await J(() => { const { rendu, Z, bourg } = window.__destruction; rendu.vue.zoom = 8; rendu.vue.cx = Z.x0 + bourg.centre[0]; rendu.vue.cz = Z.y0 + bourg.centre[1]; });
await p.mouse.move(640, 420); await p.waitForTimeout(1500);
verifier(await J(() => document.querySelectorAll('#de-calque path').length >= 3), 'le carré et le réticule sont dessinés');
await image('pres');

// au doigt (Jérôme, 6 déc.) : un téléphone en portrait, une tablette en paysage ; toucher = tirer, pincer = zoomer, un appui long ne fait rien
for (const [nom, w, h] of [['telephone', 390, 844], ['tablette', 1024, 768]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const t = await ctx.newPage();
  t.on('console', m => { if (m.type() === 'error') erreurs.push(`${nom} : ${m.text()}`); });
  t.on('pageerror', e => erreurs.push(`${nom} : exception ${e.message}`));
  await t.goto(srv.base + 'destruction/?seed=7');
  await t.waitForFunction(() => window.__destruction, null, { timeout: 90000 });
  await t.waitForTimeout(1500);
  await t.touchscreen.tap(w / 2, h / 2);
  await t.waitForTimeout(300);
  const coups = await t.evaluate(() => window.__destruction.coups);
  verifier(coups === 1, `${nom} : un toucher tire (${coups} coup)`);
  // pincer : deux doigts qui s'écartent (CDP), un cran de zoom au moins
  const cdp = await ctx.newCDPSession(t), z0 = await t.evaluate(() => window.__destruction.rendu.vue.zoom);
  const pts = e => [{ x: w / 2 - e, y: h / 2, id: 1 }, { x: w / 2 + e, y: h / 2, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(30) });
  for (let e = 35; e <= 140; e += 7) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(e) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForTimeout(300);
  const z1 = await t.evaluate(() => window.__destruction.rendu.vue.zoom);
  verifier(z1 > z0, `${nom} : pincer zoome (zoom ${z0} → ${z1})`);
  const style = await t.evaluate(() => { const c = getComputedStyle(document.body); return [c.userSelect || c.webkitUserSelect, getComputedStyle(document.getElementById('de-scene')).touchAction]; });
  verifier(style[0] === 'none' && style[1] === 'none', `${nom} : ni sélection ni geste du navigateur (user-select ${style[0]}, touch-action ${style[1]})`);
  const debord = await t.evaluate(() => [...document.querySelectorAll('.de-puissance, .de-bilan, .de-nom')].some(el => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5; })
    || (() => { const a = document.querySelector('.de-nom').getBoundingClientRect(), c = document.querySelector('.de-bilan').getBoundingClientRect(); return a.right > c.left; })());
  verifier(!debord, `${nom} : le HUD tient dans l'écran sans chevauchement`);
  await t.screenshot({ path: `${sortie}/destruction-${nom}.png` });
  await ctx.close();
}

verifier(!erreurs.length, `aucune erreur console${erreurs.length ? ' :\n  ' + erreurs.slice(0, 5).join('\n  ') : ''}`);
await b.close(); srv.close?.();
console.log(echecs.length ? `${echecs.length} échec(s)` : 'Tout tient.');
process.exit(echecs.length ? 1 : 0);
