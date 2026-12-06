/* Les bâtiments dans la bataille (Jérôme, 4 déc. 2026 : « intègre des bâtiments sur quelques cartes, différents niveaux de destruction » ;
   « le feu touche les hommes dedans »). Logique pure : aucun DOM, aucune horloge, aucun hasard hors de `hash2` et du générateur de la bataille
   (que seul `frapper` tire, comme pour un obus). Les bâtiments eux-mêmes : js/bati.js (pièces, appuis, cascade, feu) ; les nombres : BATIS_BATAILLE
   de data/bati.js ; les places : `batis` des secteurs (data/secteur.js), recopié dans `etat.sol` au départ.

   Ce qui est gardé : les places se refont de la graine (`poserBatis`, à chaque `monter`) ; l'état de chaque pièce (points, chute, feu, suie) et
   les gravats sont dans la sauvegarde (`photoBatis`), relus sur un bâtiment neuf (`restaurerBatis`) : une partie relue est la même partie.

   Repères : le bâtiment `Bt` est posé à (`wx`, `wz`) du terrain (x, y de la bataille) ; son repère à lui a x vers l'est, z vers le sud (le y du
   terrain), y vers le haut depuis `base` (m, le plus haut du sol sous son emprise au départ). */
import { hash2 } from './lib/rng.js?v=0.188.2';
import { genererBati, abimer, user, sommet, bruler, chauffer, foyers, allumer, combustible, debout } from './bati.js?v=0.188.2';
import { hauteurM } from './terrain.js?v=0.188.2';
import { effrayer } from './army.js?v=0.188.2';
import { BATIS_BATAILLE as BB, FEU_BATI, DEGATS_BATI, SORTES_BATI } from './data/bati.js?v=0.188.2';

/* Les bâtiments du secteur, neufs, posés sur le terrain (au départ et à la relecture : les mêmes, dans le même ordre). Les arbres et les buissons
   sous leurs murs sont ôtés (avant tout le reste : les numéros d'arbres de la sauvegarde sont ceux d'après). `places` : [{ s, x, y, usure, feu }]
   (m, repère du secteur ; `nom` : son nom de lieu, s'il en a un). */
export function poserBatis(T, places, marges, graine) {
  const out = [];
  (places ?? []).forEach((P, k) => {
    if (!SORTES_BATI[P.s]) return;
    // (`tour`, `fixe` : une place posée à la main, tournée, sans jeu ni glissement ; prototype « Destruction », v0.187.0 ; le jeu n'en a pas)
    const g = Math.floor(hash2(graine | 0, k, 661) * 1e6), b = genererBati(P.s, g, P.tour ?? 0), e = b.emprise, jeu = P.fixe ? 0 : BB.jeu;
    const cx0 = marges.x + P.x + (hash2(graine | 0, k, 662) - 0.5) * jeu, cy = marges.y + P.y + (hash2(graine | 0, k, 663) - 0.5) * jeu;
    for (let essai = 0; essai < (P.fixe ? 1 : 9); essai++) {      // (au plus près : à droite, à gauche, puis plus loin)
      const wx = cx0 + (essai % 2 ? 1 : -1) * Math.ceil(essai / 2) * BB.decale - (e.x0 + e.x1) / 2, wz = cy - (e.z0 + e.z1) / 2;
      const i0 = Math.floor(wx + e.x0 - 1), i1 = Math.ceil(wx + e.x1 + 1), j0 = Math.floor(wz + e.z0 - 1), j1 = Math.ceil(wz + e.z1 + 1);
      if (i0 < 0 || j0 < 0 || i1 >= T.W || j1 >= T.H) continue;
      let libre = !out.some(o => i0 < o.wx + o.b.emprise.x1 + 4 && i1 > o.wx + o.b.emprise.x0 - 4 && j0 < o.wz + o.b.emprise.z1 + 4 && j1 > o.wz + o.b.emprise.z0 - 4);
      let base = -Infinity;
      for (let j = j0; j <= j1 && libre; j++) for (let i = i0; i <= i1; i++) {
        const c = j * T.W + i;
        if ((T.troncon && T.troncon[c] !== -1) || T.profond[c] || T.pont[c] || T.route?.[c]) { libre = false; break; }      // (ni sur une route, v0.182.0)
        base = Math.max(base, hauteurM(T, c));
      }
      if (!libre) continue;
      out.push({ k, b, wx, wz, base, place: P, nom: P.nom });      // (`nom` : le lieu d'une carte tirée, « La ferme de Maucourt », v0.184.1)
      break;
    }
  });
  // ni arbre ni buisson sous un toit (ni contre les murs)
  const dedans = (x, y) => out.some(o => { const e = o.b.emprise, m = BB.degage; return x > o.wx + e.x0 - m && x < o.wx + e.x1 + m && y > o.wz + e.z0 - m && y < o.wz + e.z1 + m; });
  if (out.length) for (const L of [T.arbres, T.buissons]) for (let q = L.length - 1; q >= 0; q--) if (dedans(L[q].i + 0.5, L[q].j + 0.5)) L.splice(q, 1);
  return out;
}

/* L'usure d'avant la bataille (la place dit combien de coups de décor : 0 intact, une trentaine : rasé) ; le feu que ces coups ont allumé a
   brûlé et s'est éteint (le bois charbonné, la pierre noircie) ; puis le feu qui couve encore au premier matin (`feu` de la place). */
export function userBatis(B) {
  if (!B.batis.length) return;
  for (const Bt of B.batis) if (Bt.place.usure) user(Bt.b, Bt.b.graine, Bt.place.usure);
  nuitBatis(B, BB.passe);
  for (const Bt of B.batis) {
    const b = Bt.b; if (!Bt.place.feu) continue;
    const rang = p => p.type === 'plancher' ? 0 : p.type === 'ferme' || p.meuble === 'foin' ? 1 : 2;
    const l = b.pieces.filter(p => !p.tombe && p.feu === undefined && combustible(p)).sort((a, c) => (rang(a) - rang(c)) || (a.by - c.by) || (a.k - c.k));
    if (l.length) allumer(b, l[0].k);
  }
}

const actif = b => b.pieces.some(p => !p.tombe && p.feu >= 0) || b.gravats.some(g => g.braise > 0);

// les hommes sous ce qui tombe : sous la pièce et là où elle s'abat (son tas)
function ecraser(B, Bt, tombees, ctx, n) {
  const A = B.armee, b = Bt.b, E = BB.eboulement, zones = [];
  for (const t of tombees) {
    const p = b.pieces[t.k], ch = E[p.type] ?? E.autre;
    if (!ch) continue;
    const r = Math.hypot(p.w, p.d) / 2 + E.marge, g = b.gravats.findLast(q => q.n === p.k);
    zones.push([Bt.wx + p.bx, Bt.wz + p.bz, r, ch]);
    if (g && Math.hypot(g.x - p.bx, g.z - p.bz) > 0.5) zones.push([Bt.wx + g.x, Bt.wz + g.z, r, ch]);
  }
  if (!zones.length) return;
  const e = b.emprise, x0 = Bt.wx + e.x0 - 8, x1 = Bt.wx + e.x1 + 8, y0 = Bt.wz + e.z0 - 8, y1 = Bt.wz + e.z1 + 8;
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i] || A.x[i] < x0 || A.x[i] > x1 || A.y[i] < y0 || A.y[i] > y1) continue;
    let ch = 0;
    for (const [zx, zy, r, c] of zones) if (Math.hypot(A.x[i] - zx, A.y[i] - zy) < r) ch = Math.max(ch, c);
    if (ch && hash2(n, A.id[i], 651) < ch) ctx.frapper(i, 'eboulement', 0.5);
  }
}

/* Un obus éclate en (x, y) du terrain (`n` : son numéro, celui de `etat.impacts`) : chaque bâtiment à portée l'encaisse ; sur le bâtiment, il
   éclate sur ce qu'il touche d'abord (le toit, le haut d'un mur), sinon au sol. Ce qui tombe écrase les hommes dessous. */
export function degatsBatis(B, x, y, cal, n, ctx) {
  const D = DEGATS_BATI[cal]; if (!D || !B.batis?.length) return;
  B.batis.forEach((Bt, k) => {
    const b = Bt.b, e = b.emprise, bx = x - Bt.wx, bz = y - Bt.wz, m = D.r * 1.4;
    if (bx < e.x0 - m || bx > e.x1 + m || bz < e.z0 - m || bz > e.z1 + m) return;
    const dans = bx >= e.x0 && bx <= e.x1 && bz >= e.z0 && bz <= e.z1;
    const res = abimer(b, bx, dans ? sommet(b, bx, bz) : 0, bz, cal, n);
    if (res.tombees.length) {
      ecraser(B, Bt, res.tombees, ctx, n);
      B.evenements.push({ type: 'bati', k, tombees: res.tombees.map(t => ({ k: t.k, dir: t.dir, cause: t.cause })) });
    }
  });
}

// un pas du feu (FEU_BATI.pas) : les bâtiments qui brûlent avancent, la chaleur saute d'un bâtiment à l'autre ; rend [Bt, tombées] par bâtiment qui a perdu des pièces
function pasDuFeu(B) {
  const F = FEU_BATI, out = [], enFlammes = B.batis.filter(Bt => actif(Bt.b));
  if (!enFlammes.length) return out;
  for (const Bt of enFlammes) { const r = bruler(Bt.b, F.pas); if (r.tombees.length) out.push([Bt, r.tombees]); }
  // la chaleur des foyers (repère du terrain), vers les bâtiments assez proches
  const src = enFlammes.flatMap(Bt => foyers(Bt.b).map(f => ({ x: Bt.wx + f.x, y: Bt.base + f.y, z: Bt.wz + f.z, n: f.n, Bt })));
  if (src.length) for (const Bt of B.batis) {
    const e = Bt.b.emprise, cx = Bt.wx + (e.x0 + e.x1) / 2, cz = Bt.wz + (e.z0 + e.z1) / 2;
    const s = src.filter(f => f.Bt !== Bt && Math.hypot(f.x - cx, f.z - cz) < BB.chaleur).map(f => ({ x: f.x - Bt.wx, y: f.y - Bt.base, z: f.z - Bt.wz, n: f.n }));
    if (s.length) chauffer(Bt.b, s, F.pas);
  }
  return out;
}

/* Le feu, de jour : un pas toutes les FEU_BATI.pas secondes (bataille.js l'appelle au bon pas). Le feu touche les hommes dedans : chaleur des
   pièces qui brûlent près du sol, chance d'être touché (blessé ou tué : `frapper`), peur dans l'emprise. */
export function pasBatis(B, ctx) {
  if (!B.batis?.length) return;
  const { etat, armee: A, R } = B, I = BB.incendie;
  for (const [Bt, tombees] of pasDuFeu(B)) {
    ecraser(B, Bt, tombees, ctx, etat.ticks);
    B.evenements.push({ type: 'bati', k: Bt.k, tombees: tombees.map(t => ({ k: t.k, dir: t.dir, cause: t.cause })) });
  }
  for (const Bt of B.batis) {
    const b = Bt.b, feux = [];
    for (const p of b.pieces) if (!p.tombe && p.feu >= 0 && p.by < I.haut) feux.push([Bt.wx + p.bx, Bt.wz + p.bz]);
    if (!feux.length) continue;
    const e = b.emprise, x0 = Bt.wx + e.x0 - I.portee, x1 = Bt.wx + e.x1 + I.portee, y0 = Bt.wz + e.z0 - I.portee, y1 = Bt.wz + e.z1 + I.portee;
    for (let i = 0; i < A.n; i++) {
      if (A.mort[i] || A.x[i] < x0 || A.x[i] > x1 || A.y[i] < y0 || A.y[i] > y1) continue;
      let ch = 0;
      for (const [fx, fy] of feux) { const d = Math.hypot(A.x[i] - fx, A.y[i] - fy); if (d < I.portee) ch += 1 - d / I.portee; }
      if (ch && hash2(etat.ticks, A.id[i], 652) < Math.min(I.max, I.chance * ch)) ctx.frapper(i, 'incendie', I.gravite);
    }
    effrayer(A, Bt.wx + (e.x0 + e.x1) / 2, Bt.wz + (e.z0 + e.z1) / 2, Math.hypot(e.x1 - e.x0, e.z1 - e.z0) / 2 + I.portee, I.peur, R.experience, R.caracteristiques.calme);
  }
}

/* La nuit : le feu fait son œuvre sans les hommes (personne n'est dans les ruines la nuit), puis il s'éteint au matin. */
export function nuitBatis(B, duree = BB.nuit) {
  if (!B.batis?.length) return;
  for (let s = 0; s < duree / FEU_BATI.pas; s++) { if (!B.batis.some(Bt => actif(Bt.b))) break; pasDuFeu(B); }
  for (const Bt of B.batis) {
    let fait = false;
    for (const p of Bt.b.pieces) if (p.feu >= 0) { p.feu = -1; fait = true; }
    for (const g of Bt.b.gravats) if (g.braise > 0) { g.braise = 0; fait = true; }
    if (fait) Bt.b.version++;
  }
}

/* La sauvegarde : par bâtiment, ce qui a changé depuis le neuf (les pièces touchées, les gravats, les compteurs des tirages). */
const CHAMPS = [['pv', 'pv'], ['tombe', 't'], ['dir', 'd'], ['cause', 'c'], ['feu', 'f'], ['brule', 'br'], ['suie', 's'], ['pend', 'pe'], ['renverse', 'r']];
export function photoBatis(B) {
  return (B.batis ?? []).map(({ b }) => ({
    v: b.version, n: b.coups, ft: b.feuT ?? 0, pf: b.pasFeu ?? 0, ct: b.chaleurT ?? 0, pc: b.pasChaleur ?? 0,
    ch: b.corps.map(C => C.chute ?? null),
    p: b.pieces.filter(p => p.pv !== p.pv0 || p.tombe || p.feu !== undefined || p.suie || p.pend || p.renverse).map(p => {
      const o = { k: p.k };
      for (const [a, c] of CHAMPS) if (p[a] !== undefined && p[a] !== 0 && p[a] !== false) o[c] = structuredClone(p[a]);
      if (p.pv === 0) o.pv = 0;
      return o;
    }),
    g: structuredClone(b.gravats),
  }));
}
export function restaurerBatis(B, photos) {
  (photos ?? []).forEach((s, k) => {
    const b = B.batis[k]?.b; if (!b) return;
    b.version = s.v; b.coups = s.n; b.feuT = s.ft; b.pasFeu = s.pf; b.chaleurT = s.ct; b.pasChaleur = s.pc;
    s.ch.forEach((c, q) => { if (c) b.corps[q].chute = c; });
    for (const o of s.p) {
      const p = b.pieces[o.k];
      for (const [a, c] of CHAMPS) if (o[c] !== undefined) p[a] = o[c];
    }
    b.gravats = s.g;
  });
}

/* Le survol : le bâtiment sous (x, y), en mots (« Maison de village en ruine, en flammes »), ou null. */
export function batiSous(B, x, y) {
  for (const Bt of B.batis ?? []) {
    const e = Bt.b.emprise, bx = x - Bt.wx, bz = y - Bt.wz;
    if (bx < e.x0 || bx > e.x1 || bz < e.z0 || bz > e.z1) continue;
    const part = debout(Bt.b) / Bt.b.pieces.length, feu = Bt.b.pieces.some(p => !p.tombe && p.feu >= 0);
    const etat = part > 0.92 ? '' : part > 0.65 ? ', abîmée' : part > 0.3 ? ', en ruine' : ', rasée';
    return `${Bt.nom ?? Bt.b.nom}${etat}${feu ? ', en flammes' : ''}`;      // (les trois sortes sont féminines : maison, ferme, église)
  }
  return null;
}
