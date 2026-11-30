// La campagne en arbre de l'édition itch (lot 5) : la graine de campagne (l'arbre, le boss, le général, l'ordre des mécaniques), la partie 1 sans
// chars ni avions ni gaz, ce qui passe d'une partie à l'autre (les survivants, les cartes), le général qui apprend, les galons, et dans le moteur
// ce qui est coupé (l'ordre refusé à voix haute, le caprice, l'objet et la carte qui ne se tirent pas), relu au milieu.
import {
  tirage, nouvelleCampagneArbre, arbre, partieDe, choix, choisir, cloturerPartie, contreDe, coupesDe, noeudDe,
} from '../js/campagne-arbre.js';
import { metaDeDepart, apresCampagne, longueursOuvertes, galonOuvert } from '../js/meta.js';
import { nouvelleBataille, avancer, aube, ordonnerBarrage, photo, restaurer, zone, NOUS, EUX } from '../js/bataille.js';
import { capriceDuJour } from '../js/caprices.js';
import { lacherCaisse } from '../js/largages.js';
import { OBJET } from '../js/data/largages.js';
import { tirerOffre } from '../js/cartes.js';
import { CARTES } from '../js/data/cartes.js';
import { REGLAGES as R } from '../js/data/reglages.js';
import { empreinteEtat } from '../js/reseau/lockstep.js';
import { GALONS, CARTES_A_DEBLOQUER } from '../js/data/campagne-arbre.js';

group('campagne en arbre');
const neuve = (graine = 123, longueur = 'longue', galon = 0) => nouvelleCampagneArbre({ graine, longueur, galon, doctrine: tirage(graine).doctrines[0] }).campagne;
const bat = (c, p = partieDe(c)) => nouvelleBataille(p.graine, R, { ...p.opts, camp: true, cartes: true, premierFixe: true });
function jusquALaFin(B) { while (B.etat.phase !== 'fin') { if (B.etat.phase === 'nuit') aube(B, {}); avancer(B); } return B; }
let partie1 = null;
const unePartie = () => partie1 ??= (() => { const c = neuve(), B = jusquALaFin(bat(c)); return { c, B, apres: cloturerPartie(c, B) }; })();

test('la graine tire tout, toujours pareil : le boss, le général, trois doctrines, l\'ordre des six mécaniques ; l\'arbre a 3 ou 5 étages, tout nœud est relié', () => {
  assert.deepEqual(tirage(5), tirage(5));
  let differents = 0;
  for (let g = 1; g <= 40; g++) {
    const T = tirage(g);
    assert.equal(T.doctrines.length, 3); assert.equal(new Set(T.mecaniques).size, 6);
    if (JSON.stringify(T) !== JSON.stringify(tirage(g + 1))) differents++;
    for (const longueur of ['courte', 'longue']) {
      const A = arbre(neuve(g, longueur)), E = A.etages;
      assert.equal(E.length, longueur === 'courte' ? 3 : 5);
      assert.equal(E[0].length, 1); assert.equal(E.at(-1).length, 1);
      assert.ok(E.at(-1)[0].boss, 'le dernier étage est le boss');
      for (let k = 0; k < E.length - 1; k++) {
        for (const a of E[k]) assert.ok(a.vers.length >= 1, `${a.id} sans suite`);
        for (const b of E[k + 1]) assert.ok(E[k].some(a => a.vers.includes(b.i)), `${b.id} jamais atteint`);
      }
      for (const n of E.flat()) assert.ok(n.jours >= 1 && n.jours <= 5, `${n.id} : ${n.jours} jours`);
    }
  }
  assert.ok(differents > 30);
});

test('les choix du départ : doctrine non offerte, longueur ou galon inconnus se refusent à voix haute ; la doctrine donne sa carte', () => {
  const T = tirage(9), autre = ['artilleur', 'grenadier', 'tireur', 'sapeur', 'fataliste'].find(d => !T.doctrines.includes(d));
  assert.ok(nouvelleCampagneArbre({ graine: 9, longueur: 'courte', doctrine: autre }).refus);
  assert.ok(nouvelleCampagneArbre({ graine: 9, longueur: 'moyenne', doctrine: T.doctrines[0] }).refus);
  assert.ok(nouvelleCampagneArbre({ graine: 9, longueur: 'courte', galon: 99, doctrine: T.doctrines[0] }).refus);
  const c = nouvelleCampagneArbre({ graine: 9, longueur: 'courte', galon: 3, doctrine: T.doctrines[0] }).campagne;
  assert.ok(Object.keys(c.cartes).length >= 2, 'la carte de la doctrine et la maudite du galon 3');
  assert.ok(c.cartes.chargeFolle);
});

test('la partie 1 : deux régiments, 1 ou 2 jours, tenir, ni chars, ni avions, ni 155, ni gaz, ni mines ; le 155 vient à la partie 2', () => {
  for (let g = 1; g <= 20; g++) {
    const c = neuve(g), p = partieDe(c), K = p.opts.coupes;
    assert.equal(p.opts.taille.regiments, 2); assert.equal(p.opts.mission, 'tenir');
    assert.ok(p.opts.jours >= 1 && p.opts.jours <= 2);
    for (const cal of ['char', 'avion', '155', '220']) assert.ok(K.calibres.includes(cal), cal);
    for (const cap of ['gaz', 'mine', 'as', 'charsPerdus']) assert.ok(K.caprices.includes(cap), cap);
    assert.equal(p.opts.iaChars, false);
    const n2 = arbre(c).etages[1][0];
    assert.ok(!coupesDe(c, n2).calibres.includes('155'));
    assert.equal(n2.ouvertes.filter(m => m !== 'gros').length, 1, 'une mécanique de plus au deuxième étage');
  }
});

test('dans le moteur : un engin coupé se refuse à voix haute dans les deux camps ; sans coupe, rien ne change', () => {
  const c = neuve(), B = bat(c), Z = zone(B);
  for (const camp of [NOUS, EUX]) {
    const r = ordonnerBarrage(B, 'char', Z.x0 + 100, Z.y0 + 150, camp);
    assert.ok(r.refus && !r.refus.startsWith('refus.'), r.refus);
    assert.ok(ordonnerBarrage(B, '155', Z.x0 + 100, Z.y0 + 150, camp).refus);
  }
  assert.ok(ordonnerBarrage(B, '75', Z.x0 + 100, Z.y0 + 150, NOUS).ok);
  assert.equal(B.etat.usage['75'], 1);
  const a = nouvelleBataille(7, R, { premierFixe: true }), b = nouvelleBataille(7, R, { premierFixe: true, coupes: null, imposes: null });
  assert.equal(empreinteEtat(a), empreinteEtat(b));
  assert.equal(a.etat.usage, null);
});

test('les caprices, les objets parachutés et les cartes coupés ne se tirent pas ; un caprice imposé passe', () => {
  const exclus = ['gaz', 'mine', 'as', 'zeppelin', 'charsPerdus', 'eclipse'];
  for (let j = 1; j <= 400; j++) assert.ok(!exclus.includes(capriceDuJour(3, j, exclus).id));
  assert.deepEqual(capriceDuJour(3, 5), capriceDuJour(3, 5, []));
  const c = neuve(), B = bat(c), Z = zone(B);
  for (let k = 0; k < 400; k++) {
    const n = lacherCaisse(B, Z, 0, { rarete: k % 2 ? 'legendaire' : undefined }), O = OBJET[B.etat.largages.caisses.find(x => x.id === n).o];
    assert.ok(!['char', 'avion'].includes(O.cat) && !exclus.includes(O.e?.caprice), O.id);
  }
  const K = B.etat.coupes.cartes;
  for (let s = 1; s <= 300; s++) for (const P of tirerOffre(5, s, {}, K).paquets) for (const [id] of P.cartes) assert.ok(!K.includes(id), id);
  for (const id of CARTES_A_DEBLOQUER) assert.ok(CARTES[id], id);
});

test('une partie de la campagne sauvegardée puis relue au milieu est la même partie', () => {
  const c = neuve(), B = bat(c);
  for (let k = 0; k < 400; k++) avancer(B);
  const C = restaurer(JSON.parse(JSON.stringify(photo(B))), R);
  assert.deepEqual(C.etat.coupes, B.etat.coupes);
  for (let k = 0; k < 300; k++) { avancer(B); avancer(C); }
  assert.equal(empreinteEtat(C), empreinteEtat(B));
});

test('la clôture : idempotente, les survivants et les cartes passent, le choix suivant se fait sur l\'arbre seulement', () => {
  const { c, B, apres } = unePartie();
  assert.equal(apres.parties.length, 1);
  assert.equal(cloturerPartie(apres, B), apres, 'idempotente');
  assert.throws(() => cloturerPartie(neuve(124), B), /pas de cette campagne/);
  for (const id of Object.keys(c.cartes)) assert.ok(apres.cartes[id], `la carte ${id} passe`);
  assert.ok(choisir(c, '1-0').refus, 'pas de choix avant la clôture');
  const l = choix(apres);
  assert.ok(l.length >= 1 && l.every(n => n.k === 1));
  assert.ok(choisir(apres, 'x-9').refus);
  const suite = choisir(apres, l[0].id).campagne, p = partieDe(suite);
  assert.equal(p.n, 2); assert.equal(p.opts.taille.regiments, 3);
  const vivants = apres.parties[0].regiments.reduce((t, r) => t + r.survivants.length, 0);
  assert.equal(p.opts.troupes.regiments.reduce((t, r) => t + r.survivants.length, 0), vivants, 'les survivants reprennent leur place');
  const B2 = bat(suite, p);
  assert.ok(Object.keys(B2.etat.numeros).length > 0);
  for (const [id, r] of Object.entries(apres.cartes)) assert.equal(B2.etat.cartes.tenues[id], r);
  // le registre relu est le même
  assert.deepEqual(JSON.parse(JSON.stringify(suite)), suite);
  assert.deepEqual(partieDe(JSON.parse(JSON.stringify(suite))).opts, p.opts);
});

test('le général apprend : il contre ce qu\'on a le plus utilisé', () => {
  assert.equal(contreDe({}), 'infanterie');
  assert.equal(contreDe({ 75: 20, char: 3 }), 'artillerie');
  assert.equal(contreDe({ 75: 2, char: 9 }), 'chars');
  assert.equal(contreDe(null), null);
  const { apres } = unePartie(), c = choisir({ ...apres, parties: [{ ...apres.parties[0], usage: { char: 12 } }] }, choix(apres)[0].id).campagne;
  const p = partieDe(c);
  assert.equal(p.contre, 'chars');
  assert.equal(p.opts.iaChars, noeudDe(c, c.chemin[1]).ouvertes.includes('chars'), 'ses chars seulement s\'ils sont arrivés');
});

test('les galons et les cartes débloquées : une campagne finie ouvre le galon suivant et une carte, une seule fois ; la première est courte', () => {
  let m = metaDeDepart();
  assert.deepEqual(longueursOuvertes(m), ['courte']);
  assert.equal(galonOuvert(m), 0);
  const effondree = { ...neuve(1), statut: 'effondree' };
  let r = apresCampagne(m, effondree);
  assert.equal(r.galon, null); assert.equal(r.carte, null);
  m = r.meta;
  assert.deepEqual(longueursOuvertes(m), ['courte', 'longue']);
  const finie = { ...neuve(2), statut: 'terminee' };
  r = apresCampagne(m, finie);
  assert.equal(r.galon, 1); assert.ok(CARTES_A_DEBLOQUER.includes(r.carte));
  assert.equal(apresCampagne(r.meta, finie).meta, r.meta, 'une campagne ne compte qu\'une fois');
  m = r.meta;
  // la carte débloquée n'est plus coupée dans une campagne neuve
  const c = nouvelleCampagneArbre({ graine: 3, longueur: 'courte', doctrine: tirage(3).doctrines[0], debloquees: m.debloquees }).campagne;
  assert.ok(!coupesDe(c, arbre(c).etages[0][0]).cartes.includes(r.carte));
  // finir au galon d'avant n'ouvre rien de plus ; le dernier galon ne monte pas
  assert.equal(apresCampagne(m, { ...neuve(4, 'courte', 0), statut: 'terminee' }).galon, null);
  assert.equal(apresCampagne({ ...m, galon: GALONS.length - 1 }, { ...neuve(5, 'courte', GALONS.length - 1), statut: 'terminee' }).galon, null);
});
