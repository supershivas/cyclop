/* Les nids de mitrailleuses (Jérôme, v0.83.0) : la logique, pure. Un nid vit dans `etat.nids` (sauvegardé) : { id, camp, troncon, x, y, face, pv, etat: 'actif' | 'detruit', tire }.
   Il est posé sur le parapet de la 1re ligne de son camp. Tant qu'il est actif, que son tronçon est à son camp et qu'un de ses hommes le sert, il tire en avant sur l'autre camp ;
   un obus l'abîme, à zéro il est détruit ; le génie (genie.js) ou, en face, la nuit, le refait. Les sapeurs le refont : `reparerNid`. */
import { NIDS } from './data/nids.js?v=0.176.14';
import { CALIBRES } from './data/calibres.js?v=0.176.14';
import { ligneY } from './tranchees.js?v=0.176.14';
import { hauteurM, trouBalle, toucher } from './terrain.js?v=0.176.14';
import { hash2 } from './lib/rng.js?v=0.176.14';
import { GRILLE } from './army.js?v=0.176.14';
import { BONUS, GAINS, chevronsDe } from './data/experience.js?v=0.176.14';
import { zone as zoneDe } from './bataille.js?v=0.176.14';

/* Les nids du départ : un par secteur de 100 m sur la 1re ligne de chaque camp, au milieu du 2e tronçon de chaque quart de la ligne. */
export function creerNids(B) {
  const nids = [];
  for (const L of B.lignes) {
    if (L.rang !== 0) continue;
    const ts = B.troncons.map((t, k) => [t, k]).filter(([t]) => B.lignes[t.ligne] === L).sort((a, b) => a[0].x0 - b[0].x0);
    const nS = Math.max(4, Math.round(ts.length / 4)), par = Math.max(1, Math.floor(ts.length / nS));      // (v0.110.0 : un par 100 m, quatre sur les 400 m d'avant, huit sur 800 m)
    for (let s = 0; s < nS; s++) {
      const e = ts[s * par + NIDS.tronconDuSecteur]; if (!e) continue;
      const [t, k] = e, x = (t.x0 + t.x1) / 2;
      nids.push({ id: nids.length, camp: L.camp, troncon: k, x, y: Math.round((ligneY(L, x) + L.face * (L.amp + 1.6)) * 10) / 10, face: L.face, pv: NIDS.pv, etat: 'actif', tire: 0, muni: NIDS.munitions, exp: 0, tues: 0, rafales: 0, servi: -1, servant: -1, tuesReg: {}, ax: 0, ay: L.face });
    }
  }
  return nids;
}

/* Un obus tombé en (x, y) : les nids à portée perdent des pv ; rend rien (les événements disent ceux qui tombent). */
export function degatsNids(B, x, y, cal) {
  const rayon = (CALIBRES[cal]?.rayon ?? 4) * NIDS.zone, base = NIDS.obus[cal] ?? 0;
  for (const n of B.etat.nids) {
    if (n.etat === 'detruit') continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d >= rayon) continue;
    n.pv -= base * (1 - d / rayon);
    if (n.pv <= 0) { n.pv = 0; n.etat = 'detruit'; B.evenements.push({ type: 'nid-detruit', x: n.x, y: n.y, camp: n.camp, nid: n.id }); }
  }
}

/* Le nid refait (par le génie) */
export function reparerNid(B, id) {
  const n = B.etat.nids.find(k => k.id === id);
  if (!n || n.etat !== 'detruit') return false;
  n.pv = NIDS.pv; n.etat = 'actif'; n.tire = 0; n.muni = NIDS.munitions;
  B.evenements.push({ type: 'nid-repare', x: n.x, y: n.y, camp: n.camp, nid: n.id });
  return true;
}

/* Le nid détruit que vise (x, y) (à moins de 8 m), de `camp` : son numéro, ou -1 */
export function nidDetruitVise(B, camp, x, y) {
  let m = -1, d0 = 64;
  for (const n of B.etat.nids) { if (n.camp !== camp || n.etat !== 'detruit') continue; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < d0) { d0 = d; m = n.id; } }
  return m;
}

/* Le poste de son servant (v0.144.1) : le fond de la tranchée au droit du nid (le nid est sur le parapet, à `amp` + 1,6 m de la ligne : à portée de `equipage`). */
export function posteDe(B, n) { return [n.x, ligneY(B.lignes[B.troncons[n.troncon].ligne], n.x)]; }

/* L'indice dans l'armée du servant d'un nid, ou -1 (l'indice se retient dans `n.si` ; `compacter` les décale : on le retrouve par le numéro, un homme qui n'y est plus est mort) */
function indiceServant(A, n) {
  if (n.servant < 0) return -1;
  if (n.si >= 0 && n.si < A.n && A.id[n.si] === n.servant) return n.si;
  for (let i = 0; i < A.n; i++) if (A.id[i] === n.servant) { n.si = i; return i; }
  return -1;
}

/* Les servants (Jérôme, v0.144.1 : « un des soldats doit être posté dans le nid de mitrailleuse s'il est actif ; s'il meurt, il est remplacé tant que la mitrailleuse est opérationnelle ») : à chaque pas, un nid actif dont le
   tronçon est à son camp a UN homme posté (`n.servant`, son numéro, sauvegardé). Il marche à son poste (`ctx.postes`, army.js) et y reste ; blessé, mort, en déroute, ou le nid détruit ou pris : le poste est libre ; le plus proche
   homme valide de son camp à moins de `recrute` m le remplace (une recherche par seconde et par nid vacant : rien de plus qu'un parcours de l'armée). Rend les postes à tenir : numéro de l'homme → [x, y]. Sans hasard. */
export function pourvoirNids(B) {
  const { etat, armee: A } = B, postes = new Map(), pris = new Set(), regs = etat.regiments;
  const valide = i => i >= 0 && !A.mort[i] && !A.blessure[i] && !regs[A.reg[i]]?.deroute;
  for (const n of etat.nids) {
    n.servant ??= -1;
    const tenu = n.etat === 'actif' && etat.troncons[n.troncon] === n.camp;
    if (n.servant >= 0 && !(tenu && valide(indiceServant(A, n)))) { n.servant = -1; n.si = -1; }
    if (n.servant >= 0) pris.add(n.servant);
  }
  for (const n of etat.nids) {
    if (n.servant < 0 && n.etat === 'actif' && etat.troncons[n.troncon] === n.camp && etat.temps >= (n.cherche ?? 0)) {
      const [px, py] = posteDe(B, n); let m = -1, d0 = NIDS.recrute * NIDS.recrute;
      for (let i = 0; i < A.n; i++) {
        if (A.camp[i] !== n.camp || !valide(i) || pris.has(A.id[i])) continue;
        const d = (A.x[i] - px) ** 2 + (A.y[i] - py) ** 2;
        if (d < d0) { d0 = d; m = i; }
      }
      if (m >= 0) { n.servant = A.id[m]; n.si = m; pris.add(n.servant); } else n.cherche = etat.temps + 1;
    }
    if (n.servant >= 0) postes.set(n.servant, posteDe(B, n));
  }
  return postes;
}

/* Qui sert ce poste en ce moment : l'homme posté (`n.servant`), s'il est arrivé à moins de `equipage` m ; sans homme posté (personne à moins de `recrute` m), l'homme de son camp, debout, valide, le plus proche à moins de `equipage` m. Rend l'indice dans l'armée, ou -1 (personne : le poste se tait et sa fenêtre est inactive).
   Le régiment de cet homme (`A.reg[i]`) est celui à qui l'on attribue ce que le poste produit à cet instant (v0.115.0). */
export function servantNid(B, n, exact = false) {
  const A = B.armee, E = NIDS.equipage;
  let m = -1, d0 = E * E;
  if (n.servant >= 0) {      // l'homme posté, et lui seul : tant qu'il marche vers son poste, le nid se tait
    const i = indiceServant(A, n);
    return i >= 0 && !A.mort[i] && !A.blessure[i] && (A.x[i] - n.x) ** 2 + (A.y[i] - n.y) ** 2 <= d0 ? i : -1;
  }
  const voir = i => { if (A.camp[i] !== n.camp || A.mort[i] || A.blessure[i]) return; const d = (A.x[i] - n.x) ** 2 + (A.y[i] - n.y) ** 2; if (d <= d0) { d0 = d; m = i; } };
  if (!exact && A.cellStart && A.sorted) {      // (dans un pas : la grille du pas ; hors d'un pas — un ordre, la fenêtre —, on compte les hommes tels qu'ils sont)
    const g0x = Math.max(0, ((n.x - E) / GRILLE) | 0), g1x = Math.min(A.gw - 1, ((n.x + E) / GRILLE) | 0), g0y = Math.max(0, ((n.y - E) / GRILLE) | 0), g1y = Math.min(A.gh - 1, ((n.y + E) / GRILLE) | 0);
    for (let gy = g0y; gy <= g1y; gy++) for (let gx = g0x; gx <= g1x; gx++) { const c = gy * A.gw + gx; for (let s = A.cellStart[c], e = A.cellStart[c + 1]; s < e; s++) voir(A.sorted[s]); }
  } else for (let i = 0; i < A.n; i++) voir(i);
  return m;
}
/* Pourquoi un poste ne peut pas être ordonné ou ne tire pas (le texte du refus), ou '' : détruit, tronçon pris, ou aucun servant */
export function raisonInactif(B, n) {
  if (n.etat === 'detruit') return 'Ce poste est détruit : le génie doit le refaire.';
  if (B.etat.troncons[n.troncon] !== n.camp) return 'Son tronçon est pris : plus personne pour le servir.';
  if (servantNid(B, n, true) < 0) return `Aucun de nos hommes à moins de ${NIDS.equipage} m : le poste est inactif tant qu'aucun soldat ne le sert.`;
  return '';
}

/* Les ordres du poste (lot E) : tourner son cône vers (x, y). Rend '' si c'est possible, sinon la raison du refus. L'axe est un vecteur unitaire (ax, ay) : pas de trigonométrie dans l'état. */
export function refusOrienterNid(B, id, camp, x, y) {
  const n = B.etat.nids.find(k => k.id === id);
  if (!n || n.camp !== camp) return 'Ce poste de mitrailleuse n\'est plus à vous.';
  if (n.etat === 'detruit') return 'Ce poste est détruit : le génie doit le refaire.';
  if (B.etat.phase !== 'jour') return 'La nuit, les ordres attendent l\'aube.';
  const Z = zoneDe(B);
  if (x < Z.x0 || y < Z.y0 || x >= Z.x1 || y >= Z.y1) return 'Hors du secteur.';
  const d = Math.hypot(x - n.x, y - n.y);
  if (d < 4) return 'Trop près du poste : visez plus loin.';
  if ((y - n.y) * n.face / d < Math.cos(NIDS.pivot * Math.PI / 180)) return `Trop de travers : le poste ne tourne que de ${NIDS.pivot}° de chaque côté de sa direction d'origine.`;
  return raisonInactif(B, n);       // sans servant, la fenêtre du poste est inactive (v0.115.0)
}
export function orienterNid(B, id, camp, x, y) {
  const refus = refusOrienterNid(B, id, camp, x, y);
  if (refus) return { refus };
  const n = B.etat.nids.find(k => k.id === id), d = Math.hypot(x - n.x, y - n.y);
  n.ax = Math.round((x - n.x) / d * 1000) / 1000; n.ay = Math.round((y - n.y) / d * 1000) / 1000;
  return { ok: true };
}
/* L'aube : les postes tenus refont leur bande (les munitions) et passent une nuit de plus au front (l'expérience). */
export function aubeNids(B) {
  for (const n of B.etat.nids) {
    if (n.etat !== 'actif') continue;
    n.muni = NIDS.munitions;
    if (B.etat.troncons[n.troncon] === n.camp) n.exp = Math.min(1, (n.exp ?? 0) + GAINS.nid.nuit);
  }
}
/* Les chevrons d'un poste et sa cadence (le bonus, data/experience.js) */
export const chevronsNid = n => chevronsDe(n.exp ?? 0);
export const cadenceNid = n => NIDS.cadence * (1 - BONUS.nid.cadence * chevronsNid(n));

/* La mitrailleuse à la main (Jérôme, 24 nov., v0.168.0 : « on contrôle le tir ») : un mitrailleur par camp, `B.mitrailleurs[camp]` (jamais sauvegardé), posé par des commandes, les mêmes seul
   ou à deux (lockstep : `mitrailleur`) : { id } : prendre le poste ; { tir: true | false } : le bouton tenu ; { regard: rad } : où il pointe ; { fin: true } : le rendre (il retire seul).
   Rend '' ou la raison du refus. */
export function commanderMitrailleur(B, camp, c) {
  B.mitrailleurs ??= [null, null];
  let K = B.mitrailleurs[camp];
  if (c.fin) { B.mitrailleurs[camp] = null; return ''; }
  if (c.id !== undefined && K?.id !== c.id) {
    const n = B.etat.nids.find(k => k.id === c.id);
    if (!n || n.camp !== camp) return 'Ce poste de mitrailleuse n\'est plus à vous.';
    if (n.etat === 'detruit') return 'Ce poste est détruit : le génie doit le refaire.';
    K = B.mitrailleurs[camp] = { id: c.id, tir: false, regard: Math.round(Math.atan2(n.ay, n.ax) * 1000) / 1000, el: 0, creux: 0, refus: null, dit: '', coups: 0, dernier: null };
  }
  if (!K) return 'Aucun poste en main.';
  if (c.tir !== undefined) { K.tir = !!c.tir; if (!K.tir) K.dit = ''; }
  if (c.regard !== undefined) K.regard = c.regard;
  if (c.el !== undefined) K.el = Math.max(-1.2, Math.min(1.2, c.el));      // (la hauteur du tir, rad : − vers le sol ; v0.169.0)
  return '';
}
/* Une rafale à la main : seulement le bouton tenu, dans le regard (cap et hauteur : `regard`, `el`), limitée par le pivot du poste (jamais vers nos tranchées) ; le refus est dit une fois par appui.
   La gerbe (v0.169.0) part de la bouche (`bouche` m au-dessus du sol du poste) et avance mètre par mètre : elle s'arrête au premier relief plus haut qu'elle (un parapet aussi), au premier arbre
   qu'elle traverse (il reçoit la rafale : à `arbre` rafales il tombe), sinon à la portée ; au sol elle creuse de petits trous (`trouBalle`, rejoués) ; un homme d'en face n'est touché que si elle passe
   à hauteur de son corps, avant ce qui l'arrête. */
function tirMain(B, ctx, rng, n, K) {
  const { etat, armee: A, terrain: T, R } = B, dt = ctx.dt, Mn = NIDS.main;
  n.tire = (n.tire ?? 0) + dt;
  if (!K.tir) { n.statut = 'main'; return; }
  const dire = r => { if (K.dit !== r) { K.dit = r; K.refus = r; } };
  if (n.muni <= 0) { n.statut = 'sec'; dire('La bande est vide : elle se refait à l\'aube.'); return; }
  const sv = servantNid(B, n);
  if (sv < 0) { n.statut = 'seul'; dire(`Aucun de nos hommes à moins de ${NIDS.equipage} m pour la servir.`); return; }
  const rx = Math.cos(K.regard), ry = Math.sin(K.regard);
  if (ry * n.face < Math.cos(NIDS.pivot * Math.PI / 180)) { n.statut = 'main'; dire(`Trop de travers : elle ne tourne que de ${NIDS.pivot}° de chaque côté.`); return; }
  if (n.tire < Mn.periode * cadenceNid(n) / NIDS.cadence) return;
  n.tire = 0; n.servi = A.reg[sv]; n.statut = 'tire'; n.derniere = etat.temps;
  // la gerbe : sa hauteur absolue au fil de la distance, le premier obstacle
  const sol = (x, y) => { const i = Math.floor(x), j = Math.floor(y); return i < 0 || j < 0 || i >= T.W || j >= T.H ? -1e9 : hauteurM(T, j * T.W + i); };
  const z0 = sol(n.x, n.y) + Mn.bouche, tg = Math.tan(K.el ?? 0), zA = d => z0 + d * tg;
  let fin = NIDS.portee, auSol = false;
  for (let d = 1; d <= NIDS.portee; d++) if (zA(d) < sol(n.x + rx * d, n.y + ry * d)) { fin = d; auSol = true; break; }
  let arbre = -1;
  for (let k = 0; k < T.arbres.length; k++) {
    const a = T.arbres[k]; if (a.abattu) continue;
    const dx = a.i + 0.5 - n.x, dy = a.j + 0.5 - n.y, d = dx * rx + dy * ry; if (d < 1 || d >= fin) continue;
    const lat = Math.abs(dx * ry - dy * rx), h = zA(d) - sol(a.i + 0.5, a.j + 0.5);
    if (h < 0 || h > Mn.cime || lat > (h < Mn.tronc ? Mn.large : Mn.couronne)) continue;
    fin = d; auSol = false; arbre = k;
  }
  const c2 = Math.cos(Mn.cone); let touches = 0, vise = 0;
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i] || A.camp[i] === n.camp) continue;
    const dx = A.x[i] - n.x, dy = A.y[i] - n.y, d = Math.hypot(dx, dy);
    if (d >= fin || d < 2 || (dx * rx + dy * ry) / d < c2) continue;
    const h = zA(d) - sol(A.x[i], A.y[i]); if (h < 0 || h > Mn.taille) continue;      // au-dessus de sa tête (ou dans le sol devant lui) : la gerbe le manque
    vise++;
    if (rng() < Mn.touche * (1.4 - d / NIDS.portee)) { ctx.frapper(i, 'nid', NIDS.gravite, null, -1, n.servi); touches++; if (A.mort[i]) { n.tues = (n.tues ?? 0) + 1; n.tuesReg ??= {}; n.tuesReg[n.servi] = (n.tuesReg[n.servi] ?? 0) + 1; } }
    else A.peur[i] = Math.max(A.peur[i], NIDS.peur * (1 - d / NIDS.portee));
  }
  const tx = n.x + rx * fin, ty = n.y + ry * fin;
  if (auSol) {      // les petits trous, autour du point de chute (un hachage du nombre d'impacts : pas le générateur)
    K.creux = (K.creux ?? 0) + Mn.trous;
    for (let q = 0; K.creux >= 1; q++, K.creux--) {
      const k = etat.impacts.length, x = Math.round((tx + (hash2(k, q, etat.graine + 71) - 0.5) * 2.4) * 10) / 10, y = Math.round((ty + (hash2(k, q, etat.graine + 72) - 0.5) * 2.4) * 10) / 10;
      if (x < 0 || y < 0 || x >= T.W || y >= T.H) continue;
      etat.impacts.push([etat.jour, etat.tickJour, Math.round(x * 10), Math.round(y * 10), -1]);
      trouBalle(T, x, y, R);
    }
  }
  if (arbre >= 0) {      // l'arbre reçoit la rafale ; à `arbre` rafales il tombe (rejoué avec les impacts)
    etat.arbresTouches ??= {}; const nb = (etat.arbresTouches[arbre] ?? 0) + 1; etat.arbresTouches[arbre] = nb;
    const a = T.arbres[arbre];
    B.evenements.push({ type: 'arbre-touche', x: a.i + 0.5, y: a.j + 0.5, h: zA(fin) - sol(a.i + 0.5, a.j + 0.5), camp: n.camp });
    if (nb >= Mn.arbre) { a.abattu = 1; toucher(T, a.i, a.j); (etat.arbresTombes ??= []).push([arbre, etat.jour, etat.tickJour]); delete etat.arbresTouches[arbre]; B.evenements.push({ type: 'arbre-tombe', x: a.i + 0.5, y: a.j + 0.5, camp: n.camp }); }
  }
  if (++K.coups >= Mn.parBande) { K.coups = 0; n.muni--; n.rafales = (n.rafales ?? 0) + 1; }
  if (vise) n.exp = Math.min(1, (n.exp ?? 0) + GAINS.nid.touche * touches);
  K.dernier = { n: (K.dernier?.n ?? 0) + 1, touches, tx, ty, h: Math.max(0, zA(fin) - sol(tx, ty)), arbre: arbre >= 0, sol: auSol };
  if (B.tirs.length < 2000) B.tirs.push(n.x, n.y, tx, ty, n.camp, -1);
}

/* Un pas de chaque nid. `ctx` : celui de `avancer` (frapper, tir…). */
export function avancerNids(B, ctx, rng) {
  const { etat, armee: A, R } = B, dt = ctx.dt, c2 = Math.cos(NIDS.demiCone);
  for (const n of etat.nids) {
    if (n.etat !== 'actif') continue;
    if (etat.troncons[n.troncon] !== n.camp) { n.statut = 'pris'; continue; }  // son tronçon est pris : plus personne pour le servir
    { const K = B.mitrailleurs?.[n.camp]; if (K && K.id === n.id) { tirMain(B, ctx, rng, n, K); continue; } }      // tenue à la main (v0.168.0) : elle ne tire plus seule
    n.tire = (n.tire ?? 0) + dt;
    if (n.tire < cadenceNid(n)) continue;
    if (n.muni <= 0) { n.statut = 'sec'; continue; }                      // la bande est vide jusqu'à l'aube
    // servi : un de ses hommes à moins de `equipage` m ; le plus proche est le servant, et son régiment reçoit ce que le poste produit
    const sv = servantNid(B, n);
    if (sv < 0) { n.statut = 'seul'; n.servi = -1; continue; }              // personne à moins de `equipage` m : le poste se tait (les hommes sont partis)
    n.servi = A.reg[sv];
    n.tire = 0;
    let vise = 0, touches = 0, tx = n.x + n.ax * 40, ty = n.y + n.ay * 40;
    for (let i = 0; i < A.n; i++) {
      if (A.mort[i] || A.camp[i] === n.camp) continue;
      const dx = A.x[i] - n.x, dy = A.y[i] - n.y, d = Math.hypot(dx, dy);
      if (d >= NIDS.portee || d < 2 || (dx * n.ax + dy * n.ay) / d < c2) continue;
      vise++; tx = A.x[i]; ty = A.y[i];
      if (rng() < NIDS.touche * (1.4 - d / NIDS.portee)) { ctx.frapper(i, 'nid', NIDS.gravite, null, -1, n.servi); touches++; if (A.mort[i]) { n.tues = (n.tues ?? 0) + 1; n.tuesReg ??= {}; n.tuesReg[n.servi] = (n.tuesReg[n.servi] ?? 0) + 1; } }
      else A.peur[i] = Math.max(A.peur[i], NIDS.peur * (1 - d / NIDS.portee));
    }
    n.statut = vise ? 'tire' : 'veille';                                  // 'veille' : servi, mais aucun ennemi dans son cône à portée
    if (vise) { n.derniere = etat.temps; n.muni--; n.rafales = (n.rafales ?? 0) + 1; n.exp = Math.min(1, (n.exp ?? 0) + GAINS.nid.rafale + GAINS.nid.touche * touches); }
    if (vise && B.tirs.length < 2000) { B.tirs.push(n.x, n.y, tx, ty, n.camp, -1); B.tirs.push(n.x, n.y, tx + 2, ty - 2, n.camp, -1); }
  }
  void R;
}
