/* Le rendu, en three.js (profil pixel-3d-three de game-system). Il lit l'état
   de la bataille et ne le modifie jamais.

   - Caméra : une vraie perspective, à angle étroit (`fov`, 30°), très plongée
     (`tangage`, 54°) : ce qui est loin paraît plus petit, on sent la profondeur
     (Jérôme, v0.3.0 : « les régiments lointains apparaissent plus petits »). Au
     point visé, un mètre = `ppm` pixels (le zoom va par facteurs entiers). On la
     tourne (`yaw`) et l'incline un peu, en douceur ; elle ne sort jamais du
     terrain (borner). Seules les parois tournées vers le sud, le nord, l'est et l'ouest
     peuvent se voir.
   - L'image est calculée en basse résolution puis agrandie d'un facteur entier
     sans lissage (`image-rendering: pixelated`).
   - Palette exacte : la gestion des couleurs de three.js est coupée (three-lib.js),
     les couleurs passent par une texture d'indices (une case = un octet, la
     couleur de apparence.js) lue par le shader dans la palette (10 × 2 : la
     couleur, et celle de la paroi).
   - Le sol : des morceaux de MORCEAU × MORCEAU cases ; le dessus fusionné en
     rectangles de même hauteur, les parois sud fusionnées le long des rangées.
     Un morceau dont le relief a changé est refait, les plus proches du centre
     d'abord, avec un budget de quelques ms par image (la technique paintSome
     de Pierre).
   - Les soldats : instanciés (une boîte et son ombre) ; au zoom 1 et 2, un
     point de 2 × 2 pixels (la couleur du camp sur son ombre).
   - Les corps : un homme couché (instancié) ; au zoom 1 et 2, un pixel. */
import { loadThree } from './three-lib.js?v=0.188.3';
import * as SH from './rendu/shaders.js?v=0.188.3';
import { creerSoldats } from './rendu/soldats.js?v=0.188.3';
import { creerFusilVue } from './rendu/fusil-vue.js?v=0.188.3';
import { creerMitrailleuseVue } from './rendu/mitrailleuse-vue.js?v=0.188.3';
import { creerChars } from './rendu/chars.js?v=0.188.3';
import { creerGenies } from './rendu/genies.js?v=0.188.3';
import { creerLargages } from './rendu/largages.js?v=0.188.3';
import { creerCaprices } from './rendu/caprices.js?v=0.188.3';
import { creerCamp } from './rendu/camp.js?v=0.188.3';
import { creerBatisJeu } from './rendu/batis-jeu.js?v=0.188.3';
import { creerRoutesJeu } from './rendu/routes-jeu.js?v=0.188.3';
import { creerVestigesJeu } from './rendu/vestiges-jeu.js?v=0.188.3';
import { creerAvions } from './rendu/avions.js?v=0.188.3';
import { creerPonts } from './rendu/ponts.js?v=0.188.3';
import { creerCiel, crepuscule } from './rendu/ciel.js?v=0.188.3';
import { creerMeteoLisse, TEMPS_LISSE } from './rendu/meteo-lisse.js?v=0.188.3';
import { creerMeteo } from './rendu/meteo.js?v=0.188.3';
import { creerTroncons } from './rendu/troncons.js?v=0.188.3';
import { BUISSONS_JEU } from './data/buissons.js?v=0.188.3';
import { ARBRES_JEU } from './data/arbres.js?v=0.188.3';
import { MATIERES, GRAIN_VARIANTES, GRAIN_JEU } from './data/grain-sol.js?v=0.188.3';
import { creerVegetation } from './rendu/vegetation.js?v=0.188.3';
import { creerTemps } from './rendu/temps.js?v=0.188.3';
import { creerEclats } from './rendu/eclats.js?v=0.188.3';
import { creerOmbresRelief } from './rendu/ombres-relief.js?v=0.188.3';
import { creerAOSol, soleilDuJeu } from './rendu/ao-sol.js?v=0.188.3';
import { cadrerOmbre } from './lumiere/ombres.js?v=0.188.3';
import { semerOmbres, emballerOmbres, OMBRE_FUMEE } from './rendu/ombre-fumee.js?v=0.188.3';
import { creerLampesSol } from './rendu/lampes-sol.js?v=0.188.3';
import { OMBRES_RELIEF as OMB, NUAGES, NUAGES_VENT } from './data/soleil.js?v=0.188.3';
import { PALETTE, ORDRE, INDICE, ALERTES, COULEURS_BATI } from './palette.js?v=0.188.3';
import { OMBRE, couleursLigne, reglerVerdure } from './apparence.js?v=0.188.3';
import { grilleFaux, dansRiviere } from './rendu/faux-terrain.js?v=0.188.3';
import { creerReperes } from './rendu/reperes.js?v=0.188.3';
import { MORCEAU, hauteurVueQ as hauteurQ, hauteurVueM as hauteurM, etat as etatCase, ETAT } from './terrain.js?v=0.188.3';
import { horloge, secteurDuJeu, rangDe } from './bataille.js?v=0.188.3';
import { GRADES } from './data/grades.js?v=0.188.3';
import { profilFleuve } from './eaux.js?v=0.188.3';
import { ligneY } from './tranchees.js?v=0.188.3';
import { vent as ventDuJour } from './data/meteo.js?v=0.188.3';

export const CAMERA = { yaw: 0.15, tangage: 0.95, fov: 30 };   // au départ : tournée de 9°, plongée de 54°, angle de 30°
// la caméra respire : un balancement très lent, 2° en 23 s (Jérôme, v0.3.1 : variante D du labo retenue)
// les effets du jeu (Jérôme, v0.8.0 : « tout ensemble ») : la gerbe de terre, l'onde, l'obus qui tombe, la fumée qui
// reste, le feu, les fusées éclairantes le soir, les corbeaux au-dessus des morts
export const EFFETS = { gerbe: true, onde: true, chute: true, derive: true, feu: true, fusees: true, corbeaux: true };
export const SOLDAT = 'equipe-marche';            // le style des soldats de près (Jérôme, v0.8.0 : la silhouette complète ; labo : boite, detail, fusil, silhouette, marche)
export const RESPIRATION = 0.035;
export const RESPIRATION_ATTENTE = 5, RESPIRATION_MONTEE = 3, RESPIRATION_RETOUR = 0.5;   // s : le balancement ne reprend qu'après 5 s sans toucher à la caméra (Jérôme, v0.103.0), s'installe en 3 s, s'efface en 0,5 s au premier geste
export const YAW_MAX = 0.6, TANGAGE_MIN = 0.7, TANGAGE_MAX = 1.35;
const TG_CIEL_MIN = 0.02, TG_CIEL_MAX = 1.55;     // la caméra libre : de l'horizon presque au zénith (le sol la relève : `borner`)
const GARDE_SOL = 1.5;                            // m : la caméra libre ne passe jamais plus bas que le sol, moins cette garde
const SOL_Y = 3;                              // m : la hauteur moyenne du sol (le point visé)
export const ZOOMS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];   // pixels (logiques) par mètre (12 et 16 : tout près des hommes, Jérôme v0.9.3 ; 24 : pour distinguer les détails, v0.103.0 ; 32 : le visage d'un homme se lit, v0.114.1)
export const ZOOMS_CADRAGE = 9;                      // les cadrages automatiques (le camp, un secteur) ne vont pas au-delà de 24 px/m : le 32 se prend à la molette
export const ZOOMS_JEU = ZOOMS.length;               // (le labo en ajoute au-delà, puis revient à ce nombre)
const POINTS_JUSQUA = 2;                      // zoom où un soldat n'est plus qu'un point
 const E = 0.03;                               // m : le débord des faces (pas de fente vue de biais)
const MARGE_RELIEF = 30;                     // m : un sol en hauteur, au premier plan, touche le rayon plus près de la caméra que le niveau de la mer (soldats retirés à tort, v0.73.1)
const HAUT_MAX = 40;                         // m : la plus haute surface que le rayon du pointeur cherche (au-dessus, il passe)
const HAUT = 8;                               // m : marge du bas de l'écran, où un sol en hauteur remonte (borner)
const ATTEINTE = 0.15;                        // la part du terrain depuis chaque bord que le point visé atteint toujours (borner)
const SURPLOMB = 0.25;                        // la part de sa taille dont la vue peut dépasser le bord du terrain (borner)
const SOCLE = -8;                             // m : le bas de la coupe du terrain (bord sud)

/* respiration : l'amplitude (rad) du lent balancement de la caméra (0 : immobile). */
export async function creerRendu(canvas, { budgetMs = 4, mesure = false, camera: camDepart = null, respiration = RESPIRATION, soldat: styleSoldat = SOLDAT, cadavre = 'poses', effets = EFFETS, bord = null, arbres = ARBRES_JEU, buissons = BUISSONS_JEU, grades = 'galons' } = {}) {       // (les buissons variés : en jeu depuis la v0.63.0 ; null : ceux d'avant, au labo ; `grades` : le képi et les galons en jeu depuis la v0.69.0, Jérôme ; null : tous pareils, au labo)

  // un mouvement réduit demandé par le système : la caméra ne bouge pas d'elle-même
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) respiration = 0;
  const THREE = await loadThree();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.localClippingEnabled = true;        // les ruines des ponts sont découpées par des plans (rendu/ponts.js)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(new THREE.Color(PALETTE.t), 1);
  const gl = renderer.getContext();
  const scene = new THREE.Scene();

  // ─── La caméra : une perspective à angle étroit ───
  const depart = { ...CAMERA, ...(camDepart || {}) };
  const camera = new THREE.PerspectiveCamera(depart.fov, 1, 1, 1000);
  // yaw, tangage : la caméra vue ; cible : là où elle va (elle y glisse en douceur)
  const vue = { tgMin: null, proche: null, haut: 0, dist: null, portee: 0, garde: null, hors: 0, roulis: 0, secousse: 0, cx: 200, cz: 150, zoom: 2, vw: 320, vh: 200, facteur: 2, fov: depart.fov, yaw: depart.yaw, tangage: depart.tangage, cible: { yaw: depart.yaw, tangage: depart.tangage } };
  // le souffle de la caméra (respiration) s'ajoute à l'angle choisi : yawVu, tangageVu servent au dessin et aux conversions
  let zoomBorne = -1;      // le zoom de la dernière mise aux bornes du point visé (`borner`)
  const souffle = { t: 0, yaw: 0, tangage: 0, calme: 0, force: 0 };      // calme : les secondes sans geste sur la caméra ; force : 0..1, la part du balancement visible
  const yawVu = () => vue.yaw + souffle.yaw, tangageVu = () => vue.tangage + souffle.tangage;
  // la distance de la caméra au point visé : un mètre là-bas = ppm pixels
  // `vue.dist` (m) force la distance (la vue « à la personne », v0.121.0 : la caméra est presque au point visé) ; `vue.haut` (m) monte le point visé au-dessus du niveau moyen du sol (un avion en vol, l'œil d'un équipage) ; `vue.portee` (m) : le plan lointain au moins à cette distance
  const distance = zoom => vue.dist ?? (vue.vh / 2) / (Math.tan(vue.fov * Math.PI / 360) * ZOOMS[zoom]);
  // d'où regarde la caméra, par rapport au point visé (au sud quand yaw = 0, en hauteur)
  const versCamera = (yaw, tg) => [Math.sin(yaw) * Math.cos(tg), Math.sin(tg), Math.cos(yaw) * Math.cos(tg)];
  function projeter() {
    const p = ZOOMS[vue.zoom], D = distance(vue.zoom), o = versCamera(yawVu(), tangageVu());
    camera.fov = vue.fov; camera.aspect = vue.vw / vue.vh;
    camera.near = vue.proche ?? (vue.ciel || vue.libre ? 0.5 : D * 0.15);      // (la caméra libre rase le sol : un plan proche à 14 m coupait le sol du bas de l'écran ; l'écran titre, `cameraLibre`, met `libre` et non `ciel` : son plan proche était à ~28 m, le sol du bas de l'image disparaissait)
    camera.far = Math.max(vue.portee, D * (vue.libre || vue.ciel ? 6 : 5));       // (au ras du sol, la vue porte plus loin ; au-delà, le ciel bas)  v0.36.8 : cette ligne était restée dans le commentaire de la précédente, le plan lointain restait à 1 000 m et coupait le fond du champ, vue basse et dézoomée
    camera.updateProjectionMatrix();
    camera.position.set(vue.cx + o[0] * D, SOL_Y + vue.haut + o[1] * D, vue.cz + o[2] * D);
    camera.lookAt(vue.cx, SOL_Y + vue.haut, vue.cz);
    // le tonneau (`vue.roulis`, rad) et la secousse (`vue.secousse`, rad : un tir, un choc) de la vue verrouillée ; le dessin seulement, l'horloge du navigateur (rien n'est dans la bataille)
    if (vue.roulis || vue.secousse) { const t = performance.now() / 1000, a = vue.secousse; camera.rotateX(a * Math.sin(t * 57)); camera.rotateY(a * Math.sin(t * 43 + 1)); camera.rotateZ(vue.roulis + a * 0.6 * Math.sin(t * 37 + 2)); }
    camera.updateMatrixWorld();
    return { cx: vue.cx, cz: vue.cz, p };
  }

  // ─── La palette : 10 × 2 (la couleur, la couleur de la paroi) ───
  const NP = ORDRE.length;
  const palData = new Uint8Array(NP * 2 * 4);
  const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  ORDRE.forEach((k, i) => {
    palData.set([...rgb(PALETTE[k]), 255], i * 4);
    palData.set([...rgb(PALETTE[OMBRE[k]]), 255], (NP + i) * 4);
  });
  const palTex = new THREE.DataTexture(palData, NP, 2, THREE.RGBAFormat, THREE.UnsignedByteType);
  palTex.magFilter = palTex.minFilter = THREE.NearestFilter; palTex.generateMipmaps = false; palTex.needsUpdate = true;
  const col = k => new THREE.Color(PALETTE[k]);
  // Le bord du terrain (v0.32.0, labo « Le bord de la carte ») : coupé net sur le ciel de brume (null, le jeu), ou se fondant dans une couleur
  // (`ciel` : la couleur du fond, `fondu` : mètres), ou prolongé par un faux terrain qui se perd dans la brume (`faux`)
  const BORDS = { noir: { ciel: 't', fondu: 60 }, brume: { ciel: 'r', fondu: 100 }, papier: { ciel: 'o', fondu: 45 }, faux: { ciel: 'r', fondu: 0, faux: 1 }, 'faux-noir': { ciel: 't', fondu: 0, faux: 1, brume: 't' },
    'faux-ciel': { ciel: 'r', fondu: 0, faux: 1, meteo: 1 },
    // (v0.181.0, labo : le relief et le sol continuent hors de la carte, `rendu/faux-terrain.js` ; et le front des secteurs voisins)
    relief: { ciel: 'r', fondu: 0, faux: 2, meteo: 1 }, front: { ciel: 'r', fondu: 0, faux: 2, meteo: 1, front: 1 } };   // (le jeu, v0.36.7 : le ciel et le bout du champ prennent la couleur du temps qu'il fait, `cielDeMeteo`)
  let leBord = BORDS[bord] || null;
  const cielCoul = () => col(leBord ? leBord.ciel : 'r');
  const cielMeteo = new THREE.Color(), meteoLisse = creerMeteoLisse();      // la météo continue (« Éclairage : haut »)

  // Les ombres du relief (labo « La lumière dans le relief », éteintes dans le jeu) : une case que le soleil ne voit pas prend la couleur de sa paroi dans la texture du sol ; le soleil du labo : saisons, azimut
  let ombresRelief = false, ombresNuages = false, soleilReglage = null, ombreVu = null;
  const ombres = creerOmbresRelief({ hauteurQ });
  let boueSoldats = 0, sangSoldats = 0, varieteSoldats = null, demarchesSoldats = false, reposVivantSoldats = false, eauSol = false, eauTex = null, eauVu = -1, eauDe = null, ombresCarte = false, sombreVu = 0, fum = null, lampesSol = null, ombresSolCachees = false, omRT = null, omCam = null, omInv = null, omInfo = null, aoSol = false, soleilSol = false, abrisSol = false, flaquesSol = false, flaque = 0, aoTex = null, aoAttente = 0, aoSale = false;      // l'ouverture au ciel du relief (éteinte : `rendu.aoSol`) ; sa texture n'est créée qu'au premier besoin (un objet de plus d'emblée décale les tirages d'identifiants de three : les images de référence)
  const ao = creerAOSol({ hauteurQ });
  const soleilCase = { x: 0, z: 0 }, ecriture = { ms: 0, n: 0, rangees: 0, max: 0, maxOmbre: 0 };      // mesure : la réécriture de la texture du sol
  let B = null, T = null, faux = null, fauxU = null, reperesVus = [];
  // Le sol a le même relief à tous les zooms (Jérôme, v0.12.0) ; seuls les petits décors (arbres, buissons, herbe) s'effacent de loin
  const petit = () => ZOOMS[vue.zoom] <= POINTS_JUSQUA;
  let sol = null, solTex = null, solTexFin = null, solDataFin = null, solData = null, solIdx = null, solAttente = 0, morceaux = [], vuLigne = null, gelVu = null, coutRangees = 0;
  /* La texture du sol : une couleur par case (RVBA, déjà prise dans la palette),
     et en dessous, la couleur de la paroi de chaque case : une seule lecture de
     texture par pixel (mesuré : la lecture de l'indice puis de la palette coûtait
     un tiers du rendu logiciel). */
  const solMat = new THREE.ShaderMaterial({
    uniforms: { uSol: { value: null }, uTaille: { value: new THREE.Vector2(1, 1) }, uBord: { value: leBord ? leBord.fondu : 0 }, uBordCoul: { value: leBord ? col(leBord.ciel) : new THREE.Color(0) },
      uKaki: { value: new THREE.Color(0) }, uVert: { value: new THREE.Color(0) }, uGlaise: { value: new THREE.Color(0) }, uDissoudre: { value: 0 },
      uSuivre: { value: 0 }, uVersSoleil: { value: new THREE.Vector2(0, 1) },
      uAO: { value: null }, uAOon: { value: 0 }, uSunOn: { value: 0 }, uAbriOn: { value: 0 }, uFlaque: { value: 0 }, uBoue: { value: 0 }, uMouille: { value: 0 }, uEauCoul: { value: col('e') },
      uEauM: { value: null }, uEauOn: { value: 0 }, uEauT: { value: 0 }, uEauSoleilF: { value: 0 }, uEauHor: { value: col('e') }, uEauHaut: { value: col('e') }, uEauSoleil: { value: new THREE.Vector3(0, 1, 0) }, uEauSoleilCoul: { value: col('o').multiplyScalar(0.8) }, uPluieEau: { value: 0 }, uMatin: { value: 0 }, uMatinT: { value: 0 }, uBrumeSol: { value: col('r').clone() }, uDyn: { value: null }, uDynO: { value: new THREE.Vector4() }, uDynBlanc: { value: col('o').multiplyScalar(0.75).add(col('e').multiplyScalar(0.15)) }, uDynFeu: { value: new THREE.Color(ALERTES.orange).multiplyScalar(0.8).add(col('o').multiplyScalar(0.2)) },
      uFumOmb: { value: null }, uFumO: { value: new THREE.Vector3() }, uFumOn: { value: 0 }, uSoleilF: { value: 1 }, uLamp: { value: null }, uLampOn: { value: 0 }, uLampCoul: { value: col('o').multiplyScalar(0.55).add(col('h').multiplyScalar(0.25)) },
      uCarteOmbre: { value: null }, uLVP: { value: new THREE.Matrix4() }, uOmbOn: { value: 0 }, uOmbPx: { value: new THREE.Vector2(1 / 1024, 0.0003) },      // la carte d'ombre (session 3)
      uGrain: { value: 0 }, uGrainCell: { value: 0.25 }, uGrainBords: { value: 0 }, uPalSol: { value: MATIERES.map(() => new THREE.Vector3()) }, uClairSol: { value: MATIERES.map(() => new THREE.Vector3()) },
      uGrainP: { value: MATIERES.map(m => new THREE.Vector4(m.motte, m.sombre, m.clairs, m.fente)) },      // le grain du sol (data/grain-sol.js ; `grainSol`, `majGrain`)
      uBiseau: { value: 0 }, uNuage: { value: 0 }, uTemps: { value: 0 }, uVent: { value: new THREE.Vector2(NUAGES_VENT[0], NUAGES_VENT[1]) } },      // l'ombre des nuages (labo) : la part du sol couverte (0 : rien), l'horloge de l'image, le vent       // les parois qui suivent le soleil (labo) : 1 et la direction du soleil, vers lui      // (le bord qui se dissout dans le faux terrain : `faireFaux`)
    vertexShader: SH.solMat.v,
    fragmentShader: SH.solMat.f,
    side: THREE.DoubleSide,
  });
  const PAL_RGB = ORDRE.map(k => rgb(PALETTE[k]));
  const PAROI_RGB = ORDRE.map(k => rgb(PALETTE[OMBRE[k]]));
  // la chaussée des routes (v0.182.0, js/routes.js) : quatre couleurs de plus après celles de la palette (la pierre et la terre battue des bâtiments,
  // `COULEURS_BATI`) ; la paroi d'une case de route, un ton plus sombre. Une case creusée (un cratère, une tranchée), dans l'eau ou sous la neige reste ce qu'elle est.
  const IDX_ROUTE = ORDRE.length, ROUTE_RGB = [COULEURS_BATI.pave, COULEURS_BATI.paveSombre, COULEURS_BATI.chemin, COULEURS_BATI.cheminClair];
  for (const h of ROUTE_RGB) { PAL_RGB.push(rgb(h)); PAROI_RGB.push(rgb(h).map(v => Math.round(v * 0.72))); }
  const IDX_EAU = ORDRE.indexOf('e');
  function routesLigne(j, gel) {
    if (!T.route || gel === 2) return;
    for (let i = 0, c = j * T.W; i < T.W; i++, c++) {
      const r = T.route[c];
      if (!r || T.diff[c] !== 0 || T.profond[c] || T.pont[c] || solIdx[c] === IDX_EAU) continue;
      const q = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0;
      solIdx[c] = IDX_ROUTE + (r === 1 ? 0 : 2) + (q % 7 === 0 ? 1 : 0);
    }
  }

  // ─── Un morceau de sol : dessus fusionnés, parois sud ───
  // La finesse du sol (Jérôme, v0.52.2) : 1 = la case de 1 m ; 2 = des cubes de 0,5 m dont la hauteur suit la pente (la hauteur dessinée des quatre cases voisines, mêlée au centre du petit cube, arrondie au quart), sauf à un mur d'un mètre cinquante ou plus (tranchée, falaise) : le petit cube prend alors la hauteur de sa case, le bord reste net
  // Dans le jeu (Jérôme, v0.52.3), `finesseDes` : à partir de combien de pixels par mètre le sol passe au demi-mètre (null : le réglage fixe du labo) ; chaque morceau se souvient de la finesse où il a été fait (`userData.F`)
  // et ne se refait que s'il est dans la vue, les autres attendent qu'on les regarde
  // `finRetard` : les rangées refaites au mètre pendant que la texture fine attendait ; au retour au demi-mètre, seules elles sont réécrites (v0.188.2 : la
  // texture fine entière, 2,2 millions de texels sur un terrain de 860 × 650, coûtait 160 à 210 ms à chaque passage du seuil, à chaque cran de zoom)
  const finRetard = new Set();
  let finesse = 1, finesseDes = null, finPerimee = false, biseau = false, grainSol = GRAIN_JEU;      // `grainSol` : la variante du grain du sol (data/grain-sol.js ; 0 : rien)      // `biseau` (labo « Des angles adoucis ») : un liseré de la couleur du dessus au haut de chaque paroi
  function hauteurFine(I, J) {
    const x = (I + 0.5) / finesse, z = (J + 0.5) / finesse;
    const fx = x - 0.5, fz = z - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const c = (a, b) => hauteurQ(T, Math.max(0, Math.min(T.H - 1, b)) * T.W + Math.max(0, Math.min(T.W - 1, a)));
    const h00 = c(i, j), h10 = c(i + 1, j), h01 = c(i, j + 1), h11 = c(i + 1, j + 1);
    if (Math.max(h00, h10, h01, h11) - Math.min(h00, h10, h01, h11) >= 6) return c(Math.floor(x), Math.floor(z));
    return Math.round((h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz);
  }
  function construireMorceau(mx, my) {
    const i0 = mx * MORCEAU, j0 = my * MORCEAU;
    const i1 = Math.min(T.W, i0 + MORCEAU), j1 = Math.min(T.H, j0 + MORCEAU);
    const F = finesse, w = (i1 - i0) * F, h = (j1 - j0) * F, W2 = T.W * F, H2 = T.H * F, D = 0.25;     // F : cases par mètre (1 : la case de 1 m ; 2 : des cubes de 0,5 m, Jérôme, v0.52.2) ; D : la paroi prend la couleur d'un quart de mètre dans la case au-dessus d'elle, quelle que soit la texture (une case entière ou quatre moitiés : un morceau fait à 1 m peut lire la texture fine)
    const i0s = i0 * F, j0s = j0 * F;
    const pos = [], paroi = [], decal = [], faces = [], mur = [];
    // `face` : 8 le dessus ; 0 sud, 1 nord, 2 est, 3 ouest (+ 4 si la paroi fait un demi-mètre ou plus : elle peut être à l'ombre) ; le nuanceur du sol s'en sert quand les parois suivent le soleil (labo)
    const quad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, p, ox = 0, oz = 0, face = 8, mh = 1e4, mt = 0) => {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
      for (let k = 0; k < 6; k++) { paroi.push(p); decal.push(ox, oz); faces.push(face); mur.push(mh, mt); }       // `mh`, `mt` : le haut d'une paroi et sa hauteur (le liseré de `biseau`) ; un dessus : très haut, rien
    };
    // le dessus : rectangles de même hauteur
    const vu = new Uint8Array(w * h);
    let hq;
    if (F === 1) hq = (i, j) => hauteurQ(T, j * T.W + i);
    else {
      // la hauteur fine de tout le morceau et d'une bordure d'un cube, une seule fois (les rectangles et les parois la relisent cent fois)
      const gw = w + 2, grille = new Int16Array(gw * (h + 2));
      for (let j = 0; j < h + 2; j++) for (let i = 0; i < gw; i++) grille[j * gw + i] = hauteurFine(i0s + i - 1, j0s + j - 1);
      hq = (I, J) => grille[(J - j0s + 1) * gw + (I - i0s + 1)];
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (vu[j * w + i]) continue;
      const z = hq(i0s + i, j0s + j);
      let rw = 1;
      while (i + rw < w && !vu[j * w + i + rw] && hq(i0s + i + rw, j0s + j) === z) rw++;
      let rh = 1;
      grandir: while (j + rh < h) {
        for (let k = 0; k < rw; k++) if (vu[(j + rh) * w + i + k] || hq(i0s + i + k, j0s + j + rh) !== z) break grandir;
        rh++;
      }
      for (let jj = 0; jj < rh; jj++) for (let k = 0; k < rw; k++) vu[(j + jj) * w + i + k] = 1;
      const y = z * 0.25, x0 = (i0s + i) / F, x1 = x0 + rw / F, z0 = (j0s + j) / F, z1 = z0 + rh / F;
      // chaque face déborde de quelques centimètres : vue de biais, deux rectangles qui ne partagent pas
      // leurs sommets laissaient des fentes d'un pixel (le noir du fond)
      quad(x0 - E, y, z0 - E, x0 - E, y, z1 + E, x1 + E, y, z1 + E, x1 + E, y, z0 - E, 0);
    }
    // les parois tournées vers le sud : là où la case est plus haute que sa voisine du sud
    for (let j = 0; j < h; j++) {
      const J = j0s + j, dernier = J === H2 - 1;
      let i = 0;
      while (i < w) {
        const haut = hq(i0s + i, J), bas = dernier ? SOCLE * 4 : hq(i0s + i, J + 1);
        if (haut <= bas) { i++; continue; }
        let k = 1;
        while (i + k < w && hq(i0s + i + k, J) === haut && (dernier ? SOCLE * 4 : hq(i0s + i + k, J + 1)) === bas) k++;
        const x0 = (i0s + i) / F, x1 = x0 + k / F, z = (J + 1) / F, ya = haut * 0.25, yb = bas * 0.25;
        quad(x0 - E, yb - E, z, x1 + E, yb - E, z, x1 + E, ya + E, z, x0 - E, ya + E, z, haut - bas >= 2 ? 1 : 0, 0, -D, haut - bas >= 2 ? 4 : 0, ya, ya - yb);
        i += k;
      }
    }
    // les parois tournées vers le nord (Jérôme, v0.47.1 : « les faces nord ont la teinte de l'eau ») : la caméra libre peut regarder vers le sud ; sans elles, on voyait à travers le sol le fond de la couleur du temps
    for (let j = 0; j < h; j++) {
      const J = j0s + j, premier = J === 0;
      let i = 0;
      while (i < w) {
        const haut = hq(i0s + i, J), bas = premier ? SOCLE * 4 : hq(i0s + i, J - 1);
        if (haut <= bas) { i++; continue; }
        let k = 1;
        while (i + k < w && hq(i0s + i + k, J) === haut && (premier ? SOCLE * 4 : hq(i0s + i + k, J - 1)) === bas) k++;
        const x0 = (i0s + i) / F, x1 = x0 + k / F, ya = haut * 0.25, yb = bas * 0.25, Z = J / F;
        quad(x1 + E, yb - E, Z, x0 - E, yb - E, Z, x0 - E, ya + E, Z, x1 + E, ya + E, Z, haut - bas >= 2 ? 1 : 0, 0, D, 1 + (haut - bas >= 2 ? 4 : 0), ya, ya - yb);
        i += k;
      }
    }
    // les parois tournées vers l'est et l'ouest (vues quand la caméra tourne) ; les bords du champ descendent au socle.
    // L'ouest est éclairé (la lumière vient du nord-ouest) : il garde la couleur du dessus.
    for (let i = 0; i <= w; i++) {
      const I = i0s + i;
      if (I > W2 || (i === w && I !== W2)) continue;
      const hg = I === 0 ? SOCLE * 4 : null, hd = I === W2 ? SOCLE * 4 : null;
      let j = 0;
      while (j < h) {
        const J = j0s + j;
        const g = hg ?? hq(I - 1, J), d = hd ?? hq(I, J);
        if (g === d) { j++; continue; }
        let k = 1;
        while (j + k < h && (hg ?? hq(I - 1, J + k)) === g && (hd ?? hq(I, J + k)) === d) k++;
        const z0 = J / F, z1 = (J + k) / F, X = I / F, ya = Math.max(g, d) * 0.25, yb = Math.min(g, d) * 0.25;
        if (g > d) quad(X, yb - E, z0 - E, X, yb - E, z1 + E, X, ya + E, z1 + E, X, ya + E, z0 - E, g - d >= 2 ? 1 : 0, -D, 0, 2 + (g - d >= 2 ? 4 : 0), ya, ya - yb);   // vers l'est
        else quad(X, yb - E, z1 + E, X, yb - E, z0 - E, X, ya + E, z0 - E, X, ya + E, z1 + E, 0, D, 0, 3 + (d - g >= 2 ? 4 : 0), ya, ya - yb);                          // vers l'ouest
        j += k;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aParoi', new THREE.Float32BufferAttribute(paroi, 1));
    g.setAttribute('aDecal', new THREE.Float32BufferAttribute(decal, 2));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(faces, 1));
    g.setAttribute('aMur', new THREE.Float32BufferAttribute(mur, 2));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(i0 + w / 2, 3, j0 + h / 2), Math.hypot(w, h, 20) / 2);
    return g;
  }

  function reglerFinesse(n) {
    n = n === 2 ? 2 : 1;
    if (n === finesse) return;
    finesse = n;
    if (n === 1) solMat.uniforms.uSol.value = solTex;
    else { solAttente = 0; if (!solTexFin || finRetard.size > T.H / 2) finPerimee = true; }       // (la texture fine n'a pas suivi pendant qu'on était au mètre : on réécrit ses rangées en retard, ou toute si c'est plus simple)
  }
  // la hauteur de la surface dessinée en (x, z) : là où l'on pose soldats et arbres
  function surface(x, z) {
    // sur un tablier, le dessus du tablier (v0.69.0 : `hauteurVueQ` ne le lit pas, le sol dessous reste de l'eau : les hommes, les chars, les arbres se posaient 1 m plus bas, dans la pierre, et un dos d'âne les cachait)
    const cp = Math.max(0, Math.min(T.H - 1, z | 0)) * T.W + Math.max(0, Math.min(T.W - 1, x | 0));
    if (T.pont[cp]) return T.pontH[cp] * 0.25;
    if (finesse === 2) return hauteurFine(Math.max(0, Math.min(T.W * 2 - 1, (x * 2) | 0)), Math.max(0, Math.min(T.H * 2 - 1, (z * 2) | 0))) * 0.25;      // le cube de 0,5 m dessiné sous ce point
    const i = Math.max(0, Math.min(T.W - 1, x | 0)), j = Math.max(0, Math.min(T.H - 1, z | 0));
    return hauteurM(T, j * T.W + i);
  }


  // ce que la caméra ne doit pas traverser : le sol, et hors du terrain le faux terrain en relief (v0.181.1 : il peut monter plus haut que le bord ;
  // +0,5 m : la grille, droite entre ses sommets, peut passer un peu au-dessus du relief tiré)
  function sousCamera(x, z) {
    const h = surface(x, z);
    if (!(leBord?.faux === 2) || !T?.reliefLoin || (x >= 0 && z >= 0 && x < T.W && z < T.H)) return h;
    return Math.max(h, T.reliefLoin(x, z) + 0.5);
  }
  // La hauteur lissée entre les centres des cases voisines : un soldat qui passe d'une marche d'un demi-mètre à l'autre (le bord d'un
  // cratère) glisse au lieu de sauter, et ne scintille plus quand il se tient à cheval sur deux cases (Jérôme, v0.16.0).
  function surfaceLisse(x, z) {
    // (sol fin : entre les centres des cubes de 0,5 m, donc au plus un demi-cube d'écart avec ce qui est dessiné)
    const e = finesse === 2 ? 0.5 : 1, fx = x / e - 0.5, fz = z / e - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const h = (a, b) => surface((a + 0.5) * e, (b + 0.5) * e);
    return (h(i, j) * (1 - tx) + h(i + 1, j) * tx) * (1 - tz) + (h(i, j + 1) * (1 - tx) + h(i + 1, j + 1) * tx) * tz;
  }

  const soldats = creerSoldats({
    THREE, scene, col, solUniforms: solMat.uniforms, styleSoldat, grades: grades ? GRADES[grades] : null, rangDe, cadavre, surface, surfaceLisse, solY: SOL_Y, POINTS_JUSQUA,
    bataille: () => B, vide: () => vide, tirs: () => eclats.tirs(),
  });

  const vegetation = creerVegetation({
    THREE, scene, col, camera, vue, solY: SOL_Y, distance, surface, petit,
    terrain: () => T, vide: () => vide, ombres: () => temps.ombres,
    ppm: () => ZOOMS[vue.zoom], saison: () => (B ? horloge(B) : null), arbres, buissons,     // (les arbres variés ; null : ceux d'avant, au labo)
  });

  const eclats = creerEclats({
    THREE, scene, col, palTex, NP, effets, surface, projeter, vue,
    bataille: () => B, terrain: () => T, vide: () => vide,
    ppm: () => ZOOMS[vue.zoom], echelle: () => (vue.vh / 2) / Math.tan(vue.fov * Math.PI / 360),      // (les mottes en volume dès 3 px/m ; la taille des flammes en perspective)
  });

  const ciel = creerCiel({ THREE, scene, col, camera });
  const meteo = creerMeteo({ THREE, scene, col });

  const temps = creerTemps({
    THREE, scene, col, camera, vue, surface, bataille: () => B, vide: () => vide,
    soleilUniform: soldats.soleilUniform, solUniforms: solMat.uniforms, ecl: eclats.ecl, feux: eclats.feux, ECLATS: eclats.ECLATS,
  });

  // ─── Le vent (Jérôme, v0.84.0) : celui du jour (`vent` de data/meteo.js : une force et un cap tirés de la graine, du jour et du temps), glissé d'un jour à l'autre, avec des rafales ; le dessin seulement.
  // `ms` : le vent en m/s (x, z) ; `nuages`, `ciel` : la dérive accumulée des ombres de nuages (m) et des nuages du ciel, de sorte qu'un changement de vent ne fasse jamais sauter une plaque.
  const VENT_MS = 14, NUAGES_V0 = Math.hypot(NUAGES_VENT[0], NUAGES_VENT[1]);
  const vent = { base: { x: 0, z: 0 }, force: 0, ms: { x: 0, z: 0 }, nuages: { x: 0, z: 0 }, ciel: { x: 0, z: 0 }, nom: 'calme', ventActif: true };
  function majVent(dt, h) {
    let cx = 0, cz = 0;
    if (vent.ventActif && B && h) { const v = ventDuJour(h.meteo, B.etat.graine, h.jour); cx = Math.cos(v.ang) * v.force; cz = Math.sin(v.ang) * v.force; vent.nom = v.nom; }
    const k = 1 - Math.exp(-dt * 0.8);                                   // d'un jour à l'autre le vent tourne et monte en quelques secondes
    vent.base.x += (cx - vent.base.x) * k; vent.base.z += (cz - vent.base.z) * k;
    const f0 = Math.hypot(vent.base.x, vent.base.z);
    // les rafales : trois ondes qui ne tombent jamais juste ensemble, plus fortes quand il y a du vent
    const g = 1 + f0 * (0.32 * Math.sin(tAnim * 0.9) * Math.sin(tAnim * 0.37 + 1) + 0.18 * Math.sin(tAnim * 2.3 + 2));
    vent.force = Math.min(1.2, f0 * g);
    const ux = f0 > 1e-6 ? vent.base.x / f0 : 1, uz = f0 > 1e-6 ? vent.base.z / f0 : 0;
    vent.ms.x = ux * vent.force * VENT_MS; vent.ms.z = uz * vent.force * VENT_MS;
    const vn = NUAGES_V0 * (0.2 + 1.6 * f0) * dt;                         // les nuages vont avec le vent (au calme, ils dérivent à peine)
    vent.nuages.x += ux * vn; vent.nuages.z += uz * vn;
    vent.ciel.x += (ux * f0 * 0.034 + 0.004) * dt; vent.ciel.z += (uz * f0 * 0.034 + 0.0013) * dt;
    vegetation.setVent(ux * vent.force, uz * vent.force); eclats.setVent(vent.ms.x * 0.4, vent.ms.z * 0.4); troncons.setVent(f0, Math.atan2(uz, ux)); camp.setVent(f0, Math.atan2(uz, ux));
  }

  const troncons = creerTroncons({
    THREE, scene, col, surface, projeter, vue, zooms: ZOOMS, bataille: () => B,
    tAnim: () => tAnim, vide: () => vide, survolTroncons: () => survolTroncons, finesse: () => finesse,
  });

  // ─── Brancher une bataille ───
  const ponts = creerPonts({ THREE, scene, bataille: () => B });
  let aretesPonts = false, surligneEngins = false, marquesParc = null;
  const chars = creerChars({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y), fumer: (x, z) => eclats.fumer(x, z), effets: eclats });
  const genies = creerGenies({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y) });
  const largages = creerLargages({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y) });      // les caisses parachutées (v0.162.0)
  const caprices = creerCaprices({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y) });      // le zeppelin, le gaz (v0.163.0)
  const camp = creerCamp({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y) });      // le camp de notre armée, dans la marge arrière (v0.87.0)
  const avions = creerAvions({ THREE, scene, bataille: () => B, hauteur: (x, y) => surfaceLisse(x, y), effets: eclats });
  const batisJeu = creerBatisJeu({ THREE, scene, bataille: () => B, surface: (x, z) => surface(x, z), effets: eclats });      // les bâtiments du champ (4 déc. 2026)
  const routesJeu = creerRoutesJeu({ THREE, scene, bataille: () => B, surface: (x, z) => surface(x, z), ppm: () => ZOOMS[vue.zoom] });      // les routes et les chemins : leurs pavés de près (v0.182.0)
  const vestigesJeu = creerVestigesJeu({ THREE, scene, bataille: () => B, surface: (x, z) => surface(x, z), ppm: () => ZOOMS[vue.zoom] });      // les barbelés rouillés et les tombes d'un vieux secteur (v0.184.0)
  const reperes = creerReperes({ THREE });      // les repères de l'horizon : saucisses, clocher, sucrerie, crassier, au-delà du bord (v0.184.2)
  let verdurePrintemps = false;
  function attacher(bataille) {
    B = bataille; T = B.terrain;
    // l'herbe de l'automne est rousse (Jérôme, v0.59.4 : « plus orangée, marron ») : les deux verts du sol prennent des teintes de feuilles mortes, hors palette (exception déclarée dans CLAUDE.md) ; les autres saisons gardent les verts
    // (v0.135.0) le printemps : la prairie (le plus du sec est vert, `reglerVerdure(3)`) ; les autres saisons rendent le vert du jeu, s'il venait du printemps
    if (B.etat.sol?.saison === 'printemps') { reglerVerdure(3); verdurePrintemps = true; } else if (verdurePrintemps) { reglerVerdure(); verdurePrintemps = false; }
    const roux = (B.etat.sol?.saison ?? 'automne') === 'automne', sombre = h => rgb(h).map(v => Math.round(v * 0.7));
    for (const [k, h] of [['v', '#a86a2c'], ['w', '#8a4c1e']]) { const i = ORDRE.indexOf(k); PAL_RGB[i] = rgb(roux ? h : PALETTE[k]); PAROI_RGB[i] = roux ? sombre(h) : rgb(PALETTE[OMBRE[k]]); }
    // le grain : les couleurs des matières telles que la texture les écrit (l'herbe rousse de l'automne comprise), et leur lettre claire
    MATIERES.forEach((m, k) => { const a = PAL_RGB[ORDRE.indexOf(m.lettre)], c = PAL_RGB[ORDRE.indexOf(m.clair)]; solMat.uniforms.uPalSol.value[k].set(a[0] / 255, a[1] / 255, a[2] / 255); solMat.uniforms.uClairSol.value[k].set(c[0] / 255, c[1] / 255, c[2] / 255); });
    if (finesseDes !== null) { finesse = 1; finPerimee = false; }      // une autre bataille : tout se fait d'abord au mètre, `dessiner` choisit ensuite
    if (sol) { scene.remove(sol); sol.children.forEach(m => m.userData.fin?.dispose()); solTex.dispose(); solTexFin?.dispose(); solTexFin = null; solDataFin = null; finRetard.clear(); finJ0 = Infinity; finJ1 = -1; }
    ombres.attacher(T); ombreVu = new Uint32Array(T.H); ao.attacher(T); if (aoTex) { aoTex.dispose(); aoTex = null; solMat.uniforms.uAO.value = null; }
    solIdx = new Uint8Array(T.W * T.H);
    solData = new Uint8Array(T.W * T.H * 2 * 4);
    solTex = new THREE.DataTexture(solData, T.W, T.H * 2, THREE.RGBAFormat, THREE.UnsignedByteType);
    solTex.magFilter = solTex.minFilter = THREE.NearestFilter; solTex.generateMipmaps = false; solJ0 = Infinity; solJ1 = -1;
    solMat.uniforms.uSol.value = solTex; solMat.uniforms.uTaille.value.set(T.W, T.H);
    vuLigne = new Uint32Array(T.H).fill(0xffffffff); gelVu = null;
    sol = new THREE.Group(); scene.add(sol);
    morceaux = [];
    for (let my = 0; my < T.mh; my++) for (let mx = 0; mx < T.mw; mx++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), solMat);
      m.userData = { mx, my, version: -1 };
      morceaux.push(m); sol.add(m);
    }
    // tout construire tout de suite (le premier écran doit être juste)
    for (const m of morceaux) refaire(m);
    majSol(true);
    soldats.preparer(B);
    vegetation.preparer();
    troncons.viderSacs(); troncons.preparer();
    chars.vider(); ponts.vider(); avions.vider(); genies.vider(); largages.vider(); caprices.vider();
    eclats.reinitialiser();   // (une autre bataille : ses arbres ne brûlent pas encore)
    vue.cx = T.W / 2; vue.cz = T.H * 0.62;
    faireFaux();
  }
  // le faux terrain au-delà du bord (le bord `faux` et `faux-noir`) : un plan immense posé juste sous le sol
  // Les fleuves qui touchent le bord du terrain (v0.47.1 ; v0.51.0 : ils suivent leur vrai tracé) : pour chaque bout, le point où l'axe du fleuve (son trait, plus son écart de méandre : `profilFleuve`) quitte le terrain,
  // sa direction à cet endroit, sa demi-largeur de là (elle varie : on prend celle du dernier mètre dans le terrain), puis une phase, une amplitude et un nombre, tirés du point (un hachage : la même graine donne les mêmes
  // méandres hors carte). Un bout resté dans le terrain, à moins de sa largeur du bord, est prolongé tout droit. Au plus quatre.
  function fleuvesSortants() {
    const out = [];
    if (!B || !T) return out;
    const S = secteurDuJeu(B.etat), m = B.etat.marges, W = T.W, H = T.H, dedans = (x, z) => x >= 0 && z >= 0 && x <= W && z <= H;
    for (const O of S.objets || []) {
      if (O.o !== 'fleuve' || !(O.r > 0)) continue;
      const F = { ...O, x2: O.x2 ?? O.x, y2: O.y2 ?? O.y }, P = profilFleuve(F), L = P.long || 1;
      const axe = s => { const t = s / L, o = P.off(s); return [F.x + (F.x2 - F.x) * t + o * P.nx + m.x, F.y + (F.y2 - F.y) * t + o * P.ny + m.y]; };
      for (let e = 0; e < 2 && out.length < 8; e++) {
        const sens = e ? -1 : 1, s0 = e ? L : 0;           // e = 0 : le début du trait, on avance de 0 vers L ; e = 1 : la fin, on recule
        let s = s0, [px, pz] = axe(s), ex, ez, dx, dz, demi;
        if (!dedans(px, pz)) {
          // le bout est hors du terrain : on rentre jusqu'au premier point dedans, le fleuve quitte le terrain juste avant
          let sIn = -1;
          for (let k = 0; k <= L; k += 1) { const [qx, qz] = axe(s0 + sens * k); if (dedans(qx, qz)) { sIn = s0 + sens * k; break; } }
          if (sIn < 0) continue;
          const [ix, iz] = axe(sIn), [jx, jz] = axe(sIn - sens * 1), d = Math.hypot(jx - ix, jz - iz) || 1;
          ex = ix; ez = iz; dx = (jx - ix) / d; dz = (jz - iz) / d; demi = P.demi(sIn);
        } else {
          const marge = O.r * 1.5 + 3;
          if (!(px < marge || pz < marge || px > W - marge || pz > H - marge)) continue;      // le bout reste au milieu du terrain : un fleuve qui finit
          const [qx, qz] = axe(s0 + sens * 4), d = Math.hypot(px - qx, pz - qz) || 1;
          dx = (px - qx) / d; dz = (pz - qz) / d; demi = P.demi(s0);
          let t = 0; for (let k = 0; k < 4000 && dedans(px + dx * t, pz + dz * t); k++) t += 0.5;
          ex = px + dx * t; ez = pz + dz * t;
        }
        const g = Math.sin(Math.round(ex) * 12.9898 + Math.round(ez) * 78.233) * 43758.5453, u1 = g - Math.floor(g), u2 = (g * 7.31) - Math.floor(g * 7.31);
        out.push(new THREE.Vector4(ex, ez, dx, dz), new THREE.Vector4(demi, u1 * 6.2832, 22 + 30 * u2, u2));
      }
    }
    return out.slice(0, 8);
  }
  // La hauteur du faux terrain : juste sous le sol, mais jamais au-dessus du point le plus bas du bord du champ (Jérôme, v0.66.4 : « une ligne noire dans le lac, au bord de la carte ») : le plan (à 2,85 m) passait
  // au-dessus du fond d'un lac qui touche le bord (1,5 m) ; entre le bord du champ et le plan, le regard passait sous lui et ne voyait que le fond noir : un trait, épais sur le lac. Il suit donc le bord le plus bas
  // (0,4 m de marge : le sol fin arrondit au quart de mètre) ; un bord plus haut ne cache que quelques mètres du plan, derrière lui.
  function hauteurFaux() {
    let bas = SOL_Y - 0.15;
    const W = T.W, H = T.H, lire = (i, j) => hauteurQ(T, j * W + i) * 0.25;
    for (let i = 0; i < W; i++) bas = Math.min(bas, lire(i, 0) - 0.4, lire(i, H - 1) - 0.4);
    for (let j = 0; j < H; j++) bas = Math.min(bas, lire(0, j) - 0.4, lire(W - 1, j) - 0.4);
    return bas;
  }
  function faireFaux() {
    if (faux) { scene.remove(faux); faux.geometry.dispose(); faux.material.dispose(); faux.userData.texL?.dispose(); faux = null; }
    reperes.vider(scene);
    solMat.uniforms.uDissoudre.value = 0;
    if (!leBord?.faux || !T) return;
    // la saison au-delà du bord (v0.54.0) : l'hiver, un champ blanc où la terre perce ; l'été, une herbe jaunie sans verdure ; l'automne, le sol d'avant
    const saison = B?.etat.sol?.saison, [cKaki, cVert, cGlaise] = saison === 'hiver' ? ['r', 'o', 'h'] : saison === 'ete' ? ['h', 'h', 'g'] : ['h', saison === 'automne' || !saison ? '#a86a2c' : 'v', 'g'];
    const cc = k => k[0] === '#' ? new THREE.Color(k) : col(k);       // (l'herbe rousse de l'automne est hors palette : le faux terrain la prend aussi)
    const u = { uKaki: { value: cc(cKaki) }, uVert: { value: cc(cVert) }, uGlaise: { value: cc(cGlaise) }, uBrume: { value: col(leBord.brume || 'r') }, uCentre: { value: new THREE.Vector2(T.W / 2, T.H / 2) }, uDemi: { value: new THREE.Vector2(T.W / 2, T.H / 2) }, uPortee: { value: 500 } };
    fauxU = u; u.uSol = solMat.uniforms.uSol; u.uTaille = solMat.uniforms.uTaille;       // (le même sol : l'eau du bord continue dans le faux terrain)
    for (const k of ['uKaki', 'uVert', 'uGlaise']) solMat.uniforms[k].value.copy(u[k].value);
    solMat.uniforms.uDissoudre.value = 80;                 // m : la largeur sur laquelle le bord du champ se dissout
    u.uEau = { value: col('e') }; u.uClair = { value: col('r') };
    const riv = fleuvesSortants(); u.uNRiv = { value: riv.length / 2 }; u.uRiv = { value: Array.from({ length: 8 }, (_, k) => riv[k] || new THREE.Vector4()) };
    if (leBord.faux === 2) { faireFauxRelief(u, riv); return; }
    faux = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2).translate(T.W / 2, hauteurFaux(), T.H / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SH.fauxMat.v, fragmentShader: SH.fauxMat.f }));
    faux.frustumCulled = false; scene.add(faux);
  }
  // le faux terrain en relief (le bord `relief` et `front`) : une grille qui prolonge le relief de la graine (`T.reliefLoin`), collée sous le bord du champ ;
  // l'eau : un lac ou un fleuve qui touche le bord continue (le niveau de l'eau de la case du bord), les fleuves qui sortent creusent leur lit
  function faireFauxRelief(u, riv) {
    const W = T.W, H = T.H, m = B.etat.marges, S = secteurDuJeu(B.etat);
    const caseBord = (x, z) => Math.min(H - 1, Math.max(0, Math.floor(z))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)));
    const bord = (x, z) => hauteurM(T, caseBord(x, z));
    let bas = Infinity;
    for (let i = 0; i < W; i++) for (const j of [0, H - 1]) if (T.profond[j * W + i]) bas = Math.min(bas, hauteurM(T, j * W + i));
    for (let j = 0; j < H; j++) for (const i of [0, W - 1]) if (T.profond[j * W + i]) bas = Math.min(bas, hauteurM(T, j * W + i));
    const lacs = (S.objets || []).filter(O => O.o === 'lac' && O.r > 0).map(O => [O.x + m.x, O.y + m.y, O.r]);
    const rivs = [];
    for (let k = 0; k < riv.length; k += 2) { const a = riv[k], b = riv[k + 1]; rivs.push([[a.x, a.y, a.z, a.w], [b.x, b.y, b.z, b.w], hauteurM(T, caseBord(a.x - a.z, a.y - a.w))]); }
    const eau = (x, z) => {
      const dx = Math.max(0, -x, x - W), dz = Math.max(0, -z, z - H);
      if (Math.hypot(dx, dz) < 6) { const c = caseBord(x, z); if (T.profond[c]) return hauteurM(T, c); }
      for (const [lx, lz, r] of lacs) if ((x - lx) ** 2 + (z - lz) ** 2 < r * r) return Number.isFinite(bas) ? bas : null;
      for (const [a, b, n] of rivs) if (dansRiviere(a, b, x, z)) return n;
      return null;
    };
    const g = grilleFaux({ W, H, relief: T.reliefLoin, bord, eau });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(g.normales, 3));
    geo.setAttribute('aEau', new THREE.BufferAttribute(g.eau, 1));
    geo.setIndex(new THREE.BufferAttribute(g.index, 1));
    // le front qui continue : chaque ligne de tranchée (B.lignes : nous, eux) suit son propre tracé au-delà du bord (`ligneY`, le même que le creusement :
    // ses ondulations et la courbe du camp) ; le tracé est lu dans une texture, un échantillon tous les 2 m de −1 500 à W + 1 500 m (au-delà, la brume)
    const L8 = (B.lignes || []).slice().sort((p, q) => p.y0 - q.y0).slice(0, 8), PAS = 2, X0 = -1500, NX = Math.ceil((W + 3000) / PAS) + 1;
    const ys = new Float32Array(NX * 8);
    L8.forEach((L, k) => { for (let i = 0; i < NX; i++) ys[k * NX + i] = ligneY(L, X0 + i * PAS); });
    const texL = new THREE.DataTexture(ys, NX, 8, THREE.RedFormat, THREE.FloatType); texL.magFilter = texL.minFilter = THREE.NearestFilter; texL.needsUpdate = true;
    const eux = L8.filter(L => L.camp === 1), nous = L8.filter(L => L.camp === 0);
    u.uFront = { value: leBord.front ? 1 : 0 }; u.uNLignes = { value: L8.length }; u.uLig = { value: texL }; u.uLigX = { value: new THREE.Vector2(X0, (NX - 1) * PAS) };
    u.uNEux = { value: eux.length };
    u.uNoMan = { value: new THREE.Vector2(eux.length ? Math.max(...eux.map(L => L.y0)) : 0, nous.length ? Math.min(...nous.map(L => L.y0)) : 0) };
    u.uTerre = { value: col('t') }; u.uBoue = { value: col('s') };
    faux = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SH.fauxRelief.v, fragmentShader: SH.fauxRelief.f }));
    faux.frustumCulled = false; faux.userData.triangles = g.triangles; faux.userData.texL = texL; scene.add(faux);
    if (B?.etat) reperesVus = reperes.monter(scene, { T, graine: B.etat.graine, eau, brume: u.uBrume });
  }
  // un morceau dépend aussi de ses voisins (les parois au sud, à l'est, à l'ouest) : leurs versions comptent
  function versionAutour(mx, my) {
    let v = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = mx + dx, y = my + dy;
      if (x >= 0 && y >= 0 && x < T.mw && y < T.mh) v += T.versionMorceau[y * T.mw + x] * (dx * 3 + dy * 7 + 11);
    }
    return v;
  }
  function refaire(m) {
    const { mx, my } = m.userData;
    m.userData.fin?.dispose();
    m.userData.fin = construireMorceau(mx, my);
    m.userData.F = finesse;
    m.geometry = m.userData.fin;
    m.userData.version = versionAutour(mx, my);
  }
  // une rangée de la texture du sol, de ses indices (`solIdx`) et de son ombre (`om`) : le dessus, puis la paroi
  let solJ0 = Infinity, solJ1 = -1;      // les rangées de `solTex` réécrites depuis son dernier envoi (`envoyerSol`)
  function ecrireRangee(j, om) {
    const W = T.W, bas = W * T.H * 4;
    if (j < solJ0) solJ0 = j; if (j > solJ1) solJ1 = j;
    for (let i = 0, c = j * W; i < W; i++, c++) {
      const a = om[c] ? PAROI_RGB[solIdx[c]] : PAL_RGB[solIdx[c]], b = T.profond[c] ? a : PAROI_RGB[solIdx[c]], o = c * 4;      // la paroi d'une eau est de l'eau (v0.47.1) ; à l'ombre du relief, le dessus prend la couleur de la paroi
      const marche = j < T.H - 1 && hauteurQ(T, c) - hauteurQ(T, c + W) >= 4;     // l'alpha dit : une marche d'un mètre au sud
      solData[o] = a[0]; solData[o + 1] = a[1]; solData[o + 2] = a[2]; solData[o + 3] = marche ? 0 : 255;
      solData[bas + o] = b[0]; solData[bas + o + 1] = b[1]; solData[bas + o + 2] = b[2]; solData[bas + o + 3] = 255;
    }
  }
  // Les ombres du relief changent des rangées sans que la couleur du terrain change : on ne repeint que celles qu'on voit (les plus proches du centre d'abord), peu à la fois (le budget
  // de `OMBRES_RELIEF`), sans refaire les couleurs ; la texture n'est envoyée qu'un peu plus tard, comme celle de l'eau. Les rangées hors de la vue attendent qu'on les regarde.
  let solSale = false, solAttenteOmbre = 0, msParRangee = 0.3;
  function majOmbresSol(dt) {
    solAttenteOmbre -= dt;
    const omV = ombres.versions, [, , z0, z1] = zoneVue();
    const j0 = Math.max(0, Math.floor(z0)), j1 = Math.min(T.H - 1, Math.ceil(z1)), sales = [];
    for (let j = j0; j <= j1; j++) if (ombreVu[j] !== omV[j]) sales.push(j);
    if (sales.length && !finPerimee) {
      const t0 = performance.now(), cz = vue.cz;
      sales.sort((a, b) => Math.abs(a - cz) - Math.abs(b - cz));
      const lot = sales.slice(0, Math.max(4, Math.floor(OMB.budgetEcritureMs / msParRangee)));
      const fin = finesse === 2 && solTexFin, om = ombres.masque, W = T.W;
      let cases = 0;
      for (const j of lot) {
        const n = ombres.ligneA(j), ch = ombres.changees;      // seules les cases dont l'ombre a changé sont repeintes
        for (let k = 0; k < n; k++) {
          const i = ch[k], c = j * W + i, a = om[c] ? PAROI_RGB[solIdx[c]] : PAL_RGB[solIdx[c]], o = c * 4;
          solData[o] = a[0]; solData[o + 1] = a[1]; solData[o + 2] = a[2];
          if (fin) texelsFin(i, j, true);
        }
        cases += n; ombreVu[j] = omV[j]; if (!fin && solTexFin) finRetard.add(j); if (n) { if (j < solJ0) solJ0 = j; if (j > solJ1) solJ1 = j; }
      }
      if (cases) solSale = true;
      msParRangee += ((performance.now() - t0) / lot.length - msParRangee) * 0.3;
      { const d = performance.now() - t0; ecriture.ms += d; ecriture.n++; ecriture.rangees += lot.length; if (d > ecriture.maxOmbre) ecriture.maxOmbre = d; }
    }
    if (solSale && solAttenteOmbre <= 0) { envoyerSol(); if (finesse === 2 && solTexFin) envoyerFin(); solSale = false; solAttenteOmbre = 0.25; }
  }
  // la brume du matin (v0.134.7) : sa force selon le temps (0 à 1), l'heure où elle commence à se lever, où elle a disparu, où elle remonte le soir, et sa force du soir
  const BRUME_MATIN = { matin: [6.6, 9.5, 16.5], soir: 0.45, temps: { pluie: 0.7, brouillard: 1, sec: 0.55, beau: 0.6, gel: 0.75, couvert: 0.6, canicule: 0.1, neige: 0.3, tempete: 0.3 } };
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // le masque de l'eau (le nuanceur du sol, `eau`) : 255 l'eau profonde (lacs, fleuves, sous un pont), 150 l'eau peu profonde (une case en eau : marécage, trou inondé, la nappe dans un creux), 0 ailleurs
  let eauSale = false;
  const masqueEau = (c, gel) => T.profond[c] || T.pontEau[c] ? 255 : etatCase(T, c, B.R, gel) === ETAT.EAU ? 150 : 0;
  // la texture du sol : les rangées dont la couleur a changé
  function majSol(tout = false, dt = 0) {
    const h = horloge(B), gel = h.enneige ? 2 : h.gel ? 1 : 0;       // 2 : la neige blanchit le sol (apparence.js)
    if (gel !== gelVu) { tout = true; gelVu = gel; }
    const sv = soldats.soleilUniform.value; soleilCase.x = sv.x; soleilCase.z = sv.y;
    ombres.maj(ombresRelief && !soleilSol, soleilCase, dt);
    const soleilLà = soleilSol && Math.hypot(soleilCase.x, soleilCase.z) > 0.05;      // la nuit et le ciel couvert : pas de soleil, pas d'ombre
    if (aoSol || soleilSol || abrisSol || flaquesSol) {                                                     // l'ouverture au ciel : par rangées dans un budget, la texture renvoyée au plus toutes les 0,25 s
      if (!aoTex) { aoTex = new THREE.DataTexture(ao.tex, ao.largeur, ao.hauteur, THREE.RGBAFormat, THREE.UnsignedByteType); aoTex.magFilter = aoTex.minFilter = THREE.LinearFilter; aoTex.generateMipmaps = false; aoTex.needsUpdate = true; solMat.uniforms.uAO.value = aoTex; }
      aoAttente -= dt; if (ao.maj(aoSol, soleilSol, soleilCase, undefined, abrisSol, flaquesSol)) aoSale = true;
      if (aoSale && aoAttente <= 0) { aoTex.needsUpdate = true; aoAttente = 0.25; aoSale = false; }
    }
    solMat.uniforms.uAOon.value = aoSol && aoTex ? 1 : 0; solMat.uniforms.uSunOn.value = soleilLà && aoTex ? 1 : 0; solMat.uniforms.uAbriOn.value = abrisSol && aoTex ? 1 : 0;
    { const cible = h.meteo === 'pluie' ? 0.85 : h.meteo === 'brouillard' ? 0.3 : 0; flaque += (cible - flaque) * Math.min(1, dt * 0.25); solMat.uniforms.uFlaque.value = flaquesSol && aoTex && !h.enneige && !h.gel ? flaque : 0; const boueF = typeof boueSoldats === 'object' ? Math.min(boueSoldats.max, boueSoldats.depart + boueSoldats.parJour * ((h.jour ?? 1) - 1)) : boueSoldats; solMat.uniforms.uBoue.value = boueF; solMat.uniforms.uMouille.value = boueF > 0 ? Math.min(1, flaque / 0.85) : 0; }      // les flaques montent sous la pluie, s'étalent lentement ; pas sur la neige ni le gel
    { // (v0.134.7, « haut ») la brume du matin au ras du sol (BRUME_MATIN) : épaisse à l'aube, dissipée vers 9 h 30, un voile qui remonte le soir ; selon le temps ; pas sur la neige
      const hf = h.heure + h.minute / 60, B0 = BRUME_MATIN, f = (B0.temps[h.meteo] ?? 0.5) * (h.phase === 'jour' ? Math.max(1 - lisse(B0.matin[0], B0.matin[1], hf), B0.soir * lisse(B0.matin[2], 18, hf)) : 0);
      solMat.uniforms.uMatin.value = ombresCarte && aoTex && !h.enneige ? f : 0; solMat.uniforms.uMatinT.value = tAnim;
      solMat.uniforms.uBrumeSol.value.copy(col('r')).lerp(ciel.couleurs().hor, 0.35);
    }
    { // l'eau du labo lumière (« moyen » et « haut ») : le masque des cases d'eau profonde (refait quand un pont tombe), le ciel et le soleil à refléter ; gelée ou enneigée, l'eau ne reflète rien
      const U = solMat.uniforms;
      if (eauSol && T && !h.enneige && !h.gel) {
        if (!eauTex || eauTex.image.width !== T.W || eauTex.image.height !== T.H) { eauTex?.dispose(); eauTex = new THREE.DataTexture(new Uint8Array(T.W * T.H), T.W, T.H, THREE.RedFormat, THREE.UnsignedByteType); eauTex.magFilter = eauTex.minFilter = THREE.NearestFilter; eauTex.generateMipmaps = false; eauVu = -1; }
        if (eauVu !== T.versionPonts || eauDe !== T) { eauDe = T;      // (v0.134.6) refait aussi pour un AUTRE terrain : le masque du décor de l'écran titre restait celui de la bataille (même taille, ponts à la version 0) et ses lacs ne reflétaient rien
          const d = eauTex.image.data; for (let c = 0; c < d.length; c++) d[c] = masqueEau(c, gel); eauTex.needsUpdate = true; eauVu = T.versionPonts; }
        U.uPluieEau.value = flaquesSol ? Math.min(1, flaque / 0.85) * (h.meteo === 'pluie' ? 1 : 0) : 0;      // (v0.134.7) les gouttes sur l'eau, qui viennent avec la pluie
        const cc = ciel.couleurs(), sv = soldats.soleilUniform.value, n = Math.hypot(sv.x, sv.y);
        U.uEauM.value = eauTex; U.uEauOn.value = 1; U.uEauT.value = tAnim; U.uEauHor.value = cc.hor; U.uEauHaut.value = cc.haut;
        if (n > 0.05) { const d = soleilDuJeu(sv.x, sv.y).dir; U.uEauSoleil.value.set(d[0], d[1], d[2]); U.uEauSoleilF.value = ombresCarte ? meteoLisse.etat.soleil : (TEMPS_LISSE[h.meteo] || TEMPS_LISSE.sec).soleil; } else U.uEauSoleilF.value = 0;
      } else U.uEauOn.value = 0;
    }
    const om = ombres.masque, omV = ombres.versions;
    if (!tout) majOmbresSol(dt);
    // l'eau change quelques rangées à chaque pas : on n'envoie la texture qu'un peu plus tard
    solAttente -= dt;
    if (!tout && solAttente > 0) return;
    solAttente = 0.25;
    const tEcr = performance.now();
    let n = 0;
    const changees = [];
    for (let j = 0; j < T.H; j++) {
      // une rangée dépend aussi de sa voisine du sud (la marche entre elles)
      if (!tout && vuLigne[j] === T.versionLigne[j] && (j === T.H - 1 || vuLigne[j + 1] === T.versionLigne[j + 1])) continue;
      couleursLigne(T, j, B.R, gel, solIdx); routesLigne(j, gel);
      if (eauTex && eauDe === T) { const d = eauTex.image.data; for (let c = j * T.W, f = c + T.W; c < f; c++) d[c] = masqueEau(c, gel); eauSale = true; }      // (v0.134.7) l'eau peu profonde monte et baisse avec la rangée
      ombres.ligneA(j);
      ecrireRangee(j, om);
      vuLigne[j] = T.versionLigne[j]; ombreVu[j] = omV[j]; n++; changees.push(j); if (finesse !== 2 && solTexFin) finRetard.add(j);
    }
    if (n) envoyerSol();
    if (eauSale && eauTex) { eauTex.needsUpdate = true; eauSale = false; }
    if (finesse === 2 && (n || !solTexFin || finPerimee || finRetard.size)) { ecrireFin(finRetard.size ? [...changees, ...finRetard] : changees, !solTexFin || finPerimee); finPerimee = false; finRetard.clear(); }
    coutRangees = n;
    if (n) { const d = performance.now() - tEcr; ecriture.ms += d; ecriture.n++; ecriture.rangees += n; if (d > ecriture.max) ecriture.max = d; }
  }
  // les quatre texels fins d'une case (i, j), de la texture des indices `solIdx` et de l'ombre du relief ; `dessusSeul` : le dessus seulement (l'ombre a changé, pas la paroi)
  const hach = (a, b) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0;
  // La bande de rangées (de 1 m) réécrites depuis le dernier envoi : seule elle part à la carte graphique (`envoyerFin`, v0.188.3). La texture fine fait
  // 1 720 × 2 600 texels (18 Mo) sur un terrain de 860 × 650 ; three.js la renvoyait entière à chaque ombre ou cratère, plusieurs fois par seconde
  // dès 4 px/m : de près, l'image ramait sur une vraie carte graphique (Jérôme, MacBook Pro 2023 : « quand on zoome, l'app se met à ramer »).
  // La texture au mètre (`solTex`, `solJ0..solJ1`) suit le même chemin.
  let finJ0 = Infinity, finJ1 = -1;
  // les rangées j0..j1 (de 1 m) d'une texture de sol en deux moitiés (le dessus, puis les parois), `k` texels par mètre
  function envoyerBande(tex, data, k, j0, j1) {
    const p = renderer.properties.get(tex), gl = renderer.getContext();
    if (!p.__webglTexture || p.__version !== tex.version) { tex.needsUpdate = true; return; }      // pas encore envoyée, ou un envoi entier attend : three.js s'en charge
    const W = T.W * k, H = T.H * k, y0 = j0 * k, h = (j1 - j0 + 1) * k;
    renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    if (gl.UNPACK_ROW_LENGTH) { gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); }
    for (const base of [0, H]) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, base + y0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, data.subarray((base + y0) * W * 4, (base + y0 + h) * W * 4));
  }
  function envoyerFin() {
    if (finJ1 >= 0 && solTexFin) envoyerBande(solTexFin, solDataFin, 2, finJ0, finJ1);
    finJ0 = Infinity; finJ1 = -1;
  }
  function envoyerSol() {
    if (solJ1 >= 0 && solTex) envoyerBande(solTex, solData, 1, solJ0, solJ1);
    solJ0 = Infinity; solJ1 = -1;
  }
  function texelsFin(i, j, dessusSeul) {
    const W = T.W, H = T.H, W2 = W * 2, bas = W2 * H * 2 * 4;
    if (j < finJ0) finJ0 = j; if (j > finJ1) finJ1 = j;
    const c = j * W + i, own = solIdx[c], hq = hauteurQ(T, c);
    for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
      let k = own;
      if (!T.profond[c]) {
        const h = (hach(i * 2 + sx, j * 2 + sy) % 1000) / 1000;
        const ni = i + (sx ? 1 : -1), nj = j + (sy ? 1 : -1);
        if (h < 0.3 && ni >= 0 && ni < W) { const n = j * W + ni; if (!T.profond[n] && hauteurQ(T, n) === hq) k = solIdx[n]; }
        else if (h < 0.6 && nj >= 0 && nj < H) { const n = nj * W + i; if (!T.profond[n] && hauteurQ(T, n) === hq) k = solIdx[n]; }
      }
      const a = ombres.masque[c] ? PAROI_RGB[k] : PAL_RGB[k];
      const o = ((j * 2 + sy) * W2 + i * 2 + sx) * 4;
      solDataFin[o] = a[0]; solDataFin[o + 1] = a[1]; solDataFin[o + 2] = a[2]; solDataFin[o + 3] = 255;
      if (dessusSeul) continue;
      const b = T.profond[c] ? PAL_RGB[k] : PAROI_RGB[k];
      solDataFin[bas + o] = b[0]; solDataFin[bas + o + 1] = b[1]; solDataFin[bas + o + 2] = b[2]; solDataFin[bas + o + 3] = 255;
    }
  }
  // Les couleurs au demi-mètre (v0.52.2) : chaque case de 1 m donne quatre texels ; un petit cube du bord prend de temps en temps la couleur de la case voisine
  // (du même niveau, hors de l'eau profonde) : les taches d'herbe, de boue et les lèvres de cratère se découpent au demi-mètre. Un hachage de la position : aucun hasard.
  function ecrireFin(rangees, tout, envoyer = true) {
    const W = T.W, H = T.H, W2 = W * 2;
    if (!solTexFin) {
      solDataFin = new Uint8Array(W2 * H * 4 * 4);
      solTexFin = new THREE.DataTexture(solDataFin, W2, H * 4, THREE.RGBAFormat, THREE.UnsignedByteType);
      solTexFin.magFilter = solTexFin.minFilter = THREE.NearestFilter; solTexFin.generateMipmaps = false;
      tout = true;
    }
    solMat.uniforms.uSol.value = solTexFin;
    const ligne = j => { for (let i = 0; i < W; i++) texelsFin(i, j, false); };
    if (tout) { for (let j = 0; j < H; j++) ligne(j); }
    else { const vus = new Set(); for (const j of rangees) for (let d = -1; d <= 1; d++) { const r = j + d; if (r >= 0 && r < H && !vus.has(r)) { vus.add(r); ligne(r); } } }
    if (envoyer) { if (tout) { solTexFin.needsUpdate = true; finJ0 = Infinity; finJ1 = -1; } else envoyerFin(); }
  }
  // le rectangle de sol vu (mètres), avec sa marge ; sans coins (la caméra regarde l'horizon), 250 m autour du point visé
  function zoneVue() {
    const cs = coinsSol(vue.zoom, yawVu(), tangageVu());
    return cs.ok ? [vue.cx + cs.x0 - 30, vue.cx + cs.x1 + 30, vue.cz + cs.z0 - 30, vue.cz + cs.z1 + 40] : [vue.cx - 250, vue.cx + 250, vue.cz - 250, vue.cz + 250];
  }
  // refaire les morceaux changés, les plus proches du centre d'abord, dans le budget
  function majMorceaux() {
    const t0 = performance.now();
    // un morceau fait à une autre finesse ne se refait que dans la vue (marge de 30 m) : ceux d'ailleurs attendent qu'on les regarde
    let vu = null;
    const sales = morceaux.filter(m => {
      if (m.userData.version !== versionAutour(m.userData.mx, m.userData.my)) return true;
      if (m.userData.F === finesse) return false;
      vu ??= zoneVue();
      const x = m.userData.mx * MORCEAU, z = m.userData.my * MORCEAU;
      return x + MORCEAU > vu[0] && x < vu[1] && z + MORCEAU > vu[2] && z < vu[3];
    });
    if (!sales.length) return 0;
    const d = m => ((m.userData.mx + 0.5) * MORCEAU - vue.cx) ** 2 + ((m.userData.my + 0.5) * MORCEAU - vue.cz) ** 2;
    sales.sort((a, b) => d(a) - d(b));
    let n = 0;
    for (const m of sales) {
      refaire(m); n++;
      if (performance.now() - t0 > budgetMs) break;
    }
    morceauxFaits.n += n; morceauxFaits.ms += performance.now() - t0;
    return n;
  }

  const morceauxFaits = { n: 0, ms: 0 };       // les morceaux refaits depuis le début et le temps qu'ils ont coûté (stats)
  let survolTroncons = [];       // les tronçons que le survol allume (lus par troncons.js)

  // ─── Le choix (les régiments choisis) ───
  let choisis = new Set();

  // ─── Les soldats : leurs positions dans les tampons ───
  // la plus haute case du terrain (m), relevée une fois par terrain (les obus ne montent un sol que d'un mètre ou deux : on y ajoute 3 m)
  let hautMaxT = null, hautMaxPour = null;
  function hautMax() {
    if (hautMaxPour !== T) { let m = -1e9; for (let c = 0; c < T.W * T.H; c++) { const h = hauteurM(T, c); if (h > m) m = h; } hautMaxT = m + 3; hautMaxPour = T; }
    return hautMaxT;
  }
  function majSoldats() {
    const p = ZOOMS[vue.zoom];
    // seulement ceux qu'on voit : le sol vu est un trapèze ; on garde ceux de son rectangle englobant
    const cs = coinsSol(vue.zoom, yawVu(), tangageVu());
    // (un coin de l'écran regarde le ciel : tout le terrain peut être vu, le vrai tri se fait à l'écran)
    // (le relief rapproche du rayon un sol en hauteur, vers la caméra, de quelque côté qu'elle soit : la marge du relief est de tous les côtés ; v0.76.1, la caméra tournée)
    // la marge du relief suit la caméra et le terrain (v0.94.2, « les éléments au premier plan disparaissent ») : un sol de H m au-dessus du niveau moyen rapproche le rayon de H × pente mètres, la pente du rayon le plus rasant
    // (1,2 à 54° de plongée, 2,1 à 40°, 3 à 30°) ; les 30 m d'avant ne couvraient que 25 m de haut à 54° et 14 m à 40° (la crête : 20 m au-dessus du niveau moyen)
    const marge = Math.min(Math.max(MARGE_RELIEF, (hautMax() - SOL_Y) * cs.pente + 6), 400);
    const x0 = cs.ok ? vue.cx + cs.x0 - 6 - marge : 0, x1 = cs.ok ? vue.cx + cs.x1 + 6 + marge : T.W, z0 = cs.ok ? vue.cz + cs.z0 - 6 - marge : 0, z1 = cs.ok ? vue.cz + cs.z1 + 12 + marge : T.H;
    // puis le vrai test : projeté, il tombe dans l'écran (le trapèze n'est pas son rectangle)
    troncons.zone(x0, x1, z0, z1);                                      // les ouvrages des tranchées suivent le sol que l'écran voit
    projeter();
    mVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const e = mVP.elements;
    soldats.maj({ x0, x1, z0, z1, e, p, choisis, vh: vue.vh, pos: positions });      // les soldats, leurs anneaux, les corps et les tombes
    vegetation.majHerbe(x0, x1, z0, z1, e, petit()); vegetation.majRoseaux(x0, x1, z0, z1, e, petit());
    const bornes = [x0 - 6, x1 + 6, z0 - 6, z1 + 10];
    vegetation.majArbres(e, bornes); vegetation.majBuissons(e, bornes);
  }

  // ─── Taille de l'écran ───
  function redimensionner() {
    const dpr = window.devicePixelRatio || 1;
    const hote = canvas.parentElement;
    const dw = Math.floor(hote.clientWidth * dpr), dh = Math.floor(hote.clientHeight * dpr);
    vue.facteur = Math.max(1, Math.round(dh / 400));
    vue.vw = Math.max(2, Math.floor(dw / vue.facteur / 2) * 2);      // jamais plus large que l'écran (sinon il est amputé)
    vue.vh = Math.max(2, Math.floor(dh / vue.facteur / 2) * 2);
    renderer.setSize(vue.vw, vue.vh, false);
    canvas.style.width = (vue.vw * vue.facteur / dpr) + 'px';
    canvas.style.height = (vue.vh * vue.facteur / dpr) + 'px';
    borner(true);
  }

  // ─── Coordonnées ───
  // pixels CSS dans le canvas → [x, y] du terrain (mètres), en tenant compte du relief
  const mVP = new THREE.Matrix4();
  const rayon = new THREE.Raycaster(), ndc = new THREE.Vector2(), v3 = new THREE.Vector3();
  function versTerrain(px, py) {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    ndc.set(px / w * 2 - 1, -(py / h) * 2 + 1);
    rayon.setFromCamera(ndc, camera);
    const o = rayon.ray.origin, d = rayon.ray.direction;
    if (d.y > -1e-4) return [-1e5, -1e5];                 // le rayon regarde le ciel : hors de tout secteur (les ordres le refusent)
    if (!T) { const t = (SOL_Y - o.y) / d.y; return [o.x + d.x * t, o.z + d.z * t]; }
    // le rayon descend jusqu'à la première surface qu'il croise : on marche le long du rayon puis on affine
    // (v0.73.1, Jérôme : « sur les collines et les montagnes on ne peut pas placer les cibles » : l'ancien point fixe, six lectures de la hauteur,
    // oscillait d'un versant à l'autre sur une pente raide et posait l'ordre loin du pointeur)
    const tHaut = (SOL_Y + HAUT_MAX - o.y) / d.y, tBas = (SOL_Y - 8 - o.y) / d.y;
    const sous = t => o.y + d.y * t <= surface(o.x + d.x * t, o.z + d.z * t);
    const pas = 0.5;                                      // (le rayon est unitaire : un demi-mètre le long de lui)
    let t = Math.max(0, tHaut), tPrec = t;
    while (t < tBas && !sous(t)) { tPrec = t; t += pas; }
    if (t >= tBas) t = tBas;
    for (let k = 0; k < 10; k++) { const m = (t + tPrec) / 2; if (sous(m)) t = m; else tPrec = m; }
    const x = o.x + d.x * t, z = o.z + d.z * t;
    return [x, z];
  }
  // [x, y] du terrain (et une hauteur) → pixels CSS
  function versEcran(x, y, h = null) {
    if (h === null && T) h = surface(x, y);
    v3.set(x, h ?? SOL_Y, y);
    if (v3.clone().applyMatrix4(camera.matrixWorldInverse).z >= 0) return [-1e5, -1e5];     // derrière la caméra (elle tourne librement)
    v3.project(camera);
    const w = canvas.clientWidth || 1, hh = canvas.clientHeight || 1;
    return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * hh];
  }

  // ─── Une image ───
  const perf = { rendu: 0, fini: 0, sol: 0, soldats: 0, tranchees: 0, three: 0, n: 0 };
  const dernier = { sol: 0, soldats: 0, tranchees: 0, three: 0, rendu: 0 };      // les mêmes, de la dernière image seule (le compteur ?perf=1 garde la pire)      // (soldats, tranchees, three : le détail de `rendu`, pour le compteur ?perf=1, v0.134.1)
  const unPixel = new Uint8Array(4);
  let positions = null;      // les positions dessinées des hommes (v0.134.1) : { x, y } interpolées entre deux pas de la simulation par main.js, ou null (celles de l'armée)
  let fusilVue = null, fusilOn = false, mgVue = null, mgOn = false;      // (la mitrailleuse d'un poste vue à la personne, v0.167.0)
  let tAnim = 0, vide = false, gele = false;            // gele : le temps est arrêté (v0.99.5) ; le dessin s'arrête (nuages, pluie, fumée, herbe), la caméra reste libre ; vide : rien n'est dessiné (mesure du prix de l'attente)
  // La carte d'ombre (session 3 du chantier lumière ; éteinte : `rendu.ombresCarte`) : les hommes en boîtes, silhouettes et équipés vus du soleil dans une cible de profondeur de 1 024 × 1 024 ; le sol la lit
  // (solMat.f, `uCarteOmbre`) et ne dessine plus l'ombre au sol en quadrilatère de ces hommes. Pas de carte la nuit ni sans soleil. Cadrage : js/lumiere/ombres.js (le même que le labo, stabilisé).
  // (v0.134.6) l'ombre des nuages au sol couvre la même part du sol que les nuages du ciel : le seuil du bruit du sol (deux octaves, moyenne 0,5, écart ~0,13) pour une part `c`
  const ombreNuages = c => c < 0.01 ? 0 : Math.max(0, Math.min(1, 0.5 - 0.078 * Math.log((1.005 - c) / (c + 0.005))));
  // les lumières de la nuit qui bougent ou passent (lampes-sol.js, `dyn`) : les fusées en l'air, les incendies (qui vacillent), les éclairs d'obus (un par impact : les éclats d'éclair sont regroupés par 4 m)
  let lampesDe = null;
  const LUM_NUIT = { fusee: { rayon: 45, force: 0.5 }, feu: { rayon: 14, force: 0.6 }, eclair: { rayon: 24, force: 1.0 } };
  function lumieresNuit() {
    const out = [], vus = new Set(), E = eclats.ecl;
    for (let s = 0; s < eclats.ECLATS && out.length < 24; s++) {
      if (E.age[s] >= E.vie[s]) continue;
      const so = E.sorte[s], f = 1 - E.age[s] / E.vie[s];
      if (so === 6) out.push({ x: E.x[s], y: E.y[s], z: E.z[s], rayon: LUM_NUIT.fusee.rayon, force: LUM_NUIT.fusee.force * Math.sqrt(f), canal: 0 });
      else if (so === 0) { const k = `${Math.round(E.x[s] / 4)},${Math.round(E.z[s] / 4)}`; if (vus.has(k)) continue; vus.add(k); out.push({ x: E.x[s], y: surface(E.x[s], E.z[s]) + 1.5, z: E.z[s], rayon: LUM_NUIT.eclair.rayon, force: LUM_NUIT.eclair.force * f, canal: 0 }); }
    }
    for (const fe of eclats.feux) if (out.length < 24) out.push({ x: fe.x, y: surface(fe.x, fe.z) + fe.h + 0.5, z: fe.z, rayon: LUM_NUIT.feu.rayon * (fe.h > 2 ? 1.2 : 0.8), force: LUM_NUIT.feu.force * (0.85 + 0.15 * Math.sin(tAnim * 13 + fe.x * 1.7)), canal: 1 });
    return out;
  }
  let hPasse = null;                                                // l'heure de l'image (le crépuscule du ciel la lit)
  const lisseClair = s => { const t = Math.max(0, Math.min(1, (s - 0.3) / 0.6)); return t * t * (3 - 2 * t); };
  function passeOmbres() {
    const U = solMat.uniforms, sv = soldats.soleilUniform.value;
    const actif = ombresCarte && T && Math.hypot(sv.x, sv.y) > 0.05;
    solMat.uniforms.uSoleilF.value = ombresCarte ? meteoLisse.etat.soleil : 1;
    soldats.sansOmbre(actif);
    const auSoleil = ombresCarte && Math.hypot(sv.x, sv.y) > 0.05;
    // (v0.134.5) l'aube et le couchant, en « haut » : moins vifs sous un ciel couvert (meteo-lisse : 1 plein soleil, 0,3 couvert) ; rien la nuit
    ciel.crepuscule(auSoleil && hPasse ? crepuscule(hPasse.heure + hPasse.minute / 60) * lisseClair(meteoLisse.etat.soleil) : 0);
    ciel.voile(ombresCarte && hPasse?.phase === 'jour' ? sombreVu : 0);
    ciel.soleil(auSoleil ? soleilDuJeu(sv.x, sv.y).dir : null, meteoLisse.etat.soleil);
    ciel.volume(ombresCarte);      // le ciel v2 va avec « Éclairage : haut »
    const ombresSol = [temps.arbresOmbresMesh, ...avions.ombresSol()];            // les ombres au sol que la carte remplace : arbres, disques des avions
    if (actif || ombresSolCachees) { for (const m of ombresSol) m.visible = !actif; ombresSolCachees = actif; }      // actif : cachées à chaque image (un avion neuf a son disque) ; sinon rendues une seule fois (rien d'autre ne les touche)
    if (!actif) { U.uOmbOn.value = 0; U.uFumOn.value = 0; U.uLampOn.value = 0; }
    if (ombresCarte && T) {                                          // les lanternes, cachées par le relief (la nuit) ; l'ombre de la fumée (le jour, au soleil)
      lampesSol ??= creerLampesSol({ hauteur: (x, z) => surface(x, z) });
      if (lampesSol.largeur !== T.W || lampesSol.hauteur !== T.H || lampesDe !== T) { lampesDe = T; lampesSol.attacher(T); if (U.uLamp.value) { U.uLamp.value.dispose(); U.uLamp.value = null; } }
      const nuit = temps.allume;                                   // (v0.134.5 : l'allumage des lanternes, plus l'obscurité seule : elles éclairaient le sol en plein jour à 17 h)
      if (nuit > 0.02) {
        if (lampesSol.maj(temps.lanternesVues) || !U.uLamp.value) { if (!U.uLamp.value) { const t = new THREE.DataTexture(lampesSol.tex, T.W, T.H, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; U.uLamp.value = t; } U.uLamp.value.needsUpdate = true; }
        U.uLampOn.value = U.uLamp.value ? nuit * 0.9 : 0;
      } else U.uLampOn.value = 0;
      // (v0.134.7) les fusées, les incendies et les éclairs d'obus éclairent le sol la nuit, cachés par le relief (une fenêtre autour de la vue, refaite à chaque image)
      const noir = Math.max(0, Math.min(1, (sombreVu - 0.25) / 0.3));
      const fen = noir > 0.02 ? lampesSol.dyn(lumieresNuit(), vue.cx, vue.cz) : null;
      if (fen) {
        if (!U.uDyn.value) { const t = new THREE.DataTexture(fen.tex, fen.taille, fen.taille, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; U.uDyn.value = t; }
        U.uDyn.value.needsUpdate = true; U.uDynO.value.set(fen.x0, fen.z0, fen.taille, noir);
      } else U.uDynO.value.w = 0;
    }
    if (actif && ecl && fumeeVue()) U.uFumOn.value = 1; else U.uFumOn.value = 0;
    if (!actif) return;
    if (!omRT) {                                                   // créée au premier besoin (un objet three de plus décale les identifiants tirés de Math.random : les images de référence)
      const dt = new THREE.DepthTexture(1024, 1024); dt.minFilter = dt.magFilter = THREE.NearestFilter;
      omRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: dt, depthBuffer: true });
      omCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); omCam.matrixAutoUpdate = false; omCam.matrixWorldAutoUpdate = false;
      omInv = new THREE.Matrix4(); omInfo = { m: new THREE.Matrix4() };
    }
    camera.updateMatrixWorld(); omInfo.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    const s = soleilDuJeu(sv.x, sv.y);
    const C = cadrerOmbre({ cam: { oeil: [camera.position.x, camera.position.y, camera.position.z], invVP: omInfo.m.elements }, sunDir: s.dir, taille: 1024, monde: { largeurM: T.W, profondeurM: T.H },
      sol: { bas: SOL_Y - 3, haut: hautMax() }, distanceM: Math.min(900, camera.position.y * 2 + 80), hautCasteurM: 70 });
    if (!C) { U.uOmbOn.value = 0; soldats.sansOmbre(false); for (const m of ombresSol) m.visible = true; ombresSolCachees = false; return; }
    omCam.projectionMatrix.fromArray(C.proj); omCam.projectionMatrixInverse.copy(omCam.projectionMatrix).invert();
    omCam.matrixWorldInverse.fromArray(C.vue); omCam.matrixWorld.copy(omCam.matrixWorldInverse).invert();
    const casteurs = new Set([...soldats.casteurs(), ...vegetation.casteurs(), ...chars.casteurs(), ...avions.casteurs()]), vus = [];
    for (const m of scene.children) { vus.push([m, m.visible]); m.visible = casteurs.has(m) && m.visible; }
    const fond = renderer.getRenderTarget();
    renderer.setRenderTarget(omRT); renderer.clear(); renderer.render(scene, omCam); renderer.setRenderTarget(fond);
    for (const [m, v] of vus) m.visible = v;
    U.uCarteOmbre.value = omRT.depthTexture; U.uLVP.value.fromArray(C.vp); U.uOmbOn.value = 1; U.uOmbPx.value.set(1 / 1024, 0.15 / C.profondeurM);
  }
  // l'ombre de la fumée : une petite grille qui suit la vue, semée des bouffées (js/rendu/ombre-fumee.js) ; faux si rien ne fume
  const ecl = eclats.ecl;
  function fumeeVue() {
    const U = solMat.uniforms, sv = soldats.soleilUniform.value, s = soleilDuJeu(sv.x, sv.y); if (!s) return false;
    const { cx, cz, p } = projeter(), cote = Math.min(500, Math.hypot(renderer.domElement.width, renderer.domElement.height) / p * 0.62 + 50), N = OMBRE_FUMEE.taille;
    if (!fum) { fum = { grille: new Float32Array(N * N), octets: new Uint8Array(N * N), vue: { x0: 0, z0: 0, cote: 1 } }; fum.tex = new THREE.DataTexture(fum.octets, N, N, THREE.RedFormat, THREE.UnsignedByteType); fum.tex.magFilter = fum.tex.minFilter = THREE.LinearFilter; fum.tex.generateMipmaps = false; U.uFumOmb.value = fum.tex; }
    fum.vue.x0 = cx - cote / 2; fum.vue.z0 = cz - cote / 2; fum.vue.cote = cote;
    const n = semerOmbres(ecl, eclats.ECLATS, { dx: s.dir[0], dy: s.dir[1], dz: s.dir[2] }, fum.vue, fum.grille, SOL_Y);
    if (!n && !fum.avait) return false;
    fum.avait = n > 0; emballerOmbres(fum.grille, fum.octets); fum.tex.needsUpdate = true; U.uFumO.value.set(fum.vue.x0, fum.vue.z0, cote); return true;
  }
  function dessiner(dtVrai, evenements = []) {
    if (!B) return;
    const dt = gele ? 0 : dtVrai;      // le temps du dessin ; `dtVrai` ne sert qu'à la caméra
    const t0 = performance.now();
    // (un arbre que la mitrailleuse à la main déchiquette : ses éclats, v0.169.0)
    for (const e of evenements) { if (e.type === 'impact') { eclats.impactVu(e.x, e.y, e.cal); troncons.projeterSacs(e.x, e.y, e.cal); } else if (e.type === 'avion-ecrase') eclats.ecraser(e.x, e.y); else if (e.type === 'arbre-touche') eclats.gerbeSol(e.x, surface(e.x, e.y) + Math.max(0.3, e.h), e.y); else if (e.type === 'flamme') eclats.jetFlamme(e.x, e.y, e.tx, e.ty); }
    eclats.majTirs(dt);
    // la caméra glisse vers sa cible : un mouvement doux plutôt qu'un saut
    const lisse = 1 - Math.exp(-dtVrai * 7);
    vue.yaw += (vue.cible.yaw - vue.yaw) * lisse; vue.tangage += (vue.cible.tangage - vue.tangage) * lisse;
    if (respiration) {
      // un balancement très lent, comme une respiration (deux périodes qui ne tombent jamais juste ensemble)
      souffle.t += dtVrai; souffle.calme += dtVrai; if (vue.proche !== null) souffle.calme = 0;      // l'œil d'un soldat ne respire pas (v0.144.0)
      souffle.force = souffle.calme >= RESPIRATION_ATTENTE ? Math.min(1, souffle.force + dtVrai / RESPIRATION_MONTEE) : Math.max(0, souffle.force - dtVrai / RESPIRATION_RETOUR);
      const f = souffle.force * souffle.force * (3 - 2 * souffle.force);
      souffle.yaw = f * respiration * Math.sin(souffle.t * 2 * Math.PI / 23);
      souffle.tangage = f * respiration * 0.6 * Math.sin(souffle.t * 2 * Math.PI / 31 + 1);
    }
    borner();
    if (finesseDes !== null) reglerFinesse(!vue.libre && ZOOMS[vue.zoom] >= finesseDes ? 2 : 1);      // le sol au demi-mètre de près (v0.52.3)
    majSol(false, dt);
    if (!vide) sol.visible = true;
    majMorceaux(); projeter();
    vegetation.setTemps(tAnim); soldats.setTemps(tAnim);
    const t1 = performance.now();
    const hj = horloge(B);
    temps.majSoleil(hj, soleilReglage);
    majVent(dt, hj);
    { const G = GRAIN_VARIANTES[grainSol], p = ZOOMS[vue.zoom], U = solMat.uniforms;      // le grain du sol : entier dès `ppmPlein` pixels par mètre, effacé sous `ppmNul` (une cellule de moins d'un pixel scintillerait)
      U.uGrain.value = G ? G.force * Math.min(1, Math.max(0, (p - G.ppmNul) / (G.ppmPlein - G.ppmNul))) : 0;
      if (G) { U.uGrainCell.value = G.cellule; U.uGrainBords.value = G.bords; } }
    solMat.uniforms.uBiseau.value = biseau ? 1.7 / ZOOMS[vue.zoom] : 0;      // le liseré des arêtes : un pixel d'écran de haut (1 m de hauteur s'écrase à cos(54°) ≈ 0,6 en hauteur d'écran)
    { const nu = ombresNuages ? NUAGES[hj.meteo] : null;             // l'ombre des nuages (labo) : le jour, par un temps à plaques
      solMat.uniforms.uNuage.value = nu && !nu.couvert && hj.phase === 'jour' ? ombreNuages(ciel.couverture()) : 0; solMat.uniforms.uTemps.value = 1; solMat.uniforms.uVent.value.set(-vent.nuages.x, -vent.nuages.z); }
    { const sv = soldats.soleilUniform.value, n = Math.hypot(sv.x, sv.y);           // les parois selon le soleil (labo) ; la nuit (soleil nul), celles du jeu
      solMat.uniforms.uSuivre.value = soleilReglage?.parois && n > 0.05 ? 1 : 0; if (n > 0.05) solMat.uniforms.uVersSoleil.value.set(-sv.x / n, -sv.y / n); }
    const ts0 = performance.now();
    majSoldats();
    const ts1 = performance.now();
    tAnim += dt;
    eclats.majEclats(dt); eclats.majCorbeaux(dt, tAnim);
    const tt0 = performance.now();
    troncons.maj(dt);
    const tt1 = performance.now();
    const h = horloge(B); hPasse = h;
    ciel.montrer(!!leBord?.meteo && !vide);
    if (leBord?.meteo && !vide) {
      let c;
      if (ombresCarte) { const ml = meteoLisse.maj(h.meteo, dt, tAnim); ciel.lisser(h.meteo, dt, tAnim, ml.decalCouv); c = ciel.horLisse(cielMeteo); }      // « haut » : le ciel glisse d'un temps à l'autre, les nuages respirent
      else { meteoLisse.oublier(); ciel.oublier(); c = ciel.horizon(h.meteo, cielMeteo); ciel.maj(h.meteo, tAnim); }
      renderer.setClearColor(c, 1); solMat.uniforms.uBordCoul.value.copy(c); fauxU?.uBrume.value.copy(c);
    }
    const sombre = temps.majNuit(h); temps.setTemps(tAnim); sombreVu = sombre || 0;
    chars.maj(dt, sombre || 0); genies.maj(dt); largages.maj(dt, sombre || 0, tAnim); caprices.maj(dt, sombre || 0, tAnim); camp.maj(sombre || 0, tAnim, surligneEngins, marquesParc); avions.maj(dt, sombre || 0); ponts.maj(sombre || 0, aretesPonts);
    batisJeu.maj(dt, evenements, sombre || 0); routesJeu.maj(sombre || 0); vestigesJeu.maj(sombre || 0); reperes.maj(sombre || 0);
    ciel.derive(vent.ciel.x, vent.ciel.z);
    ciel.nuit(sombre || 0, tAnim, h.jour, B.etat.graine, h.meteo);       // les étoiles, la lune et les nuages de la nuit (v0.40.0)
    meteo.afficher(h, vide); meteo.cielPluie(h, vide, ciel.visible());
    const { cx, cz, p } = projeter();
    meteo.maj(tAnim, cx, cz, p, vue, vent.ms.x, vent.ms.z, dt);
    meteo.brumeLisse(ombresCarte ? meteoLisse.etat.brume : null, vide);
    eclats.setTaille(Math.max(1, Math.round(p / 2)), vue.dist !== null ? vue.vh / 2 / Math.tan(vue.fov * Math.PI / 360) : 0);      // (à la personne : la taille des éclats et des fumées suit la perspective, v0.165.0)
    passeOmbres();
    const tr0 = performance.now();
    renderer.render(scene, camera);
    if (fusilOn && fusilVue) { fusilVue.maj(dtVrai); fusilVue.rendre(vue.vw / vue.vh); }
    if (mgOn && mgVue) { mgVue.maj(dtVrai); mgVue.rendre(vue.vw / vue.vh); }      // le fusil de la vue d'un soldat, par-dessus (v0.147.0)
    const t2 = performance.now();
    // gl.finish() n'attend pas le rendu logiciel de Chromium : lire un pixel, si (mesure honnête)
    if (mesure) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, unPixel);
    const t3 = performance.now();
    perf.sol += (t1 - t0 - perf.sol) * 0.05;
    perf.rendu += (t2 - t1 - perf.rendu) * 0.05;
    perf.fini += (t3 - t1 - perf.fini) * 0.05;
    dernier.sol = t1 - t0; dernier.soldats = ts1 - ts0; dernier.tranchees = tt1 - tt0; dernier.three = t2 - tr0; dernier.rendu = t2 - t1;
    perf.soldats += (ts1 - ts0 - perf.soldats) * 0.05; perf.tranchees += (tt1 - tt0 - perf.tranchees) * 0.05; perf.three += (t2 - tr0 - perf.three) * 0.05;
    perf.n++;
  }

  return {
    set gele(v) { gele = !!v; }, get gele() { return gele; },
    set positions(v) { positions = v; }, get positions() { return positions; },
    fusee: (x, z) => eclats.fusee(x, z),                 // une fusée éclairante en (x, z) : elle monte, s'ouvre, descend et éclaire le sol la nuit (v0.142.0, la patrouille du labo)
    set couches(v) { soldats.couches = v; },             // les hommes couchés, par indice de l'armée (un Uint8Array, ou null) : de près, ils sont dessinés à plat (v0.142.0, la patrouille du labo)
    get dernierDessin() { return dernier; },
    set decor(v) { soldats.sansInterface = !!v; }, get decor() { return soldats.sansInterface; },      // l'écran titre : une illustration, aucun repère d'interface (la lettre du capitaine)
    camp, attacher, dessiner, redimensionner, versTerrain, versEcran, vue, renderer, scene,
    hauteurDessinee: (x, y) => surface(x, y),       // la hauteur du cube dessiné sous ce point (les tests)
    hauteurSol: (x, y) => surfaceLisse(x, y),      // la hauteur où l'on pose un homme (m), pour viser son corps entier (v0.35.0)
    set choisis(s) { choisis = s; },
    // le style de la nuit : 'halos' (le jeu), 'doux', 'trame' (l'ancienne, gardée au labo)
    set styleNuit(m) { temps.setStyleNuit(m); },
    get finesse() { return finesse; },
    get eauEtat() { const U = solMat.uniforms; return { sol: eauSol, on: U.uEauOn.value, masque: !!eauTex, t: U.uEauT.value, f: U.uEauSoleilF.value }; },      // (essais) l'eau du jeu
    get ombresCarteEtat() {                                          // (essais) la carte d'ombre : combien de pixels de la cible ne sont pas le fond (les hommes qui projettent)
      if (!omRT) return null; const b = new Uint8Array(1024 * 1024 * 4); renderer.readRenderTargetPixels(omRT, 0, 0, 1024, 1024, b); let n = 0; for (let i = 4; i < b.length; i += 4) if (b[i] !== b[0] || b[i + 1] !== b[1] || b[i + 2] !== b[2]) n++; return { pixels: n, fond: [b[0], b[1], b[2]] };
    },
    // Le réglage « Éclairage » du joueur (session 4) : bas = ombres de relief douces et creux ; moyen (le jeu) = + le jour sous les toits et les flaques ; haut = + la carte d'ombre (soldats, arbres, chars, avions : coûteuse sans carte graphique)
    get eclairage() { return ombresCarte ? 'haut' : abrisSol ? 'moyen' : 'bas'; },
    set eclairage(v) { eauSol = v !== 'bas'; soleilSol = aoSol = true; abrisSol = flaquesSol = v === 'moyen' || v === 'haut'; ombresCarte = v === 'haut'; temps.eclairs = ombresCarte; },
    get ombresCarte() { return ombresCarte; },
    set ombresCarte(v) { ombresCarte = !!v; },                        // la carte d'ombre des soldats sur le sol (session 3 ; éteinte)
    get reposVivant() { return reposVivantSoldats; },
    set reposVivant(v) { reposVivantSoldats = !!v; soldats.setReposVivant(reposVivantSoldats); },      // (labo) au repos, ils respirent, se balancent, passent d'une jambe sur l'autre, regardent autour d'eux, rajustent leur prise (ALLURES.vivant)
    get demarches() { return demarchesSoldats; },
    set demarches(v) { demarchesSoldats = !!v; soldats.setDemarches(demarchesSoldats); },      // (labo) des démarches différentes pour chaque homme, le fusil à deux mains, l'épaulement avant le coup (data/lecteur-animations.js : ALLURES, EPAULEMENT)
    get varieteSoldats() { return varieteSoldats; },
    set varieteSoldats(v) { varieteSoldats = v || null; soldats.setVariete(varieteSoldats); },      // (labo) la variété des soldats : le ton, le cap au repos, la place dans le rang, des hommes assis dans la tranchée (VARIETE_SOLDATS ; null : tous pareils)
    get sangSoldats() { return sangSoldats; },
    set sangSoldats(v) { sangSoldats = +v || 0; soldats.setSang(sangSoldats); },      // les taches de sang sur les blessés, les morts et ceux qui se sont battus au corps à corps (0 : aucune ; le jeu : SANG.force)
    get boueSoldats() { return boueSoldats; },
    set boueSoldats(v) { boueSoldats = v && typeof v === 'object' ? v : Math.max(0, Math.min(1, +v || 0)); },      // la boue sur les hommes : la couleur du sol gagne leur uniforme par le bas, la pluie les fonce (soldatMat, soldat-articule.js) ; un nombre de 0 à 1 (le labo), ou { depart, parJour, max } : elle monte avec les jours de la bataille (le jeu : BOUE_SOLDATS)
    get flaquesSol() { return flaquesSol; },
    set flaquesSol(v) { flaquesSol = !!v; },                          // des flaques dans les creux quand il pleut (session 2 ; éteint)
    get abrisSol() { return abrisSol; },
    set abrisSol(v) { abrisSol = !!v; },                              // la lumière propagée sous les toits de bois (session 2 ; éteint)
    get soleilSol() { return soleilSol; },
    set soleilSol(v) { soleilSol = !!v; },                            // le soleil du labo lumière sur le sol, à la place des ombres de relief (session 2 ; éteint)
    get aoSol() { return aoSol; },
    set aoSol(v) { aoSol = !!v; },                                    // l'ouverture au ciel du relief sur le sol (session 2 du chantier lumière ; éteinte)
    get ombresRelief() { return ombresRelief; },
    set ombresRelief(v) { ombresRelief = !!v; solAttente = 0; },      // les ombres du relief sur le sol (labo)
    get tronconsDessines() { return troncons.dessines; },                // les indices des tronçons dont les ouvrages sont dessinés (la mesure)
    get textureTranchees() { return troncons.texture; },
    set textureTranchees(v) { troncons.texture = v; },                     // 0 (aplats) à 3 (usure) : la « texture » des tranchées, sans image (labo, v0.94.2) ; 3 dans le jeu
    get niveauTranchees() { return troncons.niveau; },
    set niveauTranchees(v) { troncons.niveau = v; },                   // 0 (le dessin du jeu), 1 à 3 ou 'auto' : les niveaux de détail des tranchées (labo, v0.84.0)
    get vent() { return { force: +vent.force.toFixed(3), x: +vent.ms.x.toFixed(2), z: +vent.ms.z.toFixed(2), nom: vent.nom }; },   // le vent à l'image (le mode debug, les tests)
    set ventActif(v) { vent.ventActif = !!v; },                    // faux : l'air est calme (essais du labo)
    get ventActif() { return vent.ventActif; },
    get ombresNuages() { return ombresNuages; },
    set ombresNuages(v) { ombresNuages = !!v; },                    // l'ombre des nuages sur le sol (labo)
    get soleilReglage() { return soleilReglage; },
    set soleilReglage(r) { soleilReglage = r; },                           // { saisonnier, azimut } : la course du soleil à essayer (labo)
    // vérification (tests, labo) : sur les rangées à jour, le masque incrémental est celui qu'un calcul neuf donne, et la texture du sol le dit (le dessus d'une case à l'ombre : la couleur de sa paroi)
    reperes: () => reperesVus,      // (les repères de l'horizon de la bataille : lecture, debug)
    verifierOmbres() {
      const neuf = creerOmbresRelief({ hauteurQ }); neuf.attacher(T); neuf.maj(true, ombres.calcule, 99);
      const W = T.W, omV = ombres.versions; let lignes = 0, ecartsMasque = 0, ecartsTexture = 0, ecartsFin = 0;
      for (let j = 0; j < T.H; j++) {
        if (ombreVu[j] !== omV[j] || vuLigne[j] !== T.versionLigne[j]) continue;
        lignes++; neuf.ligneA(j);
        for (let i = 0; i < W; i++) {
          const c = j * W + i, o = c * 4, a = ombres.masque[c] ? PAROI_RGB[solIdx[c]] : PAL_RGB[solIdx[c]];
          if (neuf.masque[c] !== ombres.masque[c]) ecartsMasque++;
          if (solData[o] !== a[0] || solData[o + 1] !== a[1] || solData[o + 2] !== a[2]) ecartsTexture++;
          if (finesse === 2 && solDataFin) { const W2 = W * 2, f = (j * 2 * W2 + i * 2) * 4; if (ombres.masque[c] && !T.profond[c] && solDataFin[f] === PAL_RGB[solIdx[c]][0] && solDataFin[f + 1] === PAL_RGB[solIdx[c]][1] && solDataFin[f + 2] === PAL_RGB[solIdx[c]][2] && PAL_RGB[solIdx[c]].some((v, k) => v !== PAROI_RGB[solIdx[c]][k])) ecartsFin++; }
        }
      }
      return { lignes, ecartsMasque, ecartsTexture, ecartsFin };
    },
    get ombresReliefEtat() { return { calcule: ombres.calcule, enCours: false, mesure: { ...ombres.mesure, ecriture: { ...ecriture } } }; },
    set finesse(n) { reglerFinesse(n); },      // le sol se refait morceau par morceau, dans la vue d'abord (majMorceaux) : v0.52.2
    get biseau() { return biseau; },
    set biseau(v) { biseau = !!v; },
    get grainSol() { return grainSol; }, set grainSol(v) { grainSol = GRAIN_VARIANTES[v] ? v : 0; },      // le grain du sol (labo ; data/grain-sol.js)
    get finesseDes() { return finesseDes; },
    set finesseDes(px) { finesseDes = px; },       // le jeu : le sol passe au demi-mètre à partir de ce nombre de pixels par mètre (v0.52.3)
    set vide(v) { vide = v; scene.children.forEach(o => { o.visible = !v; }); },
    zoomer(d, ancre = null) {
      souffle.calme = 0;
      const avant = ancre ? versTerrain(...ancre) : null;
      const z = Math.max(0, Math.min(ZOOMS.length - 1, vue.zoom + d));
      if (T && !vue.ciel && !tient(z, 0)) return;                 // plus loin, la vue sortirait du terrain (la caméra libre : rien ne la borne que le sol)
      vue.zoom = z;
      if (avant) {
        const apres = versTerrain(...ancre);
        vue.cx += avant[0] - apres[0]; vue.cz += avant[1] - apres[1];
      }
      borner(true);
    },
    deplacer(dx, dz) { souffle.calme = 0; vue.cx += dx; vue.cz += dz; borner(true); },
    // déplacer selon l'écran (droite, bas), en mètres
    deplacerEcran(sx, sy) {
      souffle.calme = 0;
      const c = Math.cos(vue.yaw), s = Math.sin(vue.yaw);
      vue.cx += c * sx + s * sy; vue.cz += -s * sx + c * sy; borner(true);
    },
    // tourner (rad) et incliner (k) la caméra, dans ses bornes
    tourner(dYaw, dTangage = 0) {
      souffle.calme = 0;
      if (vue.ciel) { vue.cible.yaw += dYaw; vue.cible.tangage = Math.max(TG_CIEL_MIN, Math.min(TG_CIEL_MAX, vue.cible.tangage + dTangage)); return; }     // libre : n'importe quelle direction, de l'horizon au zénith
      vue.cible.yaw = Math.max(-YAW_MAX, Math.min(YAW_MAX, vue.cible.yaw + dYaw));
      vue.cible.tangage = Math.max(TANGAGE_MIN, Math.min(TANGAGE_MAX, vue.cible.tangage + dTangage));
    },
    // la caméra libre (l'écran titre, Jérôme v0.8.2) : n'importe quelle direction, jusqu'au ras du sol, sans bornes ;
    // le ciel prend la couleur de la brume (le ciel bas)
    cameraLibre(yaw, tangage) {
      vue.libre = true; vue.ciel = false;
      vue.cible.yaw = vue.yaw = yaw; vue.cible.tangage = vue.tangage = tangage;
      renderer.setClearColor(cielCoul(), 1);
    },
    placerCamera(yaw, tangage) {
      // (la caméra du jeu est libre depuis la v0.28.0 : le ciel est de la couleur de la brume, comme à l'écran titre)
      vue.libre = false; vue.ciel = true; renderer.setClearColor(cielCoul(), 1);
      vue.cible.yaw = vue.yaw = yaw;
      vue.cible.tangage = vue.tangage = Math.max(TG_CIEL_MIN, Math.min(TG_CIEL_MAX, tangage));
    },
    // le bord du terrain, changeable en route (le jeu : `faux-noir` ; l'écran titre : null)
    get bord() { return bord; },
    set bord(nom) {
      bord = nom; leBord = BORDS[nom] || null;
      solMat.uniforms.uBord.value = leBord ? leBord.fondu : 0; solMat.uniforms.uBordCoul.value = col(leBord ? leBord.ciel : 't');
      faireFaux();
      if (vue.ciel || vue.libre) renderer.setClearColor(cielCoul(), 1);
    },
    get ppm() { return ZOOMS[vue.zoom]; },
    distanceZoom(zoom, fov = vue.fov) { return (vue.vh / 2) / (Math.tan(fov * Math.PI / 360) * ZOOMS[zoom]); },      // (la distance au point visé d'un zoom, sans `vue.dist` : le plongeon vers la vue à la personne et le recul, v0.160.0)
    // les objets que three.js parcourt à chaque image (lecture seule : la mesure du lot 0 du chantier terrain-végétation) : les visibles, et parmi eux les instanciés vides (un appel pour rien)
    inventaire() {
      const r = { visibles: 0, instancies: 0, vides: 0 };
      const voir = (o) => { if (!o.visible) return; if (o.isMesh || o.isPoints || o.isLine) { r.visibles++; if (o.isInstancedMesh || o.geometry?.isInstancedBufferGeometry) { r.instancies++; if ((o.isInstancedMesh ? o.count : o.geometry.instanceCount) === 0) r.vides++; } } o.children.forEach(voir); };
      voir(scene);
      return r;
    },
    get oeil() { const p = camera.position; return { x: p.x, y: p.y, z: p.z, sol: sousCamera(p.x, p.z) }; },      // où est la caméra, et la hauteur du sol dessous (lecture seule : les tests de la caméra)
    // une fumée qui dérive, posée en (x, z) (l'écran titre en épaissit le champ)
    clignoter: troncons.clignoter,
    set surligneEngins(v) { surligneEngins = !!v; },       // le génie vise ou le bâtiment est ouvert : les engins abîmés du parc sont cerclés (v0.130.0)
    set fusil(v) { fusilOn = !!v; soldats.sansLettres = fusilOn; if (fusilOn && !fusilVue) fusilVue = creerFusilVue({ THREE, renderer, PALETTE }); },      // le fusil devant nous : créé au premier besoin (un objet de plus décale les identifiants : les images de référence)
    fusilTir() { fusilVue?.tir(); },
    set mitrailleuse(v) { mgOn = !!v; if (mgOn && !mgVue) mgVue = creerMitrailleuseVue({ THREE, renderer, PALETTE }); },      // la mitrailleuse devant nous (v0.167.0), créée au premier besoin
    mitrailleuseTir() { mgVue?.tir(); },
    mitrailleuseApparition(v) { mgVue?.apparition(v); },      // de 0 (sous l'image) à 1 (en place) : elle monte pendant la descente du plongeon (v0.168.0)
    // une rafale vue d'un poste : l'éclair et trois traceurs de (x, y) à `h` m du sol vers (tx, ty), la terre qui gicle au bout (v0.167.0 ; le dessin seulement)
    rafale(x, y, h, tx, ty, gerbe = true, th = 0.6) { if (!T) return; eclats.mitraille(x, surface(x, y) + h, y, tx, surface(tx, ty) + th, ty, false); if (gerbe) eclats.gerbeSol(tx, surface(tx, ty), ty); },
    fusilEpaule(v) { fusilVue?.epaule(v); },
    fusilCoup() { fusilVue?.coup(); },      // le coup de baïonnette (v0.154.0)
    set lettresCachees(v) { soldats.sansLettres = !!v; },      // (la vue d'un soldat tombé : plus de fusil, toujours pas de lettre ; v0.154.0)
    fusilParade(v) { fusilVue?.parade(v); },      // épaulé : le fusil vient au milieu de l'image (v0.151.0)
    fusilCamp(camp) { fusilVue?.manches(camp ? 'x' : 'n'); },      // la manche de l'homme qu'on mène : bleu horizon, ou kaki pour en face (v0.155.0)
    cacherSoldat(id) { soldats.cacher(id); },
    placeCorps(id) { return soldats.placeCorps(id); },      // où est dessiné le corps d'un homme (la vue d'un soldat mort le suit, v0.160.1)      // l'homme que le joueur pilote ne se dessine pas : l'œil est dedans (v0.144.0)
    set marquesParc(v) { marquesParc = v && v.length ? v : null; },       // les engins du parc dont l'ordre est armé : cerclés d'os comme une sélection (v0.140.0)
    set aretesPonts(v) { aretesPonts = !!v; },       // le génie vise : les ponts coupés se montrent en arêtes (v0.67.0)
    survoler(reg, troncons) { soldats.survoler(reg); survolTroncons = troncons; },
    surligner(s) { troncons.surligner(s); },
    get legere() { return soldats.legere; }, set legere(v) { soldats.legere = v; },
    get articule() { return soldats.articule; }, set articule(v) { soldats.articule = v; }, set animations(v) { soldats.animations = v; }, set aspectDe(f) { soldats.aspectDe = f; }, get articulesSel() { return soldats.articulesSel; }, get morts() { return soldats.morts; },      // les soldats articulés de près (v0.105.0) ; `morts` : chutes jouées et morts vus couchés (v0.146.2, lecture)
    fumer(x, z) { eclats.fumer(x, z); },
    // un foyer en (x, z), à h m au-dessus du sol : les flammes, la fumée et la lueur de la nuit du feu des arbres (eclats.js) ; rend l'objet du foyer,
    // dont on repousse `fin` pour qu'il dure (il retombe en 8 s après `fin`) : le labo des bâtiments du champ (v0.178.1)
    feu(x, z, h, fin = 10) { const f = { x, z, h, fin, t: 0, f: 0 }; eclats.feux.push(f); return f; },
    feux: () => eclats.feux,                             // les foyers en cours (lecture : `arbre` pour un arbre qui brûle)
    allumerArbre: k => eclats.allumerArbre(k),
    poussiere: (x, y, z, vol) => eclats.poussiere(x, y, z, vol),      // la poussière d'un pan de mur qui s'écrase (le labo des bâtiments)          // l'arbre k de `T.arbres` prend feu (une fois)
    reglerBuissons(o) { vegetation.reglerBuissons(o); },        // les buissons variés (null : ceux d'avant) ; le labo
    reglerArbres(o) { vegetation.regler(o); },           // les arbres variés (null : ceux d'avant) ; le labo et la mesure
    set saisonArbres(m) { vegetation.forcer(m); },       // des feuilles d'une saison qui n'en est pas une (le printemps du labo)
    lancers(liste) { eclats.lancers(liste); },      // le labo : un homme jeté en l'air
    get stats() {
      let tri = 0;
      for (const m of morceaux) tri += (m.geometry.attributes.position?.count || 0) / 3;
      return { ms: { sol: +perf.sol.toFixed(2), rendu: +perf.rendu.toFixed(2), renduFini: +perf.fini.toFixed(2), soldats: +perf.soldats.toFixed(2), tranchees: +perf.tranchees.toFixed(2), three: +perf.three.toFixed(2) }, triangles: tri, trianglesDessines: renderer.info.render.triangles, soldatsVus: soldats.vus, gradesVus: soldats.gradesVus, articulesVus: soldats.articulesVus, touffesVues: vegetation.vuesHerbe, arbresVus: vegetation.arbresVus, trianglesArbres: vegetation.trianglesArbres, msArbres: +vegetation.msArbres.toFixed(3), appels: renderer.info.render.calls, rangees: coutRangees, morceauxRefaits: morceauxFaits.n, msMorceaux: +morceauxFaits.ms.toFixed(1) };
    },
    detruire() { renderer.dispose(); },
  };
  /* La vue ne sort jamais du terrain (Jérôme, v0.3.0). coinsSol : où les quatre
     coins de l'écran touchent le sol (à SOL_Y), par rapport au point visé ; ça ne
     dépend que du zoom et des angles. HAUT : la marge du bas, où un sol en
     hauteur remonte. */
  function coinsSol(zoom, yaw, tg) {
    const D = distance(zoom), o = versCamera(yaw, tg);
    const f = [-o[0], -o[1], -o[2]];                                   // vers le point visé
    let r = [f[2], 0, -f[0]]; const lr = Math.hypot(r[0], r[2]) || 1; r = [r[0] / lr, 0, r[2] / lr];   // à droite (horizontal)
    // f × r donnerait le bas : u, le haut de l'écran
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const ty = Math.tan(vue.fov * Math.PI / 360), tx = ty * vue.vw / vue.vh;
    const out = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, ok: true, pente: 0 };
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const d = [f[0] + r[0] * a * tx + u[0] * b * ty, f[1] + r[1] * a * tx + u[1] * b * ty, f[2] + r[2] * a * tx + u[2] * b * ty];
      if (d[1] >= -1e-3) { out.ok = false; continue; }                // ce coin regarde au-dessus de l'horizon
      const t = -(o[1] * D + vue.haut) / d[1], x = o[0] * D + d[0] * t, z = o[2] * D + d[2] * t;
      out.pente = Math.max(out.pente, Math.hypot(d[0], d[2]) / -d[1]);       // le rayon le plus rasant : de combien un sol en hauteur le rapproche de la caméra, par mètre de hauteur
      out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x); out.z0 = Math.min(out.z0, z); out.z1 = Math.max(out.z1, z);
    }
    return out;
  }
  function tient(zoom, yaw) {
    const c = coinsSol(zoom, yaw, tangageVu());
    return c.ok && c.x1 - c.x0 <= T.W && c.z1 - c.z0 + HAUT <= T.H;
  }
  /* `deplace` : le point visé vient d'être déplacé (ou le zoom, ou la taille de l'écran) : on le ramène dans ses bornes. Quand seule l'orientation change (on tourne, on incline, la
     caméra respire), le point visé ne bouge pas (Jérôme, v0.114.1 : « la visée se déplace brutalement vers le fond de la carte », « le point observé reste le point de référence de la rotation »).
     Mesuré : à 1 px/m, la caméra inclinée sous 0,75 rad dérivait de 56 à 794 m selon le lacet, car ses bornes (la vue, ou la caméra elle-même) changent avec l'angle. */
  function borner(deplace = false) {
    if (!T) return;
    // la caméra libre de l'écran titre passe aussi par là (Jérôme, v0.60.1 : « elle passe encore sous le sol, interdire ») : ni sous le sol, ni hors du terrain
    if (vue.ciel || vue.libre) {
      // la caméra libre du jeu : le point visé reste sur le terrain, la caméra ne passe pas sous le sol (elle se relève au besoin)
      vue.cx = Math.max(-vue.hors, Math.min(T.W + vue.hors, vue.cx)); vue.cz = Math.max(-vue.hors, Math.min(T.H + vue.hors, vue.cz));      // (`vue.hors` : la vue verrouillée suit un avion au-delà du bord, sur le faux terrain)
      const D = distance(vue.zoom);
      if (deplace || vue.zoom !== zoomBorne) {
        zoomBorne = vue.zoom;
        // Ce sont les coins de l'écran (`coinsSol`) qui ne sortent pas du terrain, pas la caméra : elle peut être hors du terrain, du moment qu'elle est au-dessus du sol (la boucle plus bas la relève ; hors
        // du terrain, le sol est le bord, et le faux terrain est plus bas). La caméra comme borne (v0.3.0 à v0.104.1, fondue sous 0,75 rad) poussait le point visé vers le fond de la carte dès qu'on tournait.
        // Quand un coin regarde au-dessus de l'horizon (caméra rasante), aucune borne de vue : le terrain seul.
        let x0 = 0, x1 = T.W, z0 = 0, z1 = T.H;
        const c = coinsSol(vue.zoom, yawVu(), tangageVu());
        if (c.ok) {
          // Le surplomb (v0.103.0 : « on sent comme un mur qui nous empêche de reculer ») : la vue peut dépasser le bord du terrain d'une part de sa taille (le faux terrain et le fondu du bord y sont
          // déjà) ; sans cela, tout dézoomé la vue, plus large que le terrain, restait figée au milieu et le point visé ne pouvait plus atteindre le bord du secteur.
          const sx = SURPLOMB * (c.x1 - c.x0), sz = SURPLOMB * (c.z1 - c.z0);
          // Et, tout dézoomé, le point visé atteint au moins `ATTEINTE` du terrain depuis chaque bord (v0.104.1 : à 1 px/m le surplomb seul laissait le coin du secteur à 241 m du bord ; le secteur commence à 26 %)
          x0 = Math.max(0, Math.min(-c.x0 - sx, ATTEINTE * T.W)); x1 = Math.min(T.W, Math.max(T.W - c.x1 + sx, (1 - ATTEINTE) * T.W));
          z0 = Math.max(0, Math.min(-c.z0 - sz, ATTEINTE * T.H)); z1 = Math.min(T.H, Math.max(T.H - HAUT - c.z1 + sz, (1 - ATTEINTE) * T.H));
        }
        vue.cx = Math.max(x0, Math.min(x1, vue.cx)); vue.cz = Math.max(z0, Math.min(z1, vue.cz));
      }
      for (const cle of ['cible', 'vue']) {
        const o = cle === 'cible' ? vue.cible : vue;
        let tg = Math.max(vue.tgMin ?? TG_CIEL_MIN, Math.min(TG_CIEL_MAX, o.tangage));      // (`vue.tgMin` : lever les yeux au-dessus de l'horizon, la vue d'un soldat)
        const yaw = cle === 'cible' ? vue.cible.yaw : yawVu();
        for (let k = 0; k < 5; k++) {
          const v = versCamera(yaw, tg), h = sousCamera(vue.cx + v[0] * D, vue.cz + v[2] * D) + (vue.garde ?? GARDE_SOL);      // (`vue.garde` : la vue à bord d'un engin se pose plus bas, sous le canon d'un char : 0,35 m au-dessus du sol)
          const need = Math.asin(Math.max(-1, Math.min(1, (h - SOL_Y - vue.haut) / D)));
          if (need <= tg) break;
          tg = Math.min(TG_CIEL_MAX, need);
        }
        o.tangage = tg;
      }
      return;
    }
    // trop loin pour cet écran, même de face : on se rapproche
    while (vue.zoom < ZOOMS.length - 1 && !tient(vue.zoom, 0)) vue.zoom++;
    // trop tourné pour ce zoom : l'angle se réduit (le plus grand qui tient)
    const ymax = yaw => { let lo = 0, hi = Math.abs(yaw); if (tient(vue.zoom, hi)) return hi; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (tient(vue.zoom, m)) lo = m; else hi = m; } return lo; };
    const lim = ymax(Math.max(Math.abs(vue.cible.yaw), Math.abs(yawVu())) + 1e-9);
    vue.cible.yaw = Math.sign(vue.cible.yaw) * Math.min(Math.abs(vue.cible.yaw), lim);
    vue.yaw = Math.sign(vue.yaw) * Math.min(Math.abs(vue.yaw), Math.max(0, lim - Math.abs(souffle.yaw)));
    const c = coinsSol(vue.zoom, yawVu(), tangageVu());
    if (!c.ok) return;
    vue.cx = Math.max(-c.x0, Math.min(T.W - c.x1, vue.cx));
    vue.cz = Math.max(-c.z0, Math.min(T.H - HAUT - c.z1, vue.cz));
  }
}
