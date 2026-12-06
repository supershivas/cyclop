/* La Colère du prototype « Destruction » (Jérôme, 5 déc. 2026 : « l'extra se remplit avec la destruction ; il agit comme une mini explosion atomique :
   champignon, ondes, poussière ») : la règle. Le dessin est dans js/destruction-champignon.js ; les nombres dans `COLERE` de js/data/destruction.js.

   La jauge se remplit de ce qui tombe (les pièces des bâtiments) et de ceux qui meurent dans la garnison. L'explosion : un seul cratère énorme, creusé
   d'un coup dans le terrain à l'éclair (Jérôme, 6 déc. : « un énorme cratère, pas plein de petits » ; une cuvette, une lèvre de terre jetée, les pavés
   et les arbres partis), puis une onde de choc qui
   part du point et que la page fait avancer à chaque pas : elle tue et jette les corps (`mourir`, le vol des corps du jeu), abat les bâtiments
   (`abimer` de bati.js, coup par coup) et y met le feu, allume les arbres ; la terreur fait fuir tous les régiments proches (le moral du jeu).
   Aucun hasard hors de `hash2` ; aucune horloge hors du temps de la bataille. La règle du jeu (bataille.js) n'en sait rien. */
import { EUX, mourir } from './bataille.js?v=0.188.3';
import { toucher } from './terrain.js?v=0.188.3';
import { distanceRoute } from './routes.js?v=0.188.3';
import { ROUTES } from './data/routes.js?v=0.188.3';
import { effrayer } from './army.js?v=0.188.3';
import { abimer, sommet, allumer, combustible } from './bati.js?v=0.188.3';
import { hash2 } from './lib/rng.js?v=0.188.3';
import { COLERE as C } from './data/destruction.js?v=0.188.3';

// La destruction faite jusqu'ici : les pièces tombées, les hommes de la garnison tués, les vaches tuées (`B.vaches`, posé par la page ; en points)
export function scoreDestruction(B) {
  let pieces = 0;
  for (const Bt of B.batis) for (const p of Bt.b.pieces) if (p.tombe) pieces++;
  const morts = B.etat.regiments.reduce((a, r) => a + (r.camp === EUX ? r.pertes : 0), 0);
  return pieces * C.piece + morts * C.homme + (B.vaches?.mortes ?? 0) * C.vache;
}

export function creerColere(B) { return { base: scoreDestruction(B), onde: null, n: 0, apres: -1 }; }

// La jauge, de 0 à 1
export const chargeColere = (S, B) => Math.max(0, Math.min(1, (scoreDestruction(B) - S.base) / C.seuil));

// La Colère au point (x, y) : refusée tant que la jauge n'est pas pleine, ou qu'une explosion roule encore
export function declencher(S, B, x, y) {
  if (S.onde) return { refus: 'La Colère gronde encore.' };
  const c = chargeColere(S, B);
  if (c < 1) return { refus: `La Colère n'est pas mûre : ${Math.round(c * 100)} %.` };
  const t = B.etat.temps + C.delai;
  S.n++;
  S.onde = { x, y, t, r: 0, eclate: false, faits: new Set() };
  return { ok: true, t };
}

/* Un pas de la Colère, après celui de la bataille : l'éclair (la terreur), puis l'onde qui avance. Rend { evenements (pour le dessin : les chutes des
   bâtiments, 'colere' à l'éclair), arbres (les numéros des arbres à allumer : c'est le dessin qui tient leur feu) }. */
export function pasColere(S, B) {
  const out = { evenements: [], arbres: [] }, { etat, armee: A } = B, O = S.onde, W = C.onde;
  // la jauge ne se remplit pas de ce que l'explosion abat
  if (O || etat.temps < S.apres) S.base = scoreDestruction(B);
  if (!O || etat.temps < O.t) return out;
  if (!O.eclate) {
    O.eclate = true;
    out.evenements.push({ type: 'colere', x: O.x, y: O.y });
    creuser(B.terrain, O.x, O.y, S.n);
    effrayer(A, O.x, O.y, C.peur, C.frayeur);
    for (const reg of etat.regiments) {
      if (reg.camp !== EUX || reg.effectif <= 0) continue;
      let sx = 0, sy = 0, n = 0;
      for (let i = 0; i < A.n; i++) if (!A.mort[i] && A.reg[i] === reg.id) { sx += A.x[i]; sy += A.y[i]; n++; }
      if (n && Math.hypot(sx / n - O.x, sy / n - O.y) < C.moral) reg.moral = Math.min(reg.moral, C.plancher);
    }
    B.terrain.arbres.forEach((a, k) => { if (Math.hypot(a.i + 0.5 - O.x, a.j + 0.5 - O.y) < W.arbres) out.arbres.push(k); });
  }
  const r0 = O.r, r1 = O.r = (etat.temps - O.t) * W.vitesse;
  // les hommes que l'onde atteint à ce pas : tués (et jetés, d'autant plus loin qu'ils étaient près), ou seulement effrayés
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i]) continue;
    const dx = A.x[i] - O.x, dy = A.y[i] - O.y, d = Math.hypot(dx, dy);
    if (d < r0 || d >= r1 || d >= W.mortel) continue;
    if (hash2(A.id[i], S.n, 53) < W.tue * (1 - d / W.mortel) ** W.courbe) {
      const jet = 3 + 12 * (1 - d / W.mortel), u = d > 0.01 ? 1 / d : 0;
      mourir(B, i, 'obus', [A.x[i] + dx * u * jet, A.y[i] + dy * u * jet]);
    }
  }
  // les bâtiments : quand l'onde passe sur eux, des coups de 220 sur leur emprise, d'autant plus qu'ils sont près ; le feu prend
  B.batis.forEach((Bt, k) => {
    if (O.faits.has(k)) return;
    const b = Bt.b, e = b.emprise, cx = Bt.wx + (e.x0 + e.x1) / 2, cz = Bt.wz + (e.z0 + e.z1) / 2, d = Math.hypot(cx - O.x, cz - O.y);
    if (d >= r1) return;
    O.faits.add(k);
    if (d >= W.bati) return;
    const force = 1 - d / W.bati, coups = Math.max(1, Math.round(W.coups * force)), tombees = [];
    for (let q = 0; q < coups; q++) {
      const bx = e.x0 + hash2(k, q, 54 + S.n) * (e.x1 - e.x0), bz = e.z0 + hash2(k, q, 55 + S.n) * (e.z1 - e.z0);
      const res = abimer(b, bx, sommet(b, bx, bz) * hash2(k, q, 56 + S.n), bz, '220', 7000 * S.n + 37 * k + q);
      tombees.push(...res.tombees.map(t => ({ k: t.k, dir: t.dir, cause: t.cause })));
    }
    if (hash2(k, S.n, 57) < W.feu * force) {
      const l = b.pieces.filter(p => !p.tombe && p.feu === undefined && combustible(p));
      if (l.length) allumer(b, l[Math.floor(hash2(k, S.n, 58) * l.length)].k);
    }
    if (tombees.length) out.evenements.push({ type: 'bati', k, tombees });
  });
  if (r1 > W.portee) { S.onde = null; S.apres = etat.temps + C.apres; }
  return out;
}

/* Le cratère de la Colère, d'un coup : une cuvette (la profondeur va comme 1 − d², jusqu'au plancher des obus), une lèvre de terre jetée tout autour,
   irrégulière ; l'herbe soufflée, les buissons et les arbres partis, l'eau chassée ; les pavés des routes arrachés (un trou de la taille du cratère). */
function creuser(T, x, y, n) {
  const K = C.cratere, R = K.rayon, Rl = R * (1 + K.levreLarge), P = K.prof;
  for (let j = Math.max(0, Math.floor(y - Rl)); j <= Math.min(T.H - 1, Math.ceil(y + Rl)); j++) for (let i = Math.max(0, Math.floor(x - Rl)); i <= Math.min(T.W - 1, Math.ceil(x + Rl)); i++) {
    const c = j * T.W + i, a = Math.atan2(j + 0.5 - y, i + 0.5 - x);
    // le bord ondule un peu (deux fréquences tirées du numéro de la Colère)
    const bord = 1 + 0.08 * Math.sin(a * 3 + hash2(n, 1, 59) * 6.28) + 0.05 * Math.sin(a * 7 + hash2(n, 2, 59) * 6.28);
    const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / (R * bord);
    if (d > 1 + K.levreLarge) continue;
    if (d < 1) T.diff[c] = Math.min(T.diff[c], -Math.round(P * (1 - d * d)));
    else { const u = (d - 1) / K.levreLarge, l = Math.round(K.levre * (1 - u) * (0.6 + 0.4 * hash2(i, j, 58 + n))); T.diff[c] = Math.max(T.diff[c], Math.min(l, T.diff[c] + l)); }
    T.herbe[c] = 0; T.eau[c] *= 0.3;
    toucher(T, i, j);
  }
  const r2 = (Rl + 2) ** 2;
  for (const b of T.buissons) if (!b.detruit && (b.i + 0.5 - x) ** 2 + (b.j + 0.5 - y) ** 2 < r2) b.detruit = 1;
  for (const a of T.arbres) if (!a.abattu && (a.i + 0.5 - x) ** 2 + (a.j + 0.5 - y) ** 2 < r2) { a.abattu = 1; toucher(T, a.i, a.j); }
  for (const r of T.routes ?? []) if (distanceRoute(r, x, y) < R + ROUTES[r.sorte].largeur / 2) { r.trous.push({ x, z: y, r: R * 0.95, n: 90000 + n }); r.version++; }
  T.versionHerbe++; T.version++;
}
