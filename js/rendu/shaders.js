// Les programmes de nuanceur (GLSL) du rendu : du texte, rien d'autre. Un objet par matériau de rendu3d.js, avec son
// sommet (`v`) et son fragment (`f`) ; le texte est exactement celui d'avant la découpe.
export const solMat = {
  v: `
      attribute float aParoi; attribute vec2 aDecal; attribute float aFace; attribute vec2 aMur;
      varying vec2 vUV; varying vec2 vXZ; varying float vY; varying vec3 vMur;
      uniform vec2 uTaille; uniform float uSuivre; uniform vec2 uVersSoleil;
      void main() {
        // une paroi prend la couleur de la case au-dessus d'elle (aDecal : vers elle), en plus sombre (la moitié basse de la texture)
        vec2 xz = position.xz + aDecal;
        float sombre = aParoi;
        // (labo) les parois suivent le soleil : une paroi d'un demi-mètre ou plus (aFace 4 à 7) est sombre si elle tourne le dos au soleil, claire sinon ; le dessus (aFace 8) ne change pas
        if (uSuivre > 0.5 && aFace < 7.5) {
          float f = mod(aFace, 4.0);
          vec2 n = f < 0.5 ? vec2(0.0, 1.0) : f < 1.5 ? vec2(0.0, -1.0) : f < 2.5 ? vec2(1.0, 0.0) : vec2(-1.0, 0.0);      // sud, nord, est, ouest : où la paroi regarde
          sombre = aFace > 3.5 && dot(n, uVersSoleil) <= 0.0 ? 1.0 : 0.0;
        }
        vUV = vec2(xz.x / uTaille.x, (xz.y / uTaille.y + (sombre > 0.5 ? 1.0 : 0.0)) * 0.5);
        vXZ = xz;
        vY = position.y; vMur = vec3(aMur, sombre);
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
  f: `
      uniform sampler2D uSol; uniform vec2 uTaille; uniform float uBord; uniform vec3 uBordCoul;
      uniform float uGrain, uGrainCell, uGrainBords; uniform vec3 uPalSol[7], uClairSol[7]; uniform vec4 uGrainP[7];
      uniform vec3 uKaki, uVert, uGlaise; uniform float uDissoudre;
      uniform float uNuage, uTemps, uBiseau; uniform vec2 uVent;
      uniform sampler2D uAO; uniform float uAOon, uSunOn, uAbriOn, uFlaque; uniform vec3 uEauCoul;
      uniform sampler2D uCarteOmbre; uniform mat4 uLVP; uniform float uOmbOn, uSoleilF; uniform vec2 uOmbPx;
      uniform sampler2D uEauM; uniform float uEauOn, uEauT, uEauSoleilF; uniform vec3 uEauHor, uEauHaut, uEauSoleil, uEauSoleilCoul; uniform float uPluieEau; uniform float uMatin, uMatinT; uniform vec3 uBrumeSol; uniform sampler2D uDyn; uniform vec4 uDynO; uniform vec3 uDynBlanc, uDynFeu;
      uniform sampler2D uFumOmb; uniform vec3 uFumO; uniform float uFumOn; uniform sampler2D uLamp; uniform float uLampOn; uniform vec3 uLampCoul;
      varying vec2 vUV; varying vec2 vXZ; varying float vY; varying vec3 vMur;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      // L'EAU (v0.130.0 ; v0.134.7 : une fonction, pour l'eau profonde, peu profonde et les flaques) : des rides qui bougent, le reflet du ciel selon l'angle (Fresnel : à plat l'eau est un miroir,
      // de dessus on voit le fond), le soleil qui scintille sur une houle fine et, sous la pluie, les cercles des gouttes ; un mélange continu de la palette (le ciel du jour : ciel.couleurs).
      // Les rides viennent d'un BRUIT qui glisse (avant : quelques ondes superposées, qui dessinaient un quadrillage). fort : 1 l'eau profonde, moins une eau calme et peu profonde.
      float bruitEau(vec2 p) { return vn(p) + 0.5 * vn(p * 2.03 + 17.0); }
      vec3 eau(vec2 q, vec3 fond, float fort) {
        float t = uEauT, e = 0.18;
        vec2 p1 = q * 0.55 + t * vec2(0.23, 0.11), p2 = q * 1.7 - t * vec2(0.19, -0.27);
        float n0 = bruitEau(p1) + 0.45 * vn(p2);
        vec2 g = vec2(bruitEau(p1 + vec2(e, 0.0)) + 0.45 * vn(p2 + vec2(e * 3.1, 0.0)) - n0, bruitEau(p1 + vec2(0.0, e)) + 0.45 * vn(p2 + vec2(0.0, e * 3.1)) - n0) * 0.55 * fort;
        // la pluie : des cercles qui s'élargissent, un par case de 0,7 m et par battement, à une place tirée de la case
        if (uPluieEau > 0.0) {
          vec2 cq = q / 0.7, id = floor(cq), f = fract(cq) - 0.5 - (vec2(h(id), h(id + 3.7)) - 0.5) * 0.5;
          float ph = fract(t * 0.85 + h(id + 9.1)), r = ph * 0.5, d = length(f);
          float anneau = exp(-pow((d - r) / 0.045, 2.0)) * (1.0 - ph) * uPluieEau;
          g += f / max(d, 0.001) * anneau * 0.5;
        }
        vec3 Nw = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vec3(q.x, vY, q.y)), Rf = reflect(-V, Nw);
        float fres = clamp(clamp(0.04 + 0.96 * pow(1.0 - max(dot(Nw, V), 0.0), 5.0), 0.0, 1.0) * 1.5 + 0.28 * fort, 0.0, 0.85);
        vec3 sky = mix(uEauHor, uEauHaut, smoothstep(0.0, 0.7, max(Rf.y, 0.0)));
        // le soleil scintille sur de PETITES rides (une houle fine), en éclats serrés : avec les grandes rides seules, l'éclat faisait de larges taches blanches floues (v0.134.6)
        vec2 p3 = q * 2.6 + t * vec2(0.9, -0.6);
        float m0 = vn(p3);
        vec2 g2 = vec2(vn(p3 + vec2(0.1, 0.0)) - m0, vn(p3 + vec2(0.0, 0.1)) - m0) * 2.2;
        vec3 Rs = reflect(-V, normalize(Nw + vec3(-g2.x, 0.0, -g2.y)));
        float sc = pow(max(dot(Rs, uEauSoleil), 0.0), 900.0) * 2.2 * uEauSoleilF * (1.0 - 0.6 * uPluieEau);
        float rid = (n0 - 0.97) * 0.06 * fort;                                    // des plaques claires et sombres qui glissent
        return mix(fond, sky * 1.1 + 0.03, fres) + vec3(rid) + uEauSoleilCoul * sc;
      }
      void main() {
        vec2 uv = vUV;
        // (labo) le liseré : le haut d'une paroi prend la couleur du dessus de la case (la moitié haute de la texture), sur au plus deux cinquièmes de la paroi : l'arête paraît adoucie, sans triangle ni couleur de plus
        if (uBiseau > 0.0 && vMur.z > 0.5 && vY > vMur.x - min(uBiseau, 0.4 * vMur.y)) uv.y -= 0.5;
        vec4 c = texture2D(uSol, uv);
        vec3 rgb = c.rgb;
        // (labo, v0.136.0 ; data/grain-sol.js) LE GRAIN DU SOL : des points de uGrainCell m dans le dessus des cases, chacun de la couleur de la case, de sa paroi
        // (la lettre d'ombre) ou de la lettre claire de sa matière : aucune couleur nouvelle. uGrainBords : la case lue un peu à côté (un bruit), les limites
        // se déchiquettent. uGrain : 0 éteint, jusqu'à 1 (il s'efface de loin, où une cellule ne fait plus un pixel). La matière se reconnaît à sa couleur.
        if (uGrain > 0.0 && vUV.y < 0.5) {
          vec2 cq = (floor(vXZ / uGrainCell) + 0.5) * uGrainCell;
          vec2 uvq = uv; vec3 base = rgb;
          if (uGrainBords > 0.0) {
            vec2 xzw = cq + (vec2(vn(cq * 0.9), vn(cq * 0.9 + 31.7)) - 0.5) * 2.0 * uGrainBords;
            vec2 uvw = vec2(xzw.x / uTaille.x, xzw.y / uTaille.y * 0.5);
            vec3 cw = texture2D(uSol, uvw).rgb;
            float sol0 = 0.0, sol1 = 0.0;
            for (int k = 0; k < 7; k++) { vec3 d0 = rgb - uPalSol[k], d1 = cw - uPalSol[k]; if (dot(d0, d0) < 0.0004) sol0 = 1.0; if (dot(d1, d1) < 0.0004) sol1 = 1.0; }
            if (sol0 > 0.5 && sol1 > 0.5) { base = cw; uvq = uvw; }      // de sol à sol seulement : l'eau, la neige et les ombres gardent leurs bords
          }
          vec4 P = vec4(0.0); vec3 clair = base; float trouve = 0.0;
          for (int k = 0; k < 7; k++) { vec3 d = base - uPalSol[k]; if (dot(d, d) < 0.0004) { P = uGrainP[k]; clair = uClairSol[k]; trouve = 1.0; } }
          if (trouve > 0.5) {
            P *= uGrain;
            float r1 = h(cq * 1.37 + 3.1), r2 = h(cq * 2.11 + 9.7), motte = vn(cq / (uGrainCell * 3.0) + 11.0), fente = abs(vn(cq * 0.8 + 23.0) - 0.5);
            vec3 g = base;
            if (motte > 1.0 - P.x || r1 < P.y || fente < P.w * 0.5) g = texture2D(uSol, uvq + vec2(0.0, 0.5)).rgb;
            else if (r2 > 1.0 - P.z) g = clair;
            rgb = g;
          }
        }
        // (v0.130.0, « Éclairage : moyen » et « haut ») l'EAU du labo lumière : des rides qui bougent, le reflet du ciel selon l'angle (Fresnel : à plat l'eau est un miroir, de dessus on voit le fond) et le soleil qui scintille ;
        // un mélange continu de la palette (le ciel du jour : ciel.couleurs) ; le dessus des cases d'eau profonde seulement (le masque uEauM, js/rendu3d.js) ; gelée ou enneigée : rien
        // (v0.134.7) aussi l'eau PEU PROFONDE (le masque à 150 : marécages, trous inondés, nappe dans les creux) : plus calme, on y voit le fond
        float masqueEau = uEauOn > 0.5 && vUV.y < 0.5 ? texture2D(uEauM, vXZ / uTaille).r : 0.0;
        if (masqueEau > 0.3) rgb = eau(vXZ, masqueEau > 0.8 ? uEauCoul * 0.82 : rgb * 0.88, masqueEau > 0.8 ? 1.0 : 0.6);
        // (labo) l'ombre des nuages : par blocs de 2 m qui dérivent avec le vent, les cases sous un nuage prennent un mélange de leur couleur et de celle de leur paroi (la moitié basse de la texture) ; le dessus seulement, uNuage à 0 : rien
        if (uNuage > 0.0 && vUV.y < 0.5) {
          vec2 q = floor(vXZ / 2.0) * 2.0 + uVent * uTemps;
          if (0.62 * vn(q / 30.0) + 0.38 * vn(q / 12.0 + 7.3) < uNuage) rgb = mix(rgb, texture2D(uSol, vUV + vec2(0.0, 0.5)).rgb, 0.55);       // à mi-chemin de la paroi : on ne les confond pas avec l'ombre du relief, qui est le ton plein
        }
        // le bord du terrain (v0.32.0, labo « Le bord de la carte ») : le sol se fond dans une couleur sur uBord mètres (0 : coupé net)
        if (uBord > 0.0) {
          float d = min(min(vXZ.x, uTaille.x - vXZ.x), min(vXZ.y, uTaille.y - vXZ.y));
          rgb = mix(uBordCoul, rgb, smoothstep(0.0, uBord, d));
        }
        // le bord se dissout dans le faux terrain (Jérôme, v0.61.0 : « plus de ligne franche ») : près du bord, des carrés de 2 m prennent les couleurs des plaques du faux terrain (les mêmes que fauxMat), de plus en plus nombreux ; l'eau reste de l'eau
        if (uDissoudre > 0.0) {
          float d = min(min(vXZ.x, uTaille.x - vXZ.x), min(vXZ.y, uTaille.y - vXZ.y));
          if (d < uDissoudre && rgb.b - rgb.r < 0.04) {
            float t = clamp(d / uDissoudre, 0.0, 1.0);
            if (h(floor(vXZ / 2.0) + 3.0) > t * t) {
              vec3 f = uKaki; float grand = h(floor(vXZ / 22.0)), petit = h(floor(vXZ / 2.0));
              if (grand > 0.6) f = uVert; else if (grand < 0.1) f = uGlaise;
              if (petit > 0.94) f = uGlaise;
              rgb = f;
            }
          }
        }
        // (session 2, éteint dans le jeu : uAOon à 0) l'ouverture au ciel du relief (js/rendu/ao-sol.js, le calcul du labo lumière) : les creux, les tranchées et les cratères s'assombrissent, comme au labo
        // (session 2, éteint : uSunOn à 0) le soleil du labo : la visibilité du soleil (canal R, une ombre douce) mélange le dessus de la case et la couleur de sa paroi, comme l'ombre de relief du jeu mais sans marche
        if ((uSunOn > 0.5 || uOmbOn > 0.5) && vUV.y < 0.5) {
          float vis = uSunOn > 0.5 ? texture2D(uAO, vXZ / uTaille).r : 1.0;
          // (session 3, éteint : uOmbOn à 0) la carte d'ombre : ce qui projette (les soldats) vu du soleil ; 3 x 3 lectures de la profondeur, comparées à la main (un sampler2DShadow vide fait échouer le dessin du sol tant que la carte n'existe pas) ; le minimum avec l'ombre du relief
          if (uOmbOn > 0.5) {
            vec4 lc = uLVP * vec4(vXZ.x, vY + 0.05, vXZ.y, 1.0); vec3 t = lc.xyz * 0.5 + 0.5;
            if (t.x > 0.002 && t.y > 0.002 && t.x < 0.998 && t.y < 0.998 && t.z < 1.0) {
              float lit = 0.0;
              for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) lit += (t.z - uOmbPx.y <= texture2D(uCarteOmbre, t.xy + vec2(float(i), float(j)) * uOmbPx.x).r) ? 1.0 : 0.0;
              vis = min(vis, lit / 9.0);
            }
          }
          rgb = mix(texture2D(uSol, vUV + vec2(0.0, 0.5)).rgb, rgb, mix(1.0, vis, uSoleilF));      // uSoleilF : la météo continue (meteo-lisse.js), des ombres qui s'effacent sous un ciel couvert ; 1 hors « haut »
        }
        // (session 2, éteint : uAbriOn à 0) la lumière propagée sous les toits de bois (canal B : 240 à ciel ouvert, moins à mesure qu'on s'enfonce sous le toit)
        // (session 2, éteint : uFlaque à 0) les flaques : le creux (canal A : de combien la case est plus basse que celles à 3 m autour) se remplit d'eau quand il pleut ; un mélange continu avec l'eau de la palette
        if (uFlaque > 0.0 && vUV.y < 0.5 && masqueEau < 0.3) { float thr = 1.0 - 0.85 * uFlaque; float pud = smoothstep(thr, thr + 0.25, texture2D(uAO, vXZ / uTaille).a); rgb = mix(rgb, uEauOn > 0.5 ? eau(vXZ, rgb * 0.62, 0.45) : uEauCoul * 0.8, pud * 0.8); }      // (v0.134.7) une flaque est de l'eau : le reflet, les rides et les gouttes, sur la boue mouillée
        // (session 3, éteint : uFumOn et uLampOn à 0 ; « Éclairage : haut ») l'ombre de la fumée (js/rendu/ombre-fumee.js) et la lumière des lanternes, cachée par le relief (js/rendu/lampes-sol.js)
        if (uFumOn > 0.5 && vUV.y < 0.5) { vec2 fo = (vXZ - uFumO.xy) / uFumO.z; if (fo.x > 0.0 && fo.y > 0.0 && fo.x < 1.0 && fo.y < 1.0) rgb = mix(rgb, texture2D(uSol, vUV + vec2(0.0, 0.5)).rgb, texture2D(uFumOmb, fo).r * 0.7 * uSoleilF); }
        // (v0.134.7, « haut ») la brume du matin au ras du sol : elle remplit les creux (le canal A de l'ouverture : tranchées, cratères, trous), en bancs qui dérivent ; un voile léger ailleurs
        if (uMatin > 0.0) {
          float cr = texture2D(uAO, vXZ / uTaille).a;
          float banc = 0.6 * vn(vXZ * 0.045 + uMatinT * vec2(0.031, 0.012)) + 0.4 * vn(vXZ * 0.12 - uMatinT * vec2(0.02, 0.035) + 7.0);
          rgb = mix(rgb, uBrumeSol, clamp(uMatin * (0.12 + 0.6 * smoothstep(0.42, 0.72, banc) + 0.6 * smoothstep(0.12, 0.6, cr)), 0.0, 0.85));      // (le fond des tranchées est caché par leurs ouvrages : les bancs sur le champ portent l'effet)
        }
        if (uLampOn > 0.0) rgb += uLampCoul * texture2D(uLamp, vXZ / uTaille).r * uLampOn;
        // (v0.134.7, « haut ») les fusées, les incendies et les éclairs d'obus, cachés par le relief (js/rendu/lampes-sol.js, dyn) : R le blanc, G le feu
        if (uDynO.w > 0.0) { vec2 fu = (vXZ - uDynO.xy) / uDynO.z; if (fu.x > 0.0 && fu.y > 0.0 && fu.x < 1.0 && fu.y < 1.0) { vec2 dl = texture2D(uDyn, fu).rg; rgb += (uDynBlanc * dl.r + uDynFeu * dl.g) * uDynO.w; } }
        if (uAbriOn > 0.5) { float f = clamp(texture2D(uAO, vXZ / uTaille).b / 0.941, 0.0, 1.0); rgb *= mix(0.25, 1.0, f * f * f); }
        if (uAOon > 0.5) rgb *= 0.5 + 0.5 * pow(texture2D(uAO, vXZ / uTaille).g, 1.3);
        gl_FragColor = vec4(rgb, 1.0);
      }`,
};

// Le faux terrain au-delà du bord : un plan immense, des plaques de la couleur du sol, qui se perd dans la brume
export const fauxMat = {
  v: `varying vec2 vXZ; void main() { vXZ = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  f: `uniform vec3 uKaki, uVert, uGlaise, uBrume, uEau, uClair; uniform vec2 uCentre, uDemi; uniform float uPortee;
      uniform sampler2D uSol; uniform vec2 uTaille;
      uniform vec4 uRiv[8]; uniform int uNRiv;
      varying vec2 vXZ;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 d0 = abs(vXZ - uCentre) - uDemi;
        if (d0.x < 0.0 && d0.y < 0.0) discard;                       // sous le terrain : rien (le plan cachait les tranchées et les creux)
        vec3 c = uKaki;
        float grand = h(floor(vXZ / 22.0)), petit = h(floor(vXZ / 2.0));
        if (grand > 0.6) c = uVert; else if (grand < 0.1) c = uGlaise;
        if (petit > 0.94) c = uGlaise;
        // un fleuve qui touche le bord du champ continue ici, en méandres (v0.47.1) : uRiv[2k] = point de sortie et direction, uRiv[2k+1] = demi-largeur, phase, amplitude, graine
        for (int k = 0; k < 4; k++) {
          if (k >= uNRiv) break;
          vec4 a = uRiv[k * 2], b = uRiv[k * 2 + 1];
          vec2 rel = vXZ - a.xy, dir = a.zw, nor = vec2(-dir.y, dir.x);
          float t = dot(rel, dir), o = dot(rel, nor);
          if (t > -30.0 && t < 3500.0) {
            float tt = max(t, 0.0), ramp = smoothstep(0.0, 80.0, tt), lam = 190.0 + 110.0 * b.w, lam2 = lam * 0.37;
            float cen = ramp * b.z * (sin(tt / lam + b.y) - sin(b.y) + 0.4 * (sin(tt / lam2 + b.y * 2.3) - sin(b.y * 2.3)));
            float pente = ramp * b.z * (cos(tt / lam + b.y) / lam + 0.4 * cos(tt / lam2 + b.y * 2.3) / lam2);
            float larg = b.x * (1.0 + 0.3 * ramp * sin(tt / 137.0 + b.w * 6.0)) * sqrt(1.0 + pente * pente);
            if (abs(o - cen) < larg) { c = h(floor(vXZ / 3.0)) > 0.93 ? uClair : uEau; }
          }
        }
        // l'eau qui touche le bord du champ (un lac, la mer) continue au-delà, sur une longueur qui varie le long du bord, et finit en carrés de 2 m de moins en moins nombreux : pas de coupure nette (Jérôme, v0.64.1)
        vec2 e = vec2(clamp(vXZ.x, 0.5, uTaille.x - 0.5), clamp(vXZ.y, 0.5, uTaille.y - 0.5));
        vec3 te = texture2D(uSol, vec2(e.x / uTaille.x, e.y / uTaille.y * 0.5)).rgb;
        if (te.b - te.r > 0.04) {
          float dist = length(vXZ - e), lim = 30.0 + 90.0 * h(floor(e / 12.0) + 5.0);
          if (dist < lim && h(floor(vXZ / 2.0) + 9.0) > dist / lim) c = h(floor(vXZ / 3.0)) > 0.93 ? uClair : uEau;
        }
        vec2 q = max(abs(vXZ - uCentre) - uDemi, 0.0);
        c = mix(c, uBrume, smoothstep(30.0, uPortee, length(q)));
        gl_FragColor = vec4(c, 1.0);
      }`,
};

// Le faux terrain en relief (v0.181.0, labo « Le bord de la carte » ; rendu/faux-terrain.js) : les mêmes plaques que `fauxMat`, sur une grille qui
// prolonge le relief ; un ombrage doux selon la pente (un fondu continu des tons de la palette) ; l'eau des lacs et des fleuves qui sortent (aEau, et les
// méandres de uRiv) ; et, si uFront, LE FRONT QUI CONTINUE à l'est et à l'ouest : les tranchées des secteurs voisins (aux mêmes rangées que les nôtres,
// en créneaux, leurs traverses et quelques boyaux) et les cratères du no man's land, de moins en moins serrés en s'éloignant.
export const fauxRelief = {
  v: `attribute float aEau; varying vec2 vXZ; varying vec3 vN; varying float vEau;
      void main() { vXZ = position.xz; vN = normal; vEau = aEau; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  f: `uniform vec3 uKaki, uVert, uGlaise, uBrume, uEau, uClair, uTerre, uBoue; uniform vec2 uCentre, uDemi; uniform float uPortee;
      uniform sampler2D uSol; uniform vec2 uTaille;
      uniform vec4 uRiv[8]; uniform int uNRiv;
      uniform float uFront; uniform sampler2D uLig; uniform vec2 uLigX; uniform int uNLignes, uNEux; uniform vec2 uNoMan;
      varying vec2 vXZ; varying vec3 vN; varying float vEau;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 c = uKaki;
        float grand = h(floor(vXZ / 22.0)), petit = h(floor(vXZ / 2.0));
        if (grand > 0.6) c = uVert; else if (grand < 0.1) c = uGlaise;
        if (petit > 0.94) c = uGlaise;
        bool eau = vEau > 0.5;
        // le front des secteurs voisins : seulement à l'est et à l'ouest du terrain
        float dehors = max(-vXZ.x, vXZ.x - uTaille.x);
        if (uFront > 0.5 && dehors > 0.0 && !eau) {
          // les cratères du no man's land (et quelques-uns entre les lignes), plus rares en s'éloignant
          float dens = (vXZ.y > uNoMan.x && vXZ.y < uNoMan.y ? 0.45 : 0.06) * (1.0 - smoothstep(300.0, 1400.0, dehors));
          vec2 cel = floor(vXZ / 6.0), ctr = (cel + 0.2 + 0.6 * vec2(h(cel + 11.0), h(cel + 23.0))) * 6.0;
          float rr = 1.2 + 1.6 * h(cel + 37.0), d = length(vXZ - ctr);
          if (h(cel + 5.0) < dens && d < rr) c = d < rr * 0.55 ? uBoue : uGlaise;
          // les tranchées : chaque ligne suit son tracé (la texture uLig : une rangée par ligne, du nord au sud), une traverse tous les 10 m ;
          // un boyau tous les ~70 m relie les lignes d'un même camp
          float u = (vXZ.x - uLigX.x) / uLigX.y, yl[8];
          for (int k = 0; k < 8; k++) {
            yl[k] = 0.0;
            if (k >= uNLignes) break;
            yl[k] = texture2D(uLig, vec2(u, (float(k) + 0.5) / 8.0)).r;
            float dz = abs(vXZ.y - yl[k]);
            if (dz < 1.1 || (fract(vXZ.x / 10.0) < 0.1 && dz < 1.9)) c = dz < 0.7 ? uTerre : uBoue;
          }
          float bx = mod(vXZ.x + 13.0 * h(vec2(floor(vXZ.x / 70.0), 3.0)), 70.0);
          if (bx < 1.0 && uNEux > 1 && vXZ.y > yl[0] && vXZ.y < yl[uNEux - 1]) c = uBoue;
          if (bx < 1.0 && uNLignes - uNEux > 1 && vXZ.y > yl[uNEux] && vXZ.y < yl[uNLignes - 1]) c = uBoue;
        }
        for (int k = 0; k < 4; k++) {
          if (k >= uNRiv) break;
          vec4 a = uRiv[k * 2], b = uRiv[k * 2 + 1];
          vec2 rel = vXZ - a.xy, dir = a.zw, nor = vec2(-dir.y, dir.x);
          float t = dot(rel, dir), o = dot(rel, nor);
          if (t > -30.0 && t < 3500.0) {
            float tt = max(t, 0.0), ramp = smoothstep(0.0, 80.0, tt), lam = 190.0 + 110.0 * b.w, lam2 = lam * 0.37;
            float cen = ramp * b.z * (sin(tt / lam + b.y) - sin(b.y) + 0.4 * (sin(tt / lam2 + b.y * 2.3) - sin(b.y * 2.3)));
            float pente = ramp * b.z * (cos(tt / lam + b.y) / lam + 0.4 * cos(tt / lam2 + b.y * 2.3) / lam2);
            float larg = b.x * (1.0 + 0.3 * ramp * sin(tt / 137.0 + b.w * 6.0)) * sqrt(1.0 + pente * pente);
            if (abs(o - cen) < larg) eau = true;
          }
        }
        if (eau) c = h(floor(vXZ / 3.0)) > 0.93 ? uClair : uEau;
        else {
          // la pente : les versants tournés vers le nord-ouest (la lumière du jeu) un peu plus clairs, les autres plus sombres
          vec3 n = normalize(vN);
          float l = dot(n, normalize(vec3(-0.45, 1.0, -0.35)));
          c *= mix(0.72, 1.08, clamp((l - 0.55) / 0.45, 0.0, 1.0));
        }
        vec2 q = max(abs(vXZ - uCentre) - uDemi, 0.0);
        c = mix(c, uBrume, smoothstep(30.0, uPortee, length(q)));
        gl_FragColor = vec4(c, 1.0);
      }`,
};

export const soldatMat = {
  v: `
      attribute vec3 aPos; attribute float aCamp; attribute float aPart; attribute float aJambe; attribute float aVit; attribute float aBras; attribute vec2 aTir; attribute float aGr; attribute float aGrade; attribute vec2 aVar; attribute float aBless; attribute float aBand;
      uniform float uT; uniform vec2 uSoleil; uniform float uBalance; uniform vec2 uEch; uniform float uSansOmbre; uniform float uDemarche;
      varying float vCamp; varying float vPart; varying vec2 vXZ; varying float vLong; varying vec4 vSang;
      void main() {
        // une partie de 10 à 19 n'est dessinée que pour nous, de 20 à 29 que pour en face (casque, moustache : v0.27.0, au labo)
        float cp = aCamp > 1.5 ? aCamp - 2.0 : aCamp, kp = aPart;
        bool cache = false;
        if (kp >= 30.0) { /* les signes des grades (v0.68.0) : 30 la terre, 31 l'os, pour les deux camps */ } else if (kp >= 20.0) { kp -= 20.0; cache = cp < 0.5; } else if (kp >= 10.0) { kp -= 10.0; cache = cp > 0.5; }
        // les grades (v0.68.0) : une boîte ne se dessine que pour les classes de son masque (aGr : un bit par classe, 31 pour toutes ; aGrade : la classe de l'homme, 0 sans grades) ;
        // le corps d'un capitaine ou d'un lieutenant est plus haut (uEch.y, uEch.x), son ombre est celle de tous
        if (mod(floor(aGr / exp2(aGrade)), 2.0) < 0.5) cache = true;
        // les pansements (v0.72.0) : un bandeau n'existe que pour un homme blessé à cet endroit
        if (aBand > 0.5 && abs(aBand - aBless) > 0.5) cache = true;
        vCamp = aCamp; vPart = kp; vLong = position.y;
        vSang = vec4(position.x, position.z, aBless, fract(aVar.x * 71.3 + aVar.y * 37.7));      // (v0.140.2) le sang : la place du point dans le modèle, la blessure et le niveau de sang (aBless), un nombre par homme
        float ech = aGrade > 3.5 ? uEch.y : (aGrade > 2.5 ? uEch.x : 1.0);
        // (v0.69.0) chaque homme a sa taille et sa largeur (aVar : le dessin seulement, tiré de son numéro)
        vec3 p = (kp > 0.5 && kp < 1.5) ? position : position * vec3(ech * aVar.x, ech * aVar.y, ech * aVar.x);
        // la peur : un homme se tapit (aVit < 0 : −1 − sa vitesse), sauf son ombre
        bool tapi = aVit < 0.0 && aVit > -1.5, assis = aVit < -1.5;      // (labo) −2 : assis, le dos au parapet (la variété des soldats)
        bool courbe = aVit > 50.0;      // (v0.142.3) il a peur et se déplace : il court courbé (100 + sa vitesse), le buste penché, les jambes en marche ; accroupi seulement à l'arrêt
        float vit = courbe ? aVit - 100.0 : aVit < 0.0 ? 0.0 : aVit;
        if (tapi && (kp < 0.5 || kp > 1.5)) p.y *= 0.6;
        if (assis && (kp < 0.5 || kp > 1.5)) { float y0 = p.y; if (y0 < 0.85) { p.z += (0.85 - y0) * 0.55; p.y = y0 * 0.3; } else p.y = y0 - 0.6; }      // les jambes allongées devant lui, le buste descendu de 60 cm
        // les blessés (v0.72.0 ; aBless : 1 bras, 2 jambe, 3 tête) : celui qui ne marche plus s'affaisse (un genou à terre, penché), celui qui boite se tient de travers ; la tête blessée se penche ;
        // le bras blessé se serre contre le ventre ; l'ombre ne change pas
        if (aBless > 0.5 && (kp < 0.5 || kp > 1.5)) {
          bool immobile = vit < 0.15;
          if (aBless > 2.5) {
            p.z += max(0.0, p.y - 1.3) * 0.5;
            if (immobile) { p.y *= 0.85; p.z += p.y * 0.12; }
          } else if (aBless > 1.5) {
            p.y *= immobile ? 0.66 : 0.9;
            p.z += p.y * (immobile ? 0.3 : 0.1);
            p.x += p.y * (immobile ? 0.14 : 0.18);
          } else {
            p.z += max(0.0, p.y - 0.8) * 0.12;
            if (aBras < -0.5 && aBras > -1.5) {
              vec3 d = p - vec3(0.0, 1.3, 0.0);
              float a = -1.05;
              p.y = 1.3 + d.y * cos(a) - d.z * sin(a);
              p.z = d.y * sin(a) + d.z * cos(a);
              p.x += 0.14;
            }
          }
        }
        // l'ombre suit le soleil : elle part des pieds, longue le matin et le soir (uSoleil : son bout, par mètre de hauteur)
        if (kp > 0.5 && kp < 1.5) {
          vec2 d = length(uSoleil) > 0.05 ? normalize(uSoleil) : vec2(0.6, 0.8);
          vec2 xz = vec2(-d.y, d.x) * position.x + (position.y > 0.5 ? uSoleil * 1.7 + d * 0.1 : -d * 0.05);
          p = vec3(xz.x, 0.03, xz.y);
        }
        vXZ = (p + aPos).xz;
        // (v0.141.2, les démarches : uDemarche) chacun sa cadence et sa foulée, tirées de son numéro (aVar) ; 1 et 1 sans elles
        float hd1 = fract(aVar.x * 71.3 + aVar.y * 37.7), hd2 = fract(aVar.x * 13.7 + aVar.y * 91.3);
        float fq = uDemarche > 0.5 ? 0.88 + 0.24 * hd1 : 1.0, am = uDemarche > 0.5 ? 0.84 + 0.32 * hd2 : 1.0;
        // les jambes qui marchent : un balancement autour de la hanche (0,8 m), selon la vitesse
        if (aJambe != 0.0 && vit > 0.15) {
          float a = sin(uT * 8.0 * fq + aPos.x * 1.7 + aPos.z * 1.3) * 0.5 * am * min(1.0, vit) * aJambe;
          float y = p.y - 0.8;
          p.z = p.z * cos(a) - y * sin(a);
          p.y = 0.8 + p.z * sin(a) + y * cos(a);
        }
        // (les démarches) le fusil à deux mains, en travers de la poitrine : la crosse à la hanche droite, le canon vers l'épaule gauche ; les bras avancés pour le tenir (le droit à la crosse, le gauche au fût) ;
        // pas pour l'officier (le pistolet), au feu retenu, au corps à corps, le bras blessé ; quand il tire, la pose de tir se mêle à celle-ci (plus bas)
        bool porte = uDemarche > 0.5 && aGrade < 2.5 && aTir.x > -0.5 && !(aBless > 0.5 && aBless < 1.5) && abs(aBras) > 0.5 && !(kp > 0.5 && kp < 1.5);
        vec3 pAvant = p;
        if (porte) {
          if (aBras > 1.5) { vec3 d = p - vec3(0.395 * ech * aVar.x, 1.25 * ech * aVar.y, 0.0); float a = 0.46; p = vec3(-0.05, 1.35, 0.2) + vec3(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a), d.z); }
          else { float a = aBras > 0.0 ? -0.6 : -1.0; vec3 d = p - vec3(0.0, 1.35, 0.0); p = vec3(p.x - aBras * 0.06, 1.35 + d.y * cos(a) - d.z * sin(a), d.y * sin(a) + d.z * cos(a)); }
        }
        // les bras balancent à la marche, à l'opposé des jambes (le style equipe-marche seulement : uBalance)
        if (uBalance > 0.5 && !porte && vit > 0.15 && abs(aBras) > 0.5 && abs(aBras) < 1.5 && aTir.x < 0.01) {
          float b = -sin(uT * 8.0 + aPos.x * 1.7 + aPos.z * 1.3) * 0.45 * min(1.0, vit) * aBras;
          vec3 d = p - vec3(0.0, 1.35, 0.0);
          p.y = 1.35 + d.y * cos(b) - d.z * sin(b);
          p.z = d.y * sin(b) + d.z * cos(b);
        }
        // il tire (aTir : x la pose, 1 quand il épaule, y le cap vers sa cible) : les bras et le fusil se lèvent devant lui
        // (autour de l'épaule, à 1,3 m), et il se tourne vers l'ennemi ; sa pose seulement, jamais la partie
        // feu retenu (aTir.x < 0) : le fusil est baissé, en travers devant les hanches, le canon vers l'avant ; il ne se lève que pour tirer (pose seulement)
        // le corps à corps (v0.69.0) : aTir.x = −2 − la poussée (0 à 1), aTir.y = l'angle où est son adversaire ; le fusil passe à l'horizontale devant lui, la baïonnette vers l'autre (+z : devant), les bras s'avancent,
        // le buste se penche, et chaque poussée jette le fusil d'un demi-mètre vers l'adversaire
        bool melee = aTir.x < -1.5;
        float poussee = melee ? -aTir.x - 2.0 : 0.0;
        if (melee && !(aPart > 0.5 && aPart < 1.5)) {
          if (kp > 3.5 && kp < 4.5) {
            p.x -= 0.3;
            float a = 1.45;
            vec3 d = p - vec3(0.0, 0.95, 0.0);
            p.y = 0.95 + d.y * cos(a) - d.z * sin(a);
            p.z = d.y * sin(a) + d.z * cos(a) + 0.5 * poussee;
          } else if (abs(aBras) > 0.5 && abs(aBras) < 1.5) {
            float a = -1.0;
            vec3 d = p - vec3(0.0, 1.3, 0.0);
            p.y = 1.3 + d.y * cos(a) - d.z * sin(a);
            p.z = d.y * sin(a) + d.z * cos(a) + 0.35 * poussee;
          } else p.z += poussee * 0.2 * max(0.0, p.y - 0.6);
        }
        if (aTir.x < -0.5 && !melee && kp > 3.5 && kp < 4.5) {
          float a = 1.9;      // (le canon, en haut du fusil, passe devant : v0.69.0, il pointait vers l'arrière)
          vec3 d = p - vec3(0.0, 0.9, 0.0);
          p.y = 0.9 + d.y * cos(a) - d.z * sin(a);
          p.z = d.y * sin(a) + d.z * cos(a);
        }
        float tir = clamp(aTir.x * 2.5, 0.0, 1.0);
        if (tir > 0.0 && !(aPart > 0.5 && aPart < 1.5)) {
          if (aBras != 0.0) {
            vec3 q = porte ? pAvant : p; float tq = porte ? 1.0 : tir;      // (les démarches : la pose de tir entière, mêlée au port d'arme)
            if (aBras > 1.5) q.x -= 0.28 * tq;
            float a = (aBras > 1.5 ? 1.45 : -1.45) * tq;      // les bras s'avancent vers le bas ; le fusil, lui, bascule vers l'avant par le haut : le canon devant, la crosse à l'épaule (v0.69.0 : il pointait vers l'arrière)
            vec3 d = q - vec3(0.0, 1.3, 0.0);
            q.y = 1.3 + d.y * cos(a) - d.z * sin(a);
            q.z = d.y * sin(a) + d.z * cos(a);
            if (porte && aBras > 1.5) q.z += 0.7;      // (les démarches) la crosse à l'épaule : pivoté à 1,30 m de son pied, le fusil passait 75 cm derrière le dos
            p = porte ? mix(p, q, tir) : q;
          }
        }
        // (les démarches) le buste penché en marchant, plus ou moins selon l'homme ; tout sauf les jambes et l'ombre
        if ((uDemarche > 0.5 || courbe) && vit > 0.15 && aJambe == 0.0 && !(kp > 0.5 && kp < 1.5) && !melee) {
          float a = (uDemarche > 0.5 ? (0.03 + 0.12 * hd2) * min(1.0, vit) : 0.0) + (courbe ? 0.5 : 0.0); vec3 d = p - vec3(0.0, 0.8, 0.0);
          p.y = 0.8 + d.y * cos(a) - d.z * sin(a); p.z = d.y * sin(a) + d.z * cos(a);
        }
        // le cap (aTir.y) : vers sa cible quand il tire, sinon dans le sens où il marche (Jérôme, v0.47.2 : « les soldats avancent en arrière ») ; sa pose seulement
        if (abs(aTir.y) > 0.001 && !(aPart > 0.5 && aPart < 1.5)) {
          float c = cos(aTir.y), s = sin(aTir.y);
          p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c);
        }
        if (uSansOmbre > 0.5 && kp > 0.5 && kp < 1.5) cache = true;      // (session 3) la carte d'ombre remplace l'ombre au sol en quadrilatère
        if (cache) p = vec3(0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + aPos, 1.0);
      }`,
  f: `
      uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uOmbre; uniform vec3 uSel;
      uniform vec3 uJambes; uniform vec3 uFusil; uniform vec3 uSac; uniform vec3 uVisage; uniform vec3 uCuir; uniform vec3 uBotte;
      uniform sampler2D uSol; uniform vec2 uTaille;
      uniform sampler2D uAO; uniform float uAOon, uSunOn, uAbriOn; uniform float uBoue, uMouille; uniform float uSang, uSangCell; uniform vec3 uSangCoul; uniform float uVarTon;
      varying float vCamp; varying float vPart; varying vec2 vXZ; varying float vLong; varying vec4 vSang;
      void main() {
        float k = floor(vPart + 0.5);
        // l'ombre : le sol qu'elle couvre, un ton plus sombre (la couleur de ses parois), fondue de plus en plus
        // vers son bout, sans trame (une ombre noire et pleine se lisait comme une tache ; Jérôme, v0.12.1 : plus de tramage)
        if (k == 1.0) {
          gl_FragColor = vec4(texture2D(uSol, vec2(vXZ.x / uTaille.x, (vXZ.y / uTaille.y + 1.0) * 0.5)).rgb, 0.95 - 0.6 * vLong);
          return;
        }
        bool sel = vCamp > 1.5;
        float camp = sel ? vCamp - 2.0 : vCamp;
        vec3 c = camp > 0.5 ? uEux : uNous;
        if (k == 1.0) c = uOmbre;
        else if (k == 2.0 && sel) c = uSel;           // le casque des choisis
        else if (k == 3.0) c = uJambes;
        else if (k == 4.0) c = uFusil;
        else if (k == 5.0) c = uSac;
        else if (k == 6.0 || k == 9.0) c = uVisage;
        else if (k == 7.0) c = uCuir;
        else if (k == 8.0) c = uBotte;
        else if (k == 30.0) c = uOmbre;               // les signes sombres des grades (galons, képi, baudrier)
        else if (k == 31.0) c = uSel;                 // le fanion de commandement
        else if (k == 34.0) c = camp > 0.5 ? uOmbre : uSel;     // le pansement : d'os sur le bleu de chez nous, de terre sur le kaki d'en face (l'os s'y perdait)
        if (uVarTon > 0.0 && k < 30.0 && !(k == 2.0 && sel)) c *= 1.0 + uVarTon * (vSang.w * 2.0 - 1.0);      // (labo) le ton de chacun : un peu plus clair ou plus sombre, selon son numéro
        // (labo, éteint : uBoue vaut 0) la boue sur les hommes : la couleur du sol sous lui gagne son uniforme, presque tout aux pieds, un voile au-dessus de la ceinture (vLong : la hauteur du sommet dans le modèle) ; mouillé, il fonce. Ni le casque des choisis ni le fanion : ce sont des signes
        if (uBoue > 0.0 && k != 31.0 && !(k == 2.0 && sel)) {
          vec3 solB = texture2D(uSol, vec2(vXZ.x / uTaille.x, vXZ.y / uTaille.y * 0.5)).rgb;
          c = mix(c, solB, uBoue * (0.22 + 0.68 * (1.0 - smoothstep(0.15, 1.15, vLong))));
          c *= 1.0 - 0.25 * uMouille;
        }
        // (v0.140.2) le sang : des taches (des cases du modèle tirées d'un hachage) autour de la blessure, et sur le buste de qui s'est battu au corps à corps ; ni le fusil ni les signes
        if (uSang > 0.0 && vSang.z > 0.05 && k < 30.0 && k != 4.0 && !(k == 2.0 && sel)) {
          float blS = floor(vSang.z + 0.05), sgS = (vSang.z - blS) * 2.5, qS = 0.0;
          vec3 cel = floor(vec3(vSang.x, vLong, vSang.y) / uSangCell);
          // (v0.148.1, Jérôme : « le sang est trop marqué sur les blessés, le limiter autour des blessures ») : autour du pansement seulement, plus dense au milieu, nul à 12 cm de son bord
          if (blS == 1.0 && vSang.x < -0.17) qS = 0.5 * (1.0 - smoothstep(0.07, 0.19, abs(vLong - 1.07)));                 // le bras gauche (le pansement : 1,00 à 1,14 m)
          else if (blS == 2.0 && vSang.x < 0.03) qS = 0.5 * (1.0 - smoothstep(0.08, 0.2, abs(vLong - 0.5)));             // la cuisse gauche (0,42 à 0,58 m)
          else if (blS == 3.0) qS = 0.45 * (1.0 - smoothstep(0.06, 0.16, abs(vLong - 1.52)));                           // la tête (le bandeau : 1,47 à 1,56 m), plus rien sur les épaules
          if (sgS > 0.0 && vLong > 0.55 && vLong < 1.5) qS = max(qS, 0.42 * sgS);                  // le corps à corps : le buste, les bras, le haut des cuisses
          if (fract(sin(dot(cel, vec3(12.9898, 78.233, 37.719)) + vSang.w * 91.7) * 43758.5453) < qS) c = mix(c, uSangCoul, uSang);
        }
        // (session 2, tout éteint par défaut : les uniformes valent 0) la lumière du sol lue à la place de l'homme : le soleil du labo, l'ouverture au ciel, le jour sous les toits (js/rendu/ao-sol.js) ; un homme dans une tranchée est plus sombre qu'en plaine
        if (uSunOn + uAOon + uAbriOn > 0.5) {
          vec4 Lm = texture2D(uAO, vXZ / uTaille); float fl = 1.0;
          if (uSunOn > 0.5) fl *= 0.72 + 0.28 * Lm.r;
          if (uAOon > 0.5) fl *= 0.65 + 0.35 * pow(Lm.g, 1.3);
          if (uAbriOn > 0.5) fl *= mix(0.4, 1.0, clamp(Lm.b / 0.941, 0.0, 1.0));
          c *= fl;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
};

export const pointMat = {
  v: `
      attribute float aCamp; varying float vCamp;
      void main() { vCamp = aCamp; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, 1.2, 0.0), 1.0); gl_PointSize = 2.0; }`,
  f: `
      uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uOmbre; uniform vec3 uSel; varying float vCamp;
      void main() {
        if (gl_PointCoord.y > 0.5) { gl_FragColor = vec4(uOmbre, 1.0); return; }
        bool sel = vCamp > 1.5;
        float camp = sel ? vCamp - 2.0 : vCamp;
        gl_FragColor = vec4(sel ? uSel : (camp > 0.5 ? uEux : uNous), 1.0);
      }`,
};

// Les gradés, aux zooms 1 et 2 (v0.68.0) : un point plus grand, de la taille de sa classe (aTaille, en pixels), même couleur et même ombre que les autres
export const pointGradeMat = {
  v: `
      attribute float aCamp; attribute float aTaille; varying float vCamp;
      void main() { vCamp = aCamp; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, 1.2, 0.0), 1.0); gl_PointSize = aTaille; }`,
  f: pointMat.f,
};

// La lettre du capitaine (v0.71.1, Jérôme : « un élément de l'interface : toujours face au joueur, une légère animation de haut en bas ») : un point d'écran par capitaine, qui garde la lettre de face quelle que soit
// la caméra, posé juste au-dessus de sa tête ; la lettre est une grille de 9 × 9 cases (un C de 5 × 7, un liseré de terre autour), chaque case de `uEchelle` pixels de l'image ; elle monte et descend d'un à deux pixels entiers
// (`uBalance` : l'amplitude en pixels), à la phase de chaque capitaine. Sans test de profondeur : on la lit même derrière un arbre ou une fumée.
export const lettreMat = {
  v: `
      attribute float aPhase; uniform float uT; uniform float uEchelle; uniform float uHaut; uniform float uAmplitude;
      void main() {
        vec4 c = projectionMatrix * viewMatrix * vec4(position, 1.0);
        float bob = floor(sin(uT * 2.6 + aPhase) * uAmplitude + 0.5) * uEchelle;
        c.y += (uEchelle * 4.5 + bob) * 2.0 / uHaut * c.w;
        gl_Position = c; gl_PointSize = 9.0 * uEchelle;
      }`,
  f: `
      uniform vec3 uOs; uniform vec3 uTerre;
      bool g(int x, int y) {
        if (x < 2 || x > 6 || y < 1 || y > 7) return false;
        int cx = x - 2;
        if (y == 1 || y == 7) return cx >= 1 && cx <= 3;
        if (y == 2 || y == 6) return cx == 0 || cx == 4;
        return cx == 0;
      }
      uniform float uEchelle;
      void main() {
        int gx = int(floor(gl_PointCoord.x * 9.0)), gy = int(floor(gl_PointCoord.y * 9.0));
        if (g(gx, gy)) gl_FragColor = vec4(uOs, 1.0);
        else if (g(gx - 1, gy) || g(gx + 1, gy) || g(gx, gy - 1) || g(gx, gy + 1) || g(gx - 1, gy - 1) || g(gx + 1, gy - 1) || g(gx - 1, gy + 1) || g(gx + 1, gy + 1)) gl_FragColor = vec4(uTerre, 1.0);
        else discard;
      }`,
};

export const anMat = {
  v: `uniform float uTaille; attribute float aTon; varying float vTon; void main() { vTon = aTon; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, 0.05, 0.0), 1.0); gl_PointSize = uTaille; }`,
  f: `uniform vec3 uOs; uniform vec3 uTerre; uniform vec3 uNous; uniform vec3 uEux; varying float vTon;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || r < 0.58) discard; vec3 c = vTon < 0.5 ? uOs : (vTon < 1.5 ? uNous : uEux); gl_FragColor = vec4(r > 0.82 ? uTerre : c, 1.0); }`,
};

export const tombeMat = {
  v: `
      attribute vec3 aPos; attribute float aPart; varying float vPart;
      void main() { vPart = aPart; gl_Position = projectionMatrix * viewMatrix * vec4(position + aPos, 1.0); }`,
  f: `
      uniform vec3 uTertre; uniform vec3 uFlanc; uniform vec3 uCroix; varying float vPart;
      void main() { gl_FragColor = vec4(vPart > 1.5 ? uCroix : (vPart > 0.5 ? uFlanc : uTertre), 1.0); }`,
};

export const tombePointMat = {
  v: `void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, 0.3, 0.0), 1.0); gl_PointSize = 1.0; }`,
  f: `uniform vec3 uTertre; void main() { gl_FragColor = vec4(uTertre, 1.0); }`,
};

export const corpsMat = {
  v: `
      attribute vec3 aPos; attribute vec2 aInfo; attribute float aPart;
      varying float vEtat; varying float vPart; varying vec2 vMondeC; varying float vTonC;
      void main() {
        vEtat = floor(aInfo.x + 0.05); vTonC = (aInfo.x - vEtat) * 2.5; vPart = aPart;
        float c = cos(aInfo.y), s = sin(aInfo.y);
        vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
        vMondeC = (p + aPos).xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + aPos, 1.0);
      }`,
  f: `
      uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uVieux; uniform vec3 uFlanc; uniform float uVarTon; uniform sampler2D uSol; uniform vec2 uTaille; uniform float uBoue, uMouille; uniform sampler2D uAO; uniform float uAOon, uSunOn, uAbriOn;
      varying float vEtat; varying float vPart; varying vec2 vMondeC; varying float vTonC;
      void main() {
        vec3 c = vEtat > 1.5 ? uVieux : (vEtat > 0.5 ? uEux : uNous);
        if (vPart > 0.5) c = uFlanc;
        if (uVarTon > 0.0) c *= 1.0 + uVarTon * (vTonC * 2.0 - 1.0);
        // (v0.140.3) un mort garde l'aspect qu'il avait vivant : la boue du sol sur son uniforme (la même part selon la hauteur dans le modèle debout) et la lumière du sol (soldatMat)
        if (uBoue > 0.0) {
          vec3 solB = texture2D(uSol, vec2(vMondeC.x / uTaille.x, vMondeC.y / uTaille.y * 0.5)).rgb;
          c = mix(c, solB, uBoue * (0.22 + 0.68 * (1.0 - smoothstep(0.15, 1.15, 0.75))));
          c *= 1.0 - 0.25 * uMouille;
        }
        if (uSunOn + uAOon + uAbriOn > 0.5) {
          vec4 Lm = texture2D(uAO, vMondeC / uTaille); float fl = 1.0;
          if (uSunOn > 0.5) fl *= 0.72 + 0.28 * Lm.r;
          if (uAOon > 0.5) fl *= 0.65 + 0.35 * pow(Lm.g, 1.3);
          if (uAbriOn > 0.5) fl *= mix(0.4, 1.0, clamp(Lm.b / 0.941, 0.0, 1.0));
          c *= fl;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
};

// Un soldat couché (v0.27.0, au labo) : la même forme que le soldat debout (`geometrieSoldat`), posée à plat ; sur le dos, sur le ventre ou sur le côté, les membres
// écartés, selon son numéro (aInfo.y, l'angle qu'il garde) quand uPoses vaut 1. aInfo.x : 0 nous, 1 eux, 2 la glaise (le lendemain) ; aCamp : toujours son camp.
export const corpsSoldatMat = {
  v: `
      attribute vec3 aPos; attribute vec2 aInfo; attribute float aCamp; attribute float aPart; attribute float aJambe; attribute float aBras;
      uniform float uPoses;
      varying float vEtat; varying float vPart; varying float vCamp; varying vec4 vSang; varying vec2 vMondeC; varying float vTonC;
      void main() {
        float kp = aPart;
        bool cache = false;
        if (kp >= 20.0) { kp -= 20.0; cache = aCamp < 0.5; } else if (kp >= 10.0) { kp -= 10.0; cache = aCamp > 0.5; }
        if (kp > 0.5 && kp < 1.5) cache = true;                       // pas d'ombre : il est couché
        vEtat = floor(aInfo.x + 0.05); vTonC = (aInfo.x - vEtat) * 2.5; vPart = kp; vCamp = aCamp;
        float h = fract(sin(aInfo.y * 91.7) * 43758.5453), h2 = fract(h * 7.31), h3 = fract(h * 13.17);
        vSang = vec4(position, h);      // (v0.140.2) le sang des morts : la place du point dans le modèle, un nombre par mort
        vec3 p = position;
        if (uPoses > 0.5) {
          if (aJambe != 0.0) { float a = aJambe * (0.06 + 0.4 * h2); float y = p.y - 0.8; float x = p.x; p.x = x * cos(a) - y * sin(a); p.y = 0.8 + x * sin(a) + y * cos(a); }
          if (abs(aBras) > 0.5 && abs(aBras) < 1.5) { float a = aBras * (0.15 + 1.0 * h3); vec3 d = p - vec3(0.0, 1.35, 0.0); p.x = d.x * cos(a) - d.y * sin(a); p.y = 1.35 + d.x * sin(a) + d.y * cos(a); }
        }
        float pose = uPoses > 0.5 ? h : 0.0;
        vec3 q;
        if (pose < 0.55) q = vec3(p.x, p.z + 0.34, -p.y + 0.85);                                  // sur le dos : la face en l'air
        else if (pose < 0.8) q = vec3(-p.x, -p.z + 0.34, p.y - 0.85);                             // sur le ventre
        else q = vec3((h2 < 0.5 ? 1.0 : -1.0) * p.z, -(h2 < 0.5 ? 1.0 : -1.0) * p.x + 0.38, -p.y + 0.85);   // sur le côté
        float c = cos(aInfo.y), s = sin(aInfo.y);
        q = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c);
        if (cache) q = vec3(0.0);
        vMondeC = (q + aPos).xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(q + aPos, 1.0);
      }`,
  f: `
      uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uVieux; uniform vec3 uJambes; uniform vec3 uFusil; uniform vec3 uSac; uniform vec3 uVisage; uniform vec3 uCuir; uniform vec3 uBotte; uniform float uSang, uSangCell; uniform vec3 uSangCoul; uniform sampler2D uSol; uniform vec2 uTaille; uniform float uBoue, uMouille; uniform sampler2D uAO; uniform float uAOon, uSunOn, uAbriOn; uniform float uVarTon;
      varying float vEtat; varying float vPart; varying float vCamp; varying vec4 vSang; varying vec2 vMondeC; varying float vTonC;
      void main() {
        float k = floor(vPart + 0.5);
        vec3 c = vEtat > 1.5 ? uVieux : (vCamp > 0.5 ? uEux : uNous);
        if (k == 3.0) c = uJambes; else if (k == 4.0) c = uFusil; else if (k == 5.0) c = uSac; else if (k == 6.0 || k == 9.0) c = uVisage; else if (k == 7.0) c = uCuir; else if (k == 8.0) c = uBotte;
        if (uVarTon > 0.0) c *= 1.0 + uVarTon * (vTonC * 2.0 - 1.0);
        // (v0.140.3) un mort garde l'aspect qu'il avait vivant : la boue du sol sur son uniforme (la même part selon la hauteur dans le modèle debout) et la lumière du sol (soldatMat)
        if (uBoue > 0.0) {
          vec3 solB = texture2D(uSol, vec2(vMondeC.x / uTaille.x, vMondeC.y / uTaille.y * 0.5)).rgb;
          c = mix(c, solB, uBoue * (0.22 + 0.68 * (1.0 - smoothstep(0.15, 1.15, vSang.y))));
          c *= 1.0 - 0.25 * uMouille;
        }
        // (v0.140.2) le sang des morts : une plaie tirée du numéro du mort (le buste, le ventre ou la tête), des taches autour ; le lendemain (vEtat 2) il a séché : plus sombre, plus rare
        if (uSang > 0.0 && k != 4.0) {
          vec3 cel = floor(vSang.xyz / uSangCell);
          float hs = fract(sin(dot(cel, vec3(12.9898, 78.233, 37.719)) + vSang.w * 91.7) * 43758.5453);
          float cy = 0.75 + 0.85 * fract(vSang.w * 5.3), d = abs(vSang.y - cy);
          float q = (vEtat > 1.5 ? 0.45 : 0.8) * (1.0 - smoothstep(0.12, 0.45, d));
          if (hs < q) c = mix(c, vEtat > 1.5 ? uSangCoul * 0.5 : uSangCoul, uSang);
        }
        if (uSunOn + uAOon + uAbriOn > 0.5) {
          vec4 Lm = texture2D(uAO, vMondeC / uTaille); float fl = 1.0;
          if (uSunOn > 0.5) fl *= 0.72 + 0.28 * Lm.r;
          if (uAOon > 0.5) fl *= 0.65 + 0.35 * pow(Lm.g, 1.3);
          if (uAbriOn > 0.5) fl *= mix(0.4, 1.0, clamp(Lm.b / 0.941, 0.0, 1.0));
          c *= fl;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
};

export const corpsPointMat = {
  v: `
      attribute vec2 aInfo; varying float vEtat;
      void main() { vEtat = aInfo.x; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(0.0, 0.3, 0.0), 1.0); gl_PointSize = 1.0; }`,
  f: `
      uniform vec3 uNous; uniform vec3 uEux; uniform vec3 uVieux; varying float vEtat;
      void main() { gl_FragColor = vec4(vEtat > 1.5 ? uVieux : (vEtat > 0.5 ? uEux : uNous), 1.0); }`,
};

export const herbeMat = {
  v: `
      attribute vec3 aPos; attribute float aHaut; uniform float uT; uniform vec2 uVent; varying float vHaut;
      void main() {
        vHaut = aHaut;
        vec3 p = position;
        float rafale = 0.65 + 0.35 * sin(uT * 2.3 + aPos.x * 0.5 + aPos.z * 0.4);
        p.x += sin(uT * 1.6 + aPos.x * 0.37 + aPos.z * 0.21) * 0.07 * aHaut * (1.0 + length(uVent) * 3.0);        // le vent : l'ondulation
        p.xz += uVent * 0.45 * rafale * aHaut;                                      // et la courbure, dans son sens (uVent : sa force × son sens)
        gl_Position = projectionMatrix * viewMatrix * vec4(p + aPos, 1.0);
      }`,
  f: `uniform vec3 uBas; uniform vec3 uHaut; varying float vHaut;
      void main() { gl_FragColor = vec4(vHaut > 0.6 ? uHaut : uBas, 1.0); }`,
};

export const eclMat = {
  // v0.99.11 (Jérôme : « la fumée en ellipses, plus de cubes ; des volutes plus réalistes ») : une bouffée de fumée (ton > 50) est une ellipse (axes 1 : 0,6) tournée d'un angle tiré de sa position (`vRot`), plus grande d'un tiers
  // (l'ellipse ne remplit que la moitié de son carré), au bord fondu ; les bouffées d'un panache, toutes à des angles différents, se mêlent en volutes.
  // v0.165.0 (Jérôme : « parfois, une sorte de voile noir en fin de journée » dans la vue d'un soldat) : la taille d'un point était celle du zoom (uTaille px pour 0,5 m) quelle que soit sa distance ;
  // à l'œil d'un homme (24 px/m) une bouffée à 100 m était dessinée comme à bout de bras, et les fumées noires des incendies du soir couvraient l'image. Dans une vue à la personne (`uF` > 0 : la focale en
  // pixels), la taille suit la perspective, et une bouffée à moins de 4 m de l'œil s'efface (`vPres`), la fumée lointaine pâlit (vue de côté sur le ciel, elle faisait des taches),
  // et une bouffée y fait 2,4 fois sa taille du dessus (les bouffées d'un panache se fondent) ; hors de ces vues, rien ne change (uF = 0).
  v: `attribute float aTon; attribute float aTaille; varying float vTon; varying float vRot; varying float vRond; varying float vPres; uniform float uTaille; uniform float uF;
      void main() { vTon = aTon; vRot = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * vec4(position, 1.0);
        float d = max(-mv.z, 0.3); vPres = uF > 0.0 ? smoothstep(1.5, 4.0, d) * (aTon > 50.0 ? 1.0 - 0.75 * smoothstep(80.0, 320.0, d) : 1.0) : 1.0;
        float t = max(1.0, floor((uF > 0.0 ? min(128.0, uF * (aTon > 50.0 ? mix(0.5, 1.2, smoothstep(6.0, 25.0, d)) : 0.5) * aTaille / d) : uTaille * aTaille) + 0.5)); gl_PointSize = aTon < 0.0 ? 0.0 : (aTon > 50.0 ? floor(t * 1.35 + 0.5) : t); vRond = t >= 3.0 ? 1.0 : 0.0; if (aTon < 0.0) gl_Position = vec4(2.0); }`,
  f: `uniform sampler2D uPal; uniform float uNP; uniform float uF; varying float vTon; varying float vRot; varying float vRond; varying float vPres;
      void main() {
        float t = floor(vTon + 0.5);
        float a = 1.0;
        // (v0.139.0) un éclat de 3 pixels ou plus (la terre jetée, l'éclair) n'est plus un carré : une motte irrégulière, ovale et tournée
        if (t <= 50.0 && vRond > 0.5) { vec2 q = (gl_PointCoord - 0.5) * 2.0; float c = cos(vRot), s = sin(vRot); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); if (length(vec2(q.x, q.y / 0.72)) > 1.0) discard; }
        if (t > 50.0) {                           // la fumée : une ellipse tournée, au bord fondu (v0.12.1 : fondue ; v0.99.11 : ronde)
          vec2 p = (gl_PointCoord - 0.5) * 2.0; float c = cos(vRot), s = sin(vRot);
          p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
          float d = length(vec2(p.x, p.y / 0.6));
          a = 0.62 * (uF > 0.0 ? vPres : 1.0) * (1.0 - smoothstep(0.55, 1.0, d)); if (d > 1.0) discard;
          t -= 100.0;
        }
        gl_FragColor = vec4(texture2D(uPal, vec2((t + 0.5) / uNP, 0.25)).rgb, a);
      }`,
};

export const crMat = {
  v: `uniform float uT; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = mod(floor(uT * 6.0 + position.x), 2.0) > 0.5 ? 3.0 : 2.0; }`,
  f: `uniform vec3 uCol; void main() { gl_FragColor = vec4(uCol, 1.0); }`,
};

export const plMat = {
  v: `attribute float aVit; uniform float uT; uniform vec2 uC; uniform vec2 uE; uniform float uTaille; uniform vec2 uDer;
      void main() {
        vec3 p = position;
        p.y = 30.0 - mod(uT * aVit + position.y, 40.0);
        // position.x et position.z sont des fractions (0 à 1) de la boîte, qui suit le centre de la vue ; uDer : la dérive accumulée par le vent (m).
        // (Avant la v0.88.1 c'étaient des mètres tirés dans 400 × 300 m : dézoomé, la boîte les répétait en mosaïque et la pluie tombait loin du champ)
        p.x = uC.x - uE.x * 0.5 + fract(position.x + (uDer.x - uC.x) / uE.x) * uE.x;
        p.z = uC.y - uE.y * 0.5 + fract(position.z + (uDer.y - uC.y) / uE.y) * uE.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = uTaille;
      }`,
  f: `uniform vec3 uCol; void main() { if (gl_PointCoord.x > 0.5) discard; gl_FragColor = vec4(uCol, 1.0); }`,
};

// la neige (v0.51.0) : les mêmes points que la pluie, plus lents, ronds (des flocons, pas des traits)
export const neigeMat = { v: plMat.v, f: `uniform vec3 uCol; void main() { gl_FragColor = vec4(uCol, 1.0); }` };

// La pluie et la neige dans le ciel (v0.99.5) : les gouttes en 3D s'arrêtent au bord de la boîte, donc à l'horizon ; ce plan plein écran, à la profondeur du fond (seul le ciel le reçoit), prolonge
// la chute par des traits (ou des flocons) en pixels d'écran, par colonne, tombant au rythme du temps du dessin. Aucun hasard : un hachage de la colonne et du rang.
export const cielPluie = {
  v: `void main() { gl_Position = vec4(position.xy, 0.9995, 1.0); }`,
  f: `uniform vec3 uCol; uniform float uT; uniform float uNeige;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 f = floor(gl_FragCoord.xy);
        float k = uNeige > 0.5 ? f.y / 3.0 + uT * (1.2 + 1.6 * h(vec2(f.x, 3.0))) : f.y / 6.0 + uT * (2.4 + 3.0 * h(vec2(f.x, 3.0)));
        float c = floor(k);
        float a = h(vec2(f.x, c)) > (uNeige > 0.5 ? 0.985 : 0.93) ? 1.0 : 0.0;
        if (uNeige < 0.5 && fract(k) > 0.8) a = 0.0;
        gl_FragColor = vec4(uCol, a);
      }`,
};

export const brumeMat = {
  v: `void main() { gl_Position = vec4(position.xy, -1.0, 1.0); }`,
  // v0.99.6 (Jérôme : « on ne distingue aucune différence avec un jour normal ») : un voile gris sur tout le champ (plus épais au loin) et une fumée basse qui dérive, par blocs de 5 pixels
  // (des bancs de brume : deux octaves de bruit de valeur, qui glissent avec le temps du dessin) ; `uForce` : 1 au brouillard, moins dans la tempête de neige
  f: `uniform vec3 uCol; uniform float uH; uniform float uT; uniform float uForce; uniform vec2 uDer;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float loin = gl_FragCoord.y / uH;                          // 0 en bas, 1 en haut
        vec2 q = floor(gl_FragCoord.xy / 5.0) * 5.0 / uH * 5.0 + vec2(uT * 0.05 + uDer.x * 0.01, -uDer.y * 0.01);
        float banc = 0.65 * bruit(q) + 0.35 * bruit(q * 2.3 + 7.0);
        float a = (0.2 + 0.3 * loin + 0.3 * (banc - 0.4)) * uForce;
        gl_FragColor = vec4(uCol, clamp(a, 0.0, 0.7));
      }`,
};

export const aoMat = {
  v: `attribute vec4 aPos; uniform vec2 uSoleil; varying vec2 vXZ; varying float vLong;
      void main() {
        vec2 d = length(uSoleil) > 0.05 ? normalize(uSoleil) : vec2(0.6, 0.8);
        vec2 xz = vec2(-d.y, d.x) * position.x + (position.y > 0.5 ? uSoleil * aPos.w : vec2(0.0));
        vXZ = vec2(aPos.x + xz.x, aPos.z + xz.y); vLong = position.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(aPos.x + xz.x, aPos.y + 0.04, aPos.z + xz.y, 1.0);
      }`,
  f: `uniform sampler2D uSol; uniform vec2 uTaille; varying vec2 vXZ; varying float vLong;
      void main() {
        gl_FragColor = vec4(texture2D(uSol, vec2(vXZ.x / uTaille.x, (vXZ.y / uTaille.y + 1.0) * 0.5)).rgb, 0.7 - 0.55 * vLong);
      }`,
};

export const lnMat = {
  v: `uniform float uT; varying float vF; void main() { vF = sin(uT * 9.0 + position.x * 3.1 + position.z); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = 2.0; }`,
  f: `uniform vec3 uO; uniform vec3 uH; varying float vF; void main() { gl_FragColor = vec4(vF > -0.3 ? uO : uH, 1.0); }`,
};

export const nuitMat = {
  v: `void main() { gl_Position = vec4(position.xy, -1.0, 1.0); }`,
  f: `uniform vec3 uCol; uniform vec3 uLueur; uniform float uD; uniform float uMode; uniform sampler2D uLum; uniform vec2 uTaille;
      float bayer(vec2 p) {
        vec2 a = mod(p, 2.0), b = mod(floor(p / 2.0), 2.0);
        float m = a.x * 2.0 + a.y * 3.0 - a.x * a.y * 4.0;
        float n = b.x * 2.0 + b.y * 3.0 - b.x * b.y * 4.0;
        return (m * 4.0 + n + 0.5) / 16.0;
      }
      void main() {
        float clair = texture2D(uLum, gl_FragCoord.xy / uTaille).r;
        if (uMode < 0.5) {
          if (bayer(floor(gl_FragCoord.xy)) > uD * (1.0 - clair)) discard;
          gl_FragColor = vec4(uCol, 1.0);
        } else if (uMode < 1.5) {
          gl_FragColor = vec4(uCol, uD * (1.0 - clair));
        } else {
          float halo = clair * clair * 0.38 * min(1.0, uD * 1.6);
          gl_FragColor = vec4(mix(uCol, uLueur, halo / max(0.001, halo + uD * (1.0 - clair))), min(1.0, uD * (1.0 - clair) + halo));
        }
      }`,
};

// Le ciel du jeu (v0.36.8) : un dégradé de l'horizon au zénith et des nuages (un bruit de valeur, quatre octaves) sur un plan haut que la dérive du vent fait glisser.
// Tout vient du rayon de chaque pixel (la caméra : `uInvProj`, `uMonde`), donc le ciel tourne et s'incline avec elle.
export const cielMat = {
  v: `uniform mat4 uInvProj; uniform mat4 uMonde; varying vec3 vDir;
      void main() {
        vec4 p = uInvProj * vec4(position.xy, 1.0, 1.0);
        vDir = (uMonde * vec4(p.xyz / p.w, 0.0)).xyz;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }`,
  f: `uniform vec3 uHor; uniform vec3 uHaut; uniform vec3 uNuage; uniform float uCouv; uniform float uT; uniform vec2 uDer; varying vec3 vDir;
      uniform vec3 uSoleilDir; uniform vec3 uSoleilCoul; uniform float uC2; uniform float uRouge; uniform vec3 uOrange; uniform vec3 uTeinteK; uniform float uVoile; uniform vec3 uTerre; uniform float uVol;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // (v0.134.7, « haut ») LES NUAGES EN VOLUME (Jérôme, 15 nov. : « on a toujours la même texture de nuages, peut-on avoir de vrais nuages ? » ; essai 3 sur 5 du banc) : une couche de 1,2 à 2,4 km
      // traversée par le rayon de chaque pixel (32 pas), un bruit 3D (des bases plus plates et des sommets bourgeonnants : le profil en hauteur), la lumière vers le soleil (4 pas, Beer-Lambert),
      // la diffusion avant (Henyey-Greenstein) qui fait le bord argenté, l'air qui voile le lointain. Le seuil suit la nébulosité du temps (uCouv) : quelques petits cumulus par beau temps, un plafond plein couvert.
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h3(i + vec3(0.0, 1.0, 0.0)), h3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0.0, 0.0, 1.0)), h3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h3(i + vec3(0.0, 1.0, 1.0)), h3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
      float fbm3(vec3 p, int n) { float a = 0.5, s = 0.0, w = 0.0; for (int k = 0; k < 5; k++) { if (k >= n) break; s += a * vn3(p); w += a; p = p * 2.02 + vec3(17.1, 9.3, 4.7); a *= 0.5; } return s / w; }
      float densite(vec3 q, float th) {
        float hh = (q.y - 1.2) / 1.2; if (hh < 0.0 || hh > 1.0) return 0.0;
        float prof = smoothstep(0.0, 0.1, hh) * smoothstep(1.0, 0.35, hh);
        vec3 w = q * 0.7 + vec3(uDer.x, 0.0, uDer.y) * 0.08;
        float n = fbm3(w, 5) * 0.7 + fbm3(w * 0.3 + 3.1, 2) * 0.3;
        return clamp((n - th - (1.0 - prof) * 0.25) * 8.0, 0.0, 1.0);
      }
      vec3 nuagesVolume(vec3 d, vec3 c) {
        if (uCouv < 0.01) return c;
        float e = max(d.y, 0.02), th = mix(0.74, 0.30, uCouv);
        float t0 = 1.2 / e, t1 = min(2.4 / e, t0 + 12.0), dt = (t1 - t0) / 32.0, T = 1.0, mu = dot(d, uSoleilDir);
        float hg = 0.25 * (1.0 - 0.36) / pow(1.36 - 1.2 * mu, 1.5);
        vec3 acc = vec3(0.0);
        for (int k = 0; k < 32; k++) {
          vec3 q = d * (t0 + (float(k) + 0.5) * dt); float de = densite(q, th); if (de <= 0.001) continue;
          float lt = 0.0; for (int j = 1; j <= 4; j++) lt += densite(q + uSoleilDir * 0.12 * float(j), th);
          float hh = (q.y - 1.2) / 1.2; vec3 amb = mix(uNuage * 0.62, uNuage * 0.95, hh);
          amb = mix(amb, amb * 0.7 + uOrange * 0.3, uRouge * 0.5);                       // le dessous des nuages rougit au couchant
          vec3 col = amb + uSoleilCoul * exp(-lt * 0.9) * (0.55 + hg * 1.5);
          float a = 1.0 - exp(-de * dt * 2.5); acc += T * a * col; T *= 1.0 - a; if (T < 0.03) break;
        }
        return mix(acc + T * c, c, (1.0 - exp(-t0 * 0.03)) * 0.75);
      }
      void main() {
        vec3 d = normalize(vDir);
        float e = max(d.y, 0.0);
        vec3 c = mix(uHor, uHaut, smoothstep(0.0, 0.2, e));      // (v0.135.1 : 0,3 → 0,2, le bleu du zénith monte plus vite ; on ne voit du ciel que le bas)
        vec3 fin;
        if (uVol > 0.5) {
          // (session 4 ; « Éclairage : haut ») le ciel v2 du labo lumière : la lueur du soleil (diffusion avant), seulement s'il y a un soleil (uC2) ; les nuages en volume, avec ou sans lui
          float mu = max(dot(d, uSoleilDir), 0.0);
          c += uC2 * uSoleilCoul * (pow(mu, 220.0) * 1.2 + pow(mu, 28.0) * 0.16 + smoothstep(0.9996, 0.99985, mu) * 1.5);
          if (uRouge > 0.0) {
            // (v0.134.5) l'aube et le couchant : une bande orangée sur tout l'horizon, plus vive du côté du soleil (la caméra du jeu le voit rarement en face), le zénith qui fonce ;
            // un mélange continu de l'os et de l'orange d'alerte, comme le soleil bas du labo lumière (js/lumiere/ciel.js)
            vec2 dh = normalize(d.xz + vec2(1e-4)), sh = normalize(uSoleilDir.xz + vec2(1e-4));
            float cote = 0.5 + 0.5 * dot(dh, sh);
            float bande = (1.0 - smoothstep(0.0, 0.32, e)) * (0.45 + 0.55 * cote * cote);
            vec3 chaud = mix(uOrange, vec3(0.894, 0.875, 0.816), 0.15);
            c = mix(c * (1.0 - 0.18 * uRouge * smoothstep(0.08, 0.6, e)), chaud, uRouge * bande * 0.92);
          }
          fin = nuagesVolume(d, c);
        } else {
          // des nuages plats : un bruit sur un plan, le seuil qui laisse paraître la part uCouv du ciel (v0.134.6 : le bruit est à peu près normal, moyenne 0,5, écart 0,1)
          vec2 q = d.xz / (e + 0.35) * 9.0 - uDer;
          float n = 0.5 * bruit(q) + 0.25 * bruit(q * 2.1 + 5.0) + 0.17 * bruit(q * 4.3 + 11.0) + 0.08 * bruit(q * 8.7 + 17.0);
          float seuil = 0.5 + 0.06 * log((1.005 - uCouv) / (uCouv + 0.005));
          fin = mix(c, uNuage, smoothstep(seuil - 0.05, seuil + 0.05, n) * smoothstep(0.0, 0.18, e));
        }
        // (v0.134.5) la teinte chaude du crépuscule multiplie toute l'image (ciel.js) : le ciel la défait d'avance, il garde son bleu et sa bande orangée
        // et le voile du soir (temps.js : la terre qui monte sur tout l'écran de 16 h à 18 h) : le ciel en défait les deux tiers, il reste plus clair que la terre au crépuscule
        fin /= uTeinteK;
        float v = uVoile * 0.67;
        fin = (fin - uTerre * v) / max(0.05, 1.0 - v);
        gl_FragColor = vec4(clamp(fin, 0.0, 1.0), 1.0);
      }`,
};

// Le ciel de nuit (Jérôme, v0.40.0) : des étoiles, la lune dans sa phase, des nuages qui les cachent, une étoile filante de temps en temps. Un plan peint APRÈS le voile de
// la nuit, à la profondeur du fond : seul le ciel (là où le sol n'a rien dessiné) le reçoit. Tout est lu de la direction du rayon de chaque pixel, donc le ciel suit la caméra.
export const nuitCiel = {
  v: cielMat.v,
  f: `uniform vec3 uOs; uniform vec3 uBrume; uniform vec3 uTerre; uniform float uVis; uniform float uT; uniform float uCouv; uniform vec3 uLune; uniform float uClair; uniform vec2 uVue; uniform vec2 uDer; varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bruit(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // une couche « par-dessus » (couleur non prémultipliée)
      vec4 sur(vec4 b, vec3 c, float a) { float o = a + b.a * (1.0 - a); return o <= 0.0 ? vec4(0.0) : vec4((c * a + b.rgb * b.a * (1.0 - a)) / o, o); }
      float segment(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
      void main() {
        vec3 d = normalize(vDir);
        if (d.y <= 0.0 || uVis <= 0.0) { gl_FragColor = vec4(0.0); return; }     // (pas de discard : il couperait le test de profondeur avant le nuanceur)
        float az = atan(d.x, d.z), el = asin(clamp(d.y, -1.0, 1.0));
        // les nuages de la nuit (la même étoffe que le jour, plus épaisse avec la couverture)
        vec2 q = d.xz / (d.y + 0.35) * 9.0 - uDer * 0.7;
        float n = 0.5 * bruit(q) + 0.25 * bruit(q * 2.1 + 5.0) + 0.17 * bruit(q * 4.3 + 11.0) + 0.08 * bruit(q * 8.7 + 17.0);
        float nuage = smoothstep(0.56 - uCouv * 0.5, 0.74 - uCouv * 0.5, n) * smoothstep(0.0, 0.18, d.y);
        vec4 c = vec4(0.0);
        // les étoiles : un point par case d'une grille d'angles (~6 pixels), une sur vingt-cinq, qui scintille
        vec2 g = vec2(az, el) * 110.0, cell = floor(g), f = fract(g);
        float r = h(cell);
        if (r > 0.96) {
          vec2 pos = vec2(h(cell + 7.1), h(cell + 3.3)) * 0.6 + 0.2;
          float tw = 0.65 + 0.35 * sin(uT * (1.5 + 3.0 * h(cell + 1.7)) + r * 50.0);
          c = sur(c, uOs, smoothstep(0.17, 0.07, length(f - pos)) * tw * (0.45 + 0.55 * h(cell + 9.0)));
        }
        // la lune : un disque de 0,03 rad, éclairé selon sa phase (uLune.z : 0 nouvelle, 0,5 pleine), le reste de la face à peine visible
        vec3 m = vec3(sin(uLune.x) * cos(uLune.y), sin(uLune.y), cos(uLune.x) * cos(uLune.y));
        float R = 0.03, ang = acos(clamp(dot(d, m), -1.0, 1.0));
        vec3 droite = normalize(cross(vec3(0.0, 1.0, 0.0), m)), haut = cross(m, droite);
        float lueur = uClair * 0.5 * smoothstep(0.35, 0.0, ang);
        c = sur(c, mix(uBrume, uOs, 0.4), lueur * 0.35);
        if (dot(d, m) > 0.0 && ang < R * 1.6) {
          vec2 l = vec2(dot(d, droite), dot(d, haut)) / (R * 1.0);
          float r2 = dot(l, l);
          if (r2 < 1.0) {
            float z = sqrt(1.0 - r2), psi = 6.2831853 * uLune.z;
            float eclaire = smoothstep(-0.03, 0.08, dot(vec3(l, z), vec3(sin(psi), 0.0, -cos(psi))));
            c = sur(c, mix(uBrume, uOs, 0.5 + 0.5 * z), mix(0.07, 1.0, eclaire));
          }
        }
        // une étoile filante : toutes les 7 s une chance sur deux, 0,9 s de vol, près de là où regarde la caméra
        float k = floor(uT / 7.0), tt = uT - k * 7.0;
        if (h(vec2(k, 1.3)) > 0.5 && tt < 0.9) {
          float a0 = uVue.x + (h(vec2(k, 2.1)) - 0.5) * 0.7, e0 = 0.15 + h(vec2(k, 3.7)) * 0.6, dir = (h(vec2(k, 5.9)) - 0.5) * 1.6;
          vec2 sens = normalize(vec2(sin(dir), -0.6 - 0.4 * h(vec2(k, 8.1))));
          vec2 p = vec2(atan(sin(az - a0), cos(az - a0)) * cos(e0), el - e0);
          vec2 tete = sens * tt * 0.3, queue = tete - sens * 0.05 * min(1.0, tt * 6.0);
          float dist = segment(p, queue, tete), x = clamp(dot(p - queue, tete - queue) / max(dot(tete - queue, tete - queue), 1e-6), 0.0, 1.0);
          c = sur(c, uOs, smoothstep(0.0025, 0.0006, dist) * (1.0 - tt / 0.9) * x);
        }
        // les nuages passent devant : sombres, éclaircis près de la lune
        c = sur(c, mix(uTerre, uBrume, clamp(lueur * 2.5, 0.0, 0.7)), nuage * 0.8);
        gl_FragColor = vec4(c.rgb, c.a * uVis);
      }`,
};
