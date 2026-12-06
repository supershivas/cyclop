/* La garnison du prototype « Destruction » (Jérôme, 5 déc. 2026 : « ajouter des comportements pour les soldats, des renforts ») : un commandant de
   page, qui donne aux régiments d'en face les ordres du jeu (`ordonnerMarche`) et en fait entrer de nouveaux (`creerRegiment` de nuit.js). Les nombres :
   `COMPORTEMENTS`, `RENFORTS` de js/data/destruction.js ; les postes et les entrées : le bourg (destruction-bourg.js).

   - Sous le feu, un régiment qui perd du monde quitte la place pour le poste couvert le plus proche (au pied d'un bâtiment encore debout).
   - En déroute (la règle du moral du jeu), il fuit à l'opposé du dernier coup, au-delà du bord du carré ; rallié, il revient à un poste libre.
   - Réduit au tiers, il rejoint le plus proche des siens.
   - Les renforts entrent par les routes, à intervalles (plus vite quand la garnison fond), et vont au poste libre le plus loin des coups.
   Aucun hasard hors de `hash2` et d'un générateur à graine ; le temps est celui de la bataille. */
import { ordonnerMarche, EUX } from './bataille.js?v=0.188.3';
import { creerRegiment } from './nuit.js?v=0.188.3';
import { debout } from './bati.js?v=0.188.3';
import { createRng, hash2 } from './lib/rng.js?v=0.188.3';
import { COMPORTEMENTS as K, RENFORTS as RF } from './data/destruction.js?v=0.188.3';

const NOMS_ENTREES = ['de l\'ouest', 'de l\'est', 'du sud', 'du nord'];

// `bourg` : ses postes et les entrées des renforts (destruction-bourg.js)
export function creerGarnison(B, Z, bourg) {
  return { Z, postes: bourg.postes, entrees: bourg.entrees, suivi: new Map(), prochain: B.etat.temps + K.pas, renfort: B.etat.temps + RF.premier, coup: null, n: 0, rng: createRng((B.etat.graine | 0) + 911) };
}

// Le centre des hommes vivants de chaque régiment d'en face : Map id → [x, y, n]
function centres(B) {
  const A = B.armee, m = new Map();
  for (let i = 0; i < A.n; i++) {
    if (A.mort[i] || A.camp[i] !== EUX) continue;
    const c = m.get(A.reg[i]) ?? [0, 0, 0]; c[0] += A.x[i]; c[1] += A.y[i]; c[2]++; m.set(A.reg[i], c);
  }
  for (const c of m.values()) { c[0] /= c[2]; c[1] /= c[2]; }
  return m;
}

// Un poste couvre s'il a un bâtiment encore debout tout près
function couvert(B, x, y) {
  return B.batis.some(Bt => {
    if (Bt.b.sorte === 'charrette') return false;
    const e = Bt.b.emprise, cx = Bt.wx + (e.x0 + e.x1) / 2, cz = Bt.wz + (e.z0 + e.z1) / 2;
    return Math.hypot(cx - x, cz - y) < K.couvert.rayon && debout(Bt.b) >= K.couvert.debout * Bt.b.pieces.length;
  });
}

// Les postes libres (aucun autre régiment n'y va), en coordonnées du terrain
function postesLibres(B, G, sauf) {
  const Z = G.Z;
  const pris = B.etat.regiments.filter(r => r.camp === EUX && r.effectif > 0 && r !== sauf && !r.deroute && r.ordre).map(r => [r.ordre.x, r.ordre.y]);
  return G.postes.map(([x, y]) => [Z.x0 + x, Z.y0 + y]).filter(([x, y]) => !pris.some(([a, b]) => Math.hypot(a - x, b - y) < 25));
}

/* Un pas du commandant (après celui de la bataille) : `evenements`, ceux du pas (les coups tombés). Rend des messages pour la page :
   [{ type: 'renfort', entree }, { type: 'abri', reg }, …]. */
export function pasGarnison(G, B, evenements) {
  const out = [], { etat } = B, Z = G.Z;
  for (const e of evenements) if (e.type === 'impact' || e.type === 'colere') G.coup = [e.x, e.y];
  if (etat.temps < G.prochain) return out;
  G.prochain = etat.temps + K.pas;
  const C = centres(B), regs = etat.regiments.filter(r => r.camp === EUX && r.effectif > 0);
  const coup = G.coup ?? [Z.x0 + (Z.x1 - Z.x0) / 2, Z.y0 + (Z.y1 - Z.y0) / 2];
  for (const reg of regs) {
    const c = C.get(reg.id); if (!c) continue;
    const s = G.suivi.get(reg.id) ?? { hist: [], bouge: -1e9, deroute: false };
    G.suivi.set(reg.id, s);
    s.hist.push([etat.temps, reg.effectif]);
    while (s.hist.length && s.hist[0][0] < etat.temps - K.abri.fenetre) s.hist.shift();
    // où fuir : à l'opposé du dernier coup, au-delà du bord du carré (le moteur prend `depart` au moment de la déroute)
    let ux = c[0] - coup[0], uy = c[1] - coup[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    const tx = ux > 0 ? (Z.x1 - c[0]) / ux : ux < 0 ? (Z.x0 - c[0]) / ux : Infinity, ty = uy > 0 ? (Z.y1 - c[1]) / uy : uy < 0 ? (Z.y0 - c[1]) / uy : Infinity;
    const t = Math.max(0, Math.min(tx, ty)) + K.fuite;
    reg.depart = { ...(reg.depart ?? reg.ordre), x: Math.max(5, Math.min(B.terrain.W - 5, c[0] + ux * t)), y: Math.max(5, Math.min(B.terrain.H - 5, c[1] + uy * t)) };
    if (reg.deroute) { s.deroute = true; continue; }
    const libres = () => postesLibres(B, G, reg);
    // rallié : il revient au poste libre le plus proche
    if (s.deroute) {
      s.deroute = false;
      const p = plusProche(libres(), c, 0, Infinity);
      if (p && ordonnerMarche(B, [reg.id], p[0], p[1], K.ralliement.forme, EUX).ok) { s.bouge = etat.temps; out.push({ type: 'ralliement', reg: reg.id }); }
      continue;
    }
    if (etat.temps - s.bouge < K.abri.repos) continue;
    // réduit au tiers : il rejoint le plus proche des siens
    if (reg.effectif < K.rejoindre.part * reg.initial) {
      let best = null, bd = K.rejoindre.rayon;
      for (const o of regs) { const oc = C.get(o.id); if (o === reg || o.deroute || !oc) continue; const d = Math.hypot(oc[0] - c[0], oc[1] - c[1]); if (d < bd && d > 12) { bd = d; best = oc; } }
      if (best && ordonnerMarche(B, [reg.id], best[0] + 6, best[1] + 6, 'bloc', EUX).ok) { s.bouge = etat.temps; out.push({ type: 'rejoint', reg: reg.id }); continue; }
    }
    // sous le feu : au poste couvert le plus proche (assez loin pour sortir des coups)
    const perte = s.hist.length ? s.hist[0][1] - reg.effectif : 0;
    if (perte >= K.abri.part * reg.initial) {
      const cands = libres().filter(([x, y]) => couvert(B, x, y));
      const p = plusProche(cands.length ? cands : libres(), c, K.abri.min, K.abri.max);
      if (p && ordonnerMarche(B, [reg.id], p[0], p[1], 'bloc', EUX).ok) { s.bouge = etat.temps; s.hist = []; out.push({ type: 'abri', reg: reg.id }); }
    }
  }
  // les renforts
  const vivants = regs.reduce((a, r) => a + r.effectif, 0);
  if (etat.temps >= G.renfort) {
    G.renfort = etat.temps + (vivants < RF.seuilPresse ? RF.presse : RF.intervalle);
    if (regs.length < RF.max && B.armee.n + RF.effectif <= B.armee.capacite && G.entrees.length) {
      const k = Math.floor(hash2(etat.graine | 0, G.n, 61) * G.entrees.length), E = G.entrees[k];
      const ex = Z.x0 + E.x + E.sens[0] * RF.hors, ey = Z.y0 + E.y + E.sens[1] * RF.hors;
      // le poste libre le plus loin du dernier coup
      const libres = postesLibres(B, G, null);
      let p = null, bd = -1;
      for (const q of libres) { const d = Math.hypot(q[0] - coup[0], q[1] - coup[1]); if (d > bd) { bd = d; p = q; } }
      if (p) {
        const reg = creerRegiment(B, EUX, {
          n: RF.effectif, moral: B.R.moral.depart,
          ordre: () => ({ x: p[0], y: p[1], fx: 0, fy: 1, cols: 10, esp: B.R.foule.espacement, forme: 'bloc' }),
          origine: E.sens[0] ? { x0: Math.min(ex, ex + E.sens[0] * 40), x1: Math.max(ex, ex + E.sens[0] * 40), y: ey } : { x0: ex - 3, x1: ex + 3, y: ey + E.sens[1] * 15 },
        }, G.rng);
        G.n++;
        G.suivi.set(reg.id, { hist: [], bouge: etat.temps, deroute: false });
        out.push({ type: 'renfort', reg: reg.id, entree: NOMS_ENTREES[E.sens[0] < 0 ? 0 : E.sens[0] > 0 ? 1 : E.sens[1] > 0 ? 2 : 3] });
      }
    }
  }
  return out;
}

function plusProche(liste, c, min, max) {
  let p = null, bd = Infinity;
  for (const q of liste) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d >= min && d <= max && d < bd) { bd = d; p = q; } }
  return p;
}
