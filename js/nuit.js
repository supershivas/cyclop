/* La nuit et ses corvées (Jérôme, v0.6.0) : une par régiment — le repos,
   évacuer les blessés, ravitailler, la relève. Logique pure
   (aucun DOM, aucun hasard hors du générateur de la bataille), testée dans Node.

   - Ce que coûte une corvée : un régiment qui travaille se repose moins ;
     un blessé qu'on n'évacue pas peut mourir dans la nuit ; les corps laissés
     autour d'un régiment pèsent sur son moral au matin (plus personne ne les enterre).
   - En face fait ses corvées aussi (`choixEnFace`).
   - (v0.11.0) Les vivres (`reg.vivres`, en nuits : sans eux, la nuit repose moins et le moral baisse).
   - (v0.38.3) Les caillebotis et le coup de main sont retirés ; (v0.77.1) réparer la tranchée, inhumer les morts et creuser des abris aussi (docs/archives/corvees-retirees.md) : quatre corvées.
   - (v0.39.0) La mêlée se joue dans la nuit (`meleeNuit`) : un tronçon où les deux camps sont face à face au soir est tranché à l'aube, et les
     régiments au contact (`contactDe`) ne reçoivent aucune corvée. */
import { hash2 } from './lib/rng.js?v=0.176.15';
import { RENFORTS } from './data/renforts.js?v=0.176.15';
import { modif, renfortsDe, infanterie, plusDe } from './camp.js?v=0.176.15';
import { CORVEES } from './data/corvees.js?v=0.176.15';
import { REGIMENTS } from './data/lexique.js?v=0.176.15';
import { ajouterSoldat, poserCaracs, lireCaracs, place } from './army.js?v=0.176.15';
import { departCaracs } from './identite.js?v=0.176.15';
import { y0En } from './tranchees.js?v=0.176.15';

export const corvee = id => CORVEES.find(c => c.id === id);

// Les tronçons de la tranchée qu'un régiment tient (sa ligne, sous son tracé)
export function tronconsDe(B, reg) {
  const t = reg.ordre.trace;
  if (!t) return [];
  const out = [];
  B.troncons.forEach((tr, k) => {
    const L = B.lignes[tr.ligne];
    if (L.camp * 10 + L.rang === t.ligne && tr.x1 > t.x0 && tr.x0 < t.x1) out.push(k);
  });
  return out;
}

/* Un régiment est-il dans une tranchée de l'autre camp ? (sa tranchée d'ordre est une ligne de l'autre camp). Il est loin de l'arrière : cent
   trente mètres à découvert le séparent de ses boyaux (Jérôme, v0.22.0). */
export function chezLEnnemi(B, reg) {
  const t = reg.ordre.trace;
  const L = t && B.lignes.find(l => l.camp * 10 + l.rang === t.ligne);
  return !!L && L.camp !== reg.camp;
}
// Ce qui lui manque pour qu'on lui amène ou qu'on lui reprenne quelque chose : la tranchée toute à lui, et personne d'en face tout près
function isolement(B, reg) {
  if (!tronconsDe(B, reg).every(k => B.etat.troncons[k] === reg.camp)) return 'la tranchée n\'est pas toute à nous';
  const c = centreDe(B, reg);
  if (c) for (const r of B.etat.regiments) {
    if (r.camp === reg.camp || !r.effectif) continue;
    const e = centreDe(B, r);
    if (e && Math.hypot(e.x - c.x, e.y - c.y) < B.R.nuit.calme) return 'un régiment d\'en face est trop près';
  }
  return null;
}

/* La mêlée de nuit (Jérôme, v0.39.0) : les hommes de chaque camp dans chaque tronçon, tels que le jour les a laissés. Un tronçon où les deux camps sont
   présents au soir est une mêlée en cours : elle ne s'arrête pas avec le soleil. */
function comptes(B) {
  const { terrain: T, armee: A } = B, n = B.etat.troncons.length, c = new Int32Array(n * 2);
  if (!n || !T.troncon) return c;
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i]) continue;
    const t = T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)];
    if (t >= 0) c[t * 2 + A.camp[i]]++;
  }
  return c;
}
// Les régiments au contact de l'ennemi : un de leurs hommes est dans un tronçon disputé (la nuit seulement)
export function contactDe(B) {
  const regs = new Set();
  if (B.etat.phase !== 'nuit') return regs;
  const { terrain: T, armee: A } = B, c = comptes(B);
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i]) continue;
    const t = T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)];
    if (t >= 0 && c[t * 2] && c[t * 2 + 1]) regs.add(A.reg[i]);
  }
  return regs;
}

// Un régiment peut-il faire cette corvée ? Rend la raison du refus, ou null.
export function refusCorvee(B, reg, id) {
  const c = corvee(id);
  if (!c) return 'Pas de telle corvée.';
  if (contactDe(B).has(reg.id)) return 'Au contact de l\'ennemi : il se bat toute la nuit.';
  if ((id === 'evacuer' || id === 'ravitailler') && chezLEnnemi(B, reg)) {
    const m = isolement(B, reg);
    if (m) return `Chez l'ennemi, ${id === 'evacuer' ? 'les blessés ne passent pas' : 'la soupe ne passe pas'} : ${m}.`;
  }
  if (id === 'releve' && !(renfortsDe(B.etat, reg.camp).restants > 0)) return renfortsDe(B.etat, reg.camp).pris >= RENFORTS.plafond ? `Plafond atteint : ${RENFORTS.plafond} régiments de renfort par bataille.` : 'Plus un régiment en réserve.';
  return null;
}

// Le centre des hommes d'un régiment (null s'il n'en a plus)
function centreDe(B, reg) {
  const A = B.armee;
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id && !A.mort[i]) { x += A.x[i]; y += A.y[i]; n++; }
  return n ? { x: x / n, y: y / n } : null;
}

// Les corvées d'en face : ravitailler s'il a faim, évacuer s'il a des blessés, sinon le repos
export function choixEnFace(B) {
  const A = B.armee, out = {};
  for (const reg of B.etat.regiments) {
    if (reg.camp !== 1 || !reg.effectif) continue;
    let blesses = 0;
    for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id && A.blessure[i]) blesses++;
    const n = B.R.nuit;
    out[reg.id] = (reg.vivres ?? n.vivres) <= 1 ? 'ravitailler' : blesses >= 5 ? 'evacuer' : 'repos';
    if (refusCorvee(B, reg, out[reg.id])) out[reg.id] = 'repos';
  }
  // la relève : le régiment le plus éprouvé (moins de la moitié de ses hommes), un par nuit, tant qu'il en reste en réserve
  const eprouves = B.etat.regiments.filter(r => r.camp === 1 && r.effectif && r.effectif < r.initial * 0.5).sort((a, b) => a.effectif / a.initial - b.effectif / b.initial || a.id - b.id);
  if (eprouves.length && renfortsDe(B.etat, 1).restants > 0) out[eprouves[0].id] = 'releve';
  return out;
}
/* La mêlée se joue dans la nuit, avant les corvées. Chaque homme d'un tronçon disputé tombe avec la chance `nuit.meleeMort` × 2 × (leurs forces /
   toutes les forces) : à forces égales, `meleeMort` ; le plus faible y laisse bien plus que le plus fort. Puis la règle du jour (`prises` : au moins
   `prise` attaquants et `melee` fois les défenseurs) dit si le tronçon change de main ; sinon la mêlée est toujours là au matin. Sans tronçon disputé,
   aucun tirage : une nuit sans mêlée est celle d'avant au bit près. */
function meleeNuit(B, ctx, bilan) {
  const { etat, R, armee: A, terrain: T } = B, N = R.nuit, C = R.tranchee, { rng, mourir } = ctx;
  const compte = comptes(B);
  for (let t = 0; t < etat.troncons.length; t++) {
    if (!compte[t * 2] || !compte[t * 2 + 1]) continue;
    const dedans = [];
    for (let i = 0; i < A.n; i++) if (!A.mort[i] && T.troncon[(A.y[i] | 0) * T.W + (A.x[i] | 0)] === t) dedans.push(i);
    for (const i of dedans) {
      const c = A.camp[i], siens = compte[t * 2 + c], leurs = compte[t * 2 + 1 - c];
      if (rng() < N.meleeMort * 2 * leurs / (siens + leurs)) { mourir(i, 'mêlée'); bilan[c].mortsMelee++; }
    }
    const tient = etat.troncons[t], autre = 1 - tient;
    let def = 0, att = 0;
    for (const i of dedans) if (!A.mort[i]) { if (A.camp[i] === tient) def++; else att++; }
    if (att < C.prise || (def && att < C.melee * def)) continue;
    // il change de main : les vainqueurs s'aguerrissent, leur régiment se reprend, ceux qui devaient le tenir le perdent
    etat.troncons[t] = autre; etat.melee[t] = 0;
    etat.prises[etat.jour - 1][autre]++;
    bilan[autre].prisNuit++; bilan[tient].perdusNuit++;
    const tr = B.troncons[t], L = B.lignes[tr.ligne], gagnants = new Set();
    for (const i of dedans) if (!A.mort[i] && A.camp[i] === autre) { A.exp[i] = Math.min(1, A.exp[i] + R.experience.prise); gagnants.add(A.reg[i]); }
    for (const reg of etat.regiments) {
      if (gagnants.has(reg.id)) reg.moral = Math.min(1, reg.moral + R.moral.prise);
      const o = reg.ordre.trace;
      if (reg.camp === tient && o && o.ligne === L.camp * 10 + L.rang && o.x1 > tr.x0 && o.x0 < tr.x1) reg.moral = Math.max(0, reg.moral - R.moral.perte);
    }
    B.evenements.push({ type: 'prise', camp: autre, troncon: t, x: (tr.x0 + tr.x1) / 2, y: y0En(L, (tr.x0 + tr.x1) / 2) });
  }
}

/* Les corvées de la nuit. choix : { id du régiment : corvée } (nos régiments ;
   ceux d'en face choisissent seuls ; sans choix, le repos). ctx : { rng,
   mourir(i, cause, ou) }. Rend le bilan de la nuit pour chaque camp. */
export function corvees(B, choix, ctx) {
  const { etat, R, armee: A } = B;
  const N = R.nuit, { rng, mourir } = ctx;
  const tous = etat.deux ? { ...choix } : { ...choixEnFace(B), ...choix };      // (à deux, chaque joueur choisit pour ses régiments ; sans choix, le repos)
  const bilan = [0, 1].map(() => ({ evacues: 0, regroupes: 0, ravitailles: 0, mortsCorvee: 0, mortsBlesses: 0, affames: 0, retours: 0, mortsMelee: 0, prisNuit: 0, perdusNuit: 0, transferes: 0 }));
  const faite = {}, releves = [];
  const contact = contactDe(B);                    // (avant la mêlée : ceux qui se battent cette nuit)
  meleeNuit(B, ctx, bilan);
  // le centre de chaque régiment (là où sont ses hommes)
  const centres = etat.regiments.map(() => ({ x: 0, y: 0, n: 0 }));
  for (let i = 0; i < A.n; i++) { const c = centres[A.reg[i]]; c.x += A.x[i]; c.y += A.y[i]; c.n++; }
  for (const c of centres) if (c.n) { c.x /= c.n; c.y /= c.n; }

  for (const reg of etat.regiments) {
    if (!reg.effectif) continue;
    let id = tous[reg.id] || 'repos';
    if (contact.has(reg.id)) id = 'contact';        // au contact : ni corvée ni vrai repos
    else if (refusCorvee(B, reg, id)) id = 'repos';
    faite[reg.id] = id;
    const b = bilan[reg.camp], ctr = centres[reg.id];
    if (id === 'ravitailler') {
      // la soupe et le pain montent par les boyaux ; on y laisse parfois un homme
      for (let i = 0; i < A.n; i++) {
        if (A.reg[i] !== reg.id || A.mort[i] || rng() >= N.risqueBoyau) continue;
        mourir(i, 'corvée'); b.mortsCorvee++;
      }
      reg.vivres = Math.round(N.vivres * modif(B.etat, reg.camp, 'caserne.vivres')) + 1;      // la cuisine roulante (v0.88.0)      // la nuit qui vient en mange une
      b.ravitailles++;
    } else if (id === 'releve') {
      // il quitte le front (blessés compris) ; son remplaçant entre à l'aube, après les autres corvées
      for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id && !A.mort[i]) { etat.releves.push([A.id[i], reg.id, A.exp[i], A.victimes[i], lireCaracs(A, i).slice(0, 4)]); A.mort[i] = 1; }
      reg.releve = etat.jour; reg.releves = reg.effectif; reg.effectif = 0;
      releves.push({ reg, unite: prendreReserve(etat, reg.camp) }); b.releves = (b.releves || 0) + 1;
      if (plusDe(etat, reg.camp, 'caserne', '+releve')) { etat.reserves[reg.camp]++; etat.reservesPrises[reg.camp]--; }      // les permissions (troisième jet) : le régiment relevé revient à la réserve
    } else if (id === 'evacuer') {
      for (let i = 0; i < A.n; i++) {
        if (A.reg[i] !== reg.id || A.mort[i] || !A.blessure[i]) continue;
        if (rng() < N.risqueBoyau) { mourir(i, 'corvée'); b.mortsCorvee++; continue; }
        A.mort[i] = 1; reg.effectif--;                 // il quitte le front, vivant
        // [numéro, jour, blessure, nuit du retour (0 : pas encore, -1 : ne reviendra pas), régiment, expérience, victimes]
        etat.evacues.push([A.id[i], etat.jour, A.blessure[i], 0, reg.id, Math.round(A.exp[i] * 100) / 100, A.victimes[i], lireCaracs(A, i)]); b.evacues++;
      }
      reg.moral = Math.min(1, reg.moral + N.moralEvacuer);
    }
  }
  // les blessés laissés au front : certains ne passent pas la nuit
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i] || !A.blessure[i]) continue;
    if (rng() < N.mortBlesse * (A.blessure[i] === 3 ? 2 : 1) * modif(etat, A.camp[i], 'hopital.mort') * infanterie(etat, A.camp[i], 'mortBlesse')) { mourir(i, 'blessure'); bilan[A.camp[i]].mortsBlesses++; }
  }
  // les vivres : une nuit de moins ; qui n'en a plus a faim
  const faim = new Set();
  for (const reg of etat.regiments) {
    if (!reg.effectif) continue;
    reg.vivres = Math.max(0, (reg.vivres ?? N.vivres) - 1);
    if (!reg.vivres) { faim.add(reg.id); bilan[reg.camp].affames++; }
  }
  // le repos : moins pour ceux qui ont travaillé, et pour ceux qui ont faim
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i]) continue;
    const repos = faite[A.reg[i]] === 'repos';
    const k = 1 - R.soldat.nuitRepos * (repos ? 1 : N.reposTravail) * (faim.has(A.reg[i]) ? N.faimRepos : 1);
    A.fatJ[i] *= k; A.fatB[i] *= k; A.peur[i] *= repos ? 0.5 : 0.7;
    A.exp[i] = Math.min(1, A.exp[i] + R.experience.nuit);
  }
  // le moral : la nuit en rend une part (le repos un peu plus), jamais tout ; les corps laissés autour pèsent
  const r2 = N.rayonCorps ** 2;
  for (const reg of etat.regiments) {
    if (!reg.effectif) continue;
    const plafond = 1 - R.moral.cicatrice * reg.pertes / reg.initial;
    const part = R.moral.nuit + (faite[reg.id] === 'repos' ? N.moralRepos * modif(etat, reg.camp, 'caserne.repos') : 0);      // (le foyer du soldat)
    if (reg.moral < plafond) reg.moral += (plafond - reg.moral) * part;
    const ctr = centres[reg.id];
    let n = 0;
    for (const c of etat.corps) if ((c[0] / 10 - ctr.x) ** 2 + (c[1] / 10 - ctr.y) ** 2 < r2) n++;
    reg.moral = Math.max(0, reg.moral - Math.min(N.moralCorpsMax, n * N.moralCorps) - (faim.has(reg.id) ? N.faimMoral : 0));
  }
  // le regroupement : les égarés rejoignent leur place avant l'aube
  regrouper(B, contact, bilan);
  // la relève entre : un régiment frais à la place de chaque régiment relevé, qui arrive de l'arrière
  for (const { reg: vieux, unite } of releves) relever(B, vieux, rng, unite);
  retours(B, rng, bilan);
  appliquerTransferts(B, bilan);
  etat.nuits.push({ jour: etat.jour, choix: faite, bilan });
  return bilan;
}

/* Le regroupement à l'aube (Jérôme, v0.78.0 : « certains soldats en déroute restent au bord de la carte, bloqués » ; « parfois certains soldats restent bloqués et ne rejoignent plus leur régiment »)
   Dans la nuit, tout homme debout à plus de `nuit.regroupe` m de sa place dans la formation de son régiment (un fuyard coincé contre le bord, un égaré, un homme que le champ de marche
   n'amène plus nulle part) y est ramené : le régiment se retrouve au matin comme il a été ordonné (un régiment en déroute : à son départ). Pas les régiments au contact (ils ont
   tenu leur place toute la nuit), pas les blessés (ils vont à l'arrière, ou sont évacués), pas une place dans l'eau profonde. Sans hasard. Rend le nombre d'hommes ramenés. */
function regrouper(B, contact, bilan) {
  const { etat, R, armee: A, terrain: T } = B, seuil = R.nuit.regroupe, pl = [0, 0];
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i] || A.blessure[i] || contact.has(A.reg[i])) continue;
    const reg = etat.regiments[A.reg[i]];
    if (!reg || !reg.effectif) continue;
    place(reg.ordre, A.slot[i], pl);
    if (Math.hypot(pl[0] - A.x[i], pl[1] - A.y[i]) <= seuil) continue;
    const ci = (Math.min(T.H - 1, Math.max(0, pl[1] | 0))) * T.W + Math.min(T.W - 1, Math.max(0, pl[0] | 0));
    if (T.profond[ci]) continue;
    A.x[i] = pl[0]; A.y[i] = pl[1]; A.vx[i] = 0; A.vy[i] = 0; A.coince[i] = 0;
    bilan[A.camp[i]].regroupes++;
  }
}

/* Les blessés évacués qui reviennent (Jérôme, v0.18.0) : une chance sur deux (`nuit.retourChance`), après autant de nuits que la
   blessure en demande (`nuit.retourNuits` : un bras 1, une jambe 2, la tête 3). Ils reprennent leur place (même numéro, même
   expérience) dans leur régiment, par l'arrière, comme la relève ; un régiment relevé ou disparu ne les reprend pas. Le tirage
   vient d'un hachage (graine, numéro, jour) : il ne dépend pas de l'ordre des corvées. */
function retours(B, rng, bilan) {
  const { etat, R, armee: A } = B, N = R.nuit;
  for (const e of etat.evacues) {
    if (e.length < 6 || e[3] !== 0) continue;                     // (avant la v0.18.0 : ni blessure ni régiment, ils ne reviennent pas)
    if (etat.jour - e[1] < (modif(etat, etat.regiments[e[4]]?.camp ?? 1, 'hopital.delai') === 0 ? 1 : N.retourNuits[e[2]] ?? 1)) continue;      // (le grand hôpital : de retour dès l'aube suivante)
    const origine = etat.regiments[e[4]];
    // l'hôpital : le joueur peut renvoyer les guéris dans un autre régiment (v0.99.11) ; l'ancien régiment compte encore pour la chance (ses brancards)
    const voulu = etat.affectation?.[origine?.camp ?? 1], reg = voulu != null && etat.regiments[voulu]?.camp === origine?.camp && etat.regiments[voulu].effectif > 0 ? etat.regiments[voulu] : origine;
    if (hash2(etat.graine | 0, e[0], 97 + e[1]) >= N.retourChance * modif(etat, reg?.camp ?? 1, 'hopital.retour') * infanterie(etat, origine?.camp ?? 1, 'retour') || !reg || reg.effectif <= 0) { e[3] = -1; continue; }
    // il remonte par les boyaux : à 12 m derrière la place de son régiment
    const t = reg.ordre.trace, x0 = t ? t.x0 : reg.ordre.x - 40, x1 = t ? t.x1 : reg.ordre.x + 40;
    let slot = 0;
    for (let i = 0; i < A.n; i++) if (A.reg[i] === reg.id) slot = Math.max(slot, A.slot[i] + 1);
    const derriere = reg.ordre.y + (reg.camp === 0 ? 12 : -12);
    const i = ajouterSoldat(A, x0 + rng() * (x1 - x0), Math.max(1, Math.min(B.terrain.H - 2, derriere + (rng() - 0.5) * 6)), reg.camp, reg.id, slot, rng(), e[0]);
    if (i < 0) continue;
    A.exp[i] = e[5]; A.victimes[i] = e[6] ?? 0;
    if (e[7]) poserCaracs(A, i, e[7]);                           // il revient avec ce qu'il avait appris (ses caractéristiques de l'évacuation)
    reg.effectif++; e[3] = etat.jour; bilan[reg.camp].retours++;
  }
}

/* Les transferts de la nuit (Jérôme, v0.116.0 ; par paquets, la soirée, troisième jet, 18 nov. : « les transferts par paquets de 10, qu'on glisse d'un régiment à l'autre autant qu'on veut ;
   les blessés sont transférés aussi, en paquets à part ; un régiment vidé devient gris et disparaît à l'aube, sauf si on lui rend des hommes ou qu'on annule »).
   Le joueur prépare, la nuit, des transferts { de, vers, n, bl } (`bl` : des blessés, sinon des hommes debout) : `de` est toujours le régiment d'ORIGINE des hommes (un paquet reçu puis déplacé
   ailleurs ne fait qu'un transfert, de son origine à sa dernière place). Ils sont rangés dans `etat.transferts[camp]` et s'exécutent à l'aube (`appliquerTransferts`, après les corvées, la relève
   et les retours) : les soldats changent de régiment et marchent, au petit matin, jusqu'à leur nouvelle place ; un régiment qui n'a plus personne est dissous. Logique pure, sans hasard. */
// Les hommes d'un régiment (debout, ou blessés si `bl`) que les transferts déjà prévus n'ont pas encore pris
export function disponibles(B, camp, id, bl = false) {
  const { etat, armee: A } = B, reg = etat.regiments[id];
  if (!reg || !reg.effectif) return 0;
  let n = 0;
  for (let i = 0; i < A.n; i++) if (!A.mort[i] && A.reg[i] === id && !!A.blessure[i] === !!bl) n++;
  for (const t of etat.transferts[camp]) if (t.de === id && !!t.bl === !!bl) n -= t.n;
  return Math.max(0, n);
}
// Pourquoi on ne peut pas prévoir ce transfert, ou null
export function refusTransfert(B, camp, de, vers, n, bl = false) {
  const { etat } = B, a = etat.regiments[de], b = etat.regiments[vers];
  if (etat.phase !== 'nuit') return 'Les transferts se préparent la nuit.';
  if (!a || !b || a.camp !== camp || b.camp !== camp) return 'Ce régiment n\'est pas le vôtre.';
  if (de === vers) return 'Un régiment ne se transfère pas à lui-même.';
  if (a.effectif <= 0 || b.effectif <= 0) return `${a.effectif <= 0 ? a.nom : b.nom} n'a plus d'hommes.`;
  if (!(Number.isInteger(n) && n > 0)) return 'Quantité invalide.';
  const dispo = disponibles(B, camp, de, bl);
  if (n > dispo) return dispo ? `${a.nom} n'a plus que ${dispo} ${bl ? 'blessés' : 'hommes debout'} à donner.` : `Tous les ${bl ? 'blessés' : 'hommes debout'} de ${a.nom} sont déjà promis.`;
  return null;
}
// Prévoit un transfert (rend { ok, n } ou { refus }) ; un deuxième du même régiment vers le même, de la même sorte, s'ajoute au premier
export function planifierTransfert(B, camp, de, vers, n, bl = false) {
  const refus = refusTransfert(B, camp, de, vers, n, bl);
  if (refus) return { refus };
  const liste = B.etat.transferts[camp], deja = liste.find(t => t.de === de && t.vers === vers && !!t.bl === !!bl);
  if (deja) deja.n += n; else liste.push({ de, vers, n, bl: !!bl });
  return { ok: true, n };
}
// Retire `n` hommes d'un transfert prévu (un paquet qu'on rend à son régiment, ou qu'on emmène ailleurs) : rend { ok } ou { refus }
export function retirerTransfert(B, camp, de, vers, n, bl = false) {
  const liste = B.etat.transferts[camp], k = liste.findIndex(t => t.de === de && t.vers === vers && !!t.bl === !!bl);
  if (B.etat.phase !== 'nuit' || k < 0 || liste[k].n < n) return { refus: 'Ce transfert n\'existe plus.' };
  liste[k].n -= n;
  if (!liste[k].n) liste.splice(k, 1);
  return { ok: true };
}
// Annule tous les transferts de la nuit (« Annuler les transferts »)
export function annulerTransferts(B, camp) {
  if (B.etat.phase !== 'nuit') return { refus: 'Les transferts se défont la nuit.' };
  if (!B.etat.transferts[camp].length) return { refus: 'Aucun transfert n\'est prévu.' };
  B.etat.transferts[camp] = [];
  return { ok: true };
}
// Annule le transfert d'indice `k` (rend { ok } ou { refus })
export function annulerTransfert(B, camp, k) {
  const liste = B.etat.transferts[camp];
  if (B.etat.phase !== 'nuit' || !liste[k]) return { refus: 'Ce transfert n\'existe plus.' };
  liste.splice(k, 1);
  return { ok: true };
}
// Les régiments qu'un transfert viderait à l'aube (tout ce qu'ils ont est promis ailleurs) : ils seront dissous
export const vides = (B, camp) => B.etat.regiments.filter(r => r.camp === camp && r.effectif > 0 && B.etat.transferts[camp].some(t => t.de === r.id) && !disponibles(B, camp, r.id) && !disponibles(B, camp, r.id, true));
// À l'aube : les hommes passent d'un régiment à l'autre (des derniers rangs aux premiers) ; les rangs du régiment qui donne se resserrent, ceux du nouveau venu s'allongent ; chacun marche ensuite vers sa nouvelle place.
// Un régiment qui n'a plus personne est dissous (`reg.dissous` : le jour ; il perd son nom au front, la fin de partie s'en souvient)
function appliquerTransferts(B, bilan) {
  const { etat, armee: A } = B, vus = new Set();
  for (const camp of [0, 1]) {
    for (const t of etat.transferts[camp]) {
      const a = etat.regiments[t.de], b = etat.regiments[t.vers];
      if (!a || !b || a.effectif <= 0 || b.effectif <= 0) continue;        // relevé ou détruit dans la nuit : le transfert tombe
      const pris = [];
      for (let i = 0; i < A.n; i++) if (!A.mort[i] && A.reg[i] === a.id && !!A.blessure[i] === !!t.bl) pris.push(i);
      pris.sort((i, j) => A.slot[j] - A.slot[i] || A.id[i] - A.id[j]);
      const m = Math.min(t.n, pris.length);
      let slot = 0;
      for (let i = 0; i < A.n; i++) if (!A.mort[i] && A.reg[i] === b.id) slot = Math.max(slot, A.slot[i] + 1);
      // ils ne sont pas posés à leur nouvelle place : au petit matin, on les voit y marcher (Jérôme, v0.132.0 ; avant, ils y apparaissaient)
      for (const i of pris.slice(0, m)) { A.reg[i] = b.id; A.slot[i] = slot++; A.coince[i] = 0; }
      a.effectif -= m; a.initial -= m; b.effectif += m; b.initial += m;
      if (m) { const d = a.donnes ??= {}; d[b.id] = (d[b.id] ?? 0) + m; }      // (ce qu'il a donné, et à qui : la fin de partie se souvient d'un régiment dissous)
      bilan[camp].transferes += m; vus.add(a.id);
    }
    etat.transferts[camp] = [];
  }
  for (const id of vus) {                         // les rangs de celui qui a donné se resserrent ; vidé, il est dissous
    const reg = etat.regiments[id];
    if (!reg.effectif) { reg.dissous = etat.jour; (bilan[reg.camp].dissous ??= []).push(reg.id); continue; }
    const siens = [];
    for (let i = 0; i < A.n; i++) if (!A.mort[i] && A.reg[i] === id) siens.push(i);
    siens.sort((i, j) => A.slot[i] - A.slot[j]);
    siens.forEach((i, k) => { A.slot[i] = k; });
  }
}

/* Prendre une unité de la réserve : un régiment frais (null) ; `ralliee` : une unité de fuyards ralliés à la caserne ({ n, exp, moral }, `etat.ralliees[camp]`, hors de `etat.reserves`). */
export function prendreReserve(etat, camp, ralliee = false) {
  if (ralliee) return etat.ralliees[camp].shift();
  etat.reserves[camp]--;
  (etat.reservesPrises ??= [0, 0])[camp]++;
  return null;
}

/* Un régiment neuf entre sur le champ (la relève, le déploiement, les ralliés). `opts` : { n, moral, exp, ordre: reg → l'ordre, origine: { x0, x1, y, largeur? } où naissent les hommes }.
   Ses numéros suivent ceux de tous les régiments déjà là (les noms et les grades en découlent). Rend le régiment. */
export function creerRegiment(B, camp, opts, rng) {
  const { etat, R, armee: A } = B;
  let premier = 0;
  for (const r of etat.regiments) premier += r.initial;
  const nomme = camp === 0 || etat.deux, deNous = etat.regiments.filter(r => r.camp === camp).length;
  const reg = {
    id: etat.regiments.length, camp,
    nom: nomme ? (REGIMENTS.find(n => !etat.regiments.some(r => r.nom === n)) ?? REGIMENTS[deNous % REGIMENTS.length]) : null,   // le premier nom du lexique encore libre (en campagne, les noms de départ ne sont plus les huit premiers)
    effectif: opts.n, initial: opts.n, pertes: 0, moral: opts.moral ?? R.moral.depart, deroute: false, vivres: R.nuit.vivres, stance: 'volonte',
    ordre: null, depart: null, arrive: etat.jour + 1,
  };
  reg.ordre = opts.ordre(reg); reg.depart = opts.depart ? opts.depart() : structuredClone(reg.ordre);
  etat.regiments.push(reg);
  const { x0, x1, y } = opts.origine, n = opts.n;
  for (let k = 0; k < n; k++) {
    let x, yy;
    if (opts.origine.rangees) {      // sortie d'un bâtiment : en rangées serrées
      const cols = Math.max(1, Math.floor((x1 - x0) / opts.origine.espacement));
      x = x0 + (k % cols) * opts.origine.espacement; yy = y + opts.origine.sens * Math.floor(k / cols) * opts.origine.espacement;
    } else { x = x0 + (k + 0.5) * (x1 - x0) / n + (rng() - 0.5) * 2; yy = y + (rng() - 0.5) * 6; }
    const i = ajouterSoldat(A, x, Math.max(1, Math.min(B.terrain.H - 2, yy)), camp, reg.id, k, rng(), premier + k);
    if (etat.numeros && camp === 0) etat.numeros[premier + k] = etat.prochainNumero++;     // (campagne : un numéro neuf, jamais celui d'un vétéran)
    if (i >= 0) { poserCaracs(A, i, departCaracs(etat.graine, camp, premier + k, k, n, reg.id)); if (opts.exp) A.exp[i] = opts.exp; }
  }
  return reg;
}

/* Un régiment frais (la réserve) prend la place d'un régiment relevé : même ordre (sa tranchée), des hommes neufs qui arrivent par l'arrière. */
function relever(B, vieux, rng, unite) {
  const { etat } = B;
  const n = unite?.n ?? ((vieux.camp === 0 ? etat.parRegiment : etat.parRegimentEux ?? etat.parRegiment) || vieux.initial);
  // ils montent par les boyaux : à 12 m derrière la place qu'ils prennent (chez nous l'ennemi est au nord, l'arrière
  // au sud, les y plus grands ; en face, l'inverse). De 40 m derrière la dernière ligne, il leur fallait des minutes.
  const derriere = vieux.ordre.y + (vieux.camp === 0 ? 12 : -12), t = vieux.ordre.trace;
  return creerRegiment(B, vieux.camp, { n, moral: unite?.moral, exp: unite?.exp, ordre: () => structuredClone(vieux.ordre), depart: () => structuredClone(vieux.depart),
    origine: { x0: t ? t.x0 : vieux.ordre.x - 40, x1: t ? t.x1 : vieux.ordre.x + 40, y: derriere } }, rng);
}
