// Le coût de l'image du prototype « Destruction » (destruction.html), morceau par morceau (ms, moyenne glissante de la page : `__perfDestruction`),
// dans un scénario fixe : au repos (zoom 1, puis tout dézoomé), sous 120 obus, pendant et après la Colère. Rendu logiciel du conteneur : à comparer
// d'une version à l'autre, jamais en absolu (le dessin y coûte bien plus que sur une vraie carte graphique ; la simulation, à peu près autant).
//   node outils/destruction-perf.mjs [--seed 7] [--qualite 0|1|2]
import { servir, lancerChromium, options } from './navigateur.mjs';
const o = options(), graine = +(o.seed ?? 7), niveau = +(o.qualite ?? 0);      // `--qualite N` : le niveau imposé (sans lui, 0 : le rendu logiciel ferait descendre la page tout de suite)
const srv = await servir(process.cwd());
const b = await lancerChromium({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const erreurs = []; p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
await p.goto(srv.base + `destruction/?seed=${graine}&qualite=${niveau}`);
await p.waitForFunction(() => window.__destruction, null, { timeout: 90000 });
const J = (f, a) => p.evaluate(f, a);
// les écarts entre deux images (rAF) : la médiane, le 95e centile, le pire (un gel se voit là)
await J(() => { window.__longues = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__longues.push(e.duration); }).observe({ type: 'longtask', buffered: false }); });
await J(() => { const E = window.__ecarts = []; let t0 = performance.now(); const f = t => { E.push(t - t0); t0 = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
async function mesurer(nom, ms = 5000) {
  await p.waitForTimeout(1000);
  await J(() => { window.__ecarts.length = 0; window.__longues.length = 0; for (const k in window.__perfDestruction.max) delete window.__perfDestruction.max[k]; });
  await p.waitForTimeout(ms);
  const r = await J(() => { const E = window.__ecarts.slice().sort((a, b) => a - b), q = f => Math.round(E[Math.min(E.length - 1, Math.floor(E.length * f))] ?? 0); const P = window.__perfDestruction, s = window.__destruction.rendu.stats; return { longues: window.__longues.filter(d => d > 100).length, longueMax: Math.round(Math.max(0, ...window.__longues)), ecart50: q(0.5), ecart95: q(0.95), pire: q(1), max: Object.entries(P.max).filter(([, v]) => v > 8).map(([k, v]) => k + ':' + Math.round(v)).join(','), ...Object.fromEntries(Object.entries(P).filter(([k]) => k !== 'max').map(([k, v]) => [k, +v.toFixed(1)])), tri: s.triangles, appels: s.appels, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null }; });
  console.log(nom.padEnd(22), Object.entries(r).map(([k, v]) => `${k} ${v}`).join('  '));
}
await mesurer('repos, zoom 1');
await J(() => { const { rendu, Z } = window.__destruction; rendu.vue.zoom = 0; rendu.vue.cx = Z.x0 + 300; rendu.vue.cz = Z.y0 + 225; });
await mesurer('repos, tout dézoomé');
await J(() => { const { rendu, Z, bourg } = window.__destruction; rendu.vue.zoom = 1; rendu.vue.cx = Z.x0 + bourg.centre[0]; rendu.vue.cz = Z.y0 + bourg.centre[1]; });
await J(() => { const { Z, bourg, tirer } = window.__destruction, [cx, cy] = bourg.centre; for (let q = 0; q < 120; q++) tirer(['75', '155', '220'][q % 3], Z.x0 + cx - 150 + (q * 37) % 300, Z.y0 + cy - 60 + (q * 23) % 120); });
await mesurer('sous 120 obus', 6000);
await mesurer('le feu qui gagne', 8000);
await J(() => { const d = window.__destruction; d.colere.base = -1e6; d.tirerExtra(d.Z.x0 + d.bourg.centre[0], d.Z.y0 + d.bourg.centre[1]); });
await mesurer('la Colère', 3000);
await mesurer('après la Colère', 8000);
if (erreurs.length) console.log('erreurs :', erreurs.slice(0, 5));
await b.close(); srv.close?.();
