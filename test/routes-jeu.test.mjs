// Les routes et les chemins dans la bataille (v0.182.0, js/routes.js : `poserRoutes`, `trouerRoutes`) : posés sur quelques cartes et sur les cartes
// tirées, bordés de platanes, sans arbre ni bâtiment sur la chaussée ; les obus y font des trous, refaits à l'identique quand la partie est relue.
import { nouvelleBataille, avancer, photo, restaurer } from '../js/bataille.js';
import { distanceRoute } from '../js/routes.js';
import { ROUTES, POSE_ROUTES } from '../js/data/routes.js';
import { preparerAleatoire, ID_ALEATOIRE } from '../js/generateur.js';
import { REGLAGES as R } from '../js/data/reglages.js';

const bataille = (secteur, graine = 7) => nouvelleBataille(graine, R, { secteur, soldats: 200, jours: 3, caprices: false, largages: false });
function verifier(B, nom) {
  const T = B.terrain;
  for (const r of T.routes) {
    assert.ok(r.points.every(([x, z]) => Number.isFinite(x + z)), `${nom} : un point NaN`);
    for (const a of T.arbres) if (!a.platane) assert.ok(distanceRoute(r, a.i + 0.5, a.j + 0.5) >= ROUTES[r.sorte].largeur / 2 + POSE_ROUTES.degage - 1e-9, `${nom} : un arbre sur la ${r.nom}`);
  }
  for (const Bt of B.batis) {
    const e = Bt.b.emprise;
    for (let j = Math.floor(Bt.wz + e.z0); j < Bt.wz + e.z1; j++) for (let i = Math.floor(Bt.wx + e.x0); i < Bt.wx + e.x1; i++) assert.ok(!T.route[j * T.W + i], `${nom} : un bâtiment sur la route (${i}, ${j})`);
  }
}

group('routes dans la bataille');
test('trois cartes ont une route pavée et un chemin, bordés de platanes ; ni arbre ni bâtiment sur la chaussée ; la même graine, les mêmes', () => {
  for (const s of ['essai', 'crete', 'plaine']) for (const g of [3, 8]) {
    const B = bataille(s, g), T = B.terrain;
    assert.deepEqual(T.routes.map(r => r.sorte), ['pavee', 'chemin'], s);
    let n = [0, 0, 0]; for (const v of T.route) n[v]++;
    assert.ok(n[1] > 2500 && n[2] > 300, `${s} : ${n}`);
    assert.ok(T.arbres.filter(a => a.platane).length > 60, `${s} : platanes`);
    verifier(B, `${s} ${g}`);
    assert.equal(JSON.stringify(bataille(s, g).terrain.routes), JSON.stringify(T.routes));
  }
  assert.equal(bataille('marais', 3).terrain.routes.length, 0);
});
test('les cartes tirées : souvent une route, parfois un chemin vers les bâtiments ; jamais un bâtiment dessus', () => {
  let avec = 0, chemins = 0;
  for (let g = 1; g <= 24; g++) {
    preparerAleatoire(g);
    const B = bataille(ID_ALEATOIRE, g);
    if (B.terrain.routes.length) avec++;
    if (B.terrain.routes.some(r => r.sorte === 'chemin')) chemins++;
    verifier(B, `tirée ${g}`);
  }
  assert.ok(avec >= 10 && avec < 24 && chemins >= 3, `${avec} routes, ${chemins} chemins`);
});
test('un obus sur la route y fait un trou ; relue après, la partie est la même (les trous sont rejoués)', () => {
  const A = bataille('essai', 5), r = A.terrain.routes[0], [x, y] = r.points[Math.floor(r.points.length / 2)];
  A.etat.barrages.push({ cal: '155', x, y, camp: 1, reste: 5, prochain: A.etat.temps + 2 });
  for (let k = 0; k < 30 * 25; k++) avancer(A);
  assert.ok(r.trous.length >= 2, `${r.trous.length} trous`);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.equal(JSON.stringify(B.terrain.routes.map(q => q.trous)), JSON.stringify(A.terrain.routes.map(q => q.trous)));
  for (let k = 0; k < 30 * 10; k++) { avancer(A); avancer(B); }
  assert.equal(JSON.stringify(photo(B)), JSON.stringify(photo(A)));
});

test('on marche plus vite sur la chaussée : la route pavée ne s\'embourbe pas ; un trou d\'obus la rend au champ', async () => {
  const { vitesseCase, ETAT, etat } = await import('../js/terrain.js');
  const B = bataille('essai', 4), T = B.terrain;
  let pave = -1, chemin = -1;
  for (let c = 0; c < T.route.length && (pave < 0 || chemin < 0); c++) if (T.diff[c] === 0 && !T.profond[c]) { if (T.route[c] === 1 && pave < 0) pave = c; if (T.route[c] === 2 && chemin < 0) chemin = c; }
  assert.equal(vitesseCase(T, pave, R), R.vitesse.route.pavee);
  T.humid[pave] = 255; T.humid[chemin] = 255;      // une journée de pluie : le chemin est de la boue, la route non
  assert.equal(etat(T, chemin, R), ETAT.BOUE);
  assert.equal(vitesseCase(T, pave, R), R.vitesse.route.pavee);
  assert.ok(Math.abs(vitesseCase(T, chemin, R) - R.vitesse.boue * R.vitesse.route.chemin) < 1e-9);
  T.diff[pave] = -3;
  assert.ok(vitesseCase(T, pave, R) < 1, 'troué, ce n\'est plus une route');
});
test('le chemin creux : en contrebas, à l\'abri des éclats ; le survol le dit', async () => {
  const { terrainSous } = await import('../js/bataille.js');
  const B = bataille('essai', 4), T = B.terrain, m = B.etat.marges;
  assert.ok(T.creux, 'des cases de chemin creux');
  let n = 0, c0 = -1;
  for (let c = 0; c < T.creux.length; c++) if (T.creux[c]) { n++; if (c0 < 0 && T.diff[c] === 0 && T.route[c] === 2) c0 = c; }
  assert.ok(n > 150, `${n} cases`);
  // plus bas que le champ de part et d'autre
  const i = c0 % T.W, j = (c0 / T.W) | 0;
  assert.ok(T.base[c0] <= Math.min(T.base[c0 - 6 * T.W], T.base[c0 + 6 * T.W]) - 3, `${T.base[c0]} contre ${T.base[c0 - 6 * T.W]}, ${T.base[c0 + 6 * T.W]}`);
  const s = terrainSous(B, i + 0.5, j + 0.5).join(' · ');
  assert.ok(/chemin creux/.test(s) && /abri des éclats/.test(s), s);
  { const Tc = bataille('crete', 4).terrain; let surChemin = 0; if (Tc.creux) for (let c = 0; c < Tc.creux.length; c++) if (Tc.creux[c] && Tc.route[c]) surChemin++; assert.equal(surChemin, 0, 'le chemin de la crête n\'est pas creux'); }      // (ses seuls creux : les tranchées abandonnées du passé, v0.183.0)
});
test('un char va plus vite sur la route', async () => {
  const { CHAR_ROUTE } = await import('../js/data/chars.js');
  assert.ok(CHAR_ROUTE.chaussee.pavee > 1 && CHAR_ROUTE.chaussee.chemin >= 1);
});
