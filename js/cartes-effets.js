/* Les effets des cartes du soir en jeu (ROADMAP, lot 1, S1 ; docs/chantiers/cartes-wtf.md) : la règle, pure (aucun DOM, aucune horloge ; le hasard des
   choix vient d'un hachage de la graine, du jour et de la carte ; seuls les obus perdus tirent dans le générateur de la bataille, comme le caprice).

   Chaque pas de jour, `avancerCartes` lit `etat.cartes.tenues` (id → rareté) et joue les actes de chaque carte tenue à sa rareté (data/cartes-effets.js) :
   le matin, à midi, le soir, à une heure du jour, à chaque ordre ou assaut, pour l'homme qu'on incarne, ou chaque seconde. Une carte ne fait rien d'autre
   que ce que le jeu sait déjà faire : un objet des largages (largages.js) qui revient, un caprice (caprices.js) pour nous seuls ou en poche dans la musette.
   Un effet impossible se dit : un événement `carte-refus` { id, refus } (l'écran le montrera, S2) ; ce qui se fait : un événement `carte` { id, quoi }.

   L'état vit dans `etat.cartes.jeu` (sauvegardé avec la bataille) :
   - `jour` : le jour en cours (un jour nouveau : le matin) ; `donnes` : clé → combien d'objets « par partie » déjà donnés ;
   - `pile` : les objets qui attendent une place dans la musette (Jérôme, 25 nov. : rien n'est perdu) ;
   - `sig` : régiment → son dernier ordre (un ordre neuf se voit à ce qu'il change) ; `ordres`, `assauts` : comptés depuis le matin ;
   - `faits` : clé → le dernier jour où l'homme incarné a reçu l'objet d'une carte ; `attente` : les lance-flammes et les grenades d'un assaut, qui
     attendent l'ennemi ; `perdus` : { fin } l'heure d'obus perdus en cours (une carte maudite). */
import { EFFETS_CARTES, CARTES_JEU as CJ } from './data/cartes-effets.js?v=0.176.11';
import { CARTES } from './data/cartes.js?v=0.176.11';
import { OBJET, LARGAGE } from './data/largages.js?v=0.176.11';
import { CAPRICE } from './data/caprices.js?v=0.176.11';
import { hash2 } from './lib/rng.js?v=0.176.11';
import { appliquer, ajouterHommes, grenadesDuRegiment, cibleDense, lacherCaisse } from './largages.js?v=0.176.11';
import { premiere } from './caprices.js?v=0.176.11';

const NOUS = 0, EUX = 1, PAS = 1 / 30, SECONDE = 30;
const ORDRE = Object.keys(CARTES), INDICE = Object.fromEntries(ORDRE.map((id, k) => [id, k]));
const r1 = v => Math.round(v * 10) / 10;

export const jeuDeDepart = () => ({ jour: 0, donnes: {}, pile: [], sig: {}, ordres: 0, assauts: 0, faits: {}, attente: [], perdus: null });

// Le premier jour où la carte est tenue (le lendemain du soir où on l'a gardée) : « un jour sur deux » se compte depuis lui
const debutDe = (K, id) => (K.histo.find(h => h[1] === id)?.[0] ?? 0) + 1;
const signature = o => (o ? `${r1(o.x)},${r1(o.y)},${o.trace ? r1(o.trace.x0) + ':' + r1(o.trace.x1) : ''}` : '');
const sensVersEux = (B, x) => Math.sign(premiere(B, EUX, x) - premiere(B, NOUS, x)) || -1;
const indiceDe = (A, id) => { for (let k = 0; k < A.n; k++) if (A.id[k] === id) return k; return -1; };

/* Le pas des cartes (bataille.js, après les caprices) : `ticks` est le nombre de pas d'un jour */
export function avancerCartes(B, ctx, rng, zone, ticks) {
  const { etat } = B, K = etat.cartes;
  const tenues = ORDRE.filter(id => K.tenues[id] && EFFETS_CARTES[id]);
  if (!tenues.length) return;
  const J = K.jeu, tk = etat.tickJour, t = etat.temps, g = etat.graine | 0;
  const matin = J.jour !== etat.jour, seconde = matin || tk % SECONDE === 0;
  if (matin) {
    J.jour = etat.jour; J.ordres = 0; J.assauts = 0; J.attente = []; J.perdus = null; J.sig = {};
    for (const reg of etat.regiments) if (reg.camp === NOUS) J.sig[reg.id] = signature(reg.ordre);
  }
  const S = { B, ctx, rng, zone, ticks, J, t, tk };
  // les ordres neufs de la seconde : { reg, ordre (son rang dans le jour), assaut (son rang, 0 s'il n'en est pas un) }
  const neufs = seconde && !matin ? ordresNeufs(B, J) : [];
  for (const id of tenues) {
    const actes = EFFETS_CARTES[id][K.tenues[id]], debut = debutDe(K, id);
    actes.forEach((a, k) => {
      if (a.tous && (etat.jour - debut) % a.tous) return;
      const u = j => hash2(g, etat.jour, CJ.sel + INDICE[id] * 64 + k * 8 + j);
      const faire = (reg = null) => jouer(S, id, a, u, reg);
      switch (a.q) {
        case 'matin': if (matin) faire(); break;
        case 'midi': if (tk === Math.round(ticks * CJ.midi)) faire(); break;
        case 'soir': if (tk === Math.round(ticks * CJ.soir)) faire(); break;
        case 'jour': if (tk === Math.round((CJ.heure[0] + u(0) * (CJ.heure[1] - CJ.heure[0])) / PAS)) faire(); break;
        case 'partie': if (matin) parPartie(S, id, a); break;
        case 'ordre': for (const o of neufs) if (o.ordre <= a.n) faire(o.reg); break;
        case 'assaut': for (const o of neufs) if (o.assaut && o.assaut <= a.n) faire(o.reg); break;
        case 'personne': if (seconde) incarne(S, id, a); break;
        case 'continu': if (seconde) faire(); break;
      }
    });
  }
  if (J.perdus) obusPerdus(S);
  if (seconde) { attendre(S); viderPile(B, J); }
}

// Les ordres neufs de nos régiments depuis la dernière seconde (un régiment en déroute ou tout neuf ne compte pas : il n'a pas reçu d'ordre de nous)
function ordresNeufs(B, J) {
  const { etat } = B, l = [];
  for (const reg of etat.regiments) {
    if (reg.camp !== NOUS || reg.effectif <= 0) continue;
    const s = signature(reg.ordre), avant = J.sig[reg.id];
    if (s === avant) continue;
    J.sig[reg.id] = s;
    if (avant === undefined || reg.deroute || !reg.ordre) continue;
    const o = reg.ordre, sens = sensVersEux(B, o.x), assaut = (o.y - premiere(B, NOUS, o.x)) * sens > CJ.assaut;
    l.push({ reg, ordre: ++J.ordres, assaut: assaut ? ++J.assauts : 0 });
  }
  return l;
}

const dire = (B, id, quoi, plus = {}) => B.evenements.push({ type: 'carte', id, quoi, ...plus });
const refuser = (B, id, refus) => { B.evenements.push({ type: 'carte-refus', id, refus }); return { refus }; };
const resteJour = S => Math.max(1, (S.ticks - S.tk) * PAS);

// Un acte (sauf « par partie » et « à la personne ») : ce qu'il donne ou ce qu'il fait ; rend { ok } ou { refus }
function jouer(S, id, a, u, reg) {
  const { B, ctx, zone, J, t } = S, { etat } = B, LG = etat.largages, A = B.armee;
  if (a.musette) {
    if (!LG) return refuser(B, id, 'Pas de musette dans cette bataille.');
    J.pile.push(...a.musette); viderPile(B, J);
    dire(B, id, 'musette', { o: a.musette });
    return { ok: true };
  }
  if (a.heros) {
    const C = etat.caprices;
    if (!C) return refuser(B, id, 'Pas de caprices dans cette bataille : pas de héros.');
    const deja = new Set(C.soldats.map(s => s.id)), cand = [];
    for (let i = 0; i < A.n; i++) {
      if (A.mort[i] || A.blessure[i] || A.camp[i] !== NOUS || deja.has(A.id[i]) || etat.regiments[A.reg[i]]?.deroute) continue;
      if (Math.abs(A.y[i] - premiere(B, NOUS, A.x[i])) < CJ.ligne) cand.push(A.id[i]);
    }
    if (!cand.length) return refuser(B, id, 'Personne en première ligne pour charger.');
    cand.sort((x, y) => x - y);
    const ids = [];
    for (let k = 0; k < a.heros.n && cand.length; k++) ids.push(cand.splice(Math.floor(u(1 + k) * cand.length), 1)[0]);
    for (const h of ids) C.soldats.push({ id: h, fin: t + a.heros.duree });
    dire(B, id, 'heros', { ids });
    return { ok: true };
  }
  if (a.caisses) {
    if (!LG) return refuser(B, id, 'Pas de largages dans cette bataille.');
    const { n, cote = 0, monte = 0 } = a.caisses, ns = [];
    for (let k = 0; k < n; k++) ns.push(lacherCaisse(B, zone, t + 2.5 + k * CJ.ecart, { cote, monte }));
    dire(B, id, 'caisses', { caisses: ns });
    return { ok: true };
  }
  if (a.reglage) {
    if (!LG) return refuser(B, id, 'Pas de largages dans cette bataille.');
    LG.reglage = { jour: etat.jour, cote: a.reglage.cote ?? 0, monte: a.reglage.monte ?? 0 };
    return { ok: true };
  }
  if (a.hommes) {
    const regs = etat.regiments.filter(r => r.camp === NOUS && r.effectif > 0 && !r.deroute).sort((x, y) => x.effectif / x.initial - y.effectif / y.initial || x.id - y.id).slice(0, a.hommes.regs);
    if (!regs.length) return refuser(B, id, 'Aucun régiment en ligne pour recevoir les renforts.');
    for (const r of regs) ajouterHommes(B, r, a.hommes.n, ctx.rng);
    dire(B, id, 'hommes', { regs: regs.map(r => r.id), n: a.hommes.n });
    return { ok: true };
  }
  if (a.clairon) { boostClairon(reg, t + a.clairon.duree); dire(B, id, 'clairon', { reg: reg.id }); return { ok: true }; }
  if (a.regs) {
    if (S.tk > Math.round(S.ticks * a.regs.jusqua)) return { ok: true };
    for (const r of etat.regiments) {
      if (r.camp !== NOUS || r.effectif <= 0) continue;
      if (r.boost && (!r.boost.carte || r.boost.fin > t + CJ.relais)) { if (r.boost.carte && a.regs.intrepide) r.boost.intrepide = true; continue; }      // (un drapeau, un clairon plus long : on ne les écrase pas)
      r.boost = { o: 'clairon', fin: t + CJ.relais, vit: a.regs.vit, intrepide: a.regs.intrepide, carte: true };
    }
    return { ok: true };
  }
  if (a.flammes || a.grenades) { J.attente.push({ carte: id, reg: reg.id, flammes: a.flammes, grenades: a.grenades }); return { ok: true }; }
  if (a.moteur) {
    const chars = etat.chars.filter(c => c.camp === NOUS && c.etat !== 'detruit' && c.etat !== 'rentre');
    if (!chars.length) return a.q === 'continu' ? { ok: true } : refuser(B, id, 'Aucun de nos chars sur le champ.');
    if (a.q === 'continu' && chars.every(c => c.boostFin)) return { ok: true };
    appliquer(B, ctx, { id: 'moteur', cat: 'char', e: { vit: a.moteur.vit, duree: a.moteur.duree ?? resteJour(S) } }, NOUS, -1, zone);
    if (a.q !== 'continu') dire(B, id, 'moteur');
    return { ok: true };
  }
  if (a.chars) return charsNeufs(S, id, a.chars, u);
  if (a.flotte) {
    if (!LG) return refuser(B, id, 'Pas d\'aérodrome dans cette bataille.');
    appliquer(B, ctx, { id: 'escadrille', cat: 'avion', e: a.flotte }, NOUS, -1, zone);
    return { ok: true };
  }
  if (a.absurde) return absurde(S, id, a.absurde, u);
  if (a.tirCourt) {
    const x = r1(zone.x0 + 30 + u(1) * (zone.x1 - zone.x0 - 60)), eux = !!a.tirCourt.surEux && u(2) < a.tirCourt.surEux, K = CAPRICE.tirCourt;
    const y = r1(premiere(B, eux ? EUX : NOUS, x));
    etat.barrages.push({ camp: NOUS, cal: K.cal, x, y, reste: K.obus, prochain: t + 1.5 });
    dire(B, id, 'tirCourt', { x, y, surEux: eux });
    return { ok: true };
  }
  if (a.perdus) { J.perdus = { fin: t + a.perdus.duree }; dire(B, id, 'perdus'); return { ok: true }; }
  return refuser(B, id, 'Cet effet n\'existe pas.');
}

function boostClairon(reg, fin) {
  const e = OBJET.clairon.e;
  reg.boost = { o: 'clairon', fin, vit: e.vit, intrepide: e.intrepide, carte: true };
}

// « n fois par partie » : au matin, ce qui manque pour en avoir donné n (une rareté qui monte donne la différence) ; la clé : la carte et ce qu'elle donne
function parPartie(S, id, a) {
  const { B, ctx, zone, J } = S, cle = `${id}:${a.musette ? a.musette.join('+') : 'avions'}`, manque = a.n - (J.donnes[cle] ?? 0);
  if (manque <= 0) return;
  if (!B.etat.largages) return refuser(B, id, a.musette ? 'Pas de musette dans cette bataille.' : 'Pas d\'aérodrome dans cette bataille.');
  J.donnes[cle] = a.n;
  if (a.musette) { for (let k = 0; k < manque; k++) J.pile.push(...a.musette); viderPile(B, J); dire(B, id, 'musette', { o: a.musette, n: manque }); }
  else { appliquer(B, ctx, { id: 'escadrille', cat: 'avion', e: { avions: manque * a.avions } }, NOUS, -1, zone); dire(B, id, 'avions', { n: manque * a.avions }); }
}

// L'homme qu'on prend à la personne : l'objet de la carte, une fois par jour (et `n` fois dans la bataille, si la carte le dit)
function incarne(S, id, a) {
  const { B, J, t } = S, { etat } = B, LG = etat.largages, A = B.armee, P = B.pilotes?.[NOUS];
  if (!P || !LG) return;
  const cle = `${id}:${a.personne.o}`;
  if (J.faits[cle] === etat.jour || (a.n && (J.donnes[cle] ?? 0) >= a.n)) return;
  const i = indiceDe(A, P.id); if (i < 0 || A.mort[i]) return;
  J.faits[cle] = etat.jour;
  if (a.n) J.donnes[cle] = (J.donnes[cle] ?? 0) + 1;
  const p = a.personne, ids = [P.id];
  if (p.autres) {      // d'autres hommes de son régiment, les plus proches de lui
    const autres = [];
    for (let j = 0; j < A.n; j++) if (j !== i && !A.mort[j] && A.reg[j] === A.reg[i]) autres.push([(A.x[j] - A.x[i]) ** 2 + (A.y[j] - A.y[i]) ** 2, A.id[j]]);
    autres.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    for (const [, q] of autres.slice(0, p.autres)) ids.push(q);
  }
  for (const h of ids) donnerObjet(B, h, p.o, t + (p.duree ?? resteJour(S)), p.e, id);
  dire(B, id, 'personne', { o: p.o, ids });
}
// Un objet d'homme (largages.js, `LG.soldats`) pour l'homme `h` ; il s'ajoute à ceux des autres cartes (une entrée par carte)
function donnerObjet(B, h, o, fin, e, carte) {
  const LG = B.etat.largages, O = OBJET[o], ee = { ...(O.e.soldat ?? {}), ...O.e, ...(e ?? {}) };
  LG.soldats = LG.soldats.filter(s => !(s.id === h && s.carte === carte));
  LG.soldats.push({ id: h, o, fin, coups: 'coups' in (e ?? {}) ? e.coups : O.e.coups ?? null, ...(e ? { e } : {}), carte });
  if (ee.frais) { const i = indiceDe(B.armee, h); if (i >= 0) B.armee.fatJ[i] = 0; }
}

// Des chars neufs : ils sortent du parc vers notre première ligne (sous nos ordres) ou, fous, vers la leur
function charsNeufs(S, id, c, u) {
  const { B, ctx, zone } = S, { etat } = B, sortis = [];
  for (let k = 0; k < c.n; k++) {
    const x = r1(zone.x0 + 30 + u(1 + k) * (zone.x1 - zone.x0 - 60));
    const y = r1(c.fous ? premiere(B, EUX, x) + sensVersEux(B, x) * CJ.versLeur : premiere(B, NOUS, x));
    const compte = etat.charsDispo?.[NOUS] != null;
    if (compte) etat.charsDispo[NOUS]++;      // un char de plus au parc, qui en sort tout de suite
    const r = ctx.sortirChar(NOUS, x, y);
    if (!r.ok) { refuser(B, id, compte ? `${r.refus} Le char neuf reste au parc.` : r.refus); continue; }
    const ch = etat.chars[etat.chars.length - 1];
    if (c.blinde) { ch.pv *= c.blinde; ch.pvMax = (ch.pvMax ?? ch.pv) * c.blinde; }
    if (c.fous) ch.fou = true;
    sortis.push(ch.id);
  }
  if (sortis.length) dire(B, id, 'chars', { chars: sortis, fous: !!c.fous });
  return sortis.length ? { ok: true } : { refus: 'Aucun char n\'a pu sortir.' };
}

// L'ordre absurde, chez nous seuls (le caprice tire un régiment de chaque camp) : un régiment sort vers leur première ligne, on ne peut plus le commander
function absurde(S, id, o, u) {
  const { B, ctx, J, t } = S, { etat } = B, D = CAPRICE.ordreAbsurde.duree;
  const regs = etat.regiments.filter(r => r.camp === NOUS && r.effectif > r.initial * 0.3 && !r.deroute && !(r.verrou > t)).sort((x, y) => x.id - y.id);
  if (!regs.length) return refuser(B, id, 'Aucun régiment en état de sortir : l\'ordre absurde ne trouve personne.');
  const debut = Math.floor(u(1) * regs.length);
  for (let k = 0; k < regs.length; k++) {
    const reg = regs[(debut + k) % regs.length], x = reg.ordre?.trace ? (reg.ordre.trace.x0 + reg.ordre.trace.x1) / 2 : reg.ordre?.x ?? reg.depart.x;
    if (!ctx.marcher?.([reg.id], r1(x), r1(premiere(B, EUX, x)), NOUS)?.ok) continue;
    reg.verrou = t + D;
    J.sig[reg.id] = signature(reg.ordre);      // (l'ordre absurde n'est pas un ordre de nous : il ne compte ni comme ordre ni comme assaut)
    if (o.clairon) boostClairon(reg, t + D);
    if (o.flammes) J.attente.push({ carte: id, reg: reg.id, flammes: { hommes: o.flammes, duree: D } });
    dire(B, id, 'absurde', { reg: reg.id });
    return { ok: true };
  }
  return refuser(B, id, 'Aucun chemin vers leurs lignes : l\'ordre absurde reste sans suite.');
}

// Les lance-flammes et les grenades d'un assaut : ils partent quand un homme du régiment a l'ennemi à portée (jusqu'au soir)
function attendre(S) {
  const { B, ctx, J, t } = S, { etat } = B, A = B.armee;
  if (!J.attente.length || !etat.largages || !A.dens) return;
  J.attente = J.attente.filter(w => {
    const reg = etat.regiments[w.reg];
    if (!reg || reg.effectif <= 0) return false;
    if (w.grenades) {
      const n = grenadesDuRegiment(B, ctx, reg, { grenades: w.grenades.n, portee: w.grenades.portee }, true);
      if (n) dire(B, w.carte, 'grenades', { reg: reg.id, n });
      return !n;
    }
    const prets = [];
    for (let i = 0; i < A.n && prets.length < w.flammes.hommes; i++) {
      if (A.mort[i] || A.reg[i] !== reg.id || A.blessure[i] === 1) continue;
      if (cibleDense(A, A.x[i], A.y[i], EUX, CJ.approche)) prets.push(A.id[i]);
    }
    if (!prets.length) return true;
    for (const h of prets) donnerObjet(B, h, 'lanceflammes', t + w.flammes.duree, null, w.carte);
    dire(B, w.carte, 'flammes', { reg: reg.id, ids: prets });
    return false;
  });
}

// L'heure d'obus perdus d'une carte maudite : des 75 et des 155 au hasard sur tout le champ, au rythme du caprice
function obusPerdus(S) {
  const { B, ctx, rng, zone, J, t, tk } = S, K = CAPRICE.obusPerdus;
  if (t >= J.perdus.fin) { J.perdus = null; return; }
  if (tk % Math.round(K.cadence / PAS)) return;
  const x = zone.x0 + 10 + rng() * (zone.x1 - zone.x0 - 20), y = zone.y0 + 10 + rng() * (zone.y1 - zone.y0 - 20);
  ctx.obus(r1(x), r1(y), K.cals[Math.floor(rng() * K.cals.length)]);
}

// La pile : ce qui attend une place dans la musette y entre dès qu'il y en a une
function viderPile(B, J) {
  const M = B.etat.largages?.musette[NOUS];
  while (M && J.pile.length && M.length < LARGAGE.musette) M.push(J.pile.shift());
}

/* Lecture (l'écran, S2) : ce qui attend une place dans la musette */
export const pileCartes = etat => etat.cartes?.jeu?.pile ?? [];
