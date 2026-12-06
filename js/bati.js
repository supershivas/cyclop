/* Les bâtiments du champ (proposition du 4 déc. 2026, docs/chantiers/batiments-et-cartes.md ; au labo seulement, sujet « Les bâtiments du champ »).
   Logique pure : aucun DOM, aucune horloge, aucun hasard hors de `hash2` de la graine. Testée dans Node (test/bati.test.mjs).

   Un bâtiment = des corps (un rectangle, ses étages, son toit), chacun fait de PIÈCES d'un mètre : pans de mur d'un étage, pignons, bandes de
   plancher, fermes de charpente, pans de toit, cheminées, lucarnes, flèche, meubles. Chaque pièce a des points (`pv`) et ses APPUIS : des groupes
   de pièces ; elle tient tant qu'un de ses groupes est entier. Un obus ôte des points autour de lui ; une pièce à zéro tombe, puis tout ce qui
   n'est plus porté tombe en cascade (le toit sans ses fermes, l'étage sans le mur du dessous, le plancher sans ses deux murs). Ce qui reste
   debout est donc ce qui était porté : un pignon, des angles, une cheminée, la tour.

   Repères : chaque corps a le sien (x le long du faîtage, de 0 à L ; z en travers, de 0 à P ; y vers le haut depuis le sol) ; le bâtiment
   place ses corps (`ox`, `oz`, `rot` en quarts de tour : bx = ox + x cos + z sin, bz = oz − x sin + z cos, la rotation de three.js autour de y).
   Les coups (`abimer`) se donnent dans le repère du bâtiment ; le dessin (rendu/bati.js) le pose dans le monde. */
import { hash2 } from './lib/rng.js?v=0.188.2';
import { MATERIAUX, DEGATS_BATI, SEUILS_BATI, MEUBLES, SORTES_BATI, USURE_GRAVATS, FEU_BATI } from './data/bati.js?v=0.188.2';

// ─── Les tirages : une suite de nombres de la graine (hash2), jamais le hasard du navigateur ───
function tireur(graine, sel) {
  let k = 0;
  const u = () => hash2(graine, k++, 9173 + sel);
  return {
    u, entre: ([a, b]) => a + (b - a) * u(), entier: ([a, b]) => a + Math.floor(u() * (b - a + 1)),
    un: l => l[Math.floor(u() * l.length)], si: p => u() < p,
  };
}

const FACES = { S: [0, -1], N: [0, 1], O: [-1, 0], E: [1, 0] };     // la normale sortante de chaque face, dans le repère du corps
const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];                       // rot en quarts de tour

// (un `rot` entier passe par la table, au bit près comme avant ; un `rot` fractionnaire, un bâtiment tourné d'un angle libre, par le cosinus)
const cs = r => Number.isInteger(r) ? [COS[r & 3], SIN[r & 3]] : [Math.cos(r * Math.PI / 2), Math.sin(r * Math.PI / 2)];
export function versBati(C, x, z) { const [c, s] = cs(C.rot); return [C.ox + x * c + z * s, C.oz - x * s + z * c]; }
export function versCorps(C, bx, bz) { const [c, s] = cs(C.rot), X = bx - C.ox, Z = bz - C.oz; return [X * c - Z * s, X * s + Z * c]; }
const dirBati = (C, [nx, nz]) => { const [c, s] = cs(C.rot); return [nx * c + nz * s, -nx * s + nz * c]; };

// ─── Un corps : ses murs, ses planchers, son toit ───
// spec : { role, L, P, n (étages), h (hauteur d'étage), mat, toit ('tuile'… ou null), pente, debord, plancher (bool), ouv(s, face, i) → ouverture,
//          pignons ('2pans' : les deux), fleche: { segments, base }, cheminees: [...], lucarnes: [i...], faces: ['S', …] (mur de clôture : une seule) }
function poserCorps(b, ci, spec) {
  const C = b.corps[ci], M = MATERIAUX[spec.mat], ep = M.ep, { L, P, n, h } = spec;
  const pieces = b.pieces, mur = [];
  const ajout = p => { p.k = pieces.length; p.c = ci; p.pv0 = p.pv0 ?? MATERIAUX[p.mat].pv * (p.solide ?? 1); p.pv = p.pv0; p.tombe = false; p.appuis = p.appuis ?? []; pieces.push(p); return p.k; };
  const faces = spec.faces ?? ['S', 'N', 'O', 'E'];
  const long = f => f === 'S' || f === 'N';
  // les murs, étage par étage : un pan par mètre ; un pan d'étage tient sur le pan du dessous, ou sur ses deux voisins s'ils sont portés (un linteau)
  for (let s = 0; s < n; s++) {
    mur[s] = {};
    for (const f of faces) {
      const nb = long(f) ? L : P; mur[s][f] = [];
      for (let i = 0; i < nb; i++) {
        const ouv = spec.ouv?.(s, f, i) ?? null;
        if (ouv === 'vide') { mur[s][f].push(-1); continue; }
        const angle = i === 0 || i === nb - 1;
        const p = { type: 'mur', mat: spec.mat, face: f, etage: s, i, ouv, angle, solide: angle ? 1.5 : 1, n: FACES[f], soubassement: s === 0 && spec.soubassement, chainage: angle && spec.chainage,
          x: long(f) ? i + 0.5 : (f === 'O' ? ep / 2 : L - ep / 2), z: long(f) ? (f === 'S' ? ep / 2 : P - ep / 2) : i + 0.5, y: s * h + h / 2,
          w: long(f) ? 1 : ep, d: long(f) ? ep : 1, h };
        mur[s][f].push(ajout(p));
      }
    }
    for (const f of faces) {                                        // les appuis, une fois l'étage entier posé
      if (s === 0) continue;
      const rang = mur[s][f], bas = mur[s - 1][f];
      rang.forEach((k, i) => {
        if (k < 0) return;
        const g = [];
        if (bas[i] >= 0) g.push([bas[i]]);
        if (i > 0 && i < rang.length - 1 && rang[i - 1] >= 0 && rang[i + 1] >= 0 && bas[i - 1] >= 0 && bas[i + 1] >= 0) g.push([rang[i - 1], bas[i - 1], rang[i + 1], bas[i + 1]]);
        pieces[k].appuis = g.length ? g : [[-1]];
      });
    }
  }
  C.mur = mur;
  const haut = mur[n - 1] ?? {};
  const pan = (s, f, i) => { const r = mur[s]?.[f]; return r ? r[Math.max(0, Math.min(i, r.length - 1))] ?? -1 : -1; };
  // les planchers : une bande d'un mètre en travers, portée par le mur de devant (S) et celui de derrière (N) ; un seul suffit (elle pend)
  if (spec.plancher) {
    C.planchers = [];
    for (let s = 1; s <= n; s++) {
      if (s === n && !spec.toit) break;                            // (le plancher du grenier : sous le toit)
      C.planchers[s] = [];
      for (let i = 0; i < L; i++) {
        const a = pan(s - 1, 'S', i), c = pan(s - 1, 'N', i);
        C.planchers[s].push(ajout({ type: 'plancher', mat: 'plancher', etage: s, i, x: i + 0.5, y: s * h - 0.1, z: P / 2, w: 1, h: 0.2, d: P - 2 * ep + 0.1, appuis: [[a], [c]], pend: 0 }));
      }
    }
  }
  // le toit à deux pans : pignons à chaque bout, fermes tous les ~3,5 m, pans d'un mètre sur chaque versant
  const y0 = n * h;
  if (spec.toit) {
    const hr = C.hr = P / 2 * Math.tan(spec.pente), Mt = MATERIAUX[spec.toit];
    C.toit = { y0, hr, pente: spec.pente, debord: spec.debord, ep: Mt.ep };
    const soutiens = [];                                            // { x, k } : ce qui porte les pannes, de x = 0 à x = L
    for (const f of ['O', 'E']) {
      let centre = -1;
      const pg = [];
      for (let j = 0; j < P; j++) {
        const zz = Math.min(Math.max(P / 2, j), j + 1), hm = hr * (1 - Math.abs(zz - P / 2) / (P / 2));
        if (hm < 0.15) { pg.push(-1); continue; }
        const sous = pan(n - 1, f, j);
        const k = ajout({ type: 'pignon', mat: spec.mat, face: f, j, n: FACES[f], x: f === 'O' ? ep / 2 : L - ep / 2, z: j + 0.5, y: y0 + hm / 2, w: ep, d: 1, h: hm, appuis: sous >= 0 ? [[sous]] : [], base: y0 });
        pg.push(k);
        if (j === Math.floor(P / 2)) centre = k;
      }
      pg.forEach((k, j) => { if (k < 0 || j === 0 || j === pg.length - 1) return; if (pg[j - 1] >= 0 && pg[j + 1] >= 0) pieces[k].appuis.push([pg[j - 1], pg[j + 1]]); });
      soutiens.push({ x: f === 'O' ? 0 : L, k: centre });
    }
    const nf = Math.max(0, Math.round(L / 3.5) - 1);
    for (let q = 1; q <= nf; q++) {
      const xf = Math.round(q * L / (nf + 1)), a = [pan(n - 1, 'S', xf - 1), pan(n - 1, 'N', xf - 1)], c = [pan(n - 1, 'S', xf), pan(n - 1, 'N', xf)];
      const k = ajout({ type: 'ferme', mat: 'charpente', x: xf, y: y0 + hr / 2, z: P / 2, w: 0.25, h: hr, d: P, appuis: [a, c, [a[0], c[1]], [c[0], a[1]]] });
      soutiens.push({ x: xf, k });
    }
    soutiens.sort((u, v) => u.x - v.x);
    const l = Math.hypot(P / 2 + spec.debord, hr + spec.debord * Math.tan(spec.pente));
    C.toits = { S: [], N: [] };
    for (let i = 0; i < L; i++) {
      const g = [...soutiens].reverse().find(t => t.x <= i)?.k ?? -1, dr = soutiens.find(t => t.x >= i + 1)?.k ?? -1;
      for (const v of ['S', 'N']) {
        const m = pan(n - 1, v, i), sg = v === 'S' ? 1 : -1;
        const ze = v === 'S' ? -spec.debord : P + spec.debord, ye = y0 - spec.debord * Math.tan(spec.pente);
        const zc = (ze + P / 2) / 2, yc = (ye + y0 + hr) / 2 + Mt.ep / 2 / Math.cos(spec.pente);
        C.toits[v].push(ajout({ type: 'toit', mat: spec.toit, versant: v, i, n: FACES[v], x: i + 0.5, y: yc, z: zc, w: 1, h: Mt.ep, d: l, rx: -sg * spec.pente,
          appuis: [[m, g], [m, dr], [g, dr]].map(gr => gr.filter(k => k >= 0)).filter(gr => gr.length === 2) }));
      }
    }
    for (const i of spec.lucarnes ?? []) {
      const t = C.toits.S[i];
      ajout({ type: 'lucarne', mat: spec.mat, i, x: i + 0.5, z: P * 0.18, y: y0 + hr * 0.36 + 0.55, w: 1.0, h: 1.1, d: 1.1, appuis: [[t]], n: FACES.S });
    }
    for (const ch of spec.cheminees ?? []) {
      if (ch.ou === 'pignon') {
        const s = soutiens.find(t => t.x === (ch.f === 'O' ? 0 : L));
        const hc = hr + 1.1;
        ajout({ type: 'cheminee', mat: 'cheminee', couleur: ch.couleur, x: ch.f === 'O' ? ep / 2 : L - ep / 2, z: P / 2, y: y0 + hc / 2, w: 0.75, h: hc, d: 0.9, appuis: s && s.k >= 0 ? [[s.k]] : [] });
      } else {
        const hc = y0 + hr + 1.0;
        ajout({ type: 'cheminee', mat: 'cheminee', couleur: ch.couleur, x: ch.x, z: P / 2 + 0.6, y: hc / 2, w: 0.7, h: hc, d: 0.9, appuis: [] });
      }
    }
  }
  // la flèche d'un clocher : des tronçons qui rétrécissent, posés sur les angles du dernier étage (deux diagonales)
  if (spec.fleche) {
    const { segments, hauteur } = spec.fleche, hs = hauteur / segments;
    let prec = -1;
    for (let q = 0; q < segments; q++) {
      const cote = (L + 0.5) * (1 - q / segments) + 0.25;
      const ap = q === 0 ? [[pan(n - 1, 'S', 0), pan(n - 1, 'N', L - 1)], [pan(n - 1, 'S', L - 1), pan(n - 1, 'N', 0)]] : [[prec]];
      prec = ajout({ type: 'fleche', mat: spec.toitFleche, q, segments, x: L / 2, z: P / 2, y: y0 + q * hs + hs / 2, w: cote, d: cote, h: hs, appuis: ap });
    }
  }
  C.haut = haut;
  return mur;
}

// ─── Les meubles : posés le long des murs, sans boucher une porte ni se chevaucher (une grille d'un mètre par étage) ───
function meubler(b, ci, liste, s, T, opts = {}) {
  const C = b.corps[ci], { L, P, h } = C, ep = MATERIAUX[C.mat].ep, occ = new Uint8Array(L * P);
  const libre = (x0, z0, x1, z1) => { for (let z = Math.floor(z0); z < Math.ceil(z1); z++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) if (x < 0 || z < 0 || x >= L || z >= P || occ[z * L + x]) return false; return true; };
  const marquer = (x0, z0, x1, z1) => { for (let z = Math.floor(z0); z < Math.ceil(z1); z++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) occ[z * L + x] = 1; };
  // devant chaque porte, la place reste libre
  for (const f of ['S', 'N', 'O', 'E']) (C.mur[s]?.[f] ?? []).forEach((k, i) => {
    const p = b.pieces[k]; if (!p || !p.ouv || !/porte|grande/.test(p.ouv)) return;
    if (f === 'S') marquer(i, 0, i + 1, 2); else if (f === 'N') marquer(i, P - 2, i + 1, P); else if (f === 'O') marquer(0, i, 2, i + 1); else marquer(L - 2, i, L, i + 1);
  });
  for (const zone of opts.reserve ?? []) marquer(...zone);
  for (const nom of liste) {
    const [mw, mh, md] = MEUBLES[nom];
    for (let essai = 0; essai < 14; essai++) {
      const contre = nom === 'table' || nom === 'charrette' || (nom === 'foin' && T.si(0.3)) ? null : T.un(['S', 'N', 'O', 'E']);
      const tourne = contre === 'O' || contre === 'E' || (!contre && T.si(0.5));
      const w = tourne ? md : mw, d = tourne ? mw : md;
      let x, z;
      if (contre === 'S') { x = ep + T.u() * (L - 2 * ep - w); z = ep + 0.05; }
      else if (contre === 'N') { x = ep + T.u() * (L - 2 * ep - w); z = P - ep - 0.05 - d; }
      else if (contre === 'O') { x = ep + 0.05; z = ep + T.u() * (P - 2 * ep - d); }
      else if (contre === 'E') { x = L - ep - 0.05 - w; z = ep + T.u() * (P - 2 * ep - d); }
      else { x = ep + 0.6 + T.u() * (L - 2 * ep - 1.2 - w); z = ep + 0.6 + T.u() * (P - 2 * ep - 1.2 - d); }
      if (!(x >= 0 && z >= 0 && x + w <= L && z + d <= P) || !libre(x, z, x + w, z + d)) continue;
      marquer(x, z, x + w, z + d);
      poserMeuble(b, ci, nom, x + w / 2, z + d / 2, s, tourne ? (contre === 'E' ? -Math.PI / 2 : Math.PI / 2) : (contre === 'N' ? Math.PI : 0), T);
      break;
    }
  }
}
function poserMeuble(b, ci, nom, x, z, s, ry, T, base) {
  const C = b.corps[ci], [mw, mh, md] = MEUBLES[nom], tourne = Math.abs(Math.sin(ry)) > 0.5;
  const sous = s > 0 && C.planchers?.[s] ? C.planchers[s][Math.max(0, Math.min(C.L - 1, Math.floor(x)))] : -1;
  const p = { type: 'meuble', mat: 'meuble', meuble: nom, etage: s, x, z, y: (base ?? s * C.h) + mh / 2, w: tourne ? md : mw, h: mh, d: tourne ? mw : md, ry, var: T.u(), appuis: sous >= 0 ? [[sous]] : [], renverse: 0 };
  p.k = b.pieces.length; p.c = ci; p.pv0 = MATERIAUX.meuble.pv * (nom === 'autel' || nom === 'cloche' ? 6 : 1); p.pv = p.pv0; p.tombe = false; b.pieces.push(p);
}

// ─── Les sortes : comment les corps s'assemblent ───
function corps(b, o) { const C = { ox: 0, oz: 0, rot: 0, ...o }; b.corps.push(C); return b.corps.length - 1; }

function travees(L, nb) { const t = []; for (let q = 0; q < nb; q++) t.push(Math.min(L - 2, Math.max(1, Math.round((q + 0.5) * L / nb - 0.5)))); return [...new Set(t)]; }

function cheminees(T, S, L, mat) {
  const nb = T.entier(S.cheminees ?? [1, 1]), out = [], couleur = mat === 'brique' ? 'brique' : T.un(['brique', 'pierre', 'crepi']);
  for (let q = 0; q < nb; q++) out.push(T.si(0.55) ? { ou: 'pignon', f: q === 0 ? T.un(['O', 'E']) : (out[0].f === 'O' ? 'E' : 'O'), couleur } : { ou: 'dedans', x: 2 + Math.floor(T.u() * (L - 4)) + 0.5, couleur });
  return out;
}

function logis(b, T, S, o) {
  const L = o.L, P = o.P, n = o.n, nbT = Math.min(Math.floor(L / 2), T.entier(S.travees ?? [3, 4])), tr = travees(L, nbT);
  const porte = tr[Math.min(tr.length - 1, Math.floor(T.u() * tr.length))], derriere = T.si(0.5) ? 1 + Math.floor(T.u() * (L - 2)) : -1;
  const ouvPignon = T.si(0.4), fenDerr = travees(L, Math.max(1, nbT - 2));
  const ci = corps(b, { ...o.place, role: o.role, L, P, n, h: o.h, mat: o.mat, toitMat: o.toit, volets: T.un(S.volets ?? ['ouverts']), voletCouleur: Math.floor(T.u() * 5), porteCouleur: Math.floor(T.u() * 5) });
  const lucarnes = n === 1 && o.toit !== 'chaume' ? tr.filter(() => T.si(0.5)).slice(0, T.entier(S.lucarnes ?? [0, 0])) : [];
  poserCorps(b, ci, {
    L, P, n, h: o.h, mat: o.mat, toit: o.toit, pente: o.pente, debord: o.debord, plancher: true, soubassement: o.soubassement, chainage: o.chainage, lucarnes,
    cheminees: cheminees(T, S, L, o.mat),
    ouv: (s, f, i) => {
      if (f === 'S') return tr.includes(i) ? (s === 0 && i === porte ? 'porte' : 'fenetre') : null;
      if (f === 'N') return s === 0 && i === derriere ? 'porte' : (fenDerr.includes(i) && i !== derriere && s === n - 1 ? 'fenetre' : null);
      return ouvPignon && i === Math.floor(P / 2) && s === 0 ? 'fenetre' : null;
    },
  });
  return ci;
}

function genMaison(b, T, S) {
  const L = T.entier(S.L), P = T.entier(S.P), n = T.entier(S.etages), mat = T.un(S.mats), toit = T.un(S.toits);
  const pente = toit === 'chaume' ? 0.95 : toit === 'ardoise' ? T.entre([0.75, 0.95]) : T.entre(S.pente);
  const ci = logis(b, T, S, { role: 'logis', L, P, n, h: T.entre(S.hEtage), mat, toit, pente, debord: T.entre(S.debord), soubassement: T.si(S.soubassement), chainage: mat !== 'colombage' && T.si(S.chainage), place: {} });
  meubler(b, ci, S.meubles.bas, 0, T);
  for (let s = 1; s < n; s++) meubler(b, ci, S.meubles.haut, s, T);
  if (T.si(S.appentis)) {                                           // un appentis de planches ou de brique contre un pignon
    const La = T.entier([3, 4]), Pa = Math.max(4, P - 2), f = T.un(['O', 'E']), mata = T.un(['planches', 'brique', 'planches']);
    const ca = corps(b, { ox: f === 'O' ? -La : L, oz: 1, role: 'appentis', L: La, P: Pa, n: 1, h: 2.3, mat: mata, toitMat: 'tuile' });
    poserCorps(b, ca, { L: La, P: Pa, n: 1, h: 2.3, mat: mata, toit: T.un(['tuile', 'planches' === mata ? 'chaume' : 'tuile']), pente: 0.55, debord: 0.2, plancher: false,
      faces: ['S', 'N', f], ouv: (s, g, i) => g === 'S' && i === 1 ? 'porte' : null });
    meubler(b, ca, ['tonneau', 'coffre', 'etabli'], 0, T);
  }
}

function genFerme(b, T, S) {
  const Cx = T.entier(S.cour), Cz = T.entier(S.profondeur), pente = T.entre(S.pente), debord = T.entre(S.debord);
  const Sl = S.logis, Pl = T.entier(Sl.P), nl = T.entier(Sl.etages), matl = T.un(Sl.mats);
  // le logis au nord, sa façade sur la cour (rot 2 : tourné d'un demi-tour)
  const cl = logis(b, T, S, { role: 'logis', L: Cx, P: Pl, n: nl, h: T.entre(Sl.hEtage), mat: matl, toit: T.un(Sl.toits), pente, debord, soubassement: true, chainage: T.si(0.5), place: { ox: Cx, oz: 0, rot: 2 } });
  meubler(b, cl, S.meubles.logis, 0, T); for (let s = 1; s < nl; s++) meubler(b, cl, S.meubles.haut, s, T);
  // la grange au sud : une porte charretière de trois mètres sur la cour, une autre derrière
  const Sg = S.grange, Pg = T.entier(Sg.P), matg = T.un(Sg.mats), mg = Math.floor(Cx / 2) - 1, mg2 = T.si(0.6) ? mg : -9;
  const cg = corps(b, { ox: 0, oz: Cz, role: 'grange', L: Cx, P: Pg, n: 1, h: T.entre(Sg.hEtage), mat: matg, toitMat: T.un(Sg.toits), porteCouleur: Math.floor(T.u() * 5) });
  poserCorps(b, cg, { L: Cx, P: Pg, n: 1, h: b.corps[cg].h, mat: matg, toit: b.corps[cg].toitMat, pente: b.corps[cg].toitMat === 'chaume' ? 0.95 : pente, debord, plancher: false, soubassement: matg !== 'planches',
    cheminees: [], ouv: (s, f, i) => (f === 'S' && i >= mg && i < mg + 3) || (f === 'N' && i >= mg2 && i < mg2 + 3) ? 'grande' : (f === 'S' && (i === 2 || i === Cx - 3) ? 'jour' : null) });
  meubler(b, cg, S.meubles.grange, 0, T);
  // l'étable à l'ouest, de la cour au fond (rot 3 : son x court le long de z)
  const Se = S.etable, Pe = T.entier(Se.P), mate = T.un(Se.mats), Le = Cz + Pg;
  const ce = corps(b, { ox: 0, oz: -0, rot: 3, role: 'etable', L: Le, P: Pe, n: 1, h: T.entre(Se.hEtage), mat: mate, toitMat: T.un(Se.toits), porteCouleur: Math.floor(T.u() * 5), volets: 'fermes', voletCouleur: Math.floor(T.u() * 5) });
  poserCorps(b, ce, { L: Le, P: Pe, n: 1, h: b.corps[ce].h, mat: mate, toit: b.corps[ce].toitMat, pente: b.corps[ce].toitMat === 'chaume' ? 0.95 : pente, debord, plancher: true, cheminees: [],
    ouv: (s, f, i) => f === 'S' && i < Cz ? (i % 4 === 1 ? 'porte' : i % 4 === 3 ? 'fenetre' : null) : null });
  meubler(b, ce, S.meubles.etable, 0, T);
  // le mur de la cour, à l'est, avec son portail (trois mètres vides) ; un puits et un tas de fumier dans la cour
  const hm = T.entre(S.murCour), matm = T.un(['moellon', 'brique', 'pierre']), gate = Math.floor(Cz / 2) - 1;
  const cm = corps(b, { ox: Cx + 0.3, oz: 0, rot: 3, role: 'mur', L: Cz, P: 1, n: 1, h: hm, mat: matm });
  poserCorps(b, cm, { L: Cz, P: 1, n: 1, h: hm, mat: matm, toit: null, plancher: false, faces: ['S'], ouv: (s, f, i) => i >= gate && i < gate + 3 ? 'vide' : null });
  const cc = corps(b, { role: 'cour', L: Cx, P: Cz, n: 0, h: 0, mat: 'moellon' });
  poserMeuble(b, cc, 'foin', Cx * 0.3, Cz * 0.55, 0, 0, T); poserMeuble(b, cc, 'tonneau', Cx * 0.7, Cz * 0.35, 0, 0, T); poserMeuble(b, cc, 'charrette', Cx * 0.55, Cz * 0.65, 0, T.u() * 3, T);
  b.cour = { Cx, Cz };
}

function genEglise(b, T, S) {
  const L = T.entier(S.L), P = T.entier(S.P), hNef = T.entre(S.hNef), mat = T.un(S.mats), toit = T.un(S.toits), pente = T.entre(S.pente), debord = T.entre(S.debord);
  const Sc = S.clocher, cote = T.entier(Sc.cote), niveaux = T.entier(Sc.niveaux), hNiv = T.entre(Sc.hNiveau);
  // le clocher-porche à l'ouest : on entre par sa porte ; des abat-sons au dernier niveau ; une flèche d'ardoise
  const ck = corps(b, { ox: 0, oz: (P - cote) / 2, role: 'clocher', L: cote, P: cote, n: niveaux, h: hNiv, mat, toitMat: null });
  const mid = Math.floor(cote / 2);
  poserCorps(b, ck, { L: cote, P: cote, n: niveaux, h: hNiv, mat, toit: null, plancher: true, chainage: true, soubassement: true,
    fleche: { segments: 6, hauteur: T.entre(Sc.fleche) }, toitFleche: toit === 'tuile' ? 'ardoise' : toit,
    ouv: (s, f, i) => s === 0 && f === 'O' && i === mid ? 'porte' : s === niveaux - 1 && i === mid ? 'abat' : (s > 0 && s % 2 === 1 && i === mid ? 'jour' : null) });
  poserMeuble(b, ck, 'cloche', cote / 2, cote / 2, niveaux - 1, 0, T);
  // la nef : deux demi-hauteurs sans plancher (les baies hautes en prennent deux), des baies tous les trois mètres
  const hd = hNef / 2, baies = []; for (let i = 2; i < L - 1; i += 3) baies.push(i);
  const cn = corps(b, { ox: cote, oz: 0, role: 'nef', L, P, n: 2, h: hd, mat, toitMat: toit });
  poserCorps(b, cn, { L, P, n: 2, h: hd, mat, toit, pente, debord, plancher: false, soubassement: true,
    ouv: (s, f, i) => (f === 'S' || f === 'N') && baies.includes(i) ? (s === 0 ? 'baieBas' : 'baieHaut') : (f === 'S' && s === 0 && i === 1 ? 'porte' : null) });
  // les bancs, en deux colonnes de part et d'autre de l'allée, la chaire contre le mur nord
  for (let x = 2.2; x < L - 1.5; x += 1.25) for (const z of [P / 2 - 1.9, P / 2 + 1.9]) poserMeuble(b, cn, 'banc', x, z, 0, Math.PI / 2, T);
  poserMeuble(b, cn, 'chaire', L - 2.2, P - 1.5, 0, Math.PI, T);
  // le chœur, plus étroit, plus bas, une baie dans son chevet ; l'autel
  const Lc = T.entier(S.choeur.L), r = T.entier(S.choeur.retrait), Pc = P - 2 * r, hc = hNef * 0.8 / 2;
  const cc = corps(b, { ox: cote + L, oz: r, role: 'choeur', L: Lc, P: Pc, n: 2, h: hc, mat, toitMat: toit });
  poserCorps(b, cc, { L: Lc, P: Pc, n: 2, h: hc, mat, toit, pente, debord, plancher: false, soubassement: true,
    ouv: (s, f, i) => f === 'E' && i === Math.floor(Pc / 2) ? (s === 0 ? 'baieBas' : 'baieHaut') : ((f === 'S' || f === 'N') && i === Math.floor(Lc / 2) ? (s === 0 ? 'baieBas' : 'baieHaut') : (f === 'O' ? 'vide' : null)) });
  poserMeuble(b, cc, 'autel', Lc - 1.6, Pc / 2, 0, Math.PI / 2, T);
}

// un objet seul, posé dehors (une charrette ; prototype « Destruction », v0.188.0) : un corps sans murs ni toit, le meuble au milieu
function genObjet(b, T, S) {
  const ci = corps(b, { role: 'cour', L: S.L, P: S.P, n: 0, h: 0, mat: 'moellon' });
  poserMeuble(b, ci, S.objet, S.L / 2, S.P / 2, 0, 0, T);
  if (S.avec && T.si(S.avec.part)) poserMeuble(b, ci, S.avec.meuble, S.L / 2 + (T.u() - 0.5) * 0.6, S.P / 2, 0, T.u() * 3, T, MEUBLES[S.objet][1] - 0.2);
}

const PLANS = { simple: genMaison, cour: genFerme, eglise: genEglise, objet: genObjet };

// ─── Un bâtiment tiré de sa sorte et de sa graine ───
// `tour` (quarts de tour, fractionnaire possible ; 0 par défaut, le jeu) : tout le bâtiment tourne autour de son origine, chaque corps avec lui
// (prototype « Destruction », Jérôme, 6 déc. 2026 : « orientations plus organiques »). Les pièces, l'emprise (la boîte qui l'enferme), les normales
// suivent ; les règles (coups, cascade, feu) ne voient que le repère du bâtiment.
export function genererBati(sorte, graine, tour = 0) {
  const S = SORTES_BATI[sorte], T = tireur(graine | 0, sorte.length * 31);
  const b = { sorte, graine: graine | 0, nom: S.nom, corps: [], pieces: [], gravats: [], version: 0, coups: 0 };
  PLANS[S.plan](b, T, S);
  if (tour) for (const C of b.corps) { const [x, z] = versBati({ ox: 0, oz: 0, rot: tour }, C.ox, C.oz); C.ox = x; C.oz = z; C.rot = C.rot + tour; }
  // le repère du bâtiment : centre de chaque pièce, rayon, normale
  for (const p of b.pieces) {
    const C = b.corps[p.c];
    [p.bx, p.bz] = versBati(C, p.x, p.z); p.by = p.y;
    p.r = 0.35 * Math.hypot(p.w, p.h, p.d);
    if (p.n) p.nb = dirBati(C, p.n);
  }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const C of b.corps) for (const [x, z] of [[0, 0], [C.L, 0], [0, C.P], [C.L, C.P]]) { const [bx, bz] = versBati(C, x, z); x0 = Math.min(x0, bx); x1 = Math.max(x1, bx); z0 = Math.min(z0, bz); z1 = Math.max(z1, bz); }
  b.emprise = { x0, z0, x1, z1 };
  const C0 = b.corps[0];
  b.resume = { mat: MATERIAUX[C0.mat].nom, toit: C0.toitMat ? MATERIAUX[C0.toitMat].nom : MATERIAUX[b.corps[1]?.toitMat ?? 'ardoise']?.nom, L: Math.round(x1 - x0), P: Math.round(z1 - z0),
    etages: C0.n, meubles: b.pieces.filter(p => p.type === 'meuble').length, pieces: b.pieces.length, volets: C0.volets };
  return b;
}

// ─── L'état d'une pièce : 0 intact, 1 ébréché, 2 troué, 3 effondré ───
export function etatPiece(p) {
  if (p.tombe) return 3;
  const r = p.pv / p.pv0;
  return r < SEUILS_BATI.troue ? 2 : r < SEUILS_BATI.ebreche ? 1 : 0;
}
export const debout = b => b.pieces.filter(p => !p.tombe).length;

// où tombe une pièce, et ce qu'elle laisse au sol (dans le repère du bâtiment)
function tomber(b, p, dir, cause, res) {
  p.tombe = true; p.pv = 0; p.dir = dir; p.cause = cause;
  const t = p.type, haut = t === 'mur' || t === 'pignon' || t === 'cheminee' || t === 'fleche';
  const portee = haut ? Math.min(p.by + p.h / 2, 6) * 0.45 : t === 'toit' ? 1.2 : 0.2;
  const vol = t === 'toit' ? p.w * p.d * p.h : t === 'meuble' ? p.w * p.h * p.d * 0.35 : t === 'ferme' ? 0.5 : p.w * p.h * p.d;
  const couleur = t === 'meuble' || t === 'ferme' ? 'bois' : t === 'plancher' ? 'plancher' : t === 'cheminee' ? (p.couleur ?? 'brique') : (MATERIAUX[p.mat].couleur ?? 'bois');
  const dessous = t === 'meuble' || t === 'ferme' || t === 'plancher' ? 'bois' : MATERIAUX[p.mat]?.dessous ?? couleur;
  const g = { x: p.bx + dir[0] * portee, z: p.bz + dir[1] * portee, vol, couleur, dessous, n: p.k, type: t, dalle: t === 'mur' && hash2(p.k, b.coups, 77) < 0.45, w: p.w, h: p.h, d: p.d, nb: p.nb, dir };
  if (p.feu >= 0) { g.braise = FEU_BATI.braises; g.brule = Math.max(0.6, p.brule ?? 0); g.dalle = false; }       // ce qui tombe en flammes couve au sol
  else if (p.brule) g.brule = p.brule;
  b.gravats.push(g);
  res.tombees.push({ k: p.k, dir, cause });
}

// la direction où part une pièce : loin du coup (le souffle) ; sans coup (la cascade) : vers l'extérieur le plus souvent, droit en bas pour un plancher
function direction(b, p, cx, cz, coup) {
  if (coup) { const dx = p.bx - cx, dz = p.bz - cz, l = Math.hypot(dx, dz); if (l > 0.3) return [dx / l, dz / l]; }
  if (p.type === 'plancher' || p.type === 'meuble' || p.type === 'ferme') return [0, 0];
  if (p.type === 'fleche') { const C = b.corps[p.c]; C.chute ??= (() => { const a = hash2(b.graine, b.coups, 5) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; })(); return C.chute; }
  if (p.nb) { const s = hash2(p.k, b.coups, 13) < 0.65 ? 1 : -1; return [p.nb[0] * s, p.nb[1] * s]; }
  const a = hash2(p.k, b.coups, 17) * Math.PI * 2; return [Math.cos(a), Math.sin(a)];
}

function cascade(b, res) {
  let encore = true;
  while (encore) {
    encore = false;
    for (const p of b.pieces) {
      if (p.tombe || !p.appuis.length) continue;
      const tient = p.appuis.some(g => g.every(k => k >= 0 && !b.pieces[k].tombe));
      if (!tient) { tomber(b, p, direction(b, p, 0, 0, false), 'appui', res); encore = true; }
    }
  }
  for (const p of b.pieces) if (p.type === 'plancher' && !p.tombe) {
    const [a] = p.appuis[0], [c] = p.appuis[1];
    p.pend = (a < 0 || b.pieces[a].tombe) ? -1 : (c < 0 || b.pieces[c].tombe) ? 1 : 0;
  }
}

/* Un obus éclate en (x, y, z), repère du bâtiment ; `n` : le numéro du coup (le hachage des dégâts). Rend { touchees, tombees : [{ k, dir, cause }] } :
   `cause` « coup » (la pièce a perdu tous ses points) ou « appui » (ce qui la portait est tombé). */
export function abimer(b, x, y, z, cal, n) {
  const D = DEGATS_BATI[cal], res = { touchees: 0, tombees: [], cal, gravats: 0 };
  b.coups++;
  // les gravats déjà au sol s'usent : brisés, poussés, aplatis (ceux de ce coup-ci tombent après)
  const U = USURE_GRAVATS, R = D.r * U.portee;
  for (const g of b.gravats) {
    const dx = g.x - x, dz = g.z - z, d = Math.hypot(dx, dz);
    if (d >= R) continue;
    const f = 1 - d / R;
    g.usure = (g.usure ?? 0) + f * U[cal];
    const l = d || 1, pousse = f * U.pousse * (0.5 + hash2(n, g.n, 401));
    g.x += (d ? dx / l : hash2(n, g.n, 402) - 0.5) * pousse; g.z += (d ? dz / l : hash2(n, g.n, 403) - 0.5) * pousse;
    if (g.usure >= U.casse) g.dalle = false;
    g.coups = (g.coups ?? 0) + 1; res.gravats++;
  }
  for (const p of b.pieces) {
    if (p.tombe) continue;
    const dist = Math.max(0, Math.hypot(p.bx - x, p.by - y, p.bz - z) - p.r);
    if (dist >= D.r) continue;
    const dmg = D.d * (1 - dist / D.r) ** 1.5 * (0.7 + 0.6 * hash2(n, p.k, 311));
    p.pv = Math.max(0, p.pv - dmg); res.touchees++;
    const cb = combustible(p);
    if (cb && p.feu === undefined && hash2(n, p.k, 601) < FEU_BATI.allumage[cal] * cb * (1 - dist / D.r)) { p.feu = 0; res.allumees = (res.allumees ?? 0) + 1; }
    if (!p.coup || dmg > p.coup.d) p.coup = { x, y, z, d: dmg, n };
    if (p.pv <= 0) tomber(b, p, direction(b, p, x, z, true), 'coup', res);
    else if (p.type === 'meuble' && etatPiece(p) >= 1 && !p.renverse && p.meuble !== 'autel' && p.meuble !== 'cloche') p.renverse = 1 + Math.floor(hash2(n, p.k, 7) * 4);
  }
  cascade(b, res);
  b.version++;
  return res;
}

// ─── Où est la matière : un point (repère du bâtiment) est-il dans une pièce debout ? (le clic du labo, la hauteur d'éclatement) ───
export function contient(b, x, y, z, liste = b.pieces) {
  for (const p of liste) {
    if (p.tombe) continue;
    if (Math.abs(p.bx - x) > p.r * 3 + 1.5 || Math.abs(p.bz - z) > p.r * 3 + 1.5) continue;
    const C = b.corps[p.c], [lx, lz] = versCorps(C, x, z);
    if (p.type === 'toit') {
      const T = C.toit; if (Math.abs(lx - p.x) > 0.5) continue;
      const P = C.P, dz = p.versant === 'S' ? lz : P - lz; if (dz < -T.debord || dz > P / 2) continue;
      const yt = T.y0 + (dz) * Math.tan(T.pente) + T.ep;
      if (y <= yt + 0.05 && y >= yt - 0.6) return p;
      continue;
    }
    if (Math.abs(lx - p.x) <= p.w / 2 && Math.abs(lz - p.z) <= p.d / 2 && Math.abs(y - p.y) <= p.h / 2) return p;
  }
  return null;
}
export function sommet(b, x, z) {
  // (les seules pièces assez proches, et depuis le plus haut d'entre elles : la même réponse que de 45 m vers le bas, cent fois moins de travail)
  const l = b.pieces.filter(p => !p.tombe && Math.abs(p.bx - x) <= p.r * 3 + 1.5 && Math.abs(p.bz - z) <= p.r * 3 + 1.5);
  let haut = 0; for (const p of l) haut = Math.max(haut, p.by + p.r * 3 + 1);
  for (let y = Math.min(45, Math.ceil(haut * 4) / 4); y > 0; y -= 0.25) if (contient(b, x, y, z, l)) return y;
  return 0;
}

// L'usure d'avant la bataille : des coups de décor tirés de la graine (les mêmes règles : pas de modèle « ruine » à part)
export function user(b, graine, nombre = 6) {
  const { x0, z0, x1, z1 } = b.emprise, out = [];
  for (let k = 0; k < nombre; k++) {
    const x = x0 - 2 + hash2(graine, k, 501) * (x1 - x0 + 4), z = z0 - 2 + hash2(graine, k, 502) * (z1 - z0 + 4);
    const cal = hash2(graine, k, 503) < 0.75 ? '75' : '155';
    out.push(abimer(b, x, sommet(b, x, z), z, cal, 100000 + graine * 37 + k));
  }
  return out;
}

// ─── Le feu (Jérôme, 4 déc. : « il y a des incendies à ajouter » ; les nombres : FEU_BATI) ───
// p.feu : secondes depuis qu'elle brûle (absent : jamais allumée ; −1 : éteinte, rien à brûler) ; p.brule : 0 à 1, la part consumée ;
// p.suie : 0 à 1, la pierre noircie ; g.braise : secondes qu'un tas couve encore ; g.brule : le tas charbonné.
export function combustible(p) {
  const F = FEU_BATI.combustible;
  if (p.type === 'meuble') return p.meuble === 'foin' ? F.foin : p.meuble === 'cloche' || p.meuble === 'poele' ? 0 : F.meuble;
  return F[p.mat] ?? 0;
}
// les voisines de chaque pièce (une fois par bâtiment : quelques centaines de pièces)
function voisines(b) {
  if (b.voisines) return b.voisines;
  const P = b.pieces, port = FEU_BATI.portee;
  b.voisines = P.map(p => { const l = []; for (const q of P) if (q !== p && Math.hypot(q.bx - p.bx, q.by - p.by, q.bz - p.bz) < p.r + q.r + port) l.push(q.k); return l; });
  return b.voisines;
}
// allume la pièce k (le labo : « Mettre le feu ») ; rend vrai si elle a pris
export function allumer(b, k) {
  const p = b.pieces[k];
  if (!p || p.tombe || p.feu !== undefined || !combustible(p)) return false;
  p.feu = 0; b.version++; return true;
}
// les pièces qui brûlent
export const enFeu = b => b.pieces.filter(p => !p.tombe && p.feu >= 0).length;
// un ton tiré de brule et suie, par quarts : le dessin n'est refait que s'il change
const ton = p => Math.round((p.brule ?? 0) * 4) * 8 + Math.round((p.suie ?? 0) * 4);

/* Le feu avance de dt secondes (par pas fixes de FEU_BATI.pas). Rend { tombees, change } comme `abimer` (`cause` « feu » ou « appui »),
   `change` : un ton a changé (le dessin est à refaire). */
export function bruler(b, dt) {
  const F = FEU_BATI, res = { tombees: [], gravats: 0, change: false };
  b.feuT = (b.feuT ?? 0) + dt;
  while (b.feuT >= F.pas) {
    b.feuT -= F.pas; b.pasFeu = (b.pasFeu ?? 0) + 1;
    const s = b.pasFeu, V = voisines(b), prend = [];
    for (const g of b.gravats) if (g.braise > 0) { g.braise = Math.max(0, g.braise - F.pas); if (!g.braise) res.change = true; }
    for (const p of b.pieces) {
      if (p.tombe || !(p.feu >= 0)) continue;
      const t0 = ton(p), duree = F.duree[p.type] ?? F.duree.autre;
      p.feu += F.pas; p.brule = Math.min(1, p.feu / duree);
      p.pv = Math.max(0, p.pv - p.pv0 * F.pas / (duree * F.tenue));
      for (const k of V[p.k]) {
        const q = b.pieces[k];
        if (q.tombe || q.feu !== undefined) continue;
        const cq = combustible(q);
        if (!cq) { const t1 = ton(q); q.suie = Math.min(1, (q.suie ?? 0) + F.suie * F.pas); if (ton(q) !== t1) res.change = true; continue; }
        if (hash2(s, q.k * 7 + p.k, 611) < F.gagne * cq * (q.by > p.by + 0.3 ? F.monte : 1) * F.pas) prend.push(q);
      }
      if (p.pv <= 0) tomber(b, p, direction(b, p, 0, 0, false), 'feu', res);
      else if (p.brule >= 1) p.feu = -1;
      if (ton(p) !== t0) res.change = true;
    }
    for (const q of prend) if (q.feu === undefined) { q.feu = 0; res.change = true; }
    if (res.tombees.length) cascade(b, res);
  }
  if (res.tombees.length || res.change) b.version++;
  return res;
}
// où sont les flammes : les pièces qui brûlent et les tas qui couvent, regroupés par cases de 2,5 m (repère du bâtiment) ; { x, y, z, n, haut }
export function foyers(b) {
  const m = new Map(), mettre = (x, y, z, f) => {
    const cle = `${Math.round(x / 2.5)},${Math.round(y / 3)},${Math.round(z / 2.5)}`, e = m.get(cle);
    if (e) e.n += f; else m.set(cle, { x, y, z, n: f, cle });
  };
  for (const p of b.pieces) if (!p.tombe && p.feu >= 0) mettre(p.bx, p.by, p.bz, 1 - 0.6 * (p.brule ?? 0) ** 2);
  for (const g of b.gravats) if (g.braise > 0) mettre(g.x, 0.3, g.z, 0.4 * g.braise / FEU_BATI.braises);
  return [...m.values()];
}

/* La chaleur venue d'ailleurs : `sources` = [{ x, y, z, n }] dans le repère du bâtiment (les foyers d'un autre bâtiment, un arbre en flammes).
   À chaque pas, le bâtiment tire UNE chance, celle de sa pièce la plus exposée (qui brûle et n'a pas encore pris) : sans cela une grande maison,
   qui a plus de pièces, prendrait plus vite. La chaleur reçue compte au carré : un début de feu ne porte pas, un brasier oui. Rend 1 si une pièce a pris. */
export function chauffer(b, sources, dt) {
  const F = FEU_BATI; let allumees = 0;
  b.chaleurT = (b.chaleurT ?? 0) + dt;
  while (b.chaleurT >= F.pas) {
    b.chaleurT -= F.pas; b.pasChaleur = (b.pasChaleur ?? 0) + 1;
    if (!sources.length) continue;
    let mieux = null, chMax = 0;
    for (const p of b.pieces) {
      if (p.tombe || p.feu !== undefined) continue;
      const cb = combustible(p); if (!cb) continue;
      let ch = 0;
      for (const s of sources) { const d = Math.hypot(s.x - p.bx, s.y - p.by, s.z - p.bz); if (d < F.saut) ch += s.n * (1 - d / F.saut) ** 2; }
      ch *= cb;
      if (ch > chMax) { chMax = ch; mieux = p; }
    }
    if (mieux && hash2(b.pasChaleur, b.graine, 621) < F.sautGagne * chMax * chMax * F.pas) { mieux.feu = 0; allumees++; }
  }
  if (allumees) b.version++;
  return allumees;
}
