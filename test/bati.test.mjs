// Les bâtiments du champ et les routes (labo, 4 déc. 2026 : js/bati.js, js/routes.js) : la graine fait le bâtiment, un obus l'abîme, ce qui
// n'est plus porté tombe, les gravats s'usent ; une route prend ses trous. Logique pure, sans navigateur.
import { readFileSync } from 'node:fs';
import { genererBati, abimer, debout, user, contient, sommet, etatPiece, allumer, bruler, enFeu, foyers, combustible, chauffer } from '../js/bati.js';
import { genererRoute, abimerRoute, trace, cellules, etatCellule } from '../js/routes.js';
import { boitesPiece, boitesGravat } from '../js/rendu/bati.js';
import { boitesRoute } from '../js/rendu/routes.js';

const fini = o => Object.values(o).every(v => typeof v !== 'number' || Number.isFinite(v));
const photo = b => JSON.stringify(b.pieces.map(p => [p.pv, p.tombe, p.pend ?? 0, p.renverse ?? 0])) + JSON.stringify(b.gravats);

group('bâtiments du champ');
test('la même graine donne le même bâtiment, une autre graine un autre ; rien n\'est NaN', () => {
  for (const s of ['maison', 'ferme', 'eglise']) {
    assert.equal(JSON.stringify(genererBati(s, 7).pieces), JSON.stringify(genererBati(s, 7).pieces));
    assert.notEqual(JSON.stringify(genererBati(s, 7).resume), JSON.stringify(genererBati(s, 8).resume));
    for (let g = 1; g <= 30; g++) for (const p of genererBati(s, g).pieces) assert.ok(fini(p) && Number.isFinite(p.bx + p.bz + p.r), `${s} ${g} ${p.type}`);
  }
});
test('trente maisons : plusieurs matériaux, toits, hauteurs, longueurs', () => {
  const vus = { mat: new Set(), toit: new Set(), etages: new Set(), L: new Set() };
  for (let g = 1; g <= 30; g++) { const r = genererBati('maison', g).resume; for (const k of Object.keys(vus)) vus[k].add(r[k]); }
  assert.ok(vus.mat.size >= 3 && vus.toit.size >= 2 && vus.etages.size === 2 && vus.L.size >= 5, JSON.stringify(Object.fromEntries(Object.entries(vus).map(([k, v]) => [k, [...v]]))));
});
test('sans coup rien ne tombe ; un obus loin ne touche rien', () => {
  const b = genererBati('ferme', 3), n = b.pieces.length, r = abimer(b, 500, 0, 500, '220', 1);
  assert.equal(r.touchees, 0); assert.equal(debout(b), n);
});
test('la cascade : abattre le rez-de-chaussée fait tomber l\'étage, les fermes et le toit faute d\'appui ; un plancher privé d\'un mur pend', () => {
  let b, C; for (let g = 1; g < 40; g++) { b = genererBati('maison', g); C = b.corps[0]; if (C.n === 2) break; }
  for (let x = 0.5; x < C.L; x += 2) abimer(b, x, 1, -1.5, '155', 10 + x * 2);
  const appui = t => b.pieces.filter(p => p.tombe && p.cause === 'appui' && p.type === t).length;
  assert.ok(appui('mur') > 0 && appui('toit') > 0, `murs ${appui('mur')}, toit ${appui('toit')}`);
  assert.ok(b.pieces.some(p => p.type === 'plancher' && !p.tombe && p.pend), 'un plancher pend');
  for (const p of b.pieces) if (!p.tombe && p.appuis.length) assert.ok(p.appuis.some(gr => gr.every(k => k >= 0 && !b.pieces[k].tombe)), 'tout ce qui est debout est porté');
});
test('les mêmes coups dans le même ordre donnent la même ruine (rejouable)', () => {
  const coups = [[5, 4, 3, '155'], [12, 2, 6, '75'], [8, 6, 2, '220']];
  const a = genererBati('eglise', 4), b = genererBati('eglise', 4);
  coups.forEach(([x, y, z, c], k) => { abimer(a, x, y, z, c, k); abimer(b, x, y, z, c, k); });
  assert.equal(photo(a), photo(b));
});
test('les gravats restent, et s\'usent sous les coups suivants : poussés, brisés', () => {
  const b = genererBati('maison', 5), C = b.corps[0];
  abimer(b, C.L / 2, 1, -1, '220', 1);
  const n0 = b.gravats.length, g0 = b.gravats.map(g => ({ ...g }));
  assert.ok(n0 > 5);
  abimer(b, C.L / 2, 0.5, -3, '155', 2);
  assert.ok(b.gravats.length >= n0, 'aucun tas ne disparaît');
  const uses = b.gravats.slice(0, n0).filter(g => (g.usure ?? 0) > 0);
  assert.ok(uses.length > 0 && uses.some((g, k) => g.x !== g0[b.gravats.indexOf(g)].x));
  const sol = () => 0, avant = boitesGravat(g0[b.gravats.indexOf(uses[0])], sol), apres = boitesGravat(uses[0], sol);
  assert.ok(apres.length >= avant.length, 'un tas usé est en plus de morceaux');
});
test('contient et sommet : un obus visé sur une maison éclate sur son toit', () => {
  const b = genererBati('maison', 2), C = b.corps[0], y = sommet(b, C.L / 2, C.P / 2);
  assert.ok(y > C.n * C.h, `${y}`); assert.ok(contient(b, C.L / 2, y - 0.1, C.P / 2));
});
test('les boîtes du dessin : finies, aux trois styles, à tous les états ; l\'usure d\'avant laisse des ruines', () => {
  for (const s of ['maison', 'ferme', 'eglise']) {
    const b = genererBati(s, 9); user(b, 9, 10);
    for (const st of [{ bloc: null }, { bloc: 0.5 }, { bloc: 0.25 }]) for (const p of b.pieces) for (const o of boitesPiece(b, p, st)) assert.ok(fini(o) && o.w > 0 && o.h > 0 && o.d > 0, `${s} ${p.type} ${etatPiece(p)}`);
    assert.ok(debout(b) < b.pieces.length);
  }
});

group('le feu');
const premierMeuble = b => b.pieces.find(p => p.type === 'meuble' && combustible(p)).k;
test('un meuble allumé embrase la maison, puis le feu s\'éteint ; la pierre noircit sans brûler ; le bois tombe, et ce qu\'il portait', () => {
  const b = genererBati('maison', 1); assert.ok(allumer(b, premierMeuble(b)));
  let max = 0; for (let t = 0; t < 400; t++) { bruler(b, 1); max = Math.max(max, enFeu(b)); }
  assert.ok(max > 20, `au plus ${max} pièces en flammes`); assert.equal(enFeu(b), 0, 'éteint au bout de 400 s');
  assert.ok(b.pieces.filter(p => p.cause === 'feu').length > 10);
  for (const p of b.pieces) if (!combustible(p)) assert.ok(!(p.brule > 0) && p.cause !== 'feu', `${p.type} ${p.mat} ne brûle pas`);
  assert.ok(b.pieces.some(p => !combustible(p) && p.suie > 0.5), 'la pierre noircit');
  assert.ok(b.gravats.some(g => g.brule > 0), 'des gravats charbonnés');
  for (const p of b.pieces) if (!p.tombe && p.appuis.length) assert.ok(p.appuis.some(gr => gr.every(k => k >= 0 && !b.pieces[k].tombe)), 'tout ce qui est debout est porté');
});
test('le feu est rejouable : même dt cumulé, même incendie, que la règle avance par 1 s ou par 1/60 s', () => {
  const a = genererBati('ferme', 2), c = genererBati('ferme', 2);
  allumer(a, premierMeuble(a)); allumer(c, premierMeuble(c));
  for (let t = 0; t < 120; t++) bruler(a, 1);
  for (let t = 0; t < 120 * 64; t++) bruler(c, 1 / 64);
  assert.equal(photo(a), photo(c));
});
test('un obus allume parfois le bois ; sans feu rien ne bouge ; les foyers sont où brûlent les pièces', () => {
  const b = genererBati('maison', 6), n = b.pieces.length; bruler(b, 100); assert.equal(debout(b), n);
  let pris = 0; for (let k = 0; k < 40 && !pris; k++) { const C = b.corps[0]; pris += abimer(b, 1 + (k * 3) % C.L, 1.2, C.P / 2, '220', 50 + k).allumees ?? 0; }
  assert.ok(pris > 0, 'un 220 au cœur d\'une maison finit par allumer quelque chose');
  bruler(b, 5);
  const f = foyers(b); assert.ok(f.length > 0 && f.every(o => Number.isFinite(o.x + o.y + o.z + o.n)));
});
test('le dessin du feu : bois charbonné, braises ; boîtes finies', () => {
  const b = genererBati('maison', 4); allumer(b, premierMeuble(b));
  for (let t = 0; t < 70; t++) { bruler(b, 1); for (const p of b.pieces) for (const o of boitesPiece(b, p, { bloc: 0.5 })) assert.ok(fini(o) && /^#[0-9a-f]{6}$/.test(o.c)); }
  const g = b.gravats.find(g => g.braise > 0); assert.ok(g, 'un tas couve');
  assert.ok(boitesGravat(g, () => 0).some(o => o.c === '#b8461f' || o.c === '#d9752c'), 'des braises');
});

test('le feu passe d\'un bâtiment à l\'autre : un brasier allume la maison voisine, pas une maison lointaine ; rejouable', () => {
  const essai = ecart => {
    const a = genererBati('maison', 1), b = genererBati('maison', 4), ox = a.emprise.x1 + ecart - b.emprise.x0;
    allumer(a, premierMeuble(a)); let pris = null;
    for (let t = 0; t < 240; t += 0.25) { bruler(a, 0.25); bruler(b, 0.25); if (chauffer(b, foyers(a).map(f => ({ x: f.x - ox, y: f.y, z: f.z, n: f.n })), 0.25) && pris === null) pris = t; }
    return { pris, photo: photo(b) };
  };
  const pres = essai(6);
  assert.ok(pres.pris !== null && pres.pris > 5, `à 6 m : pris à ${pres.pris} s`);
  assert.equal(essai(40).pris, null, 'à 40 m : rien');
  assert.equal(essai(6).photo, pres.photo, 'le même incendie à chaque fois');
  const c = genererBati('maison', 4); assert.equal(chauffer(c, [], 30), 0);
});

group('routes');
test('une route pavée prend un trou où tombe l\'obus, pas loin d\'elle ; les pavés du trou sont arrachés, ceux du bord déchaussés', () => {
  const r = genererRoute('pavee', trace(0, 0, 80, 0, 3, 2), 3);
  assert.equal(abimerRoute(r, 40, 40, '155', 1), null);
  assert.ok(abimerRoute(r, 40, 0.5, '155', 2));
  const cels = cellules(r), etats = cels.map((c, k) => etatCellule(r, c, k)?.etat ?? 'intact');
  assert.ok(etats.includes('arrache') && etats.includes('dechausse') && etats.includes('intact'));
  for (const o of boitesRoute(r, () => 0)) assert.ok(fini(o));
});
test('pureté : ni DOM, ni horloge, ni Math.random', () => {
  for (const f of ['bati.js', 'bati-bataille.js', 'routes.js', 'data/bati.js', 'data/routes.js', 'rendu/bati.js', 'rendu/routes.js'].map(f => '../js/' + f)) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    for (const mot of ['Math.random', 'Date.now', 'performance.now', 'document.', 'window.', 'localStorage']) assert.ok(!src.includes(mot), `${f} : ${mot}`);
  }
});
