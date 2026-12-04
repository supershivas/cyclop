// Les bâtiments dans la bataille (4 déc. 2026, js/bati-bataille.js) : posés sur quelques cartes à divers niveaux de destruction, abîmés par les
// obus, le feu qui touche les hommes dedans, ce qui tombe qui écrase ; la sauvegarde relue au milieu d'un incendie est la même partie.
import { nouvelleBataille, avancer, aube, photo, restaurer, terrainSous } from '../js/bataille.js';
import { debout, enFeu, allumer, combustible } from '../js/bati.js';
import { degatsBatis } from '../js/bati-bataille.js';
import { SECTEURS } from '../js/data/secteur.js';
import { preparerAleatoire, ID_ALEATOIRE } from '../js/generateur.js';
import { REGLAGES as R } from '../js/data/reglages.js';

const bataille = (secteur, graine = 7) => nouvelleBataille(graine, R, { secteur, soldats: 200, jours: 3, caprices: false, largages: false });
const centre = Bt => { const e = Bt.b.emprise; return [Bt.wx + (e.x0 + e.x1) / 2, Bt.wz + (e.z0 + e.z1) / 2]; };
// des hommes posés dans un bâtiment (les premiers de l'armée, d'un camp)
function loger(B, Bt, n, camp = 0) {
  const A = B.armee, e = Bt.b.emprise, ids = [];
  for (let i = 0; i < A.n && ids.length < n; i++) if (A.camp[i] === camp && !A.mort[i]) {
    const q = ids.length; A.x[i] = Bt.wx + e.x0 + 1 + (q % 5) / 5 * (e.x1 - e.x0 - 2); A.y[i] = Bt.wz + e.z0 + 1 + Math.floor(q / 5) / Math.ceil(n / 5) * (e.z1 - e.z0 - 2);
    ids.push(A.id[i]);
  }
  return ids;
}
const morts = (B, cause) => Object.values(B.etat.defunts).filter(d => d[1] === cause).length;

group('bâtiments dans la bataille');
test('quelques cartes ont des bâtiments, à divers niveaux de destruction ; aucun sur une tranchée ni dans l\'eau ; pas d\'arbre dedans', () => {
  for (const s of ['essai', 'crete', 'plaine']) for (const g of [3, 7, 11]) {
    const B = bataille(s, g), T = B.terrain;
    assert.ok(B.batis.length >= Math.min(3, SECTEURS[s].batis.length), `${s} ${g} : ${B.batis.length} posés`);
    for (const Bt of B.batis) {
      const e = Bt.b.emprise;
      for (let j = Math.floor(Bt.wz + e.z0); j < Bt.wz + e.z1; j++) for (let i = Math.floor(Bt.wx + e.x0); i < Bt.wx + e.x1; i++) {
        const c = j * T.W + i; assert.ok(T.troncon[c] === -1 && !T.profond[c], `${s} ${g} ${Bt.b.sorte} sur une tranchée ou dans l'eau`);
      }
      assert.ok(!T.arbres.some(a => a.i + 0.5 > Bt.wx + e.x0 && a.i + 0.5 < Bt.wx + e.x1 && a.j + 0.5 > Bt.wz + e.z0 && a.j + 0.5 < Bt.wz + e.z1), 'un arbre dans un bâtiment');
    }
    const parts = B.batis.map(Bt => debout(Bt.b) / Bt.b.pieces.length);
    assert.ok(Math.max(...parts) > 0.7 && Math.min(...parts) < 0.5, `${s} ${g} : des niveaux différents (${parts.map(p => p.toFixed(2))})`);
  }
  for (const s of ['marais', 'meandres', 'saillant']) assert.equal(bataille(s).batis.length, 0, s);
});
test('les cartes tirées : une partie a un hameau, une ferme ou une église, jamais sur une tranchée, un pont ni dans l\'eau', () => {
  let avec = 0;
  const vus = new Set(), niveaux = [];
  for (let g = 1; g <= 24; g++) {
    const S = preparerAleatoire(g);
    if (!S.batis) continue;
    avec++;
    const B = bataille(ID_ALEATOIRE, g), T = B.terrain;
    assert.ok(B.batis.length >= 1, `graine ${g} : aucun posé sur ${S.batis.length}`);
    for (const Bt of B.batis) {
      vus.add(Bt.b.sorte); niveaux.push(debout(Bt.b) / Bt.b.pieces.length);
      const e = Bt.b.emprise;
      for (let j = Math.floor(Bt.wz + e.z0); j < Bt.wz + e.z1; j++) for (let i = Math.floor(Bt.wx + e.x0); i < Bt.wx + e.x1; i++) {
        const c = j * T.W + i; assert.ok(T.troncon[c] === -1 && !T.profond[c] && !T.pont[c], `graine ${g} : ${Bt.b.sorte} sur une tranchée, un pont ou dans l'eau`);
      }
    }
  }
  assert.ok(avec >= 8 && avec <= 20, `${avec} cartes sur 24 ont des bâtiments`);
  assert.ok(vus.has('maison') && vus.has('ferme') && vus.has('eglise'), [...vus].join(','));
  assert.ok(Math.max(...niveaux) > 0.7 && Math.min(...niveaux) < 0.5, 'des niveaux de destruction différents');
});
test('la même graine pose les mêmes bâtiments, dans le même état ; une autre graine les déplace', () => {
  const a = bataille('plaine', 5), b = bataille('plaine', 5), c = bataille('plaine', 6);
  assert.equal(JSON.stringify(photo(a).batisEtat), JSON.stringify(photo(b).batisEtat));
  assert.deepEqual(a.batis.map(B => [B.wx, B.wz]), b.batis.map(B => [B.wx, B.wz]));
  assert.notDeepEqual(a.batis.map(B => [B.wx, B.wz]), c.batis.map(B => [B.wx, B.wz]));
});
test('un obus sur un bâtiment l\'abîme ; ce qui tombe écrase les hommes dessous (« sous un mur effondré »)', () => {
  const B = bataille('essai'), Bt = B.batis.reduce((m, x) => debout(x.b) > debout(m.b) ? x : m), [cx, cy] = centre(Bt);
  loger(B, Bt, 30);
  const avant = debout(Bt.b);
  for (let k = 0; k < 6; k++) B.etat.barrages.push({ cal: '220', x: cx + (k % 3 - 1) * 3, y: cy + (k > 2 ? 2 : -2), camp: 1, reste: 1, prochain: B.etat.temps });
  for (let k = 0; k < 30; k++) avancer(B);
  assert.ok(debout(Bt.b) < avant, `des pièces tombent (${avant} → ${debout(Bt.b)})`);
  assert.ok(morts(B, 'eboulement') + Object.values(B.etat.defunts).filter(d => d[1] === 'obus').length > 0, 'des morts');
  // ce qui tombe tue sans l'éclat : des hommes hors du rayon des obus, sous un mur qui s'abat (un 220 sur le pignon)
  const B2 = bataille('essai'), Bt2 = B2.batis.reduce((m, x) => debout(x.b) > debout(m.b) ? x : m);
  loger(B2, Bt2, 40);
  const ctx = { frapper: (i, cause) => { B2.armee.mort[i] = 1; B2.etat.defunts[B2.armee.id[i]] = [1, cause]; } };
  for (let n = 0; n < 12; n++) { const e = Bt2.b.emprise; degatsBatis(B2, Bt2.wx + e.x0 + (n % 4 + 0.5) / 4 * (e.x1 - e.x0), Bt2.wz + e.z0 + (Math.floor(n / 4) + 0.5) / 3 * (e.z1 - e.z0), '220', 900 + n, ctx); }
  assert.ok(morts(B2, 'eboulement') > 0, 'l\'éboulement tue');
  assert.ok(B2.evenements.some(e => e.type === 'bati' && e.tombees.length), 'le dessin est prévenu de ce qui tombe');
});
test('le feu touche les hommes dedans : blessés et tués par l\'incendie ; il s\'éteint la nuit', () => {
  const B = bataille('essai'), Bt = B.batis.reduce((m, x) => debout(x.b) > debout(m.b) ? x : m);
  for (const p of Bt.b.pieces) if (p.type === 'plancher' && combustible(p)) allumer(Bt.b, p.k);
  assert.ok(enFeu(Bt.b) > 0);
  const ids = loger(B, Bt, 25), blesses0 = B.etat.blesses[0];
  for (let k = 0; k < 30 * 40; k++) avancer(B);
  const touches = morts(B, 'incendie') + B.etat.blesses[0] - blesses0;
  assert.ok(touches >= 5, `${touches} touchés par le feu`);
  assert.ok(terrainSous(B, ...centre(Bt)).some(l => /flammes|ruine|rasée|abîmée/.test(l)), 'le survol dit l\'état du bâtiment');
  while (B.etat.phase === 'jour') avancer(B);
  if (B.etat.phase === 'nuit') { aube(B); assert.equal(enFeu(Bt.b), 0, 'éteint au matin'); }
  assert.ok(ids.length === 25);
});
test('relue au milieu d\'un incendie et d\'un bombardement, la partie est la même', () => {
  const A = bataille('plaine', 9), Bt = A.batis[0], [cx, cy] = centre(Bt);
  for (const p of Bt.b.pieces) if (p.type === 'plancher' && combustible(p)) { allumer(Bt.b, p.k); break; }
  loger(A, Bt, 15);
  A.etat.barrages.push({ cal: '155', x: cx, y: cy, camp: 1, reste: 6, prochain: A.etat.temps + 2 });
  for (let k = 0; k < 30 * 25; k++) avancer(A);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.equal(JSON.stringify(photo(B)), JSON.stringify(photo(A)));
  for (let k = 0; k < 30 * 30; k++) { avancer(A); avancer(B); }
  assert.equal(JSON.stringify(photo(B)), JSON.stringify(photo(A)));
  assert.ok(A.batis.some(x => x.b.gravats.length), 'des gravats');
});
