// Le dessin des bâtiments du champ (labo, sujet « Les bâtiments du champ » ; la règle : js/bati.js). Le rendu ne modifie jamais l'état.
// `boitesPiece` (pur, sans THREE) décompose une pièce en boîtes selon son état et le STYLE des dégâts : `bloc` null (A : un pan d'un mètre, le trou
// en cadre), 0.5 (B : blocs de 50 cm) ou 0.25 (C : blocs de 25 cm) ; les blocs voisins de même couleur d'un rang sont fusionnés. `monterBati` (THREE)
// pose les boîtes en instances (une par couleur), fait basculer les pièces qui tombent, puis dessine leurs gravats au sol.
import { COULEURS_BATI as K } from '../palette.js?v=0.188.1';
import { MATERIAUX } from '../data/bati.js?v=0.188.1';
import { etatPiece } from '../bati.js?v=0.188.1';
import { hash2 } from '../lib/rng.js?v=0.188.1';

const coul = c => (c && c[0] === '#') ? c : (K[c] ?? K[{ plancher: 'boisClair', cheminee: 'brique' }[c]] ?? '#ff00ff');
// le feu (js/bati.js, `bruler`) : le bois charbonne vers CHARBON, la pierre noircit vers SUIE, par quarts (peu de matières) ; les braises luisent
const CHARBON = '#1d1916', SUIE = '#2c2724', BRAISES = ['#b8461f', '#d9752c'];
const LUEURS = new Set(BRAISES);
const melange = new Map();
function noircir(hex, f, vers) {
  if (f <= 0) return hex;
  const cle = hex + vers + f;
  if (!melange.has(cle)) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(vers.slice(1), 16), m = (s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
    melange.set(cle, '#' + ((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0'));
  }
  return melange.get(cle);
}
const quart = v => Math.round(Math.min(1, v ?? 0) * 4) / 4;
const FACE_N = { S: [0, -1], N: [0, 1], O: [-1, 0], E: [1, 0] };

// l'ouverture d'un pan : [u0, u1, v0, v1] (u le long du mur, 0 à 1 ; v la hauteur, 0 à h)
function ouverture(o, h) {
  switch (o) {
    case 'fenetre': { const v0 = Math.max(0.85, 0.32 * h); return [0.18, 0.82, v0, Math.min(h - 0.3, v0 + 1.35)]; }
    case 'porte': return [0.12, 0.88, 0, Math.min(2.15, h - 0.3)];
    case 'grande': return [0, 1, 0, Math.min(h - 0.5, 3.6)];
    case 'baieBas': return [0.22, 0.78, Math.min(1.3, h * 0.35), h];
    case 'baieHaut': return [0.22, 0.78, 0, h - 0.7];
    case 'abat': return [0.12, 0.88, 0.6, h - 0.4];
    case 'jour': return [0.36, 0.64, h * 0.5 - 0.3, h * 0.5 + 0.3];
    default: return null;
  }
}

// le trou d'un obus dans un pan troué : un centre et un rayon tirés de la pièce (le côté du coup n'est pas encore lu)
const trou = (p, h) => ({ uc: 0.25 + 0.5 * hash2(p.k, 1, 61), vc: h * (0.22 + 0.56 * hash2(p.k, 2, 61)), r: 0.32 + 0.3 * hash2(p.k, 3, 61) });

/* Une pièce en boîtes : { x, y, z, w, h, d, rx, ry, c }, dans le repère de son corps. `style` : { bloc, coupe }. */
export function boitesPiece(b, p, style) {
  const C = b.corps[p.c], e = etatPiece(p), out = [];
  if (e === 3) return out;
  const fb = quart((p.brule ?? 0) * 1.15) * 0.9, fs = quart(p.suie) * 0.7;
  const B = (x, y, z, w, h, d, c, rx = 0, ry = 0) => { if (w > 0.005 && h > 0.005 && d > 0.005) out.push({ x, y, z, w, h, d, c: noircir(noircir(coul(c), fs, SUIE), fb, CHARBON), rx, ry }); };
  switch (p.type) {
    case 'mur': case 'pignon': murEnBoites(b, C, p, e, style, B); break;
    case 'plancher': plancherEnBoites(b, C, p, e, style, B); break;
    case 'toit': toitEnBoites(b, C, p, e, style, B); break;
    case 'ferme': {
      const T = C.toit, P = C.P, lh = Math.hypot(P / 2, T.hr);
      B(p.x, T.y0 + 0.11, P / 2, 0.2, 0.22, P, 'bois');
      for (const s of [1, -1]) B(p.x, T.y0 + T.hr / 2 + 0.05, s > 0 ? P / 4 : 3 * P / 4, 0.18, 0.2, lh, 'bois', -s * T.pente);
      if (e < 2) B(p.x, T.y0 + T.hr / 2, P / 2, 0.16, T.hr, 0.16, 'bois');
      break;
    }
    case 'lucarne': {
      const c = MATERIAUX[C.mat].couleur, t = MATERIAUX[C.toitMat]?.couleur ?? 'tuile';
      B(p.x, p.y, p.z, 0.95, 1.1, 1.0, c);
      if (e < 2) B(p.x, p.y + 0.05, p.z - 0.51, 0.5, 0.65, 0.04, 'vitre');
      B(p.x, p.y + 0.62, p.z + 0.05, 1.2, 0.14, 1.25, t);
      break;
    }
    case 'cheminee': {
      const hc = e === 2 ? p.h * 0.72 : e === 1 ? p.h * 0.9 : p.h, y0 = p.y - p.h / 2, c = p.couleur ?? 'brique';
      B(p.x, y0 + hc / 2, p.z, p.w, hc, p.d, c);
      if (e === 0) { B(p.x, y0 + hc + 0.05, p.z, p.w + 0.12, 0.1, p.d + 0.12, c === 'brique' ? 'briqueSombre' : 'pierreSombre'); B(p.x, y0 + hc + 0.11, p.z, p.w - 0.3, 0.04, p.d - 0.3, 'vitre'); }
      break;
    }
    case 'fleche': {
      const c = MATERIAUX[p.mat].couleur, d = MATERIAUX[p.mat].dessous;
      const k = Math.max(1, Math.round(p.h / 0.5)), hh = p.h / k;            // des marches de 50 cm : la flèche se lit pointue
      for (let q = 0; q < k; q++) { const cote = p.w - (q / k) * (p.w / p.segments) * (p.q === p.segments - 1 ? p.segments : 1); B(p.x, p.y - p.h / 2 + hh * (q + 0.5), p.z, Math.max(0.15, cote), hh, Math.max(0.15, cote), e >= 1 && hash2(p.k, q, 9) < 0.4 ? d : c); }
      if (p.q === p.segments - 1 && e === 0) { B(p.x, p.y + p.h / 2 + 0.9, p.z, 0.08, 1.8, 0.08, 'fer'); B(p.x, p.y + p.h / 2 + 1.25, p.z, 0.7, 0.08, 0.08, 'fer'); B(p.x, p.y + p.h / 2 + 1.9, p.z, 0.3, 0.25, 0.08, 'bronze'); }
      break;
    }
    case 'meuble': meubleEnBoites(p, B); break;
  }
  return out;
}

// ─── Un pan de mur (ou de pignon) ───
function murEnBoites(b, C, p, e, style, B) {
  const M = MATERIAUX[p.mat], ep = p.type === 'pignon' ? p.w === 1 ? p.d : p.w : (p.face === 'S' || p.face === 'N' ? p.d : p.w);
  const long = p.face === 'S' || p.face === 'N', h = p.h, y0 = p.y - h / 2, [nx, nz] = FACE_N[p.face];
  // un point du pan (u le long, v en hauteur, o vers l'extérieur) → le repère du corps
  const pt = (u, v, o) => long ? [p.x - 0.5 + u, y0 + v, p.z + nz * o] : [p.x + nx * o, y0 + v, p.z - 0.5 + u];
  const boite = (u0, u1, v0, v1, c, o = 0, ep2 = ep) => { const [x, y, z] = pt((u0 + u1) / 2, (v0 + v1) / 2, o); B(x, y, z, long ? u1 - u0 : ep2, v1 - v0, long ? ep2 : u1 - u0, c); };
  const ouv = ouverture(p.ouv, h), tr = e >= 2 ? trou(p, h) : null;
  const face = M.couleur, dessous = M.dessous;
  // la ligne du toit d'un pignon (les blocs au-dessus sont coupés)
  const T = C.toit, ligne = p.type === 'pignon' ? (u => { const z = p.z - 0.5 + u; return T.hr * (1 - Math.abs(z - C.P / 2) / (C.P / 2)); }) : null;
  const sansDessus = p.type === 'pignon' || e >= 1;
  if (!style.bloc) {
    // A : le pan entier ; l'ouverture et le trou découpent un cadre ; ébréché : une plaque de l'appareil sous l'enduit
    let hh = h;
    if (e >= 2) hh = h * (0.7 + 0.3 * hash2(p.k, 4, 61));
    const R = [];
    if (ouv) R.push(ouv);
    if (tr) R.push([Math.max(0, tr.uc - tr.r), Math.min(1, tr.uc + tr.r), Math.max(0, tr.vc - tr.r * 1.25), Math.min(hh, tr.vc + tr.r * 1.25)]);
    const cF = e >= 2 ? dessous : face;
    if (!R.length) boite(0, 1, 0, hh, cF);
    else {
      const [u0, u1, v0, v1] = R.reduce((a, r) => [Math.min(a[0], r[0]), Math.max(a[1], r[1]), Math.min(a[2], r[2]), Math.max(a[3], r[3])]);
      boite(0, u0, 0, hh, cF); boite(u1, 1, 0, hh, cF); boite(u0, u1, 0, v0, cF); boite(u0, u1, Math.min(v1, hh), hh, cF);
    }
    if (e === 1) { const u = 0.15 + 0.5 * hash2(p.k, 5, 61), v = h * (0.2 + 0.5 * hash2(p.k, 6, 61)); boite(u, u + 0.35, v, v + 0.45, dessous, 0.02, ep); }
    if (p.soubassement && e < 2) boite(0, 1, 0, Math.min(0.6, ouv ? (ouv[2] || 0.6) : 0.6), 'pierreSombre', 0.03, ep + 0.04);
    if (p.chainage) boite(p.i === 0 ? 0 : 0.7, p.i === 0 ? 0.3 : 1, 0, hh, 'pierre', 0.03, ep + 0.04);
    if (M.pans && e < 2) { boite(0, 0.12, 0, hh, M.pans, 0.03, ep + 0.04); boite(0, 1, hh - 0.14, hh, M.pans, 0.03, ep + 0.04); }
  } else {
    // B, C : des blocs ; enlevés par l'ouverture et le trou (au bord dentelé), écaillés par plaques, le haut d'un pan abîmé déchiqueté
    const s = style.bloc, nu = Math.round(1 / s), nv = Math.ceil(h / s - 1e-6);
    for (let j = 0; j < nv; j++) {
      const v0 = j * s, v1 = Math.min(h, v0 + s), vm = (v0 + v1) / 2;
      let run = null;
      const fermer = () => { if (run) { boite(run.u0, run.u1, v0, v1, run.c); run = null; } };
      for (let i = 0; i < nu; i++) {
        const u0 = i * s, u1 = u0 + s, um = (u0 + u1) / 2;
        let garde = true;
        if (ouv && um > ouv[0] && um < ouv[1] && vm > ouv[2] && vm < ouv[3]) garde = false;
        if (garde && tr) { const dd = Math.hypot(um - tr.uc, (vm - tr.vc) / 1.25) / tr.r; if (dd < 1 + 0.45 * (hash2(p.k * 64 + i, j, 62) - 0.5)) garde = false; }
        if (garde && ligne && vm > ligne(um)) garde = false;
        if (garde && sansDessus && e >= 1 && !ligne && j >= nv - Math.ceil(0.9 / s)) { const prof = (nv - j) * s; if (hash2(p.k * 64 + i, j, 63) < (e === 2 ? 0.55 : 0.15) * (1 - prof / 1.2)) garde = false; }
        if (garde && e >= 2 && j === nv - 1 && hash2(p.k, i, 64) < 0.5) garde = false;
        let c = face;
        if (garde) {
          const plaque = hash2(p.k * 7 + Math.floor(um / 0.5), Math.floor(vm / 0.5), 91);
          if (e >= 1 && plaque < (e === 2 ? 0.45 : 0.25)) c = dessous;
          if (tr && Math.hypot(um - tr.uc, (vm - tr.vc) / 1.25) < tr.r * 1.45) c = dessous;
          if (p.soubassement && vm < 0.6) c = 'pierreSombre';
          if (p.chainage && (p.i === 0 ? um < 0.3 + 0.2 * (j % 2) : um > 0.7 - 0.2 * (j % 2))) c = 'pierre';
          if (M.pans && (um < 0.12 || vm > h - 0.14 || Math.abs(um - vm / h) < s * 0.6)) c = M.pans;
          if (M.couleur === 'brique' && c === face && (j + i) % 5 === 0) c = 'briqueSombre';
        }
        if (!garde) { fermer(); continue; }
        if (run && run.c === c) run.u1 = u1; else { fermer(); run = { u0, u1, c }; }
      }
      fermer();
    }
  }
  // les menuiseries : vitre, volets, porte, abat-sons (rien sur un pan troué)
  if (!ouv || e >= 2) return;
  const [u0, u1, v0, v1] = ouv, vol = K.volets[(C.voletCouleur ?? 0) % K.volets.length], porte = K.volets[(C.porteCouleur ?? 1) % K.volets.length];
  if (p.ouv === 'fenetre' || p.ouv === 'jour' || p.ouv === 'baieBas' || p.ouv === 'baieHaut') {
    if (e === 0) boite(u0, u1, v0, v1, 'vitre', 0, 0.04);
    if (p.ouv === 'fenetre') {
      const etat = C.volets ?? 'ouverts', lw = (u1 - u0) / 2, o = ep / 2 + 0.03;
      if (etat === 'fermes' && e === 0) { boite(u0, u0 + lw - 0.01, v0, v1, vol, o, 0.05); boite(u1 - lw + 0.01, u1, v0, v1, vol, o, 0.05); }
      else if (etat === 'ouverts') { boite(u0 - lw, u0, v0, v1, vol, o, 0.05); if (e === 0) boite(u1, u1 + lw, v0, v1, vol, o, 0.05); }
      else if (etat === 'arraches' && e === 0) boite(u1, u1 + lw, v0 + 0.15, v1 - 0.1, vol, o, 0.05);
      boite(u0 - 0.04, u1 + 0.04, v0 - 0.08, v0, 'pierre', ep / 2 + 0.01, 0.08);     // l'appui de fenêtre
    }
  } else if (p.ouv === 'porte') {
    if (hash2(p.k, 8, 61) < 0.55) boite(u0, u1, v0, v1, porte, -ep / 4, 0.06);
    boite(u0 - 0.06, u1 + 0.06, v1, v1 + 0.16, 'pierre', ep / 2 + 0.01, 0.06);         // le linteau
  } else if (p.ouv === 'grande') {
    if (hash2(p.c, 9, 61) < 0.5) boite(0.02, 0.98, 0, v1, 'planche', -ep / 4, 0.07);
  } else if (p.ouv === 'abat') {
    for (let q = 0; q < 4; q++) { const v = v0 + 0.2 + q * (v1 - v0 - 0.3) / 4; const [x, y, z] = pt((u0 + u1) / 2, v, 0); B(x, y, z, long ? u1 - u0 : 0.3, 0.05, long ? 0.3 : u1 - u0, 'bois', long ? -nz * 0.6 : 0, 0); }
  }
}

// ─── Un plancher : une bande d'un mètre ; des planches en B et C ; il pend quand un des deux murs qui le portent est tombé ───
function plancherEnBoites(b, C, p, e, style, B) {
  const th = p.pend ? p.pend * 0.38 : 0, zp = p.pend > 0 ? p.z - p.d / 2 : p.z + p.d / 2, yp = p.y + 0.1;
  const tourner = (y, z) => th ? [yp + (y - yp) * Math.cos(th) - (z - zp) * Math.sin(th), zp + (y - yp) * Math.sin(th) + (z - zp) * Math.cos(th)] : [y, z];
  const pose = (x, y, z, w, h, d, c) => { const [y2, z2] = tourner(y, z); B(x, y2, z2, w, h, d, c, th); };
  const s = style.bloc ?? 0.5, n = Math.round(1 / s), tr = e >= 2 ? { zc: p.z - p.d / 2 + p.d * (0.2 + 0.6 * hash2(p.k, 1, 71)), r: 0.6 + 0.6 * hash2(p.k, 2, 71) } : null;
  if (!style.bloc && !tr) { pose(p.x, p.y, p.z, 1, 0.2, p.d, 'boisClair'); return; }
  for (let i = 0; i < n; i++) {
    const x = p.x - 0.5 + (i + 0.5) * s;
    if (!tr) { pose(x, p.y, p.z, s - 0.02, 0.2, p.d, (i + p.i) % 3 ? 'boisClair' : 'planche'); continue; }
    const z0 = p.z - p.d / 2, z1 = p.z + p.d / 2, a = tr.zc - tr.r * (0.7 + 0.6 * hash2(p.k, i, 72)), c = tr.zc + tr.r * (0.7 + 0.6 * hash2(p.k, i, 73));
    if (a > z0) pose(x, p.y, (z0 + a) / 2, s - 0.02, 0.2, a - z0, 'boisClair');
    if (c < z1) pose(x, p.y, (c + z1) / 2, s - 0.02, 0.2, z1 - c, 'boisClair');
  }
}

// ─── Un pan de toit : des rangs de tuiles (ou d'ardoises, de chaume), un chevron dessous ; troué, il laisse voir les lattes ───
function toitEnBoites(b, C, p, e, style, B) {
  const M = MATERIAUX[p.mat], T = C.toit, l = p.d, sz = -Math.sin(p.rx), cz = Math.cos(p.rx), ny = Math.cos(p.rx), nz = Math.sin(p.rx);
  const au = (u, t, o = 0) => [p.x - 0.5 + u, p.y + t * sz + o * ny, p.z + t * cz + o * nz];
  const tuile = (u0, u1, t0, t1, c, o = 0, hh = p.h) => { const [x, y, z] = au((u0 + u1) / 2, (t0 + t1) / 2, o); B(x, y, z, u1 - u0, hh, t1 - t0, c, p.rx); };
  const tr = e >= 2 ? { tc: l * (hash2(p.k, 1, 81) - 0.5) * 0.7, r: 0.45 + 0.4 * hash2(p.k, 2, 81) } : null;
  // dessous : le chevron, et les lattes quand la couverture est crevée
  tuile(0, 0.08, -l / 2, l / 2, 'bois', -p.h / 2 - 0.07, 0.12);
  if (tr) for (let t = -l / 2 + 0.2; t < l / 2; t += 0.35) tuile(0, 1, t, t + 0.04, 'boisClair', -p.h / 2 - 0.02, 0.03);
  const s = style.bloc, rang = s ?? l, n = Math.max(1, Math.round(l / rang)), lr = l / n, nu = s ? (s <= 0.25 ? 2 : 1) : 1;
  for (let q = 0; q < n; q++) {
    const t0 = -l / 2 + q * lr, t1 = t0 + lr, tm = (t0 + t1) / 2;
    for (let a = 0; a < nu; a++) {
      const u0 = a / nu, u1 = (a + 1) / nu;
      if (tr) { if (!s) { if (tr.tc - tr.r > t0) tuile(u0, u1, t0, tr.tc - tr.r, M.dessous); if (tr.tc + tr.r < t1) tuile(u0, u1, tr.tc + tr.r, t1, M.couleur); continue; }
        if (Math.abs(tm - tr.tc) / tr.r < 1 + 0.5 * (hash2(p.k * 8 + a, q, 82) - 0.5)) continue; }
      const sombre = hash2(p.k * 8 + a, q, 83) < (e >= 1 ? 0.4 : 0.15);
      tuile(u0, u1, t0 + 0.01, t1 - 0.01, sombre ? M.dessous : M.couleur);
    }
  }
  if (p.versant === 'S' && e === 0) { const [x, , z] = au(0.5, l / 2); B(x, T.y0 + T.hr + p.h + 0.05, C.P / 2, 1, 0.18, 0.3, M.dessous); void z; }
}

// ─── Les meubles : des boîtes autour de leur base ; tournés de `ry` ; renversés sur un flanc par le souffle ───
const DESSINS = {
  table: [[0, .77, 0, 1.6, .06, .9, 'boisClair'], [-.72, .37, -.38, .07, .74, .07, 'bois'], [.72, .37, -.38, .07, .74, .07, 'bois'], [-.72, .37, .38, .07, .74, .07, 'bois'], [.72, .37, .38, .07, .74, .07, 'bois']],
  chaise: [[0, .45, 0, .42, .05, .42, 'boisClair'], [0, .72, -.19, .42, .5, .05, 'bois'], [-.18, .22, -.18, .05, .44, .05, 'bois'], [.18, .22, -.18, .05, .44, .05, 'bois'], [-.18, .22, .18, .05, .44, .05, 'bois'], [.18, .22, .18, .05, .44, .05, 'bois']],
  buffet: [[0, .45, 0, 1.4, .9, .5, 'bois'], [0, 1.4, -.08, 1.3, .95, .32, 'boisClair'], [0, .92, 0, 1.45, .05, .55, 'bois']],
  armoire: [[0, 1, 0, 1.2, 2, .6, 'bois'], [0, 2.03, 0, 1.3, .08, .66, 'boisClair']],
  lit: [[0, .25, 0, 1.95, .3, 1.4, 'bois'], [.05, .47, 0, 1.8, .16, 1.32, 'drap'], [-.95, .55, 0, .08, 1.0, 1.4, 'bois'], [.6, .58, 0, .5, .1, 1.1, 'drap']],
  poele: [[0, .4, 0, .6, .8, .6, 'fer'], [0, 1.6, -.15, .12, 1.6, .12, 'fer']],
  horloge: [[0, 1, 0, .45, 2, .35, 'bois'], [0, 1.65, .18, .25, .25, .02, 'drap']],
  coffre: [[0, .25, 0, .9, .5, .5, 'bois'], [0, .52, 0, .92, .05, .52, 'fer']],
  tonneau: [[0, .45, 0, .62, .9, .62, 'boisClair'], [0, .2, 0, .66, .05, .66, 'fer'], [0, .72, 0, .66, .05, .66, 'fer']],
  foin: [[0, .5, 0, 1, 1, 1, 'paille']],
  charrette: [[0, .75, 0, 2.2, .12, 1.3, 'boisClair'], [0, 1, .62, 2.2, .4, .06, 'bois'], [0, 1, -.62, 2.2, .4, .06, 'bois'], [-.2, .6, .75, 1.2, 1.2, .08, 'bois'], [-.2, .6, -.75, 1.2, 1.2, .08, 'bois'], [1.6, .7, .4, 1.6, .08, .08, 'bois'], [1.6, .7, -.4, 1.6, .08, .08, 'bois']],
  mangeoire: [[0, .3, 0, 3, .6, .6, 'bois'], [0, .55, 0, 2.9, .1, .45, 'paille']],
  banc: [[0, .45, 0, 2.6, .06, .4, 'boisClair'], [0, .75, .18, 2.6, .5, .05, 'bois'], [-1.2, .22, 0, .06, .44, .38, 'bois'], [1.2, .22, 0, .06, .44, .38, 'bois']],
  autel: [[0, .08, 0, 3, .16, 1.6, 'pierreSombre'], [0, .6, 0, 2.4, .9, 1.0, 'pierre'], [0, 1.07, 0, 2.3, .04, .9, 'drap'], [0, 1.4, -.3, .08, .6, .08, 'bronze'], [0, 1.55, -.3, .35, .06, .06, 'bronze']],
  chaire: [[0, .5, 0, .3, 1, .3, 'bois'], [0, 1.4, 0, 1.0, .9, 1.0, 'boisClair'], [0, 2.2, 0, 1.1, .08, 1.1, 'bois']],
  cloche: [[0, .6, 0, .9, .9, .9, 'bronze'], [0, 1.1, 0, .6, .3, .6, 'bronze'], [0, 1.3, 0, 1.6, .15, .15, 'bois']],
  etabli: [[0, .85, 0, 2, .08, .7, 'boisClair'], [-.9, .42, 0, .08, .84, .6, 'bois'], [.9, .42, 0, .08, .84, .6, 'bois']],
  comptoir: [[0, .55, 0, 3, 1.1, .6, 'bois']],
};
function meubleEnBoites(p, B) {
  const D = DESSINS[p.meuble] ?? [[0, p.h / 2, 0, p.w, p.h, p.d, 'bois']];
  const y0 = p.y - p.h / 2, r = p.renverse, roll = r === 1 ? Math.PI / 2 : r === 2 ? -Math.PI / 2 : r === 3 ? 0.35 : 0, ry = p.ry + (r === 4 ? 0.6 : 0);
  const prof = (p.meuble === 'lit' || p.meuble === 'charrette' || p.meuble === 'table') ? 0.7 : 0.3, zp = roll > 0 ? prof : -prof;
  const c = Math.cos(ry), s = Math.sin(ry);
  const deux = p.meuble === 'foin' && p.var > 0.5;
  for (const [lx, ly, lz, w, h, d, col] of deux ? [...D, [0.03, 1.5, 0.02, 0.95, 1, 0.95, 'paille']] : D) {
    let y = ly, z = lz;
    if (roll) { const yy = ly * Math.cos(roll) - (lz - zp) * Math.sin(roll), zz = zp + ly * Math.sin(roll) + (lz - zp) * Math.cos(roll); y = yy + (Math.abs(roll) > 1 ? prof : 0); z = zz; }
    B(p.x + lx * c + z * s, y0 + y, p.z - lx * s + z * c, w, h, d, col, roll, ry);
  }
}

// ─── Les gravats : un tas bas et des morceaux tirés du numéro de la pièce, autour de là où elle est tombée ; un pan entier couché, parfois.
// Usés par les coups suivants (`g.usure`, js/bati.js) : plus de morceaux, plus petits, plus étalés, le tas plus plat, le pan couché brisé. ───
export function boitesGravat(g, sol) {
  const out0 = [], u = g.usure ?? 0, k = g.coups ?? 0, petit = 1 / (1 + 0.55 * u);
  const out = { push: o => { if (g.brule) o.c = noircir(o.c, quart(g.brule) * 0.85, CHARBON); out0.push(o); } };
  const n = Math.max(3, Math.min(30, Math.round(g.vol * 6 * (1 + 0.7 * u)))), rr = (0.45 + Math.sqrt(g.vol) * 0.6) * (1 + 0.45 * u);
  if (g.vol > 0.3 && g.type !== 'meuble') {                       // le tas : bas, plus plat à chaque coup
    const h = Math.min(0.55, 0.12 + g.vol * 0.09) * petit, a = hash2(g.n, k, 90) * Math.PI;
    out.push({ x: g.x, y: sol(g.x, g.z) + h / 2 - 0.04, z: g.z, w: rr * 1.4, h, d: rr * 1.05, c: coul(g.dessous), rx: 0, ry: a });
  }
  for (let q = 0; q < n; q++) {
    const a = hash2(g.n * 31 + k, q, 91) * Math.PI * 2, d = rr * Math.sqrt(hash2(g.n, q, 92)), t = (0.16 + 0.42 * hash2(g.n, q, 93)) * petit;
    const x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d;
    out.push({ x, y: sol(x, z) + t * 0.3 + 0.18 * hash2(g.n, q, 94) * petit, z, w: t * (1 + hash2(g.n, q, 95)), h: t * 0.7, d: t, c: coul(q % 3 ? g.couleur : g.dessous), rx: hash2(g.n + k, q, 96) - 0.5, ry: a });
  }
  if (g.dalle) {
    const along = g.nb && Math.abs(g.nb[0]) > 0.5 ? 'z' : 'x', ep = Math.min(g.w, g.d);
    const x = g.x, z = g.z;
    out.push({ x, y: sol(x, z) + ep / 2 + 0.05, z, w: along === 'x' ? 1 : g.h * 0.75, h: ep, d: along === 'x' ? g.h * 0.75 : 1, c: coul(g.couleur), rx: (hash2(g.n, 1, 97) - 0.5) * 0.3, ry: (hash2(g.n, 2, 97) - 0.5) * 0.5 });
  } else if (u >= 0.6 && g.type === 'mur') {                    // le pan couché, brisé : trois morceaux de travers
    for (let q = 0; q < 3; q++) { const x = g.x + (hash2(g.n, q, 98) - 0.5) * rr, z = g.z + (hash2(g.n, q, 99) - 0.5) * rr, ep = Math.min(g.w, g.d);
      out.push({ x, y: sol(x, z) + ep / 2 + 0.05, z, w: 0.5 * petit + 0.2, h: ep, d: 0.4 * petit + 0.2, c: coul(g.couleur), rx: (hash2(g.n, q, 100) - 0.5) * 0.8, ry: hash2(g.n, q, 101) * 3 }); }
  }
  if ((g.type === 'toit' || g.type === 'ferme' || g.type === 'plancher') && u < 2.5) {
    const x = g.x + (hash2(g.n, 3, 97) - 0.5), z = g.z + (hash2(g.n, 4, 97) - 0.5), long = (2 + hash2(g.n, 5, 97) * 2) * (u >= 1 ? 0.5 : 1);
    out.push({ x, y: sol(x, z) + 0.2, z, w: 0.14, h: 0.14, d: long, c: coul('bois'), rx: 0.3 * (hash2(g.n, 6, 97) - 0.3), ry: hash2(g.n, 7, 97) * Math.PI + k });
  }
  if (g.braise > 0) {                                            // les braises : des morceaux qui luisent dans le tas, de moins en moins
    const nb = Math.ceil(Math.min(8, 2 + g.vol * 3) * Math.min(1, g.braise / 20)), rr = 0.3 + Math.sqrt(g.vol) * 0.5;
    for (let q = 0; q < nb; q++) { const a = hash2(g.n, q, 120) * Math.PI * 2, d = rr * Math.sqrt(hash2(g.n, q, 121)), x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d, t = 0.12 + 0.18 * hash2(g.n, q, 122);
      out0.push({ x, y: sol(x, z) + t * 0.5, z, w: t * 1.4, h: t * 0.6, d: t, c: BRAISES[q % 2], rx: 0, ry: a }); }
  }
  return out0;
}

/* Le bâtiment dans la scène. `sol(bx, bz)` : la hauteur du sol (m) dans le repère du bâtiment, relative à sa base. Rend
   { racine, maj(), tomber(res, t), animer(t), regler(style), instances, enChute }. `opts.poussiere(x, y, z, vol)` : la poussière d'une chute.
   Peu d'appels de dessin (Jérôme, 4 déc. : « le labo freeze sur Firefox ») : avant, un maillage par couleur (jusqu'à 110 avec la suie et le
   charbon), recréé à chaque changement, et chaque boîte d'une pièce qui tombe dessinée à part (un 155 : jusqu'à 800 appels, 1 700 en blocs de
   25 cm ; un barrage : des milliers), ce que Firefox paie bien plus cher que Chromium. Maintenant trois lots par bâtiment, une couleur par
   instance (`instanceColor`) : ce qui est debout et à terre, ce qui luit (les braises), ce qui tombe ; leurs tampons ne grandissent que s'il le faut. */
export function monterBati(THREE, b, style0, sol, opts = {}) {
  let style = { ...style0 };
  const racine = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1), couleurs = new Map();
  const couleur = c => { if (!couleurs.has(c)) couleurs.set(c, new THREE.Color(c)); return couleurs.get(c); };
  const matTerne = new THREE.MeshLambertMaterial({ color: 0xffffff }), matLueur = new THREE.MeshBasicMaterial({ color: 0xffffff });
  // un lot : un InstancedMesh dont la capacité double quand il le faut ; `remplir(n, f)` : f(i) pose la matrice m4 et rend la couleur
  function lot(mat) {
    let im = null, cap = 0;
    return {
      remplir(n, f) {
        if (n > cap) {
          if (im) { racine.remove(im); im.dispose(); }
          cap = Math.max(64, 1 << Math.ceil(Math.log2(n)));
          im = new THREE.InstancedMesh(geo, mat, cap); im.frustumCulled = false;
          im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
          racine.add(im);
        }
        if (!im) return;
        for (let i = 0; i < n; i++) { const c = f(i); im.setMatrixAt(i, m4); im.setColorAt(i, c); }
        im.count = n; im.visible = n > 0;
        im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
        im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
      },
      dispose() { if (im) { racine.remove(im); im.dispose(); } },
    };
  }
  const terne = lot(matTerne), lueur = lot(matLueur), chute = lot(matTerne);
  const corpsM = b.corps.map(C => new THREE.Matrix4().compose(new THREE.Vector3(C.ox, 0, C.oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Number.isInteger(C.rot) ? C.rot & 3 : C.rot) * Math.PI / 2), new THREE.Vector3(1, 1, 1)));
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const matriceBoite = (o, base) => { e3.set(o.rx, o.ry, 0); q4.setFromEuler(e3); m4.compose(v3.set(o.x, o.y, o.z), q4, s3.set(o.w, o.h, o.d)); return base ? m4.premultiply(base) : m4; };
  const enChute = new Map();                                       // k → { t0, duree, boites : [{ m, c }], px, py, pz, dir, tombe, haut }
  let instances = 0, sale = true;
  const cache = (p) => style.coupe && (p.type === 'toit' || p.type === 'ferme' || p.type === 'lucarne' || p.type === 'fleche' || p.type === 'pignon' || (p.etage ?? 0) >= 1 || (p.type === 'cheminee' && p.y > 3));
  // le socle sous chaque corps (le terrain n'est pas plat) et le sol intérieur
  const socles = [];
  for (const C of b.corps) {
    if (C.role === 'mur') continue;
    // (`opts.courNue` : pas de dalle sous la cour d'une ferme, le sol du terrain s'y creuse à vue ; prototype « Destruction », v0.188.0)
    if (!(C.role === 'cour' && opts.courNue)) socles.push({ C, o: { x: C.L / 2, y: -1.2, z: C.P / 2, w: C.L + 0.1, h: 2.44, d: C.P + 0.1, c: coul(C.role === 'cour' ? '#6f6553' : 'pierreSombre'), rx: 0, ry: 0 } });
    if (C.role !== 'cour') socles.push({ C, o: { x: C.L / 2, y: 0.03, z: C.P / 2, w: C.L - 0.2, h: 0.05, d: C.P - 0.2, c: coul(C.role === 'nef' || C.role === 'choeur' ? 'pierre' : 'interieur'), rx: 0, ry: 0 } });
  }
  // les boîtes du moment, rangées en deux listes (les éléments d'un tableau plat : matrice de 16 nombres, puis la couleur)
  const tampons = { terne: { m: [], c: [] }, lueur: { m: [], c: [] } };
  function maj() {
    const T = tampons.terne, L = tampons.lueur; T.m.length = T.c.length = L.m.length = L.c.length = 0;
    const pousser = (o, base) => { const d = LUEURS.has(o.c) ? L : T; matriceBoite(o, base); d.m.push(...m4.elements); d.c.push(couleur(o.c)); };
    for (const { C, o } of socles) pousser(o, corpsM[b.corps.indexOf(C)]);
    for (const p of b.pieces) {
      if (p.tombe || cache(p)) continue;
      for (const o of boitesPiece(b, p, style)) pousser(o, corpsM[p.c]);
    }
    for (const g of b.gravats) {
      if (enChute.has(g.n)) continue;
      for (const o of boitesGravat(g, sol)) pousser(o, null);
    }
    terne.remplir(T.c.length, i => { m4.fromArray(T.m, i * 16); return T.c[i]; });
    lueur.remplir(L.c.length, i => { m4.fromArray(L.m, i * 16); return L.c[i]; });
    instances = T.c.length + L.c.length;
    sale = false;
  }
  /* Une pièce qui tombe (Jérôme, 4 déc. : « les parties détruites basculent puis disparaissent ») : elle bascule d'abord d'un bloc autour de
     son pied (un plancher, un meuble descendent), puis se brise en ses blocs, qui se détachent l'un après l'autre, volent, tournent et se posent
     chacun sur un morceau du tas qu'elle laisse (`boitesGravat` de son gravat) : la fin de la chute EST le tas, sans saut. Les blocs de trop
     s'y tassent (rapetissent jusqu'à rien), les morceaux du tas que personne n'atteint (le tas bas, les plus gros) montent du sol. Une
     bouffée de poussière au premier impact, une autre à mi-chute (`opts.poussiere(x, y, z, vol)`, dans le repère du bâtiment). Le dessin
     seulement : les nombres viennent du hachage du numéro de la pièce. */
  const Q = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
  const decomposer = (m, d = Q()) => { m.decompose(d.p, d.q, d.s); return d; };
  function tomber(res, t) {
    if (res.gravats) sale = true;
    for (const { k, dir: dir0 } of res.tombees) {
      const p = b.pieces[k], avant = { ...p, tombe: false, pv: Math.max(1, p.pv0 * 0.3) };
      if (cache(avant)) continue;
      const tombe = p.type === 'mur' || p.type === 'pignon' || p.type === 'cheminee' || p.type === 'fleche' || p.type === 'toit' || p.type === 'lucarne';
      const dir = Math.hypot(dir0[0], dir0[1]) > 0.1 ? dir0 : [hash2(k, 2, 5) - 0.5, hash2(k, 3, 5) - 0.5];
      const px = p.bx - dir[0] * 0.2, pz = p.bz - dir[1] * 0.2, py = p.by - p.h / 2;
      const c = { t0: t, t1: tombe ? 1.1 + 0.2 * hash2(k, 1, 5) : 0.6, px, py, pz, dir, tombe, haut: py - sol(p.bx, p.bz), blocs: [], cibles: [], fin: 0, bouffees: [] };
      const g = b.gravats.findLast(g => g.n === k);
      // les cibles : les morceaux du tas, tels que `maj` les dessinera ; les gros (le tas bas) montent du sol, les autres attendent un bloc
      const cibles = g ? boitesGravat(g, sol).map(o => ({ ...decomposer(matriceBoite(o, null)), c: couleur(o.c), gros: o.w * o.h * o.d > 0.25, pris: false })) : [];
      const sources = boitesPiece(b, avant, style).map(o => ({ m: matriceBoite(o, corpsM[p.c]).clone(), c: couleur(o.c) }));
      const libres = cibles.filter(x => !x.gros), nS = sources.length;
      // chaque morceau libre du tas reçoit un bloc (pris à intervalles réguliers parmi les blocs) ; les autres blocs s'y tassent
      const chef = new Map();
      libres.forEach((x, i) => { const j = Math.min(nS - 1, Math.floor((i + 0.5) * nS / libres.length)); if (nS && !chef.has(j)) { chef.set(j, x); x.pris = true; } });
      sources.forEach((src, j) => {
        const h1 = hash2(k, j, 70), h2 = hash2(k, j, 71), h3 = hash2(k, j, 72);
        const td = c.t1 * (tombe ? 0.35 + 0.45 * h1 : 0.25 + 0.4 * h1);       // l'instant où il se détache
        const cible = chef.get(j);
        let fin;
        if (cible) fin = cible;
        else {                                                         // il se pose près d'un morceau du tas (ou là où il tombe), puis s'y tasse
          const autour = cibles.length ? cibles[Math.floor(h2 * cibles.length)] : null;
          const d0 = decomposer(src.m), x = (autour ? autour.p.x : px + dir[0] * p.h * 0.6) + (h3 - 0.5) * 1.2, z = (autour ? autour.p.z : pz + dir[1] * p.h * 0.6) + (hash2(k, j, 73) - 0.5) * 1.2;
          fin = { p: new THREE.Vector3(x, sol(x, z) + Math.min(d0.s.y, 0.5) * 0.3, z), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h2 * 6.28), s: d0.s.clone().multiplyScalar(0.8) };
        }
        c.blocs.push({ m: src.m, c: src.c, td, fin, chef: !!cible, h1, h2, h3, dep: null, v0: null, tl: 0 });
      });
      for (const x of cibles) if (!x.pris) c.cibles.push(x);
      // les instants : le détachement donne la position et la vitesse de départ (au premier appel d'`animer` qui passe td)
      c.bouffees = g ? [{ x: g.x, z: g.z, vol: g.vol ?? 1, fait: false }, { x: g.x + (hash2(k, 4, 5) - 0.5), z: g.z + (hash2(k, 5, 5) - 0.5), vol: (g.vol ?? 1) * 0.6, fait: false }] : [];
      enChute.set(k, c);
    }
    sale = true;
  }
  const axe = new THREE.Vector3(), rot = new THREE.Matrix4(), aller = new THREE.Matrix4(), piv = new THREE.Matrix4(), liste = [], reserve = [];
  const tmpM = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), ax = new THREE.Vector3();
  // le pivot du bloc entier à l'instant τ (s depuis le début) : la bascule d'avant
  function pivot(c, tau) {
    const u = Math.min(1.4, tau / c.t1), [dx, dz] = c.dir, l = Math.hypot(dx, dz) || 1;
    axe.set(dz / l, 0, -dx / l);
    const bas = c.tombe ? 0 : Math.min(c.haut, 4.9 * tau * tau * 3);
    rot.makeRotationAxis(axe, (c.tombe ? Math.PI / 2 : 0.5) * u * u); aller.makeTranslation(-c.px, -c.py, -c.pz);
    return piv.makeTranslation(c.px, c.py - bas, c.pz).multiply(rot).multiply(aller);
  }
  const hermite = (a, va0, b2, vb1, s, D, out) => {
    const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    return out.set(h00 * a.x + h10 * D * va0.x + h01 * b2.x + h11 * D * vb1.x, h00 * a.y + h10 * D * va0.y + h01 * b2.y + h11 * D * vb1.y, h00 * a.z + h10 * D * va0.z + h01 * b2.z + h11 * D * vb1.z);
  };
  const TASSE = 0.45;                                                  // s : le temps qu'un bloc de trop met à se tasser dans le tas
  function animer(t) {
    liste.length = 0;
    const pose = (m, col) => { const n = liste.length / 2; reserve[n] ??= new THREE.Matrix4(); liste.push(reserve[n].copy(m), col); };
    for (const [k, c] of enChute) {
      const tau = t - c.t0;
      if (c.fin && tau >= c.fin) { enChute.delete(k); sale = true; continue; }
      let premier = Infinity, dernier = 0, finTout = 0;
      for (const o of c.blocs) {
        if (tau < o.td) { pose(tmpM.multiplyMatrices(pivot(c, tau), o.m), o.c); continue; }
        if (!o.dep) {                                                   // il se détache : sa pose et sa vitesse (la bascule, par différence)
          o.dep = decomposer(tmpM.multiplyMatrices(pivot(c, o.td), o.m));
          const p2 = decomposer(tmpM.multiplyMatrices(pivot(c, o.td + 0.02), o.m)).p;
          o.v0 = p2.sub(o.dep.p).multiplyScalar(50);
          const chute = Math.max(0, o.dep.p.y - o.fin.p.y);
          o.dur = Math.min(1.3, Math.max(0.35, Math.sqrt(2 * chute / 9.8) + 0.12 + 0.15 * o.h2));
          o.tl = o.td + o.dur;
          o.v1 = new THREE.Vector3((o.h3 - 0.5) * 0.8, -Math.min(9, 2 + chute * 2), (o.h1 - 0.5) * 0.8);
          o.spin = (1 + 3 * o.h3) * (o.h2 < 0.5 ? -1 : 1);
          o.axe = new THREE.Vector3(o.h1 - 0.5, o.h2 - 0.3, o.h3 - 0.5).normalize();
        }
        premier = Math.min(premier, o.tl); dernier = Math.max(dernier, o.tl); finTout = Math.max(finTout, o.tl + (o.chef ? 0 : TASSE));
        const s = Math.min(1, (tau - o.td) / o.dur);
        hermite(o.dep.p, o.v0, o.fin.p, o.v1, s, o.dur, va);
        qa.slerpQuaternions(o.dep.q, o.fin.q, s).multiply(qb.setFromAxisAngle(o.axe, o.spin * Math.sin(Math.PI * s)));
        vb.lerpVectors(o.dep.s, o.fin.s, s);
        if (!o.chef && tau > o.tl) { const f = Math.max(0, 1 - (tau - o.tl) / TASSE); vb.multiplyScalar(f); va.y -= (1 - f) * 0.15; }
        if (vb.x * vb.y * vb.z > 1e-6) pose(tmpM.compose(va, qa, vb), o.c);
      }
      // les gros morceaux du tas montent du sol, du premier impact à la fin
      if (!c.fin && c.blocs.every(o => o.dep)) c.fin = Math.max(finTout, premier + 0.5, c.blocs.length ? 0 : c.t1);
      if (!c.blocs.length && !c.fin) c.fin = c.t1;
      const a0 = Number.isFinite(premier) ? premier : c.t1 * 0.6, a1 = c.fin || Math.max(a0 + 0.5, dernier + TASSE);
      const f = Math.min(1, Math.max(0, (tau - a0) / Math.max(0.05, a1 - a0)));
      if (f > 0) for (const x of c.cibles) {
        const e = 1 - (1 - f) ** 2;
        vb.set(x.s.x * (0.6 + 0.4 * e), x.s.y * e, x.s.z * (0.6 + 0.4 * e)); va.copy(x.p); va.y -= x.s.y * (1 - e) / 2;
        if (vb.y > 1e-3) pose(tmpM.compose(va, x.q, vb), x.c);
      }
      // la poussière : au premier impact, puis au plus fort de la chute
      const quand = [a0, (a0 + (Number.isFinite(dernier) && dernier > a0 ? dernier : a0 + 0.3)) / 2];
      c.bouffees.forEach((bf, i) => { if (!bf.fait && tau >= quand[i]) { bf.fait = true; opts.poussiere?.(bf.x, sol(bf.x, bf.z) + 0.2, bf.z, bf.vol); } });
    }
    chute.remplir(liste.length / 2, i => { m4.copy(liste[2 * i]); return liste[2 * i + 1]; });
    if (sale) maj();
  }
  maj();
  return {
    racine, maj, tomber, animer,
    regler(s) { style = { ...style, ...s }; maj(); },
    get instances() { return instances; }, get enChute() { return enChute.size; },
    detruire() { terne.dispose(); lueur.dispose(); chute.dispose(); geo.dispose(); matTerne.dispose(); matLueur.dispose(); },
  };
}
