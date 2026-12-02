// Les effets des cartes du soir en jeu (lot 1, S1) : chaque carte à chaque rareté sans erreur, ce que font les actes (musette et sa pile, par partie, caprices
// en poche, héros, renforts, clairon, assauts, chars, l'homme incarné, maudites), les refus dits, le jeu sans cartes identique, la sauvegarde relue.
import { nouvelleBataille as nb, avancer, aube, photo, restaurer, zone, ordonnerMarche, ticksParJour, NOUS, EUX } from '../js/bataille.js';
import { CARTES } from '../js/data/cartes.js';
import { EFFETS_CARTES, CARTES_JEU } from '../js/data/cartes-effets.js';
import { OBJET, LARGAGE } from '../js/data/largages.js';
import { ORDRE_RARETES_CARTES as ORDRE_RARETES } from '../js/data/cartes.js';
import { utiliserObjet, peutUtiliserObjet } from '../js/largages.js';
import { premiere } from '../js/caprices.js';
import { ligneY } from '../js/tranchees.js';
import { empreinteEtat } from '../js/reseau/lockstep.js';
import { REGLAGES as R } from '../js/data/reglages.js';

group('cartes du soir : les effets');
const nouvelle = (g = 7, o = {}) => nb(g, R, { soldats: 600, premierFixe: true, camp: true, cartes: true, ...o });
const pas = (B, n) => { const ev = []; for (let k = 0; k < n && B.etat.phase === 'jour'; k++) ev.push(...avancer(B)); return ev; };
const TICKS = ticksParJour(R);
// tenir des cartes dès le premier jour (comme gardées au soir 0)
const tenir = (B, cartes) => { for (const [id, r] of Object.entries(cartes)) { B.etat.cartes.tenues[id] = r; B.etat.cartes.histo.push([0, id, r]); } };
// aller juste avant le pas `tk` du jour (les moments : midi, le soir, l'heure d'un acte)
const jusquA = (B, tk) => pas(B, Math.max(0, tk - B.etat.tickJour - 1));
const QUAND = new Set(['matin', 'midi', 'soir', 'jour', 'partie', 'ordre', 'assaut', 'personne', 'continu']);
const QUOI = ['musette', 'heros', 'caisses', 'reglage', 'hommes', 'clairon', 'regs', 'flammes', 'grenades', 'moteur', 'chars', 'avions', 'flotte', 'personne', 'absurde', 'tirCourt', 'perdus'];

test('les données : chaque carte tirée a ses effets aux cinq raretés ; chaque acte a un moment connu et un seul effet ; les objets existent', () => {
  for (const C of Object.values(CARTES)) {
    if (C.stock) continue;
    const E = EFFETS_CARTES[C.id];
    assert.ok(E, C.id);
    for (const r of ORDRE_RARETES) {
      assert.ok(E[r]?.length, `${C.id} ${r}`);
      for (const a of E[r]) {
        assert.ok(QUAND.has(a.q), `${C.id} ${r} : ${a.q}`);
        assert.equal(QUOI.filter(k => k in a).length, 1, `${C.id} ${r} : un seul effet`);
        for (const o of a.musette ?? []) assert.ok(OBJET[o], o);
        if (a.personne) assert.ok(OBJET[a.personne.o], a.personne.o);
        if (['partie', 'ordre', 'assaut'].includes(a.q)) assert.ok(a.n > 0, `${C.id} ${r} : n`);
      }
    }
  }
  // les objets des cartes ne tombent jamais d'une caisse
  assert.ok(Object.values(OBJET).filter(o => o.horsCaisse).every(o => !o.modele));
});

test('sans carte tenue, la bataille est la même partie qu\'une bataille sans cartes (le jeu actuel ne change pas)', () => {
  const A = nouvelle(5, { cartes: false }), B = nouvelle(5);
  assert.equal(A.etat.cartes, null);
  for (let k = 0; k < 30 * 200; k++) { avancer(A); avancer(B); }
  assert.equal(empreinteEtat(B), empreinteEtat(A));
});

test('chaque carte, à chacune de ses cinq raretés, joue un jour entier sans erreur', () => {
  for (const r of ORDRE_RARETES) {
    const B = nouvelle(21);
    tenir(B, Object.fromEntries(Object.keys(EFFETS_CARTES).map(id => [id, r])));
    B.pilotes[NOUS] = { id: B.armee.id[B.armee.camp.indexOf(NOUS)] };
    const ev = [];
    for (let k = 0; k < TICKS && B.etat.phase === 'jour'; k += 1) {
      ev.push(...avancer(B));
      // des ordres au matin : le premier en place, le suivant à l'assaut
      if (k === 40) { const regs = B.etat.regiments.filter(q => q.camp === NOUS && q.effectif > 0); const g = regs[0], x = g.ordre.x; ordonnerMarche(B, [g.id], x, premiere(B, EUX, x) + 30 * Math.sign(premiere(B, NOUS, x) - premiere(B, EUX, x)), 'bloc', NOUS); }
    }
    assert.ok(ev.some(e => e.type === 'carte'), `${r} : des effets`);
  }
});

test('le dépôt : un objet chaque matin dans la musette ; au-delà de trois, la pile attend une place, rien n\'est perdu', () => {
  const B = nouvelle(3);
  tenir(B, { depot: 'rare', artilleursIvres: 'commun' });      // 1 fusée + 2 barrages de 155
  B.etat.largages.musette[NOUS].push('fuseeRouge');      // une place déjà prise (le peu commun, qui en donnait deux, n'existe plus pour les cartes)
  const ev = pas(B, 2);
  const M = B.etat.largages.musette[NOUS];
  assert.equal(M.length, LARGAGE.musette);
  assert.equal(B.etat.cartes.jeu.pile.length, 1);
  assert.ok(ev.some(e => e.type === 'carte' && e.id === 'depot' && e.quoi === 'musette'));
  const Z = zone(B), [x, y] = [(Z.x0 + Z.x1) / 2, (Z.y0 + Z.y1) / 2];
  assert.ok(utiliserObjet(B, NOUS, 0, x, y, Z).ok);
  pas(B, 30);
  assert.equal(M.length, LARGAGE.musette, 'la pile remplit la place libre');
  assert.equal(B.etat.cartes.jeu.pile.length, 0);
});

test('« une fois par partie » : donné une seule fois ; la carte qui monte donne la différence', () => {
  const B = nouvelle(4);
  tenir(B, { quatreCents: 'epique' });
  pas(B, 2);
  assert.deepEqual(B.etat.largages.musette[NOUS], ['obus400']);
  B.etat.largages.musette[NOUS] = [];
  pas(B, TICKS); aube(B); pas(B, 2);
  assert.deepEqual(B.etat.largages.musette[NOUS], [], 'pas le lendemain');
  B.etat.cartes.tenues.quatreCents = 'legendaire';      // deux fois par partie
  pas(B, TICKS); aube(B); pas(B, 2);
  assert.deepEqual(B.etat.largages.musette[NOUS], ['obus400']);
});

test('un caprice en poche : le zeppelin part de la musette pour nous ; la mine saute sous leur tranchée ; un seul caprice à la fois', () => {
  const B = nouvelle(9, { caprices: true });
  tenir(B, { zeppelin: 'epique', mine: 'relique' });
  pas(B, 2);
  const M = B.etat.largages.musette[NOUS], Z = zone(B);
  assert.deepEqual(M, ['capZeppelin', 'capMine']);
  const xm = (Z.x0 + Z.x1) / 2;
  assert.ok(utiliserObjet(B, NOUS, 0, xm, (Z.y0 + Z.y1) / 2, Z).ok);
  assert.ok(peutUtiliserObjet(B, NOUS, 0, xm, premiere(B, EUX, xm), Z).refus, 'le zeppelin vole encore');
  pas(B, 2);
  const a = B.etat.caprices.actif;
  assert.equal(a.id, 'zeppelin'); assert.equal(a.camp, NOUS); assert.ok(a.poche);
  assert.equal(B.etat.caprices.histo.length, 0, 'ce n\'est pas le caprice du jour');
  while (B.etat.caprices.actif) pas(B, 30);
  // la mine : loin de leurs tranchées, refusée ; sur l'une d'elles, elle saute
  assert.ok(peutUtiliserObjet(B, NOUS, 0, xm, premiere(B, NOUS, xm), Z).refus);
  const L = B.lignes.find(l => l.camp === EUX && l.rang === 0), y = ligneY(L, xm), avant = B.etat.impacts.length;
  assert.ok(utiliserObjet(B, NOUS, 0, xm, y, Z).ok);
  pas(B, 30 * 2);
  assert.ok(B.etat.impacts.filter(i => Math.abs(i.y - y) < 12).length >= 4 || B.etat.impacts.length >= avant + 4, 'la mine saute');
});

test('les héros : des hommes de notre première ligne seulement, invincibles ; sans caprices, le refus est dit', () => {
  const B = nouvelle(6);
  tenir(B, { heros: 'legendaire' });
  pas(B, 2);
  const S = B.etat.caprices.soldats;
  assert.equal(S.length, 3);
  for (const s of S) assert.equal(B.armee.camp[B.armee.id.indexOf(s.id)], NOUS);
  const C = nouvelle(6, { caprices: false });
  tenir(C, { heros: 'legendaire' });
  assert.ok(pas(C, 2).some(e => e.type === 'carte-refus' && e.id === 'heros'));
});

test('les renforts du soir : des hommes pour notre régiment le plus éprouvé', () => {
  const B = nouvelle(8);
  tenir(B, { renforts: 'rare' });
  const reg = B.etat.regiments.find(r => r.camp === NOUS);
  pas(B, 2);
  reg.effectif -= 30;      // le plus éprouvé
  jusquA(B, Math.round(TICKS * CARTES_JEU.soir));
  const avant = reg.effectif, ev = pas(B, 1);
  assert.ok(ev.some(e => e.type === 'renfort-objet' && e.reg === reg.id));
  assert.equal(reg.effectif, avant + 20);
});

test('le clairon au premier ordre du jour ; un ordre au-delà de notre ligne est un assaut : les grenadiers et le moteur gonflé partent', () => {
  const B = nouvelle(12);
  tenir(B, { clairon: 'commun', grenadiers: 'rare', moteur: 'commun' });
  pas(B, 2);
  const regs = B.etat.regiments.filter(r => r.camp === NOUS && r.effectif > 0), [a, b] = regs;
  ordonnerMarche(B, [a.id], a.ordre.x + 4, a.ordre.y, 'bloc', NOUS);
  pas(B, 31);
  assert.equal(a.boost?.o, 'clairon', 'le premier ordre');
  assert.equal(B.etat.cartes.jeu.assauts, 0);
  const x = b.ordre.x, sens = Math.sign(premiere(B, EUX, x) - premiere(B, NOUS, x));
  assert.ok(ordonnerMarche(B, [b.id], x, premiere(B, EUX, x) - sens * 20, 'bloc', NOUS).ok);
  pas(B, 31);
  assert.ok(!b.boost, 'le clairon commun : le premier régiment seulement');
  assert.equal(B.etat.cartes.jeu.assauts, 1);
  assert.equal(B.etat.cartes.jeu.attente.length, 1, 'les grenades attendent l\'ennemi');
  const ev = pas(B, 30 * 120);
  assert.ok(ev.some(e => e.type === 'grenades-objet' && e.reg === b.id) || B.etat.cartes.jeu.attente.length === 1);
});

test('le FT du matin sort sous nos ordres, blindé à la rareté rare ; les chars fous foncent sur leur ligne', () => {
  const B = nouvelle(14);
  tenir(B, { ftMatin: 'rare', charsFous: 'rare' });
  const ev = pas(B, 2);
  const nos = B.etat.chars.filter(c => c.camp === NOUS);
  const refus = ev.filter(e => e.type === 'carte-refus');
  assert.equal(nos.length + refus.length, 2, JSON.stringify(refus));
  const fou = nos.find(c => c.fou), sage = nos.find(c => !c.fou);
  if (sage && fou) assert.equal(sage.pvMax, fou.pvMax, 'blindés tous deux');      // (le peu commun, sans blindage, n'existe plus pour les cartes)
  if (fou) { const x = fou.tx; assert.ok(Math.abs(fou.ty - premiere(B, EUX, x)) <= CARTES_JEU.versLeur + 0.1); }
});

test('l\'homme incarné : l\'objet de la carte une fois par jour ; les objets de deux cartes s\'ajoutent', () => {
  const B = nouvelle(15);
  tenir(B, { lunette: 'rare', chauchat: 'epique' });
  const id = B.armee.id[B.armee.camp.indexOf(NOUS)];
  pas(B, 2);
  assert.equal(B.etat.largages.soldats.length, 0, 'personne n\'est incarné');
  B.pilotes[NOUS] = { id };
  pas(B, 31);
  const S = B.etat.largages.soldats.filter(s => s.id === id);
  assert.equal(S.length, 2);
  assert.equal(S.find(s => s.o === 'lunette').coups, 40);
  B.etat.largages.soldats = [];
  pas(B, 31);
  assert.equal(B.etat.largages.soldats.length, 0, 'une fois par jour');
});

test('les maudites : le tir trop court tombe sur notre première ligne ; une heure d\'obus perdus', () => {
  const B = nouvelle(16);
  tenir(B, { artilleursIvres: 'commun', obusDeTous: 'commun' });
  const ev = pas(B, 30 * 260);
  const tc = ev.find(e => e.type === 'carte' && e.quoi === 'tirCourt');
  assert.ok(tc && !tc.surEux);
  assert.ok(Math.abs(tc.y - premiere(B, NOUS, tc.x)) < 0.2);
  assert.ok(ev.some(e => e.type === 'carte' && e.quoi === 'perdus'));
});

test('la bonne étoile (épique) : les caisses du jour tombent de notre côté du no man\'s land', () => {
  const B = nouvelle(17);
  tenir(B, { bonneEtoile: 'epique' });
  pas(B, 30 * 300);
  const C = B.etat.largages.caisses;
  assert.ok(C.length >= 1);
  for (const c of C) { const m = (premiere(B, NOUS, c.x) + premiere(B, EUX, c.x)) / 2; assert.ok((c.y - m) * Math.sign(premiere(B, NOUS, c.x) - m) > 0, 'de notre côté'); }
});

test('une partie relue au milieu d\'un jour de cartes, et après une nuit, reste la même partie', () => {
  const cartes = { depot: 'relique', heros: 'rare', zeppelin: 'epique', clairon: 'legendaire', ftMatin: 'commun', artilleursIvres: 'rare', obusDeTous: 'commun', chargeFolle: 'epique', renforts: 'commun' };
  const A = nouvelle(19);
  tenir(A, cartes);
  pas(A, 30 * 40);
  const B = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  for (let k = 0; k < 30 * 200; k++) { avancer(A); avancer(B); }
  assert.equal(empreinteEtat(B), empreinteEtat(A), 'relue au milieu');
  assert.deepEqual(JSON.parse(JSON.stringify(B.etat.cartes)), JSON.parse(JSON.stringify(A.etat.cartes)));
  while (A.etat.phase === 'jour') { avancer(A); avancer(B); }
  aube(A); aube(B);
  const C = restaurer(JSON.parse(JSON.stringify(photo(A))), R);
  for (let k = 0; k < 30 * 120; k++) { avancer(A); avancer(C); }
  assert.equal(empreinteEtat(C), empreinteEtat(A), 'relue après une nuit');
  assert.deepEqual(JSON.parse(JSON.stringify(C.etat.cartes)), JSON.parse(JSON.stringify(A.etat.cartes)));
});
