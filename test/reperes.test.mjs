// Les repères de l'horizon (v0.184.2, rendu/reperes.js) : tirés de la graine, à leur côté du terrain, jamais dans l'eau, assez loin les uns des
// autres ; la saucisse d'en face toujours là. Logique pure, sans navigateur.
import { tirerReperes, REPERES as P } from '../js/rendu/reperes.js';

group('les repères de l\'horizon');

test('même graine, mêmes repères ; chacun de son côté, hors de l\'eau, écartés ; la saucisse d\'en face au nord', () => {
  const W = 840, H = 640, sol = () => 0;
  const eau = (x, z) => (x > W && z > 0 && z < H ? 1 : null);      // de l'eau tout le long de l'est
  const sortes = {};
  for (let g = 1; g <= 120; g++) {
    const L = tirerReperes({ graine: g, W, H, sol, eau });
    assert.deepEqual(L, tirerReperes({ graine: g, W, H, sol, eau }), 'la même graine');
    assert.equal(L.filter(r => r.sorte === 'saucisseEux').length, 1, `la carte ${g} a la saucisse d'en face`);
    for (const r of L) {
      sortes[r.sorte] = (sortes[r.sorte] || 0) + 1;
      assert.equal(eau(r.x, r.z), null, `la carte ${g} : ${r.sorte} dans l'eau`);
      if (r.cote === 'nord') assert.ok(r.z < (r.sorte.startsWith('saucisse') ? H / 2 : 0), `${r.sorte} au nord`);
      if (r.cote === 'sud') assert.ok(r.z > H / 2, `${r.sorte} au sud`);
      if (!r.sorte.startsWith('saucisse')) {
        assert.ok(r.x < 0 || r.x > W || r.z < 0 || r.z > H, `la carte ${g} : ${r.sorte} hors du terrain`);
        for (const q of L) if (q !== r && !q.sorte.startsWith('saucisse')) assert.ok(Math.hypot(q.x - r.x, q.z - r.z) > P.ecart, `la carte ${g} : ${r.sorte} et ${q.sorte} écartés`);
      }
    }
  }
  for (const s of ['saucisseNous', 'village', 'sucrerie', 'crassier']) assert.ok(sortes[s] > 15, `des ${s} : ${sortes[s]}`);
});
