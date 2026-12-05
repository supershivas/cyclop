// Le passé du secteur (v0.183.0, js/passe.js : `poserPasse`) : un secteur « ancien » commence avec des cratères d'avant repris par l'herbe, des
// tranchées abandonnées à demi comblées (un abri), des arbres fauchés ; un secteur neuf n'a rien de tout cela. Refait à l'identique à la relecture.
import { nouvelleBataille, avancer, photo, restaurer, terrainSous, ordonnerBarrage } from '../js/bataille.js';
import { couleurCase } from '../js/apparence.js';
import { impact, vitesseCase } from '../js/terrain.js';
import { ligneY } from '../js/tranchees.js';
import { INDICE } from '../js/palette.js';
import { preparerAleatoire, ID_ALEATOIRE } from '../js/generateur.js';
import { REGLAGES as R } from '../js/data/reglages.js';

const bataille = (secteur, graine = 7) => nouvelleBataille(graine, R, { secteur, soldats: 200, jours: 3, caprices: false, largages: false });
const empreinte = T => { let h = 0; for (let c = 0; c < T.diff.length; c++) h = (Math.imul(h, 31) + T.diff[c] * 7 + T.herbe[c]) | 0; return h; };

group('le passé du secteur');
test('un secteur neuf : aucun trou herbu, aucun arbre fauché d\'avance', () => {
  const T = bataille('essai').terrain;
  assert.ok(!T.vieux, 'pas de passé posé');
  assert.equal(T.arbres.filter(a => a.abattu).length, 0);
});
test('un vieux secteur : des cratères herbus serrés entre les premières lignes, des souches, une tranchée abandonnée qui abrite', () => {
  const B = bataille('saillant'), T = B.terrain, m = B.etat.marges;
  const nous = B.lignes.find(L => L.camp === 0 && L.rang === 0), eux = B.lignes.find(L => L.camp === 1 && L.rang === 0);
  let dedans = 0, aire = 0, dehors = 0, aireDehors = 0;
  for (let j = 0; j < T.H; j++) for (let i = m.x; i < m.x + 400; i++) {
    const c = j * T.W + i, x = i + 0.5, trou = T.vieux[c] && T.diff[c] < 0 && T.herbe[c] ? 1 : 0;
    if (j > ligneY(eux, x) + 4 && j < ligneY(nous, x) - 4) { dedans += trou; aire++; } else if (j < ligneY(eux, x) - 60 || j > ligneY(nous, x) + 60) { dehors += trou; aireDehors++; }
  }
  assert.ok(dedans / aire > 0.04, `le no man's land troué : ${(dedans / aire * 100).toFixed(1)} %`);
  assert.ok(dedans / aire > 4 * dehors / aireDehors, 'plus de cratères entre les lignes qu\'ailleurs');
  const souches = T.arbres.filter(a => a.abattu).length;
  assert.ok(souches > T.arbres.length * 0.15, `des arbres fauchés : ${souches} sur ${T.arbres.length}`);
  let abri = 0;
  for (let c = 0; c < T.diff.length; c++) if (T.creux?.[c] && T.vieux[c]) { abri++; assert.ok(T.diff[c] <= -2, 'une vieille tranchée assez creuse pour abriter'); }
  assert.ok(abri > 100, `des tranchées abandonnées : ${abri} cases`);
});
test('un trou d\'avant se peint en herbe ; un obus du jour le rend à la terre', () => {
  const B = bataille('saillant'), T = B.terrain;
  let c0 = -1;
  for (let c = 0; c < T.diff.length && c0 < 0; c++) if (T.vieux[c] && T.herbe[c] && T.diff[c] < 0 && T.diff[c] > -4 && !T.creux?.[c]) c0 = c;
  const i = c0 % T.W, j = Math.floor(c0 / T.W), I = INDICE;
  assert.ok([I.w, I.v].includes(couleurCase(T, i, j, R)), 'un trou herbu');
  assert.ok(terrainSous(B, i + 0.5, j + 0.5).includes('Un vieux cratère, repris par l\'herbe'));
  impact(T, i + 0.5, j + 0.5, '75', R, 1);      // un obus du jour souffle l'herbe
  assert.ok(![I.w, I.v].includes(couleurCase(T, i, j, R)), 'la terre fraîche');
});
test('les tranchées du jour coupent les vieilles : jamais d\'herbe dans une tranchée qu\'on tient', () => {
  const T = bataille('crete').terrain;
  for (let c = 0; c < T.diff.length; c++) if (T.troncon[c] >= 0) assert.equal(T.herbe[c], 0);
});
test('le même passé à la relecture, et sur une carte tirée de la même graine', () => {
  const B = bataille('crete');
  avancer(B, 40);
  const C = restaurer(photo(B), R);
  assert.equal(empreinte(C.terrain), empreinte(B.terrain));
  let anciens = 0, vus = 0;
  for (let g = 1; g <= 12; g++) {
    const S = preparerAleatoire(g); vus++;
    if (S.passe === 'ancien') { anciens++; const A = nouvelleBataille(g, R, { secteur: ID_ALEATOIRE, soldats: 200, jours: 3 }), A2 = nouvelleBataille(g, R, { secteur: ID_ALEATOIRE, soldats: 200, jours: 3 }); assert.ok(A.terrain.vieux); assert.equal(empreinte(A.terrain), empreinte(A2.terrain)); }
  }
  assert.ok(anciens > 0 && anciens < vus, `des cartes tirées anciennes et neuves : ${anciens} sur ${vus}`);
});
test('les barbelés rouillés empêtrent ; un obus coupe la travée et couche la croix ; relue, la partie les retrouve coupés', () => {
  const B = bataille('saillant'), T = B.terrain, V = T.vestiges;
  assert.ok(V && V.fils.length > 0 && V.tombes.some(t => t.cim) && V.tombes.some(t => !t.cim), 'des réseaux, un cimetière, des croix isolées');
  assert.ok(V.fils.some(f => f.rompu.some(r => r)) && V.fils.some(f => f.rompu.some(r => !r)), 'des travées rompues et d\'autres debout');
  const f = V.fils.find(q => q.rompu.includes(0)), k = f.rompu.indexOf(0), xm = (f.pts[k][0] + f.pts[k + 1][0]) / 2, zm = (f.pts[k][1] + f.pts[k + 1][1]) / 2;
  const c = Math.floor(zm) * T.W + Math.floor(xm);
  assert.equal(T.ronce[c], 1);
  assert.ok(vitesseCase(T, c, R) <= R.vitesse.ronce + 1e-9, 'on s\'y empêtre');
  assert.match(terrainSous(B, xm, zm).join(' · '), /barbelés rouillés/);
  const t = V.tombes.find(q => !q.tombee);
  ordonnerBarrage(B, '75', xm, zm, 1); ordonnerBarrage(B, '75', t.x, t.z, 1);
  for (let n = 0; n < 900 && (!f.rompu[k] || !t.tombee); n++) avancer(B, 1);
  assert.equal(f.rompu[k], 1, 'la travée coupée'); assert.equal(T.ronce[c], 0, 'on y repasse');
  const C = restaurer(photo(B), R), V2 = C.terrain.vestiges;
  assert.deepEqual(V2.fils.map(q => Array.from(q.rompu)), V.fils.map(q => Array.from(q.rompu)));
  assert.deepEqual(V2.tombes.map(q => q.tombee), V.tombes.map(q => q.tombee));
  assert.equal(bataille('essai').terrain.vestiges, undefined, 'rien dans un secteur neuf');
});
