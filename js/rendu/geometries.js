// Les formes du rendu, construites à la main : un soldat (de la boîte à la silhouette), un arbre, un buisson. Pas d'état :
// `THREE` et `col` (une couleur de la palette) viennent de creerRendu ; les soldats prennent aussi leurs attributs d'instance.
import { ARBRES_FEUILLES, ARBRES_COURONNES, ARBRES_VARIANTES, ARBRES_GROSSIER, ARBRES_GRAPPES, ARBRES_TEINTES } from '../data/arbres.js?v=0.176.10';

export function creerGeometries(THREE, col) {
  // les faces d'une boîte qu'on voit d'ici : le dessus, le sud, l'est et l'ouest (jamais le nord ni le dessous)
  // `masque` (v0.68.0, les grades) : les classes (bits 0 à 4, data/grades.js) pour lesquelles la boîte se dessine ; 31 : toutes, le soldat d'avant
  // `bande` (v0.72.0, les blessés) : 0 toujours dessinée ; 1, 2, 3 seulement pour un homme blessé au bras, à la jambe, à la tête (un pansement d'os)
  function boiteVue(out, x0, x1, y0, y1, z0, z1, part, jambe = 0, dessusPart = part, bras = 0, masque = 31, bande = 0) {
    const q = (a, b, c, d, k) => { out.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let n = 0; n < 6; n++) { out.k.push(k); out.j.push(jambe); out.b.push(bras); out.r.push(masque); out.w?.push(bande); } };
    q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], dessusPart);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], part);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], part);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], part);
  }
  // Les pièces des grades (v0.68.0 ; `GRADES` de data/grades.js les nomme) : chacune pose ses boîtes avec le masque des classes qui la portent.
  // `loin` : elle se dessine aussi sur la boîte des zooms 3 (une silhouette) ; `fin` : seulement sur la silhouette complète (6 pixels par mètre et plus).
  // Les signes sombres sont en terre (part 30), le fanion en os (31) ; les pièces de manche suivent le bras (balancier, épaule).
  const PIECES = {
    mat: { loin: true, f: (g, m) => { boiteVue(g, -0.05, 0.05, 1.8, 3.5, -0.05, 0.05, 30, 0, 30, 0, m); boiteVue(g, 0.05, 0.9, 3.2, 3.5, -0.025, 0.025, 31, 0, 31, 0, m); boiteVue(g, 0.05, 0.9, 2.9, 3.2, -0.025, 0.025, 30, 0, 30, 0, m); } },       // le fanion : deux bandes, os sur terre, qui se lisent sur le kaki comme sur le bleu
    kepiSombre: { loin: true, f: (g, m) => { boiteVue(g, -0.21, 0.21, 1.6, 1.78, -0.21, 0.21, 30, 0, 30, 0, m); boiteVue(g, -0.16, 0.16, 1.58, 1.64, 0.2, 0.34, 30, 0, 30, 0, m); } },
    kepiBande: { loin: true, f: (g, m) => { boiteVue(g, -0.2, 0.2, 1.7, 1.82, -0.2, 0.2, 0, 0, 0, 0, m); boiteVue(g, -0.22, 0.22, 1.56, 1.7, -0.22, 0.22, 30, 0, 30, 0, m); boiteVue(g, -0.16, 0.16, 1.54, 1.6, 0.21, 0.34, 30, 0, 30, 0, m); } },
    manteau: { loin: true, f: (g, m) => { boiteVue(g, -0.32, 0.32, 0.25, 0.86, -0.21, 0.21, 0, 0, 0, 0, m); boiteVue(g, -0.33, 0.33, 0.25, 0.36, -0.22, 0.22, 30, 0, 30, 0, m); } },
    jumelles: { f: (g, m) => { boiteVue(g, -0.14, 0.14, 0.98, 1.22, 0.15, 0.3, 7, 0, 7, 0, m); boiteVue(g, -0.12, -0.02, 1.0, 1.12, 0.3, 0.34, 30, 0, 30, 0, m); boiteVue(g, 0.02, 0.12, 1.0, 1.12, 0.3, 0.34, 30, 0, 30, 0, m); boiteVue(g, -0.27, 0.27, 1.3, 1.4, -0.18, 0.18, 7, 0, 7, 0, m); } },
    carte: { f: (g, m) => boiteVue(g, -0.36, -0.2, 0.58, 0.96, -0.18, 0.18, 5, 0, 5, 0, m) },
    pistolet: { f: (g, m) => boiteVue(g, 0.37, 0.43, 0.9, 1.2, -0.04, 0.04, 4, 0, 4, 2, m) },
    galons2: { fin: true, f: (g, m) => { for (let n = 0; n < 2; n++) for (const s of [-1, 1]) boiteVue(g, s < 0 ? -0.365 : 0.225, s < 0 ? -0.225 : 0.365, 0.86 + n * 0.08, 0.91 + n * 0.08, -0.08, 0.08, 30, 0, 30, s, m); } },
    galons3: { fin: true, f: (g, m) => { for (let n = 0; n < 3; n++) for (const s of [-1, 1]) boiteVue(g, s < 0 ? -0.365 : 0.225, s < 0 ? -0.225 : 0.365, 0.86 + n * 0.08, 0.91 + n * 0.08, -0.08, 0.08, 30, 0, 30, s, m); } },
    chevrons1: { fin: true, f: (g, m) => boiteVue(g, -0.365, -0.225, 1.2, 1.26, -0.08, 0.08, 30, 0, 30, -1, m) },
    chevrons2: { fin: true, f: (g, m) => { boiteVue(g, -0.365, -0.225, 1.2, 1.26, -0.08, 0.08, 30, 0, 30, -1, m); boiteVue(g, -0.365, -0.225, 1.1, 1.16, -0.08, 0.08, 30, 0, 30, -1, m); } },
    brassard: { f: (g, m) => boiteVue(g, -0.375, -0.215, 1.1, 1.3, -0.09, 0.09, 30, 0, 30, -1, m) },
    baudrier: { f: (g, m) => boiteVue(g, -0.26, 0.26, 1.04, 1.24, -0.16, 0.16, 30, 0, 30, 0, m) },
    epaulette1: { f: (g, m) => boiteVue(g, -0.29, -0.1, 1.38, 1.47, -0.13, 0.13, 30, 0, 30, 0, m) },
    epaulettes: { f: (g, m) => { boiteVue(g, -0.29, -0.1, 1.38, 1.47, -0.13, 0.13, 30, 0, 30, 0, m); boiteVue(g, 0.1, 0.29, 1.38, 1.47, -0.13, 0.13, 30, 0, 30, 0, m); } },
  };
  const masqueDe = (V, nom) => V.classes.reduce((m, c, k) => m | (c.pieces?.includes(nom) ? 1 << k : 0), 0);
  // les pièces d'une classe d'une variante pour un style (`boite` : les `loin` ; `legere` : sans les `fin` ; sinon toutes) ; les attributs d'instance sont ceux des gradés seuls (position, camp, vitesse, tir, classe)
  function geometrieGrades(style, V, attrsG, classe) {
    const g = { p: [], k: [], j: [], b: [], r: [], w: [] };
    for (const [nom, P] of Object.entries(PIECES)) {
      const m = masqueDe(V, nom);
      if (!(m & (1 << classe)) || (style === 'boite' && !P.loin) || (style === 'legere' && P.fin)) continue;
      P.f(g, m);
    }
    const gi = new THREE.InstancedBufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    gi.setAttribute('aPart', new THREE.Float32BufferAttribute(g.k, 1));
    gi.setAttribute('aJambe', new THREE.Float32BufferAttribute(g.j, 1));
    gi.setAttribute('aBras', new THREE.Float32BufferAttribute(g.b, 1));
    gi.setAttribute('aGr', new THREE.Float32BufferAttribute(g.r, 1));
    gi.setAttribute('aPos', attrsG[0]); gi.setAttribute('aCamp', attrsG[1]); gi.setAttribute('aVit', attrsG[2]);
    if (style !== 'boite') gi.setAttribute('aTir', attrsG[3]);
    gi.setAttribute('aGrade', attrsG[4]); gi.setAttribute('aVar', attrsG[5]); gi.setAttribute('aBless', attrsG[6]);
    gi.instanceCount = 0;
    return gi;
  }
  // `V` : la variante des grades (data/grades.js) ; les classes qui portent l'arme de poing n'ont plus le fusil (`sansFusil`), la baïonnette qui dépasse du rang les trahissait
  function geometrieSoldat(style, attrsI, V = null) {   // attrsI : les attributs d'instance (position, camp, vitesse, tir, [classe]) du rendu
    const g = { p: [], k: [], j: [], b: [], r: [], w: [] };
    const masqueFusil = V ? V.classes.reduce((m, c, k) => m & ~(c.sansFusil ? 1 << k : 0), 31) : 31;
    // l'ombre au sol vers le sud-est (la lumière vient du nord-ouest)
    // (y = 1 : le bout de l'ombre, déplacé par le shader selon le soleil)
    g.p.push(-0.22, 0, 0, 0.22, 0, 0, 0.22, 1, 0, -0.22, 0, 0, 0.22, 1, 0, -0.22, 1, 0); for (let n = 0; n < 6; n++) { g.k.push(1); g.j.push(0); g.b.push(0); g.r.push(31); g.w.push(0); }
    // (v0.27.0, au labo) `equipe` : la silhouette et son équipement (bottes, capote, ceinturon, cartouchières, gourde, mains, couverture roulée, baïonnette ; un casque et une moustache
    // par camp) ; `equipe-marche` : la même, dont les bras balancent à la marche (le nuanceur, `uBalance`). Les parties 7 (le cuir), 8 (les bottes) et 9 (les mains) sont nouvelles ;
    // une partie de 10 à 19 n'est dessinée que pour nous, de 20 à 29 que pour en face (le nuanceur la retire à l'autre camp).
    const eq = style === 'equipe' || style === 'equipe-marche', sil = style === 'silhouette' || eq;
    const membres = style === 'detail' || sil || style === 'marche';
    if (style === 'legere') {
      boiteVue(g, -0.2, 0.2, 0, 0.82, -0.12, 0.12, 3);                                // les jambes, d'un bloc (elles ne marchent pas)
      boiteVue(g, -0.24, 0.24, 0.8, 1.42, -0.15, 0.15, 0);                           // la vareuse
      boiteVue(g, -0.35, -0.24, 0.82, 1.4, -0.07, 0.07, 0, 0, 0, -1);                // les bras
      boiteVue(g, 0.24, 0.35, 0.82, 1.4, -0.07, 0.07, 0, 0, 0, 1);
      boiteVue(g, -0.16, 0.16, 1.4, 1.7, -0.14, 0.14, 6, 0, 2);                      // la tête, son dessus est le casque
      boiteVue(g, 0.37, 0.42, 0.55, 1.95, -0.03, 0.03, 4, 0, 4, 2, masqueFusil);     // le fusil
    } else if (!membres) boiteVue(g, -0.25, 0.25, 0, 1.7, -0.175, 0.175, 0, 0, 2);          // la boîte ; son dessus, le casque
    else if (style !== 'legere') {
      if (eq) {
        boiteVue(g, -0.2, -0.03, 0.12, 0.82, -0.09, 0.09, 3, 1);                     // les bandes molletières
        boiteVue(g, 0.03, 0.2, 0.12, 0.82, -0.09, 0.09, 3, -1);
        boiteVue(g, -0.21, -0.02, 0, 0.12, -0.1, 0.2, 8, 1);                         // les bottes, longues vers l'avant
        boiteVue(g, 0.02, 0.21, 0, 0.12, -0.1, 0.2, 8, -1);
        boiteVue(g, -0.27, 0.27, 0.56, 0.84, -0.17, 0.17, 0);                        // la capote, ses basques rabattues
      } else {
        boiteVue(g, -0.2, -0.03, 0, 0.82, -0.09, 0.09, 3, 1);                        // les jambes
        boiteVue(g, 0.03, 0.2, 0, 0.82, -0.09, 0.09, 3, -1);
      }
      boiteVue(g, -0.24, 0.24, 0.8, 1.42, -0.15, 0.15, 0);                           // la vareuse
      if (eq) {
        boiteVue(g, -0.255, 0.255, 0.77, 0.86, -0.16, 0.16, 7);                      // le ceinturon
        for (const x of [-0.17, -0.02, 0.13]) boiteVue(g, x, x + 0.1, 0.84, 0.97, 0.15, 0.2, 7);   // les cartouchières
        boiteVue(g, -0.3, -0.2, 0.55, 0.82, -0.2, -0.06, 5);                         // la gourde, à la hanche
        boiteVue(g, -0.22, 0.22, 1.35, 1.46, -0.2, 0.2, 5);                          // la couverture roulée, sur l'épaule
        boiteVue(g, -0.09, 0.09, 1.38, 1.43, 0.1, 0.16, 7);                          // le col
      }
      if (sil) {                                                  // les bras : le long du corps, ils se lèvent pour tirer
        boiteVue(g, -0.35, -0.24, 0.82, 1.4, -0.07, 0.07, 0, 0, 0, -1);
        boiteVue(g, 0.24, 0.35, 0.82, 1.4, -0.07, 0.07, 0, 0, 0, 1);
        if (eq) { boiteVue(g, -0.35, -0.24, 0.74, 0.84, -0.06, 0.06, 9, 0, 9, -1); boiteVue(g, 0.24, 0.35, 0.74, 0.84, -0.06, 0.06, 9, 0, 9, 1); }   // les mains, au bout des bras
      }
      boiteVue(g, -0.1, 0.1, 1.4, 1.6, -0.1, 0.1, 6);                                // le visage
      boiteVue(g, -0.16, 0.16, 1.57, 1.7, -0.16, 0.16, 2);                           // le casque, plus large que la tête
      if (eq) {
        boiteVue(g, -0.02, 0.02, 1.7, 1.79, -0.14, 0.14, 12, 0, 12);                 // nous : le cimier du casque Adrian
        boiteVue(g, -0.15, 0.15, 1.6, 1.64, 0.15, 0.22, 12, 0, 12);                  // … et sa visière
        boiteVue(g, -0.07, 0.07, 1.47, 1.51, 0.1, 0.14, 13);                         // … la moustache du poilu
        boiteVue(g, -0.015, 0.015, 1.7, 1.84, -0.015, 0.015, 22, 0, 22);             // en face : la pointe du casque à pointe
        boiteVue(g, -0.15, 0.15, 1.6, 1.64, -0.22, -0.15, 22, 0, 22);                // … et son couvre-nuque
      }
    }
    if (style !== 'legere' && (style === 'fusil' || sil || style === 'marche')) boiteVue(g, sil ? 0.37 : 0.26, sil ? 0.42 : 0.31, 0.55, 1.95, -0.03, 0.03, 4, 0, 4, sil ? 2 : 0, masqueFusil);   // le fusil, en bandoulière ; à l'épaule quand il tire
    if (eq) boiteVue(g, 0.385, 0.405, 1.95, 2.2, -0.012, 0.012, 4, 0, 4, 2, masqueFusil);       // la baïonnette
    if (sil || style === 'marche') boiteVue(g, -0.19, 0.19, 0.95, 1.38, -0.32, -0.15, 5);                       // le sac, dans le dos
    const gi = new THREE.InstancedBufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    gi.setAttribute('aPart', new THREE.Float32BufferAttribute(g.k, 1));
    gi.setAttribute('aJambe', new THREE.Float32BufferAttribute(g.j, 1));
    gi.setAttribute('aBras', new THREE.Float32BufferAttribute(g.b, 1));
    gi.setAttribute('aGr', new THREE.Float32BufferAttribute(g.r, 1));
    if (attrsI[6]) gi.setAttribute('aBless', attrsI[6]);
    gi.setAttribute('aPos', attrsI[0]); gi.setAttribute('aCamp', attrsI[1]); gi.setAttribute('aVit', attrsI[2]);
    if (V && attrsI[4]) gi.setAttribute('aGrade', attrsI[4]);
    if (attrsI[5]) gi.setAttribute('aVar', attrsI[5]);                // la taille et la largeur de chaque homme (v0.69.0) ; absent : le corps couché a son nuanceur
    if ((sil || style === 'legere') && attrsI[3]) gi.setAttribute('aTir', attrsI[3]);   // (la boîte ne tire pas : l'attribut absent vaut 0)
    gi.instanceCount = 0;
    return gi;
  }
  // Les pansements (v0.72.0) : un bandeau d'os au bras gauche, à la cuisse gauche ou autour de la tête, dessiné seulement pour un homme blessé à cet endroit (`aBand` = sa blessure, `aBless`) ; un maillage à part, qui
  // ne porte que les blessés (quelques-uns sur cent : dans le maillage de tous, trois boîtes de plus par homme coûtaient +12 % de dessin au zoom 4). Rien pour la boîte de loin.
  function geometrieBandages(style, attrsB) {
    const g = { p: [], k: [], j: [], b: [], r: [], w: [] };
    if (style === 'legere') {
      boiteVue(g, -0.37, -0.22, 1.0, 1.14, -0.09, 0.09, 34, 0, 34, -1, 31, 1);
      boiteVue(g, -0.21, 0.0, 0.42, 0.58, -0.13, 0.13, 34, 0, 34, 0, 31, 2);
      boiteVue(g, -0.17, 0.17, 1.47, 1.56, -0.15, 0.15, 34, 0, 34, 0, 31, 3);
    } else {
      boiteVue(g, -0.375, -0.225, 1.0, 1.14, -0.09, 0.09, 34, 0, 34, -1, 31, 1);
      boiteVue(g, -0.215, -0.015, 0.42, 0.58, -0.11, 0.11, 34, 1, 34, 0, 31, 2);
      boiteVue(g, -0.17, 0.17, 1.46, 1.55, -0.13, 0.13, 34, 0, 34, 0, 31, 3);
    }
    const gi = new THREE.InstancedBufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    gi.setAttribute('aPart', new THREE.Float32BufferAttribute(g.k, 1));
    gi.setAttribute('aJambe', new THREE.Float32BufferAttribute(g.j, 1));
    gi.setAttribute('aBras', new THREE.Float32BufferAttribute(g.b, 1));
    gi.setAttribute('aGr', new THREE.Float32BufferAttribute(g.r, 1));
    gi.setAttribute('aBand', new THREE.Float32BufferAttribute(g.w, 1));
    gi.setAttribute('aPos', attrsB[0]); gi.setAttribute('aCamp', attrsB[1]); gi.setAttribute('aVit', attrsB[2]); gi.setAttribute('aTir', attrsB[3]);
    gi.setAttribute('aVar', attrsB[4]); gi.setAttribute('aBless', attrsB[5]);
    gi.instanceCount = 0;
    return gi;
  }
  function geometrieArbre(v, abattu, loin = false) {
    const parts = [];
    const boite = (w, h, d, x, y, z, rz = 0, rx = 0) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.translate(0, h / 2, 0); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z);
      parts.push(g);
    };
    if (abattu) { boite(0.6, 1.1, 0.6, 0, 0, 0); boite(0.25, 1.6, 0.25, 0.1, 0.6, 0, 1.1); }
    else {
      const H = 6 + v;
      boite(0.55, H, 0.55, 0, 0, 0);
      // de loin (le sol à plat), le tronc seul : un arbre y fait quelques pixels (tout le champ : ~40 000 triangles de branches)
      for (let k = 0; k < (loin ? 0 : 4); k++) {
        const y = H * (0.45 + k * 0.13), s = k % 2 ? 1 : -1, l = 2.2 - k * 0.35;
        boite(0.22, l, 0.22, 0, y, 0, s * (0.7 + v * 0.1), (k - 1.5) * 0.3);
      }
    }
    const pos = parts.flatMap(g => [...g.attributes.position.array]);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return out;
  }
  function geometrieBuisson(v) {
    const parts = [];
    const boite = (w, h, d, x, z) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, h / 2, z); parts.push(g); };
    boite(1.3 + v * 0.25, 1 + v * 0.2, 1.1, 0, 0);
    boite(0.9, 0.7, 0.8, 0.9, 0.35 - v * 0.25);
    if (v > 0) boite(0.8, 0.6, 0.7, -0.85, -0.3);
    const pos = parts.flatMap(g => [...g.attributes.position.array]);
    const nor = parts.flatMap(g => [...g.attributes.normal.array]);
    const dessus = col('g'), flanc = col('b'), couleurs = [];
    for (let k = 0; k < nor.length; k += 3) { const c = nor[k + 1] > 0.5 ? dessus : flanc; couleurs.push(c.r, c.g, c.b); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
    return out;
  }

  // un buisson d'une forme de `BUISSONS_FORMES` dans les couleurs d'une saison de `BUISSONS_SAISONS` (`n` : quelle teinte de la liste) ; des cubes de fleurs ou de baies sur le dessus
  // `rond` (Jérôme, v0.138.0 : des buissons à la façon des nouveaux arbres) : chaque boîte de la forme devient des boules serrées (la résolution `moyen` des grappes), de tons
  // alternés de la saison ; l'hiver nu (`maigre`), des brindilles qui montent en éventail au lieu de boîtes basses
  function geometrieBuissonVarie(F, P, n = 0, rond = false) {
    const parts = [], teinte = k => k[0] === '#' ? new THREE.Color(k) : col(k), mai = P.maigre ?? 1;
    const boite = (w, h, d, x, y, z, dessus, flanc, rz = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(0, h / 2, 0); if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); g.translate(x, y, z); parts.push([g, dessus, flanc]); };
    const dessus = teinte(P.dessus[n % P.dessus.length]), flanc = teinte(P.flanc[n % P.flanc.length]);
    const tris = [];          // (les boules : des triangles colorés, ajoutés à la fin)
    const enneige = P.dessus[0] === 'o';      // (la neige : des brindilles sombres coiffées de blanc, pas des boules blanches sur le blanc)
    if (rond && (P.maigre || enneige)) {
      F.boites.forEach(([w, h, d, x, z], b) => { const nb = Math.max(3, Math.round((w + d) * 2.5)); for (let q = 0; q < nb; q++) { const a = (q / nb + hash(`b${b},${q}`, 5) * 0.2) * Math.PI * 2, r = (hash(`r${b},${q}`, 6) * 0.5 + 0.2); boite(0.06, h * (0.7 + hash(`h${b},${q}`, 7) * 0.5), 0.06, x + Math.cos(a) * w * 0.25, 0, z + Math.sin(a) * d * 0.25, enneige ? teinte('s') : flanc, enneige ? teinte('s') : flanc, Math.cos(a) * r, -Math.sin(a) * r); }
        if (enneige) for (const t of ellipsoide(w * 0.7, 0.3, 'moyen')) { if (t.p.every(v => v[1] < -0.01)) continue; for (const v of t.p) tris.push(v[0] + x, Math.max(0, v[1]) + h * 0.75, v[2] * (d / w) + z, dessus.r, dessus.g, dessus.b); } });
    } else if (rond) {
      F.boites.forEach(([w, h, d, x, z], b) => {
        const nb = w * d > 1.2 ? 4 : w * d > 0.5 ? 3 : 2;
        for (let q = 0; q < nb; q++) {
          const hq = hash(`b${b},${q}`, 11), a = (q / nb + hq * 0.25) * Math.PI * 2, e = q === 0 ? 0 : 0.28;
          const s = 0.62 + hash(`s${b},${q}`, 12) * 0.22, ox = x + Math.cos(a) * e * w, oz = z + Math.sin(a) * e * d;
          const dq = teinte(P.dessus[(n + b + q) % P.dessus.length]), fq = teinte(P.flanc[(n + b + q) % P.flanc.length]);
          const hb = h * (q === 0 ? 1 : 0.8) * 1.15, wb = w * s * 1.15, k = d / w;
          for (const t of ellipsoide(wb, hb * 2, 'moyen')) {
            if (t.p.every(v => v[1] < -0.01)) continue;
            const c = t.haut ? dq : fq;
            for (const v of t.p) tris.push(v[0] + ox, Math.max(0, v[1]) + 0.02, v[2] * k + oz, c.r, c.g, c.b);
          }
        }
      });
    } else for (const [w, h, d, x, z] of F.boites) boite(w * mai, h * mai, d * mai, x, 0, z, dessus, flanc);
    if (P.fruits && !F.casse) {
      const f = teinte(P.fruits);
      F.boites.forEach(([w, h, d, x, z], b) => { for (let q = 0; q < 3; q++) boite(0.2, 0.2, 0.2, x + (((q * 7 + b * 3) % 5) - 2) * w * 0.15, h * mai, z + (((q * 5 + b * 2) % 5) - 2) * d * 0.15, f, f); });
    }
    const pos = [], couleurs = [];
    for (const [g, dc, fc] of parts) {
      pos.push(...g.attributes.position.array);
      const nor = g.attributes.normal.array;
      for (let k = 0; k < nor.length; k += 3) { const c = nor[k + 1] > 0.5 ? dc : fc; couleurs.push(c.r, c.g, c.b); }
    }
    for (let k = 0; k < tris.length; k += 6) { pos.push(tris[k], tris[k + 1], tris[k + 2]); couleurs.push(tris[k + 3], tris[k + 4], tris[k + 5]); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
    if (F.casse) { out.rotateZ(0.35); out.translate(0, 0.25, 0); }
    return out;
  }

  // ─── Les arbres variés (labo « Des arbres plus variés », v0.52.6) ───
  // Une famille = un tronc (ou deux), des branches, et les points où poussent les touffes de feuilles. Tout est dessiné à la hauteur de base `h` de la famille ;
  // l'instance l'allonge (échelle) selon `v` et le hachage de la position.
  // (un bout de branche, comme `boite` plus bas la tourne : rotateZ puis rotateX, à partir de sa base)
  const bout = (x, y, z, l, rz, rx) => { const c = l * Math.cos(rz); return [x - l * Math.sin(rz), y + c * Math.cos(rx), z + c * Math.sin(rx)]; };
  function formeArbre(id) {
    const troncs = [], pointes = [], neige = [];
    const tronc = (w, h, x, y, z, rz = 0, rx = 0) => { troncs.push({ w, h, x, y, z, rz, rx }); return bout(x, y, z, h, rz, rx); };
    // une branche sur un tronc incliné de `rzT` : sa base est sur le tronc, à la hauteur `y` ; elle part du côté `s` (±1)
    const branche = (w, y, l, rz, rx, rzT = 0) => { const bx = -y * Math.sin(rzT), by = y * Math.cos(rzT); const t = tronc(w, l, bx, by, 0, rz, rx); return t; };
    if (id === 'peuplier') {                                                    // le peuplier d'Italie : un fût haut et droit, des branches courtes qui montent, une colonne de feuilles
      const H = 13; tronc(0.4, H, 0, 0, 0);
      for (let k = 0; k < 8; k++) { const t = branche(0.12, H * (0.2 + k * 0.095), 1.0 - k * 0.06, (k % 2 ? 1 : -1) * 0.3, (k - 3.5) * 0.4); pointes.push([t[0] * 0.5, t[1], t[2] * 0.5, 2.7 - k * 0.12]); }
      pointes.push([0, H + 0.2, 0, 1.7]);
      // l'hiver, sa gerbe : des branches qui montent presque droites le long du fût, de plus en plus courtes vers la cime (la colonne se lit sans feuilles)
      for (let k = 0; k < 12; k++) branche(0.09, H * (0.16 + k * 0.065), 3.2 - k * 0.2, (k % 2 ? 1 : -1) * (0.12 + (k % 3) * 0.04), (k % 4 - 1.5) * 0.12);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 0.7]));
    } else if (id === 'saule') {                                                // le saule têtard : un moignon épais, une tête noueuse, des rejets droits en gerbe
      const H = 2.6; tronc(0.95, H, 0, 0, 0); tronc(1.25, 0.5, 0, H - 0.3, 0);
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const t = tronc(0.1, 1.9 + (k % 3) * 0.3, Math.cos(a) * 0.4, H + 0.1, Math.sin(a) * 0.4, -Math.cos(a) * 0.35, Math.sin(a) * 0.35); if (k % 2 === 0) pointes.push([t[0], t[1] - 0.3, t[2], 1.7]); }
      pointes.push([0, H + 1.4, 0, 2.3]);
      neige.push([0, H + 0.25, 0, 1.3]);
    } else if (id === 'chene') {                                                // le chêne : un fût court et large, trois maîtresses branches qui s'étalent, une couronne large en masses
      const H = 8; tronc(0.85, H * 0.62, 0, 0, 0); tronc(0.55, H * 0.42, 0, H * 0.58, 0, 0.12);
      for (const [y, l, rz, rx, s] of [[0.5, 3.4, 1.05, 0.5, 3.0], [0.55, 3.2, -1.0, -0.4, 3.0], [0.62, 2.9, 0.4, -1.1, 2.7], [0.66, 2.6, -0.3, 1.2, 2.6]]) { const t = branche(0.32, H * y, l, rz, rx); pointes.push([t[0], t[1] + 0.3, t[2], s]); }
      pointes.push([0.4, H + 0.2, 0, 3.4], [-0.6, H * 0.85, 0.5, 3.0]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1.3]));
    } else if (id === 'hetre') {                                                // le hêtre : un fût lisse, une couronne dense et ovale, haute
      const H = 9; tronc(0.6, H, 0, 0, 0);
      for (let k = 0; k < 4; k++) { const t = branche(0.2, H * (0.42 + k * 0.12), 2.3 - k * 0.35, (k % 2 ? 1 : -1) * 0.7, (k - 1.5) * 0.5); pointes.push([t[0], t[1], t[2], 3.0 - k * 0.2]); }
      pointes.push([0, H * 0.72, 0, 3.6], [0, H + 0.4, 0, 2.8]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1.1]));
    } else if (id === 'bouleau') {                                              // le bouleau : un fût mince et clair, un peu penché, des branches fines, un feuillage léger
      const H = 8, r = 0.1; const top = tronc(0.3, H, 0, 0, 0, r);
      for (let k = 0; k < 5; k++) { const t = branche(0.1, H * (0.4 + k * 0.11), 1.6 - k * 0.15, r + (k % 2 ? 0.9 : -0.9), (k - 2) * 0.55, r); pointes.push([t[0], t[1] - 0.2, t[2], 1.6 - k * 0.08]); }
      pointes.push([top[0], top[1], top[2], 1.8]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 0.7]));
    } else if (id === 'droit') {
      const H = 6; tronc(0.55, H, 0, 0, 0);
      for (let k = 0; k < 4; k++) { const t = branche(0.22, H * (0.45 + k * 0.13), 2.2 - k * 0.35, (k % 2 ? 1 : -1) * 0.85, (k - 1.5) * 0.3); pointes.push([t[0], t[1], t[2], 2.1 - k * 0.15]); }
      pointes.push([0, H + 0.4, 0, 2.9], [0, H * 0.82, 0, 2.5]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1]));
    } else if (id === 'penche') {
      const H = 5.5, r = 0.28; const top = tronc(0.5, H, 0, 0, 0, r);
      for (let k = 0; k < 3; k++) { const t = branche(0.2, H * (0.5 + k * 0.13), 2 - k * 0.4, r + (k % 2 ? 0.8 : -0.8), (k - 1) * 0.35, r); pointes.push([t[0], t[1], t[2], 2 - k * 0.2]); }
      pointes.push([top[0], top[1] + 0.3, top[2], 2.7]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1]));
    } else if (id === 'double') {
      const a = tronc(0.45, 6, 0, 0, 0, 0.14), b = tronc(0.4, 5, 0.1, 0, 0, -0.22);
      for (const [rzT, ys, sg] of [[0.14, [0.5, 0.72], 1], [-0.22, [0.55, 0.75], -1]]) for (const [k, f] of ys.entries()) {
        const H = rzT > 0 ? 6 : 5, t = branche(0.18, H * f, 1.7 - k * 0.3, rzT + sg * (0.75 + k * 0.1), k * 0.3 - 0.15, rzT); pointes.push([t[0] + (sg < 0 ? 0.1 : 0), t[1], t[2], 1.7]);
      }
      pointes.push([a[0], a[1] + 0.3, a[2], 2.6], [b[0] + 0.1, b[1] + 0.3, b[2], 2.4]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1]));
    } else if (id === 'mort') {                                                  // brisé par les obus : le sommet cassé, des branches qui pendent
      tronc(0.5, 5, 0, 0, 0); tronc(0.3, 1.4, 0.05, 5, 0, 0.9);                  // l'éclat du sommet
      tronc(0.22, 2.2, 0.2, 4.4, 0, 2.6); tronc(0.18, 1.8, -0.2, 3.2, 0, -2.4, 0.3); tronc(0.2, 1, 0.2, 2.5, 0, 1.2);
      neige.push([0.05, 5.1, 0, 1], [0.6, 4.4, 0, 0.8]);
    } else if (id === 'jeune') {
      const top = tronc(0.28, 3.4, 0, 0, 0);
      for (const [k, [f, l, rz]] of [[0.5, 1, 0.8], [0.7, 0.8, -0.8]].entries()) { const t = branche(0.14, 3.4 * f, l, rz, k * 0.3); pointes.push([t[0], t[1], t[2], 1.3]); }
      pointes.push([top[0], top[1] + 0.2, top[2], 1.9]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 0.8]));
    } else {                                                                    // grand
      const H = 9; tronc(0.85, H, 0, 0, 0);
      for (let k = 0; k < 5; k++) { const t = branche(0.32, H * (0.35 + k * 0.1), 3.4 - k * 0.45, (k % 2 ? 1 : -1) * (0.8 + k * 0.03), (k - 2) * 0.3); pointes.push([t[0], t[1], t[2], 2.9 - k * 0.2]); }
      pointes.push([0, H + 0.5, 0, 4], [0, H * 0.84, 0, 3.6]);
      neige.push(...pointes.map(p => [p[0], p[1], p[2], 1.2]));
    }
    return { troncs, pointes, neige };
  }
  const boiteHaute = (parts, w, h, d, x, y, z, rz = 0, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(0, h / 2, 0); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z);
    parts.push(g);
  };
  const positions = parts => new THREE.Float32BufferAttribute(parts.flatMap(g => [...g.attributes.position.array]), 3);
  // les troncs et les branches de la famille (la couleur de `arbreMat`) ; `forme.longs` : les parties dessinées
  function geometrieTroncs(id) {
    const parts = [];
    for (const t of formeArbre(id).troncs) boiteHaute(parts, t.w, t.h, t.w, t.x, t.y, t.z, t.rz, t.rx);
    const out = new THREE.BufferGeometry(); out.setAttribute('position', positions(parts)); return out;
  }
  // de loin, un tronc d'une hauteur d'un mètre, que l'instance allonge (la même pour toutes les familles : un tronc de quelques pixels)
  function geometrieTroncLoin() {
    const parts = []; boiteHaute(parts, 0.55, 1, 0.55, 0, 0, 0);
    const out = new THREE.BufferGeometry(); out.setAttribute('position', positions(parts)); return out;
  }
  // les feuilles d'une famille pour une saison (`mode` de ARBRES_FEUILLES) : des touffes en couleurs de sommets, ou des coiffes de neige ; `degarni` : seulement une part des touffes.
  // Rend null quand la famille n'a rien à montrer. Le dessous des boîtes n'est jamais dessiné.
  // Une touffe aux angles adoucis (labo « Des angles adoucis ») : la boîte dont les quatre arêtes du dessus et les quatre arêtes verticales sont coupées d'un pan de `c` mètres ; 30 triangles
  // au lieu de 10 (le dessous n'est jamais dessiné). Les pans du dessus prennent la couleur du dessus, ceux des arêtes verticales celle du flanc : aucune couleur de plus.
  // Rend les triangles { p: [x, y, z]..., haut: bool } autour de l'origine.
  function boiteChanfreinee(w, h, d, c) {
    const a = w / 2, b = h / 2, e = d / 2, x = a - c, z = e - c, yh = b - c, tris = [];
    const T = (haut, ...p) => tris.push({ haut, p });
    const Q = (haut, p, q, r, s) => { T(haut, p, q, r); T(haut, p, r, s); };
    Q(true, [-x, b, -z], [-x, b, z], [x, b, z], [x, b, -z]);                          // le dessus
    Q(true, [-x, b, z], [-x, yh, e], [x, yh, e], [x, b, z]);                           // les quatre pans du dessus : sud, nord, est, ouest
    Q(true, [x, b, -z], [x, yh, -e], [-x, yh, -e], [-x, b, -z]);
    Q(true, [x, b, z], [a, yh, z], [a, yh, -z], [x, b, -z]);
    Q(true, [-x, b, -z], [-a, yh, -z], [-a, yh, z], [-x, b, z]);
    T(true, [x, b, z], [x, yh, e], [a, yh, z]); T(true, [-x, b, z], [-a, yh, z], [-x, yh, e]);       // les quatre coins du dessus
    T(true, [x, b, -z], [a, yh, -z], [x, yh, -e]); T(true, [-x, b, -z], [-x, yh, -e], [-a, yh, -z]);
    Q(false, [-x, -b, e], [x, -b, e], [x, yh, e], [-x, yh, e]);                        // les quatre flancs
    Q(false, [x, -b, -e], [-x, -b, -e], [-x, yh, -e], [x, yh, -e]);
    Q(false, [a, -b, z], [a, -b, -z], [a, yh, -z], [a, yh, z]);
    Q(false, [-a, -b, -z], [-a, -b, z], [-a, yh, z], [-a, yh, -z]);
    Q(false, [x, -b, e], [a, -b, z], [a, yh, z], [x, yh, e]);                          // les quatre arêtes verticales
    Q(false, [a, -b, -z], [x, -b, -e], [x, yh, -e], [a, yh, -z]);
    Q(false, [-x, -b, -e], [-a, -b, -z], [-a, yh, -z], [-x, yh, -e]);
    Q(false, [-a, -b, z], [-x, -b, e], [-x, yh, e], [-a, yh, z]);
    return tris;
  }
  // Une touffe ronde (Jérôme, retours du 30 octobre, v0.99.11 : « feuillage ellipsoïdal ») : un demi-ellipsoïde facetté, 6 pans de large, 3 anneaux (de la calotte au flanc, un peu sous l'équateur : le dessous n'est jamais dessiné) ;
  // 42 triangles contre 30 pour la boîte aux angles coupés. Les pans qui regardent vers le haut prennent la couleur du dessus, les autres celle du flanc : aucune couleur de plus.
  const ANNEAUX_FINS = [90, 58, 28, -2, -30], PANS_FINS = 6;
  // `grossier` : les anneaux et les pans de ARBRES_GROSSIER (un arbre de quelques pixels) ; une bande prend la couleur du dessus si elle part au-dessus de l'équateur et n'en descend guère (les mêmes que `r <= 2` des anneaux fins ; grossier : la calotte seule)
  // `grossier` : true (ARBRES_GROSSIER), 'moyen' (une boule des grappes : ARBRES_GRAPPES.moyen) ou false (la touffe fine)
  function ellipsoide(w, h, grossier = false) {
    const RES = grossier === 'moyen' ? ARBRES_GRAPPES.moyen : grossier ? ARBRES_GROSSIER : null;
    const ANNEAUX = RES ? RES.anneaux : ANNEAUX_FINS, PANS = RES ? RES.pans : PANS_FINS;
    const a = w / 2 * (grossier === true ? ARBRES_GROSSIER.elargir : 1), b = h / 2, R = ANNEAUX.map(lat => Array.from({ length: PANS }, (_, k) => { const t = k / PANS * Math.PI * 2, r = lat === 90 ? 0 : a * Math.cos(lat * Math.PI / 180); return [Math.cos(t) * r, Math.sin(lat * Math.PI / 180) * b, Math.sin(t) * r]; })), tris = [];
    for (let k = 0; k < PANS; k++) tris.push({ haut: true, p: [R[0][0], R[1][(k + 1) % PANS], R[1][k]] });                // la calotte (l'anneau 0 est un point)
    for (let r = 1; r + 1 < ANNEAUX.length; r++) for (let k = 0; k < PANS; k++) {                                          // trois bandes : deux triangles par pan ; les deux d'en haut prennent la couleur du dessus
      const A = R[r], Bn = R[r + 1], k1 = (k + 1) % PANS, haut = ANNEAUX[r] > 0 && ANNEAUX[r + 1] > -10;
      tris.push({ haut, p: [A[k], Bn[k], A[k1]] }, { haut, p: [A[k1], Bn[k], Bn[k1]] });
    }
    return tris;
  }
  // Les formes de couronne (Jérôme, 1er novembre : « actuellement, nous n'avons que des sortes de champignons ») : chacune rend les triangles { haut, p } d'une touffe de largeur `w` et de hauteur `h`, dont le pied est à l'origine
  // (le dessous n'est jamais dessiné). `dome` : le demi-ellipsoïde d'avant ; `boule` : presque une sphère ; `galette` : large et plate ; `colonne` : haute et étroite ; `cone` : un sapin de deux étages ;
  // `irregulier` : un dôme dont les sommets sont déplacés par un hachage (jamais deux pareils). Aucune couleur de plus : les pans qui regardent en haut prennent le dessus, les autres le flanc.
  const decaler = (tris, dy) => { for (const t of tris) for (const v of t.p) v[1] += dy; return tris; };
  function cone(w, h, pans, etage) {
    const tris = [], a = w / 2, base = Array.from({ length: pans }, (_, k) => { const t = k / pans * Math.PI * 2 + etage * 0.4; return [Math.cos(t) * a, 0, Math.sin(t) * a]; });
    for (let k = 0; k < pans; k++) tris.push({ haut: k % 2 === 0, p: [[0, h, 0], base[(k + 1) % pans], base[k]] });
    return tris;
  }
  function formeCouronne(nom, w, h, graine, g = false) {
    if (nom === 'boule') return decaler(ellipsoide(w * 1.0, h * 1.9, g), h * 0.175);
    if (nom === 'galette') return decaler(ellipsoide(w * 1.55, h * 0.85, g), -h * 0.09);
    if (nom === 'colonne') return decaler(ellipsoide(w * 0.78, h * 2.7, g), h * 0.375);
    if (nom === 'cone') return decaler([...cone(w * 1.45, h * 1.05, 7, 0), ...decaler(cone(w * 0.95, h * 1.0, 6, 1), h * 0.7)], -h * 0.3);
    if (nom === 'irregulier') {
      const tris = ellipsoide(w * 1.2, h * 1.5, g), cache = new Map();
      const bruit = v => { const k = v.map(c => Math.round(c * 50)).join(','); if (!cache.has(k)) cache.set(k, [1 + (hash(k, graine) - 0.5) * 0.7, (hash(k, graine + 9) - 0.5) * 0.5 * h]); return cache.get(k); };
      for (const t of tris) for (const v of t.p) { const [f, dy] = bruit(v); v[0] *= f; v[2] *= f; if (v[1] > 0.01) v[1] += dy; }
      return decaler(tris, h * 0.075);
    }
    return ellipsoide(w * 1.15, h * 1.25, g);                                          // dome
  }
  const hash = (k, s) => { let x = s | 0; for (let i = 0; i < k.length; i++) x = Math.imul(x ^ k.charCodeAt(i), 0x01000193); x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); return ((x ^ (x >>> 12)) >>> 0) / 4294967296; };
  // `essence` : `{ grappes, teintes }` (labo « Des arbres réalistes ») : les couronnes en grappes, les teintes de l'essence (ARBRES_TEINTES) décalées selon la variante
  function geometrieFeuilles(id, mode, degarni, chanfrein = 0, rond = false, variante = 0, grossier = false, essence = null) {
    const P0 = ARBRES_FEUILLES[mode];
    const T = essence?.teintes && P0 && !P0.neige ? (ARBRES_TEINTES[essence.teintes]?.[mode]?.[id] ?? ARBRES_TEINTES.palette[mode]?.[id]) : null;
    const P = T ? { ...P0, dessus: T.dessus, flanc: T.flanc } : P0;
    const dec = T ? variante * 2 : 0;      // (le départ dans la liste des teintes : deux arbres voisins n'ont pas les mêmes tons)
    if (!P) return null;
    const F = formeArbre(id), pts = P.neige ? F.neige : F.pointes;
    if (!pts.length) return null;
    const garde = degarni ? P.degarni : P.garde, pos = [], coul = [];
    let n = 0;
    pts.forEach((p, k) => {
      if (Math.floor((k + 1) * garde) <= Math.floor(k * garde)) return;
      const s = p[3] * P.taille, w = P.neige ? s * 0.8 : s, h = P.neige ? 0.22 : s * 0.75;
      const teinte = k => k[0] === '#' ? new THREE.Color(k) : col(k);
      const dessus = teinte(P.dessus[(n + dec) % P.dessus.length]), flanc = teinte(P.flanc[(n + dec) % P.flanc.length]);
      if (rond && !P.neige && essence?.grappes && !grossier) {             // la touffe en grappes : n boules serrées, chacune de sa teinte, à des hauteurs un peu différentes
        const formes = ARBRES_COURONNES[id] ?? ['dome'], largeur = ARBRES_VARIANTES.largeur[variante % ARBRES_VARIANTES.largeur.length], G = ARBRES_GRAPPES;
        for (let g = 0; g < G.n; g++) {
          const hg = hash(`g${k},${g}`, variante * 31 + 7), a = (g / G.n + hg * 0.3) * Math.PI * 2, e = g === 0 ? 0.15 : G.ecart;
          const t = G.taille[0] + (G.taille[1] - G.taille[0]) * hash(`t${k},${g}`, variante + 3), ox = Math.cos(a) * e * w * largeur, oz = Math.sin(a) * e * w * largeur, oy = (g === 0 ? 0.3 : (hg - 0.6) * 0.35) * h;
          const dg = teinte(P.dessus[(n + dec + g) % P.dessus.length]), fg = teinte(P.flanc[(n + dec + g) % P.flanc.length]);
          for (const tr of formeCouronne(formes[(k + variante + g) % formes.length], w * largeur * t, h * t, variante * 31 + k * 5 + g, essence.res ?? 'moyen')) {      // (`res` true : les mêmes grappes en boules grossières, le niveau intermédiaire)
            const c = tr.haut ? dg : fg;
            for (const v of tr.p) { pos.push(v[0] + p[0] + ox, v[1] + p[1] + oy, v[2] + p[2] + oz); coul.push(c.r, c.g, c.b); }
          }
        }
        n++; return;
      }
      if (rond && !P.neige) {                                                // la touffe ronde : une forme de la famille, selon la variante de l'arbre
        const formes = ARBRES_COURONNES[id] ?? ['dome'], largeur = ARBRES_VARIANTES.largeur[variante % ARBRES_VARIANTES.largeur.length];
        for (const t of formeCouronne(formes[(k + variante) % formes.length], w * largeur, h, variante * 31 + k, grossier)) {
          const c = t.haut ? dessus : flanc;
          for (const v of t.p) { pos.push(v[0] + p[0], v[1] + p[1], v[2] + p[2]); coul.push(c.r, c.g, c.b); }
        }
        n++; return;
      }
      if (chanfrein > 0 && !P.neige) {                                       // les angles adoucis : un pan d'une part de la touffe (au plus 0,3 m)
        for (const t of boiteChanfreinee(w, h, w, Math.min(0.3, chanfrein * w))) {
          const c = t.haut ? dessus : flanc;
          for (const v of t.p) { pos.push(v[0] + p[0], v[1] + p[1], v[2] + p[2]); coul.push(c.r, c.g, c.b); }
        }
        n++; return;
      }
      const g = new THREE.BoxGeometry(w, h, w).toNonIndexed(); g.translate(p[0], p[1], p[2]);
      const a = g.attributes.position.array, nor = g.attributes.normal.array;
      for (let t = 0; t < a.length; t += 9) {
        if (nor[t + 1] < -0.5) continue;                                    // le dessous
        const c = nor[t + 1] > 0.5 ? dessus : flanc;
        for (let v = 0; v < 3; v++) { pos.push(a[t + v * 3], a[t + v * 3 + 1], a[t + v * 3 + 2]); coul.push(c.r, c.g, c.b); }
      }
      n++;
    });
    if (!pos.length) return null;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(coul, 3));
    return out;
  }
  // un arbre abattu : `longs` (labo) une souche éclatée et un tronc couché, long, au ras du sol, dont l'instance choisit le sens ; sinon celui d'avant
  function geometrieAbattuLong() {
    const parts = [];
    boiteHaute(parts, 0.6, 0.9, 0.6, 0, 0, 0);                                    // la souche
    boiteHaute(parts, 0.18, 0.5, 0.18, 0.14, 0.85, 0, 0.3); boiteHaute(parts, 0.15, 0.36, 0.15, -0.14, 0.85, 0.1, -0.4);        // ses éclats
    parts.push(new THREE.BoxGeometry(0.42, 0.42, 4.6).toNonIndexed().translate(0.05, 0.21, 2.9));                                // le tronc couché
    boiteHaute(parts, 0.14, 0.7, 0.14, 0.05, 0.4, 2.1, 0.5); boiteHaute(parts, 0.12, 0.6, 0.12, 0.05, 0.4, 3.7, -0.6);         // deux branches cassées
    const out = new THREE.BufferGeometry(); out.setAttribute('position', positions(parts)); return out;
  }
  // la souche d'un arbre abattu : un moignon éclaté au pied de l'arbre couché
  function geometrieSouche() {
    const parts = [];
    boiteHaute(parts, 0.6, 0.8, 0.6, 0, 0, 0);
    boiteHaute(parts, 0.18, 0.5, 0.18, 0.14, 0.75, 0, 0.3); boiteHaute(parts, 0.15, 0.36, 0.15, -0.14, 0.75, 0.1, -0.4);
    const out = new THREE.BufferGeometry(); out.setAttribute('position', positions(parts)); return out;
  }
  return { geometrieSouche, boiteVue, geometrieSoldat, geometrieGrades, geometrieBandages, geometrieArbre, geometrieBuisson, geometrieBuissonVarie, geometrieTroncs, geometrieTroncLoin, geometrieFeuilles, geometrieAbattuLong };
}
