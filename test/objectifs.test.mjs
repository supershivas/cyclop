// L'objectif du no man's land (5 déc. 2026, js/objectifs.js) : posé dans le no man's land, tenu par qui y a le plus d'hommes, une mission secondaire,
// son avantage pour qui le tient, la sauvegarde. Logique pure, sans navigateur.
import { nouvelleBataille, avancer, progressionSecondaire, photo, restaurer } from '../js/bataille.js';
import { compterObjectif, facteurDispersion, facteurAbri, porteeObjectif, nomDans } from '../js/objectifs.js';
import { REGLAGES as R } from '../js/data/reglages.js';
import { genererCarte } from '../js/generateur.js';

group('l\'objectif du no man\'s land');

const sur = (secteur, graine = 7) => nouvelleBataille(graine, R, { secteur, soldats: 300, jours: 3, caprices: false });
// pose n hommes d'un camp dans le rayon (les premiers vivants du camp)
function poser(B, camp, n) {
  const A = B.armee, O = B.objectif;
  for (let i = 0, k = 0; i < A.n && k < n; i++) if (!A.mort[i] && A.camp[i] === camp) { A.x[i] = O.x + (k % 5) - 2; A.y[i] = O.y + Math.floor(k / 5) - 2; k++; }
}
function vider(B) {
  const A = B.armee, O = B.objectif;
  for (let i = 0; i < A.n; i++) if ((A.x[i] - O.x) ** 2 + (A.y[i] - O.y) ** 2 < O.r * O.r) A.y[i] = O.y + O.r * 3 * (A.camp[i] ? -1 : 1);
}

test('la crête a sa cote, la plaine sa ferme, le champ d\'essai rien', () => {
  const C = sur('crete'), P = sur('plaine'), E = sur('essai');
  assert.equal(C.objectif.sorte, 'cote'); assert.match(C.objectif.nom, /^Cote \d+$/);
  assert.equal(P.objectif.sorte, 'ferme'); assert.equal(P.objectif.effet, 'abri');
  assert.equal(E.objectif, null); assert.equal(E.etat.objectif, undefined);
  assert.ok(!E.etat.secondaires.some(s => s.id === 'objectif'), 'pas de mission sans objectif');
  assert.ok(C.etat.secondaires.some(s => s.id === 'objectif'), 'la mission de l\'objectif');
  assert.deepEqual(sur('crete').objectif, C.objectif, 'même graine, même place');
  assert.equal(nomDans('La ferme des Saules'), 'la ferme des Saules'); assert.equal(nomDans('Cote 191'), 'la cote 191');
});

test('qui le tient : assez d\'hommes, deux fois plus que l\'autre ; vide, il reste à qui le tenait', () => {
  const B = sur('crete'); vider(B);
  poser(B, 0, 4); assert.equal(compterObjectif(B), null, 'quatre ne suffisent pas');
  poser(B, 0, 6); assert.equal(compterObjectif(B), 0, 'six le prennent'); assert.equal(B.etat.objectif.tenu, 0);
  poser(B, 1, 5); assert.equal(compterObjectif(B), null, 'cinq contre six ne le reprennent pas');
  vider(B); assert.equal(compterObjectif(B), null); assert.equal(B.etat.objectif.tenu, 0, 'vide : toujours à nous');
  poser(B, 1, 6); assert.equal(compterObjectif(B), 1, 'ils le prennent');
});

test('l\'avantage de qui le tient : la cote porte plus loin, la ferme abrite, l\'observatoire règle', () => {
  const B = sur('crete'); vider(B); poser(B, 0, 8); compterObjectif(B);
  const f = porteeObjectif(B), A = B.armee, O = B.objectif;
  const dedans = [...Array(A.n).keys()].find(i => !A.mort[i] && A.camp[i] === 0 && (A.x[i] - O.x) ** 2 + (A.y[i] - O.y) ** 2 < O.r * O.r);
  const dehors = [...Array(A.n).keys()].find(i => !A.mort[i] && A.camp[i] === 0 && (A.x[i] - O.x) ** 2 + (A.y[i] - O.y) ** 2 > 4 * O.r * O.r);
  assert.ok(f(dedans) > 1); assert.equal(f(dehors), 1);
  assert.equal(facteurAbri(B, 0, O.x, O.y), 1, 'la cote n\'abrite pas');
  const P = sur('plaine'); vider(P); poser(P, 1, 8); compterObjectif(P);
  assert.ok(facteurAbri(P, 1, P.objectif.x, P.objectif.y) < 1, 'la ferme abrite ceux qui la tiennent');
  assert.equal(facteurAbri(P, 0, P.objectif.x, P.objectif.y), 1, 'pas les autres');
  assert.equal(facteurDispersion(P, 1), 1, 'la ferme ne règle rien');
  let obs = null;
  for (let g = 1; g < 400 && !obs; g++) { const S = genererCarte(g); if (S.objectif?.sorte === 'observatoire') obs = S; }
  assert.ok(obs, 'des cartes tirées ont un observatoire');
});

test('la mission : réussie si nous le tenons au dernier soir ; l\'état se sauvegarde', () => {
  const B = sur('crete'); vider(B); poser(B, 0, 8); compterObjectif(B);
  const s = B.etat.secondaires.find(m => m.id === 'objectif');
  assert.equal(progressionSecondaire(B, s).etat, 'cours');
  assert.match(progressionSecondaire(B, s).texte, /la cote \d+/);
  const B2 = restaurer(photo(B), R);
  B.etat.phase = 'fin';
  assert.equal(progressionSecondaire(B, s).etat, 'reussie');
  assert.deepEqual(B2.etat.objectif, B.etat.objectif); assert.deepEqual(B2.objectif, B.objectif);
  vider(B); poser(B, 1, 9); compterObjectif(B);
  assert.equal(progressionSecondaire(B, s).etat, 'echouee');
});

test('en face va le chercher', () => {
  const B = sur('crete');
  for (let k = 0; k < 30 * 400; k++) avancer(B, 1 / 30);
  assert.equal(B.etat.objectif.tenu, 1, 'au bout de 400 s, ils le tiennent');
});
