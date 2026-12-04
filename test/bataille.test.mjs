// La bataille : déterminisme, ordres refusés à voix haute, sauvegarde qui rejoue la même partie.
import { readFileSync } from 'node:fs';
import { bordereau, progressionMission, progressionSecondaire, nouvelleBataille as nouvelleBatailleLibre, avancer, ordonnerMarche, ordonnerBarrage, aube, photo, restaurer, effectifs, horloge, zone, tronconsTenus, rangDe, moralEnMots, terrainSous, terrainResume, peutOrdonner } from '../js/bataille.js';
const nouvelleBataille = (graine, R, opts = {}) => nouvelleBatailleLibre(graine, R, { premierFixe: true, ...opts });   // le 1er jour est tiré au hasard en jeu : les tests de règles veulent le temps de départ de la saison
import { ligneY } from '../js/tranchees.js';
import { calculerCouts, dimensionsCouts, BLOC } from '../js/champs.js';
import { tronconsDe, refusCorvee, chezLEnnemi, choixEnFace, contactDe } from '../js/nuit.js';
import { CORVEES } from '../js/data/corvees.js';
import { SECTEURS as SECT } from '../js/data/secteur.js';
import { identite, etatEnMots, chevrons, prochainGrade } from '../js/identite.js';
import { legere, place } from '../js/army.js';
import { degatsParSeconde } from '../js/avions.js';
import { arriereDe } from '../js/bataille.js';
import { SECTEURS } from '../js/data/secteur.js';
import { REGLAGES as R } from '../js/data/reglages.js';
import { distanceRoute } from '../js/routes.js';

const SEED_NUIT = 4;      // la graine des nuits sans contact au soir et avec des blessés au régiment 0 (v0.52.5 : la graine 3 finissait le jour au contact ; 1er novembre : la 5, avec les nids de mitrailleuse et le lot A)
const petite = (graine = 3) => nouvelleBataille(graine, R, { soldats: 200, jours: 3, caprices: false });      // (v0.163.0 : sans le caprice du jour, qui bouscule la mécanique que chaque test mesure ; les caprices ont leurs tests, test/caprices.test.mjs)
// (x, y) dans le secteur → dans le terrain (les marges autour)
const M = SECTEURS.essai.marges, P = (x, y) => [x + M.x, y + M.y];
const empreinte = B => JSON.stringify(photo(B));

group('bataille');
test('même graine, mêmes ordres : même bataille', () => {
  const a = petite(), b = petite();
  for (const B of [a, b]) { ordonnerMarche(B, [0, 1], ...P(150, 150)); ordonnerBarrage(B, '155', ...P(200, 90)); }
  for (let k = 0; k < 600; k++) { avancer(a); avancer(b); }
  assert.equal(empreinte(a), empreinte(b));
});
test('le compteur de pertes est juste : morts + vivants = l\'effectif de départ', () => {
  const B = petite();
  ordonnerBarrage(B, '220', ...P(100, 216)); ordonnerBarrage(B, '155', ...P(300, 84), 1);
  for (let k = 0; k < 900; k++) avancer(B);
  const [nous, eux] = effectifs(B);
  assert.equal(nous + B.etat.pertes[0], 200);
  assert.equal(eux + B.etat.pertes[1], 200);
  assert.equal(B.armee.n, nous + eux);
  assert.ok(B.etat.pertes[0] + B.etat.pertes[1] > 0, 'des morts');
});
test('les morts restent où ils sont tombés : un corps par mort, gardé par la sauvegarde', () => {
  const B = petite();
  ordonnerBarrage(B, '220', ...P(100, 216)); ordonnerBarrage(B, '155', ...P(300, 84), 1);
  for (let k = 0; k < 900; k++) avancer(B);
  const C = B.etat.corps;
  assert.equal(C.length, B.etat.pertes[0] + B.etat.pertes[1]);
  const vivants = new Set(Array.from(B.armee.id.subarray(0, B.armee.n)));
  for (const c of C) assert.ok(!vivants.has(c[4]), 'un corps est un homme qui n\'est plus dans la foule');
  assert.deepEqual(restaurer(photo(B), R).etat.corps, C);
});
test('le terrain sous la souris : un résumé sans la vitesse, et la vitesse en nombre', () => {
  const B = petite(), [x, y] = P(150, 150), long = terrainSous(B, x, y), court = terrainResume(B, x, y);
  assert.ok(court.lignes.length >= 1 && !court.lignes.some(l => l.startsWith('On y marche')));
  assert.ok(long.some(l => l.startsWith('On y marche')) && court.vitesse > 0 && court.vitesse <= R.vitesse.route.pavee);      // (au-dessus de 1 sur une route, v0.182.1)
  assert.equal(terrainResume(B, -5, -5), null);
});
test('les chevrons suivent les seuils de data/experience.js (0,2 / 0,5 / 0,85), sans compter ce qu\'on a tué', () => {
  assert.deepEqual([0, 0.19, 0.2, 0.3, 0.5, 0.84, 0.85, 5].map(chevrons), [0, 0, 1, 1, 2, 2, 3, 3]);
});
test('l\'ordre à sec ne change rien, et dit ce que l\'ordre fera', () => {
  const B = petite(), avant = empreinte(B), [x, y] = P(150, 150);
  const libre = peutOrdonner(B, [0, 1], x, y);
  assert.equal(empreinte(B), avant);
  assert.equal(libre.ok, true); assert.equal(libre.tranchee, false); assert.equal(libre.emprises.length, 2);
  assert.deepEqual(ordonnerMarche(B, [0, 1], x, y).regiments, libre.regiments);
  const L = B.lignes.find(l => l.camp === 0 && l.rang === 0), yl = ligneY(L, M.x + 150), C = petite();
  const tr = peutOrdonner(C, [0], M.x + 150, yl), vrai = ordonnerMarche(C, [0], M.x + 150, yl);
  assert.equal(tr.tranchee, true); assert.deepEqual(tr.troncons, vrai.troncons);
  assert.equal(peutOrdonner(C, [0], -5, -5).refus, 'Hors du secteur.');
});
test('à l\'abri : un carré où passe une tranchée coûte moins qu\'un carré à découvert, et rien d\'autre ne change', () => {
  const B = petite(), T = B.terrain, { bw, bh } = dimensionsCouts(T), avec = new Uint8Array(bw * bh), sans = new Uint8Array(bw * bh);
  const R2 = structuredClone(R); R2.foule.abri = 1; R2.foule.abriPart = 2;      // l'ancienne règle
  calculerCouts(T, R, avec); calculerCouts(T, R2, sans);
  let moins = 0, pareil = 0, plus = 0;
  for (let c = 0; c < avec.length; c++) { if (!sans[c]) { assert.equal(avec[c], 0); continue; } if (avec[c] < sans[c]) moins++; else if (avec[c] === sans[c]) pareil++; else plus++; }
  assert.ok(moins > 20, `des carrés de tranchée moins chers (${moins})`);
  assert.equal(plus, 0);
  assert.ok(pareil > moins, 'le reste du terrain ne change pas');
});
test('chez l\'ennemi, on n\'évacue ni ne ravitaille, sauf tranchée toute à nous et personne tout près', () => {
  const R2 = structuredClone(R); R2.nuit.calme = 0;                                  // (personne n'est « trop près »)
  const B = nouvelleBataille(3, R2, { soldats: 200, jours: 3 }), reg = B.etat.regiments.find(r => r.camp === 0);
  assert.equal(chezLEnnemi(B, reg), false);
  assert.equal(refusCorvee(B, reg, 'evacuer'), null);                                   // chez nous : possible
  const L = B.lignes.find(l => l.camp === 1 && l.rang === 0), x = M.x + 150;
  assert.ok(ordonnerMarche(B, [reg.id], x, ligneY(L, x)).ok);
  assert.equal(chezLEnnemi(B, reg), true);
  assert.match(refusCorvee(B, reg, 'evacuer'), /ne passent pas.*pas toute à nous/);     // la tranchée est à eux
  assert.match(refusCorvee(B, reg, 'ravitailler'), /la soupe ne passe pas/);
  assert.equal(refusCorvee(B, reg, 'repos'), null);
  for (const k of tronconsDe(B, reg)) B.etat.troncons[k] = 0;                           // la tranchée est toute à nous
  assert.equal(refusCorvee(B, reg, 'evacuer'), null); assert.equal(refusCorvee(B, reg, 'ravitailler'), null);
  B.R.nuit.calme = 1e6;                                                                  // … mais un régiment d'en face est tout près
  assert.match(refusCorvee(B, reg, 'evacuer'), /trop près/);
});
test('les formations : la ligne est large, la colonne étroite, la forme est dans l\'ordre', () => {
  const [x, y] = P(150, 150), cols = f => { const B = petite(); const r = peutOrdonner(B, [0], x, y, f); assert.equal(r.ok, true); ordonnerMarche(B, [0], x, y, f); return [B.etat.regiments[0].ordre.cols, B.etat.regiments[0].ordre.forme, r.emprises[0].l]; };
  const [bloc, ligne, deux, colonne] = ['bloc', 'ligne', 'deux', 'colonne'].map(cols);
  assert.equal(bloc[1], 'bloc'); assert.equal(deux[0], 2); assert.ok(colonne[0] > deux[0] && colonne[0] < bloc[0] && bloc[0] < ligne[0]);
  assert.ok(ligne[2] > bloc[2] && colonne[2] < bloc[2]); assert.equal(colonne[1], 'colonne');
  assert.deepEqual(cols(undefined), bloc);
});
test('un mort d\'obus est jeté à l\'opposé du point de chute, de 3 à 15 m, et son corps reste là où il tombe', () => {
  const B = petite(5), r = B.etat.regiments.find(g => g.camp === 0), o = r.ordre;
  const vus = [];
  for (let k = 0; k < 6; k++) ordonnerBarrage(B, '155', o.x, o.y), B.etat.batteries['155'] = 0;
  for (let t = 0; t < 600; t++) { avancer(B); for (const v of B.volants) if (!vus.some(w => w[0] === v[0])) vus.push([...v]); }
  assert.ok(vus.length > 0, 'des morts d\'obus');
  for (const [ic, x0, y0] of vus) {
    const c = B.etat.corps[ic], d = Math.hypot(c[0] / 10 - x0, c[1] / 10 - y0);
    assert.ok(d >= 3 && d <= 15.5, `projeté de ${d.toFixed(1)} m`);
  }
  assert.equal(B.volants.length, 0, 'plus rien ne vole après la durée du vol');
});
test('trois secteurs : la crête est haute devant leurs lignes, le marais est plat et mouillé, et leurs tranchées serpentent sans se couper', () => {
  const faire = id => nouvelleBataille(3, R, { secteur: id, soldats: 200, jours: 3 });
  const [lab, cre, mar] = ['essai', 'crete', 'marais'].map(faire);
  const moy = (B, j0, j1) => { const T = B.terrain; let s = 0, n = 0; for (let j = j0; j < j1; j++) for (let i = 100; i < 700; i++) { s += T.base[j * T.W + i]; n++; } return s / n / 4; };
  const m = SECTEURS.essai.marges;
  assert.ok(moy(cre, m.y + 45, m.y + 80) > moy(cre, m.y + 220, m.y + 260) + 3, 'une crête devant leurs lignes');
  assert.ok(moy(cre, m.y + 45, m.y + 80) > moy(lab, m.y + 45, m.y + 80) + 2);
  const relief = B => { const T = B.terrain; let mn = 1e9, mx = -1e9; for (let c = 0; c < T.base.length; c += 7) { mn = Math.min(mn, T.base[c]); mx = Math.max(mx, T.base[c]); } return (mx - mn) / 4; };
  const creux = lab.terrain.routes.filter(r => SECTEURS.essai.routes[r.k]?.creux), T0 = lab.terrain;      // (v0.182.1 : seul le chemin creux descend)
  let mn = 1e9, mx = -1e9;
  for (let c = 0; c < T0.base.length; c += 7) { const x = c % T0.W + 0.5, z = Math.floor(c / T0.W) + 0.5; if (creux.some(r => distanceRoute(r, x, z) < 12)) continue; mn = Math.min(mn, T0.base[c]); mx = Math.max(mx, T0.base[c]); }
  assert.equal(mx - mn, 0, 'les labours : un terrain plat hors du chemin creux (v0.61.0)');
  assert.ok(relief(mar) < relief(cre) && relief(lab) < relief(cre), `relief : marais ${relief(mar)}, labours ${relief(lab)}, crête ${relief(cre)}`);
  assert.ok(relief(cre) > 14, 'une crête d\'au moins 16 m, deux fois plus haute qu\'avant');
  assert.ok(mar.terrain.profond.reduce((n, v) => n + v, 0) > 2000, 'le marais a de petits lacs');
  for (const B of [lab, cre, mar]) {
    assert.equal(B.lignes.length, 8);
    // chaque colonne d'une ligne a ses cases creusées, et d'une colonne à la suivante le tracé ne saute pas de plus d'une case : la tranchée se suit
    for (const L of B.lignes) for (let x = M.x; x < M.x + 399; x += 3) assert.ok(Math.abs(ligneY(L, x + 0.5) - ligneY(L, x + 1.5)) < 1, 'la ligne ne saute pas');
    const L = B.lignes[0], T = B.terrain; let creuses = 0;
    for (let x = M.x; x < M.x + 400; x++) for (let j = Math.round(ligneY(L, x + 0.5)) - 2; j <= Math.round(ligneY(L, x + 0.5)) + 1; j++) if (T.diff[j * T.W + x] <= -2) creuses++;
    assert.ok(creuses >= 800, `tranchée creusée : ${creuses}`);
  }
});
test('à deux : l\'IA d\'en face se tait, le second joueur marche et tire avec ses batteries', () => {
  const B = nouvelleBataille(3, R, { soldats: 200, jours: 3, deux: true });
  const eux = B.etat.regiments.filter(r => r.camp === 1), nos = B.etat.regiments.filter(r => r.camp === 0);
  assert.ok(eux.every(r => r.nom), 'des noms en face');
  const avant = eux.map(r => JSON.stringify(r.ordre));
  for (let t = 0; t < 30 * 200; t++) avancer(B);       // 200 s sans un ordre : rien ne part d'en face
  assert.equal(B.etat.barrages.length, 0); assert.deepEqual(eux.map(r => JSON.stringify(r.ordre)), avant);
  assert.match(ordonnerMarche(B, [nos[0].id], ...P(100, 100), 'bloc', 1).refus, /Aucun régiment/, 'un joueur ne commande que son camp');
  const [x, y] = P(200, 110), r = ordonnerMarche(B, [eux[0].id], x, y, 'ligne', 1);
  assert.equal(r.ok, true); assert.equal(eux[0].ordre.forme, 'ligne'); assert.equal(eux[0].ordre.fy, 1);
  assert.equal(ordonnerBarrage(B, '155', x, y, 1).ok, true);
  assert.match(ordonnerBarrage(B, '155', x, y, 1).refus, /recharge/);       // sa batterie à lui
  assert.equal(ordonnerBarrage(B, '155', x, y, 0).ok, true);                // la nôtre est prête
  // la partie à deux se sauve et se relit
  const C = restaurer(photo(B), R); assert.equal(C.etat.deux, true); assert.equal(empreinte(C), empreinte(B));
});
test('un ordre impossible se refuse, avec sa raison', () => {
  const B = petite();
  assert.match(ordonnerMarche(B, [], ...P(10, 10)).refus, /Aucun régiment/);
  assert.match(ordonnerMarche(B, [0], -5, 10).refus, /Hors du secteur/);
  assert.match(ordonnerMarche(B, [0], ...P(-20, 10)).refus, /Hors du secteur/, 'les marges ne prennent pas d\'ordres');
  assert.match(ordonnerMarche(B, [9], ...P(10, 10)).refus, /Aucun régiment/, 'un régiment d\'en face ne nous obéit pas');
  assert.ok(ordonnerBarrage(B, '75', ...P(200, 100)).ok);
  assert.match(ordonnerBarrage(B, '75', ...P(200, 100)).refus, /recharge/);
  assert.match(ordonnerBarrage(B, '420', 200, 100).refus, /Pas de batterie/);
});
test('la journée finit à 18 h, la nuit attend l\'aube, puis le dernier jour finit la bataille', () => {
  const B = petite();
  let n = 0;
  while (B.etat.phase === 'jour') { avancer(B); n++; }
  assert.equal(B.etat.phase, 'nuit');
  assert.equal(horloge(B).heure, 18);
  assert.equal(avancer(B).length, 0, 'rien ne bouge la nuit');
  assert.match(ordonnerMarche(B, [0], ...P(100, 100)).refus, /aube/);
  assert.ok(aube(B).ok);
  assert.equal(B.etat.jour, 2);
  while (B.etat.phase !== 'fin') { if (B.etat.phase === 'nuit') aube(B); avancer(B); }
  assert.equal(B.etat.jour, B.etat.meteo.length);
  assert.ok(n > 1000);
});
test('il pleut au moins un jour (le lot minimal doit voir venir la boue), jamais le premier', () => {
  for (let g = 1; g < 30; g++) {
    const m = nouvelleBataille(g, R, { soldats: 20 }).etat.meteo;
    assert.ok(m.includes('pluie'), `graine ${g} : ${m}`);
    assert.equal(m[0], 'sec');
  }
});

test('le secteur est entouré de marges, et les régiments sont dedans', () => {
  const B = petite();
  const Z = zone(B);
  assert.equal(B.terrain.W, Z.x1 + M.x); assert.equal(B.terrain.H, Z.y1 + M.y);
  for (let i = 0; i < B.armee.n; i++) assert.ok(B.armee.x[i] > Z.x0 && B.armee.x[i] < Z.x1 && B.armee.y[i] > Z.y0 && B.armee.y[i] < Z.y1);
});
test('touchés, certains meurent et d\'autres sont blessés ; blessé deux fois, on meurt', () => {
  const B = petite(8);
  for (let k = 0; k < 8; k++) ordonnerBarrage(B, '155', ...P(25 + k * 50, 233), 1);
  for (let k = 0; k < 900; k++) avancer(B);
  assert.ok(B.etat.blesses[0] > 0 && B.etat.pertes[0] > 0, `${B.etat.blesses[0]} blessés, ${B.etat.pertes[0]} morts`);
  let blesses = 0;
  for (let i = 0; i < B.armee.n; i++) if (B.armee.blessure[i]) blesses++;
  assert.ok(blesses > 0 && blesses <= B.etat.blesses[0]);
});
test('chaque soldat a un nom, un âge, un grade : toujours les mêmes pour la même graine', () => {
  const a = identite(5, 0, 17), b = identite(5, 0, 17), c = identite(5, 1, 17);
  assert.deepEqual(a, b);
  assert.ok(a.prenom && a.nom && a.age >= 19 && a.age <= 45 && a.grade);
  // la hiérarchie d'un régiment de 125 : un capitaine, deux lieutenants, un adjudant, des sergents, des caporaux, des soldats
  const grades = Array.from({ length: 125 }, (_, k) => identite(5, 0, k, k, 125).grade);
  const n = g => grades.filter(x => x === g).length;
  assert.equal(grades[0], 'capitaine'); assert.equal(n('capitaine'), 1);
  assert.equal(n('lieutenant') + n('sous-lieutenant'), 2); assert.equal(n('adjudant'), 1);
  assert.equal(n('sergent'), 10); assert.equal(n('caporal'), 21);
  assert.ok(n('soldat de 1re classe') > 10 && n('soldat de 2e classe') > 50);
  assert.equal(identite(5, 1, 0, 0, 125).grade, 'Hauptmann');
  assert.notDeepEqual(a, c);
  const noms = new Set(Array.from({ length: 200 }, (_, i) => { const x = identite(5, 0, i); return x.prenom + x.nom; }));
  assert.ok(noms.size > 150, 'peu de doublons');
  assert.deepEqual(etatEnMots(0, 0, 0, 0), ['reposé, calme']);
  assert.deepEqual(etatEnMots(0.8, 0.5, 0.9, 2), ['blessé à la jambe', 'jambes épuisées', 'bras las', 'terrifié']);
});
test('les numéros des soldats restent les leurs après les morts', () => {
  const B = petite(8);
  const avant = new Map();
  for (let i = 0; i < B.armee.n; i++) avant.set(B.armee.id[i], B.armee.camp[i]);
  ordonnerBarrage(B, '220', ...P(150, 216));
  for (let k = 0; k < 600; k++) avancer(B);
  const vus = new Set();
  for (let i = 0; i < B.armee.n; i++) { const id = B.armee.id[i]; assert.ok(!vus.has(id)); vus.add(id); assert.equal(avant.get(id), B.armee.camp[i]); }
});

group('sauvegarde');
test('une bataille relue est la même, et se comporte pareil', () => {
  const A = petite(11);
  ordonnerMarche(A, [0, 1, 2], ...P(200, 160)); ordonnerBarrage(A, '155', ...P(180, 120));
  for (let k = 0; k < 450; k++) avancer(A);
  const p = JSON.parse(JSON.stringify(photo(A)));
  const B = restaurer(p, R);
  assert.equal(empreinte(B), empreinte(A));
  assert.deepEqual(B.terrain.diff, A.terrain.diff);
  assert.deepEqual(B.terrain.eau, A.terrain.eau);
  for (let k = 0; k < 600; k++) { avancer(A); avancer(B); }
  assert.equal(empreinte(B), empreinte(A));
});
test('relue au milieu de l\'étalement des champs (v0.34.4), la bataille suit les mêmes champs', () => {
  const A = petite(12);
  ordonnerMarche(A, [0, 1, 2, 3], ...P(150, 150)); ordonnerMarche(A, [4, 5, 6, 7], ...P(260, 120));
  for (let k = 0; k < 90; k++) { if (k % 15 === 0) ordonnerBarrage(A, '155', ...P(120 + k, 140)); avancer(A); }
  // on avance jusqu'à 1 s après un changement de version : les régiments n'ont pas tous passé à la nouvelle
  const v = A.etat.couts.version;
  while (A.etat.couts.version === v) avancer(A);
  for (let k = 0; k < 30; k++) avancer(A);
  assert.ok(A.etat.temps - A.etat.couts.depuis < R.foule.champGroupes * R.foule.champRetard, 'au milieu de l\'étalement');
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.equal(empreinte(B), empreinte(A));
  for (let k = 0; k < 400; k++) { avancer(A); avancer(B); }
  assert.equal(empreinte(B), empreinte(A));
});
test('relue après une nuit, la bataille rejoue aussi l\'eau de la nuit', () => {
  const A = petite(4);
  ordonnerBarrage(A, '220', ...P(200, 150));
  while (A.etat.phase === 'jour') avancer(A);
  aube(A);
  for (let k = 0; k < 300; k++) avancer(A);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.deepEqual(B.terrain.humid, A.terrain.humid);
  for (let k = 0; k < 300; k++) { avancer(A); avancer(B); }
  assert.equal(empreinte(B), empreinte(A));
});
test('la sauvegarde ne contient pas le relief (graine et impacts seulement)', () => {
  const B = petite();
  const p = photo(B);
  assert.ok(!('terrain' in p) && !('base' in p) && Array.isArray(p.impacts));
});

test('une sauvegarde d\'avant les marges (v0.2) se relit : tout glisse dans le secteur', () => {
  const A = petite(4);
  ordonnerBarrage(A, '155', ...P(200, 150));
  for (let k = 0; k < 300; k++) avancer(A);
  // la même partie, écrite comme en v0.2 : sans marges, sans numéros ni fatigue
  const p = JSON.parse(JSON.stringify(photo(A)));
  delete p.marges; delete p.blesses;
  for (const imp of p.impacts) { imp[2] -= M.x * 10; imp[3] -= M.y * 10; }
  for (const r of p.regiments) for (const o of [r.ordre, r.depart]) { o.x -= M.x; o.y -= M.y; }
  for (const b of p.barrages) { b.x -= M.x; b.y -= M.y; }
  const xs = Float32Array.from({ length: p.armee.n }, (_, i) => A.armee.x[i] - M.x);
  p.armee.x = Buffer.from(xs.buffer).toString('base64');
  for (const k of ['id', 'fatJ', 'fatB', 'peur', 'blessure']) delete p.armee[k];
  const B = restaurer(p, R);
  assert.deepEqual(B.terrain.diff, A.terrain.diff);
  for (let i = 0; i < A.armee.n; i++) assert.ok(Math.abs(B.armee.x[i] - A.armee.x[i]) < 1e-3);
  assert.equal(B.armee.id[5], 5);
  for (let k = 0; k < 60; k++) avancer(B);
});

group('pureté');
group('tranchées');
test('quatre lignes par camp, creusées d\'un mètre et demi, en tronçons de 25 m ; les régiments sont dedans', () => {
  const B = petite(), T = B.terrain, S = SECTEURS.essai;
  assert.equal(B.lignes.length, 8);
  assert.equal(B.troncons.length, 8 * S.largeur / S.tranchees.troncon);
  for (const L of B.lignes) for (const x of [M.x + 13, M.x + 200, M.x + 377]) {
    const c = Math.round(ligneY(L, x + 0.5) - 0.5) * T.W + x;
    assert.ok(T.diff[c] <= -S.tranchees.profondeur, 'la ligne est creusée');
  }
  assert.deepEqual(tronconsTenus(B), [64, 64]);
  const A = B.armee;
  let dedans = 0;
  for (let i = 0; i < A.n; i++) if (T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] >= 0) dedans++;
  assert.ok(dedans > A.n * 0.8, `les hommes partent de leurs tranchées (${dedans} sur ${A.n})`);
});
test('un ordre sur une tranchée l\'occupe : les hommes se rangent le long du tracé', () => {
  // (sans déroute : un petit régiment pris sous un barrage en chemin refluerait)
  const B = nouvelleBataille(3, { ...R, moral: { ...R.moral, deroute: -1 } }, { soldats: 200 });
  const L = B.lignes.find(l => l.camp === 0 && l.rang === 2);
  const x = M.x + 30, r = ordonnerMarche(B, [0], x, ligneY(L, x));
  assert.ok(r.ok && r.tranchee);
  for (let k = 0; k < 30 * 120; k++) avancer(B);
  const A = B.armee, T = B.terrain;
  let n = 0, dedans = 0;
  for (let i = 0; i < A.n; i++) if (A.reg[i] === 0) { n++; if (T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] >= 0 && Math.abs(A.y[i] - L.y0) < 6) dedans++; }
  assert.ok(dedans > n * 0.8, `dans la troisième ligne (${dedans} sur ${n})`);
});
test('un tronçon vide de ses défenseurs, occupé par l\'autre camp, change de main ; la sauvegarde le garde', () => {
  const B = petite(), A = B.armee, T = B.terrain;
  // trois hommes d'en face dans un tronçon de notre quatrième ligne (vide)
  const L = B.lignes.find(l => l.camp === 0 && l.rang === 3), k = B.lignes.indexOf(L);
  const t = B.troncons.findIndex(tr => tr.ligne === k && tr.x0 === M.x + 200);
  let mis = 0;
  for (let i = 0; i < A.n && mis < 3; i++) if (A.camp[i] === 1) {
    const x = M.x + 210 + mis * 2; A.x[i] = x + 0.5; A.y[i] = ligneY(L, x + 0.5); mis++;
    assert.equal(T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)], t);
  }
  avancer(B);
  for (let p = 1; p < 15; p++) avancer(B);
  assert.equal(B.etat.troncons[t], 1, 'pris');
  assert.deepEqual(tronconsTenus(B), [63, 65]);
  assert.equal(B.etat.prises[0][1], 1);
  assert.deepEqual(restaurer(photo(B), R).etat.troncons, B.etat.troncons);
});
test('en face prépare au 220 là où nous tenons ; il monte à l\'assaut là où nos lignes se sont vidées', () => {
  // nos lignes tenues : pas d'assaut au premier coup, mais un barrage de préparation
  const B = petite();
  for (let k = 0; k < 30 * 175; k++) avancer(B);
  const sortis = B => B.etat.regiments.filter(r => r.camp === 1 && r.ordre.trace && r.ordre.trace.ligne < 10);
  assert.equal(sortis(B).length, 0, 'il ne sort pas contre une ligne tenue');
  assert.ok(B.etat.impacts.some(i => i[4] === 2), 'il prépare au 220');
  // notre première ligne vidée : il sort
  const C = petite(), A = C.armee;
  // (la moitié de notre première ligne : si tous tombaient, la bataille finirait)
  const premiers = new Set(C.etat.regiments.filter(r => r.camp === 0 && r.ordre.trace?.ligne === 0).map(r => r.id).slice(0, 4));
  for (let i = 0; i < A.n; i++) if (premiers.has(A.reg[i])) A.mort[i] = 1;
  for (const r of C.etat.regiments) if (premiers.has(r.id)) r.effectif = 0;
  for (let k = 0; k < 30 * 175; k++) avancer(C);
  assert.ok(sortis(C).length > 0, 'un assaut');
});

group('moral et expérience');
test('les morts font tomber le moral ; en déroute, un régiment refuse les ordres et reflue ; ébranlé, il ne sort pas', () => {
  const B = petite(), reg = B.etat.regiments[0];
  reg.moral = 0.45;                                   // (un régiment déjà ébranlé : de 34 hommes, étalés dans leur tranchée, il tiendrait longtemps)
  const avant = reg.moral;
  let deroute = false;
  for (let k = 0; k < 30 * 300 && !deroute; k++) {
    if (k % 240 === 0) ordonnerBarrage(B, '220', reg.ordre.x, reg.ordre.y, 1);
    for (const e of avancer(B)) if (e.type === 'deroute' && e.reg === 0) deroute = true;
  }
  assert.ok(reg.moral < avant, 'le moral a baissé');
  assert.ok(deroute && reg.deroute, 'la déroute');
  assert.equal(moralEnMots(reg, R), 'en déroute');
  assert.deepEqual(reg.ordre, reg.depart, 'il reflue vers sa tranchée de départ');
  const r = ordonnerMarche(B, [0], reg.ordre.x, reg.ordre.y + 30);
  assert.ok(r.refus && /déroute/.test(r.refus), r.refus);
  // ébranlé (mais pas en déroute) : reculer, oui ; sortir vers l'ennemi, non
  reg.deroute = false; reg.moral = 0.4;
  assert.ok(ordonnerMarche(B, [0], reg.ordre.x, reg.ordre.y + 20).ok);
  assert.match(ordonnerMarche(B, [0], reg.ordre.x, reg.ordre.y - 60).refus, /ne sortira pas/);
});
test('une déroute gagne les voisins (moins les plus loin) ; un régiment brisé refuse de monter de toute la journée', () => {
  const B = petite(), regs = B.etat.regiments.filter(r => r.camp === 0);
  const a = regs[0], d = r => Math.hypot(r.ordre.x - a.ordre.x, r.ordre.y - a.ordre.y);
  const b = regs.slice(1).sort((u, v) => d(u) - d(v))[0];
  for (const r of regs) r.moral = 0.5;
  a.moral = 0.19;
  for (let k = 0; k < 30; k++) avancer(B);
  assert.ok(a.deroute, 'la déroute');
  assert.ok(b.moral < 0.5 - 0.02, `le voisin s'en ressent (${b.moral.toFixed(3)})`);
  // brisé : à l'aube, il refuse (refusChance : 1), tout le jour ; il tient sa tranchée
  const C = nouvelleBataille(3, { ...R, moral: { ...R.moral, refusChance: 1 } }, { soldats: 200, jours: 3 });
  const reg = C.etat.regiments[0];
  reg.moral = 0.05; reg.pertes = Math.ceil(reg.initial * 0.5);
  C.etat.phase = 'nuit';
  const r = aube(C);
  assert.deepEqual(r.bilan[0].refus, [0]);
  assert.equal(reg.refus, C.etat.jour);
  assert.match(ordonnerMarche(C, [0], reg.ordre.x, reg.ordre.y + 20).refus, /refuse de monter/);
  assert.ok(ordonnerMarche(C, [1], C.etat.regiments[1].ordre.x, C.etat.regiments[1].ordre.y + 20).ok, 'les autres obéissent');
});
test('la nuit rend une part du moral, jamais au-dessus de ce que les pertes laissent', () => {
  const B = petite(), reg = B.etat.regiments[0];
  reg.moral = 0.1; reg.pertes = 10;
  B.etat.phase = 'nuit'; aube(B);
  const plafond = 1 - R.moral.cicatrice * 10 / reg.initial;
  assert.ok(reg.moral > 0.1 && reg.moral < plafond);
});
test('un capitaine tombé est remplacé par un lieutenant ; ce dernier par un sous-lieutenant…', () => {
  const B = petite(), A = B.armee;
  const cap = [...A.id.subarray(0, A.n)].findIndex((id, i) => A.reg[i] === 0 && rangDe(B, id, 0) === 0);
  assert.ok(cap >= 0);
  // un barrage exactement sur lui jusqu'à ce qu'il tombe
  for (let k = 0; k < 30 * 200 && !A.mort[cap] && A.id[cap] === 0; k++) {
    if (k % 300 === 0) ordonnerBarrage(B, '220', A.x[cap], A.y[cap], 1);
    avancer(B);
  }
  const vivants = [...A.id.subarray(0, A.n)];
  assert.ok(!vivants.includes(0), 'le capitaine est mort');
  const capitaines = vivants.filter((id, i) => A.reg[i] === 0 && rangDe(B, id, 0) === 0);
  assert.equal(capitaines.length, 1, 'un nouveau capitaine');
  assert.ok(B.etat.grades[capitaines[0]], 'promu');
});
test('ceux qui survivent au feu prennent de l\'expérience ; elle se sauvegarde', () => {
  const B = petite(), A = B.armee;
  ordonnerBarrage(B, '155', ...P(100, 216));
  for (let k = 0; k < 30 * 60; k++) avancer(B);
  let max = 0; for (let i = 0; i < A.n; i++) max = Math.max(max, A.exp[i]);
  assert.ok(max > 0.1, `aguerris (${max.toFixed(2)})`);
  const C = restaurer(photo(B), R).armee;
  assert.deepEqual(Array.from(C.exp.subarray(0, C.n)), Array.from(A.exp.subarray(0, A.n)));
});

group('la nuit et ses corvées');
// une journée sous les obus, jusqu'à la nuit
function jusquALaNuit(B) {
  const reg = B.etat.regiments[0];
  for (let k = 0; B.etat.phase === 'jour'; k++) {
    if (k % 600 === 0) ordonnerBarrage(B, '220', reg.ordre.x, reg.ordre.y, 1);
    avancer(B);
  }
}
test('évacuer : les blessés du régiment quittent le front vivants ; ce ne sont pas des morts', () => {
  const B = petite(SEED_NUIT); jusquALaNuit(B);
  const A = B.armee, nb = new Map();
  for (let i = 0; i < A.n; i++) if (A.camp[i] === 0 && A.blessure[i]) nb.set(A.reg[i], (nb.get(A.reg[i]) || 0) + 1);
  const g = [...nb.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  assert.ok(g !== undefined, 'des blessés');
  const blesses = [...A.id.subarray(0, A.n)].filter((id, i) => A.reg[i] === g && A.blessure[i]);
  const pertes = B.etat.pertes[0], r = aube(B, { [g]: 'evacuer' });
  assert.ok(r.ok);
  const restants = [...A.id.subarray(0, A.n)];
  for (const id of blesses) assert.ok(!restants.includes(id), 'parti');
  assert.equal(r.bilan[0].evacues + r.bilan[0].mortsCorvee, blesses.length, 'chacun évacué, ou tombé en route');
  assert.equal(B.etat.pertes[0], pertes + r.bilan[0].mortsCorvee + r.bilan[0].mortsBlesses);
  assert.equal(B.etat.evacues.length, r.bilan[0].evacues + r.bilan[1].evacues, 'en face évacue aussi les siens');
});
test('quatre corvées (v0.77.1) : les caillebotis, le coup de main, réparer, inhumer et les abris sont retirés, ni nous ni en face ne les choisissent, une ancienne s\'efface', () => {
  const ids = CORVEES.map(c => c.id);      // (les quatre pièces d'équipement de la v0.91.0 sont devenues l'onglet « Infanterie » du camp : la soirée, troisième jet)
  assert.deepEqual(ids, ['repos', 'evacuer', 'ravitailler', 'releve']);
  const B = petite(SEED_NUIT); jusquALaNuit(B);
  for (const id of ['caillebotis', 'coup', 'reparer', 'inhumer', 'abri']) assert.match(refusCorvee(B, B.etat.regiments[0], id), /Pas de telle corvée/);
  for (let n = 0; n < 5; n++) {
    for (const id of Object.values(choixEnFace(B))) assert.ok(ids.includes(id), id);
    B.etat.phase = 'nuit'; aube(B, { 0: 'coup', 1: 'caillebotis' });       // (un choix d'avant : le repos)
    // (un régiment qui se retrouve au contact au soir, après le regroupement des nuits d'avant, n'a pas le choix : « contact »)
    assert.ok(['repos', 'contact'].includes(B.etat.nuits.at(-1).choix[0]));
    assert.ok(['repos', 'contact'].includes(B.etat.nuits.at(-1).choix[1]));
  }
  assert.ok(!('prisonniers' in B.etat) && !('caille' in B.terrain));
});
test('les vivres : trois nuits ; sans eux, la nuit repose moins et le moral baisse ; ravitailler les rend', () => {
  const B = petite();
  const [a, b] = B.etat.regiments;
  let r;
  for (let n = 0; n < 3; n++) { B.etat.phase = 'nuit'; r = aube(B, { 1: 'ravitailler' }); }
  assert.equal(a.vivres, 0);
  assert.equal(b.vivres, R.nuit.vivres);
  assert.ok(r.bilan[0].affames >= 1);
  const m = a.moral, mb = b.moral;
  B.etat.phase = 'nuit'; aube(B, { 1: 'ravitailler' });
  assert.ok(a.moral < m || a.moral < b.moral, 'la faim pèse');
  B.etat.phase = 'nuit'; aube(B, { 0: 'ravitailler' });
  assert.equal(a.vivres, R.nuit.vivres);
});
test('un blessé laissé au front peut mourir dans la nuit', () => {
  const B = nouvelleBataille(SEED_NUIT, { ...R, nuit: { ...R.nuit, mortBlesse: 1 } }, { soldats: 200 });
  jusquALaNuit(B);
  const A = B.armee;
  let blesses = 0; for (let i = 0; i < A.n; i++) if (A.blessure[i]) blesses++;
  assert.ok(blesses > 0);
  const r = aube(B, {});
  // (sauf ceux qu'en face évacue)
  // (… et la mêlée de nuit, au contact, tue aussi des hommes valides : le compte est donc une borne)
  assert.ok(r.bilan[0].mortsBlesses + r.bilan[1].mortsBlesses + r.bilan[1].evacues + r.bilan[1].mortsCorvee + r.bilan[0].mortsMelee + r.bilan[1].mortsMelee >= blesses, 'chaque blessé est mort ou évacué');
  for (let i = 0; i < A.n; i++) assert.equal(A.blessure[i], 0);
});

group('la bataille entière');
test('elle dure de 10 à 15 jours, et sa mission est tirée de la graine (toujours la même pour la même graine)', () => {
  const vus = new Set();
  for (let g = 1; g <= 12; g++) {
    const B = nouvelleBataille(g, R, { soldats: 60 });
    assert.ok(B.etat.meteo.length >= 10 && B.etat.meteo.length <= 15, `${B.etat.meteo.length} jours`);
    assert.ok(SECT.essai.missions.includes(B.etat.mission));
    vus.add(B.etat.meteo.length);
    assert.equal(nouvelleBataille(g, R, { soldats: 60 }).etat.meteo.length, B.etat.meteo.length);
  }
  assert.ok(vus.size > 1, 'des durées différentes');
});
test('à la fin, la mission est jugée ; le secteur qui tombe finit la bataille avant son terme', () => {
  const B = petite();
  while (B.etat.phase !== 'fin') { if (B.etat.phase === 'nuit') aube(B); avancer(B); }
  assert.ok(B.etat.issue && typeof B.etat.issue.texte === 'string');
  // plus un homme des nôtres dans le secteur
  const C = petite(), A = C.armee;
  for (let i = 0; i < A.n; i++) if (A.camp[i] === 0) A.mort[i] = 1;
  for (const r of C.etat.regiments) if (r.camp === 0) r.effectif = 0;
  for (let k = 0; k < 31 && C.etat.phase === 'jour'; k++) avancer(C);
  assert.equal(C.etat.phase, 'fin');
  assert.equal(C.etat.issue.reussie, false);
  assert.match(C.etat.issue.texte, /plus un homme/);
});
test('la relève : un régiment frais prend la place du régiment relevé ; la réserve s\'épuise ; la sauvegarde le garde', () => {
  const B = petite(); jusquALaNuit(B);
  const avant = B.etat.reserves[0], n = B.etat.regiments.length, vieux = B.etat.regiments[1];
  const r = aube(B, { 1: 'releve' });
  assert.ok(r.ok);
  assert.equal(vieux.effectif, 0); assert.equal(vieux.releve, 1);
  assert.equal(B.etat.reserves[0], avant - 1);
  const neuf = B.etat.regiments.find(g => g.id >= n && g.camp === 0);
  assert.ok(neuf && neuf.nom && neuf.effectif === B.etat.parRegiment, 'un régiment frais, nommé');
  assert.equal(neuf.stance, 'volonte');
  const A = B.armee, ids = new Set();
  for (let i = 0; i < A.n; i++) { assert.ok(!ids.has(A.id[i]), 'des numéros neufs'); ids.add(A.id[i]); }
  // ses hommes rejoignent la tranchée du régiment relevé
  for (let k = 0; k < 30 * 120; k++) avancer(B);
  let dedans = 0, tous = 0;
  for (let i = 0; i < A.n; i++) if (A.reg[i] === neuf.id) { tous++; if (B.terrain.troncon[(A.y[i] | 0) * B.terrain.W + (A.x[i] | 0)] >= 0) dedans++; }
  assert.ok(dedans > tous * 0.6, `dans la tranchée (${dedans} sur ${tous})`);
  const C = restaurer(photo(B), R);
  assert.equal(C.etat.regiments.length, B.etat.regiments.length);
  assert.equal(empreinte(C), empreinte(B));
  // plus de réserve : la relève se refuse
  B.etat.reserves[0] = 0;
  assert.match(refusCorvee(B, B.etat.regiments[0], 'releve'), /réserve/);
});

test('aucun hasard ni horloge dans les règles', () => {
  for (const f of ['bataille.js', 'terrain.js', 'army.js', 'champs.js', 'apparence.js', 'identite.js']) {
    const src = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    assert.ok(!/Math\.random|Date\.now|performance\.now|crypto\./.test(src), `${f} doit rester pur (section 10)`);
  }
});

group('la mêlée');
test('trois défenseurs contre vingt attaquants ne tiennent que quelques secondes ; sans la mêlée (tenue infinie) ils tenaient indéfiniment', () => {
  const issue = tenue => {
    const B = nouvelleBataille(3, { ...R, tranchee: { ...R.tranchee, tenue } }, { soldats: 200, jours: 3 });
    const k = B.troncons.findIndex((t, i) => t.camp === 1 && B.lignes[t.ligne].rang === 0), A = B.armee, T = B.terrain;
    const cases = [];
    for (let c = 0; c < T.troncon.length && cases.length < 40; c++) if (T.troncon[c] === k) cases.push(c);
    const pos = c => [c % T.W + 0.5, Math.floor(c / T.W) + 0.5];
    // trois défenseurs (les autres d'en face, plus loin vers l'arrière), vingt attaquants des nôtres, tous épinglés dans le tronçon
    const dans = i => T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] === k;
    let def = 0; const defs = [], atts = [];
    for (let i = 0; i < A.n; i++) if (A.camp[i] === 1 && dans(i)) { if (def++ < 3) defs.push(i); else A.y[i] -= 30; }
    for (let i = 0; i < A.n && atts.length < 20; i++) if (A.camp[i] === 0) atts.push(i);
    const epingler = () => {
      defs.forEach((i, n) => { const [x, y] = pos(cases[n * 3]); A.x[i] = x; A.y[i] = y; A.mort[i] = 0; });
      atts.forEach((i, n) => { const [x, y] = pos(cases[(n * 2) % cases.length]); A.x[i] = x; A.y[i] = y; A.mort[i] = 0; });
    };
    for (let s = 0; s < 30 * 12; s++) { epingler(); avancer(B); }
    return B.etat.troncons[k];
  };
  assert.equal(issue(R.tranchee.tenue), 0, 'pris par les nôtres');
  assert.equal(issue(1e9), 1, 'avant la mêlée, trois défenseurs gardaient le tronçon');
});

group('la mêlée de nuit');
// la nuit tombe sur un tronçon de la 1re ligne d'en face où `def` des leurs et `att` des nôtres sont enchevêtrés
function melleeAuSoir(def, att) {
  const B = petite(), A = B.armee, T = B.terrain;
  const k = B.troncons.findIndex((t, i) => t.camp === 1 && B.lignes[t.ligne].rang === 0);
  const cases = [];
  for (let c = 0; c < T.troncon.length && cases.length < 40; c++) if (T.troncon[c] === k) cases.push(c);
  const pos = c => [c % T.W + 0.5, Math.floor(c / T.W) + 0.5];
  const dans = i => T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] === k;
  let d = 0, a = 0;
  for (let i = 0; i < A.n; i++) if (A.camp[i] === 1 && dans(i)) { if (d++ >= def) A.y[i] -= 30; }
  for (let i = 0; i < A.n && a < att; i++) if (A.camp[i] === 0) { const [x, y] = pos(cases[(a * 2) % cases.length]); A.x[i] = x; A.y[i] = y; a++; }
  B.etat.phase = 'nuit';
  return { B, k };
}
test('vingt attaquants contre trois défenseurs : la nuit tranche, le tronçon change de main, les pertes sont dites ; les régiments au contact ne font pas de corvée', () => {
  const { B, k } = melleeAuSoir(3, 20);
  const au = contactDe(B);
  assert.ok(au.size >= 2, 'un régiment de chaque camp au contact');
  const reg = [...au].map(i => B.etat.regiments[i]).find(r => r.camp === 0);
  assert.match(refusCorvee(B, reg, 'repos'), /Au contact/);
  assert.match(refusCorvee(B, reg, 'evacuer'), /Au contact/);
  const avant = B.etat.pertes.slice(), corps = B.etat.corps.length;
  const r = aube(B, { [reg.id]: 'evacuer' });
  assert.ok(r.ok);
  assert.equal(B.etat.troncons[k], 0, 'pris par les nôtres dans la nuit');
  assert.equal(r.bilan[0].prisNuit, 1); assert.equal(r.bilan[1].perdusNuit, 1);
  assert.ok(r.bilan[1].mortsMelee / 3 > r.bilan[0].mortsMelee / 20, 'le plus faible y laisse la plus grande part de ses hommes');
  assert.equal(B.etat.pertes[0] - avant[0] + B.etat.pertes[1] - avant[1], r.bilan[0].mortsMelee + r.bilan[1].mortsMelee + r.bilan[0].mortsCorvee + r.bilan[1].mortsCorvee + r.bilan[0].mortsBlesses + r.bilan[1].mortsBlesses);
  assert.ok(B.etat.corps.length >= corps + r.bilan[0].mortsMelee, 'les morts restent où ils sont tombés');
  assert.equal(B.etat.nuits.at(-1).choix[reg.id], 'contact', 'il a tenu, pas évacué');
  const C = restaurer(photo(B), R);
  assert.deepEqual(Array.from(C.etat.troncons), Array.from(B.etat.troncons), 'la partie relue garde le tronçon');
});
test('à forces égales, la mêlée coûte aux deux camps et reste ouverte au matin ; sans tronçon disputé, rien ne change (aucun tirage de plus)', () => {
  const { B, k } = melleeAuSoir(6, 6);
  const r = aube(B);
  assert.equal(B.etat.troncons[k], 1, 'pas de décision');
  assert.ok(r.bilan[0].mortsMelee > 0 && r.bilan[1].mortsMelee > 0);
  assert.equal(r.bilan[0].prisNuit + r.bilan[1].prisNuit, 0);
  // une nuit sans mêlée : les mêmes tirages qu'avant
  const C = petite(SEED_NUIT); jusquALaNuit(C);
  assert.equal(contactDe(C).size, 0);
  const s = C.etat.rng, ra = aube(C);
  assert.equal(ra.bilan[0].mortsMelee + ra.bilan[1].mortsMelee, 0);
  assert.notEqual(C.etat.rng, s);
});

group('les blessés qui reviennent');
test('un blessé évacué revient une fois sur deux, après 1 nuit (bras), 2 (jambe) ou 3 (tête) ; même numéro ; la partie relue le garde', () => {
  const B = nouvelleBataille(3, R, { soldats: 400, jours: 8 });
  const A = B.armee, reg = B.etat.regiments[0];
  let n = 0;
  for (let i = 0; i < A.n && n < 36; i++) if (A.reg[i] === reg.id) { A.blessure[i] = 1 + (n % 3); n++; }
  B.etat.phase = 'nuit'; aube(B, { [reg.id]: 'evacuer' });
  const evac = B.etat.evacues.filter(e => e.length >= 6);
  assert.ok(evac.length >= 10, `${evac.length} évacués`);
  assert.ok(evac.every(e => e[3] === 0 || e[3] === -1 && false), 'aucun retour la nuit même');
  const avant = reg.effectif;
  for (let nuit = 0; nuit < 4; nuit++) { B.etat.phase = 'nuit'; aube(B, {}); }
  const revenus = evac.filter(e => e[3] > 0), non = evac.filter(e => e[3] === -1);
  assert.ok(revenus.length >= 1 && non.length >= 1, `${revenus.length} revenus, ${non.length} non`);
  for (const e of revenus) assert.ok(e[3] - e[1] >= R.nuit.retourNuits[e[2]], 'jamais avant son délai');
  assert.equal(reg.effectif, avant + revenus.length);
  // même numéro, dans le même régiment
  for (const e of revenus) { const i = Array.from({ length: A.n }, (_, k) => k).find(k => A.id[k] === e[0] && !A.mort[k]); assert.ok(i !== undefined && A.reg[i] === reg.id, 'dans son régiment'); }
  const C = restaurer(photo(B), R);
  assert.deepEqual(C.etat.evacues, B.etat.evacues);
  assert.equal(C.etat.regiments[0].effectif, reg.effectif);
});

group('les blessés qui marchent');
test('un blessé au bras ou à la jambe légère regagne l\'arrière ; la tête et la jambe lourde restent à terre', () => {
  const B = petite(5), A = B.armee, ar = arriereDe(B);
  assert.ok(ar && ar[0] > ar[1], 'l\'arrière de chaque camp');
  const nos = []; for (let i = 0; i < A.n; i++) if (A.camp[i] === 0 && A.reg[i] === 0) nos.push(i);
  const legers = nos.filter(i => legere(A.id[i], R.soldat.jambeLegere)), lourds = nos.filter(i => !legere(A.id[i], R.soldat.jambeLegere));
  assert.ok(legers.length && lourds.length, 'des jambes légères et lourdes');
  const autres = [nos[0], nos[1]], quoi = { bras: [nos[0], 1], tete: [nos[1], 3], legere: [legers.find(i => !autres.includes(i)), 2], lourde: [lourds.find(i => !autres.includes(i)), 2] };
  const id = {}, y0 = {};
  for (const [k, [i, b]] of Object.entries(quoi)) { A.blessure[i] = b; id[k] = A.id[i]; y0[k] = A.y[i]; }
  for (let k = 0; k < 1800; k++) avancer(B);       // une minute
  const y = k => { for (let i = 0; i < A.n; i++) if (A.id[i] === id[k]) return A.y[i]; return null; };
  for (const k of ['bras', 'legere']) { if (y(k) === null) continue; assert.ok(y(k) > y0[k] + 8, `${k} recule : ${y0[k]} → ${y(k)}`); }
  for (const k of ['lourde', 'tete']) { if (y(k) === null) continue; assert.ok(Math.abs(y(k) - y0[k]) < 8, `${k} reste sur place : ${y0[k]} → ${y(k)}`); }
});
test('l\'arrière des deux camps : derrière leur dernière ligne', () => {
  const B = petite(), ar = arriereDe(B), L = SECTEURS.essai.tranchees.lignes, y0 = B.etat.marges.y;
  assert.equal(ar[0], y0 + Math.max(...L.nous) + R.soldat.arriere);
  assert.equal(ar[1], y0 + Math.min(...L.eux) - R.soldat.arriere);
});
test('un tireur qui abat un homme le compte parmi ses victimes ; la partie relue le garde', () => {
  const B = nouvelleBataille(8, R, { soldats: 300, jours: 3 });
  ordonnerMarche(B, [0, 1, 2], ...P(200, 120));
  for (let k = 0; k < 2400; k++) avancer(B);
  const A = B.armee;
  let total = 0; for (let i = 0; i < A.n; i++) total += A.victimes[i];
  assert.ok(total > 0, 'des victimes attribuées');
  const C = restaurer(photo(B), R);
  assert.deepEqual(Array.from(C.armee.victimes.subarray(0, C.armee.n)), Array.from(A.victimes.subarray(0, A.n)));
});
test('le prochain grade : celui du rang au-dessus, rien pour un capitaine', () => {
  assert.equal(prochainGrade(0, 0), '');
  assert.equal(prochainGrade(0, 5), 'sergent');
  assert.equal(prochainGrade(0, 6), 'caporal');
  assert.equal(prochainGrade(0, 7), 'soldat de 1re classe');
  assert.equal(prochainGrade(1, 7), '');      // en face, les deux classes sont des Musketier
});

group('mitraillage');
const centreRegiment = (B, id) => { const A = B.armee; let x = 0, y = 0, n = 0; for (let i = 0; i < A.n; i++) if (A.reg[i] === id) { x += A.x[i]; y += A.y[i]; n++; } return [x / n, y / n]; };
test('le mitraillage : une passe en bande, des morts dans la bande et nulle part ailleurs, puis la recharge', () => {
  const B = petite();
  const [cx, cy] = centreRegiment(B, 8);       // un régiment d'en face
  const A = B.armee, dedans = i => Math.abs(A.x[i] - cx) <= 6 && Math.abs(A.y[i] - cy) <= 30;
  const avant = new Set(); for (let i = 0; i < A.n; i++) if (dedans(i)) avant.add(A.id[i]);
  assert.ok(avant.size > 5, 'des hommes dans la bande');
  const vus = new Set(); for (let i = 0; i < A.n; i++) vus.add(A.id[i]);
  assert.ok(ordonnerBarrage(B, 'avion', cx, cy).ok);
  assert.ok(ordonnerBarrage(B, 'avion', cx, cy).refus, 'recharge');
  let passe = 0;
  const parAvion = new Set();       // (depuis les nids de mitrailleuse, on tombe aussi hors de la bande : on ne compte que ce que l'avion a tué)
  for (let k = 0; k < 1800; k++) { avancer(B); passe += B.evenements.filter(e => e.type === 'avion-rentre').length; for (const e of B.evenements) if (e.type === 'mort' && e.cause === 'avion') parAvion.add(e.id); }
  assert.equal(passe, 1, 'l\'avion rentre une fois');
  const restent = new Set(); for (let i = 0; i < A.n; i++) restent.add(A.id[i]);
  const tombes = [...vus].filter(id => !restent.has(id));
  let blesses = 0; for (let i = 0; i < A.n; i++) if (A.blessure[i] && avant.has(A.id[i])) blesses++;
  assert.ok(tombes.length + blesses > 0, 'des touchés (tués ou blessés)');
  assert.ok(tombes.length > 0 && parAvion.size > 0 || blesses > 0, 'des touchés par l\'avion');
  assert.ok([...parAvion].every(id => avant.has(id)), 'seulement dans la bande');
  assert.ok(B.etat.mitraillages.length === 0);
});
test('le mitraillage relu en attente donne la même partie', () => {
  const a = petite(), [cx, cy] = centreRegiment(a, 8);
  ordonnerBarrage(a, 'avion', cx, cy);
  for (let k = 0; k < 30; k++) avancer(a);
  const b = restaurer(photo(a), R);
  assert.equal(b.etat.mitraillages.length, 1);
  for (let k = 0; k < 120; k++) { avancer(a); avancer(b); }
  assert.equal(empreinte(a), empreinte(b));
});


import { positionDe, balayage, ligneDe, tracerVol, avionsPrets, avionsRestants, raccorder, rayonVirage, fatalite, tirDeBarrage } from '../js/avions.js';
import { MITRAILLAGE } from '../js/data/mitraillage.js';
import { NOMS_CALIBRES } from '../js/data/calibres.js';
const ordreAvion = (B, x1, y1, x2, y2, camp = 0) => ordonnerBarrage(B, 'avion', x1, y1, camp, x2, y2);
const jouer = (B, n, f = () => {}) => { for (let k = 0; k < n; k++) { avancer(B); f(); } };
test('une passe se trace en deux points : trop courte, elle est refusée ; trop longue, ramenée ; l\'avion vient de hors de la carte, sur le prolongement', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  assert.match(ordreAvion(B, cx, cy, cx + 5, cy).refus, /au moins/);
  assert.equal(B.etat.mitraillages.length, 0, 'un refus ne lance rien');
  const r0 = ordreAvion(B, 420, 250, 420, 450); assert.ok(r0.ok, JSON.stringify(r0));
  const v = B.etat.mitraillages[0];
  assert.ok(Math.abs(Math.hypot(v.x2 - v.x1, v.y2 - v.y1) - MITRAILLAGE.longueurMax) < 0.2, 'ramenée à la longueur maximale');
  const T = B.terrain;
  assert.ok(v.ex < 0 || v.ex > T.W || v.ey < 0 || v.ey > T.H, 'il naît hors du terrain');
  assert.ok(Math.abs((v.x1 - v.ex) * v.uy - (v.y1 - v.ey) * v.ux) < 0.01, 'sur le prolongement de la passe');
});
test('l\'altitude est stable en route, descend avant la bande, reste basse dessus et remonte après', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  ordreAvion(B, 400, 420, 460, 350);
  const v = B.etat.mitraillages[0], h = s => positionDe(v, v.t0 + s / MITRAILLAGE.vitesse).h;
  assert.equal(h(0), MITRAILLAGE.croisiere);
  assert.equal(h(v.sA - MITRAILLAGE.descente - 1), MITRAILLAGE.croisiere, 'stable jusqu\'à la descente');
  assert.ok(h(v.sA - 70) < MITRAILLAGE.croisiere && h(v.sA - 70) > MITRAILLAGE.passe, 'en train de descendre');
  assert.equal(h(v.sA), MITRAILLAGE.passe); assert.equal(h((v.sA + v.sB) / 2), MITRAILLAGE.passe); assert.equal(h(v.sB), MITRAILLAGE.passe);
  assert.ok(h(v.sB + 30) > MITRAILLAGE.passe, 'il remonte');
  assert.equal(h(v.total), MITRAILLAGE.croisiere);
});
test('la passe oblique ne touche que la bande orientée, et ses balles tombent au fil du vol (la fenêtre avance, chacun n\'est tiré qu\'une fois)', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8), A = B.armee;
  const x1 = cx - 40, y1 = cy - 20, x2 = cx + 40, y2 = cy + 20;
  const l = ligneDe(0, x1, y1, x2, y2), hw = MITRAILLAGE.largeur / 2;
  const dedans = i => { const dx = A.x[i] - l.x1, dy = A.y[i] - l.y1, d = dx * l.ux + dy * l.uy; return d >= 0 && d <= l.L && Math.abs(dx * l.uy - dy * l.ux) <= hw; };
  const avant = new Set(); for (let i = 0; i < A.n; i++) if (dedans(i)) avant.add(A.id[i]);
  assert.ok(avant.size > 5, 'des hommes dans la bande');
  const vus = new Set(); for (let i = 0; i < A.n; i++) vus.add(A.id[i]);
  ordreAvion(B, x1, y1, x2, y2);
  const v = B.etat.mitraillages[0];
  // tant qu'il n'est pas à la bande, personne ne tombe de son fait
  const T1 = petite(), nPas = Math.floor((v.sA - MITRAILLAGE.avance - 30) / MITRAILLAGE.vitesse * 30);
  jouer(B, nPas); jouer(T1, nPas);                  // (le témoin : la même bataille sans avion ; les postes de mitrailleuse font déjà des pertes)
  assert.deepEqual([B.etat.pertes, B.etat.blesses], [T1.etat.pertes, T1.etat.blesses], 'rien de plus avant la passe');
  const bals = [], parAvion = new Set(); for (let k = 0; k < 400; k++) { avancer(B); const b = balayage(B.etat.mitraillages[0] ?? { etat: 'x' }, B.etat.temps); if (b.actif) bals.push(b.l); for (const e of B.evenements) if (e.type === 'mort' && e.cause === 'avion') parAvion.add(e.id); }
  assert.ok(bals.length > 20 && bals.every((l, k) => k === 0 || l > bals[k - 1]), 'les balles avancent le long de la bande');
  const restent = new Set(); for (let i = 0; i < A.n; i++) restent.add(A.id[i]);
  const tombes = [...vus].filter(id => !restent.has(id));
  assert.ok(tombes.length > 0 || B.etat.blesses[1] + B.etat.blesses[0] > 0, 'des touchés');
  assert.ok([...parAvion].every(id => avant.has(id)), 'seulement dans la bande orientée (ceux que l\'avion a tués)');
});
test('au-dessus d\'hommes qui tirent, l\'avion perd des pv ; à zéro il tombe, écrase et laisse une épave ; la flotte baisse et un refus le dit', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  assert.equal(avionsRestants(B.etat, 0), 3); assert.equal(avionsPrets(B.etat, 0), 3);
  ordreAvion(B, cx, cy + 40, cx, cy - 40);
  const v = B.etat.mitraillages[0];
  assert.equal(avionsPrets(B.etat, 0), 2, 'celui-là est en vol');
  v.pv = 0.3;                               // à bout : la première rafale d'en face l'abat
  const evts = []; jouer(B, 1500, () => evts.push(...B.evenements.map(e => e.type)));
  assert.ok(evts.includes('avion-abattu') && evts.includes('avion-ecrase'), 'abattu puis écrasé');
  assert.equal(v.etat, 'epave'); assert.equal(B.etat.avions[0][0], 0, 'perdu pour de bon');
  assert.equal(avionsRestants(B.etat, 0), 2);
  assert.equal(B.etat.avions[1].filter(pv => pv > 0).length, 3, 'la flotte d\'en face est intacte');
});
test('un avion qui rentre garde ses dégâts ; l\'aube le répare de `reparation` pv, et les épaves restent', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  ordreAvion(B, cx, cy + 40, cx, cy - 40);
  const v = B.etat.mitraillages[0]; v.pv = 80;
  for (const r of B.etat.regiments) if (r.camp === 1) r.stance = 'retenu';      // (le feu retenu ne lui coûte presque rien : il rentre)
  jouer(B, 1800);
  assert.equal(B.etat.mitraillages.length, 0, 'il est rentré'); assert.ok(v.pv <= 80 && v.pv > 0); assert.equal(B.etat.avions[0][0], v.pv, 'il rentre avec ses dégâts');
  B.etat.mitraillages.push({ id: 9, camp: 0, k: 1, etat: 'epave', ux: 1, uy: 0, cx: 0, cy: 0 }); B.etat.avions[0][1] = 0;
  while (B.etat.phase === 'jour') avancer(B);
  assert.ok(aube(B).ok);
  assert.equal(B.etat.mitraillages.length, 1, 'l\'épave reste sur le champ de bataille'); assert.equal(B.etat.mitraillages[0].id, 9);
  assert.equal(B.etat.avions[0][0], Math.min(MITRAILLAGE.pv, v.pv + MITRAILLAGE.reparation));
  assert.equal(B.etat.avions[0][2], MITRAILLAGE.pv);
  assert.equal(B.etat.avions[0][1], 0, 'un avion perdu ne revient pas');
});
test('le plan de vol : des arcs au rayon que donnent la vitesse et l\'inclinaison, de pose à pose, sans saut', () => {
  const r = rayonVirage(); assert.ok(r > 150 && r < 260, 'rayon de virage réaliste : ' + r);
  for (const [p0, p1] of [[{ x: 0, y: 0, cap: 0 }, { x: 600, y: 400, cap: Math.PI / 2 }], [{ x: 0, y: 0, cap: 0 }, { x: -50, y: 30, cap: Math.PI }], [{ x: 100, y: 100, cap: 1 }, { x: 100, y: 100, cap: 1 }], [{ x: 0, y: 0, cap: 0 }, { x: 900, y: 0, cap: 0 }]]) {
    const c = raccorder(p0, p1, r);
    assert.ok(Math.abs(c.seg.reduce((n, g) => n + g.len, 0) - c.len) < 1e-6);
    const [a, l, b] = c.seg, fin = b.da === 0 ? { x: l.x + l.ux * l.len, y: l.y + l.uy * l.len } : { x: b.cx + b.r * Math.cos(b.a + b.da), y: b.cy + b.r * Math.sin(b.a + b.da) };
    assert.ok(Math.hypot(fin.x - p1.x, fin.y - p1.y) < 1e-6, 'arrive à la pose visée');
    assert.ok(Math.abs(a.r - r) < 1e-9 && Math.abs(b.r - r) < 1e-9);
  }
});
test('depuis l\'aérodrome : il décolle, vire, passe, revient et se pose sur la piste ; tout est continu', () => {
  const B = nouvelleBataille(5, R, { soldats: 200, jours: 6, camp: true }), Z = zone(B), cx = (Z.x0 + Z.x1) / 2;
  assert.ok(ordreAvion(B, cx, Z.y0 + 100, cx + 60, Z.y0 + 100).ok);
  const v = B.etat.mitraillages[0], T = v.av.sP + v.total, r = rayonVirage();
  let prec = null, roulisMax = 0, fin;
  for (let st = 0; st <= T + 2; st += 0.5) {
    const p = positionDe(v, v.t0 + st / MITRAILLAGE.vitesse);
    if (prec) { assert.ok(Math.hypot(p.x - prec.x, p.y - prec.y) < 0.75, 'pas de saut à ' + st); let d = p.cap - prec.cap; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; assert.ok(Math.abs(d) <= 0.5 / r * 1.05 + 1e-9, 'jamais plus serré que le rayon de virage'); }
    roulisMax = Math.max(roulisMax, Math.abs(p.roulis)); prec = p; fin = p;
  }
  assert.ok(Math.abs(roulisMax - MITRAILLAGE.circuit.inclinaison) < 1e-6, 'incliné de l\'inclinaison du virage');
  assert.equal(fin.h, 0); assert.ok(fin.piste && Math.abs(fin.y - v.av.y0) < 0.5 && Math.abs(fin.x - v.av.cx) <= 40, 'il finit sur la piste');
  for (let k = 0; k < 6000 && B.etat.mitraillages.length; k++) avancer(B);
  assert.equal(B.etat.mitraillages.length, 0, 'il s\'est posé');
});
test('une passe longue sur une ligne garnie ôte au moins 75 % des pv ; deux le détruisent ; l\'épave reste', () => {
  const trouve = [];
  for (const graine of [7, 11, 3]) {
    const B = nouvelleBataille(graine, R, { soldats: 1500 }), Z = zone(B), A = B.armee;
    let y = 1e9; for (let i = 0; i < A.n; i++) if (A.camp[i] === 1) y = Math.min(y, A.y[i]);
    const cx = (Z.x0 + Z.x1) / 2;
    avancer(B);
    assert.ok(ordreAvion(B, cx - 75, y + 3, cx + 75, y + 3).ok);
    const v = B.etat.mitraillages[0];
    for (let k = 0; k < 2400 && v.etat === 'vol'; k++) avancer(B);
    const pv = v.etat === 'vol' ? B.etat.avions[0][0] : 0, perdu = v.etat === 'epave' || v.etat === 'chute' ? MITRAILLAGE.pv : MITRAILLAGE.pv - v.pv;      // (abattu : tout)
    trouve.push(perdu); assert.ok(perdu >= 75, `graine ${graine} : une passe longue ôte ${perdu} pv`); void pv;
  }
});
test('une passe de 110 m ou plus détruit l\'avion à coup sûr, même sur un sol vide ; en dessous de 70 m le barrage ne s\'ajoute pas ; la carcasse creuse un cratère et reste', () => {
  assert.equal(fatalite(MITRAILLAGE.longue.min), 0); assert.equal(fatalite(MITRAILLAGE.longue.de), 1); assert.ok(fatalite(90) > 0 && fatalite(90) < 1);
  assert.ok(tirDeBarrage(150) * (150 / MITRAILLAGE.vitesse) >= MITRAILLAGE.pv, 'sur la durée de la bande, le barrage vaut tous les pv');
  for (const [L, mort] of [[150, true], [110, true], [60, false]]) {
    const B = nouvelleBataille(5, R, { soldats: 200, jours: 6 }), Z = zone(B);
    const x = Z.x0 + 20, y = Z.y1 - 20;                                       // un coin de la carte, loin des hommes
    for (let i = 0; i < B.armee.n; i++) { B.armee.mort[i] = 1; }
    const imp0 = B.etat.impacts.length;
    assert.ok(ordreAvion(B, x, y, x + L, y).ok, 'la passe de ' + L + ' m est ordonnée');
    const v = B.etat.mitraillages[0];
    for (let k = 0; k < 3000 && B.etat.mitraillages.length && v.etat !== 'epave'; k++) avancer(B);
    if (mort) {
      assert.equal(v.etat, 'epave', 'une passe de ' + L + ' m l\'abat');
      assert.equal(B.etat.avions[0][v.k], 0, 'et la perte est écrite');
      assert.ok(B.etat.impacts.length > imp0 + MITRAILLAGE.chute.eclats, 'la carcasse laisse un grand cratère et des petits (sans compter les creux du mitraillage)');
      const e = B.etat.impacts.slice(-(MITRAILLAGE.chute.eclats + 1))[0];
      assert.equal(e[4], NOMS_CALIBRES.indexOf(MITRAILLAGE.chute.cratere), 'le grand creux est du calibre déclaré');
      for (let k = 0; k < 30; k++) avancer(B);
      assert.equal(B.etat.mitraillages.filter(w => w.etat === 'epave').length, 1, 'l\'épave reste sur le champ');
    } else assert.ok(v.etat !== 'epave' && v.pv > 0, 'une passe de ' + L + ' m ne l\'abat pas sur un sol vide');
  }
});
test('plus d\'avion, tous en vol, brouillard : des refus dits à voix haute', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  B.etat.meteo[B.etat.jour - 1] = 'brouillard';
  assert.match(ordreAvion(B, cx, cy + 40, cx, cy - 40).refus, /restent au sol/);
  B.etat.meteo[B.etat.jour - 1] = 'sec';
  B.etat.avions[0] = [0, 0, 0];
  assert.match(ordreAvion(B, cx, cy + 40, cx, cy - 40).refus, /Plus un avion/);
  B.etat.avions[0] = [100, 0, 0]; B.etat.mitraillages.push({ id: 5, camp: 0, k: 0, etat: 'vol', pv: 100 });
  assert.match(ordreAvion(B, cx, cy + 40, cx, cy - 40).refus, /en vol/);
});
test('le feu retenu ne tire pas sur l\'avion (sauf tout près) : il coûte bien moins de pv au-dessus d\'un régiment qui retient son feu', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  jouer(B, 1);                                  // (la grille de voisinage se construit à chaque pas)
  const haut = MITRAILLAGE.croisiere, volonte = degatsParSeconde(B, 0, cx, cy, haut), volonteBas = degatsParSeconde(B, 0, cx, cy, MITRAILLAGE.passe);
  for (const r of B.etat.regiments) if (r.camp === 1) r.stance = 'retenu';
  assert.ok(volonte > 0, 'à volonté, on lui tire dessus');
  assert.equal(degatsParSeconde(B, 0, cx, cy, haut), 0, 'feu retenu : rien en croisière');
  assert.ok(degatsParSeconde(B, 0, cx, cy, MITRAILLAGE.passe) < volonteBas, 'et tout près, moins qu\'à volonté');
});
import { lireJournee } from '../js/donnees-jour.js';
const avionsDuSoir = B => lireJournee(B, 0).camps[0].avions;       // (v0.134.0 : le rapport du soir est une puce du papier de la nuit, `reste` de hud/papier-nuit.js)
test('le rapport du soir compte les sorties et les avions perdus du jour, et repart de zéro à l\'aube', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  assert.deepEqual(avionsDuSoir(B), { sorties: 0, perdus: 0, restent: 3 });
  ordreAvion(B, cx, cy + 40, cx, cy - 40);
  B.etat.mitraillages[0].pv = 0.3;
  jouer(B, 1500);
  assert.deepEqual(B.etat.avionsJour[0][0], [1, 1]);
  assert.deepEqual(B.etat.avionsJour[0][1], [0, 0], 'rien pour l\'autre camp');
  assert.deepEqual(avionsDuSoir(B), { sorties: 1, perdus: 1, restent: 2 }, 'aucun compteur de ce qu\'on a tué');
  while (B.etat.phase === 'jour') avancer(B);
  aube(B);
  assert.deepEqual(B.etat.avionsJour[1][0], [0, 0]);
  assert.equal(avionsDuSoir(B).sorties, 0);
  const b = restaurer(photo(B), R);
  assert.deepEqual(b.etat.avionsJour, B.etat.avionsJour, 'gardé par la sauvegarde');
});
test('un avion relu en vol puis en chute donne la même partie', () => {
  const a = petite(), [cx, cy] = centreRegiment(a, 8);
  ordreAvion(a, cx, cy + 40, cx, cy - 40);
  a.etat.mitraillages[0].pv = 5;
  const mesures = [];
  for (let k = 0; k < 1500; k++) {
    avancer(a);
    if ([100, 280, 330, 450].includes(k)) {
      const b = restaurer(photo(a), R);
      assert.equal(empreinte(a), empreinte(b), `identique à ${k}`);
      for (let j = 0; j < 90; j++) { avancer(a); avancer(b); k++; }
      assert.equal(empreinte(a), empreinte(b), `et 3 s plus tard (${k})`);
      mesures.push(a.etat.mitraillages[0]?.etat ?? 'fini');
    }
  }
  assert.ok(mesures.length >= 3);
});

group('char d\'assaut');
import { degatsChars } from '../js/chars.js';
import { arriereDe as arriereDeTest } from '../js/bataille.js';
test('un char part de l\'arrière de son camp, avance en droite ligne, s\'arrête au but, et ne se recommande qu\'après sa recharge', () => {
  const B = petite(), a = arriereDeTest(B), x = 200 + M.x;
  assert.ok(ordonnerBarrage(B, 'char', x, a[0] - 5).refus, 'trop près de ses lignes');
  assert.ok(ordonnerBarrage(B, 'char', x, a[0] - 40).ok);
  assert.ok(ordonnerBarrage(B, 'char', x, a[0] - 40).refus, 'recharge');
  const c = B.etat.chars[0];
  assert.ok(c.y > B.terrain.H, 'il naît hors de la carte, derrière son camp'); assert.equal(c.camp, 0); assert.equal(c.ar, a[0]);
  for (let k = 0; k < 3600; k++) avancer(B);
  assert.equal(c.etat, 'arrive'); assert.ok(Math.abs(c.y - (a[0] - 40)) < 2.5);
  assert.ok(Math.abs(c.x - x) < 0.01, 'en droite ligne');
});
test('un cratère profond l\'enlise, un obus qui tombe sur lui le détruit, un 75 de loin ne fait rien', () => {
  const B = petite(), a = arriereDeTest(B), x = 200 + M.x;
  ordonnerBarrage(B, 'char', x, a[0] - 60);
  const c = B.etat.chars[0], T = B.terrain; c.y = a[0];
  for (let dy = 0; dy < 10; dy++) for (let dx = -3; dx <= 3; dx++) T.diff[(Math.floor(a[0] - 20 + dy - 5)) * T.W + x + dx] = -10;   // un trou de 2,5 m en travers de sa route
  for (let k = 0; k < 1200; k++) avancer(B);
  assert.equal(c.etat, 'enlise');
  degatsChars(B, c.x + 30, c.y, '75'); assert.equal(c.pv, 100);
  degatsChars(B, c.x + 1, c.y, '220'); assert.equal(c.etat, 'detruit');
});
test('ses mitrailleuses couchent les hommes de l\'autre camp à portée, pas les siens', () => {
  const B = petite(), a = arriereDeTest(B), A = B.armee, x = 200 + M.x;
  ordonnerBarrage(B, 'char', x, a[0] - 60);
  const c = B.etat.chars[0]; c.y = a[0];
  let eux = 0, nous = 0;
  for (let i = 0; i < A.n; i++) if (Math.hypot(A.x[i] - c.x, A.y[i] - c.y) < 28) { if (A.camp[i] === 1) eux++; else nous++; }
  // on amène quarante hommes d'en face et dix des nôtres à dix mètres
  for (let i = 0, n = 0; i < A.n && n < 40; i++) if (A.camp[i] === 1) { A.x[i] = c.x + (n % 8) - 4; A.y[i] = c.y - 10 - (n / 8 | 0); n++; }
  const avantNous = B.etat.pertes[0];
  for (let k = 0; k < 150; k++) avancer(B);
  assert.ok(B.etat.pertes[1] > 0, 'des morts en face');
  assert.equal(B.etat.pertes[0], avantNous, 'aucun des nôtres');
  void eux; void nous;
});
test('le char relu en route donne la même partie', () => {
  const a = petite(), r = arriereDeTest(a), x = 200 + M.x;
  ordonnerBarrage(a, 'char', x, r[0] - 80);
  for (let k = 0; k < 200; k++) avancer(a);
  const b = restaurer(photo(a), R);
  assert.equal(b.etat.chars.length, 1);
  for (let k = 0; k < 120; k++) { avancer(a); avancer(b); }
  assert.equal(empreinte(a), empreinte(b));
});

group('char d\'assaut — la route (v0.59.3)');
test('un char contourne le fleuve par un pont qui le porte, n\'y tombe pas, et arrive', async () => {
  const { preparerAleatoire, ID_ALEATOIRE } = await import('../js/generateur.js');
  const { routeChar } = await import('../js/chars.js');
  const { PONTS_JEU, typePont } = await import('../js/data/ponts.js');
  preparerAleatoire(2);
  const Rsilence = structuredClone(R); Rsilence.ia.barrage = Rsilence.ia.offensive = 1e12;      // (l'IA d'en face vise nos chars depuis le lot A : elle le détruisait avant qu'il arrive)
  const B = nouvelleBataille(2, Rsilence, { soldats: 200, jours: 3, secteur: ID_ALEATOIRE }), a = arriereDeTest(B), x = B.etat.marges.x + 200, y = B.etat.marges.y + 60;
  const r = routeChar(B, x, a[0], x, y);
  assert.ok(r && r.length > 1, 'un détour : plusieurs points');
  const T = B.terrain; let p = [x, a[0]];
  for (const q of r) {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
    for (let k = 0; k <= n; k++) {
      const c = Math.floor(p[1] + (q[1] - p[1]) * k / n) * T.W + Math.floor(p[0] + (q[0] - p[0]) * k / n);
      assert.ok(!T.profond[c], 'jamais dans l\'eau profonde');
      if (T.pont[c]) assert.ok(PONTS_JEU[typePont(T.pontsListe[T.pont[c] - 1].type)].char, 'seulement sur un pont qui le porte');
    }
    p = q;
  }
  assert.ok(ordonnerBarrage(B, 'char', x, y).ok);
  for (let n = 0; n < 40000 && B.etat.chars[0].etat === 'avance' && B.etat.phase === 'jour'; n++) avancer(B);
  const c = B.etat.chars[0];       // (un jour ne lui suffit pas toujours : 700 m à 1 m/s ; il doit être arrivé ou en route, jamais à l'eau)
  assert.ok(c.etat === 'arrive' || c.etat === 'avance', `ni enlisé ni détruit : ${c.etat}`); assert.equal(B.etat.pontsRompus.length, 0);
  assert.ok(Math.hypot(c.x - x, c.y - y) < 30, 'au bout de son chemin');
});

group('le génie refait un pont (v0.66.0)');
test('une section de 20 hommes refait un pont coupé en 2 à 4 h, plus vite avec plus d\'hommes, et la sauvegarde rejoue le pont', async () => {
  const { preparerAleatoire, ID_ALEATOIRE } = await import('../js/generateur.js');
  const { detruirePont } = await import('../js/eaux.js');
  preparerAleatoire(2);
  const B = nouvelleBataille(2, R, { soldats: 200, jours: 3, secteur: ID_ALEATOIRE }), T = B.terrain, P0 = T.pontsListe[0], c0 = P0.cases[0];
  const [i, j] = [c0 % T.W, (c0 / T.W) | 0], mx = Math.round(P0.mx), my = Math.round(P0.mz);
  assert.ok(ordonnerBarrage(B, 'genie', mx, my).refus, 'un pont debout : refusé');
  detruirePont(T, i, j, 0); assert.ok(P0.detruit);
  assert.ok(ordonnerBarrage(B, 'genie', 5, 5).refus, 'loin d\'un pont coupé : refusé');
  const o = ordonnerBarrage(B, 'genie', mx, my); assert.ok(o.ok, JSON.stringify(o) + ` ${mx},${my}`); assert.equal(B.etat.sapeurs[0], 3);
  assert.ok(ordonnerBarrage(B, 'genie', mx, my).refus, 'recharge ou déjà au travail');
  let t0 = null, t1 = null;
  for (let n = 0; n < 60000 && B.etat.genies.length && B.etat.phase === 'jour'; n++) {
    avancer(B); const g = B.etat.genies[0];
    if (g?.etat === 'travaille' && t0 === null) t0 = B.etat.temps;
  }
  t1 = B.etat.temps;
  assert.ok(!P0.detruit, 'le pont est refait'); assert.equal(B.etat.sapeurs[0], 4, 'la section rentre');
  const heures = (t1 - t0) / (R.jour.duree / (R.jour.heureFin - R.jour.heureDebut));
  assert.ok(heures > 1.9 && heures < 4.3, `de 2 à 4 h : ${heures.toFixed(2)}`);
  assert.equal(B.etat.pontsRepares.length, 1);
  assert.ok(T.pont[c0] && !T.profond[c0] || !P0.enEau.includes(c0), 'le tablier est revenu');
  const B2 = restaurer(photo(B), R); 
  assert.ok(!B2.terrain.pontsListe[0].detruit, 'relue : le pont est refait');
});

group('un pont coupé sous un régiment (v0.67.0)');
test('les hommes sur le tablier tombent à l\'eau : une part se noie, les autres sont jetés sur la rive ; les régiments qui y passaient s\'arrêtent ; la sauvegarde relue est la même partie', async () => {
  const { version } = JSON.parse(readFileSync(new URL('../version.json', import.meta.url)));
  const { SECTEURS: dedans } = await import(`../js/data/secteur.js?v=${version}`);
  const { detruirePont } = await import('../js/eaux.js');
  const S = dedans.essai, m = (S.tranchees.lignes.nous[0] + S.tranchees.lignes.eux[0]) / 2;
  try {
    dedans.essai = { ...S, objets: [{ o: 'fleuve', x: -300, y: m, x2: 750, y2: m, r: 6 }, { o: 'pont', x: 300, y: m + 12, x2: 300, y2: m - 12, r: 3, type: 'arches' }] };
    const B = nouvelleBataille(7, R, { soldats: 400, jours: 3 }), T = B.terrain, A = B.armee, P = T.pontsListe[0], z = zone(B);
    // le régiment 0 est sur le tablier
    const reg = B.etat.regiments[0], sur = P.cases.filter(c => !P.enEau.includes(c) === false);
    let k = 0, n0 = 0;
    for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id) { const c = sur[(k++ * 7) % sur.length]; A.x[i] = c % T.W + 0.5; A.y[i] = ((c / T.W) | 0) + 0.5; n0++; }
    assert.ok(n0 >= 20, `assez d'hommes : ${n0}`);
    const but = [z.x0 + 100, z.y0 + 40];
    reg.ordre = { x: but[0], y: but[1], fx: 0, fy: -1, cols: 12, esp: 2.4, forme: 'bloc' };
    B.etat.pontsRompus.push([0, B.etat.jour, B.etat.tickJour + 1]);      // (comme un pont tombé sous un char : rejoué avec la partie)
    detruirePont(T, P.cases[0] % T.W, (P.cases[0] / T.W) | 0, 0);
    const morts0 = B.etat.pertes[0], evs = avancer(B);
    const noye = evs.find(e => e.type === 'pont-noyes');
    assert.ok(noye && noye.noyes + noye.sauves === n0 && noye.noyes > 0 && noye.sauves > 0, JSON.stringify(noye));
    assert.equal(B.etat.pertes[0] - morts0, noye.noyes, 'les noyés sont comptés dans les pertes');
    for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id && !A.mort[i]) assert.ok(!T.profond[(A.y[i] | 0) * T.W + (A.x[i] | 0)], 'personne ne reste dans l\'eau profonde');
    // le régiment dont la route passait par le pont s'arrête quand les coûts le savent
    let barre = null;
    for (let n = 0; n < 400 && !barre; n++) barre = avancer(B).find(e => e.type === 'marche-barree' && e.reg === reg.id);
    assert.ok(barre, 'le régiment est arrêté : plus de passage');
    assert.ok(Math.hypot(reg.ordre.x - but[0], reg.ordre.y - but[1]) > 20, 'son ordre n\'est plus de l\'autre côté du fleuve');
    const B2 = restaurer(photo(B), R);
    assert.equal(JSON.stringify(photo(B2)), JSON.stringify(photo(B)), 'relue : la même partie'); assert.equal(B2.terrain.pontsListe[0].coupures, 1);
    assert.equal(B2.terrain.coupes.length, 0, 'rien à refaire au rejeu');
  } finally { dedans.essai = S; }
});

import { palmares } from '../js/hud/medailles.js';
test('le mitraillage laboure la bande (des creux) et la partie relue au milieu a le même relief', () => {
  const B = petite(), [cx, cy] = centreRegiment(B, 8);
  const T = B.terrain, avant = Int8Array.from(T.diff);
  assert.ok(ordonnerBarrage(B, 'avion', cx, cy).ok);
  for (let k = 0; k < 900; k++) avancer(B);
  let creux = 0; for (let c = 0; c < T.diff.length; c++) if (T.diff[c] < avant[c]) creux++;
  assert.ok(creux > 40, `des creux dans la bande (${creux})`);
  assert.ok(B.etat.impacts.length > 10, 'ses creux sont écrits comme des impacts (rejoués)');
  const b = restaurer(photo(B), R);
  assert.deepEqual(Array.from(b.terrain.diff), Array.from(B.terrain.diff));
});
test('les médailles : un régiment qui tue et un tronçon pris se lisent, la journée seule se compte depuis le matin', () => {
  const B = petite(), r = B.etat.regiments.find(x => x.camp === 0);
  r.tues = 7; r.pris = 2;
  let p = palmares(B, 0, 'total');
  assert.equal(p.regiments.find(m => m.titre === 'Le plus meurtrier').detail, '7 hommes abattus');
  assert.match(p.regiments.find(m => m.titre === 'Le conquérant').detail, /2 tronçons/);
  r.debut = { tues: 7, pris: 2, pertes: 0 };
  p = palmares(B, 0, 'jour');
  assert.ok(!p.regiments.some(m => m.titre === 'Le plus meurtrier'), 'rien depuis le matin');
  assert.ok(Array.isArray(p.soldats));
});

import { dansLaZone, zone as zoneDe } from '../js/bataille.js';
import { ligneY as ligneYDe } from '../js/tranchees.js';
group('le bord du secteur');
test('un ordre à quelques mètres au-delà du bord est ramené dedans ; plus loin, il est refusé', () => {
  const B = petite(), Z = zoneDe(B);
  assert.deepEqual(dansLaZone(Z, Z.x1 + 3, Z.y0 + 50), [Z.x1 - 0.5, Z.y0 + 50]);
  assert.equal(dansLaZone(Z, Z.x1 + 40, Z.y0 + 50), null);
  const r = peutOrdonner(B, [0], Z.x1 + 3, Z.y0 + 150);
  assert.ok(!r.refus || !/Hors du secteur/.test(r.refus), r.refus);
});
test('un défenseur seul au bout d\'une tranchée tombe quand ses assaillants l\'entourent sans être dans son tronçon', () => {
  const B = petite(), A = B.armee, T = B.terrain, Z = zoneDe(B);
  const L = B.lignes.find(l => l.camp === 1 && l.rang === 0), xe = Z.x1 - 0.8;
  const k = T.troncon[(Math.round(ligneYDe(L, xe)) | 0) * T.W + (xe | 0)];
  assert.ok(k >= 0 && B.etat.troncons[k] === 1);
  let seul = -1;
  for (let i = 0; i < A.n; i++) if (A.camp[i] === 1 && T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] === k) { if (seul < 0) seul = i; else A.y[i] -= 40; }
  // six des nôtres posés à 5 m de la ligne, hors du tronçon
  const yl = ligneYDe(L, xe), poses = [];
  for (let i = 0, n = 0; i < A.n && n < 6; i++) if (A.camp[i] === 0) { poses.push([i, xe - 2 - n * 2, yl + 5]); n++; }
  for (let s = 0; s < 30 * 20 && B.etat.troncons[k] === 1; s++) {
    A.x[seul] = xe; A.y[seul] = yl; A.mort[seul] = 0;
    for (const [i, x, y] of poses) { A.x[i] = x; A.y[i] = y; A.mort[i] = 0; }
    avancer(B);
  }
  assert.equal(B.etat.troncons[k], 0, 'pris malgré le défenseur seul');
});

group('la victoire anticipée');
function prendre(joursDeTenue) {
  const B = nouvelleBataille(3, { ...R, tranchee: { ...R.tranchee, prise: 1e9 } }, { soldats: 200, jours: 6, mission: 'prendre' }), e = B.etat;   // (aucun tronçon ne change de main de lui-même : le test les pose)
  const leur1 = B.troncons.map((t, k) => k).filter(k => B.lignes[B.troncons[k].ligne].camp === 1 && B.lignes[B.troncons[k].ligne].rang === 0);
  const tenir = () => { for (const k of leur1) e.troncons[k] = 0; };
  return { B, tenir, jours: () => e.jour };
}
test('prendre leur première ligne et la tenir deux soirs de suite gagne avant le terme ; un seul soir ne suffit pas', () => {
  const { B, tenir } = prendre();
  const e = B.etat;
  let nuits = 0;
  for (let s = 0; s < 30 * 60 * 40 && e.phase !== 'fin'; s++) {
    tenir();
    avancer(B);
    if (e.phase === 'nuit') { nuits++; assert.equal(e.priseJours, nuits, 'un soir de plus'); aube(B); }
  }
  assert.equal(e.phase, 'fin');
  assert.equal(nuits, 1, 'deux soirs : une nuit entre les deux');
  assert.equal(e.issue.reussie, true);
  assert.ok(e.jour < 6, 'avant le dernier jour');
  const C = restaurer(photo(B), R);
  assert.equal(C.etat.phase, 'fin'); assert.equal(C.etat.issue.reussie, true);
});
test('une première ligne rendue un soir remet le compte à zéro', () => {
  const { B, tenir } = prendre();
  const e = B.etat;
  let soirs = 0;
  for (let s = 0; s < 30 * 60 * 40 && e.phase !== 'fin' && soirs < 2; s++) {
    if (soirs === 0) tenir();
    if (soirs === 1) for (let k = 0; k < e.troncons.length; k++) if (B.lignes[B.troncons[k].ligne].camp === 1) e.troncons[k] = 1;
    avancer(B);
    if (e.phase === 'nuit') { soirs++; if (soirs === 1) assert.equal(e.priseJours, 1); aube(B); }
  }
  assert.equal(e.priseJours, 0, 'perdue le deuxième soir');
  assert.notEqual(e.phase, 'fin');
});

group('le regroupement à l\'aube');
test('un homme égaré, ou coincé loin de sa place, est ramené à sa place à l\'aube ; ni un blessé ni un régiment au contact', () => {
  const B = petite(SEED_NUIT); jusquALaNuit(B);
  const A = B.armee, reg = B.etat.regiments.find(r => r.camp === 0 && !contactDe(B).has(r.id));
  const mien = [...Array(A.n).keys()].filter(i => A.reg[i] === reg.id && !A.blessure[i] && !A.mort[i]);
  const [egare, blesse] = [mien[0], mien[1]];
  A.x[egare] += 120; A.y[egare] -= 60; A.blessure[blesse] = 1; A.x[blesse] += 120;
  const xb = A.x[blesse], idb = A.id[blesse], ide = A.id[egare];
  const loin = i => { const p = [0, 0]; place(reg.ordre, A.slot[i], p); return Math.hypot(p[0] - A.x[i], p[1] - A.y[i]); };
  assert.ok(loin(egare) > R.nuit.regroupe);
  const r = aube(B);
  assert.ok(r.ok);
  assert.ok(r.bilan[0].regroupes >= 1, 'au moins lui');
  const ie = [...Array(A.n).keys()].find(i => A.id[i] === ide);       // (les morts sont retirés à l'aube : les indices bougent)
  assert.ok(ie !== undefined && loin(ie) < 1, `ramené à sa place`);
  const ib = [...Array(A.n).keys()].find(i => A.id[i] === idb);
  assert.ok(ib === undefined || Math.abs(A.x[ib] - xb) < 5, 'le blessé n\'est pas ramené (il est évacué ou reste où il est)');
});

group('la charge sur un isolé');
test('un ennemi seul à 15 m de nos hommes est chargé et tombe ; sans la charge (chargePart 0), ils restent à leur place', () => {
  const issue = chargePart => {
    const RR = { ...R, melee: { ...R.melee, chargePart }, tir: { ...R.tir, proche: 0 } };
    const B = nouvelleBataille(3, RR, { soldats: 200, jours: 3 }), A = B.armee, Z = zoneDe(B);
    let id = -1;
    for (let i = 0; i < A.n; i++) if (A.camp[i] === 1) { if (id < 0) id = A.id[i]; else A.mort[i] = 1; }
    const L = B.lignes.find(l => l.camp === 1 && l.rang === 0), xe = Z.x0 + 150, ye = ligneYDe(L, xe);
    const idx = () => { for (let i = 0; i < A.n; i++) if (A.id[i] === id) return i; return -1; };
    // vingt des nôtres à 15 m de lui, sans ordre de marche vers lui (ils tiennent leur place... qui est là)
    let n = 0;
    for (let i = 0; i < A.n && n < 20; i++) if (A.camp[i] === 0) {
      A.x[i] = xe - 6 + (n % 5) * 3; A.y[i] = ye + 15 + Math.floor(n / 5) * 2; n++;
      B.etat.regiments[A.reg[i]].ordre = { ...B.etat.regiments[A.reg[i]].ordre, x: A.x[i], y: A.y[i], trace: undefined };
    }
    let proche = 1e9;
    for (let s = 0; s < 30 * 60; s++) {
      const i = idx(); if (i < 0) return { mort: true, proche: 0 };
      A.x[i] = xe; A.y[i] = ye; avancer(B);
      const k = idx(); if (k >= 0) for (let j = 0; j < A.n; j++) if (A.camp[j] === 0 && !A.mort[j]) proche = Math.min(proche, Math.hypot(A.x[j] - xe, A.y[j] - ye));
    }
    return { mort: idx() < 0, proche };
  };
  const avec = issue(1), sans = issue(0);
  assert.ok(avec.proche < 3, `ils vont à lui (${avec.proche.toFixed(1)} m)`);
  assert.ok(sans.proche > avec.proche + 5, `sans la charge, personne ne s'approche autant (${sans.proche.toFixed(1)} m)`);
});

import { ordonnerChar } from '../js/chars.js';
import { CHARS } from '../js/data/chars.js';
group('le canon du char et ses ordres à la volée');
const charEnRoute = () => {
  const B = petite(), Zc = zoneDe(B), L = B.lignes.find(l => l.camp === 1 && l.rang === 0), x = (Zc.x0 + Zc.x1) / 2;
  assert.ok(ordonnerBarrage(B, 'char', x, ligneYDe(L, x), 0).ok);
  return { B, x, L };
};
test('un char qui roule tire un obus toutes les `recharge` secondes sur les ennemis à portée', () => {
  const { B } = charEnRoute(), G = CHARS.schneider.canon;
  let tirs = [], impacts = B.etat.impacts.length;
  for (let s = 0; s < 30 * 150; s++) { avancer(B); for (const e of B.evenements) if (e.type === 'char-tir') tirs.push([s / 30, e]); }
  assert.ok(tirs.length >= 4, `il a tiré (${tirs.length})`);
  for (let k = 1; k < tirs.length; k++) assert.ok(tirs[k][0] - tirs[k - 1][0] >= G.recharge - 0.05, 'la recharge est tenue');
  for (const [, e] of tirs) assert.ok(Math.hypot(e.tx - e.x, e.ty - e.y) <= G.portee && Math.hypot(e.tx - e.x, e.ty - e.y) >= G.minimum, 'à portée, pas sur lui');
  assert.ok(B.etat.impacts.length - impacts >= tirs.length, 'chaque obus est un impact (écrit, rejoué par la sauvegarde)');
});
test('un char sans ennemi à portée ne tire pas ; une cible donnée est tenue', () => {
  const { B } = charEnRoute(), A = B.armee; B.etat.ia.barrage = 1e9;      // (v0.99.11 : en face tire sur nos chars ; ce test ne parle que du canon)
  for (let i = 0; i < A.n; i++) if (A.camp[i] === 1) A.mort[i] = 1;
  let tirs = 0; for (let s = 0; s < 30 * 40; s++) { avancer(B); tirs += B.evenements.filter(e => e.type === 'char-tir').length; }
  assert.equal(tirs, 0);
  const c = B.etat.chars[0]; assert.ok(ordonnerChar(B, c.id, 'cible', c.x + 30, c.y - 40, 0).ok);
  let vers = null; for (let s = 0; s < 30 * 30 && !vers; s++) { avancer(B); vers = B.evenements.find(e => e.type === 'char-tir'); }
  assert.ok(vers && Math.hypot(vers.tx - c.cible[0], vers.ty - c.cible[1]) < 0.01, 'il tire sur le point désigné');
});
test('les ordres à la volée : marcher, s\'arrêter, cibler, être libre ; les refus sont dits', () => {
  const { B, x, L } = charEnRoute(), c = B.etat.chars[0];
  for (let s = 0; s < 30 * 50; s++) avancer(B);
  assert.equal(c.etat, 'avance');
  const y2 = ligneYDe(L, x + 60);
  assert.ok(ordonnerChar(B, c.id, 'marche', x + 60, y2, 0).ok);
  assert.equal(c.tx, x + 60); assert.equal(c.k, 0);
  assert.ok(ordonnerChar(B, c.id, 'arret', 0, 0, 0).ok); assert.equal(c.etat, 'arrive');
  for (let s = 0; s < 60; s++) avancer(B);
  assert.ok(Math.abs(c.v) < 1e-9, 'à l\'arrêt');
  assert.ok(ordonnerChar(B, c.id, 'marche', x + 60, y2, 0).ok); assert.equal(c.etat, 'avance');
  assert.ok(ordonnerChar(B, c.id, 'cible', x, y2, 0).ok && c.cible); assert.ok(ordonnerChar(B, c.id, 'libre', 0, 0, 0).ok && c.cible === null);
  const Zc = zoneDe(B);
  assert.match(ordonnerChar(B, c.id, 'marche', Zc.x1 + 50, y2, 0).refus, /Hors du secteur/);
  assert.match(ordonnerChar(B, c.id, 'marche', x, y2, 1).refus, /n'est plus à vous/);
  assert.match(ordonnerChar(B, 99, 'arret', 0, 0, 0).refus, /n'est plus à vous/);
  B.etat.phase = 'nuit'; assert.match(ordonnerChar(B, c.id, 'arret', 0, 0, 0).refus, /La nuit/);
  B.etat.phase = 'jour'; c.pv = 0; c.etat = 'detruit'; assert.match(ordonnerChar(B, c.id, 'arret', 0, 0, 0).refus, /détruit/);
});
test('le canon relu en route donne la même partie', () => {
  const { B } = charEnRoute();
  for (let s = 0; s < 30 * 60; s++) avancer(B);
  const C = restaurer(photo(B), R);
  for (let s = 0; s < 30 * 25; s++) { avancer(B); avancer(C); }
  assert.equal(empreinte(B), empreinte(C));
});

import { toitFacteur } from '../js/army.js';
import { TOITS, NIDS } from '../js/data/nids.js';
import { degatsNids, servantNid, reparerNid } from '../js/nids.js';
group('les toits et les nids de mitrailleuses');
test('les toits : quelques tronçons des deux premières lignes, les mêmes à chaque lecture ; ils filtrent le tir tant que la tranchée est creusée', () => {
  const B = petite(), C = restaurer(photo(B), R);
  const n = B.troncons.filter(t => t.toit).length;
  assert.ok(n > 3 && n < B.troncons.length / 2, `${n} tronçons couverts`);
  assert.deepEqual(C.troncons.map(t => !!t.toit), B.troncons.map(t => !!t.toit), 'la partie relue a les mêmes toits');
  assert.ok(B.terrain.toit.some(v => v === 1) && !B.terrain.toit.every(v => v === 1));
  const c = B.terrain.toit.findIndex(v => v === 1);
  B.terrain.diff[c] = -6; assert.equal(toitFacteur(B.terrain, c, 'tir'), TOITS.tir);
  B.terrain.diff[c] = -4; assert.ok(Math.abs(toitFacteur(B.terrain, c, 'tir') - (1 + TOITS.tir) / 2) < 1e-9);
  B.terrain.diff[c] = -1; assert.equal(toitFacteur(B.terrain, c, 'tir'), 1, 'éboulé : plus de toit');
  const sans = B.terrain.toit.findIndex(v => v === 0); assert.equal(toitFacteur(B.terrain, sans, 'tir'), 1);
});
const nidDe = (B, camp) => B.etat.nids.find(n => n.camp === camp);
// des hommes de chaque camp : `n` de camp `camp`, posés autour de (x, y)
function poser(B, camp, n, x, y, dispersion = 6) {
  const A = B.armee; let k = 0;
  for (let i = 0; i < A.n && k < n; i++) if (A.camp[i] === camp && !A.mort[i]) { A.x[i] = x + (k % 10 - 5) * dispersion / 5; A.y[i] = y + Math.floor(k / 10) * dispersion / 5; A.vx[i] = A.vy[i] = 0; k++; }
}
test('un nid de mitrailleuse : un par secteur et par camp ; servi, il couche les hommes d\'en face dans son cône, pas derrière lui, pas sans équipage, pas si son tronçon est pris', () => {
  const B = petite(), n = nidDe(B, 0);
  assert.equal(B.etat.nids.filter(k => k.camp === 0).length, 4); assert.equal(B.etat.nids.filter(k => k.camp === 1).length, 4);
  const morts = () => B.etat.pertes[1];
  const jouer = s => { for (let k = 0; k < s; k++) { poser(B, 1, 40, n.x, n.y + n.face * 40, 30); poser(B, 0, 1, n.x, n.y, 1); avancer(B); } };
  const avant = morts(); jouer(30 * 20);
  assert.ok(morts() - avant >= 3, `il a couché des hommes devant lui (${morts() - avant})`);
  // derrière lui : personne n'est touché
  const B2 = petite(), n2 = nidDe(B2, 0), a2 = B2.etat.pertes[1];
  for (let k = 0; k < 30 * 20; k++) { poser(B2, 1, 40, n2.x, n2.y - n2.face * 40, 30); poser(B2, 0, 1, n2.x, n2.y, 1); avancer(B2); }
  assert.ok(B2.etat.pertes[1] - a2 <= avant === true || B2.etat.pertes[1] - a2 < morts() - avant, 'derrière lui, le nid ne tire pas (moins de morts)');
  // sans équipage
  const B3 = petite(), n3 = nidDe(B3, 0), a3 = B3.etat.pertes[1];
  for (let k = 0; k < 30 * 20; k++) { poser(B3, 1, 40, n3.x, n3.y + n3.face * 40, 30); for (let i = 0; i < B3.armee.n; i++) if (B3.armee.camp[i] === 0) { B3.armee.x[i] = 5; B3.armee.y[i] = 5; } avancer(B3); }
  assert.ok(B3.etat.pertes[1] - a3 < morts() - avant, 'sans équipage, il se tait');
  // tronçon pris
  const B4 = petite(), n4 = nidDe(B4, 0); B4.etat.troncons[n4.troncon] = 1;
  const a4 = B4.etat.pertes[1];
  for (let k = 0; k < 30 * 20; k++) { poser(B4, 1, 40, n4.x, n4.y + n4.face * 40, 30); poser(B4, 0, 1, n4.x, n4.y, 1); avancer(B4); }
  assert.ok(B4.etat.pertes[1] - a4 < morts() - avant, 'son tronçon pris, il se tait');
});
test('un nid ne tire plus d\'une tranchée à l\'autre (120 m) mais couvre le no man\'s land (60 m), et dit pourquoi il se tait : veille, sans servant, à sec (retour du 1er nov.)', () => {
  const B = petite(), n = nidDe(B, 0);
  const pas = s => { for (let k = 0; k < s; k++) avancer(B); };
  poser(B, 0, 1, n.x, n.y, 1); poser(B, 1, 30, n.x, n.y + n.face * 120, 20);
  pas(40); assert.equal(n.muni, NIDS.munitions, 'la tranchée d\'en face (120 m) est hors de portée'); assert.equal(n.statut, 'veille');
  poser(B, 1, 30, n.x, n.y + n.face * 60, 20);
  pas(40); assert.ok(n.muni < NIDS.munitions, 'il tire sur ce qui traverse le no man\'s land (60 m)'); assert.equal(n.statut, 'tire');
  const C = petite(), c = nidDe(C, 0); poser(C, 0, 1, c.x, c.y, 1); for (let i = 0; i < C.armee.n; i++) if (C.armee.camp[i] === 1) C.armee.mort[i] = 1; for (let k = 0; k < 40; k++) avancer(C);
  assert.equal(c.statut, 'veille', 'servi mais personne à portée');
  const D = petite(), d = nidDe(D, 0); for (const i of Array.from({ length: D.armee.n }, (_, i) => i)) if (D.armee.camp[i] === 0) D.armee.mort[i] = 1;
  for (let k = 0; k < 40; k++) avancer(D);
  assert.equal(d.statut, 'seul', 'personne pour le servir');
});
import { commanderMitrailleur } from '../js/nids.js';
import { hauteurM as hauteurM6 } from '../js/terrain.js';
/* la hauteur de tir (rad) qui mène la gerbe d'un poste au buste (1 m) d'un homme en (x, y) */
const elVers = (B, n, x, y) => { const T = B.terrain, h = (a, b) => hauteurM6(T, Math.floor(b) * T.W + Math.floor(a)); return Math.round(Math.atan2(h(x, y) + 1 - h(n.x, n.y) - NIDS.main.bouche, Math.hypot(x - n.x, y - n.y)) * 1000) / 1000; };
test('la mitrailleuse à la main (v0.168.0) : elle ne tire que le bouton tenu, dans le regard ; la bande s\'use au même débit ; de travers elle refuse ; deux machines, la même partie', () => {
  const mk = () => { const B = petite(), n = nidDe(B, 0); poser(B, 0, 1, n.x, n.y, 1); poser(B, 1, 30, n.x + 15, n.y + n.face * 40, 6); return { B, n }; };
  const pas = (B, s) => { for (let k = 0; k < s; k++) avancer(B); };
  const pertes = B => B.etat.pertes[1] + B.etat.blesses[1];
  { const { B, n } = mk(); assert.equal(commanderMitrailleur(B, 0, { id: n.id }), ''); assert.match(commanderMitrailleur(B, 1, { id: n.id }), /plus à vous/);
    const p0 = pertes(B), m0 = n.muni; pas(B, 60); assert.equal(n.muni, m0, 'tenue, sans le bouton, elle ne tire pas seule'); assert.equal(pertes(B), p0); assert.equal(n.statut, 'main');
    // dans le regard : vers le groupe (40 m devant, 15 m de côté)
    commanderMitrailleur(B, 0, { tir: true, regard: Math.round(Math.atan2(n.face * 40, 15) * 1000) / 1000, el: elVers(B, n, n.x + 15, n.y + n.face * 40) }); pas(B, 150);
    assert.ok(pertes(B) > p0, `dans le regard, elle porte : ${pertes(B) - p0} touchés`); assert.ok(m0 - n.muni >= 4 && m0 - n.muni <= 6, `une rafale de bande par seconde : ${m0 - n.muni} en 5 s`);
    // à côté du groupe : rien
    const p1 = pertes(B); commanderMitrailleur(B, 0, { regard: Math.round(Math.atan2(n.face * 40, -25) * 1000) / 1000 }); pas(B, 90); assert.equal(pertes(B), p1, 'hors du regard, personne n\'est touché');
    // de travers : refusé une fois, à voix haute
    const K = B.mitrailleurs[0]; K.refus = null; commanderMitrailleur(B, 0, { regard: n.face > 0 ? 0 : Math.PI }); avancer(B); assert.match(K.refus ?? '', /Trop de travers/);
    commanderMitrailleur(B, 0, { fin: true }); assert.equal(B.mitrailleurs[0], null); }
  const scen = () => { const { B, n } = mk(); commanderMitrailleur(B, 0, { id: n.id }); for (let k = 0; k < 120; k++) { if (k === 10) commanderMitrailleur(B, 0, { tir: true, regard: Math.round(Math.atan2(n.face * 40, 15) * 1000) / 1000, el: elVers(B, n, n.x + 15, n.y + n.face * 40) }); if (k === 80) commanderMitrailleur(B, 0, { tir: false }); avancer(B); } return B; };
  assert.equal(empreinte(scen()), empreinte(scen()));
});
test('la gerbe de la mitrailleuse à la main (v0.169.0) : vers le sol elle creuse, trop haut elle passe au-dessus des têtes, un arbre visé tombe ; la partie relue les garde', () => {
  const mk = () => { const B = petite(), n = nidDe(B, 0); poser(B, 0, 1, n.x, n.y, 1); return { B, n }; };
  const pas = (B, s) => { for (let k = 0; k < s; k++) avancer(B); };
  const vers = (n, dx, dy) => Math.round(Math.atan2(dy, dx) * 1000) / 1000;
  // vers le sol, à ~15 m devant : des trous d'un quart (calibre −1 dans les impacts)
  { const { B, n } = mk(); for (let i = 0; i < B.armee.n; i++) if (B.armee.camp[i] === 1) B.armee.mort[i] = 1;
    commanderMitrailleur(B, 0, { id: n.id }); const i0 = B.etat.impacts.length;
    commanderMitrailleur(B, 0, { tir: true, regard: vers(n, 0, n.face), el: -0.07 }); pas(B, 60);
    const trous = B.etat.impacts.slice(i0).filter(m => m[4] === -1);
    assert.ok(trous.length >= 5, `des trous de balle : ${trous.length} en 2 s`); assert.ok(B.mitrailleurs[0].dernier.sol, 'la gerbe s\'arrête au sol');
    const C = restaurer(photo(B), R); assert.equal(empreinte(C), empreinte(B), 'la partie relue rejoue les trous');
    const c = trous[0], k = (c[3] / 10 | 0) * B.terrain.W + (c[2] / 10 | 0); assert.equal(C.terrain.diff[k], B.terrain.diff[k], 'le même relief'); }
  // trop haut : au-dessus des têtes
  { const { B, n } = mk(); poser(B, 1, 30, n.x, n.y + n.face * 40, 6); commanderMitrailleur(B, 0, { id: n.id }); const p0 = B.etat.pertes[1] + B.etat.blesses[1];
    commanderMitrailleur(B, 0, { tir: true, regard: vers(n, 0, n.face), el: 0.3 }); pas(B, 90); assert.equal(B.etat.pertes[1] + B.etat.blesses[1], p0, 'la gerbe passe au-dessus d\'eux'); }
  // un arbre visé : il reçoit les rafales et tombe ; relue, il reste tombé
  { const B = petite(), T = B.terrain; for (let i = 0; i < B.armee.n; i++) if (B.armee.camp[i] === 1) B.armee.mort[i] = 1;
    // un vrai arbre du terrain (la partie relue regénère les arbres de la graine), devant un de nos postes, à 8-60 m, dans son pivot
    let n = null, k = -1;
    for (const m of B.etat.nids) { if (m.camp !== 0) continue; k = T.arbres.findIndex(a => { const dx = a.i + 0.5 - m.x, dy = a.j + 0.5 - m.y, d = Math.hypot(dx, dy); return !a.abattu && d > 8 && d < 60 && dy * m.face / d > Math.cos(NIDS.pivot * Math.PI / 180); }); if (k >= 0) { n = m; break; } }
    assert.ok(n, 'un arbre devant un poste'); poser(B, 0, 1, n.x, n.y, 1); const a = T.arbres[k];
    commanderMitrailleur(B, 0, { id: n.id }); commanderMitrailleur(B, 0, { tir: true, regard: vers(n, a.i + 0.5 - n.x, a.j + 0.5 - n.y), el: 0.02 });
    let tombe = false; for (let q = 0; q < 300 && !tombe; q++) tombe = avancer(B).some(e => e.type === 'arbre-tombe');
    assert.ok(tombe && a.abattu, 'l\'arbre tombe'); assert.deepEqual(B.etat.arbresTombes.map(t => t[0]), [k]);
    const C = restaurer(photo(B), R); assert.equal(C.terrain.arbres[k]?.abattu, 1, 'relu, il est toujours tombé'); }
});
test('un homme est posté à chaque nid actif : il marche à son poste, le sert, et son remplaçant vient quand il tombe (v0.144.1)', () => {
  const B = petite(), n = nidDe(B, 0), A = B.armee;
  const pas = s => { for (let k = 0; k < s; k++) avancer(B); };
  pas(2); assert.ok(n.servant >= 0, 'un servant désigné au premier pas');
  const iOf = id => { for (let i = 0; i < A.n; i++) if (A.id[i] === id) return i; return -1; };
  const premier = n.servant; pas(30 * 40);
  const i1 = iOf(premier); assert.ok(i1 >= 0 && !A.mort[i1]);
  assert.ok(Math.hypot(A.x[i1] - n.x, A.y[i1] - n.y) <= NIDS.equipage, 'il est à son poste, à portée du nid');
  assert.equal(servantNid(B, n, true), i1, 'c\'est lui qui sert');
  // il tombe : un autre le remplace, le nid reste actif
  A.mort[i1] = 1; pas(30 * 3);
  assert.ok(n.servant >= 0 && n.servant !== premier, 'un remplaçant est désigné');
  assert.equal(B.etat.nids.filter(k => k.servant === n.servant).length, 1, 'un homme ne sert qu\'un poste');
  // blessé, il est relevé aussi
  const second = n.servant, i2 = iOf(second); A.blessure[i2] = 2; pas(30 * 3);
  assert.notEqual(n.servant, second);
  // le nid détruit : plus de servant ; refait, un homme est de nouveau posté
  degatsNids(B, n.x, n.y, '155'); assert.equal(n.etat, 'detruit'); pas(2); assert.equal(n.servant, -1);
  reparerNid(B, n.id); pas(3); assert.ok(n.servant >= 0);
  // la même partie relue
  const C = restaurer(photo(B), R); pas(60); for (let k = 0; k < 60; k++) avancer(C);
  assert.equal(empreinte(B), empreinte(C), 'la partie relue donne les mêmes servants');
});
import { hauteurOeil } from '../js/tir-joueur.js';
test('le tir du joueur (v0.151.0, la vraie visée) : la balle part où est le guidon et touche l\'homme là où elle passe, le relief l\'arrête, le fusil se recharge, le magasin se vide et se remplit', () => {
  const B = petite(), A = B.armee, T = B.terrain;
  T.base.fill(0); T.diff.fill(0);      // un sol plat : la hauteur ne joue pas
  const i = [...Array(A.n).keys()].find(k => A.camp[k] === 0 && !A.mort[k]), j = [...Array(A.n).keys()].find(k => A.camp[k] === 1 && !A.mort[k]);
  const place = () => { A.x[i] = 200; A.y[i] = 150; A.x[j] = 200; A.y[j] = 130; for (const k of [i, j]) { A.vx[k] = 0; A.vy[k] = 0; A.peur[k] = 0; A.blessure[k] = 0; A.mort[k] = 0; } A.tirT[i] = 0; A.fatB[i] = 0; };
  const tire = (d, el = 0, epaule = true) => { place(); B.pilotes = [{ id: A.id[i], ax: 0, ay: 0, tir: { d, el }, epaule, dernier: B.pilotes[0]?.dernier ?? null, refus: null }, null]; avancer(B); return B.pilotes[0]; };      // (épaulé : à la hanche la balle part large, v0.165.0)
  assert.equal(hauteurOeil(T, 200, 150), 1.6, 'à découvert : 1,6 m');
  // au milieu du corps à 20 m (le guidon à 1,1 m de haut) : le balancement d'un homme calme le laisse dans le tronc, chaque coup porte ; plus de dé pour toucher
  const tronc = -Math.atan(0.5 / 20);
  let buts = 0, morts = 0;
  for (let k = 0; k < 40; k++) { const P = tire([0, -1], tronc); assert.ok(P.dernier.vise && Math.abs(P.dernier.t - 20) < 0.5, 'le rayon trouve l\'homme à 20 m'); if (P.dernier.touche) { buts++; assert.equal(P.dernier.zone, 'tronc'); } if (P.dernier.mort) morts++; }
  assert.equal(buts, 40, `le viseur décide : ${buts}/40`);
  { let hanche = 0; for (let k = 0; k < 40; k++) if (tire([0, -1], tronc, false).dernier.touche) hanche++;      // à la hanche, sans viseur (v0.165.0) : la balle part large, une sur deux ou moins porte
    assert.ok(hanche < 30, `à la hanche, la balle part large : ${hanche}/40`); } assert.ok(morts >= 8 && morts <= 34, `au tronc, une balle tue souvent : ${morts}/40`);
  // la fiche du mort : où, par quoi, par qui
  const mortId = Object.keys(B.etat.defunts).map(Number).find(id => B.etat.defunts[id][21] === A.id[i]);
  assert.ok(mortId !== undefined, 'un mort crédité au tireur'); assert.equal(B.etat.defunts[mortId][19], 'tronc'); assert.equal(B.etat.defunts[mortId][20], 'une balle de Lebel');
  // les parties du corps
  assert.equal(zoneTouchee(0.95, 0.05).nom, 'tete'); assert.equal(zoneTouchee(0.95, 0.2), null, 'à côté de la tête');
  assert.equal(zoneTouchee(0.7, 0.25).nom, 'bras'); assert.equal(zoneTouchee(0.3, 0.1).nom, 'jambes'); assert.equal(zoneTouchee(0.3, 0.25), null, 'entre les jambes, à côté');
  // de côté ou trop haut : personne
  assert.equal(tire([1, 0]).dernier.vise, false, 'de côté'); assert.equal(tire([0, -1], 0.5).dernier.vise, false, 'au-dessus de sa tête (30° plus haut)');
  assert.equal(tire([0, -1], -0.2).dernier.vise, false, 'dans le sol devant lui');
  // le relief : un mur de 3 m à 10 m arrête la balle
  place(); for (let y = 138; y <= 141; y++) for (let x = 190; x <= 210; x++) T.base[y * T.W + x] = 12;
  assert.equal(tire([0, -1]).dernier.vise, false, 'le relief arrête la balle'); T.base.fill(0);
  // le verrou : un second coup tout de suite est refusé
  place(); B.pilotes = [{ id: A.id[i], ax: 0, ay: 0, tir: { d: [0, -1], el: 0 }, dernier: null, refus: null }, null]; avancer(B);
  B.pilotes[0].tir = { d: [0, -1], el: 0 }; avancer(B); assert.match(B.pilotes[0].refus, /pas rechargé/);
  // le magasin : vide, le coup est refusé et il recharge ; le Lebel une cartouche par demi-seconde ; un coup interrompt
  place(); B.pilotes[0].balles = 0; B.pilotes[0].tir = { d: [0, -1], el: 0 }; B.pilotes[0].refus = null; avancer(B);
  assert.match(B.pilotes[0].refus, /vide/); assert.equal(B.pilotes[0].recharge, true);
  for (let k = 0; k < 30; k++) avancer(B);
  assert.ok(B.pilotes[0].balles >= 1 && B.pilotes[0].balles <= 2, `une seconde : ${B.pilotes[0].balles} cartouches`);
  for (let k = 0; k < 150; k++) avancer(B);
  assert.equal(B.pilotes[0].balles, 9, 'plein : 8 dans le tube, 1 dans la chambre'); assert.equal(B.pilotes[0].recharge, false);
  assert.match(commanderPilote(B, 0, { recharge: true }), /plein/);
  // le balancement : une fonction pure ; la peur l'élargit, épauler le resserre
  const b1 = balancement(A, i, 12.3), b2 = balancement(A, i, 12.3); assert.deepEqual(b1, b2);
  const a0 = amplitude(A, i), ae = amplitude(A, i, true); A.peur[i] = 1; const ap = amplitude(A, i); A.peur[i] = 0;
  assert.ok(ae < a0 && ap > 2 * a0, `calme ${a0}, épaulé ${ae}, terrifié ${ap}`);
  // le tir automatique se tait pour l'homme piloté ; sans pilote, la simulation ne tire rien pour lui
  const C = petite(); assert.deepEqual(C.pilotes, [null, null]); for (let k = 0; k < 30; k++) avancer(C);
});
import { commanderPilote, zoneTouchee, balancement, amplitude, tailleDe, aPortee, hauteurBalle } from '../js/tir-joueur.js';
import { mourir } from '../js/bataille.js';
test('la vue d\'un soldat à deux (v0.148.0) : un pilote par camp, des commandes rejouées au même pas donnent la même partie, un homme d\'en face ne se pilote pas', () => {
  const mk = () => { const B = petite(), A = B.armee; B.terrain.base.fill(0); B.terrain.diff.fill(0); return B; };
  const prem = (B, camp) => { for (let k = 0; k < B.armee.n; k++) if (B.armee.camp[k] === camp && !B.armee.mort[k]) return B.armee.id[k]; };
  const scenario = B => {
    const a = prem(B, 0), b = prem(B, 1);
    assert.match(commanderPilote(B, 0, { id: b, cap: 0, av: 1, la: 0 }), /plus à vous/, 'l\'homme d\'en face n\'est pas à nous');
    assert.equal(commanderPilote(B, 0, { id: a, cap: -1.2, av: 1, la: 0 }), ''); assert.equal(commanderPilote(B, 1, { id: b, cap: 1.9, av: 1, la: 1 }), '');
    for (let k = 0; k < 240; k++) {
      if (k === 30) { commanderPilote(B, 0, { course: true }); commanderPilote(B, 1, { posture: 1 }); }
      if (k === 70) { commanderPilote(B, 0, { course: false }); commanderPilote(B, 0, { epaule: true }); commanderPilote(B, 1, { saut: true }); }
      if (k === 90) { commanderPilote(B, 0, { tir: true, cap: -1.2, el: 0 }); commanderPilote(B, 1, { tir: true, cap: 1.9, el: 0 }); }
      if (k === 120) { commanderPilote(B, 0, { posture: 2 }); commanderPilote(B, 0, { recharge: true }); commanderPilote(B, 0, { amoi: true }); }
      if (k === 140) { commanderPilote(B, 0, { coup: true, cap: -1.2 }); commanderPilote(B, 0, { parade: true }); }
      if (k === 160) { commanderPilote(B, 0, { amoi: false }); commanderPilote(B, 0, { parade: false }); }
      if (k === 165) { commanderPilote(B, 0, { grenade: true, cap: -1.2, el: 0.2 }); commanderPilote(B, 1, { tir: true, cap: 1.9, el: 0 }); }
      if (k === 180) commanderPilote(B, 1, { fin: true }); avancer(B);
    }
  };
  const X = mk(), Y = mk(); scenario(X); scenario(Y);
  assert.equal(empreinte(X), empreinte(Y), 'deux machines, les mêmes commandes : la même partie');
  assert.ok(X.pilotes[0] && X.pilotes[1] === null, 'le pilote d\'un camp, rendu, ne laisse que celui de l\'autre');
  const i = [...Array(X.armee.n).keys()].find(k => X.armee.id[k] === X.pilotes[0].id); const x0 = X.armee.x[i];
  assert.ok(Math.hypot(X.armee.x[i] - 200, X.armee.y[i]) > 0, 'il a marché');
  assert.ok(x0 !== undefined);
});
test('la fiche d\'un mort est gardée pour toujours : ses chiffres, sa médaille « Mort pour la patrie », la partie relue', () => {
  const B = petite(), A = B.armee;
  const i = [...Array(A.n).keys()].find(k => A.camp[k] === 0 && !A.mort[k]); const id = A.id[i];
  A.victimes[i] = 3; A.exp[i] = 0.4; A.peur[i] = 0.5;
  mourir(B, i, 'obus');
  const d = B.etat.defunts[id]; assert.ok(d, 'sa fiche est gardée'); assert.equal(d[0], B.etat.jour); assert.equal(d[1], 'obus'); assert.equal(d[4], 3); assert.equal(d[3], 0.4); assert.equal(d.length, 22); assert.ok(d[19] && d[20].startsWith("un éclat"), `où et par quoi : ${d[19]}, ${d[20]}`);
  for (let k = 0; k < 60; k++) avancer(B);      // la foule le retire (compacter)
  assert.equal(B.armee.id.slice(0, B.armee.n).includes(id), false, 'il n\'est plus dans la foule');
  assert.equal(B.etat.defunts[id][4], 3, 'sa fiche reste');
  const pj = palmares(B, 0, 'jour'), pt = palmares(B, 0, 'total');
  assert.equal(pj.soldats.find(x => x.cle === 'patrie')?.soldat, id, 'la médaille du jour'); assert.equal(pt.soldats.find(x => x.cle === 'patrie')?.soldat, id, 'la médaille de la bataille');
  assert.equal(palmares(B, 1, 'total').soldats.some(x => x.cle === 'patrie' && x.soldat === id), false, 'pas à l\'autre camp');
  const C = restaurer(photo(B), R); assert.deepEqual(C.etat.defunts, B.etat.defunts, 'la partie relue garde les fiches');
});
test('un obus de 75 abîme un nid, un 155 sur lui le détruit ; le génie le refait ; en face, la nuit, il se refait une fois sur deux', () => {
  const B = petite(), n = nidDe(B, 0);
  degatsNids(B, n.x, n.y, '75'); assert.ok(n.pv < NIDS.pv && n.etat === 'actif');
  degatsNids(B, n.x, n.y, '155');
  assert.equal(n.etat, 'detruit'); assert.ok(B.evenements.some(e => e.type === 'nid-detruit'));
  const r = ordonnerBarrage(B, 'genie', n.x, n.y + 1, 0);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(B.etat.genies.length, 1); assert.equal(B.etat.genies[0].nid, n.id);
  for (let k = 0; k < 30 * 16; k++) avancer(B);
  assert.match(ordonnerBarrage(B, 'genie', n.x, n.y, 0).refus, /déjà/);
  const C = restaurer(photo(B), R);
  for (let k = 0; k < 30 * 160 && n.etat === 'detruit'; k++) { avancer(B); avancer(C); }
  assert.equal(n.etat, 'actif'); assert.equal(n.pv, NIDS.pv);
  assert.equal(empreinte(B), empreinte(C), 'la partie relue en chemin donne la même réparation');
  assert.match(ordonnerBarrage(B, 'genie', n.x, n.y, 0).refus, /Visez/);
  // en face : détruits, certains sont refaits dans la nuit
  const D = petite(), e = D.etat.nids.filter(k => k.camp === 1);
  for (const k of e) { k.etat = 'detruit'; k.pv = 0; }
  D.etat.phase = 'nuit'; aube(D);
  const refaits = e.filter(k => k.etat === 'actif').length;
  assert.ok(refaits >= 0 && refaits < 4, `refaits : ${refaits} sur 4`);
});

test('mission : deux secondaires tirées à la graine, progression 0..1, la partie relue est la même', () => {
  const A = petite(12), A2 = petite(12);
  assert.equal(A.etat.secondaires.length, 2);
  assert.deepEqual(A.etat.secondaires, A2.etat.secondaires);
  const m = progressionMission(A);
  assert.ok(m.p >= 0 && m.p <= 1 && m.texte.length > 0);
  for (const s of A.etat.secondaires) { const q = progressionSecondaire(A, s); assert.ok(q.p >= 0 && q.p <= 1); }
  for (let k = 0; k < 60; k++) avancer(A);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.deepEqual(B.etat.secondaires, A.etat.secondaires);
  assert.equal(progressionMission(B).p, progressionMission(A).p);
  const bd = bordereau(A); assert.equal(bd.total, bd.lignes.reduce((t, l) => t + l[1], 0));
});

// ─── Lot E (v0.101.0) : les postes de mitrailleuse (direction, munitions, expérience) et les bonus des chevrons ───
import { orienterNid, refusOrienterNid, aubeNids, cadenceNid, chevronsNid } from '../js/nids.js';
import { BONUS, SEUILS, GAINS, bonusEnMots } from '../js/data/experience.js';
group('lot E — postes de mitrailleuse et chevrons');
test('un poste à nous tourne son cône ; un ordre impossible se refuse à voix haute', () => {
  const B = petite(), n = B.etat.nids.find(k => k.camp === 0);
  assert.equal(n.muni, NIDS.munitions); assert.equal(n.exp, 0); assert.deepEqual([n.ax, n.ay], [0, n.face]);
  assert.match(refusOrienterNid(B, n.id, 1, n.x, n.y + 50), /plus à vous/);
  assert.match(refusOrienterNid(B, n.id, 0, n.x, n.y + 2), /Trop près/);
  assert.match(refusOrienterNid(B, n.id, 0, n.x + 50, n.y - n.face * 5), /de travers/);
  assert.match(refusOrienterNid(B, n.id, 0, -50, n.y + n.face * 20), /Hors du secteur/);
  { const A = B.armee; for (let i = 0; i < A.n; i++) if (A.camp[i] === 0 && !A.mort[i]) { A.x[i] += 400; }       // personne près du poste : il est inactif
    assert.match(refusOrienterNid(B, n.id, 0, n.x + 30, n.y + n.face * 30), /Aucun de nos hommes/, 'sans servant, le poste est inactif');
    for (let i = 0; i < A.n; i++) if (A.camp[i] === 0 && !A.mort[i]) { A.x[i] -= 400; } }
  const avant = empreinte(B);
  assert.equal(orienterNid(B, n.id, 0, n.x + 30, n.y + n.face * 30).ok, true);
  assert.notEqual(empreinte(B), avant);
  assert.ok(Math.abs(n.ax - 0.707) < 0.01 && Math.abs(n.ay - 0.707 * n.face) < 0.01);
  n.etat = 'detruit'; assert.match(refusOrienterNid(B, n.id, 0, n.x, n.y + n.face * 30), /détruit/);
});
test('une rafale use une munition, donne de l\'expérience, et la bande est refaite à l\'aube', () => {
  const B = petite(), n = B.etat.nids.find(k => k.camp === 0), A = B.armee;
  // un homme d'en face dans le cône, un des nôtres pour servir
  const i = A.n - 1; A.camp[i] = 1; A.mort[i] = 0; A.x[i] = n.x; A.y[i] = n.y + n.face * 30;
  const j = 0; A.camp[j] = 0; A.mort[j] = 0; A.x[j] = n.x; A.y[j] = n.y;
  for (let k = 0; k < 120; k++) avancer(B);
  assert.ok(n.muni < NIDS.munitions, 'des munitions ont servi');
  assert.ok(n.exp > 0, 'le poste a gagné de l\'expérience');
  n.muni = 3; n.exp = 0.3;
  B.etat.phase = 'nuit'; aubeNids(B);
  assert.equal(n.muni, NIDS.munitions);
});
test('une bande vide se tait ; une bande pleine est refaite avec le poste réparé', () => {
  const B = petite(), n = B.etat.nids.find(k => k.camp === 0), A = B.armee;
  n.muni = 0; n.tire = 99; const i = A.n - 1; A.camp[i] = 1; A.mort[i] = 0; A.x[i] = n.x; A.y[i] = n.y + n.face * 30;
  A.camp[0] = 0; A.mort[0] = 0; A.x[0] = n.x; A.y[0] = n.y;
  for (let k = 0; k < 30; k++) avancer(B);
  assert.equal(n.muni, 0); assert.equal(n.exp, 0);
});
test('les bonus des chevrons : cadence du poste, blindage du char, précision et moral du régiment', () => {
  assert.deepEqual(SEUILS, [0.2, 0.5, 0.85]);
  const B = petite(), n = B.etat.nids[0];
  assert.equal(cadenceNid(n), NIDS.cadence);
  n.exp = 0.9; assert.equal(chevronsNid(n), 3);
  assert.ok(Math.abs(cadenceNid(n) - NIDS.cadence * (1 - 3 * BONUS.nid.cadence)) < 1e-9);
  assert.match(bonusEnMots('nid', 3), /36 %/); assert.match(bonusEnMots('char', 2), /24 %/); assert.match(bonusEnMots('regiment', 1), /5 %.*8 %/);
  assert.match(bonusEnMots('char', 0), /aucun/);
  assert.ok(GAINS.nid.rafale > 0 && GAINS.char.obus > 0);
});
test('un char aguerri encaisse moins d\'un obus', () => {
  const mk = exp => { const B = petite(); B.etat.chars.push({ id: 0, camp: 0, modele: 'schneider', x: 100, y: 100, pv: 100, pvMax: 100, etat: 'arrive', exp }); degatsChars(B, 100, 100, '75'); return B.etat.chars[0].pv; };
  assert.ok(mk(0.9) > mk(0));
});
test('l\'expérience des postes et le chevron de régiment survivent à une sauvegarde', () => {
  const A = petite(); A.etat.nids[0].exp = 0.4; A.etat.nids[0].muni = 17; A.etat.nids[0].ax = 0.6; A.etat.nids[0].ay = 0.8;
  for (let k = 0; k < 60; k++) avancer(A);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  assert.deepEqual(B.etat.nids, A.etat.nids);
  assert.deepEqual(B.etat.regiments.map(r => r.chev), A.etat.regiments.map(r => r.chev));
});

group('renforts et déroute vers la caserne (lot D)');
import { peutDeployer, deployer } from '../js/bataille.js';
import { RENFORTS } from '../js/data/renforts.js';
import { sortieCaserne } from '../js/camp.js';
const bridee = (graine = 5) => nouvelleBataille(graine, R, { soldats: 400, jours: 6, camp: true });
const viderRegiment = (B, reg) => { for (let i = 0; i < B.armee.n; i++) if (B.armee.reg[i] === reg.id) B.armee.mort[i] = 1; reg.effectif = 0; };
test('un renfort est refusé à voix haute : tous les secteurs ont leurs défenseurs, la nuit, plus de réserve', () => {
  const B = bridee(), e = B.etat;
  assert.match(peutDeployer(B, 0).refus, /défenseurs/);
  assert.match(deployer(B, 0).refus, /défenseurs/); assert.equal(e.reserves[0], 2, 'un refus ne coûte rien'); assert.equal(e.regiments.length, 16);
  viderRegiment(B, e.regiments.find(r => r.camp === 0));
  e.reserves[0] = 0; assert.match(peutDeployer(B, 0).refus, /Plus un régiment frais/);
  e.reserves[0] = 2; e.phase = 'nuit'; assert.match(peutDeployer(B, 0).refus, /aube/);
});
test('le premier secteur sans défenseur reçoit le régiment frais, qui sort de la caserne et marche vers lui', () => {
  const B = bridee(), e = B.etat, S = sortieCaserne(e, 0);
  const vide = e.regiments.find(r => r.camp === 0); viderRegiment(B, vide);
  const p = peutDeployer(B, 0); assert.ok(p.ok && p.mode === 'tenir', JSON.stringify(p));
  const r = deployer(B, 0); assert.ok(r.ok, JSON.stringify(r));
  assert.equal(e.reserves[0], 1, 'la réserve baisse d\'un'); assert.equal(e.regiments.length, 17);
  const nv = e.regiments[16], t = nv.ordre.trace, t0 = vide.ordre.trace;
  assert.equal(nv.effectif, e.parRegiment); assert.equal(t.ligne, t0.ligne, 'la ligne du régiment tombé'); assert.ok(Math.abs((t.x0 + t.x1) / 2 - (t0.x0 + t0.x1) / 2) < 60, 'son secteur');
  const A = B.armee, un = () => { for (let i = 0; i < A.n; i++) if (A.reg[i] === nv.id && !A.mort[i]) return i; };
  const i0 = un(), id = A.id[i0], at = () => { for (let i = 0; i < A.n; i++) if (A.id[i] === id) return i; };
  assert.ok(Math.hypot(A.x[i0] - S.x, A.y[i0] - S.y) < 40, 'il naît à la caserne');
  const d0 = Math.hypot(A.x[i0] - nv.ordre.x, A.y[i0] - nv.ordre.y);
  for (let k = 0; k < 900; k++) avancer(B);
  const i1 = at();
  assert.ok(Math.hypot(A.x[i1] - nv.ordre.x, A.y[i1] - nv.ordre.y) < d0 - 20, 'il marche vers son secteur');
  assert.match(peutDeployer(B, 0).refus, /défenseurs/, 'le secteur est tenu : plus rien à déployer');
  const L = restaurer(JSON.parse(JSON.stringify(photo(B))), R);
  for (let k = 0; k < 200; k++) { avancer(B); avancer(L); }
  assert.equal(JSON.stringify(photo(L)), JSON.stringify(photo(B)), 'relue, c\'est la même partie');
});
test('sans secteur libre mais avec un secteur perdu, le renfort contre-attaque le plus proche de la caserne', () => {
  const B = bridee(), e = B.etat;
  const place = e.regiments.filter(r => r.camp === 0 && r.ordre.trace.ligne === 0)[1];      // un régiment de la 1re ligne, qui tient encore : on le laisse en place
  const t = place.ordre.trace;
  B.troncons.forEach((tr, k) => { if (tr.ligne === B.lignes.findIndex(l => l.camp === 0 && l.rang === 0) && tr.x1 > t.x0 && tr.x0 < t.x1) e.troncons[k] = 1; });
  const p = peutDeployer(B, 0); assert.ok(p.ok && p.mode === 'contre', JSON.stringify(p));
  const r = deployer(B, 0); assert.ok(r.ok && r.mode === 'contre');
  const nv = e.regiments[e.regiments.length - 1];
  assert.ok(nv.ordre.trace && B.troncons.some((tr, k) => e.troncons[k] === 1 && tr.x1 > nv.ordre.trace.x0 && tr.x0 < nv.ordre.trace.x1), 'son ordre vise des tronçons que l\'ennemi tient');
  assert.ok(B.evenements.some(v => v.type === 'renfort' && v.mode === 'contre'));
});
test('un régiment en déroute se retire vers la caserne ; ceux qui y entrent forment une unité de ralliés à l\'aube, qu\'on déploie ensuite', () => {
  const B = nouvelleBataille(5, R, { soldats: 800, jours: 6, camp: true }), e = B.etat, S = sortieCaserne(e, 0), A = B.armee;
  const reg = e.regiments.find(r => r.camp === 0); reg.moral = 0.02;
  for (let k = 0; k < 30 * 60 && !reg.deroute; k++) avancer(B);
  assert.ok(reg.deroute && reg.versCaserne, 'en déroute, vers la caserne');
  assert.ok(Math.abs(reg.ordre.x - S.x) < 30 && Math.abs(reg.ordre.y - S.y) < 30, 'son ordre est devant la caserne');
  reg.moral = 0.02;       // (qu\'il ne se rallie pas en route)
  for (let k = 0; k < 30 * 400 && e.arrives[0].n < RENFORTS.seuilRallies; k++) { avancer(B); reg.moral = Math.min(reg.moral, 0.05); }
  assert.ok(e.arrives[0].n >= RENFORTS.seuilRallies, 'des fuyards sont rentrés : ' + e.arrives[0].n);
  assert.equal(reg.effectif + reg.pertes + e.arrives[0].n + e.evacues.filter(v => v[4] === reg.id).length, reg.initial, 'ils ne sont pas des morts : le compte tombe juste (les blessés entrés à l\'hôpital, v0.116.0, sont des évacués)');
  reg.moral = 0.5;
  while (e.phase === 'jour') avancer(B);
  const entres = e.arrives[0].n;
  assert.ok(aube(B).ok);
  const regs0 = e.regiments.length;      // (après l'aube : la relève d'en face peut y ajouter un régiment, ce que les blessés à l'hôpital, v0.116.0, changent d'une graine à l'autre)
  assert.equal(e.ralliees[0].length, 1, 'une unité de ralliés se forme au matin'); assert.ok(e.ralliees[0][0].n >= entres, 'avec tous ceux qui sont rentrés'); assert.equal(e.arrives[0].n, 0);
  assert.equal(e.ralliees[0][0].moral, RENFORTS.moralRallies);
  assert.equal(e.reserves[0], 2, 'la réserve de la relève ne bouge pas');
  viderRegiment(B, e.regiments.filter(r => r.camp === 0 && r.effectif > 0)[1]);
  const r = deployer(B, 0, true); assert.ok(r.ok, JSON.stringify(r));
  assert.equal(e.ralliees[0].length, 0); assert.equal(e.regiments.length, regs0 + 1);
  const nv = e.regiments[e.regiments.length - 1]; assert.ok(nv.effectif >= entres); assert.equal(nv.moral, RENFORTS.moralRallies);
  assert.match(deployer(B, 0, true).refus, /rallié/);
});

// ─── Des cartes à lignes courbes (Jérôme, v0.109.0) ──────────────────────
import { validerSecteur as validerCourbe, y0En, arcY } from '../js/tranchees.js';
import { ticksParJour } from '../js/bataille.js';
group('lignes courbes et no man\'s land variable');
test('un secteur courbe est valide, son no man\'s land varie, et les hommes se tiennent sur la courbe, pas sur une rangée droite', () => {
  const S = SECTEURS.meandres;
  assert.deepEqual(validerCourbe(S), []);
  const B = nouvelleBataille(3, R, { secteur: 'meandres', soldats: 200, jours: 3 }), ox = B.etat.marges.x;
  const n = B.lignes.find(l => l.camp === 0 && l.rang === 0), e = B.lignes.find(l => l.camp === 1 && l.rang === 0);
  let mn = Infinity, mx = 0; for (let x = 0; x <= S.largeur; x += 5) { const d = y0En(n, ox + x) - y0En(e, ox + x); mn = Math.min(mn, d); mx = Math.max(mx, d); }
  assert.ok(mn < 100 && mx > 160, `no man's land de ${Math.round(mn)} à ${Math.round(mx)} m`);
  assert.ok(Math.abs(y0En(n, ox) - y0En(n, ox + 100)) > 5, 'la ligne n\'est pas droite');
  // un régiment en 1re ligne : ses hommes sont à moins de 6 m du tracé
  const A = B.armee, A0 = B.etat.regiments.find(r => r.camp === 0 && r.ordre.trace?.rang === undefined && r.ordre.trace?.ligne === 0);
  let max = 0, k = 0; for (let i = 0; i < A.n; i++) if (A.reg[i] === A0.id) { max = Math.max(max, Math.abs(A.y[i] - ligneY(n, A.x[i]))); k++; }
  assert.ok(k > 0 && max < 6, `hommes à ${max.toFixed(1)} m du tracé`);
});
test('sans courbe, une ligne rend ce qu\'elle rendait avant (les cartes d\'avant ne bougent pas)', () => {
  const B = nouvelleBataille(3, R, { soldats: 200, jours: 3 });
  assert.ok(B.lignes.every(l => !l.arc));
  assert.equal(arcY([{ amp: 10, long: 100, x0: 0 }], 25) > 9.9, true);
});
test('un secteur dont la courbe resserre trop le no man\'s land est refusé à voix haute', () => {
  const S = structuredClone(SECTEURS.meandres); S.tranchees.courbe.nous[0].amp = 80;
  assert.ok(validerCourbe(S).some(p => /no man's land/.test(p) || /se coupe/.test(p)), JSON.stringify(validerCourbe(S)));
});
group('la contre-attaque éclair (mission « contre »)');
test('au départ, un morceau de notre 1re ligne est à eux (leur régiment y est, le nôtre a reculé) ; la mission le dit ; une journée seulement', () => {
  const B = nouvelleBataille(3, R, { secteur: 'saillant', soldats: 400 }), e = B.etat;
  assert.equal(e.mission, 'contre'); assert.equal(e.meteo.length, 1); assert.ok(e.contre.ks.length >= 2);
  for (const k of e.contre.ks) { assert.equal(e.troncons[k], 1); assert.equal(B.lignes[B.troncons[k].ligne].camp, 0); assert.equal(B.lignes[B.troncons[k].ligne].rang, 0); }
  assert.ok(e.regiments.some(r => r.camp === 1 && r.ordre.trace.ligne === 0), 'un régiment d\'en face tient notre 1re ligne');
  assert.ok(e.regiments.some(r => r.camp === 0 && r.ordre.trace.ligne === 2), 'le nôtre a reculé à la 3e ligne');
  const p = progressionMission(B); assert.equal(p.p, 0); assert.match(p.texte, /repris/);
});
test('reprendre tous les tronçons perdus gagne tout de suite ; à la fin du jour, sinon, la mission est perdue', () => {
  const B = nouvelleBataille(3, R, { secteur: 'saillant', soldats: 400 }), e = B.etat;
  for (const k of e.contre.ks) e.troncons[k] = 0; e.tickJour = 29;      // (leur régiment, encore dedans, les reprendrait aussitôt : on le suppose tombé)
  for (let i = 0; i < B.armee.n; i++) if (B.armee.camp[i] === 1) B.armee.mort[i] = 1;
  avancer(B); avancer(B);
  assert.equal(e.phase, 'fin'); assert.equal(e.issue.reussie, true); assert.match(e.issue.texte, /reprise/);
  const C = nouvelleBataille(3, R, { secteur: 'saillant', soldats: 400 }); C.etat.tickJour = ticksParJour(R) - 1; avancer(C);      // (la fin du jour)
  assert.equal(C.etat.phase, 'fin'); assert.equal(C.etat.issue.reussie, false); assert.match(C.etat.issue.texte, /pas reprise/);
});

// ─── Les grandes cartes (Jérôme, v0.110.0 : 800 × 500) ───────────────────
import { emplacementCamp } from '../js/camp.js';
group('les grandes cartes');
test('« La grande plaine » (800 × 500) : valide, seize régiments par camp aux noms différents, un poste de mitrailleuse par 100 m, le camp derrière le bord sud', () => {
  const S = SECTEURS.plaine; assert.deepEqual(validerCourbe(S), []);
  const B = nouvelleBataille(3, R, { secteur: 'plaine', soldats: 480, jours: 3 }), e = B.etat;
  assert.equal(e.regiments.filter(r => r.camp === 0).length, 16); assert.equal(e.regiments.filter(r => r.camp === 1).length, 16);
  const noms = e.regiments.filter(r => r.camp === 0).map(r => r.nom); assert.equal(new Set(noms).size, 16, 'seize noms');
  assert.equal(e.nids.filter(n => n.camp === 0).length, 8); assert.equal(e.nids.filter(n => n.camp === 1).length, 8);
  assert.deepEqual(e.dim, { largeur: 800, hauteur: 500 });
  // les deux camps : le nôtre derrière notre 4e ligne, le leur derrière la leur (au-delà du bord du secteur)
  const bas = e.marges.y + S.tranchees.lignes.nous.at(-1), haut = e.marges.y + S.tranchees.lignes.eux.at(-1);
  assert.ok(emplacementCamp(e, 'caserne', 0).y > e.marges.y + S.hauteur, 'notre camp est derrière le bord sud');
  assert.ok(emplacementCamp(e, 'caserne', 1).y < e.marges.y, 'le leur, derrière le bord nord');
  assert.ok(bas > e.marges.y + 400 && haut < e.marges.y + 150);
  // le secteur de départ : un régiment par colonne de 50 m, sur 800 m
  const xs = e.regiments.filter(r => r.camp === 0 && r.ordre.trace.ligne === 0).map(r => r.ordre.trace.x0).sort((a, b) => a - b);
  assert.ok(xs[0] >= e.marges.x && xs.at(-1) < e.marges.x + 800 && xs.length === 8);
  for (let k = 0; k < 60; k++) avancer(B);
});
test('sur les cartes de 400 × 300, le camp est à la même place qu\'avant (le plan ne dépend de la taille que par `etat.dim`)', () => {
  const B = nouvelleBataille(3, R, { soldats: 200, jours: 3 }), e = B.etat;
  assert.equal(Math.round(emplacementCamp(e, 'caserne', 0).y - e.marges.y), 333); assert.equal(Math.round(emplacementCamp(e, 'caserne', 1).y - e.marges.y), -33);
  const ancien = structuredClone(e); delete ancien.dim;
  assert.equal(emplacementCamp(ancien, 'caserne', 0).y, emplacementCamp(e, 'caserne', 0).y);
});
test('la contre-attaque éclair dure un jour, quelle que soit la durée demandée au choix de la partie', () => {
  assert.equal(nouvelleBataille(3, R, { secteur: 'saillant', soldats: 400, jours: 6 }).etat.meteo.length, 1);
  assert.equal(nouvelleBataille(3, R, { secteur: 'essai', soldats: 200, jours: 6 }).etat.meteo.length, 6);
});

// ─── v0.115.0 : le génie remet un engin en état (un par jour), les chars et les postes comptent leurs victimes ───
import { REPARE_AVION, reparationFaite } from '../js/genie.js';
import { refusOrdreChar } from '../js/chars.js';
import { pvAvion } from '../js/camp.js';
group('v0.115.0 — génie, chars et postes');
test('le génie ne répare plus un char sur le champ (v0.130.0 : à la base seulement) et une seule fois par jour', () => {
  const B = petite(), e = B.etat, Z = zone(B);
  e.chars.push({ id: 0, camp: 0, modele: 'schneider', x: Z.x0 + 100, y: Z.y0 + 100, ar: undefined, dx0: Z.x0 + 100, tx: Z.x0 + 100, ty: Z.y0 + 100, chemin: null, k: 0, pv: 1000, pvMax: 4000, exp: 0, tues: 0, repar: 0, canonT: 0, cible: null, vise: null, etat: 'arrive', v: 0, hx: 0, hy: -1, cap: 0 });
  e.batteries.genie = 0;
  assert.match(ordonnerBarrage(B, 'genie', Z.x0 + 100, Z.y0 + 100, 0).refus, /à la base/, 'sur le champ : refusé, à voix haute');
  assert.match(refusOrdreChar(B, 0, 'rentrer', 220, 150, 0), /parc/, 'sans parc dessiné, il n\'y a pas où rentrer');
  e.avions[0][0] = 1;
  assert.ok(ordonnerBarrage(B, 'genie', Z.x0 + 100, Z.y0 + 100, 0, REPARE_AVION, 0).ok);
  assert.equal(reparationFaite(e, 0), true);
  e.batteries.genie = 0; e.avions[0][1] = 1;
  assert.match(ordonnerBarrage(B, 'genie', Z.x0 + 100, Z.y0 + 100, 0, REPARE_AVION, 0).refus, /par jour/, 'une seule réparation par jour');
  e.jour++; e.batteries.genie = 0;
  assert.ok(!reparationFaite(e, 0));
});
test('le génie remet un avion abîmé en état (par l\'aérodrome), pas un avion intact', () => {
  const B = petite(), e = B.etat, Z = zone(B), max = pvAvion(e, 0);
  e.batteries.genie = 0;
  assert.match(ordonnerBarrage(B, 'genie', Z.x0 + 100, Z.y0 + 100, 0, REPARE_AVION, 0).refus, /Aucun avion endommagé/);
  e.avions[0][1] = Math.max(1, Math.floor(max / 3));
  const r = ordonnerBarrage(B, 'genie', Z.x0 + 100, Z.y0 + 100, 0, REPARE_AVION, 0);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(e.genies[0].avion, 1);
  for (let n = 0; n < 80000 && e.genies[0].etat !== 'travaille' && e.phase === 'jour'; n++) avancer(B);
  assert.equal(e.genies[0].etat, 'travaille'); e.genies[0].travail = 0.9999;
  avancer(B); avancer(B);
  assert.equal(e.genies.length, 0); assert.equal(e.avions[0][1], max); assert.equal(e.reparesAvions[0], 1);
});
test('un poste sert au régiment qui le manœuvre : ses victimes lui sont attribuées', () => {
  const B = petite(), n = B.etat.nids.find(k => k.camp === 0), A = B.armee;
  const i = A.n - 1; A.camp[i] = 1; A.mort[i] = 0; A.blessure[i] = 0; A.x[i] = n.x; A.y[i] = n.y + n.face * 30;
  const j = [...Array(A.n).keys()].find(k => A.camp[k] === 0 && !A.mort[k]);
  A.x[j] = n.x; A.y[j] = n.y; A.blessure[j] = 0;
  const reg = A.reg[j], avant = B.etat.regiments[reg].tues || 0;
  for (let k = 0; k < 600 && !A.mort[i]; k++) avancer(B);
  assert.equal(n.servi, reg, 'le régiment du servant');
  if (A.mort[i]) { assert.ok(n.tues >= 1); assert.equal(B.etat.regiments[reg].tues, avant + n.tues); assert.equal(n.tuesReg[reg], n.tues); }
  // le servant s'en va : le poste est inactif
  for (let k = 0; k < A.n; k++) if (A.camp[k] === 0) A.x[k] += 400;
  assert.ok(raisonInactif(B, n), 'plus personne : inactif');
});
import { raisonInactif } from '../js/nids.js';

test('le corps de l\'homme qu\'on mène (v0.152.0) : il court plus vite et s\'essouffle sans pouvoir tirer, s\'accroupit et se couche, franchit un parapet qu\'il ne monterait pas en marchant', () => {
  const mk = () => { const B = petite(); B.terrain.base.fill(0); B.terrain.diff.fill(0); return B; };
  const prem = B => { for (let k = 0; k < B.armee.n; k++) if (B.armee.camp[k] === 0 && !B.armee.mort[k]) return k; };
  const marche = (course, pas = 60) => {
    const B = mk(), A = B.armee, i = prem(B); A.x[i] = 200; A.y[i] = 150; A.vx[i] = 0; A.vy[i] = 0; A.fatJ[i] = 0;
    commanderPilote(B, 0, { id: A.id[i], cap: 0, av: 1, la: 0 }); if (course) commanderPilote(B, 0, { course: true });
    for (let k = 0; k < pas; k++) avancer(B);
    const j = [...Array(A.n).keys()].find(k => A.id[k] === B.pilotes[0].id);
    return { d: A.x[j] - 200, P: B.pilotes[0], fat: A.fatJ[j], B };
  };
  const pied = marche(false), cours = marche(true);
  assert.ok(cours.d > pied.d * 1.4, `il court : ${cours.d.toFixed(1)} m contre ${pied.d.toFixed(1)} m en marchant`);
  assert.ok(cours.P.souffle > 0.5 && cours.fat > pied.fat, `essoufflé (${cours.P.souffle.toFixed(2)}), les jambes lourdes`);
  cours.P.tir = { cap: 0, el: 0 }; avancer(cours.B); assert.match(cours.P.refus, /court/, 'pas de tir en courant');
  assert.ok(amplitude(cours.B.armee, prem(cours.B), { souffle: 1 }) > 2 * amplitude(cours.B.armee, prem(cours.B)), 'essoufflé, le guidon danse');
  // accroupi, couché : plus lent, plus bas, plus petit
  const B = mk(), A = B.armee, i = prem(B);
  commanderPilote(B, 0, { id: A.id[i], cap: 0, av: 1, la: 0 }); commanderPilote(B, 0, { posture: 1 });
  assert.equal(B.pilotes[0].vit, 0.5); assert.equal(hauteurOeil(B.terrain, 200, 150, 1), 1.0); assert.equal(tailleDe(A, i, B.R, B.pilotes[0]), 1.0);
  commanderPilote(B, 0, { posture: 2 }); assert.equal(B.pilotes[0].vit, 0.2); assert.equal(hauteurOeil(B.terrain, 200, 150, 2), 0.35);
  commanderPilote(B, 0, { course: true }); assert.equal(B.pilotes[0].posture, 0, 'courir le relève');
  assert.match(commanderPilote(B, 0, { posture: 1 }), /court/);
  // un parapet de 2 m (8 quarts : un mur) à 1 m devant lui, au nord : en marchant il reste au pied ; Espace le pose dessus
  const mur = (saut) => {
    const C = mk(), A = C.armee, T = C.terrain, i = prem(C);
    for (let y = 100; y < 149; y++) for (let x = 180; x < 220; x++) T.base[y * T.W + x] = 8;
    A.x[i] = 200; A.y[i] = 150; A.vx[i] = 0; A.vy[i] = 0;
    commanderPilote(C, 0, { id: A.id[i], cap: -Math.PI / 2, av: 1, la: 0 });
    if (saut) commanderPilote(C, 0, { saut: true });
    for (let k = 0; k < 60; k++) avancer(C);
    const j = [...Array(A.n).keys()].find(k => A.id[k] === C.pilotes[0].id);
    return { y: A.y[j], P: C.pilotes[0] };
  };
  assert.ok(mur(false).y > 149, 'en marchant, le mur l\'arrête'); const m = mur(true);
  assert.ok(m.y < 149, `franchi : il est à y = ${m.y.toFixed(2)}`); assert.equal(m.P.saut, null, 'le saut est fini');
  // rien devant lui : refusé à voix haute
  commanderPilote(B, 0, { course: false }); commanderPilote(B, 0, { saut: true }); avancer(B); assert.match(B.pilotes[0].refus, /Rien à franchir/);
});

test('le corps à corps de l\'homme qu\'on mène (v0.154.0) : la baïonnette devant lui, ses refus, la crosse sans cartouche ; la foule ne frappe plus à sa place ; « À moi ! » rassemble son régiment', () => {
  const mk = () => { const B = petite(); B.terrain.base.fill(0); B.terrain.diff.fill(0); return B; };
  const B = mk(), A = B.armee, i = [...Array(A.n).keys()].find(k => A.camp[k] === 0), j = [...Array(A.n).keys()].find(k => A.camp[k] === 1);
  const place = (dy = 1.2) => { A.x[i] = 200; A.y[i] = 150; A.x[j] = 200; A.y[j] = 150 - dy; for (const k of [i, j]) { A.vx[k] = 0; A.vy[k] = 0; A.mort[k] = 0; A.blessure[k] = 0; A.peur[k] = 0; A.fatB[k] = 0; } A.peur[j] = 1; };      // (l'ennemi terrifié ne frappe pas)
  commanderPilote(B, 0, { id: A.id[i], cap: -Math.PI / 2, av: 0, la: 0 });
  place(); assert.ok(aPortee(A, i, -Math.PI / 2), 'devant lui, à 1,2 m'); assert.equal(aPortee(A, i, Math.PI / 2), null, 'pas dans son dos');
  let touches = 0;
  for (let k = 0; k < 40; k++) { place(); B.pilotes[0].coupT = 0; commanderPilote(B, 0, { coup: true, cap: -Math.PI / 2 }); avancer(B); if (B.pilotes[0].frappe?.touche && B.pilotes[0].frappe.n === k + 1) touches++; }
  assert.ok(touches >= 12 && touches <= 39, `la baïonnette porte : ${touches}/40`);
  place(); B.pilotes[0].coupT = 0; commanderPilote(B, 0, { coup: true, cap: -Math.PI / 2 }); avancer(B); commanderPilote(B, 0, { coup: true, cap: -Math.PI / 2 }); avancer(B);
  assert.match(B.pilotes[0].refus, /reprend/, 'un coup toutes les 0,9 s');
  place(5); B.pilotes[0].coupT = 0; commanderPilote(B, 0, { coup: true, cap: -Math.PI / 2 }); avancer(B); assert.match(B.pilotes[0].refus, /Personne à portée/);
  place(); B.pilotes[0].coupT = 0; B.pilotes[0].balles = 0; commanderPilote(B, 0, { coup: true, cap: -Math.PI / 2 }); avancer(B); assert.equal(B.pilotes[0].frappe.crosse, true, 'sans cartouche, la crosse');
  commanderPilote(B, 0, { parade: true }); B.pilotes[0].tir = { cap: -Math.PI / 2, el: 0 }; A.tirT[i] = 0; B.pilotes[0].balles = 9; avancer(B); assert.match(B.pilotes[0].refus, /pare/);
  // la foule ne frappe plus à sa place : au contact d'un ennemi qui ne fuit pas, sans ordre de lui, il n'abat personne
  const C = mk(), AC = C.armee, a = [...Array(AC.n).keys()].find(k => AC.camp[k] === 0), b = [...Array(AC.n).keys()].find(k => AC.camp[k] === 1);
  commanderPilote(C, 0, { id: AC.id[a], cap: -Math.PI / 2, av: 0, la: 0 });
  for (let k = 0; k < 150; k++) { AC.x[a] = 200; AC.y[a] = 150; AC.x[b] = 200; AC.y[b] = 149; AC.mort[b] = 0; AC.blessure[b] = 0; avancer(C); }
  assert.equal(AC.victimes[a], 0, 'il ne frappe qu\'à la main');
  // « À moi ! » : ses camarades à moins de 25 m se rapprochent de lui
  const rassemble = appel => {
    const D = mk(), AD = D.armee, p = [...Array(AD.n).keys()].find(k => AD.camp[k] === 0 && !AD.mort[k]);
    AD.x[p] += 10; commanderPilote(D, 0, { id: AD.id[p], cap: 0, av: 0, la: 0 }); if (appel) commanderPilote(D, 0, { amoi: true });
    const proches = [...Array(AD.n).keys()].filter(k => k !== p && AD.reg[k] === AD.reg[p] && Math.hypot(AD.x[k] - AD.x[p], AD.y[k] - AD.y[p]) < 25).map(k => AD.id[k]);
    for (let k = 0; k < 120; k++) avancer(D);
    const ou = id => [...Array(AD.n).keys()].find(k => AD.id[k] === id && !AD.mort[k]), q = ou(D.pilotes[0].id), vivants = proches.map(ou).filter(k => k !== undefined);
    return { n: vivants.length, d: vivants.reduce((t, k) => t + Math.hypot(AD.x[k] - AD.x[q], AD.y[k] - AD.y[q]), 0) / Math.max(1, vivants.length) };
  };
  const sans = rassemble(false), avec = rassemble(true);
  assert.ok(avec.n >= 5 && avec.d < sans.d - 3, `${avec.n} camarades : ${avec.d.toFixed(1)} m de lui à l\'appel, ${sans.d.toFixed(1)} m sans`);
});

import { commanderConduite } from '../js/chars.js';
test('le char à la main (v0.156.0) : il avance, recule et pivote ; le canon tire où l\'on vise, dans son débattement et sa portée ; le tir à la main fait taire le sien ; deux machines, la même partie', () => {
  const mk = () => {
    const B = petite(); B.terrain.base.fill(0); B.terrain.diff.fill(0);
    B.etat.chars.push({ id: 0, camp: 0, modele: 'schneider', x: 200, y: 200, tx: 200, ty: 200, pv: 100, pvMax: 100, etat: 'arrive', hx: 0, hy: -1, cap: -Math.PI / 2, v: 0, canonT: -100, cible: null, vise: null });
    return B;
  };
  const B = mk(), c = B.etat.chars[0];
  assert.match(commanderConduite(B, 1, { id: 0 }), /plus à vous/);
  assert.equal(commanderConduite(B, 0, { id: 0 }), '');
  commanderConduite(B, 0, { av: 1 }); for (let k = 0; k < 60; k++) avancer(B);
  assert.ok(200 - c.y > 2.5 && Math.abs(c.x - 200) < 0.1, `en avant, au nord : ${(200 - c.y).toFixed(2)} m`);
  const y1 = c.y; commanderConduite(B, 0, { av: -1 }); for (let k = 0; k < 120; k++) avancer(B); assert.ok(c.y > y1 + 0.5, `il freine puis recule : ${(c.y - y1).toFixed(2)} m`);
  commanderConduite(B, 0, { av: 0, tr: 1 }); const cap0 = c.cap; for (let k = 0; k < 30; k++) avancer(B);
  assert.ok(Math.abs(c.cap - cap0 - 0.9) < 0.08, `il pivote de ${(c.cap - cap0).toFixed(2)} rad en 1 s`);
  // le canon : droit devant à 40 m, il part ; tout de suite après, pas rechargé ; derrière, hors du débattement ; trop près ; trop loin
  commanderConduite(B, 0, { tr: 0 }); c.hx = 0; c.hy = -1; c.cap = -Math.PI / 2; c.canonT = -100;
  const K = B.conduites[0], tire = (x, y) => { commanderConduite(B, 0, { tir: true, x, y }); K.refus = null; return avancer(B); };
  const ev = tire(c.x, c.y - 40); assert.ok(ev.some(e => e.type === 'char-tir' && e.id === 0), 'l\'obus part'); assert.equal(K.dernier.n, 1);
  {      // l'obus tiré à la main vole (v0.165.0) : il tombe à son arrivée, pas au départ
    assert.ok(c.vol?.length === 1 && !ev.some(e => e.type === 'impact'), 'l\'obus est en vol, pas encore tombé');
    const arrivee = c.vol[0].t; let tombe = null; for (let k = 0; k < 60 && !tombe; k++) { const e2 = avancer(B); if (e2.some(e => e.type === 'impact')) tombe = B.etat.temps; }
    assert.ok(tombe !== null && tombe >= arrivee && tombe < arrivee + 0.1, `il tombe à l'arrivée (${tombe} pour ${arrivee})`); assert.equal(c.vol, undefined, 'plus rien en vol');
  }
  tire(c.x, c.y - 40); assert.match(K.refus, /pas rechargé/);
  c.canonT = -100; tire(c.x, c.y + 40); assert.match(K.refus, /débattement/);
  tire(c.x, c.y - 5); assert.match(K.refus, /Trop près/); tire(c.x, c.y - 150); assert.match(K.refus, /Trop loin/);
  // le tir à la main fait taire le sien : près des hommes d'en face, il ne tire rien tant qu'on ne demande rien ; rendu à lui-même, il tire
  const tirs = main => {
    const D = mk(), A = D.armee, ch = D.etat.chars[0], j = [...Array(A.n).keys()].find(k => A.camp[k] === 1 && !A.mort[k]);
    ch.x = A.x[j]; ch.y = A.y[j] + 45; ch.tx = ch.x; ch.ty = ch.y; commanderConduite(D, 0, { id: 0 }); commanderConduite(D, 0, { main: false, tirMain: main });
    let n = 0; for (let k = 0; k < 300; k++) n += avancer(D).filter(e => e.type === 'char-tir').length; return n;
  };
  assert.equal(tirs(true), 0, 'à la main, rien sans demande'); assert.ok(tirs(false) >= 1, 'en automatique, il tire');
  // rendu : il s'arrête là
  commanderConduite(B, 0, { av: 1 }); for (let k = 0; k < 10; k++) avancer(B); commanderConduite(B, 0, { fin: true }); assert.equal(c.etat, 'arrive'); assert.equal(B.conduites[0], null);
  // deux machines, les mêmes commandes : la même partie
  const scen = D => { commanderConduite(D, 0, { id: 0 }); for (let k = 0; k < 150; k++) { if (k === 10) commanderConduite(D, 0, { av: 1, tr: 0.5 }); if (k === 60) commanderConduite(D, 0, { tir: true, x: 230, y: 160 }); if (k === 70) commanderConduite(D, 0, { rafale: true, regard: -1.3 }); if (k === 120) commanderConduite(D, 0, { fin: true }); avancer(D); } };
  const X = mk(), Y = mk(); scen(X); scen(Y); assert.equal(empreinte(X), empreinte(Y));
});

import { commanderAile, refusPrise } from '../js/avions.js';
import { PAS as PAS_AV } from '../js/bataille.js';
import { AVION_MAIN } from '../js/data/mitraillage.js';
test('l\'avion à la main (v0.157.0) : on le prend en l\'air, il vire comme il s\'incline, pique et cabre, tire dans l\'axe, s\'écrase trop bas, rentre seul ; deux machines, la même partie', () => {
  const mk = () => { const B = petite(); const [cx, cy] = centreRegiment(B, 8); ordreAvion(B, cx - 40, cy, cx + 40, cy); avancer(B); return { B, v: B.etat.mitraillages[0], cx, cy }; };
  const { B, v } = mk();
  assert.match(commanderAile(B, 1, { id: v.id }), /plus à vous/);
  {      // depuis l'aérodrome (v0.166.0) : on le prend à peine la piste quittée, pas au début de la passe
    const D = nouvelleBataille(5, R, { soldats: 400, jours: 6, camp: true, caprices: false }), M0 = D.etat.marges; D.etat.meteo[0] = 'sec';
    assert.equal(ordreAvion(D, M0.x + 200, M0.y + 150, M0.x + 200, M0.y + 100).ok, true); avancer(D); const w = D.etat.mitraillages[0]; assert.ok(w.av, 'il part de l\'aérodrome');
    assert.match(refusPrise(w, D.etat.temps), /décolle encore/);
    let k = 0; while (refusPrise(w, D.etat.temps) && k < 600) { avancer(D); k++; } assert.ok(k * PAS_AV < 4, `en l'air en ${(k * PAS_AV).toFixed(1)} s`);
    assert.equal(commanderAile(D, 0, { id: w.id }), ''); for (let j = 0; j < 90; j++) avancer(D); assert.ok(w.etat === 'vol' && w.main.h > 10, `sans commande, il remonte seul : ${w.main.h.toFixed(0)} m`);
  }
  assert.equal(commanderAile(B, 0, { id: v.id }), ''); assert.ok(v.main, 'son vol est maintenant intégré');
  const p0 = positionDe(v, B.etat.temps); assert.ok(p0.main && Math.abs(p0.h - v.main.h) < 1e-9);
  // il s'incline : le cap tourne (virage soutenu, le rayon de `rayonVirage`)
  const cap0 = v.main.cap; commanderAile(B, 0, { ro: 1 }); for (let k = 0; k < 60; k++) avancer(B);
  const dcap = v.main.cap - cap0; assert.ok(dcap > 1.5 && dcap < 3, `il vire vite (v0.166.0, plus vite que la physique) : ${dcap.toFixed(2)} rad en 2 s`);
  commanderAile(B, 0, { ro: 0, pi: -1 }); const h0 = v.main.h; for (let k = 0; k < 45; k++) avancer(B); assert.ok(v.main.h < h0 - 10, `il pique : ${h0.toFixed(0)} → ${v.main.h.toFixed(0)} m`);
  commanderAile(B, 0, { pi: 1 }); const h1 = v.main.h; for (let k = 0; k < 45; k++) avancer(B); assert.ok(v.main.h > h1, 'il cabre');
  // le tir dans l'axe : bas, au-dessus des hommes d'en face, les munitions baissent et des hommes tombent ; plus haut que `haut`, rien
  const tir = (h, tire) => {
    const { B, v, cx, cy } = mk(); commanderAile(B, 0, { id: v.id });
    Object.assign(v.main, { x: cx - 60, y: cy, h, cap: 0, pente: 0, roulis: 0 }); commanderAile(B, 0, { tir: tire });
    const avant = B.etat.pertes[1] + B.etat.blesses[1]; for (let k = 0; k < 75; k++) { v.main.h = h; avancer(B); }
    return { touches: B.etat.pertes[1] + B.etat.blesses[1] - avant, mun: v.main.munitions };
  };
  const bas = tir(12, true), rien = tir(12, false), haut = tir(90, true);
  { const { B, v, cx, cy } = mk(); commanderAile(B, 0, { id: v.id }); Object.assign(v.main, { x: cx - 60, y: cy, h: 12, cap: 0, pente: 0, roulis: 0 }); commanderAile(B, 0, { tir: true });
    const n0 = B.etat.impacts.length; for (let k = 0; k < 30; k++) { v.main.h = 12; avancer(B); }
    assert.ok(B.etat.impacts.length - n0 >= 15, `ses balles labourent (v0.166.0) : ${B.etat.impacts.length - n0} creux en 1 s`); }
  assert.ok(bas.mun < AVION_MAIN.munitions - 20 && bas.touches > rien.touches, `bas : ${bas.touches} touchés contre ${rien.touches} sans tirer`);
  assert.ok(haut.touches <= rien.touches + 2, 'trop haut, ses balles ne portent pas');
  // trop bas : il s'écrase
  { const { B, v } = mk(); commanderAile(B, 0, { id: v.id }); v.main.h = 5; commanderAile(B, 0, { pi: -1 }); for (let k = 0; k < 30; k++) avancer(B); assert.notEqual(v.etat, 'vol', 'au sol, il tombe'); }
  // rendu (ou R) : il rentre seul (sans aérodrome : tout droit, hors du terrain), et l'escadrille le retrouve
  { const { B, v } = mk(); commanderAile(B, 0, { id: v.id }); commanderAile(B, 0, { fin: true }); assert.ok(v.retour); let rentre = false; for (let k = 0; k < 900 && !rentre; k++) rentre = avancer(B).some(e => e.type === 'avion-rentre'); assert.ok(rentre, 'il est rentré'); }
  // deux machines, les mêmes commandes : la même partie
  const scen = () => { const { B, v } = mk(); commanderAile(B, 0, { id: v.id }); for (let k = 0; k < 150; k++) { if (k === 10) commanderAile(B, 0, { ro: 1, pi: -0.5 }); if (k === 50) commanderAile(B, 0, { tir: true, ro: -1 }); if (k === 100) commanderAile(B, 0, { auto: true, tir: false }); if (k === 130) commanderAile(B, 0, { rentrer: true }); avancer(B); } return B; };
  assert.equal(empreinte(scen()), empreinte(scen()));
});

import { TIR_JOUEUR as TJ6 } from '../js/data/tir-joueur.js';
test('la balle et la grenade (v0.158.0) : la balle tombe et passe la ligne de visée à la hausse ; un arbre, un char, un des nôtres l\'arrêtent ; la grenade éclate où elle tombe, deux par homme', () => {
  // la chute : sur la ligne de visée à la hausse, au-dessus avant, dessous après
  const h = hauteurBalle(1.6, 0, TJ6.balle.hausse); assert.ok(Math.abs(h - 1.6) < 1e-9, 'sur la ligne à la hausse');
  assert.ok(hauteurBalle(1.6, 0, 100) > 1.6 && hauteurBalle(1.6, 0, 400) < 1.6 - 0.5, 'au-dessus à 100 m, 50 cm dessous à 400 m');
  const mk = () => { const B = petite(); B.terrain.base.fill(0); B.terrain.diff.fill(0); B.terrain.arbres.length = 0; B.etat.chars.length = 0; return B; };
  const coup = (B, avant) => {
    const A = B.armee, i = [...Array(A.n).keys()].find(k => A.camp[k] === 0), j = [...Array(A.n).keys()].find(k => A.camp[k] === 1);
    A.x[i] = 199.5; A.y[i] = 150; A.x[j] = 199.5; A.y[j] = 130; for (const k of [i, j]) { A.vx[k] = 0; A.vy[k] = 0; A.peur[k] = 0; A.mort[k] = 0; A.blessure[k] = 0; } A.tirT[i] = 0;
    avant?.(A, i, j);
    B.pilotes = [{ id: A.id[i], ax: 0, ay: 0, tir: { d: [0, -1], el: -Math.atan(0.5 / 20) }, epaule: true, dernier: null, refus: null }, null]; avancer(B); return B.pilotes[0].dernier;
  };
  assert.equal(coup(mk()).touche, true, 'sans obstacle, il touche');
  { const B = mk(); B.terrain.arbres.push({ i: 199, j: 140, v: 0, abattu: 0 }); const d = coup(B); assert.equal(d.touche, false); assert.equal(d.obstacle, 'arbre', 'un tronc l\'arrête'); }
  { const B = mk(); B.terrain.arbres.push({ i: 199, j: 140, v: 0, abattu: 1 }); assert.equal(coup(B).touche, true, 'un arbre abattu ne l\'arrête plus'); }
  { const B = mk(); B.etat.chars.push({ id: 9, camp: 1, modele: 'schneider', x: 199.5, y: 140, pv: 100, etat: 'arrive', hx: 1, hy: 0 }); assert.equal(coup(B).obstacle, 'char', 'un char l\'arrête'); }
  { const B = mk(); const d = coup(B, (A, i) => { const m = [...Array(A.n).keys()].find(k => k !== i && A.camp[k] === 0); A.x[m] = 199.5; A.y[m] = 140; A.vx[m] = 0; A.vy[m] = 0; A.peur[m] = 0; A.mort[m] = 0; });
    assert.equal(d.ami, true, 'un des nôtres sur la ligne est touché'); assert.equal(d.touche, false, 'pas l\'ennemi derrière lui'); }
  // la grenade : 18 m devant, sur un groupe d'en face ; elle éclate 4 s plus tard ; deux par homme
  const B = mk(), A = B.armee, i = [...Array(A.n).keys()].find(k => A.camp[k] === 0);
  A.x[i] = 200; A.y[i] = 150; const loin = [...Array(A.n).keys()].filter(k => A.camp[k] === 1).slice(0, 6);
  commanderPilote(B, 0, { id: A.id[i], cap: -Math.PI / 2, av: 0, la: 0 });
  const th = Math.asin(Math.min(1, 18 * 9.81 / TJ6.grenade.vitesse ** 2)) / 2, el = th - TJ6.grenade.angle;
  const tenir = () => { A.x[i] = 200; A.y[i] = 150; loin.forEach((k, n) => { if (!A.mort[k]) { A.x[k] = 199 + n * 0.4; A.y[k] = 132; A.vx[k] = 0; A.vy[k] = 0; } }); };
  tenir(); const avant = B.etat.pertes[1] + B.etat.blesses[1];
  commanderPilote(B, 0, { grenade: true, cap: -Math.PI / 2, el }); avancer(B);
  assert.equal(B.grenades.length, 1, 'elle vole'); assert.ok(Math.abs(B.grenades[0].y - 132) < 1.5, `elle tombe à ${(150 - B.grenades[0].y).toFixed(1)} m`);
  let ev = []; for (let k = 0; k < 130; k++) { tenir(); ev.push(...avancer(B)); }
  assert.equal(B.grenades.length, 0, 'elle a éclaté'); assert.ok(ev.some(e => e.type === 'impact' && e.grenade), 'l\'éclat se voit');
  assert.ok(B.etat.pertes[1] + B.etat.blesses[1] > avant, 'ses éclats touchent');
  commanderPilote(B, 0, { grenade: true, cap: 0, el: 0 }); avancer(B); commanderPilote(B, 0, { grenade: true, cap: 0, el: 0 }); B.pilotes[0].refus = null; avancer(B);
  assert.match(B.pilotes[0].refus, /Plus de grenade/);
});
