/* La campagne en arbre de l'édition itch (Jérôme, 24 nov. ; lot 5, 30 nov.). Logique pure (aucun DOM, aucune horloge), testée dans Node.
   Tout le hasard vient de la graine de la campagne par hachage (`hash2`), jamais du générateur d'une bataille : l'arbre, le général adverse,
   le boss, l'ordre des mécaniques, les particularités se recalculent de la graine, ils ne sont jamais stockés en double.
   Le registre ne garde que ce qui ne se recalcule pas : les choix du joueur (longueur, galon, doctrine, chemin), et ce que chaque partie
   laisse (les survivants par régiment, les tombés, nos ordres, l'issue) ; les cartes tenues ; les cartes débloquées au départ.
   Une partie se lance par `partieDe(c)` (les `opts` de `nouvelleBataille`), se clôt par `cloturerPartie(c, B)` (idempotente). */
import { hash2 } from './lib/rng.js?v=0.176.11';
import { reconstituer, survivants, tombes } from './campagne.js?v=0.176.11';
import { NOUS, numeroCampagne } from './bataille.js?v=0.176.11';
import { ID_ALEATOIRE, genererCarte } from './generateur.js?v=0.176.11';
import { cartesProposables } from './cartes.js?v=0.176.11';
import { CARTES, ORDRE_FAMILLES, ORDRE_RARETES_CARTES as ORDRE_RARETES } from './data/cartes.js?v=0.176.11';
import {
  LONGUEURS, RANGS, HOMMES_PAR_REGIMENT, MISSIONS_ARBRE, MECANIQUES, MECANIQUES_TIREES, MECANIQUES_TOUJOURS, PARTICULARITES, ELITES, ETRANGES,
  BOSS, ORDRE_BOSS, GENERAUX, DOCTRINES_ADVERSES, CONTRES, APPRENDRE, DOCTRINES, DOCTRINES_OFFERTES, RECOMPENSES, GALONS, CARTES_A_DEBLOQUER,
} from './data/campagne-arbre.js?v=0.176.11';

export const CLE_ARBRE = 'arbre';        // l'entrée de js/lib/save.js (cyclopeen-itch:arbre)
export const VERSION_ARBRE = 2;      // 2 : les cartes à cinq raretés (plus de peu commun dans `cartes`, Jérôme, 2 déc.)
const HOMMES_MIN = 20;                   // un régiment est « debout » à vingt survivants (comme la campagne fixe)

const h = (graine, a, b) => hash2(graine | 0, a, b);
const dans = (u, [a, b]) => a + Math.floor(u * (b - a + 1));
const pick = (u, l) => l[Math.min(l.length - 1, Math.floor(u * l.length))];
// un ordre tiré (Fisher-Yates au hachage)
function melanger(graine, sel, liste) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(h(graine, sel, i) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

/* Ce que la graine tire avant le premier choix : le boss (annoncé), le général adverse (caché), les trois doctrines offertes */
export function tirage(graine) {
  return {
    boss: pick(h(graine, 1, 11), ORDRE_BOSS),
    general: { nom: pick(h(graine, 2, 11), GENERAUX), doctrine: pick(h(graine, 3, 11), Object.keys(DOCTRINES_ADVERSES)) },
    doctrines: melanger(graine, 4, Object.keys(DOCTRINES)).slice(0, DOCTRINES_OFFERTES),
    mecaniques: melanger(graine, 5, MECANIQUES_TIREES),
  };
}

/* Une campagne neuve. `debloquees` : les cartes débloquées pour de bon (meta.js), au moment de la création. Rend { refus } pour un choix
   qui n'est pas offert. */
export function nouvelleCampagneArbre({ graine, longueur, galon = 0, doctrine, debloquees = [] }) {
  const T = tirage(graine);
  if (!LONGUEURS[longueur]) return { refus: `Pas de longueur « ${longueur} ».` };
  if (!T.doctrines.includes(doctrine)) return { refus: `La doctrine « ${doctrine} » n'est pas offerte.` };
  if (!GALONS[galon]) return { refus: `Pas de galon ${galon}.` };
  const cartes = { [DOCTRINES[doctrine].carte]: ORDRE_RARETES[0] };
  for (const m of [DOCTRINES[doctrine].cout.maudite, ...GALONS.slice(1, galon + 1).map(g => g.maudite)]) if (m) cartes[m] = ORDRE_RARETES[0];
  const c = {
    v: VERSION_ARBRE, id: graine, graine, graineIdentite: graine, longueur, galon, doctrine, debloquees: [...debloquees],
    chemin: [], parties: [], cartes, prochainNumero: 0, statut: 'en cours',
  };
  c.chemin.push(arbre(c).etages[0][0].id);           // le premier étage n'a qu'un secteur
  return { ok: true, campagne: c };
}

/* L'arbre (recalculé de la graine et de la longueur) : { etages: [[noeud]], boss, general, mecaniques } ; chaque nœud :
   { id, k (étage), i, rang, graine, mission, jours, regiments, ouvertes, nouvelle, particularite, elite, etrange, boss, recompense, vers: [i…] } */
const caches = new Map();
export function arbre(c) {
  const cle = `${c.graine}|${c.longueur}`;
  if (caches.has(cle)) return caches.get(cle);
  const T = tirage(c.graine), rangs = LONGUEURS[c.longueur].rangs;
  const etages = rangs.map((rang, k) => {
    const R = RANGS[rang], n = dans(h(c.graine, 20 + k, 13), R.noeuds);
    return Array.from({ length: n }, (_, i) => noeud(c.graine, T, k, i, rang, rangs.length));
  });
  // les liens : chaque nœud va vers celui de l'étage suivant à la même place (en proportion), parfois aussi le voisin ; tout nœud est atteint
  for (let k = 0; k < etages.length - 1; k++) {
    const A = etages[k], Bn = etages[k + 1], place = i => (A.length === 1 ? (Bn.length - 1) / 2 : i * (Bn.length - 1) / (A.length - 1));
    for (const a of A) {
      const p = place(a.i), j = Math.round(p);
      a.vers = [j];
      const voisin = j + (p >= j ? 1 : -1);
      if (voisin >= 0 && voisin < Bn.length && h(c.graine, 40 + k, a.i) < 0.5) a.vers.push(voisin);
      if (A.length === 1) a.vers = Bn.map(b => b.i);           // un seul secteur : tous ceux d'après sont au choix
      a.vers.sort((x, y) => x - y);
    }
    for (const b of Bn) if (!A.some(a => a.vers.includes(b.i))) {
      const a = A.reduce((m, x) => (Math.abs(place(x.i) - b.i) < Math.abs(place(m.i) - b.i) ? x : m));
      a.vers = [...a.vers, b.i].sort((x, y) => x - y);
    }
  }
  etages.at(-1).forEach(a => { a.vers = []; });
  const A = { etages, boss: T.boss, general: T.general, mecaniques: T.mecaniques };
  caches.set(cle, A);
  return A;
}

function noeud(graine, T, k, i, rang, nEtages) {
  const R = RANGS[rang], s = 100 + k * 8 + i, boss = !!R.boss;
  // les mécaniques ouvertes : aucune au premier étage, une de plus à chaque étage, toutes au boss ; le 155 et le 220 dès le deuxième
  const nb = boss ? T.mecaniques.length : Math.min(k, T.mecaniques.length);
  const ouvertes = [...T.mecaniques.slice(0, nb), ...(k >= 1 ? MECANIQUES_TOUJOURS[2] : MECANIQUES_TOUJOURS[1])];
  const nouvelle = !boss && k >= 1 ? T.mecaniques[k - 1] : null;
  const parts = PARTICULARITES.filter(p => (!p.meca || ouvertes.includes(p.meca)) && !(R.saison && p.saison));
  const mission = boss ? BOSS[T.boss].mission : R.mission ?? pick(h(graine, s, 2), MISSIONS_ARBRE);
  return {
    id: `${k}-${i}`, k, i, rang, dernier: k === nEtages - 1,
    graine: 1 + Math.floor(h(graine, s, 1) * 99999),
    mission, jours: dans(h(graine, s, 3), R.jours), regiments: R.regiments,
    ouvertes, nouvelle,
    particularite: pick(h(graine, s, 4), parts).id,
    elite: R.elite ? pick(h(graine, s, 5), ELITES).id : null,
    etrange: R.etrange ? pick(h(graine, s, 6), ETRANGES).id : null,
    boss: boss ? T.boss : null,
    recompense: boss ? RECOMPENSES.boss : RECOMPENSES[mission],
    vers: [],
  };
}
export const noeudDe = (c, id) => arbre(c).etages.flat().find(n => n.id === id) ?? null;

/* Le terrain d'un nœud (ce qu'on voit avant de le choisir) : le nom et le résumé de la carte générée, sa saison */
const terrains = new Map();
export function terrainDe(n) {
  const cle = `${n.graine}|${sansEau(n)}`;
  if (!terrains.has(cle)) { const S = genererCarte(n.graine, { sansEau: sansEau(n) }); terrains.set(cle, { nom: S.nom, resume: S.resume, saison: saisonDe(n) ?? S.saison }); }
  return terrains.get(cle);
}
const partDe = n => PARTICULARITES.find(p => p.id === n.particularite);
const sansEau = n => !n.ouvertes.includes('eau') && !partDe(n)?.eau;
const saisonDe = n => ETRANGES.find(e => e.id === n.etrange)?.saison ?? partDe(n)?.saison ?? RANGS[n.rang].saison ?? null;

/* Ce qui est coupé à un nœud : l'union des mécaniques pas encore ouvertes, et les cartes pas encore débloquées */
export function coupesDe(c, n) {
  const K = { calibres: [], caprices: [], categories: [], cartes: CARTES_A_DEBLOQUER.filter(id => !c.debloquees.includes(id)) };
  for (const [m, M] of Object.entries(MECANIQUES)) {
    if (n.ouvertes.includes(m)) continue;
    for (const f of ['calibres', 'caprices', 'categories', 'cartes']) for (const v of M[f] ?? []) if (!K[f].includes(v)) K[f].push(v);
  }
  return K;
}

/* Ce que le général adverse a appris de la partie d'avant : la catégorie de nos ordres la plus utilisée (sous `seuil` ordres : l'infanterie) */
export function contreDe(usage) {
  if (!usage) return null;
  const compte = cat => APPRENDRE[cat].reduce((t, cal) => t + (usage[cal] ?? 0), 0);
  const cats = ['artillerie', 'chars', 'avions'], total = cats.reduce((t, k) => t + compte(k), 0);
  if (total < APPRENDRE.seuil) return 'infanterie';
  return cats.reduce((m, k) => (compte(k) > compte(m) ? k : m));
}

// Les leviers d'en face, composés : les facteurs se multiplient, une posture ou des chars suffisent une fois
function composer(leviers) {
  const L = { forces: 1, ia: { barrage: 1, offensive: 1 }, stance: '', iaChars: false };
  for (const x of leviers) {
    if (!x) continue;
    if (x.forces) L.forces *= x.forces;
    if (x.ia?.barrage) L.ia.barrage *= x.ia.barrage;
    if (x.ia?.offensive) L.ia.offensive *= x.ia.offensive;
    if (x.stance) L.stance = x.stance;
    if (x.iaChars) L.iaChars = true;
  }
  return L;
}

/* La partie à jouer (le nœud au bout du chemin) : { n, noeud, graine, opts } ; `opts` se donne à `nouvelleBataille(graine, R, opts)`
   (avec `camp` et `cartes` de l'édition). Rien si la campagne est finie ou si le secteur suivant n'est pas encore choisi. */
export function partieDe(c) {
  if (c.statut !== 'en cours' || c.chemin.length !== c.parties.length + 1) return null;
  const A = arbre(c), n = noeudDe(c, c.chemin.at(-1)), R = RANGS[n.rang], g = c.graine, derniere = c.parties.at(-1);
  const contre = contreDe(derniere?.usage), galons = GALONS.slice(1, c.galon + 1);
  const L = composer([
    { forces: R.forces, ia: { barrage: R.ia, offensive: R.ia } },
    DOCTRINES[c.doctrine].cout, DOCTRINES_ADVERSES[A.general.doctrine], contre ? CONTRES[contre] : null,
    ...galons, ELITES.find(e => e.id === n.elite), n.boss ? BOSS[n.boss] : null,
    n.boss && galons.some(x => x.boss) ? { forces: galons.find(x => x.boss).boss } : null,
  ]);
  if (n.ouvertes.includes('chars') && n.boss) L.iaChars = true;
  if (!n.ouvertes.includes('chars')) L.iaChars = false;
  // les caprices imposés : le boss et la partie étrange chaque jour ; la particularité au premier jour ; le gazeur lâche une nappe au premier jour
  const caprices = {}, E = ETRANGES.find(e => e.id === n.etrange), P = partDe(n);
  for (let j = 1; j <= n.jours; j++) {
    if (n.boss && BOSS[n.boss].caprices) caprices[j] = { id: BOSS[n.boss].caprices, camp: BOSS[n.boss].camp ?? 1 };
    else if (E?.caprices) caprices[j] = { id: E.caprices, camp: h(g, 200 + j, n.k) < 0.5 ? 0 : 1 };
  }
  if (!caprices[1] && P.caprice) caprices[1] = { id: P.caprice, camp: h(g, 210, n.k) < 0.5 ? 0 : 1 };
  else if (!caprices[1] && A.general.doctrine === 'gazeur' && n.ouvertes.includes('gaz')) caprices[1] = { id: 'gaz', camp: 1 };
  const soldats = n.regiments * HOMMES_PAR_REGIMENT;
  const troupes = derniere ? { regiments: reconstituer(derniere.regiments, n.regiments, HOMMES_PAR_REGIMENT), prochainNumero: c.prochainNumero } : null;
  const opts = {
    secteur: ID_ALEATOIRE, carte: { sansEau: sansEau(n) }, mission: n.mission, jours: n.jours,
    graineIdentite: c.graineIdentite, campagne: { id: c.id, n: c.parties.length + 1, arbre: n.id }, troupes,
    taille: { regiments: n.regiments, soldats, reserves: Math.ceil(n.regiments / 2) },
    soldatsEux: Math.round(soldats / L.forces), iaRythme: L.ia, iaStance: L.stance, iaChars: L.iaChars,
    coupes: coupesDe(c, n), imposes: { caprices }, usage: true, cartesTenues: { ...c.cartes },
  };
  const saison = saisonDe(n);
  if (saison) opts.saison = saison;
  return { n: c.parties.length + 1, noeud: n, graine: n.graine, contre, opts };
}

/* Les secteurs qu'on peut choisir après la dernière partie close (le joueur en prend un) */
export function choix(c) {
  if (c.statut !== 'en cours' || c.chemin.length !== c.parties.length) return [];
  const A = arbre(c), d = noeudDe(c, c.chemin.at(-1));
  return d.vers.map(i => A.etages[d.k + 1][i]);
}
/* Choisir le secteur suivant : rend la campagne avec ce secteur au bout du chemin, ou { refus } */
export function choisir(c, id) {
  const l = choix(c);
  if (!l.length) return { refus: 'Rien à choisir : la partie en cours n\'est pas finie, ou la campagne l\'est.' };
  if (!l.some(n => n.id === id)) return { refus: 'Ce secteur n\'est pas relié au dernier.' };
  return { ok: true, campagne: { ...c, chemin: [...c.chemin, id] } };
}

// la carte de la récompense : tirée parmi celles qu'on pourrait tirer ce soir-là (ni coupée, ni tenue à sa rareté la plus haute, ni maudite)
function carteRecompense(c, n, tenues) {
  const exclues = coupesDe(c, n).cartes, l = ORDRE_FAMILLES.filter(f => f !== 'maudites').flatMap(f => cartesProposables(f, tenues, exclues)).map(C => C.id).filter(id => CARTES[id]);
  return l.length ? pick(h(c.graine, 300 + n.k, n.i), l.sort()) : null;
}
const plusRare = (a, b) => (!a ? b : ORDRE_RARETES.indexOf(b) > ORDRE_RARETES.indexOf(a) ? b : a);

/* Clôt la partie d'une bataille finie : rend la campagne avec cette partie au registre. Idempotente ; une bataille pas finie, d'une autre
   campagne ou hors suite est une erreur de programmation. Les cartes tenues passent toutes ; la récompense s'y ajoute si la mission est remplie. */
export function cloturerPartie(c, B) {
  const { etat } = B, ref = etat.campagne;
  if (!ref || ref.id !== c.id || !ref.arbre) throw new Error('cloturerPartie : cette bataille n\'est pas de cette campagne');
  if (etat.phase !== 'fin') throw new Error('cloturerPartie : la bataille n\'est pas finie');
  if (c.parties[ref.n - 1]) return c;
  if (c.parties.length !== ref.n - 1 || c.chemin[ref.n - 1] !== ref.arbre) throw new Error(`cloturerPartie : la partie ${ref.n} ne suit pas la ${c.parties.length}e`);
  const n = noeudDe(c, ref.arbre), regiments = survivants(B), reussie = !!etat.issue?.reussie;
  const cartes = { ...c.cartes };
  for (const [id, r] of Object.entries(etat.cartes?.tenues ?? {})) cartes[id] = plusRare(cartes[id], r);
  const gagnee = reussie ? carteRecompense(c, n, cartes) : null;
  if (gagnee) cartes[gagnee] = plusRare(cartes[gagnee], n.recompense);
  const entree = {
    n: ref.n, noeud: n.id, graine: etat.graine, mission: etat.mission, jours: etat.jour,
    issue: etat.issue ? { reussie, texte: etat.issue.texte } : null, pertes: [...etat.pertes],
    regiments, tombes: tombes(B), usage: { ...(etat.usage ?? {}) }, recompense: gagnee ? [gagnee, n.recompense] : null,
  };
  let prochainNumero = c.prochainNumero ?? 0, p = 0;
  for (const r of etat.regiments) { if (r.camp === NOUS) for (let id = p; id < p + r.initial; id++) prochainNumero = Math.max(prochainNumero, numeroCampagne(etat, id) + 1); p += r.initial; }
  const debout = regiments.filter(r => r.survivants.length >= HOMMES_MIN).length;
  const statut = !debout ? 'effondree' : n.dernier ? 'terminee' : 'en cours';
  return { ...c, parties: [...c.parties, entree], cartes, statut, prochainNumero };
}

/* Le chemin du jeu : clôt dans le store ; rend la campagne écrite, ou null si la bataille n'est pas d'une campagne en arbre */
export function cloturerPartieDansLeStore(store, B) {
  const ref = B.etat.campagne;
  if (!ref?.arbre) return null;
  const c = store.load(CLE_ARBRE);
  if (!c || c.id !== ref.id) return null;
  const suite = cloturerPartie(c, B);
  if (suite !== c) store.save(CLE_ARBRE, suite);
  return suite;
}
