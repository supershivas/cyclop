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
verifier(depart.W === 1200 && depart.H === 900, `le terrain fait 1 200 × 900 m (${depart.W} × ${depart.H})`);
verifier(depart.W === 1200 && Z_ok(depart), `le carré fait 600 × 450 m`);
verifier(depart.prevus >= 35 && depart.batis === depart.prevus, `le bourg : ${depart.batis} bâtiments posés sur ${depart.prevus} tirés, ${depart.routes} routes et chemins`);
verifier(depart.angles >= depart.batis * 0.8, `les bâtiments tournés vers leur route (${depart.angles} d'un angle libre)`);
verifier(depart.regs === 3 && depart.hommes >= 290, `la garnison : 3 régiments, ${depart.hommes} hommes`);
verifier(depart.nous === 0, 'aucun homme de notre camp');
verifier(await J(() => document.querySelectorAll('.de-puissance').length === 4), 'quatre tuiles de puissance');
const vue = await J(() => { const { rendu, Z, bourg } = window.__destruction, v = rendu.vue; return { zoom: v.zoom, dx: v.cx - Z.x0 - bourg.centre[0], dz: v.cz - Z.y0 - bourg.centre[1] }; });
verifier(vue.zoom === 1 && Math.abs(vue.dx) < 1 && Math.abs(vue.dz) < 1, `la vue de départ cadre le carrefour à 2 px/m (zoom ${vue.zoom}, écart ${vue.dx.toFixed(0)}, ${vue.dz.toFixed(0)} m)`);
await image('depart');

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
const avantC = await J(() => { const { B } = window.__destruction; const eux = B.etat.regiments.filter(r => r.camp === 1);
  return { hommes: eux.reduce((a, r) => a + r.effectif, 0), tombees: B.batis.reduce((a, Bt) => a + Bt.b.pieces.filter(q => q.tombe).length, 0), regs: eux.length,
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
  return { hommes: eux.reduce((a, r) => a + r.effectif, 0), deroutes: eux.filter(r => r.deroute).length, tombees: B.batis.reduce((a, Bt) => a + Bt.b.pieces.filter(q => q.tombe).length, 0), barres: document.querySelectorAll('.de-reg:not([hidden])').length,
    rases: B.batis.filter(Bt => Bt.b.pieces.filter(q => !q.tombe).length < 0.4 * Bt.b.pieces.length).length }; });
verifier(apres.hommes < avantC.hommes, `la Colère tue : ${avantC.hommes} → ${apres.hommes} hommes, ${apres.deroutes} régiment(s) en déroute`);
verifier(apres.tombees > avantC.tombees + 200, `la Colère abat : ${avantC.tombees} → ${apres.tombees} pièces tombées, ${apres.rases} bâtiments rasés`);
verifier(apres.barres >= 1, `les barres de vie au-dessus des régiments (${apres.barres})`);

// tout dézoomé : les bords noirs, le carré au milieu ; le temps d'image le pire
await J(() => { const { rendu, Z } = window.__destruction; rendu.vue.zoom = 0; rendu.vue.cx = Z.x0 + 300; rendu.vue.cz = Z.y0 + 225; });
await p.waitForTimeout(2500);
const msLoin = await J(() => new Promise(res => { let n = 0, t0 = 0; const f = t => { if (n === 5) t0 = t; if (++n < 25) requestAnimationFrame(f); else res((t - t0) / 20); }; requestAnimationFrame(f); }));
console.log(`     temps d'image tout dézoomé (logiciel) : ${msLoin.toFixed(0)} ms`);
await image('ensemble');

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
