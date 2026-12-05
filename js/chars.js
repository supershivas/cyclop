/* Les chars d'assaut (Jérôme, v0.47.0) : la logique, pure (aucun DOM ni horloge ; le hasard vient du générateur de la bataille, passé en paramètre).
   Un char vit dans `etat.chars` (sauvegardé) : { id, camp, modele, x, y, tx, ty, pv, etat, v }. Il part de l'arrière de son camp (`arriere`), marche en droite
   ligne vers (tx, ty) à la vitesse de son modèle, ralentie par un cratère (la moitié de ce qu'il franchit), arrêtée par un cratère plus profond ou par l'eau
   profonde (`enlise` : il reste là et tire) ; il tire sur l'autre camp à portée ; un obus tombé près de lui l'abîme (`degatsChars`), jusqu'à l'épave (`detruit`).
   Les tranchées se franchissent (elles font 1,5 m : son modèle les passe). Les ordres rendent { refus } comme les barrages. */
import { modif, charsDispo, parcChars, prochainDuParc, sortieChars, niveauDe } from './camp.js?v=0.185.0';
import { PARC } from './data/parc.js?v=0.185.0';
import { CHARS, CHAR_PAR_DEFAUT, CHAR_RECHARGE, CHAR_DEPART, CHAR_OBUS, CHAR_ROUTE, CHAR_MAIN } from './data/chars.js?v=0.185.0';
import { CALIBRES } from './data/calibres.js?v=0.185.0';
import { effrayer, DENSITE } from './army.js?v=0.185.0';
import { BONUS, GAINS, chevronsDe } from './data/experience.js?v=0.185.0';
import { zone as zoneDe } from './bataille.js?v=0.185.0';
import { detruirePont } from './eaux.js?v=0.185.0';
import { toucher } from './terrain.js?v=0.185.0';
import { PONTS_JEU, typePont } from './data/ponts.js?v=0.185.0';
import { charEnReparation } from './genie.js?v=0.185.0';

// la case devant lui est une route intacte (v0.182.1) : il y va plus vite
const surChaussee = (T, c) => c >= 0 && T.route?.[c] && T.diff[c] === 0 ? (T.route[c] === 1 ? CHAR_ROUTE.chaussee.pavee : CHAR_ROUTE.chaussee.chemin) : 1;

/* La route d'un char (Jérôme, v0.59.3 : « ils doivent contourner les fleuves, passer par les ponts ») : une recherche sur une grille de `CHAR_ROUTE.maille` mètres, de (x0, y0) à (tx, ty), qui évite
   l'eau profonde, les cratères qu'il ne franchit pas, les ponts qui ne le portent pas, et se détourne des cratères à demi profonds. Rend les points à suivre (le dernier est le but), ou null
   (aucun passage). Ne lit que le terrain : le même chemin chez les deux joueurs. */
function coutCase(T, c, M, cr) {
  if (T.profond[c]) return Infinity;
  if (T.pont[c] && !PONTS_JEU[typePont(T.pontsListe[T.pont[c] - 1].type)].char) return Infinity;
  const prof = T.troncon && T.troncon[c] >= 0 ? 0 : -T.diff[c];
  return prof >= M.franchit ? Infinity : prof >= M.franchit / 2 ? cr : 1;
}
export function routeChar(B, x0, y0, tx, ty, modele = CHAR_PAR_DEFAUT, franchit = null) {
  const T = B.terrain, M = franchit ? { ...CHARS[modele], franchit } : CHARS[modele], m = CHAR_ROUTE.maille, W = Math.ceil(T.W / m), H = Math.ceil(T.H / m), N = W * H;
  const noeud = (x, y) => Math.max(0, Math.min(H - 1, Math.floor(y / m))) * W + Math.max(0, Math.min(W - 1, Math.floor(x / m)));
  const caseCout = (x, y) => { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < T.W && j < T.H ? coutCase(T, j * T.W + i, M, CHAR_ROUTE.cratere) : Infinity; };
  // un point est libre s'il l'est avec `marge` mètres de chaque côté (le char fait deux mètres de large et vire sur plusieurs mètres : le bord d'un trou ou de l'eau l'arrêterait)
  const marge = CHAR_ROUTE.marge, large = (x, y) => Math.max(caseCout(x, y), caseCout(x + marge, y), caseCout(x - marge, y), caseCout(x, y + marge), caseCout(x, y - marge));
  const libre = (x, y) => large(x, y) < Infinity;
  const cout = new Float64Array(N);
  for (let k = 0; k < N; k++) cout[k] = large((k % W) * m + m / 2, Math.floor(k / W) * m + m / 2);
  const dep = noeud(x0, y0), but = noeud(tx, ty);
  cout[dep] = 1; cout[but] = Math.min(cout[but], CHAR_ROUTE.cratere);
  if (!isFinite(cout[but])) return null;
  const dist = new Float64Array(N).fill(Infinity), pere = new Int32Array(N).fill(-1), tas = [];
  const pousser = (k, d) => { tas.push([d, k]); let i = tas.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
  const tirer = () => { const t = tas[0], d = tas.pop(); if (tas.length) { tas[0] = d; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, q = i; if (l < tas.length && tas[l][0] < tas[q][0]) q = l; if (r < tas.length && tas[r][0] < tas[q][0]) q = r; if (q === i) break; [tas[q], tas[i]] = [tas[i], tas[q]]; i = q; } } return t; };
  dist[dep] = 0; pousser(dep, 0);
  const cibleX = (but % W) * m + m / 2, cibleY = Math.floor(but / W) * m + m / 2;
  while (tas.length) {
    const [d, k] = tirer();
    if (d > dist[k]) continue;
    if (k === but) break;
    const kx = k % W, ky = (k / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = kx + dx, ny = ky + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx; if (!isFinite(cout[n])) continue;
      if (dx && dy && (!isFinite(cout[ky * W + nx]) || !isFinite(cout[ny * W + kx]))) continue;      // pas de coin coupé à travers l'eau
      const nd = d + (dx && dy ? 1.4142 : 1) * cout[n];
      if (nd < dist[n]) { dist[n] = nd; pere[n] = k; pousser(n, nd); }
    }
  }
  if (!isFinite(dist[but])) return null;
  const pts = [];
  for (let k = but; k >= 0; k = pere[k]) pts.push([(k % W) * m + m / 2, Math.floor(k / W) * m + m / 2]);
  pts.reverse(); pts[0] = [x0, y0]; pts[pts.length - 1] = [tx, ty];
  // on raccourcit : d'un point, on saute à l'avant-dernier qu'on voit en ligne droite
  const droit = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let q = 1; q < n; q++) if (!libre(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n)) return false; return true; };
  const sortie = [];
  for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !droit(pts[i], pts[j])) j--; sortie.push(pts[j]); i = j; }
  return sortie;
}

/* Peut-on lancer un char de (camp) vers (x, y) ? `depart` : { x, y } d'où il partirait. */
export function refusChar(B, depart, x, y, camp = 0) {
  if (!depart) return 'Pas de route pour un char ici.';
  if (charsDispo(B.etat, camp) === 0) return 'Plus un char au parc : ceux de la bataille sont sortis (le parc en garde plus à ses niveaux supérieurs).';
  if (charsDispo(B.etat, camp) !== null && !prochainDuParc(B.etat, camp, id => charEnReparation(B.etat, id))) return 'Le dernier char du parc est sous les mains du génie : il sort quand la réparation est finie.';
  if (Math.hypot(x - depart.x, y - (depart.ar ?? depart.y)) < CHAR_DEPART) return `Trop près de ses lignes : visez à plus de ${CHAR_DEPART} m.`;
  if (depart.ar !== undefined && !routeChar(B, depart.x, depart.ar, x, y, undefined, CHARS[CHAR_PAR_DEFAUT].franchit * modif(B.etat, camp, 'chars.franchit'))) return 'Aucun passage pour un char jusque-là : eau, cratères ou pont trop faible.';
  return '';
}

export function lancerChar(B, camp, depart, x, y, modele = CHAR_PAR_DEFAUT) {
  const { etat } = B;
  // le char du parc : un neuf s'il en reste, sinon un char rentré du champ, avec ses dégâts, son expérience et son numéro (v0.130.0)
  const pris = charsDispo(etat, camp) !== null ? prochainDuParc(etat, camp, id => charEnReparation(etat, id)) : null, R = pris?.rentre ?? null;
  if (charsDispo(etat, camp) !== null) etat.charsDispo[camp]--;
  if (R) parcChars(etat, camp).splice(parcChars(etat, camp).indexOf(R), 1);
  // `ar` : la rangée de l'arrière de son camp, où la route finit ; `chemin` : les points qu'il suit ensuite (`routeChar`), `k` celui qu'il vise
  const franchit = CHARS[modele].franchit * modif(etat, camp, 'chars.franchit'), pv = Math.round(CHARS[modele].pv * modif(etat, camp, 'chars.pv'));     // le parc des chars (v0.88.0)
  const chemin = depart.ar !== undefined ? routeChar(B, depart.x, depart.ar, x, y, modele, franchit) : null;
  const ex = chemin ? 0 : x - depart.x, ey = chemin ? depart.ar - depart.y : y - depart.y, en = Math.hypot(ex, ey) || 1, hx = ex / en, hy = ey / en;
  const id = R ? R.id : Math.max(-1, ...etat.chars.map(c => c.id), ...(etat.parcChars ?? []).flat().map(r => r.id)) + 1;
  etat.chars.push({ id, camp, modele, x: depart.x, y: depart.y, ar: depart.ar, dx0: depart.x, tx: x, ty: y, chemin, k: 0, pv: R ? R.pv : pv, pvMax: R ? R.pvMax : pv, exp: R?.exp ?? 0, tues: R?.tues ?? 0, tuesCanon: R?.tuesCanon ?? 0, tuesMitr: R?.tuesMitr ?? 0, obus: R?.obus ?? 0, repar: R?.repar ?? 0, jour: etat.jour, franchit, vit: modif(etat, camp, 'chars.vitesse'), canonMod: modif(etat, camp, 'chars.canon'), canonT: etat.temps, cible: null, vise: null, etat: 'avance', v: 0, hx, hy, cap: Math.atan2(hy, hx) });
}
export const RECHARGE_CHAR = CHAR_RECHARGE;


/* Où tirerait ce char : la cible qu'on lui a donnée si elle est à portée, sinon le carré de 8 m le plus chargé d'ennemis (à portée, au-delà de `minimum` : pas sur soi). Rend [x, y] ou null. */
function viser(B, c, G) {
  const A = B.armee, p2 = G.portee * G.portee, m2 = G.minimum * G.minimum;
  if (c.cible) { const d2 = (c.cible[0] - c.x) ** 2 + (c.cible[1] - c.y) ** 2; if (d2 <= p2 && d2 >= m2) return c.cible; }
  const de = A.dens[1 - c.camp], r = Math.ceil(G.portee / DENSITE), bx = (c.x / DENSITE) | 0, by = (c.y / DENSITE) | 0;
  let meilleur = null, ms = 0;
  for (let oy = -r; oy <= r; oy++) {
    const yy = by + oy; if (yy < 0 || yy >= A.dh) continue;
    for (let ox = -r; ox <= r; ox++) {
      const xx = bx + ox; if (xx < 0 || xx >= A.dw) continue;
      const n = de[yy * A.dw + xx]; if (!n) continue;
      const x = (xx + 0.5) * DENSITE, y = (yy + 0.5) * DENSITE, d2 = (x - c.x) ** 2 + (y - c.y) ** 2;
      if (d2 > p2 || d2 < m2) continue;
      const score = n - Math.sqrt(d2) * 0.02;
      if (score > ms) { ms = score; meilleur = [x, y]; }
    }
  }
  return meilleur;
}

/* Un ordre donné à la volée à un de nos chars (Jérôme, v0.81.0) : `marche` (une nouvelle destination, la route recalculée d'où il est), `arret` (il s'arrête, il tire encore), `cible` (le point que son canon vise,
   tant qu'il est à portée) et `libre` (il choisit lui-même). Rend '' si l'ordre est possible, sinon la raison du refus. */
export function refusOrdreChar(B, id, ordre, x, y, camp) {
  const c = B.etat.chars.find(k => k.id === id);
  if (!c || c.camp !== camp) return 'Ce char n\'est plus à vous.';
  if (c.etat === 'detruit') return 'Ce char est détruit.';
  if (B.etat.phase !== 'jour') return 'La nuit, les ordres attendent l\'aube.';
  if (ordre === 'marche') {
    if (c.etat === 'enlise') return 'Ce char est enlisé : il ne repart pas.';
    if (charEnReparation(B.etat, c.id)) return 'Le génie le répare : il ne repart pas avant la fin des travaux.';
    const Z = zoneDe(B);
    if (x < Z.x0 || y < Z.y0 || x >= Z.x1 || y >= Z.y1) return 'Hors du secteur.';
    const roule = c.ar !== undefined && (c.camp === 0 ? c.y > c.ar : c.y < c.ar);
    if (!(roule ? routeChar(B, c.dx0, c.ar, x, y, c.modele) : routeChar(B, c.x, c.y, x, y, c.modele))) return 'Aucun passage pour un char jusque-là : eau, cratères ou pont trop faible.';
  } else if (ordre === 'rentrer') {      // le char regagne le parc (v0.130.0) : le génie ne répare que les engins à la base
    if (c.etat === 'enlise') return 'Ce char est enlisé : il ne repart pas.';
    if (charEnReparation(B.etat, c.id)) return 'Le génie le répare : il ne repart pas avant la fin des travaux.';
    const P = sortieChars(B.etat, camp), n = niveauDe(B.etat, 'chars', camp);
    if (!P) return 'Pas de parc à chars à rejoindre.';
    if ((charsDispo(B.etat, camp) ?? 0) >= PARC.chars.capacite[n]) return 'Le parc est plein.';
    if (!routeChar(B, c.x, c.y, P.x, P.y, c.modele)) return 'Aucun passage pour un char jusqu\'au parc : eau, cratères ou pont trop faible.';
  } else if (ordre === 'cible') {
    const Z = zoneDe(B);
    if (x < Z.x0 || y < Z.y0 || x >= Z.x1 || y >= Z.y1) return 'Hors du secteur.';
  } else if (ordre !== 'arret' && ordre !== 'libre') return 'Pas de tel ordre.';
  return '';
}
export function ordonnerChar(B, id, ordre, x, y, camp) {
  const refus = refusOrdreChar(B, id, ordre, x, y, camp);
  if (refus) return { refus };
  const c = B.etat.chars.find(k => k.id === id);
  if (ordre === 'marche') {
    const roule = c.ar !== undefined && (c.camp === 0 ? c.y > c.ar : c.y < c.ar);
    c.chemin = roule ? routeChar(B, c.dx0, c.ar, x, y, c.modele) : routeChar(B, c.x, c.y, x, y, c.modele);
    c.tx = x; c.ty = y; c.k = 0; c.etat = 'avance'; c.rentre = false;
  } else if (ordre === 'rentrer') { const P = sortieChars(B.etat, camp); c.chemin = routeChar(B, c.x, c.y, P.x, P.y, c.modele); c.tx = P.x; c.ty = P.y; c.k = 0; c.etat = 'avance'; c.rentre = true; c.cible = null; }
  else if (ordre === 'arret') { c.rentre = false; c.tx = c.x; c.ty = c.y; c.etat = 'arrive'; c.chemin = null; }
  else if (ordre === 'cible') c.cible = [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  else if (ordre === 'libre') c.cible = null;
  return { ok: true };
}

/* Le char à la main (v0.156.0) : un conducteur par camp, `B.conduites[camp]` (jamais sauvegardé, comme `B.pilotes`), posé par les commandes, les mêmes seul ou à deux (lockstep : `conduite`) :
   { id } : prendre ce char ; { av: −1..1, tr: −1..1 } : avancer ou reculer, tourner ; { regard } : le cap du regard (rad), où vont les mitrailleuses ; { tir: true, x, y } : un obus où l'on vise ;
   { rafale: true | false } : les mitrailleuses ; { main: true | false } : la conduite à la main ou sa route ; { tirMain: true | false } : le tir à la main ou le sien ; { rentrer: true } : au parc ; { fin: true } : rendre le char.
   Rend '' ou la raison du refus ; les refus d'un pas (canon pas rechargé, hors du débattement…) vont dans `K.refus`, le dernier obus dans `K.dernier`. */
export function commanderConduite(B, camp, c) {
  B.conduites ??= [null, null];
  let K = B.conduites[camp];
  const char = id => B.etat.chars.find(k => k.id === id);
  if (c.fin) {
    const ch = K && char(K.id);
    if (ch && K.main && ch.etat === 'avance' && !ch.rentre) { ch.etat = 'arrive'; ch.tx = ch.x; ch.ty = ch.y; ch.chemin = null; ch.v = 0; }      // rendu à la main : il s'arrête là
    B.conduites[camp] = null; return '';
  }
  if (c.id !== undefined && K?.id !== c.id) {
    const ch = char(c.id);
    if (!ch || ch.camp !== camp) return 'Ce char n\'est plus à vous.';
    if (ch.etat === 'detruit') return 'Ce char est détruit.';
    K = B.conduites[camp] = { id: c.id, av: 0, tr: 0, regard: ch.cap ?? 0, main: true, tirMain: true, tir: null, rafale: false, refus: null, dernier: null };
  }
  if (!K) return 'Aucun char à conduire.';
  const b = v => Math.max(-1, Math.min(1, v || 0));
  if ('av' in c) K.av = b(c.av);
  if ('tr' in c) K.tr = b(c.tr);
  if ('regard' in c) K.regard = c.regard;
  if (c.tir) K.tir = { x: c.x, y: c.y };
  if (c.rafale !== undefined) K.rafale = !!c.rafale;
  if (c.tirMain !== undefined) K.tirMain = !!c.tirMain;
  if (c.main !== undefined) {
    K.main = !!c.main; const ch = char(K.id);
    if (!K.main && ch && ch.etat === 'avance' && !ch.chemin) { ch.etat = 'arrive'; ch.tx = ch.x; ch.ty = ch.y; ch.v = 0; }      // sans route, la main rendue l'arrête
  }
  if (c.rentrer) { const r = ordonnerChar(B, K.id, 'rentrer', 0, 0, camp); if (r.refus) return r.refus; K.main = false; }
  return '';
}
const conduiteDe = (B, c) => B.conduites?.find(k => k?.id === c.id) ?? null;
/* La conduite à la main d'un pas : la coque pivote (une rotation sans trigonométrie : le développement de cos et sin d'un petit angle), le char avance ou recule ; un trou trop profond ou l'eau l'arrêtent comme sur sa route */
function conduire(B, c, K, M, dt) {
  const T = B.terrain, th = K.tr * CHAR_ROUTE.virage * dt, cs = 1 - th * th / 2, sn = th - th * th * th / 6;
  let hx = c.hx * cs - c.hy * sn, hy = c.hx * sn + c.hy * cs; const hn = Math.hypot(hx, hy) || 1; c.hx = hx / hn; c.hy = hy / hn; c.cap = Math.atan2(c.hy, c.hx);
  const sens = K.av < 0 ? -1 : 1, cx = Math.floor(c.x + c.hx * 3 * sens), cy = Math.floor(c.y + c.hy * 3 * sens);
  const ici = cx >= 0 && cy >= 0 && cx < T.W && cy < T.H ? cy * T.W + cx : -1;
  const prof = ici >= 0 && !(T.troncon && T.troncon[ici] >= 0) ? -T.diff[ici] : 0, profond = ici >= 0 && T.profond && T.profond[ici];
  const fr = c.franchit ?? M.franchit, f = ici < 0 ? 0 : profond || prof >= fr ? 0 : prof >= fr / 2 ? 0.35 : 1;
  if (f === 0 && K.av !== 0) {
    if (ici >= 0 && (profond || prof >= fr)) { c.etat = 'enlise'; c.v = 0; B.evenements.push({ type: 'char-enlise', x: c.x, y: c.y, camp: c.camp }); return; }
    c.v = 0; return;      // le bord du terrain : il s'arrête
  }
  const cible = K.av * M.vitesse * f * surChaussee(T, ici) * (c.vit ?? 1) * (K.av < 0 ? CHAR_MAIN.recul : 1), a = CHAR_ROUTE.accel * dt;
  c.v += Math.max(-a, Math.min(a, cible - c.v));
  c.x = Math.max(CHAR_MAIN.bord, Math.min(T.W - CHAR_MAIN.bord, c.x + c.hx * c.v * dt)); c.y = Math.max(CHAR_MAIN.bord, Math.min(T.H - CHAR_MAIN.bord, c.y + c.hy * c.v * dt));
  c.tx = c.x; c.ty = c.y; c.chemin = null; c.etat = 'avance';
}
const COS_DEB = Math.cos(CHAR_MAIN.debattement), COS_CONE = Math.cos(CHAR_MAIN.cone);
/* L'obus demandé à la main : où l'on vise, dans le débattement, à portée, le canon rechargé ; rend la raison d'un refus ('' : il part) */
function refusTirMain(B, c, K, G) {
  const t = K.tir, dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy);
  if (c.etat === 'detruit') return 'Ce char est détruit.';
  if (B.etat.temps - (c.canonT ?? 0) < G.recharge * (c.canonMod ?? 1)) return 'Le canon n\'est pas rechargé.';
  if (d > G.portee) return `Trop loin pour le canon : ${Math.round(d)} m (portée ${G.portee} m).`;
  if (d < CHAR_MAIN.minimum) return 'Trop près pour le canon.';      // (à la main, on tire bien plus près que lui : v0.167.0, « on peut tirer vers le bas »)
  if ((dx * c.hx + dy * c.hy) / d < COS_DEB) return 'Hors du débattement du canon : tournez le char.';
  return '';
}

/* Un obus tombé en (x, y) : les chars à portée prennent des dégâts. Rend les chars détruits à ce coup (pour le dessin). */
export function degatsChars(B, x, y, cal) {
  const rayon = (CALIBRES[cal]?.rayon ?? 4) * CHAR_OBUS.zone, base = CHAR_OBUS.base[cal] ?? 0;
  for (const c of B.etat.chars) {
    if (c.etat === 'detruit') continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d >= rayon) continue;
    c.pv -= base * (1 - d / rayon) * (1 - BONUS.char.blindage * chevronsDe(c.exp ?? 0));      // le blindage des chevrons (lot E)
    if (c.pv <= 0) { c.pv = 0; c.etat = 'detruit'; c.v = 0; B.evenements.push({ type: 'char-detruit', x: c.x, y: c.y, camp: c.camp }); }
  }
}

/* Un pas de chaque char : il avance, il tire. `ctx` : celui de `avancer` (frapper, regiments, R…). */
export function avancerChars(B, ctx, rng) {
  const { etat, terrain: T, armee: A, R } = B, dt = ctx.dt;
  for (const c of etat.chars) {
    if (c.vol) {      // les obus tirés à la main qui arrivent (v0.165.0) : ils tombent, même si le char a été détruit depuis
      const G = CHARS[c.modele]?.canon;
      for (const o of c.vol) if (etat.temps >= o.t && G) { const p0 = etat.pertes[1 - c.camp]; ctx.obus(o.x, o.y, G.calibre); const k = etat.pertes[1 - c.camp] - p0; c.tues = (c.tues ?? 0) + k; c.tuesCanon = (c.tuesCanon ?? 0) + k; }
      c.vol = c.vol.filter(o => etat.temps < o.t); if (!c.vol.length) delete c.vol;
    }
    if (c.etat === 'detruit') continue;
    const M = CHARS[c.modele];
    // un pont qui ne porte pas un char (une passerelle, un câble, des cordes : `data/ponts.js`) cède sous lui : l'ouvrage tombe, le char s'enlise dans l'eau (v0.47.2)
    const sous = c.x >= 0 && c.y >= 0 && c.x < T.W && c.y < T.H ? T.pont[Math.floor(c.y) * T.W + Math.floor(c.x)] : 0;
    if (sous && c.etat === 'avance' && !PONTS_JEU[typePont(T.pontsListe[sous - 1].type)].char) {
      etat.pontsRompus.push([sous - 1, etat.jour, etat.tickJour]);
      for (const P of detruirePont(T, Math.floor(c.x), Math.floor(c.y), 0)) { for (const k of P.cases) toucher(T, k % T.W, (k / T.W) | 0); B.evenements.push({ type: 'pont-rompu', x: c.x, y: c.y, camp: c.camp }); }
      c.etat = 'enlise'; c.v = 0;
    }
    const K = conduiteDe(B, c);      // le char qu'un joueur conduit (v0.156.0)
    if (K && K.main && c.etat !== 'enlise' && !c.rentre) conduire(B, c, K, M, dt);
    else if (c.etat === 'avance') {
      const route = !c.rentre && c.ar !== undefined && (c.camp === 0 ? c.y > c.ar : c.y < c.ar), d = Math.hypot(c.tx - c.x, c.ty - c.y);
      if (d < 1.5 && c.rentre) {      // arrivé au parc : il y reste, avec ses dégâts (le génie peut le réparer), et ressort sur un nouvel ordre
        parcChars(etat, c.camp).push({ id: c.id, pv: c.pv, pvMax: c.pvMax ?? c.pv, exp: c.exp ?? 0, tues: c.tues ?? 0, tuesCanon: c.tuesCanon ?? 0, tuesMitr: c.tuesMitr ?? 0, obus: c.obus ?? 0, repar: c.repar ?? 0 });
        if (etat.charsDispo[c.camp] !== null) etat.charsDispo[c.camp]++;
        c.etat = 'rentre'; c.v = 0; B.evenements.push({ type: 'char-rentre', x: c.x, y: c.y, camp: c.camp, id: c.id });
        continue;
      }
      if (d < 1.5) { c.etat = 'arrive'; c.v = 0; B.evenements.push({ type: 'char-arrive', x: c.x, y: c.y, camp: c.camp }); }
      else {
        // la cible du moment : sur la route, le bout de la route ; ensuite le point suivant de son chemin (en droite ligne s'il n'en a pas)
        let vx = c.tx, vy = c.ty;
        if (c.chemin?.length) {
          if (route) { vx = c.dx0; vy = c.ar; }
          else { while (c.k < c.chemin.length - 1 && Math.hypot(c.chemin[c.k][0] - c.x, c.chemin[c.k][1] - c.y) < CHAR_ROUTE.arrivee) c.k++; [vx, vy] = c.chemin[c.k]; }
        }
        // il tourne en douceur (pas de demi-tour sur place) : son cap est un vecteur unitaire (hx, hy) qui se rapproche de la direction voulue, sans trigonométrie (déterminisme : voir ROADMAP « Déterminisme »)
        const wd = Math.hypot(vx - c.x, vy - c.y) || 1, wx = (vx - c.x) / wd, wy = (vy - c.y) / wd, k = Math.min(1, CHAR_ROUTE.virage * 1.5 * dt);
        let hx = c.hx + (wx - c.hx) * k, hy = c.hy + (wy - c.hy) * k, hn = Math.hypot(hx, hy);
        if (hn < 0.2) { hx = -c.hy; hy = c.hx; hn = 1; }       // juste en face : il se met de côté plutôt que de rester collé
        c.hx = hx / hn; c.hy = hy / hn; c.cap = Math.atan2(c.hy, c.hx);       // (le cap en angle ne sert qu'au dessin)
        const ux = c.hx, uy = c.hy, cx = Math.floor(c.x + ux * 3), cy = Math.floor(c.y + uy * 3);
        const ici = cx >= 0 && cy >= 0 && cx < T.W && cy < T.H ? cy * T.W + cx : -1;
        const prof = ici >= 0 && !(T.troncon && T.troncon[ici] >= 0) ? -T.diff[ici] : 0;
        const profond = ici >= 0 && T.profond && T.profond[ici];
        const f = route ? 1 : profond || prof >= (c.franchit ?? M.franchit) ? 0 : prof >= (c.franchit ?? M.franchit) / 2 ? 0.35 : 1;
        if (f === 0) { c.etat = 'enlise'; c.v = 0; B.evenements.push({ type: 'char-enlise', x: c.x, y: c.y, camp: c.camp }); }
        else {
          // il accélère et freine (un char ne démarre pas à pleine vitesse)
          const cible = route ? M.route : M.vitesse * f * surChaussee(T, ici) * (c.vit ?? 1), a = (route ? CHAR_ROUTE.accelRoute : CHAR_ROUTE.accel) * dt;
          c.v += Math.max(-a, Math.min(a, cible - c.v));
          c.x += ux * c.v * dt; c.y += uy * c.v * dt;
        }
      }
    } else c.v = 0;

    // son canon : un obus tous les `recharge` s sur sa cible (en roulant), sans viser plus près que `minimum`
    const G = M.canon;
    let main = false;      // le tir à la main : seulement l'obus demandé (le joueur a sa cible), sinon le char vise seul
    if (K && K.tirMain) {
      if (K.tir) { const r = refusTirMain(B, c, K, G); if (r) { K.refus = r; K.tir = null; } else { c.vise = [K.tir.x, K.tir.y]; main = true; } }
    } else c.vise = viser(B, c, G);
    if (G && (main || (!K?.tirMain && etat.temps - (c.canonT ?? 0) >= G.recharge * (c.canonMod ?? 1) && c.vise))) {
      c.canonT = etat.temps; if (K) { K.dernier = { n: (K.dernier?.n ?? 0) + 1, x: c.vise[0], y: c.vise[1] }; K.tir = null; }
      const [tx, ty] = c.vise, a = rng() * 6.2832, d = G.dispersion * (main ? CHAR_MAIN.dispersion : 1) * Math.sqrt(rng());
      B.evenements.push({ type: 'char-tir', id: c.id, camp: c.camp, x: c.x, y: c.y, tx, ty });
      c.exp = Math.min(1, (c.exp ?? 0) + GAINS.char.obus);
      const p0 = etat.pertes[1 - c.camp];
      const ix = Math.round((tx + Math.cos(a) * d) * 10) / 10, iy = Math.round((ty + Math.sin(a) * d) * 10) / 10;
      c.obus = (c.obus ?? 0) + 1;
      if (main) (c.vol ??= []).push({ t0: etat.temps, t: etat.temps + Math.hypot(ix - c.x, iy - c.y) / CHAR_MAIN.obus, x0: c.x, y0: c.y, x: ix, y: iy });      // à la main : l'obus vole (v0.165.0), il tombera à son arrivée
      else { ctx.obus(ix, iy, G.calibre); const k = etat.pertes[1 - c.camp] - p0; c.tues = (c.tues ?? 0) + k; c.tuesCanon = (c.tuesCanon ?? 0) + k; }      // ses victimes (v0.115.0) : les hommes d'en face tombés de cet obus
    }
    // ses mitrailleuses : une rafale par `cadence`, sur les hommes de l'autre camp à portée (plus la rafale est proche, plus elle touche)
    // à la main (v0.156.0) : seulement le bouton maintenu, et dans le regard (le cône de `CHAR_MAIN.cone`)
    c.tire = (c.tire ?? 0) + dt;
    const rafaleMain = K && K.tirMain, rx = rafaleMain ? Math.cos(K.regard) : 0, ry = rafaleMain ? Math.sin(K.regard) : 0;
    if (c.tire >= M.cadence && (!rafaleMain || K.rafale) && c.etat !== 'detruit') {
      c.tire = 0; let touches = 0, cibles = 0;
      for (let i = 0; i < A.n; i++) {
        if (A.mort[i] || A.camp[i] === c.camp) continue;
        const d = Math.hypot(A.x[i] - c.x, A.y[i] - c.y);
        if (d >= M.portee) continue;
        if (rafaleMain && ((A.x[i] - c.x) * rx + (A.y[i] - c.y) * ry) < COS_CONE * d) continue;
        cibles++;
        if (rng() < M.touche * (1.4 - d / M.portee)) { ctx.frapper(i, 'char', M.gravite); touches++; if (A.mort[i]) { c.tues = (c.tues ?? 0) + 1; c.tuesMitr = (c.tuesMitr ?? 0) + 1; } }
        else A.peur[i] = Math.max(A.peur[i], M.peur * (1 - d / M.portee));
      }
      effrayer(A, c.x, c.y, M.portee * 1.4, 0.02, R.experience, R.caracteristiques.calme);
      if (cibles) c.exp = Math.min(1, (c.exp ?? 0) + GAINS.char.rafale * Math.min(cibles, 20) + GAINS.char.touche * touches);
    }
  }
  if (etat.chars.some(c => c.etat === 'rentre')) etat.chars = etat.chars.filter(c => c.etat !== 'rentre');      // les chars rentrés au parc ne sont plus sur le champ
}
