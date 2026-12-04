import { NOMS_CHAMPS } from '../data/poses-soldat.js?v=0.176.12';
import { ARTICULE } from '../data/aspect-soldat.js?v=0.176.12';
import { poseJeu, phaseDe, TEXELS, FLOTTANTS } from './pose-jeu.js?v=0.176.12';

// Le soldat articulé (au labo seulement : « la fabrique de soldats », et la mesure de son coût ; rien n'est dans le jeu).
// Un squelette de treize os (le tronc, la tête, deux fois bras / avant-bras, deux fois cuisse / mollet / pied, le fusil) que le nuanceur plie : le genou, le coude, la cheville
// bougent, les mains et les pieds suivent. Le visage est une grille de 6 × 6 cases que le nuanceur peint (yeux, sourcils, nez, bouche) ; la peau, les cheveux, la barbe, la coiffe, les accessoires
// et la carrure viennent de `aspect` (js/aspect-soldat.js), un homme par instance. Les couleurs sont celles de la palette, rien d'autre.
//
//  · `modeleArticule({ complet })` : la géométrie seule (aucun THREE : testée dans Node). Chaque boîte porte sa partie (sa couleur), son os et une condition de visibilité (`show`) lue par
//    le nuanceur : une coiffe, une barbe, un accessoire n'existe que pour l'homme qui le porte (les autres sont aplaties au sommet : elles coûtent encore leurs sommets, pas leurs pixels).
//  · `creerSoldatArticule(THREE, col)` : le matériau, et `instances` qui garnit les tampons d'un lot d'hommes.
// Le devant d'un homme est +z, le haut +y, sa gauche −x (comme les soldats du jeu : rendu/geometries.js).

// ─── la visibilité d'une boîte : un code `genre × 100 + valeur` ───
//  0 toujours ; 1 coiffe = v ; 2 cheveux = v, tête blessée (sans casque) ; 3 barbe = v ; 4 accessoire (bit v) ; 5 camp = v ; 6 blessure = v ; 7 cheveux ≠ chauve ;
//  10 officier (rang 0 à 2) ; 11 les autres ; 15 casque porté (pas de blessure à la tête) : v = camp, ou 2 pour les deux ;
//  17 / 18 : français / allemand de rang ≤ v (les galons des officiers) ; 20 / 21 : français / allemand sous-officier (rang 3 à v)
export function voir(code, a, camp, blessure = 0) {
  const genre = Math.floor(code / 100 + 1e-6), v = code - genre * 100, rang = a.rang ?? 6;
  switch (genre) {
    case 0: return true;
    case 1: return a.coiffe === v;
    case 2: return a.cheveux === v && blessure === 3;
    case 3: return a.barbe === v;
    case 4: return ((a.acc >> v) & 1) === 1;
    case 5: return camp === v;
    case 6: return blessure === v;
    case 7: return a.cheveux !== 0;
    case 10: return rang <= 2;
    case 11: return rang > 2;
    case 15: return blessure !== 3 && (v === 2 || camp === v);
    case 17: return camp === 0 && rang <= v;
    case 18: return camp === 1 && rang <= v;
    case 20: return camp === 0 && rang >= 3 && rang <= v;
    case 21: return camp === 1 && rang >= 3 && rang <= v;
    default: return true;
  }
}

// Les os (13 : les basques de la vareuse, qui suivent les cuisses à moitié)
export const OS = { tronc: 0, tete: 1, brasG: 2, avantBrasG: 3, brasD: 4, avantBrasD: 5, cuisseG: 6, molletG: 7, piedG: 8, cuisseD: 9, molletD: 10, piedD: 11, fusil: 12, basques: 13 };
// Les parties (la couleur) : voir le nuanceur
export const PARTIES = { vareuse: 0, casque: 2, pantalon: 0, bois: 4, toile: 5, peau: 6, cuir: 7, botte: 8, main: 9, cheveux: 10, metal: 12, trait: 14, os: 15, visage: 16, claire: 17 };

const { tronc, tete, brasG, avantBrasG, brasD, avantBrasD, cuisseG, molletG, piedG, cuisseD, molletD, piedD, fusil, basques } = OS;
const P = PARTIES;

// La liste des boîtes : [x0, x1, y0, y1, z0, z1, partie, os, show, dessus, devant, rotation autour de y, niveau]
// `niveau` (v0.105.1) : 0 les deux niveaux de détail ; 1 le niveau fin seulement (boutons, parements, pouces, galons, oreilles, anneaux octogonaux du casque, moustaches, pipe : moins d'un pixel de 12 à 16 px/m) ; 2 le niveau intermédiaire seulement (le casque simplifié)
// Le style des casques de près (labo, Jérôme, 17 nov. : « les casques ne peuvent-ils pas avoir un rendu plus réaliste de près ? plus rond ? ») : 'anneaux' (le jeu : quatre anneaux octogonaux
// de boîtes pour l'Adrian, trois pour le Stahlhelm), 'anneaux12' (six anneaux à douze pans), 'tour8' et 'tour16' (un profil tourné autour de l'axe de la tête, comme au tour de potier :
// le dôme, le bord qui s'avance devant et derrière, la jupe évasée ; 8 pans à facettes, ou 16 pans lissés). Le niveau intermédiaire (12 à 16 px/m) garde ses anneaux carrés.
export const STYLES_CASQUE = ['anneaux', 'anneaux12', 'tour8', 'tour16'];
// (Jérôme, v0.143.4 : le dôme tourné à 8 pans, `ARTICULE.casque`) ; `reglerCasques()` sans style revient à celui du jeu
export const CASQUE_JEU = STYLES_CASQUE.includes(ARTICULE.casque) ? ARTICULE.casque : 'anneaux';
let styleCasque = CASQUE_JEU;
// Les épaules et le crâne arrondis (labo, Jérôme, 17 nov. : « arrondir les épaules, les crânes ») : le tronc et le haut des bras en profil extrudé aux coins coupés, la tête et les cheveux en profil tourné
// octogonal au dessus bombé ; au niveau fin seulement (de 12 à 16 px/m une tête fait 3 pixels) ; `ARTICULE.arrondi` le règle pour le jeu, `reglerArrondi()` sans valeur y revient
export const ARRONDI_JEU = !!ARTICULE.arrondi;
let arrondi = ARRONDI_JEU;
export function reglerArrondi(v = ARRONDI_JEU) { arrondi = !!v; return arrondi; }
export function reglerCasques(style = CASQUE_JEU) { styleCasque = STYLES_CASQUE.includes(style) ? style : CASQUE_JEU; return styleCasque; }
// Les profils tournés : des points [rayon, hauteur, allonge devant, allonge derrière] du bord vers le sommet (l'allonge étire le rayon vers l'avant, +z, ou vers l'arrière)
export const PROFILS_CASQUE = {
  adrian: [[0.13, 1.582, 1.48, 1.32], [0.132, 1.6, 1, 1], [0.13, 1.632, 1, 1], [0.12, 1.664, 1, 1], [0.098, 1.694, 1, 1], [0.062, 1.717, 1, 1], [0, 1.728, 1, 1]],
  stahlhelm: [[0.15, 1.53, 1.3, 1.55], [0.137, 1.585, 1.05, 1.1], [0.133, 1.622, 1, 1], [0.124, 1.652, 1, 1], [0.104, 1.682, 1, 1], [0.068, 1.704, 1, 1], [0, 1.714, 1, 1]],
};

export function boites() {
  const L = [];
  let niv = 0;
  const B = (x0, x1, y0, y1, z0, z1, part, os, show = 0, haut = part, avant = part, rot = 0) => L.push([x0, x1, y0, y1, z0, z1, part, os, show, haut, avant, rot, niv]);
  // un profil tourné (`n` pans, `lisse` : une normale par sommet plutôt qu'une par facette) ; sa boîte englobante tient la place des six premiers nombres (le détecteur de faces confondues, les comptes)
  // (`o` : `decal` tourne les pans pour qu'une face soit de face ; `avant` : la part des faces tournées vers l'avant, le visage ; `dos` : seulement les faces de côté et de dos, les cheveux de la nuque)
  const T = (profil, n, lisse, part, os, show = 0, o = {}) => { const R = Math.max(...profil.map(p => p[0] * Math.max(p[2] ?? 1, p[3] ?? 1))); L.push([-R, R, profil[0][1], profil[profil.length - 1][1], -R, R, part, os, show, part, o.avant ?? part, 0, niv, { profil, n, lisse, decal: o.decal ?? 0, avant: o.avant ?? null, dos: !!o.dos }]); };
  // un profil extrudé d'avant en arrière (`poly` : des points [x, y] dans le sens trigonométrique vu de face, de z0 à z1) : ses côtés, sa face avant ; comme une boîte, ni dessous ni (sauf `complet`) dos
  const X = (poly, z0, z1, part, os, show = 0, avant = part, haut = part) => L.push([Math.min(...poly.map(p => p[0])), Math.max(...poly.map(p => p[0])), Math.min(...poly.map(p => p[1])), Math.max(...poly.map(p => p[1])), z0, z1, part, os, show, haut, avant, 0, niv, { prisme: poly, z0, z1 }]);
  const RT = 0.1 / Math.cos(Math.PI / 8), OCT = { decal: Math.PI / 8 };      // (la tête : un octogone dont les faces de côté restent à 10 cm de l'axe, une face droit devant)
  const tour = styleCasque === 'tour8' || styleCasque === 'tour16', pans = styleCasque === 'tour16' ? 16 : 8;
  const x = (s, a, b) => s > 0 ? [a, b] : [-b, -a];
  const cote = f => { f(-1); f(1); };
  // ── le tronc : la vareuse descend sous le ceinturon (les basques à mi-cuisse), le pantalon est de la couleur de l'armée (français : bleu horizon ; allemand : feldgrau, veste et pantalon unis)
  B(-0.22, 0.22, 0.82, 0.97, -0.135, 0.135, P.pantalon, tronc);                      // le bassin
  if (arrondi) { niv = 1; X([[-0.25, 0.95], [0.25, 0.95], [0.25, 1.31], [0.236, 1.38], [0.2, 1.42], [-0.2, 1.42], [-0.236, 1.38], [-0.25, 1.31]], -0.15, 0.15, P.vareuse, tronc); niv = 2; }      // (arrondi : les épaules aux coins coupés)
  B(-0.25, 0.25, 0.95, 1.42, -0.15, 0.15, P.vareuse, tronc);                          // la vareuse
  niv = 0;
  B(-0.258, 0.258, 0.62, 0.95, -0.168, 0.168, P.vareuse, basques);                    // ses basques, sous la ceinture
  B(-0.1, 0.1, 1.37, 1.42, -0.12, 0.13, P.vareuse, tronc);                             // le col droit (sous le menton)
  niv = 1; for (const y of [1.28, 1.16, 1.04]) B(-0.012, 0.012, y, y + 0.035, 0.15, 0.158, P.metal, tronc); niv = 0;      // les boutons
  B(-0.264, 0.264, 0.88, 0.97, -0.176, 0.176, P.cuir, tronc); niv = 1; B(-0.03, 0.03, 0.89, 0.96, 0.17, 0.188, P.metal, tronc); niv = 0;   // le ceinturon (6 mm de plus que les basques de chaque côté : à 0,258 les deux flancs étaient dans le même plan et scintillaient) et sa boucle
  for (const c of [-0.17, -0.05, 0.07]) B(c, c + 0.1, 0.97, 1.1, 0.17, 0.22, P.cuir, tronc, 500);          // les trois cartouchières françaises
  for (const [a, b] of [[-0.23, -0.13], [-0.115, -0.015], [0.015, 0.115], [0.13, 0.23]]) B(a, b, 0.97, 1.09, 0.17, 0.21, P.cuir, tronc, 501);        // les quatre cartouchières allemandes
  B(-0.33, -0.25, 0.58, 0.88, -0.14, 0.0, P.toile, tronc);                              // la gourde, à la hanche
  B(0.26, 0.34, 0.62, 0.88, -0.12, 0.04, P.claire, tronc, 501);                          // le sac à pain allemand
  B(-0.19, 0.19, 0.95, 1.38, -0.32, -0.15, P.toile, tronc);                              // le sac
  B(-0.2, 0.2, 1.38, 1.47, -0.34, -0.2, P.toile, tronc);                                // la couverture roulée sur le sac
  // ── les officiers : un pistolet à l'étui, le baudrier (et pas de fusil : voir plus bas)
  B(0.24, 0.32, 0.68, 0.9, 0.0, 0.1, P.cuir, tronc, 1000); niv = 1; B(0.26, 0.3, 0.9, 0.96, 0.04, 0.09, P.bois, tronc, 1000); niv = 0;
  B(-0.258, 0.258, 1.02, 1.12, -0.17, 0.17, P.cuir, tronc, 1000);
  // ── les galons : français, des barrettes blanches sur les deux manches (officiers : trois, deux, une, larges ; sous-officiers : minces) ; allemands : des épaulettes (officiers), le galon au col (sous-officiers)
  niv = 1;
  for (const s of [-1, 1]) {
    const os = s < 0 ? avantBrasG : avantBrasD;
    for (const [n, y] of [[1, 0.9], [2, 0.96], [3, 1.02]]) B(...x(s, 0.253, 0.347), y, y + 0.04, -0.06, 0.06, P.os, os, 1700 + (3 - n));          // rang ≤ 2, ≤ 1, ≤ 0 : la 1re barrette pour les trois officiers
    for (const [n, y] of [[1, 0.9], [2, 0.95], [3, 1.0]]) B(...x(s, 0.253, 0.347), y, y + 0.018, -0.06, 0.06, P.os, os, 2000 + (n === 1 ? 5 : n === 2 ? 4 : 3));     // caporal : une, sergent : deux, adjudant : trois
    B(...x(s, 0.13, 0.28), 1.4, 1.44, -0.07, 0.07, P.os, tronc, 1802); B(...x(s, 0.13, 0.28), 1.43, 1.445, -0.075, 0.075, P.trait, tronc, 1802);         // l'épaulette allemande
    for (const [n, z] of [[1, 0.0], [2, 0.05], [3, -0.05]]) B(...x(s, 0.2, 0.225), 1.443, 1.455, z - 0.012, z + 0.012, P.metal, tronc, 1800 + (n === 1 ? 2 : n === 2 ? 1 : 0));       // ses étoiles
  }
  for (const [n, y] of [[1, 1.395], [2, 1.41]]) B(-0.1, 0.1, y, y + 0.012, 0.13, 0.166, P.os, tronc, 2100 + (n === 1 ? 5 : 4));                         // le galon de col : caporal ou sergent ; l'adjudant en a deux de plus
  B(-0.1, 0.1, 1.425, 1.437, 0.13, 0.166, P.os, tronc, 2103);
  niv = 0;
  // ── les bras
  if (arrondi) { niv = 1; cote(s => { const d = [[0.25, 1.08], [0.35, 1.08], [0.35, 1.33], [0.335, 1.38], [0.3, 1.4], [0.25, 1.4]]; X(s > 0 ? d : d.map(([a, b]) => [-a, b]).reverse(), -0.065, 0.065, P.vareuse, s < 0 ? brasG : brasD); }); niv = 2; }      // (arrondi : le haut du bras)
  cote(s => B(...x(s, 0.25, 0.35), 1.08, 1.4, -0.065, 0.065, P.vareuse, s < 0 ? brasG : brasD));
  niv = 0;
  cote(s => { const os = s < 0 ? avantBrasG : avantBrasD; B(...x(s, 0.255, 0.345), 0.8, 1.08, -0.055, 0.055, P.vareuse, os); niv = 1; B(...x(s, 0.25, 0.35), 0.8, 0.84, -0.06, 0.06, P.vareuse, os); niv = 0; B(...x(s, 0.26, 0.34), 0.72, 0.81, -0.05, 0.05, P.main, os); niv = 1; B(...x(s, 0.335, 0.35), 0.74, 0.8, -0.03, 0.03, P.main, os); niv = 0; });   // l'avant-bras, son parement, la main et le pouce
  // ── les jambes : le pantalon bleu (français : bandes molletières de la couleur des brodequins, de mi-tibia à la cheville) ; allemands : des bottes jusqu'aux genoux
  cote(s => B(...x(s, 0.03, 0.2), 0.5, 0.92, -0.1, 0.1, P.pantalon, s < 0 ? cuisseG : cuisseD));
  cote(s => { const os = s < 0 ? molletG : molletD;
    B(...x(s, 0.04, 0.19), 0.32, 0.52, -0.088, 0.088, P.pantalon, os, 500);                      // le bas du pantalon
    B(...x(s, 0.045, 0.196), 0.1, 0.33, -0.092, 0.092, P.botte, os, 500);                         // la bande molletière, de la couleur des chaussures
    B(...x(s, 0.035, 0.205), 0.1, 0.5, -0.097, 0.097, P.botte, os, 501);                          // la botte allemande, jusqu'au genou
    niv = 1; B(...x(s, 0.03, 0.21), 0.46, 0.5, -0.1, 0.1, P.botte, os, 501); niv = 0;               // son revers
  });
  cote(s => { const os = s < 0 ? piedG : piedD; B(...x(s, 0.02, 0.21), 0, 0.1, -0.1, 0.2, P.botte, os); niv = 1; B(...x(s, 0.02, 0.21), 0, 0.022, -0.1, 0.2, P.trait, os); B(...x(s, 0.03, 0.2), 0.1, 0.13, 0.0, 0.17, P.botte, os); niv = 0; });   // le brodequin, sa semelle, sa languette
  // ── la tête, le visage
  B(-0.04, 0.04, 1.4, 1.45, -0.04, 0.04, P.peau, tete);                                // le cou
  if (arrondi) { niv = 1; T([[RT, 1.42], [RT, 1.6], [RT * 0.84, 1.633], [RT * 0.45, 1.65], [0, 1.654]], 8, false, P.peau, tete, 0, { ...OCT, avant: P.visage }); niv = 2; }      // (arrondi : un crâne octogonal au dessus bombé ; les trois faces de devant portent le visage)
  B(-0.1, 0.1, 1.42, 1.64, -0.1, 0.1, P.peau, tete, 0, P.peau, P.visage);              // la tête, son devant est le visage
  niv = 0;
  niv = 1; cote(s => B(...x(s, 0.1, 0.118), 1.5, 1.57, -0.025, 0.045, P.peau, tete)); niv = 0;   // les oreilles
  if (arrondi) { niv = 1; T([[RT * 1.06, 1.5], [RT * 1.06, 1.62]], 8, false, P.cheveux, tete, 700, { ...OCT, dos: true }); niv = 2; }
  B(-0.106, 0.106, 1.5, 1.62, -0.106, 0.0, P.cheveux, tete, 700);                       // la nuque et les tempes (sous le casque)
  niv = 0;
  // les cheveux, seulement quand le casque est tombé (blessé à la tête)
  if (arrondi) { niv = 1; for (const [show, h] of [[201, 0.012], [202, 0.025], [203, 0.04], [204, 0.025]]) T([[RT * 1.04, 1.6], [RT * 1.04, 1.632], [RT * 0.86, 1.645 + h * 0.5], [RT * 0.47, 1.658 + h * 0.85], [0, 1.662 + h]], 8, false, P.cheveux, tete, show, OCT); niv = 2; }      // (arrondi : les cheveux suivent le crâne)
  B(-0.103, 0.103, 1.62, 1.65, -0.103, 0.103, P.cheveux, tete, 201);                    // ras
  B(-0.105, 0.105, 1.62, 1.68, -0.105, 0.105, P.cheveux, tete, 202); niv = 0; B(-0.1, 0.1, 1.6, 1.64, 0.1, 0.11, P.cheveux, tete, 202); if (arrondi) niv = 2;   // courts
  B(-0.11, 0.11, 1.62, 1.7, -0.11, 0.11, P.cheveux, tete, 203); niv = 0; B(-0.1, 0.1, 1.4, 1.62, -0.14, -0.1, P.cheveux, tete, 203);
  cote(s => B(...x(s, 0.1, 0.12), 1.45, 1.62, -0.1, 0.05, P.cheveux, tete, 203));        // longs
  if (arrondi) niv = 2; B(-0.105, 0.105, 1.62, 1.68, -0.105, 0.105, P.cheveux, tete, 204); niv = 0; B(-0.105, 0.105, 1.56, 1.66, 0.1, 0.12, P.cheveux, tete, 204);      // frange
  // le casque Adrian (français) : une demi-sphère (quatre anneaux octogonaux qui se resserrent), le cimier, la visière, le couvre-nuque et la cocarde ; 26 cm de large, comme le vrai
  niv = 1;
  if (tour) T(PROFILS_CASQUE.adrian, pans, styleCasque === 'tour16', P.casque, tete, 1500);
  else if (styleCasque === 'anneaux12') { for (const [y0, y1, r] of [[1.57, 1.598, 0.132], [1.598, 1.626, 0.128], [1.626, 1.654, 0.12], [1.654, 1.682, 0.106], [1.682, 1.706, 0.086], [1.706, 1.724, 0.056]]) for (const a of [0, Math.PI / 6, Math.PI / 3]) B(-r, r, y0, y1, -r, r, P.casque, tete, 1500, P.casque, P.casque, a); }
  else for (const [y0, y1, r] of [[1.57, 1.61, 0.13], [1.61, 1.65, 0.12], [1.65, 1.69, 0.1], [1.69, 1.72, 0.065]]) { B(-r, r, y0, y1, -r, r, P.casque, tete, 1500); B(-r, r, y0, y1, -r, r, P.casque, tete, 1500, P.casque, P.casque, Math.PI / 4); }
  niv = 2; for (const [y0, y1, r] of [[1.57, 1.62, 0.13], [1.62, 1.67, 0.11], [1.67, 1.72, 0.075]]) B(-r, r, y0, y1, -r, r, P.casque, tete, 1500);       // (intermédiaire : trois anneaux carrés)
  niv = 0;
  B(-0.01, 0.01, 1.7, 1.765, -0.12, 0.12, P.casque, tete, 1500);                         // le cimier, d'avant en arrière
  niv = tour ? 2 : 0;      // (le profil tourné porte déjà le bord : la visière et le couvre-nuque en boîtes ne restent qu'aux anneaux, et toujours au niveau intermédiaire)
  B(-0.115, 0.115, 1.585, 1.605, 0.12, 0.19, P.casque, tete, 1500);                      // la visière
  B(-0.11, 0.11, 1.575, 1.6, -0.17, -0.12, P.casque, tete, 1500);                        // le couvre-nuque
  niv = 0;
  niv = 1; B(-0.025, 0.025, 1.62, 1.665, 0.13, 0.142, P.metal, tete, 1500); niv = 0;                        // la cocarde, l'insigne de grenade
  // le Stahlhelm (allemand, M1916) : un dôme plus bas, la jupe tout autour, le long couvre-nuque, les protège-oreilles, la visière, les cornes d'aération
  niv = 1;
  if (tour) T(PROFILS_CASQUE.stahlhelm, pans, styleCasque === 'tour16', P.casque, tete, 1501);
  else if (styleCasque === 'anneaux12') { for (const [y0, y1, r] of [[1.6, 1.622, 0.132], [1.622, 1.644, 0.126], [1.644, 1.666, 0.116], [1.666, 1.688, 0.1], [1.688, 1.712, 0.072]]) for (const a of [0, Math.PI / 6, Math.PI / 3]) B(-r, r, y0, y1, -r, r, P.casque, tete, 1501, P.casque, P.casque, a); }
  else for (const [y0, y1, r] of [[1.6, 1.64, 0.13], [1.64, 1.68, 0.115], [1.68, 1.71, 0.08]]) { B(-r, r, y0, y1, -r, r, P.casque, tete, 1501); B(-r, r, y0, y1, -r, r, P.casque, tete, 1501, P.casque, P.casque, Math.PI / 4); }
  niv = 2; for (const [y0, y1, r] of [[1.6, 1.66, 0.13], [1.66, 1.71, 0.09]]) B(-r, r, y0, y1, -r, r, P.casque, tete, 1501);
  niv = 0;
  niv = tour ? 2 : 0;      // (le profil tourné porte la jupe, le couvre-nuque et la visière : ces boîtes ne restent qu'aux anneaux et au niveau intermédiaire)
  B(-0.15, 0.15, 1.555, 1.6, -0.16, 0.145, P.casque, tete, 1501);                         // la jupe
  B(-0.14, 0.14, 1.5, 1.56, -0.23, -0.12, P.casque, tete, 1501);                          // le couvre-nuque, long
  cote(s => B(...x(s, 0.12, 0.16), 1.5, 1.58, -0.1, 0.08, P.casque, tete, 1501));         // les protège-oreilles
  B(-0.12, 0.12, 1.565, 1.6, 0.145, 0.2, P.casque, tete, 1501);                           // la visière
  niv = 0;
  niv = 1;
  cote(s => B(...x(s, 0.145, 0.168), 1.625, 1.65, -0.015, 0.015, P.metal, tete, 1501));   // les cornes d'aération
  B(-0.012, 0.012, 1.7, 1.725, -0.04, 0.04, P.metal, tete, 1501);                          // le support de la cocarde, au sommet
  cote(s => B(...x(s, 0.1, 0.108), 1.42, 1.58, 0.0, 0.03, P.cuir, tete, 1502)); B(-0.09, 0.09, 1.405, 1.425, 0.0, 0.1, P.cuir, tete, 1502);
  niv = 0;   // la jugulaire, sous le menton
  // les barbes (la bouche reste visible entre la moustache et le menton : sa ligne est à 1,46 m)
  niv = 1;
  B(-0.065, 0.065, 1.478, 1.5, 0.1, 0.122, P.cheveux, tete, 301);                        // la moustache
  B(-0.035, 0.035, 1.42, 1.455, 0.1, 0.122, P.cheveux, tete, 302);                       // le bouc
  niv = 0;
  B(-0.1, 0.1, 1.42, 1.456, 0.1, 0.124, P.cheveux, tete, 303);                            // la barbe pleine : le menton,
  cote(s => B(...x(s, 0.07, 0.1), 1.456, 1.52, 0.1, 0.122, P.cheveux, tete, 303));        // les joues,
  cote(s => B(...x(s, 0.1, 0.112), 1.43, 1.54, -0.02, 0.1, P.cheveux, tete, 303));        // les côtés,
  niv = 1;
  B(-0.065, 0.065, 1.478, 1.5, 0.1, 0.122, P.cheveux, tete, 303);                          // la moustache
  cote(s => B(...x(s, 0.1, 0.115), 1.46, 1.6, 0.0, 0.1, P.cheveux, tete, 304));           // les favoris,
  B(-0.065, 0.065, 1.478, 1.5, 0.1, 0.122, P.cheveux, tete, 304);                          // et la moustache
  niv = 0;
  // le fusil (les officiers n'en ont pas : le pistolet)
  B(0.37, 0.42, 0.55, 1.95, -0.03, 0.03, P.bois, fusil, 1100); B(0.385, 0.405, 1.95, 2.2, -0.012, 0.012, P.metal, fusil, 1100); B(0.36, 0.43, 1.0, 1.4, -0.018, 0.018, P.metal, fusil, 1100);
  // les accessoires (le numéro du bit : `ACCESSOIRES` de data/aspect-soldat.js)
  niv = 1; B(0.03, 0.06, 1.455, 1.475, 0.1, 0.2, P.bois, tete, 400); B(0.03, 0.07, 1.475, 1.54, 0.17, 0.21, P.bois, tete, 400); niv = 0;        // 0 la pipe
  B(0.26, 0.34, 0.72, 1.0, -0.1, 0.12, P.claire, tronc, 401);                              // 1 la musette
  B(0.08, 0.14, 0.7, 1.2, -0.36, -0.32, P.bois, tronc, 402); B(0.04, 0.18, 0.55, 0.75, -0.36, -0.32, P.metal, tronc, 402);     // 2 la pelle
  B(-0.12, 0.12, 1.0, 1.18, 0.17, 0.29, P.cuir, tronc, 403);                              // 3 les jumelles
  niv = 1; B(-0.095, 0.095, 1.527, 1.555, 0.1, 0.108, P.trait, tete, 404); cote(s => B(...x(s, 0.1, 0.108), 1.535, 1.55, -0.02, 0.1, P.trait, tete, 404)); niv = 0;   // 4 les lunettes
  B(-0.3, -0.2, 0.78, 0.98, 0.05, 0.2, P.cuir, tronc, 405);                                // 5 la sacoche
  B(-0.1, 0.1, 1.0, 1.22, 0.17, 0.28, P.toile, tronc, 406);                                // 6 le masque à gaz
  B(-0.27, -0.14, 1.3, 1.44, -0.19, 0.19, P.toile, tronc, 407);                            // 7 la couverture en bandoulière : sur l'épaule gauche, puis en biais jusqu'à la hanche droite
  for (const [x0, y0] of [[-0.16, 1.2], [-0.04, 1.1], [0.08, 1.0], [0.18, 0.92]]) { B(x0, x0 + 0.14, y0, y0 + 0.16, 0.15, 0.2, P.toile, tronc, 407); B(x0, x0 + 0.14, y0, y0 + 0.16, -0.2, -0.15, P.toile, tronc, 407); }
  niv = 1;
  B(0.04, 0.055, 1.458, 1.468, 0.1, 0.2, P.os, tete, 408);                                  // 8 la cigarette
  cote(s => B(...x(s, 0.14, 0.2), 0.7, 0.88, 0.17, 0.22, P.metal, tronc, 409));           // 9 les grenades
  niv = 0;
  B(-0.375, -0.245, 1.22, 1.34, -0.09, 0.09, P.os, brasG, 410);                              // 10 le brassard
  B(-0.11, 0.11, 1.38, 1.46, -0.11, 0.11, P.claire, tete, 411);                             // 11 le cache-nez
  // les pansements des blessés
  B(-0.375, -0.245, 1.1, 1.24, -0.085, 0.085, P.os, brasG, 601);
  B(-0.215, -0.015, 0.62, 0.78, -0.11, 0.11, P.os, cuisseG, 602);
  B(-0.112, 0.112, 1.55, 1.64, -0.112, 0.112, P.os, tete, 603);
  return L;
}

// La géométrie : quatre faces par boîte (dessus, devant, est, ouest, comme les soldats du jeu : DoubleSide cache le reste), ou cinq (`complet` : le derrière aussi, pour la fabrique qu'on fait tourner)
// `filtre(boite)` : ne garder que certaines boîtes (un maillage par option : le corps seul, puis chaque coiffe, barbe ou accessoire dans son propre maillage, qui ne porte que ceux qui l'ont)
// `niveau` : 'fin' (défaut : les boîtes de niveau 0 et 1) ou 'moyen' (0 et 2 : le niveau intermédiaire, de 12 à 16 px/m)
export function modeleArticule({ complet = false, filtre = null, niveau = 'fin' } = {}) {
  const pos = [], part = [], os = [], show = [], nor = [];
  let nBoites = 0, nTours = 0;
  for (const [x0, x1, y0, y1, z0, z1, p, o, s, haut, avant, rot, , tourne] of boites().filter(b => (niveau === 'moyen' ? b[12] !== 1 : b[12] !== 2) && (!filtre || filtre(b)))) {
    if (tourne) {      // un profil tourné : une bande de quadrilatères par paire de points du profil, `n` pans autour de l'axe de la tête
      if (tourne.prisme) {      // un profil extrudé d'avant en arrière : les côtés (pas le dessous), la face avant, et la face arrière pour `complet`
        const Q = tourne.prisme, za = tourne.z0, zb = tourne.z1, m = Q.length;
        const tri = (A, B, C, k, n3) => { for (const v of [A, B, C]) { pos.push(...v); part.push(k); os.push(o); show.push(s); nor.push(...n3); } };
        for (let i = 0; i < m; i++) {
          const [ax, ay] = Q[i], [bx, by] = Q[(i + 1) % m], l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l;
          if (ny < -0.5) continue;
          const k = ny > 0.5 ? haut : p;
          tri([ax, ay, za], [bx, by, za], [bx, by, zb], k, [nx, ny, 0]); tri([ax, ay, za], [bx, by, zb], [ax, ay, zb], k, [nx, ny, 0]);
        }
        for (let i = 1; i < m - 1; i++) { tri([...Q[0], zb], [...Q[i], zb], [...Q[i + 1], zb], avant, [0, 0, 1]); if (complet) tri([...Q[0], za], [...Q[i + 1], za], [...Q[i], za], p, [0, 0, -1]); }
        nTours++; continue;
      }
      const { profil: Pr, n, lisse, decal = 0, avant: pAvant = null, dos = false } = tourne, pt = (k, j) => { const a = 2 * Math.PI * j / n + decal, c = Math.cos(a), sn = Math.sin(a), [r, y, kav = 1, kar = 1] = Pr[k]; return [r * sn, y, r * c * (c > 0 ? kav : kar)]; };
      const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
      const yc = Pr[0][1] - 0.02, nv = v => nrm([v[0], v[1] - yc, v[2]]);      // (lissé : la normale du sommet part du centre du casque)
      for (let k = 0; k < Pr.length - 1; k++) for (let j = 0; j < n; j++) {
        if (dos && Math.cos(2 * Math.PI * (j + 0.5) / n + decal) > 0.3) continue;      // (les cheveux de la nuque : pas devant le visage)
        const a = pt(k, j), b = pt(k, j + 1), cc = pt(k + 1, j + 1), d = pt(k + 1, j);
        const fn = nrm([(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])]);
        const f = fn[1] < 0 && k > 0 ? fn.map(x => -x) : fn;
        const kf = pAvant !== null && f[2] > 0.5 ? pAvant : p;      // (la tête : les faces tournées vers l'avant portent le visage)
        for (const v of [a, b, cc, a, cc, d]) { pos.push(...v); part.push(kf); os.push(o); show.push(s); nor.push(...(lisse ? nv(v) : f)); }
      }
      nTours++; continue;
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, c = Math.cos(rot || 0), sn = Math.sin(rot || 0);
    const r = v => rot ? [cx + (v[0] - cx) * c + (v[2] - cz) * sn, v[1], cz - (v[0] - cx) * sn + (v[2] - cz) * c] : v;      // une boîte tournée de 45° autour de y : les anneaux octogonaux des casques
    // la normale de la face (tournée avec la boîte) : l'éclairage de relief se calcule par sommet, face par face (les dérivées de l'écran faisaient du bruit à 40 pixels de haut)
    const q = (a, b, cc, d, k, nx, ny, nz) => { pos.push(...r(a), ...r(b), ...r(cc), ...r(a), ...r(cc), ...r(d)); const mx = nx * c + nz * sn, mz = -nx * sn + nz * c; for (let n = 0; n < 6; n++) { part.push(k); os.push(o); show.push(s); nor.push(mx, ny, mz); } };
    q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], haut, 0, 1, 0);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], avant, 0, 0, 1);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], p, 1, 0, 0);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], p, -1, 0, 0);
    if (complet) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], p, 0, 0, -1);
    nBoites++;
  }
  return { position: new Float32Array(pos), part: new Float32Array(part), os: new Float32Array(os), show: new Float32Array(show), nor: new Float32Array(nor), triangles: pos.length / 9, boites: nBoites, tours: nTours };
}

// Les triangles qu'un homme dessine vraiment (les autres sont aplatis par le nuanceur : ils coûtent leurs sommets, pas leurs pixels)
export function trianglesVisibles(a, camp, blessure = 0, { complet = false, niveau = 'fin' } = {}) {
  let n = 0;
  for (const b of boites()) if ((niveau === 'moyen' ? b[12] !== 1 : b[12] !== 2) && voir(b[8], a, camp, blessure)) n += b[13]?.prisme ? 2 * b[13].prisme.length + (b[13].prisme.length - 2) * (complet ? 2 : 1) : b[13] ? 2 * b[13].n * (b[13].profil.length - 1) : complet ? 10 : 8;
  return n;
}

// ─── le nuanceur ───
export const VERT = `
  attribute float aPart; attribute float aOs; attribute float aShow; attribute vec3 aNor;
  attribute vec3 aPos; attribute float aCamp; attribute float aWound; attribute vec4 aCap; attribute float aGrade;
  attribute vec4 aPose; attribute vec4 aBody; attribute vec4 aLook; attribute vec4 aLook2;
  uniform float uShade; uniform float uVoir; uniform float uLibre; uniform float uP[28]; uniform float uTex; uniform sampler2D uPoses;
  varying float vPart; varying float vCamp; varying vec2 vFace; varying float vShade; varying vec4 vLook; varying vec4 vLook2; varying vec2 vMonde; varying float vBas; varying vec4 vSang; varying float vSangH;
  float sl, st, wd, vt;
  // un angle de la pose libre : dans la texture des poses (le jeu : une ligne par homme, lue par l'indice d'instance, 4 champs par texel) ou dans uP (l'atelier)
  float P(int i) { return uTex > 0.5 ? texelFetch(uPoses, ivec2(i >> 2, gl_InstanceID), 0)[i & 3] : uP[i]; }
  bool voir(float code) {
    float genre = floor(code / 100.0 + 0.001), v = code - genre * 100.0;
    float coiffe = aLook.x, cheveux = aLook.y, barbe = aLook.w, rang = aGrade;
    float camp = aCamp > 1.5 ? aCamp - 2.0 : aCamp;
    if (genre < 0.5) return true;
    if (genre < 1.5) return abs(coiffe - v) < 0.5;
    if (genre < 2.5) return abs(cheveux - v) < 0.5 && abs(aWound - 3.0) < 0.5;
    if (genre < 3.5) return abs(barbe - v) < 0.5;
    if (genre < 4.5) return mod(floor(aLook2.x / exp2(v) + 0.001), 2.0) > 0.5;
    if (genre < 5.5) return abs(camp - v) < 0.5;
    if (genre < 6.5) return abs(aWound - v) < 0.5;
    if (genre < 7.5) return cheveux > 0.5;
    if (genre < 10.5) return rang < 2.5;
    if (genre < 11.5) return rang > 2.5;
    if (genre < 15.5) return abs(aWound - 3.0) > 0.5 && (v > 1.5 || abs(camp - v) < 0.5);
    if (genre < 16.5) return false;
    if (genre < 17.5) return camp < 0.5 && rang < v + 0.5;
    if (genre < 18.5) return camp > 0.5 && rang < v + 0.5;
    if (genre < 19.5) return false;
    if (genre < 20.5) return camp < 0.5 && rang > 2.5 && rang < v + 0.5;
    return camp > 0.5 && rang > 2.5 && rang < v + 0.5;
  }
  vec3 mp(vec3 p, float xs, float zs) { float y = p.y <= 0.9 ? p.y * sl : 0.9 * sl + (p.y - 0.9) * st; return vec3(p.x * xs, y, p.z * zs); }
  vec3 rx(vec3 p, vec3 pv, float a) { vec3 d = p - pv; float c = cos(a), s = sin(a); return pv + vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s); }
  vec3 rz(vec3 p, vec3 pv, float a) { vec3 d = p - pv; float c = cos(a), s = sin(a); return pv + vec3(d.x * c - d.y * s, d.x * s + d.y * c, d.z); }
  vec3 ry(vec3 p, vec3 pv, float a) { vec3 d = p - pv; float c = cos(a), s = sin(a); return pv + vec3(d.x * c + d.z * s, d.y, d.z * c - d.x * s); }
  void main() {
    // une boîte qu'il n'a pas : hors de l'écran tout de suite, sans calculer sa pose (uVoir : 0 pour les maillages d'une option, dont tous les hommes ont la boîte)
    if (uVoir > 0.5 && !voir(aShow)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float b = floor(aOs + 0.5);
    vPart = aPart; vCamp = aCamp; vLook = aLook; vLook2 = aLook2;
    vFace = vec2((position.x + 0.1) / 0.2, (position.y - 1.42) / 0.22);
    // la carrure : la hauteur (jambes et tronc ne grandissent pas pareil), la largeur des épaules, le ventre, la tête
    sl = aBody.x * aBody.z; st = aBody.x * (1.0 + (1.0 - aBody.z) * 0.6); wd = aBody.y; vt = aLook2.w;
    bool jambeOs = b > 5.5 && b < 11.5;
    float xs = b > 0.5 && b < 1.5 ? 1.0 : (jambeOs ? sqrt(wd) : wd);
    float zs = (b < 0.5 || b > 12.5) ? vt : 1.0;
    vec3 p0 = position;
    if (b > 0.5 && b < 1.5) p0 = vec3(0.0, 1.42, 0.0) + (p0 - vec3(0.0, 1.42, 0.0)) * aBody.w;
    vec3 p = mp(p0, xs, zs);
    // la pose : la vitesse (aPose.x), le tir (aPose.y), l'accroupi (aPose.z), couché (aPose.w) ; la blessure (aWound : 1 bras, 2 jambe, 3 tête)
    bool tex = uTex > 0.5, libre = uLibre > 0.5 || tex;      // la pose libre (l'atelier d'animation) : les angles viennent de uP (js/pose-soldat.js), dans l ordre de NOMS_CHAMPS
    float vit = max(aPose.x, 0.0), v = min(1.0, vit), tapi = aPose.z, couche = libre ? P(21) : aPose.w;
    // le tir (aPose.y) : de 0 à 1, l'épaule ; −1 le feu retenu (le fusil baissé) ; de 2 à 3 le corps à corps (2 + la poussée) ; un officier (le pistolet) tire d'une main dans tous les cas
    bool pistolet = aGrade < 2.5;
    float tirR = aPose.y;
    bool melee = tirR > 1.5 && !pistolet;
    bool retenu = tirR < -0.5 && !pistolet;
    float tir = melee ? 0.0 : clamp(tirR, 0.0, 1.0);
    float pouss = melee ? clamp(tirR - 2.0, 0.0, 1.0) : 0.0;
    float sph = aCap.z, cph = aCap.w;      // le sinus et le cosinus de la phase de la marche : tirés une fois par homme (le processeur), pas par sommet
    bool genou = aWound > 1.5 && aWound < 2.5 && vit < 0.15;
    float lean = 0.07 * v + 0.12 * tir + 0.55 * tapi + (genou ? 0.35 : 0.0) + (melee ? 0.22 + 0.15 * pouss : 0.0) + (retenu ? 0.03 : 0.0);
    if (libre) lean = P(0);
    vec3 hanche = mp(vec3(0.0, 0.9, 0.0), 1.0, 1.0);
    bool gauche = (b > 1.5 && b < 3.5) || (b > 5.5 && b < 8.5);
    if (jambeOs) {
      float cote = gauche ? -1.0 : 1.0;
      float sg = gauche ? 1.0 : -1.0;       // (la jambe droite est en opposition de phase)
      float hip = sg * sph * 0.55 * v, kn = 0.9 * v * max(0.0, sg * cph);
      hip += tapi * 1.05; kn += tapi * 1.9;
      if (melee) { hip = gauche ? 0.55 + 0.2 * pouss : -0.4; kn = gauche ? 0.5 + 0.2 * pouss : 0.35; }      // le fente : la jambe gauche devant, la droite en arrière
      if (couche > 0.5) { hip = gauche ? 0.3 : 0.0; kn = gauche ? 0.7 : 0.1; }
      if (genou) { hip = gauche ? 0.2 : 1.3; kn = gauche ? 2.0 : 1.5; }
      float che = (kn - hip) * 0.8;
      if (libre) { hip = gauche ? P(2) : P(5); kn = gauche ? P(3) : P(6); che = gauche ? P(4) : P(7); }
      vec3 hp = mp(vec3(cote * 0.11, 0.9, 0.0), sqrt(wd), 1.0), kp = mp(vec3(cote * 0.11, 0.5, 0.0), sqrt(wd), 1.0), ap = mp(vec3(cote * 0.11, 0.08, 0.0), sqrt(wd), 1.0);
      if ((b > 7.5 && b < 8.5) || b > 10.5) p = rx(p, ap, che);
      if ((b > 6.5 && b < 8.5) || b > 9.5) p = rx(p, kp, -kn);
      p = rx(p, hp, hip);
    }
    bool brasOs = b > 1.5 && b < 5.5;
    if (brasOs) {
      float cote = gauche ? -1.0 : 1.0;
      float sa = gauche ? -sph : sph;       // (le bras balance à l'opposé de la jambe du même côté)
      float sh = sa * 0.5 * v, el = 0.25 + 0.35 * v * max(0.0, sa), conv = 0.0;
      sh = mix(sh, pistolet ? (gauche ? 0.25 : 1.2) : 1.35, tir); el = mix(el, pistolet ? (gauche ? 0.5 : 0.4) : (gauche ? 0.35 : 0.7), tir); conv = tir * (pistolet ? (gauche ? 0.0 : -0.15) : (gauche ? 0.6 : -0.5));
      sh = mix(sh, 0.7, tapi); el = mix(el, 1.5, tapi);
      if (retenu) { sh = 0.5; el = gauche ? 1.0 : 0.8; conv = gauche ? 0.5 : -0.3; }          // le feu retenu : les mains devant les hanches, sur le fusil baissé
      if (melee) { sh = 1.0; el = gauche ? 0.45 : 0.6; conv = gauche ? 0.55 : -0.45; }        // la mêlée : les bras tendus devant, tenant le fusil
      if (couche > 0.5) { sh = 0.0; el = 0.1; }
      if (aWound > 0.5 && aWound < 1.5 && gauche) { sh = 0.5; el = 1.9; conv = 0.6; }
      if (libre) { sh = gauche ? P(8) : P(11); el = gauche ? P(9) : P(12); conv = gauche ? P(10) : P(13); }
      vec3 sp = mp(vec3(cote * 0.30, 1.38, 0.0), wd, 1.0), ep = mp(vec3(cote * 0.30, 1.08, 0.0), wd, 1.0);
      if ((b > 2.5 && b < 3.5) || b > 4.5) p = rx(p, ep, el);
      p = rx(p, sp, sh);
      p = ry(p, sp, conv);
    }
    // le fusil : en bandoulière, ou à l'épaule quand il tire
    if (b > 11.5 && b < 12.5) {
      if (libre) {
        vec3 fp = mp(vec3(0.0, P(17), 0.0), 1.0, 1.0);
        p.x += P(15) * wd; p = rx(p, fp, P(14));
        vec3 fc = vec3((0.395 + P(15)) * wd, fp.y, 0.0);       // le centre des deux rotations de plus : l axe du fusil, décalé comme lui
        if (abs(P(23)) > 0.00001) p = ry(p, fc, P(23));
        if (abs(P(24)) > 0.00001) p = rz(p, fc, P(24));
        p.z += P(16); p.y += P(22);
      }
      else if (melee) { p.x -= 0.3 * wd; p = rx(p, mp(vec3(0.0, 0.95, 0.0), 1.0, 1.0), -1.45); p.z += 0.5 * pouss; }       // à l'horizontale devant lui, la baïonnette vers l'adversaire, d'un demi-mètre à chaque poussée
      else if (retenu) { p.x -= 0.18 * wd; p = rx(p, mp(vec3(0.0, 0.9, 0.0), 1.0, 1.0), -1.9); }                     // baissé en travers des hanches, le canon devant
      else { p.x -= 0.28 * tir * wd; p = rx(p, mp(vec3(0.0, 1.3, 0.0), 1.0, 1.0), -1.45 * tir); }
    }
    // les basques de la vareuse : elles suivent les cuisses à moitié quand l'homme s'accroupit ou s'agenouille
    if (b > 12.5) p = rx(p, hanche, libre ? P(20) : 0.75 * tapi + (genou ? 0.4 : 0.0));
    // la tête penchée (blessure à la tête)
    if (b > 0.5 && b < 1.5 && (tex ? abs(P(1)) > 0.00001 : (libre || aWound > 2.5))) p = rx(p, mp(vec3(0.0, 1.42, 0.0), 1.0, 1.0), -(libre ? P(1) : 0.45));      // (positif : la tête baissée ; v0.142.3, elle se relevait)
    // le buste penché autour de la hanche (le tronc, la tête, les bras, le fusil, les basques)
    bool haut = b < 5.5 || b > 11.5;
    if (haut) p = rx(p, hanche, -lean);      // (v0.142.3 : le signe était inversé : un buste positif, censé se pencher en avant, partait en arrière ; l'accroupi s'asseyait sur ses talons)
    if ((melee || libre) && haut && !(b > 11.5 && b < 12.5)) p.z += (libre ? P(19) : 0.2 * pouss) * max(0.0, p.y - 0.6);      // le buste part avec la poussée
    // (v0.141.2) la démarche : le haut tourné contre les hanches, penché de côté, puis le poids reporté sur une jambe (les pieds restent, la hanche glisse) ; mêmes rotations que cadre de js/pose-soldat.js
    if (libre && haut) { if (abs(P(25)) > 0.00001) p = ry(p, hanche, P(25)); if (abs(P(26)) > 0.00001) p = rz(p, hanche, P(26)); }
    if (libre && abs(P(27)) > 0.00001) p.x += P(27) * clamp(p.y / hanche.y, 0.0, 1.0);
    p.y -= libre ? P(18) : 0.44 * tapi + (genou ? 0.42 : 0.0);
    // couché sur le dos, la tête vers l'arrière
    // (v0.145.2) couché = 2q + a : le corps tourne vers son côté (q : 0 le dos, 1 le ventre, 2 et 3 les flancs), bascule de a × 90° autour de ses pieds, revient, se soulève ; 1 : sur le dos, comme avant
    if (couche > 0.001) {
      float cq = min(3.0, floor(couche * 0.5 + 0.0001)), ca = min(1.0, couche - 2.0 * cq);
      float phi = cq < 0.5 ? 0.0 : cq < 1.5 ? 3.14159265 : cq < 2.5 ? 1.57079633 : -1.57079633;
      p = ry(p, vec3(0.0), phi); p = rx(p, vec3(0.0), 1.5708 * ca); p = ry(p, vec3(0.0), -phi);
      p.y += ca * (cq < 0.5 ? 0.16 : cq < 1.5 ? 0.18 : 0.24);
    }
    // le cap
    float c = aCap.x, s = aCap.y;
    p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c);
    // l'éclairage de relief (au labo et pour les hommes articulés, uShade : 0 redonne les aplats) : le dessus plus clair, les côtés plus sombres, d'après la normale de la face tournée par le cap
    vec3 nw = vec3(aNor.x * c + aNor.z * s, aNor.y, -aNor.x * s + aNor.z * c);
    vShade = mix(1.0, 0.58 + 0.42 * max(dot(nw, normalize(vec3(-0.35, 0.8, 0.5))), 0.0), uShade);
    vMonde = (p + aPos).xz; vBas = p.y; vSang = vec4(position, aWound); vSangH = fract(aBody.x * 71.3 + aBody.y * 37.7 + aBody.w * 13.1);      // (v0.140.2) le sang : la place du point dans le modèle, la blessure + le niveau de sang, un nombre par homme
    gl_Position = projectionMatrix * viewMatrix * vec4(p + aPos, 1.0);
  }`;

export const FRAG = `
  uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uOmbre; uniform vec3 uSel; uniform vec3 uJambes; uniform vec3 uBois; uniform vec3 uToile; uniform vec3 uCuir; uniform vec3 uBotte; uniform vec3 uMetal; uniform vec3 uTrait;
  uniform vec3 uPeau[3]; uniform vec3 uMarque[3]; uniform vec3 uCh[5];
  uniform sampler2D uAO; uniform float uAOon, uSunOn, uAbriOn; uniform vec2 uTaille;
  varying float vPart; varying float vCamp; varying vec2 vFace; varying float vShade; varying vec4 vLook; varying vec4 vLook2; varying vec2 vMonde; varying float vBas; varying vec4 vSang; varying float vSangH;
  uniform sampler2D uSol; uniform float uBoue, uMouille; uniform float uSang, uSangCell; uniform vec3 uSangCoul; uniform float uVarTon;
  // le visage : une grille de 12 × 12 cases (1,7 cm chacune) ; yeux (le blanc et la pupille), paupières, sourcils, nez, bouche, rides (vLook2.z : yeux + 3 nez + 9 bouche + 27 sourcils + 81 rides)
  bool dans(int iu, int a, int b) { return iu >= a && iu <= b; }
  vec3 visage(vec3 peau, vec3 marque, vec3 cheveux) {
    float t = vLook2.z;
    float yeux = mod(t, 3.0), nez = mod(floor(t / 3.0), 3.0), bouche = mod(floor(t / 9.0), 3.0), sourcils = mod(floor(t / 27.0), 3.0), rides = floor(t / 81.0);
    int iu = int(floor(clamp(vFace.x, 0.0, 0.999) * 12.0)), iv = int(floor(clamp(vFace.y, 0.0, 0.999) * 12.0));
    int a = (yeux > 0.5 && yeux < 1.5) ? 3 : 2;           // la case extérieure de l'œil gauche ; l'œil droit lui répond : jamais collés (au moins deux cases entre eux)
    int er = yeux > 1.5 ? 7 : 6;                          // la rangée des yeux (au milieu de la tête)
    vec3 c = peau;
    bool ogauche = dans(iu, a, a + 1), odroit = dans(iu, 10 - a, 11 - a);
    bool oeil = ogauche || odroit;
    if (vLook.y > 0.5 && iv >= 11) c = cheveux;                                  // la racine des cheveux, sous le casque
    // les rides : le pli du nez à la bouche, les pattes d'oie, le front
    if (rides > 0.5) {
      if ((iu == 2 || iu == 9) && iv >= 2 && iv <= 4) c = marque;
      if (iv == er && (iu == a - 1 || iu == 12 - a)) c = marque;
    }
    if (rides > 1.5 && iv == 10 && dans(iu, 3, 8) && mod(float(iu), 2.0) < 0.5) c = marque;
    // la paupière et l'œil : le blanc, la pupille du côté du nez
    if (iv == er + 1 && oeil) c = marque;
    if (iv == er && oeil) c = (iu == a + 1 || iu == 10 - a) ? uOmbre : (vLook2.y < 0.5 ? uMetal : uSel);          // le blanc de l'œil : brume sur la peau pâle, os sur les autres
    // les sourcils : fins (une rangée) ou épais (deux)
    bool sg = dans(iu, a - 1, a + 2), sd = dans(iu, 9 - a, 12 - a);
    if (sourcils > 0.5 && (sg || sd) && (iv == er + 2 || (sourcils > 1.5 && iv == er + 3))) c = cheveux;
    // le nez : les narines, l'arête dans l'ombre, les ailes, la base large
    if (iv == er - 2 && dans(iu, 5, 6)) c = marque;
    if (nez > 0.5 && iu == 5 && iv == er - 1) c = marque;
    if (nez > 0.5 && iv == er - 2 && (iu == 4 || iu == 7)) c = marque;
    if (nez > 1.5 && iv == er - 3 && dans(iu, 4, 7)) c = marque;
    // la bouche : le pli, la lèvre inférieure, les commissures
    bool large = bouche > 1.5;
    bool pli = (bouche < 0.5) ? dans(iu, 4, 7) : dans(iu, 3, 8);
    if (iv == 2 && pli) c = uTrait;
    if (bouche > 0.5 && iv == 1 && (large ? dans(iu, 3, 8) : dans(iu, 4, 7))) c = marque;
    if (large && iv == 3 && (iu == 3 || iu == 8)) c = marque;
    return c;
  }
  void main() {
    float k = floor(vPart + 0.5);
    bool sel = vCamp > 1.5;
    float camp = sel ? vCamp - 2.0 : vCamp;
    vec3 camps = camp > 0.5 ? uEux : uNous;
    vec3 peau = uPeau[int(vLook2.y + 0.5)], marque = uMarque[int(vLook2.y + 0.5)], cheveux = uCh[int(vLook.z + 0.5)];
    vec3 c = camps;
    if (k == 2.0) c = sel ? uSel : camps;
    else if (k == 4.0) c = uBois;
    else if (k == 5.0) c = uToile;
    else if (k == 6.0 || k == 9.0) c = peau;
    else if (k == 7.0) c = uCuir;
    else if (k == 8.0) c = camp > 0.5 ? uBotte : uCuir;           // les brodequins français sont bruns, les bottes allemandes noires
    else if (k == 10.0) c = cheveux;
    else if (k == 12.0) c = uMetal;
    else if (k == 14.0) c = uTrait;
    else if (k == 15.0) c = uSel;
    else if (k == 17.0) c = uMetal;
    else if (k == 16.0) c = gl_FrontFacing ? visage(peau, marque, cheveux) : cheveux;
    if (uVarTon > 0.0 && k != 15.0) c *= 1.0 + uVarTon * (vSangH * 2.0 - 1.0);      // (labo) le ton de chacun
    if (uBoue > 0.0 && k != 15.0) {      // (labo, éteint) la boue sur les hommes : voir shaders.js, soldatMat (vBas : la hauteur du point au-dessus de ses pieds, pose comprise)
      vec3 solB = texture2D(uSol, vec2(vMonde.x / uTaille.x, vMonde.y / uTaille.y * 0.5)).rgb;
      c = mix(c, solB, uBoue * (0.22 + 0.68 * (1.0 - smoothstep(0.15, 1.15, vBas))));
      c *= 1.0 - 0.25 * uMouille;
    }
    if (uSang > 0.0 && vSang.w > 0.05 && k != 15.0 && k != 12.0 && k != 17.0) {      // (v0.140.2) le sang : voir shaders.js, soldatMat
          float blS = floor(vSang.w + 0.05), sgS = (vSang.w - blS) * 2.5, qS = 0.0;
          vec3 cel = floor(vec3(vSang.x, vSang.y, vSang.z) / uSangCell);
          // (v0.148.1, Jérôme : « le sang est trop marqué sur les blessés, le limiter autour des blessures ») : autour du pansement seulement, plus dense au milieu, nul à 12 cm de son bord
          if (blS == 1.0 && vSang.x < -0.17) qS = 0.5 * (1.0 - smoothstep(0.07, 0.19, abs(vSang.y - 1.07)));                 // le bras gauche (le pansement : 1,00 à 1,14 m)
          else if (blS == 2.0 && vSang.x < 0.03) qS = 0.5 * (1.0 - smoothstep(0.08, 0.2, abs(vSang.y - 0.5)));             // la cuisse gauche (0,42 à 0,58 m)
          else if (blS == 3.0) qS = 0.45 * (1.0 - smoothstep(0.06, 0.16, abs(vSang.y - 1.52)));                           // la tête (le bandeau : 1,47 à 1,56 m), plus rien sur les épaules
          if (sgS > 0.0 && vSang.y > 0.55 && vSang.y < 1.5) qS = max(qS, 0.42 * sgS);                  // le corps à corps : le buste, les bras, le haut des cuisses
          if (fract(sin(dot(cel, vec3(12.9898, 78.233, 37.719)) + vSangH * 91.7) * 43758.5453) < qS) c = mix(c, uSangCoul, uSang);
    }
    if (uSunOn + uAOon + uAbriOn > 0.5) {      // (session 2, éteint) la lumière du sol lue à la place de l'homme : voir shaders.js, soldatMat
      vec4 Lm = texture2D(uAO, vMonde / uTaille); float fl = 1.0;
      if (uSunOn > 0.5) fl *= 0.72 + 0.28 * Lm.r;
      if (uAOon > 0.5) fl *= 0.65 + 0.35 * pow(Lm.g, 1.3);
      if (uAbriOn > 0.5) fl *= mix(0.4, 1.0, clamp(Lm.b / 0.941, 0.0, 1.0));
      c *= fl;
    }
    gl_FragColor = vec4(c * vShade, 1.0);
  }`;

// L'ombre au sol (le jeu seulement) : un quadrilatère par homme, comme celle des soldats du jeu : la couleur du sol un ton plus sombre (la texture `uSol`), fondue vers son bout, qui suit le soleil (`uSoleil`)
export const OMBRE_VERT = `
  attribute vec3 aPos; attribute vec4 aBody;
  uniform vec2 uSoleil;
  varying vec2 vXZ; varying float vLong;
  void main() {
    vec2 d = length(uSoleil) > 0.05 ? normalize(uSoleil) : vec2(0.6, 0.8);
    vec2 xz = vec2(-d.y, d.x) * position.x * aBody.y + (position.y > 0.5 ? uSoleil * 1.7 + d * 0.1 : -d * 0.05);
    vXZ = xz + aPos.xz; vLong = position.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(xz.x + aPos.x, aPos.y + 0.03, xz.y + aPos.z, 1.0);
  }`;
export const OMBRE_FRAG = `
  uniform sampler2D uSol; uniform vec2 uTaille;
  varying vec2 vXZ; varying float vLong;
  void main() { gl_FragColor = vec4(texture2D(uSol, vec2(vXZ.x / uTaille.x, (vXZ.y / uTaille.y + 1.0) * 0.5)).rgb, 0.95 - 0.6 * vLong); }`;

// La pose libre (l'atelier d'animation) : `pose` est un objet de js/pose-soldat.js (un angle par champ de `NOMS_CHAMPS`), ou null pour revenir aux poses du jeu (la marche, le tir…, calculées dans le nuanceur)
export function poserLibre(materiel, pose) {
  const u = materiel.uniforms;
  u.uLibre.value = pose ? 1 : 0;
  if (pose) NOMS_CHAMPS.forEach((c, i) => { u.uP.value[i] = pose[c] ?? 0; });
}

// ─── three.js : le matériau et les instances ───
// `col(lettre)` : une couleur de la palette (celle de creerRendu ou de la fabrique) ; `partages` : des uniformes du jeu à partager (`uSoleil`, `uSol`, `uTaille` : l'ombre ; l'horloge de la marche passe par `h.temps` à l'écriture de chaque homme) ;
// `ombreSeule` : le maillage des ombres au sol (le jeu), et rien d'autre
// `translucide` (l'atelier d'animation) : un uniforme `uAlpha` règle l'opacité du soldat ; sans lui le nuanceur reste exactement celui du jeu (le labo lumière le porte par remplacement de texte)
export function creerSoldatArticule(THREE, col, { complet = false, ombrage = 0, filtre = null, partages = {}, ombreSeule = false, niveau = 'fin', translucide = false, texturePoses = false } = {}) {
  const M = ombreSeule ? ombreEtModele(THREE) : modeleArticule({ complet, filtre, niveau });
  const materiel = ombreSeule
    ? new THREE.ShaderMaterial({ uniforms: { uSoleil: partages.uSoleil ?? { value: new THREE.Vector2(0.5, 0.6) }, uSol: partages.uSol ?? { value: new THREE.DataTexture(new Uint8Array([70, 66, 50, 255]), 1, 1) }, uTaille: partages.uTaille ?? { value: new THREE.Vector2(400, 300) } },
      vertexShader: OMBRE_VERT, fragmentShader: OMBRE_FRAG, side: THREE.DoubleSide, transparent: true })
    : new THREE.ShaderMaterial({
      uniforms: {
        uNous: { value: col('n') }, uEux: { value: col('x') }, uOmbre: { value: col('t') }, uSel: { value: col('o') }, uJambes: { value: col('s') }, uBois: { value: col('t') }, uToile: { value: col('g') },
        uCuir: { value: col('b') }, uBotte: { value: col('t') }, uMetal: { value: col('r') }, uTrait: { value: col('s') },
        uPeau: { value: ['o', 'r', 'g'].map(col) }, uMarque: { value: ['g', 'g', 'b'].map(col) }, uCh: { value: ['t', 's', 'b', 'g', 'r'].map(col) },
        uShade: { value: ombrage }, uVoir: { value: filtre ? 0 : 1 }, uLibre: { value: 0 }, uP: { value: new Array(28).fill(0) }, uTex: { value: 0 }, uPoses: { value: null }, uAlpha: { value: 1 },
        uSol: partages.uSol ?? { value: null }, uBoue: partages.uBoue ?? { value: 0 }, uMouille: partages.uMouille ?? { value: 0 }, uSang: partages.uSang ?? { value: 0 }, uVarTon: partages.uVarTon ?? { value: 0 }, uSangCell: partages.uSangCell ?? { value: 0.11 }, uSangCoul: partages.uSangCoul ?? { value: new THREE.Color(0) },
        ...(partages.uAO ? { uAO: partages.uAO, uAOon: partages.uAOon, uSunOn: partages.uSunOn, uAbriOn: partages.uAbriOn, uTaille: partages.uTaille } : { uAO: { value: null }, uAOon: { value: 0 }, uSunOn: { value: 0 }, uAbriOn: { value: 0 }, uTaille: { value: new THREE.Vector2(1, 1) } }),
      },
      vertexShader: VERT, fragmentShader: translucide ? `uniform float uAlpha;\n${FRAG.replace('gl_FragColor = vec4(c * vShade, 1.0);', 'gl_FragColor = vec4(c * vShade, uAlpha);')}` : FRAG, side: THREE.DoubleSide,
    });
  if (ombreSeule && !partages.uSol) materiel.uniforms.uSol.value.needsUpdate = true;
  // un lot de `n` hommes : les tampons d'instance et l'écriture d'un homme
  function instances(n) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(M.position, 3));
    if (!ombreSeule) {
      g.setAttribute('aPart', new THREE.BufferAttribute(M.part, 1));
      g.setAttribute('aOs', new THREE.BufferAttribute(M.os, 1));
      g.setAttribute('aShow', new THREE.BufferAttribute(M.show, 1));
      g.setAttribute('aNor', new THREE.BufferAttribute(M.nor, 3));
    }
    const T = { pos: new Float32Array(n * 3), camp: new Float32Array(n), blessure: new Float32Array(n), cap: new Float32Array(n * 4), grade: new Float32Array(n), pose: new Float32Array(n * 4), corps: new Float32Array(n * 4), aspect: new Float32Array(n * 4), aspect2: new Float32Array(n * 4) };
    const A = (nom, arr, k) => { const a = new THREE.InstancedBufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nom, a); return a; };
    const attrs = ombreSeule ? [A('aPos', T.pos, 3), A('aBody', T.corps, 4)]
      : [A('aPos', T.pos, 3), A('aCamp', T.camp, 1), A('aWound', T.blessure, 1), A('aCap', T.cap, 4), A('aGrade', T.grade, 1), A('aPose', T.pose, 4), A('aBody', T.corps, 4), A('aLook', T.aspect, 4), A('aLook2', T.aspect2, 4)];
    // la texture des poses (le jeu, `texturePoses`) : 7 texels RGBA flottants de large, une ligne par homme (l'indice d'instance) ; le nuanceur n'y lit que les texels de l'os qu'il plie
    let poses = null, texture = null;
    if (texturePoses && !ombreSeule) {
      poses = new Float32Array(n * FLOTTANTS);
      texture = new THREE.DataTexture(poses, TEXELS, n, THREE.RGBAFormat, THREE.FloatType);
      texture.minFilter = texture.magFilter = THREE.NearestFilter; texture.generateMipmaps = false; texture.needsUpdate = true;
      materiel.uniforms.uPoses.value = texture; materiel.uniforms.uTex.value = 1;
    }
    g.instanceCount = n;
    const mesh = new THREE.Mesh(g, materiel); mesh.frustumCulled = false;
    // h : { x, y, z, camp, vit, tir, tapi, couche, blessure, cap, aspect } (`aspect` : l'objet de js/aspect-soldat.js)
    // `pose` : la pose de l'homme déjà calculée (poseJeu), si plusieurs lots écrivent le même (l'équipe du jeu) ; sinon elle est calculée ici
    function ecrire(i, h, pose = null) {
      const a = h.aspect, c = a.carrure, t = a.traits;
      T.pos[i * 3] = h.x ?? 0; T.pos[i * 3 + 1] = h.y ?? 0; T.pos[i * 3 + 2] = h.z ?? 0;
      T.corps[i * 4] = c.taille; T.corps[i * 4 + 1] = c.epaules; T.corps[i * 4 + 2] = c.jambes; T.corps[i * 4 + 3] = c.tete;
      if (ombreSeule) return;
      T.camp[i] = h.camp ?? 0; T.blessure[i] = (h.blessure ?? 0) + 0.1 * (h.sang ?? 0);      // (+ 0,1 × le niveau de sang, 0 à 4 : les tests de la blessure tolèrent ±0,5)
       T.grade[i] = a.rang ?? 6;
      // le cap, et la phase de la marche (la même formule qu'avant : l'horloge de l'image, la position) : le cosinus et le sinus de chacun, une fois par homme
      const cap = h.cap ?? 0, ph = phaseDe(h);
      T.cap[i * 4] = Math.cos(cap); T.cap[i * 4 + 1] = Math.sin(cap); T.cap[i * 4 + 2] = Math.sin(ph); T.cap[i * 4 + 3] = Math.cos(ph);
      if (poses) poses.set(pose ?? poseJeu(h, T.cap[i * 4 + 2], T.cap[i * 4 + 3]), i * FLOTTANTS);
      T.pose[i * 4] = h.vit ?? 0; T.pose[i * 4 + 1] = h.tir ?? 0; T.pose[i * 4 + 2] = h.tapi ?? 0; T.pose[i * 4 + 3] = h.couche ?? 0;
      T.aspect[i * 4] = a.coiffe; T.aspect[i * 4 + 1] = a.cheveux; T.aspect[i * 4 + 2] = a.couleur; T.aspect[i * 4 + 3] = a.barbe;
      T.aspect2[i * 4] = a.acc; T.aspect2[i * 4 + 1] = a.peau; T.aspect2[i * 4 + 2] = t.yeux + 3 * t.nez + 9 * t.bouche + 27 * t.sourcils + 81 * (t.rides || 0); T.aspect2[i * 4 + 3] = c.ventre;
    }
    // envoyer au processeur graphique les `k` premiers hommes seulement
    function envoyer(k) { g.instanceCount = k; if (texture && k > 0) texture.needsUpdate = true; for (const at of attrs) { at.clearUpdateRanges(); at.addUpdateRange(0, k * at.itemSize); at.needsUpdate = true; } }
    return { geometrie: g, mesh, ecrire, envoyer, attrs };
  }
  return { materiel, instances, modele: M };
}
// le quadrilatère de l'ombre : 0,44 m de large, y = 1 : le bout (le nuanceur le pose selon le soleil)
function ombreEtModele() {
  const p = [-0.22, 0, 0, 0.22, 0, 0, 0.22, 1, 0, -0.22, 0, 0, 0.22, 1, 0, -0.22, 1, 0];
  return { position: new Float32Array(p), triangles: 2, boites: 0 };
}

// Les hommes d'un lot, le jeu : un maillage par option (le corps seul pour tous, puis chaque casque, barbe, accessoire, galon dans le sien, avec les seuls hommes qui l'ont : le schéma des pansements
// et des grades) et un maillage d'ombres. `capacite` : le nombre d'hommes au plus ; `ajouter(h)` écrit un homme (le même objet que `ecrire`), `fin()` envoie les tampons.
export function creerEquipeArticulee(THREE, col, { capacite, ombrage = 0, partages = {}, niveau = 'fin', texturePoses = false }) {
  const codes = [...new Set(boites().map(b => b[8]))].sort((a, b) => a - b);
  const groupes = [];
  for (const code of codes) {
    const S = creerSoldatArticule(THREE, col, { ombrage, filtre: b => b[8] === code, partages, niveau, texturePoses });
    if (!S.modele.triangles) continue;
    const lot = S.instances(capacite); lot.mesh.renderOrder = 2; lot.envoyer(0);
    groupes.push({ code, S, lot, n: 0 });
  }
  const O = creerSoldatArticule(THREE, col, { ombreSeule: true, partages });
  const ombres = O.instances(capacite); ombres.mesh.renderOrder = 1.9; ombres.envoyer(0);
  let nO = 0, nH = 0;      // les ombres écrites, les hommes écrits (un mort n'a pas d'ombre : compter les ombres cachait l'équipe quand on ne voyait que des morts, v0.160.1)
  const scratch = new Float32Array(FLOTTANTS);
  const meshes = [ombres.mesh, ...groupes.map(g => g.lot.mesh)];
  return {
    meshes,
    debut() { nO = 0; nH = 0; for (const g of groupes) g.n = 0; },
    ajouter(h) {
      if (nH >= capacite) return false;
      nH++;
      if (!h.sansOmbre) ombres.ecrire(nO++, h);      // (un mort n'a pas l'ombre d'un homme debout)
      const camp = (h.camp ?? 0) & 1;
      let pose = null;      // calculée une fois pour l'homme, copiée dans la texture de chaque maillage qui le dessine
      if (texturePoses) { if (h.pose) pose = h.pose; else { const ph = phaseDe(h); pose = poseJeu(h, Math.fround(Math.sin(ph)), Math.fround(Math.cos(ph)), scratch); } }       // `h.pose` : la pose du lecteur d'animations (animation-jeu.js), s'il en a une
      for (const g of groupes) if (g.n < capacite && voir(g.code, h.aspect, camp, h.blessure ?? 0)) g.lot.ecrire(g.n++, h, pose);
      return true;
    },
    fin() { ombres.envoyer(nO); for (const g of groupes) g.lot.envoyer(g.n); return nH; },
    get compte() { return nH; },
    get appels() { return groupes.length + 1; },
    dispose() { for (const m of meshes) m.geometry.dispose(); for (const g of groupes) g.S.materiel.dispose(); O.materiel.dispose(); },
  };
}
