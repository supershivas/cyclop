// Le générateur de carte (v0.49.0) : une carte aléatoire pour la nouvelle partie. Logique pure : tout vient de la graine (un générateur dérivé, `fork('carte')`, qui ne touche pas à ceux de la bataille).
// Une carte est un secteur de `data/secteur.js` (mêmes lignes de tranchées, mêmes 400 × 300 m) dont on tire le sol : bosses et nappe, des montagnes et des chaînes, des collines et des plateaux (`retouches`, `formes.js`),
// un fleuve en travers du no man's land avec ses ponts, un fleuve ou des lacs derrière les lignes, une côte (un grand disque d'eau d'un des quatre côtés), et ce qui pousse. Chaque tirage est contrôlé par `validerSecteur` :
// l'eau ne touche jamais une tranchée (la même règle que l'atelier) ; sans accord après `essais` tirages, la carte n'a pas d'eau. `genererCarte(graine)` rend toujours la même carte.
import { CONTROLE_OBJECTIF } from './data/objectifs.js?v=0.185.0';
import { createRng } from './lib/rng.js?v=0.185.0';
import { SECTEURS } from './data/secteur.js?v=0.185.0';
import { validerSecteur } from './tranchees.js?v=0.185.0';
import { GENERATEUR as G, ID_ALEATOIRE } from './data/generateur.js?v=0.185.0';
import { PONTS_JEU } from './data/ponts.js?v=0.185.0';
import { fleuveEn, VARIATION } from './eaux.js?v=0.185.0';

const dans = (rng, [a, b]) => a + rng() * (b - a);
const entier = (rng, [a, b]) => Math.floor(dans(rng, [a, b + 1]));
const arrondi = (v, pas = 1) => Math.round(v / pas) * pas;

/* Les traits d'une carte : { eaux, formes, ... } tirés de la graine ; `essai` : le numéro du tirage (le dernier, 0 eau). */
function tirer(rng, S, sansEau) {
  const L = S.largeur, Ht = S.hauteur, T = S.tranchees.lignes, retouches = [], objets = [], traits = [];
  const bandeEux = T.eux.at(-1) - 8, bandeEux2 = T.eux[0] + 8, bandeNous = T.nous[0] - 8, bandeNous2 = T.nous.at(-1) + 8;
  // un fleuve en travers du no man's land, avec ses ponts
  if (!sansEau && rng() < G.chances.fleuve) {
    const f = G.fleuve, r = arrondi(dans(rng, f.r), 0.5), yc = dans(rng, f.yMilieu), d = dans(rng, [-f.pente, f.pente]);
    const x0 = -f.debord, x1 = L + f.debord, y0 = yc + d, y1 = yc - d;
    objets.push({ o: 'fleuve', x: x0, y: arrondi(y0), x2: x1, y2: arrondi(y1), r });
    const n = entier(rng, f.ponts), types = Object.keys(PONTS_JEU), porteurs = types.filter(t => PONTS_JEU[t].char);       // (Jérôme, v0.61.0 : au moins 3 ponts, dont 2 portent un char)
    const fleuve = objets[0];
    for (let k = 0; k < n; k++) {
      const x = arrondi(((k + 0.5 + (rng() - 0.5) * 0.5) / n) * L), { y, demi } = fleuveEn(fleuve, x), type = k < 2 ? porteurs[Math.floor(rng() * porteurs.length)] : types[Math.floor(rng() * types.length)];
      objets.push({ o: 'pont', x, y: arrondi(y - demi - f.pontMarge), x2: x, y2: arrondi(y + demi + f.pontMarge), r: f.pontLargeur, type });
    }
    traits.push('fleuve');
  }
  // un fleuve derrière les lignes (d'un des deux camps) : dans la marge, hors des tranchées
  if (!sansEau && rng() < G.chances.fleuveArriere) {
    const r = arrondi(dans(rng, G.fleuve.r), 0.5), derriereNous = rng() < 0.5, c = r * 2.8, y = derriereNous ? bandeNous2 + c + 20 + rng() * 60 : bandeEux - c - 20 - rng() * 60;
    objets.push({ o: 'fleuve', x: -G.fleuve.debord, y: arrondi(y + dans(rng, [-12, 12])), x2: L + G.fleuve.debord, y2: arrondi(y + dans(rng, [-12, 12])), r });
    traits.push('fleuve');
  }
  // des lacs : dans les marges d'un des quatre côtés
  if (!sansEau && rng() < G.chances.lac) {
    const n = entier(rng, [1, 2]);
    for (let k = 0; k < n; k++) {
      const r0 = arrondi(dans(rng, G.lac.r)), r = r0, rv = r0 * (VARIATION.lac + VARIATION.lacRive), flanc = rng() < 0.5;
      const x = flanc ? (rng() < 0.5 ? -r - rv - 20 - rng() * 80 : L + r + rv + 20 + rng() * 80) : arrondi(dans(rng, [0, L])), y = flanc ? dans(rng, [20, Ht - 20]) : (rng() < 0.5 ? bandeEux - r - rv - G.arriere - rng() * 40 : bandeNous2 + r + rv + G.arriere + rng() * 40);
      objets.push({ o: 'lac', x: arrondi(x), y: arrondi(y), r });
    }
    traits.push('lac');
  }
  // une côte : un grand disque d'eau d'un des côtés, la rive en arc de cercle
  if (!sansEau && rng() < G.chances.cote) {
    const c = G.cote, r = arrondi(dans(rng, c.r)), rv = r * (VARIATION.lac + VARIATION.lacRive), cote = ['ouest', 'est', 'nord', 'sud'][Math.floor(rng() * 4)], dec = dans(rng, [-c.decalage, c.decalage]);
    if (cote === 'ouest') objets.push({ o: 'lac', x: arrondi(-c.marge - rv - r - rng() * 40), y: arrondi(Ht / 2 + dec), r });
    else if (cote === 'est') objets.push({ o: 'lac', x: arrondi(L + c.marge + rv + r + rng() * 40), y: arrondi(Ht / 2 + dec), r });
    else if (cote === 'nord') objets.push({ o: 'lac', x: arrondi(L / 2 + dec * 2), y: arrondi(bandeEux - G.arriere - rv - r - rng() * 30), r });
    else objets.push({ o: 'lac', x: arrondi(L / 2 + dec * 2), y: arrondi(bandeNous2 + G.arriere + rv + r + rng() * 30), r });
    traits.push('cote');
  }
  // des marécages : dans le no man's land (entre les bandes), derrière les lignes ou sur les flancs ; le bord est rongé de 35 %, donc 1,5 rayon de marge aux tranchées
  if (rng() < G.chances.marecage) {
    const n = entier(rng, G.marecage.n);
    for (let k = 0; k < n; k++) {
      const r = arrondi(dans(rng, G.marecage.r)), m = r * 1.5, zone = Math.floor(rng() * 3);
      let x, y;
      if (zone === 0) { x = dans(rng, [0, L]); y = dans(rng, [bandeEux2 + m, bandeNous - m]); }
      else if (zone === 1) { x = dans(rng, [-60, L + 60]); y = rng() < 0.5 ? bandeEux - G.arriere - m - rng() * 60 : bandeNous2 + G.arriere + m + rng() * 60; }
      else { x = rng() < 0.5 ? -m - rng() * 60 : L + m + rng() * 60; y = dans(rng, [0, Ht]); }
      if (y - m < bandeEux2 && y + m > bandeEux && x + m > -8 && x - m < L + 8) continue;       // (une tentative qui tomberait sur la bande d'en face ou la nôtre : on la saute)
      if (y - m < bandeNous2 && y + m > bandeNous && x + m > -8 && x - m < L + 8) continue;
      objets.push({ o: 'marecage', x: arrondi(x), y: arrondi(y), r });
      if (!traits.includes('marecage')) traits.push('marecage');
    }
  }
  // des montagnes : une bosse haute hors du secteur (un flanc ou un fond de marge), parfois une chaîne
  if (rng() < G.chances.montagne) {
    const n = entier(rng, [1, 2]);
    for (let k = 0; k < n; k++) {
      const m = G.montagne, r = arrondi(dans(rng, m.r)), h = arrondi(dans(rng, m.h), 0.5), cote = Math.floor(rng() * 4);
      const x = cote === 0 ? -r * 0.6 - rng() * 60 : cote === 1 ? L + r * 0.6 + rng() * 60 : arrondi(dans(rng, [-40, L + 40])), y = cote === 2 ? bandeEux - r * 0.5 - rng() * 40 : cote === 3 ? bandeNous2 + r * 0.5 + rng() * 40 : dans(rng, [20, Ht - 20]);
      retouches.push({ f: 'bosse', x: arrondi(x), y: arrondi(y), r, h });
    }
    traits.push('montagne');
  }
  if (rng() < G.chances.chaine) {
    const c = G.chaine, long = dans(rng, c.longueur), horizontal = rng() < 0.7, r = arrondi(dans(rng, c.r)), h = arrondi(dans(rng, c.h), 0.5);
    if (horizontal) { const y = rng() < 0.5 ? bandeEux - 20 - rng() * 70 : bandeNous2 + 20 + rng() * 70, x = dans(rng, [-60, L - long + 60]); retouches.push({ f: 'crete', x: arrondi(x), y: arrondi(y), x2: arrondi(x + long), y2: arrondi(y + dans(rng, [-30, 30])), r, h }); }
    else { const x = rng() < 0.5 ? -40 - rng() * 60 : L + 40 + rng() * 60, y = dans(rng, [-60, Ht - long + 60]); retouches.push({ f: 'crete', x: arrondi(x), y: arrondi(y), x2: arrondi(x + dans(rng, [-30, 30])), y2: arrondi(y + long), r, h }); }
    if (!traits.includes('montagne')) traits.push('montagne');
  }
  // des collines dans le secteur, des plateaux
  if (rng() < G.chances.collines) {
    const n = entier(rng, G.collines.n);
    for (let k = 0; k < n; k++) retouches.push({ f: 'bosse', x: arrondi(dans(rng, [20, L - 20])), y: arrondi(dans(rng, [10, Ht - 10])), r: arrondi(dans(rng, G.collines.r)), h: arrondi(dans(rng, G.collines.h), 0.5) });
    traits.push('collines');
  }
  if (rng() < G.chances.plateau) retouches.push({ f: 'plateau', x: arrondi(dans(rng, [40, L - 40])), y: arrondi(dans(rng, [20, Ht - 20])), r: arrondi(dans(rng, G.plateau.r)), h: arrondi(dans(rng, G.plateau.h), 0.5) });
  return { retouches, objets, traits };
}

/* La phrase qui dit la carte au joueur (le résumé de la liste des parties) */
function decrire(traits, S) {
  const eau = [];
  const a = (t, texte) => { if (traits.includes(t)) eau.push(texte); };
  a('fleuve', S.objets.some(o => o.o === 'fleuve' && o.y > 90 && o.y < 210) ? 'un fleuve coupe le no man\'s land (des ponts le passent)' : 'un fleuve coule derrière les lignes');
  a('cote', 'la mer ou un grand lac borde un côté');
  a('lac', 'des étangs dans les marges');
  a('marecage', 'des marécages où l\'on s\'enlise');
  a('montagne', 'des hauteurs dominent le front');
  a('collines', 'des collines dans le secteur');
  const saison = S.saison === 'hiver' ? 'en hiver : neige et gel' : S.saison === 'ete' ? 'en été : un sol sec, des jours de forte chaleur' : S.saison === 'printemps' ? 'au printemps : des averses, une terre gorgée' : '';
  if (saison) eau.push(saison);
  const sol = S.relief.nappe < -0.6 ? 'la nappe affleure : la boue vient vite' : S.relief.bosses > 1.2 ? 'le sol est très accidenté' : 'un sol assez doux';
  const phrase = [...eau, sol].join(' ; ');
  return phrase.charAt(0).toUpperCase() + phrase.slice(1) + '.' + (S.passe ? ` ${G.passe.resume}` : '') + ' Tirée de la graine : elle change à chaque fois.';
}

/* Les bâtiments d'une carte tirée (v0.180.0) : un hameau, une ferme isolée ou une église et quelques maisons, ou rien ; jamais dans l'eau ni
   près d'elle (les tranchées, les ponts et le recouvrement : `poserBatis` de bati-bataille.js les écarte encore). Un générateur à part. */
function tirerBatis(graine, S) {
  const B = G.batis, rng = createRng(graine | 0).fork('batis');
  if (rng() >= B.chance) return null;
  let u = rng(), gabarit = 'hameau';
  for (const [id, p] of Object.entries(B.gabarits)) { if (u < p) { gabarit = id; break; } u -= p; }
  const eaux = S.objets.filter(o => o.o === 'fleuve' || o.o === 'lac' || o.o === 'marecage');
  const auSec = (x, y) => eaux.every(o => {
    if (o.o !== 'fleuve') return Math.hypot(x - o.x, y - o.y) > o.r + B.eau;
    const { y: fy, demi } = fleuveEn(o, x); return Math.abs(y - fy) > demi + B.eau;
  });
  const usure = () => Math.round(dans(rng, B.usure) * (0.4 + 0.6 * rng()) + (rng() < 0.3 ? dans(rng, [0, 12]) : 0));
  const sortes = gabarit === 'ferme' ? ['ferme'] : gabarit === 'eglise' ? ['eglise', ...Array(entier(rng, B.eglise.maisons)).fill('maison')] : Array(entier(rng, B.hameau.n)).fill('maison');
  const rayon = gabarit === 'eglise' ? B.eglise.rayon : B.hameau.rayon;
  for (let essai = 0; essai < B.essais; essai++) {
    const cx = arrondi(dans(rng, B.x)), cy = arrondi(dans(rng, B.y)), places = [];
    for (const s of sortes) {
      let pose = null;
      for (let k = 0; k < 8 && !pose; k++) {
        const a = rng() * Math.PI * 2, d = places.length ? rayon * (0.35 + 0.65 * rng()) : 0;
        const x = arrondi(cx + Math.cos(a) * d), y = arrondi(Math.min(B.y[1], Math.max(B.y[0], cy + Math.sin(a) * d * 0.6)));
        if (auSec(x, y) && places.every(p => Math.hypot(p.x - x, p.y - y) > B.ecart)) pose = { s, x, y, usure: Math.min(30, usure()) };
      }
      if (pose) places.push(pose);
    }
    if (places.length === sortes.length || (places.length && essai === B.essais - 1)) {
      if (rng() < B.feu * places.length) places[Math.floor(rng() * places.length)].feu = true;
      return places;
    }
  }
  return null;
}

/* Les routes d'une carte tirée (v0.182.0) : une route pavée du nord au sud qui longe les bâtiments, et un chemin vers le plus éloigné. */
function tirerRoutes(graine, S, batis) {
  const P = G.routes, rng = createRng(graine | 0).fork('routes');
  if (rng() >= P.chance) return null;
  const m = S.marges, lacs = S.objets.filter(o => o.o === 'lac'), ond = () => (rng() - 0.5) * 2 * P.ondule;
  let x = null;
  for (let essai = 0; essai < P.essais && x === null; essai++) {
    const c = arrondi(dans(rng, P.x));
    if (batis.some(b => Math.abs(b.x - c) < P.bati)) continue;
    if (lacs.some(o => Math.abs(o.x - c) < o.r * (1 + VARIATION.lac + VARIATION.lacRive) + P.lac)) continue;
    x = c;
  }
  if (x === null) return null;
  const yb = batis.length ? arrondi(batis.reduce((a, b) => a + b.y, 0) / batis.length) : arrondi(S.hauteur / 2);
  const routes = [{ s: 'pavee', points: [[arrondi(x + ond()), -m.y], [arrondi(x + ond() / 2), arrondi(S.hauteur * 0.2)], [x, yb], [arrondi(x + ond() / 2), arrondi(S.hauteur * 0.8)], [arrondi(x + ond()), S.hauteur + m.y]] }];
  const loin = batis.reduce((a, b) => (!a || Math.abs(b.x - x) > Math.abs(a.x - x) ? b : a), null);
  if (loin && Math.abs(loin.x - x) >= P.cheminDes) {
    const sens = Math.sign(loin.x - x), y0 = arrondi(yb + (rng() - 0.5) * 16), xf = loin.x - sens * P.devant;
    routes.push({ s: 'chemin', ...(rng() < P.creux ? { creux: true } : {}), points: [[x + sens * 3, y0], [arrondi((x + xf) / 2), arrondi((y0 + loin.y) / 2 + (rng() - 0.5) * 10)], [xf, loin.y]] });
  }
  return routes;
}

/* La carte de cette graine : un secteur complet (sans `profil` calculé : voir `profilCarte`). */
export function genererCarte(graine, opts = {}) {      // opts.sansEau : ni fleuve, ni lac, ni marécage (la campagne en arbre, tant que l'eau n'est pas arrivée)
  const rng = createRng(graine | 0).fork('carte'), base = SECTEURS.essai;
  let S = null, traits = [];
  for (let essai = 0; essai <= G.essais; essai++) {
    const sansEau = !!opts.sansEau || essai === G.essais, r = createRng((graine | 0) + essai * 7919).fork('carte');
    const t = tirer(r, base, sansEau);
    S = {
      ...structuredClone(base), retouches: t.retouches, objets: t.objets,
    };
    delete S.perso; delete S.batis; delete S.routes; delete S.passe; delete S.objectif;      // (les bâtiments, les routes : seulement sur les cartes qui les placent)
    if (!validerSecteur(S).length) { traits = t.traits; break; }
  }
  const v = G.vegetation, reg = G.relief;
  S.relief = { bosses: +dans(rng, reg.bosses).toFixed(2), ondulation: +dans(rng, reg.ondulation).toFixed(2), nappe: +dans(rng, reg.nappe).toFixed(2) };
  S.arbres = entier(rng, v.arbres); S.bois = entier(rng, v.bois); S.haies = entier(rng, v.haies); S.buissons = entier(rng, v.buissons);
  S.pluieAuMoins = entier(rng, G.pluieAuMoins);
  { const u = rng(); let a = 0; for (const [id, p] of Object.entries(G.saisons)) { a += p; if (u < a) { S.saison = id; break; } } S.saison ??= 'automne'; }      // la saison, tirée en dernier : les autres tirages sont ceux d'avant
  if (createRng(graine | 0).fork('passe')() < G.passe.ancien) S.passe = 'ancien';      // le passé du secteur (v0.183.0) : un tirage à part, les autres ne bougent pas
  S.resume = decrire(traits, S);
  S.profil = SECTEURS.essai.profil;
  const batis = tirerBatis(graine, S);
  if (batis) S.batis = batis;
  const routes = tirerRoutes(graine, S, batis ?? []);
  if (routes) S.routes = routes;
  nommer(graine, S, traits, batis);
  { const r = createRng(graine | 0).fork('objectif'); if (r() < CONTROLE_OBJECTIF.chance) S.objectif = { sorte: (batis ?? []).some(b => b.s === 'ferme') ? 'ferme' : traits.includes('montagne') ? 'cote' : 'observatoire' }; }      // l'objectif (5 déc. 2026) : un tirage à part
  S.genere = { graine: graine | 0, traits };
  return S;
}

/* Le nom du lieu (v0.184.1) : ce qui domine la carte (l'eau, ses bâtiments, une hauteur, un grand bois) et un lieu ; ses bâtiments portent le même lieu
   (`nom` de chaque place, lu par la bulle). Un générateur à part : les autres tirages ne bougent pas. */
function nommer(graine, S, traits, batis) {
  const n = G.noms, rng = createRng(graine | 0).fork('nom'), un = L => L[Math.floor(rng() * L.length)];
  const lieu = un(n.lieux), eau = ['cote', 'fleuve', 'marecage'].find(t => traits.includes(t));      // (les étangs des marges ne nomment la carte qu'à défaut d'autre chose)
  const sortes = (batis ?? []).map(b => b.s), gabarit = sortes.includes('eglise') ? 'eglise' : sortes.includes('ferme') ? 'ferme' : sortes.length ? 'hameau' : null;
  if (eau) S.nom = `${un(n[eau])} ${lieu}`;
  else if (gabarit) S.nom = `${un(n[gabarit])} ${lieu}`;
  else if (traits.includes('montagne')) { const H = n.hauteur; S.nom = `${un(H.noms)} ${Math.round(H.cote[0] + rng() * (H.cote[1] - H.cote[0]))}`; }
  else if (traits.includes('lac')) S.nom = `${un(n.lac)} ${lieu}`;
  else if (S.bois >= n.bois.au) S.nom = `${un(n.bois.noms)} ${lieu}`;
  else S.nom = `${un(n.plaine)} ${lieu}`;
  for (const b of batis ?? []) if (n.batis[b.s]) b.nom = `${n.batis[b.s]} ${lieu}`;
}

/* Pose la carte de la graine sous l'id `aleatoire` de SECTEURS (les règles et le moteur lisent SECTEURS) et la rend */
export function preparerAleatoire(graine, opts) {
  const S = genererCarte(graine, opts);
  SECTEURS[ID_ALEATOIRE] = S;
  return S;
}
export { ID_ALEATOIRE };
