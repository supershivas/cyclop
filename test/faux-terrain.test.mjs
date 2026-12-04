// Le faux terrain en relief (v0.181.0, labo « Le bord de la carte ») : le relief tiré continue hors du terrain (`reliefLoin` de terrain.js),
// et la grille du dessin (rendu/faux-terrain.js) le suit, collée sous le bord du champ. Logique pure, sans navigateur.
import { creerTerrain } from '../js/terrain.js';
import { REGLAGES as R } from '../js/data/reglages.js';
import { SECTEURS } from '../js/data/secteur.js';
import { grilleFaux, lignesFaux, dansRiviere, FAUX_RELIEF as F } from '../js/rendu/faux-terrain.js';

group('le bord de la carte');
test('le relief tiré hors du terrain est celui du champ dedans (au quart près, loin de l\'eau)', () => {
  for (const nom of Object.keys(SECTEURS)) {
    const T = creerTerrain(5, SECTEURS[nom], R);
    let n = 0;
    for (let j = 3; j < T.H; j += 37) for (let i = 3; i < T.W; i += 41) {
      const c = j * T.W + i;
      if (T.profond[c] || T.pont[c]) continue;
      assert.ok(Math.abs(T.reliefLoin(i, j) - T.base[c] * 0.25) <= 0.5, `${nom} (${i}, ${j}) : ${T.reliefLoin(i, j)} contre ${T.base[c] * 0.25}`);
      n++;
    }
    assert.ok(n > 50, nom);
    for (const [x, z] of [[-500, 100], [T.W + 900, -300], [200, T.H + 2000]]) assert.ok(Number.isFinite(T.reliefLoin(x, z)), `${nom} ${x} ${z}`);
  }
});
test('les lignes de la grille : croissantes, le terrain bordé exactement, jusqu\'à 3 km', () => {
  for (const L of [400, 640, 840, 1240]) {
    const v = lignesFaux(L);
    for (let k = 1; k < v.length; k++) assert.ok(v[k] > v[k - 1]);
    assert.ok(v.includes(0) && v.includes(L), `${L}`);
    assert.ok(v[0] <= -2900 && v.at(-1) >= L + 2900, `${L}`);
  }
});
test('la grille : rien sous le terrain, collée sous le bord, puis le relief tiré ; l\'eau à son niveau', () => {
  const W = 300, H = 200, relief = (x, z) => 2 + 0.01 * x, bord = () => 5;
  const g = grilleFaux({ W, H, relief, bord, eau: (x, z) => (x > W + 500 && x < W + 700 && z > 0 && z < H) ? 1 : null });
  assert.equal(g.positions.length, g.sommets * 3);
  for (let t = 0; t < g.index.length; t += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += g.positions[g.index[t + k] * 3] / 3; cz += g.positions[g.index[t + k] * 3 + 2] / 3; }
    assert.ok(!(cx > 1 && cx < W - 1 && cz > 1 && cz < H - 1), `un triangle sous le terrain (${cx}, ${cz})`);
  }
  let colle = 0, loin = 0, mouille = 0;
  for (let k = 0; k < g.sommets; k++) {
    const x = g.positions[k * 3], y = g.positions[k * 3 + 1], z = g.positions[k * 3 + 2];
    const d = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - H));
    if (g.eau[k]) { assert.equal(y, 1); mouille++; continue; }
    if (d === 0) { assert.ok(Math.abs(y - (Math.min(relief(x, z), 5) - F.sous)) < 1e-4, `au bord (${x}, ${z}) : ${y}`); colle++; }
    if (d >= F.colle) { assert.ok(Math.abs(y - relief(x, z)) < 1e-4, `loin (${x}, ${z}) : ${y}`); loin++; }
    assert.ok(Number.isFinite(y + g.normales[k * 3] + g.normales[k * 3 + 1]));
  }
  assert.ok(colle > 20 && loin > 1000 && mouille > 0, `${colle} ${loin} ${mouille}`);
  assert.ok(grilleFaux({ W: 840, H: 640, relief, bord }).triangles < 40000);
});
test('un fleuve qui sort : son lit continue dans l\'axe, pas à côté', () => {
  const a = [100, 0, 0, -1], b = [8, 0, 0, 0.5];
  assert.ok(dansRiviere(a, b, 100, -5));
  assert.ok(!dansRiviere(a, b, 100, 40));          // derrière la sortie : le terrain
  assert.ok(!dansRiviere(a, b, 160, -10));
});
