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
