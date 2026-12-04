// Le temps qui passe (Jérôme, v0.8.0) : le soleil (les ombres des soldats et des arbres tournent et s'allongent), le soir et la nuit (un voile de
// terre qui monte), les lumières (lanternes des tranchées, incendies, fusées) qui le trouent. Rien hors de la palette, sauf les fondus du voile
// (CLAUDE.md, palette). Le dessin seulement : tout se lit de l'heure (`horloge`) et de l'état.
import { obscuriteCaprice } from '../caprices.js?v=0.176.15';
import * as SH from './shaders.js?v=0.176.15';
import { ligneY } from '../tranchees.js?v=0.176.15';
import { hash2 } from '../lib/rng.js?v=0.176.15';
import { clairDeLune } from '../data/lune.js?v=0.176.15';
import { SOLEIL, SOLEIL_SAISONS, SOLEIL_COTE, SOLEIL_LEVER, NUAGES } from '../data/soleil.js?v=0.176.15';

// `THREE`, `scene`, `col`, `camera`, `vue`, `surface(x, z)` viennent de creerRendu ; `soleilUniform` (le bout de l'ombre d'un mètre de hauteur, lu aussi par le nuanceur
// des soldats) et `solUniforms` (`uSol`, `uTaille` : la texture du sol, que l'ombre d'un arbre reprend) sont les uniformes partagés ; `ecl` (les éclats : les fusées) et
// `feux` (les incendies) sont lus pour les éclairer ; `bataille()` et `vide()` changent, donc ce sont des fonctions. L'ordre d'ajout à la scène est celui d'avant la découpe.
export function creerTemps({ THREE, scene, col, camera, vue, surface, bataille, vide, soleilUniform, solUniforms, ecl, feux, ECLATS }) {
  // ─── Le temps qui passe (Jérôme, v0.8.0) : le soleil (les ombres tournent et s'allongent), le soir et la nuit
  // (une trame de terre qui monte), les lumières (lanternes des tranchées, incendies, fusées) qui la trouent.
  // Rien hors de la palette : la nuit est une trame de la couleur la plus sombre. ───
  const soleil = soleilUniform.value;      // (partagé avec les ombres des arbres)
  // le bout de l'ombre d'un mètre de hauteur, selon l'heure (0 la nuit)
  // `r` (le labo, « La lumière dans le relief ») : `saisonnier` (le soleil le plus haut de la saison : bas l'hiver, haut l'été), `azimut` (rad : l'arc tourne autour de la vue), `cote` ('gauche' | 'droite' | 'lever-gauche' | 'lever-droite' : le soleil sur un côté de l'écran, voir `SOLEIL_COTE`), `meteo` (un temps couvert éteint le soleil) ; sans lui, le soleil du jeu
  function majSoleil(h, r = null) {
    if (h.phase !== 'jour' || (r?.meteo && NUAGES[h.meteo]?.couvert)) { soleil.set(0, 0); return; }      // (labo : un temps couvert n'a pas d'ombres)
    const t = Math.max(0, Math.min(1, (h.heure + h.minute / 60 - SOLEIL.depart) / (SOLEIL.fin - SOLEIL.depart)));
    const haut = r?.saisonnier ? (SOLEIL_SAISONS[h.saison] ?? SOLEIL.hauteurMax) : SOLEIL.hauteurMax;
    const elev = Math.max(SOLEIL.hauteurMin, haut * Math.sin(Math.PI * t));        // rad : bas le matin et le soir
    const L = Math.min(SOLEIL.ombreMax, 1 / Math.tan(elev));                       // (à 5, l'ombre d'un arbre traversait 45 m de champ)
    let x = -Math.cos(Math.PI * t) * L, z = -Math.sin(Math.PI * t) * L;            // le soleil à l'est, au sud, à l'ouest : l'ombre à l'opposé
    if (r?.cote) {                                                                  // (labo) le soleil sur un côté : l'ombre reste de ce côté de l'écran, un peu tournée vers la caméra, et ne change que de longueur
      const lever = r.cote.startsWith('lever'), gauche = r.cote.endsWith('gauche');
      // fixe : l'ombre reste de son côté ; `lever` : elle va d'un côté à l'autre, en passant à midi vers la caméra
      const phi = lever ? SOLEIL_LEVER.marge + (Math.PI - 2 * SOLEIL_LEVER.marge) * t : SOLEIL_COTE.angle + SOLEIL_COTE.oscillation * (2 * t - 1);
      const a = gauche ? phi : Math.PI - phi;
      x = Math.cos(a) * L; z = Math.sin(a) * L;
    } else if (r?.azimut) { const c = Math.cos(r.azimut), s = Math.sin(r.azimut); [x, z] = [x * c - z * s, x * s + z * c]; }
    soleil.set(x, z);
  }
  // l'obscurité : 0 le jour, la trame monte de 16 h à 18 h, épaisse la nuit, et se lève à l'aube
  function obscurite(h, clair = 0) {
    if (h.phase === 'nuit') return 0.74 - 0.1 * clair;          // le clair de lune (v0.40.0) : jusqu'à un dixième de moins, pleine lune et ciel dégagé
    const hf = h.heure + h.minute / 60;
    if (hf < 7) return 0.4 * (7 - hf);
    if (hf > 16) return Math.min(0.45, 0.45 * (hf - 16) / 2);
    return 0;
  }

  // les ombres des arbres : une bande tramée, du pied vers l'opposé du soleil, aussi longue que l'arbre est haut
  const ARBRES_OMBRES = 2000;
  const aoPos = new Float32Array(ARBRES_OMBRES * 4);
  const aoGeo = new THREE.InstancedBufferGeometry();
  aoGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.4, 0, 0, 0.4, 0, 0, 0.15, 1, 0, -0.4, 0, 0, 0.15, 1, 0, -0.15, 1, 0], 3));
  aoGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(aoPos, 4).setUsage(THREE.DynamicDrawUsage));
  aoGeo.instanceCount = 0;
  const aoMat = new THREE.ShaderMaterial({
    uniforms: { uSoleil: soleilUniform, uSol: solUniforms.uSol, uTaille: solUniforms.uTaille },
    vertexShader: SH.aoMat.v,
    // le sol un ton plus sombre, fondu : dense au pied, presque rien au bout (les branches nues laissent passer le jour)
    fragmentShader: SH.aoMat.f,
    side: THREE.DoubleSide, depthWrite: false, transparent: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const arbresOmbres = new THREE.Mesh(aoGeo, aoMat); arbresOmbres.frustumCulled = false; arbresOmbres.renderOrder = 1;
  scene.add(arbresOmbres);

  // les lanternes : de petites lumières le long des tranchées tenues, le soir et la nuit ; et, à l'arrière, les lampes que portent les hommes (Jérôme,
  // v0.39.0 : « on voit les régiments à l'arrière bouger avec leurs lampes, 1 pour 10 soldats »)
  const LANTERNES = 380, FIXES = 120;
  const lnPos = new Float32Array(LANTERNES * 3), lnGeo = new THREE.BufferGeometry();
  lnGeo.setAttribute('position', new THREE.BufferAttribute(lnPos, 3).setUsage(THREE.DynamicDrawUsage));
  lnGeo.setDrawRange(0, 0);
  const lnMat = new THREE.ShaderMaterial({
    uniforms: { uO: { value: col('o') }, uH: { value: col('h') }, uT: { value: 0 } },
    vertexShader: SH.lnMat.v,
    fragmentShader: SH.lnMat.f,
    depthWrite: false,
  });
  const lanternes = new THREE.Points(lnGeo, lnMat); lanternes.frustumCulled = false; lanternes.renderOrder = 6;
  scene.add(lanternes);
  const lanternesVues = [];
  // Les lampes de l'arrière : un régiment qui n'est pas en 1re ligne (une ligne de rang 2 à 4, ou un ordre en terrain libre derrière la 1re ligne de son
  // camp) a une lampe pour dix hommes, qui va et vient le long de sa place, quelques mètres derrière la ligne, à un pas de promeneur. Tout se lit de
  // l'état et de l'horloge de l'image (aucun tirage, rien de sauvegardé) : un mouvement qui ne change rien à la partie.
  const LAMPES_PAR_HOMME = 10, PAS_LAMPE = [0.7, 1.5];
  function lampesDe(B, reg, temps, sortie) {
    const n = Math.floor(reg.effectif / LAMPES_PAR_HOMME);
    if (!n) return;
    const o = reg.ordre, tr = o.trace, L1 = B.lignes.find(l => l.camp === reg.camp && l.rang === 0);
    if (!L1) return;
    const face = tr ? tr.face : L1.face;
    // en 1re ligne (une ligne de rang 0) ou plus avancé que la 1re ligne de son camp : ce sont les lanternes fixes de la tranchée
    if (tr ? tr.ligne % 10 < 1 : (o.y - L1.y0) * face > -3) return;
    const x0 = tr ? tr.x0 : o.x - 30, x1 = tr ? tr.x1 : o.x + 30, long = Math.max(1, x1 - x0);
    for (let k = 0; k < n && sortie.length < LANTERNES; k++) {
      const h = hash2(reg.id, k, 211), h2 = hash2(reg.id, k, 223), h3 = hash2(reg.id, k, 227);
      const v = PAS_LAMPE[0] + (PAS_LAMPE[1] - PAS_LAMPE[0]) * h2;                  // m/s
      const s = (h + temps * v / long) % 2, u = s > 1 ? 2 - s : s;                  // l'aller-retour le long de sa place
      const x = x0 + u * long, z = (tr ? ligneY(tr, x) : o.y) - face * (tr ? 4 + 6 * h3 : (h3 - 0.5) * 10);
      sortie.push([x, surface(x, z) + 0.9 + 0.07 * Math.abs(Math.sin(temps * 5 + h * 40)), z]);
    }
  }
  // l'allumage des lanternes et des lampes (0 éteintes, 1 pleines) : la nuit, et au crépuscule seulement quand il fait déjà sombre, en fondu. Avant (seuil 0,12 de l'obscurité),
  // elles s'allumaient vers 16 h 30 en plein jour et peignaient de grandes taches claires au sol dès 17 h (vu sur les captures de l'éclairage, v0.134.5)
  const ALLUMAGE = { debut: 0.28, plein: 0.42 };          // l'obscurité où elles s'allument (vers 17 h 15) et où elles sont pleines (vers 17 h 50) ; le matin, elles s'éteignent vers 6 h 20
  const allumage = (d, h) => h.phase === 'nuit' ? 1 : Math.max(0, Math.min(1, (d - ALLUMAGE.debut) / (ALLUMAGE.plein - ALLUMAGE.debut)));
  let allume = 0, eclairs = false;
  function majLanternes(a) {
    const B = bataille();
    lanternesVues.length = 0;
    if (a <= 0 || !B) { lnGeo.setDrawRange(0, 0); return; }
    for (const reg of B.etat.regiments) {
      const t = reg.ordre.trace;
      if (!t || !reg.effectif) continue;
      for (let x = t.x0 + 9; x < t.x1 && lanternesVues.length < FIXES; x += 26) {
        const z = ligneY(t, x) + 0.4 * t.face;
        lanternesVues.push([x, surface(x, z) + 0.9, z]);
      }
    }
    for (const reg of B.etat.regiments) if (reg.effectif) lampesDe(B, reg, lnMat.uniforms.uT.value, lanternesVues);
    lanternesVues.forEach(([x, y, z], k) => { lnPos[k * 3] = x; lnPos[k * 3 + 1] = y; lnPos[k * 3 + 2] = z; });
    lnGeo.attributes.position.needsUpdate = true;
    lnGeo.setDrawRange(0, lanternesVues.length);
  }

  // la nuit : une trame de terre, trouée autour des lumières. Les lumières sont peintes une fois par image dans une
  // petite carte (un quart de la résolution, sur le processeur) : la trame n'y lit qu'une valeur par pixel. (Chercher
  // 32 lumières pour chaque pixel coûtait plus que tout le reste du dessin, en rendu logiciel.)
  const LUMIERES = 192, QUART = 4;       // (v0.39.0 : 64 → 192, les lampes de l'arrière s'ajoutent aux lanternes ; une lumière hors de l'écran ne compte pas)
  let lumW = 1, lumH = 1, lumData = new Uint8Array(1), lumTex = null;
  function preparerLumieres() {
    const w = Math.max(1, Math.ceil(vue.vw / QUART)), h = Math.max(1, Math.ceil(vue.vh / QUART));
    if (lumTex && w === lumW && h === lumH) return;
    lumW = w; lumH = h; lumData = new Uint8Array(w * h);
    lumTex?.dispose();
    lumTex = new THREE.DataTexture(lumData, w, h, THREE.RedFormat, THREE.UnsignedByteType);
    lumTex.magFilter = lumTex.minFilter = THREE.LinearFilter; lumTex.generateMipmaps = false;
    nuitMat.uniforms.uLum.value = lumTex;
  }
  // Le style de la nuit (le labo a comparé ; Jérôme a retenu « voile et halos », v0.9.3) : 0 la trame (celle de la v0.8 : un pixel sur deux de la couleur la plus sombre,
  // aucune couleur de plus), 1 « doux » (la même terre, mais en voile continu : le noir monte sans trame, les lumières le percent
  // en dégradé : des couleurs qui n'existent pas dans la palette), 2 « halos » (comme doux, et la lumière peint en plus une lueur
  // chaude : os et herbe sèche).
  const nuitMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col('t') }, uLueur: { value: col('o') }, uD: { value: 0 }, uMode: { value: 2 }, uLum: { value: null }, uTaille: { value: new THREE.Vector2(640, 400) } },
    vertexShader: SH.nuitMat.v,
    fragmentShader: SH.nuitMat.f,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const nuitPlan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), nuitMat); nuitPlan.frustumCulled = false; nuitPlan.renderOrder = 5.5;
  scene.add(nuitPlan);
  const vEcran = new THREE.Vector3(), vBord = new THREE.Vector3();
  // une lumière (r mètres autour de x, y, z) peinte dans la carte des lumières
  // cachée par le relief : le rayon de la caméra à la lumière passe sous le sol (sauf tout près d'elle, où c'est son propre terrain) ;
  // sans ce test, la lueur d'un feu derrière une crête se peignait à l'écran par-dessus elle (Jérôme, v0.38.1)
  const cp = camera.position;
  function cachee(x, y, z) {
    const dx = x - cp.x, dy = y - cp.y, dz = z - cp.z, L = Math.hypot(dx, dy, dz);
    const n = Math.min(48, Math.ceil(L / 3)), garde = 1 - Math.min(0.5, 6 / L);
    for (let k = 1; k < n; k++) {
      const u = k / n * garde;
      if (cp.y + dy * u < surface(cp.x + dx * u, cp.z + dz * u) + 0.2) return true;
    }
    return false;
  }
  function lumiere(x, y, z, r, force = 1) {
    if (cachee(x, y, z)) return false;
    vEcran.set(x, y, z).project(camera); vBord.set(x + r, y, z).project(camera);
    if (vEcran.z > 1) return false;
    const px = (vEcran.x + 1) / 2 * lumW, py = (vEcran.y + 1) / 2 * lumH;
    const rp = Math.max(1, Math.hypot((vBord.x - vEcran.x) / 2 * lumW, (vBord.y - vEcran.y) / 2 * lumH));
    if (px < -rp || py < -rp || px > lumW + rp || py > lumH + rp) return false;
    const i0 = Math.max(0, Math.floor(px - rp)), i1 = Math.min(lumW - 1, Math.ceil(px + rp));
    const j0 = Math.max(0, Math.floor(py - rp)), j1 = Math.min(lumH - 1, Math.ceil(py + rp));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i + 0.5 - px, j + 0.5 - py) / rp;
      if (d >= 1) continue;
      const v = Math.round(force * (d < 0.35 ? 255 : 255 * (1 - (d - 0.35) / 0.65)));
      if (v > lumData[j * lumW + i]) lumData[j * lumW + i] = v;
    }
    return true;
  }
  function majNuit(h) {
    const B = bataille();
    const d = Math.max(obscurite(h, h.phase === 'nuit' && B ? clairDeLune(h.jour, B.etat.graine, h.meteo) : 0), B ? obscuriteCaprice(B.etat) : 0);      // (l'éclipse, un caprice : v0.163.0)
    nuitMat.uniforms.uD.value = d;
    if (!vide()) nuitPlan.visible = d > 0;
    allume = allumage(d, h);
    majLanternes(allume);
    if (!d) return d;
    preparerLumieres();
    nuitMat.uniforms.uTaille.value.set(vue.vw, vue.vh);
    lumData.fill(0);
    let n = 0;
    // les fusées (elles éclairent large), les incendies, les lanternes
    for (let s = 0; s < ECLATS && n < LUMIERES; s++) if (ecl.sorte[s] === 6 && ecl.age[s] < ecl.vie[s] && lumiere(ecl.x[s], ecl.y[s], ecl.z[s], 45)) n++;
    for (const f of feux) if (n < LUMIERES && lumiere(f.x, surface(f.x, f.z) + f.h, f.z, f.h > 2 ? 16 : 10)) n++;
    for (const [x, y, z] of lanternesVues) if (n < LUMIERES && lumiere(x, y, z, 7, allume)) n++;
    // (v0.134.7, « haut ») l'éclair d'un obus perce aussi la nuit, le temps de l'éclair (un par impact : les éclats d'éclair regroupés par 4 m)
    if (eclairs) { const vus = new Set(); for (let s = 0; s < ECLATS && n < LUMIERES; s++) if (ecl.sorte[s] === 0 && ecl.age[s] < ecl.vie[s]) { const k = `${Math.round(ecl.x[s] / 4)},${Math.round(ecl.z[s] / 4)}`; if (vus.has(k)) continue; vus.add(k); if (lumiere(ecl.x[s], ecl.y[s], ecl.z[s], 20, 1 - ecl.age[s] / ecl.vie[s])) n++; } }
    lumTex.needsUpdate = true;
    return d;
  }

  return {
    majSoleil, majNuit,
    setTemps(t) { lnMat.uniforms.uT.value = t; },                      // le scintillement des lanternes
    // 0 la trame, 1 le voile continu (« doux »), 2 le voile et ses halos (retenu, v0.9.3) : le labo les compare
    setStyleNuit(m) { const k = { trame: 0, doux: 1, halos: 2 }[m] ?? 0; nuitMat.uniforms.uMode.value = k; nuitMat.transparent = k > 0; nuitMat.needsUpdate = true; },
    // le tampon des ombres d'arbres : la végétation le remplit (les arbres qu'on voit), le soleil dit où elles tombent
    get ombres() { return { ARBRES_OMBRES, aoPos, aoGeo, soleil }; },
    get lanternesVues() { return lanternesVues; },                  // les lanternes fixes qu'on voit : [x, y, z] (la couche de lampes cachées par le relief, session 3)
    get allume() { return allume; },
    set eclairs(v) { eclairs = !!v; },                              // (v0.134.7) les éclairs d'obus percent la nuit (« haut »)                                // l'allumage des lanternes (0 à 1) : la couche de lampes du sol le suit
    get arbresOmbresMesh() { return arbresOmbres; },                // l'ombre au sol des arbres : la carte d'ombre la remplace (session 3)
  };
}
