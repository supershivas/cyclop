// Le sujet « Les cartes du soir » du labo (Jérôme, 26 nov. ; docs/chantiers/cartes-wtf.md). Une maquette : rien n'est en jeu.
// La proposition : à chaque tirage, on choisit entre trois paquets (trois familles de cartes) ; un paquet tient 3 à 5 cartes (hasard) ;
// une carte existe en plusieurs raretés, et sa rareté change ses valeurs (commun, rare, mythique). Les termes du jeu sont soulignés et
// s'expliquent au survol (la bulle et la place de son image : le glossaire du document).
// Trois façons de dessiner le paquet, trois ouvertures, trois façons de dessiner la carte. Couleurs : la palette du jeu, plus celles des raretés
// (l'exception des objets parachutés, RARETES_COULEURS) et la brillance du mythique. `prefers-reduced-motion` : tout est posé d'un coup.
import { PALETTE as P, RARETES_COULEURS as RC, RARETES_BRILLANCE, REFLETS_BRILLANT as RB } from './palette.js?v=0.185.0';
import { RARETES } from './data/largages.js?v=0.185.0';
import { typographie } from './hud/infobulle.js?v=0.185.0';
import { IMAGES_CARTES, ROTATIONS_CARTES, VUES_ROTATION } from './data/cartes-images.js?v=0.185.0';
import { CARTES as CARTES_JEU, FAMILLES_CARTES, GLOSSAIRE_CARTES, ORDRE_RARETES_CARTES, RARETES_CARTES } from './data/cartes.js?v=0.185.0';

const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls = '', ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k != null)); return e; };
const bouton = (texte, f) => { const b = el('button', 'essai', texte); b.type = 'button'; b.onclick = f; return b; };

// ─── Les données de l'exemple ───────────────────────────────────────────────────────────────────────
// Les six raretés d'une carte : celles des largages (Jérôme, 26 nov. : un foil et une texture par rareté)
export const TIERS = ORDRE_RARETES_CARTES;      // cinq : celles des largages sans le peu commun (Jérôme, 2 déc.)
const NOM_TIER = t => RARETES[t].nom;
const CRANS = Object.fromEntries(TIERS.map((t, k) => [t, k + 1]));      // la rareté en losanges : un à cinq

export const FAMILLES = FAMILLES_CARTES;      // les six familles du jeu (data/cartes.js)

// `[[terme]]` : un terme du glossaire, souligné, expliqué au survol. `image` : ce que montrera l'image de la carte (une place vide pour l'instant).
// `r` : la description à chaque rareté (les six des largages) ; la valeur est dans la phrase (Jérôme, 26 nov. : « les gros chiffres ne sont pas clairs »).
// `[[terme|texte]]` : le texte montré, si ce n'est pas le terme lui-même.
export const CARTES = CARTES_JEU;      // les cartes du jeu (data/cartes.js) : une seule source

// La bulle de chaque terme et la description de son image (docs/chantiers/cartes-wtf.md, « Le glossaire du survol »)
export const GLOSSAIRE = GLOSSAIRE_CARTES;      // les termes

// Les trois paquets d'un tirage, et le contenu de chacun (exemple fixe : 3, 4 et 5 cartes ; en jeu, tiré de la graine).
// La rareté du paquet (Jérôme, 26 nov.) : commun (mat), brillant, rose (brillant, et toujours une carte mythique dedans).
export const TIRAGE = [
  { famille: 'musette', rarete: 'commun', cartes: [['depot', 'commun'], ['roulant', 'rare'], ['quatreCents', 'commun']] },
  { famille: 'hommes', rarete: 'brillant', cartes: [['renforts', 'commun'], ['clairon', 'commun'], ['flammes', 'rare'], ['renforts', 'epique']] },
  { famille: 'percee', rarete: 'rose', cartes: [['nidMatin', 'commun'], ['crapouillot', 'rare'], ['moteur', 'rare'], ['ftMatin', 'legendaire'], ['escadrille', 'relique']] },
];

// ─── L'inclinaison au survol : l'objet penche vers le curseur, un reflet suit (--mx, --my) ─────────
// Le cadre est mesuré à l'entrée du curseur (avant l'inclinaison) : sinon il bouge avec elle et l'objet tremble.
// Une seule boucle pour tous les objets inclinables : chacun glisse vers sa pente voulue (le curseur, sinon son balancement, sinon à plat) ;
// rien ne saute quand le curseur part (Jérôme, 2 déc. : « au roll-out, l'animation revenait au début ; le cycle doit être naturel »).
const inclines = new Set();
let tic = null, tPrec = 0;
function boucleInclinaison(t) {
  const dt = Math.min(100, t - (tPrec || t)); tPrec = t;
  for (const f of inclines) f(t, dt);
  tic = inclines.size ? requestAnimationFrame(boucleInclinaison) : (tPrec = 0, null);
}
/* `max` : la pente au bord (degrés) ; `balance` : l'amplitude du balancement au repos (degrés ; 0 : à plat). Le cadre est mesuré à l'entrée du curseur
   (avant l'inclinaison) : sinon il bouge avec elle et l'objet tremble. Un objet `data-fige` n'est pas touché (une animation le mène). */
export function inclinable(e, max = 16, { balance = 0 } = {}) {
  let r = null, vise = null, rx = 0, ry = 0, sc = 1, vu = false;
  const phase = (inclines.size * 2371) % 7000;      // (les cartes d'un rang ne se balancent pas d'un même pas ; sans hasard)
  e.classList.add('cs-incl');
  const poser = ev => {
    if (e.dataset.fige || reduit()) return;
    r ??= e.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    vise = [(0.5 - y) * max, (x - 0.5) * max];
    e.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`); e.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    e.classList.add('is-survol');
  };
  const pas = (t, dt) => {
    if (!e.isConnected) { if (vu) inclines.delete(pas); return; }
    vu = true;
    if (e.dataset.fige || reduit()) return;
    const u = (t + phase) / 7000 * 2 * Math.PI;
    const [cx, cy] = vise ?? (balance ? [balance * 0.35 * Math.cos(u * 0.8), balance * Math.sin(u)] : [0, 0]), cs = vise ? 1.05 : 1;
    const k = 1 - Math.exp(-dt / (vise ? 90 : 260));      // (le retour au balancement est plus lent que la prise du curseur)
    rx += (cx - rx) * k; ry += (cy - ry) * k; sc += (cs - sc) * k;
    if (!balance && !vise && Math.abs(rx) + Math.abs(ry) < 0.02 && Math.abs(sc - 1) < 0.001) { if (e.style.transform) { e.style.transform = ''; e.style.setProperty('--sx', 0); e.style.setProperty('--sy', 0); } rx = ry = 0; sc = 1; return; }
    e.style.transform = `perspective(800px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    // la pente, lue par l'extrusion des textes (le dos d'une lettre en relief se voit du côté opposé à la pente : -sin ry, +sin rx)
    e.style.setProperty('--sx', (-Math.sin(ry * Math.PI / 180)).toFixed(4)); e.style.setProperty('--sy', Math.sin(rx * Math.PI / 180).toFixed(4));
  };
  inclines.add(pas); tic ??= requestAnimationFrame(boucleInclinaison);
  e.addEventListener('pointerenter', ev => { r = null; poser(ev); });
  e.addEventListener('pointermove', poser);
  e.addEventListener('pointerleave', () => { r = null; vise = null; e.classList.remove('is-survol'); });
  return e;
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
// L'irisation : les couleurs des raretés (l'exception des objets parachutés) en bandes obliques, qui glissent avec le curseur
const FONCE = c => `color-mix(in srgb,${c} 62%,black)`;      // une couleur de rareté foncée, lisible sur l'os
const IRIS = a => `linear-gradient(125deg,${['rare', 'epique', 'relique', 'legendaire', 'peuCommun', 'rare', 'epique'].map(k => rgba(RC[k], a)).join(',')}) var(--mx,20%) var(--my,20%)/400% 400%`;

// ─── Le style (une feuille pour tout le sujet) ─────────────────────────────────────────────────────
const [M0, M1] = RARETES_BRILLANCE.relique;
// la lumière d'un sachet qu'on ouvre : ses tons (le premier fait la source, les rais tirent parmi tous)
const LUMIERE_PAQUET = { commun: [P.o], brillant: [RC.rare, RB.ciel, RB.turquoise, P.o], rose: [M1, M0, M1, P.o] };
// Le booster : brillant (des bandes de reflet aux tons de la palette, un éclat d'os qui suit le curseur), dentelé en haut et en bas, la bande du haut se déchire.
// Le foil du mythique : des bandes rouge et rose (la brillance du mythique, RARETES_BRILLANCE) et des paillettes d'os, qui glissent avec le curseur.
// La texture imprimée du sachet, à l'encre (Jérôme, 4 déc. : « une texture en fonction de la rareté : grain, petits points, nuages, avec de l'encre ») :
// un bruit SVG (feTurbulence) dont la valeur devient l'opacité d'une encre ; le grain du mat (fin, serré), les nuages du rose (larges, doux) ; les points du
// brillant sont une trame (deux grilles de points décalées). Rien n'est tiré au hasard du jeu : le bruit est celui du navigateur, à graine fixe.
const encreSVG = (freq, oct, hex, k, c, graine) => {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3));
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${graine}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${-c}'/></filter><rect width='200' height='200' filter='url(%23f)'/></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'")}")`;
};
// L'or du sceau : l'orange des raretés éclairci d'os, foncé de terre (des fondus de couleurs déjà permises)
const OR = { clair: `color-mix(in srgb,${RC.legendaire} 22%,${P.o})`, moyen: `color-mix(in srgb,${RC.legendaire} 50%,${P.o})`, fonce: `color-mix(in srgb,${RC.legendaire} 50%,${P.t})` };
// le relief d'un pin : un liseré de lumière en haut à gauche, d'ombre en bas à droite, une ombre portée ; sur un sujet détouré, il suit sa silhouette
const PIN = `drop-shadow(-1px -1px 0 ${rgba(P.o, .75)}) drop-shadow(1px 1px 0 ${rgba(P.t, .7)}) drop-shadow(3px 5px 3px rgba(0,0,0,.5))`;
const W_BO = 184, H_BO = 312, H_HAUT = 34, H_CARTE = 248;
const CSS_BOOSTER = `
.cs-incl{transform-origin:50% 50%}      /* (pas de will-change : le texte serait pixellisé à plat puis agrandi, flou une fois penché) */
.cs-reflet{position:absolute;inset:0;pointer-events:none;z-index:4;opacity:0;transition:opacity .2s;
  background:radial-gradient(circle at var(--mx,50%) var(--my,50%),${rgba(P.o, .5)},transparent 55%);mix-blend-mode:soft-light}
.is-survol>.cs-reflet{opacity:1}
.cs-foil{position:absolute;inset:0;pointer-events:none;z-index:3;mix-blend-mode:hard-light;opacity:.42;
  background:repeating-linear-gradient(115deg,transparent 0 6%,${rgba(M0, .75)} 9%,${rgba(P.o, .85)} 12%,${rgba(M1, .75)} 15%,transparent 19% 26%),
    radial-gradient(circle,${rgba(P.o, .95)} 0 .8px,transparent 1.4px) 0 0/7px 7px;
  background-size:300% 300%,7px 7px;background-position:var(--mx,50%) var(--my,50%),0 0;animation:cs-foil 7s linear infinite alternate}
.is-survol>.cs-foil{opacity:.6}
@keyframes cs-foil{from{background-position:0% 30%,0 0}to{background-position:100% 70%,0 0}}
.bo{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:10px}.bo{position:relative}
.bo:focus-visible .bo-corps{outline:2px solid ${P.n};outline-offset:6px}
.bo .cs-nom{font-weight:600}.bo .cs-nb{color:${P.r};font-size:12px}
.bo.is-on .cs-nom{color:${P.n}}
.bo-corps{position:relative;width:${W_BO}px;height:${H_BO}px;transform-style:preserve-3d}
/* le paquet en 3D (Jérôme, 2 déc. : « l'épaisseur du tas de cartes, la finesse des parties externes, le relief des textes avec une encre spéciale ») :
   des tranches empilées derrière la face font l'épaisseur (selon le nombre de cartes), la face est bombée, les dentelures et les soudures sont fines,
   les textes sont en relief. Un filtre ou un mode de fusion sur le paquet l'aplatirait : l'ombre est une plaque floue posée derrière, le reflet en fondu normal. */
.bo-3d{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}
.bo-tranche{position:absolute;inset:0}
.bo-ombre{position:absolute;left:10px;right:10px;top:${H_HAUT + 12}px;bottom:-6px;background:rgba(0,0,0,.5);filter:blur(7px);border-radius:10px}
.bo-corps>.cs-reflet{mix-blend-mode:normal;background:radial-gradient(circle at var(--mx,50%) var(--my,50%),${rgba(P.o, .2)},transparent 55%);transform:translateZ(2px)}      /* (devant la face et les textes : à plat avec elle, l'ordre 3D le cachait par endroits) */
.bo-corps>.bo-pointilles{transform:translateZ(0.5px)}
.bo-coussin{position:absolute;inset:0;pointer-events:none;z-index:1;
  background:radial-gradient(ellipse 75% 50% at 50% 46%,${rgba(P.o, .1)},transparent 70%),linear-gradient(90deg,rgba(0,0,0,.3),transparent 9%,transparent 91%,rgba(0,0,0,.3))}
.bo-metal{background:repeating-linear-gradient(90deg,${rgba(P.o, .05)} 0 1px,transparent 1px 3px),
  linear-gradient(160deg,color-mix(in srgb,var(--fam) 45%,black) 0%,color-mix(in srgb,var(--fam) 70%,black) 18%,var(--fam) 29%,color-mix(in srgb,var(--fam) 70%,${P.o}) 32%,
  color-mix(in srgb,var(--fam) 66%,black) 40%,color-mix(in srgb,var(--fam) 42%,black) 58%,color-mix(in srgb,var(--fam) 76%,black) 76%,var(--fam) 86%,color-mix(in srgb,var(--fam) 48%,black) 100%)}      /* (Jérôme, 4 déc. : plus aucun marron : la couleur du paquet foncée de noir, plus de terre) */      /* (Jérôme, 3 déc. : « le bleu est terne » ; le dégradé passait par la boue : la couleur de la famille, éclaircie d'os et foncée de terre, rien d'autre) */
.bo-metal::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(115deg,transparent 30%,${rgba(P.o, .4)} 44%,transparent 52%,${rgba(P.o, .16)} 60%,transparent 68%);
  background-size:260% 100%;background-position:var(--mx,30%) 0;animation:bo-lustre 5s ease-in-out infinite alternate}
/* le brillant : des reflets holographiques (Jérôme, 3 déc. : « des reflets plus colorés ») ; deux bandes irisées qui glissent à des vitesses différentes, aux couleurs des raretés */
.bo-brillant .bo-metal::after{background:
  linear-gradient(115deg,transparent 22%,${rgba(RB.turquoise, .5)} 32%,${rgba(P.o, .5)} 40%,${rgba(RB.ciel, .55)} 47%,${rgba(RB.turquoise, .4)} 56%,transparent 68%) 0 0/260% 100%,
  linear-gradient(70deg,transparent 35%,${rgba(RB.ciel, .32)} 45%,${rgba(RB.turquoise, .3)} 53%,transparent 64%) 0 0/320% 100%;      /* (Jérôme, 4 déc. : turquoise et bleu ciel) */
  animation:bo-holo 5s ease-in-out infinite alternate}
@keyframes bo-holo{from{background-position:0% 0,100% 0}to{background-position:100% 0,0% 0}}
@keyframes bo-lustre{from{background-position:0% 0}to{background-position:100% 0}}
.bo-haut{position:absolute;inset:0;z-index:3;transform-origin:100% ${H_HAUT}px}
.bo-hautf::before,.bo-face::before{content:"";position:absolute;left:0;right:0;height:15px;z-index:4;
  background:linear-gradient(90deg,transparent calc(var(--mx,50%) - 24%),${rgba(P.o, .7)} var(--mx,50%),transparent calc(var(--mx,50%) + 24%)),
    repeating-linear-gradient(90deg,rgba(0,0,0,.38) 0 1px,${rgba(P.o, .22)} 1px 2px,transparent 2px 3px),linear-gradient(${rgba(P.o, .2)},rgba(0,0,0,.2))}      /* (les crans marqués, et brillants là où passe le curseur) */
.bo-hautf::after,.bo-face>.bo-soudure{content:"";position:absolute;left:0;right:0;height:1px;background:${rgba(P.o, .25)};box-shadow:0 1px 0 rgba(0,0,0,.35);z-index:2}
.bo-hautf::before{top:0}.bo-face::before{bottom:0}.bo-hautf::after{top:15px}.bo-face>.bo-soudure{bottom:15px}
.bo-hautf{position:absolute;inset:0;overflow:hidden}
.bo-face{position:absolute;inset:0;overflow:hidden}
.bo-pointilles{position:absolute;left:6px;right:6px;top:${H_HAUT - 1}px;height:0;border-top:1px dashed ${rgba(P.o, .4)};z-index:4;pointer-events:none}
.bo-jeu{position:absolute;top:${H_HAUT + 16}px;left:0;right:0;text-align:center;font-family:'Antonio','Arial Narrow',sans-serif;font-weight:300;font-size:12px;letter-spacing:.32em;color:${P.o}}
.bo-set{position:absolute;left:10px;right:10px;top:${H_HAUT + 36}px;text-align:center;font-family:'Antonio','Arial Narrow',sans-serif;font-weight:300;font-size:34px;line-height:1.02;letter-spacing:.1em;text-transform:uppercase;color:${P.o}}
/* les textes en vrai relief (Jérôme, 3 déc. : « un effet étrange sur le texte ; il faut un vrai effet 3D ») : la lettre est un bloc épais ; son flanc est une
   suite d'ombres pas à pas (un quart de pixel), dans le plan du paquet, que la pente déplace (--sx, --sy : inclinable) comme une vraie épaisseur vue de biais ;
   l'encre est une copie nette par-dessus. Les couches empilées en translateZ d'avant se dessinaient chacune à part : crénelées, dédoublées. */
.bo-txt{pointer-events:none}
.bo-txt>.bo-ext{position:relative;color:var(--flanc)}
.bo-txt>.bo-encre{position:absolute;inset:0}
.bo-set>.bo-ext{text-shadow:calc(var(--sx,0) * 0.25px) calc(var(--sy,0) * 0.25px) 0 color-mix(in srgb,var(--flanc) 98%,black),calc(var(--sx,0) * 0.5px) calc(var(--sy,0) * 0.5px) 0 color-mix(in srgb,var(--flanc) 97%,black),calc(var(--sx,0) * 0.75px) calc(var(--sy,0) * 0.75px) 0 color-mix(in srgb,var(--flanc) 95%,black),calc(var(--sx,0) * 1px) calc(var(--sy,0) * 1px) 0 color-mix(in srgb,var(--flanc) 94%,black),calc(var(--sx,0) * 1.25px) calc(var(--sy,0) * 1.25px) 0 color-mix(in srgb,var(--flanc) 92%,black),calc(var(--sx,0) * 1.5px) calc(var(--sy,0) * 1.5px) 0 color-mix(in srgb,var(--flanc) 91%,black),calc(var(--sx,0) * 1.75px) calc(var(--sy,0) * 1.75px) 0 color-mix(in srgb,var(--flanc) 89%,black),calc(var(--sx,0) * 2px) calc(var(--sy,0) * 2px) 0 color-mix(in srgb,var(--flanc) 88%,black),calc(var(--sx,0) * 2.25px) calc(var(--sy,0) * 2.25px) 0 color-mix(in srgb,var(--flanc) 86%,black),calc(var(--sx,0) * 2.5px) calc(var(--sy,0) * 2.5px) 0 color-mix(in srgb,var(--flanc) 85%,black),calc(var(--sx,0) * 2.75px) calc(var(--sy,0) * 2.75px) 0 color-mix(in srgb,var(--flanc) 83%,black),calc(var(--sx,0) * 3px) calc(var(--sy,0) * 3px) 0 color-mix(in srgb,var(--flanc) 82%,black),calc(var(--sx,0) * 3.25px) calc(var(--sy,0) * 3.25px) 0 color-mix(in srgb,var(--flanc) 80%,black),calc(var(--sx,0) * 3.5px) calc(var(--sy,0) * 3.5px) 0 color-mix(in srgb,var(--flanc) 79%,black),calc(var(--sx,0) * 3.75px) calc(var(--sy,0) * 3.75px) 0 color-mix(in srgb,var(--flanc) 77%,black),calc(var(--sx,0) * 4px) calc(var(--sy,0) * 4px) 0 color-mix(in srgb,var(--flanc) 76%,black),calc(var(--sx,0) * 4.25px) calc(var(--sy,0) * 4.25px) 0 color-mix(in srgb,var(--flanc) 74%,black),calc(var(--sx,0) * 4.5px) calc(var(--sy,0) * 4.5px) 0 color-mix(in srgb,var(--flanc) 72%,black),calc(var(--sx,0) * 4.75px) calc(var(--sy,0) * 4.75px) 0 color-mix(in srgb,var(--flanc) 71%,black),calc(var(--sx,0) * 5px) calc(var(--sy,0) * 5px) 0 color-mix(in srgb,var(--flanc) 69%,black),calc(var(--sx,0) * 5.25px) calc(var(--sy,0) * 5.25px) 0 color-mix(in srgb,var(--flanc) 68%,black),calc(var(--sx,0) * 5.5px) calc(var(--sy,0) * 5.5px) 0 color-mix(in srgb,var(--flanc) 66%,black),calc(var(--sx,0) * 5.75px) calc(var(--sy,0) * 5.75px) 0 color-mix(in srgb,var(--flanc) 65%,black),calc(var(--sx,0) * 6px) calc(var(--sy,0) * 6px) 0 color-mix(in srgb,var(--flanc) 63%,black),calc(var(--sx,0) * 6.25px) calc(var(--sy,0) * 6.25px) 0 color-mix(in srgb,var(--flanc) 62%,black),calc(var(--sx,0) * 6.5px) calc(var(--sy,0) * 6.5px) 0 color-mix(in srgb,var(--flanc) 60%,black),calc(var(--sx,0) * 6.75px) calc(var(--sy,0) * 6.75px) 0 color-mix(in srgb,var(--flanc) 59%,black),calc(var(--sx,0) * 7px) calc(var(--sy,0) * 7px) 0 color-mix(in srgb,var(--flanc) 57%,black),calc(var(--sx,0) * 7.25px) calc(var(--sy,0) * 7.25px) 0 color-mix(in srgb,var(--flanc) 56%,black),calc(var(--sx,0) * 7.5px) calc(var(--sy,0) * 7.5px) 0 color-mix(in srgb,var(--flanc) 54%,black),calc(var(--sx,0) * 7.75px) calc(var(--sy,0) * 7.75px) 0 color-mix(in srgb,var(--flanc) 53%,black),calc(var(--sx,0) * 8px) calc(var(--sy,0) * 8px) 0 color-mix(in srgb,var(--flanc) 51%,black),calc(var(--sx,0) * 8.25px) calc(var(--sy,0) * 8.25px) 0 color-mix(in srgb,var(--flanc) 50%,black),calc(var(--sx,0) * 8.5px) calc(var(--sy,0) * 8.5px) 0 color-mix(in srgb,var(--flanc) 48%,black),calc(var(--sx,0) * 8.75px) calc(var(--sy,0) * 8.75px) 0 color-mix(in srgb,var(--flanc) 47%,black),calc(var(--sx,0) * 9px) calc(var(--sy,0) * 9px) 0 color-mix(in srgb,var(--flanc) 45%,black),calc(var(--sx,0) * 10px + 1px) calc(var(--sy,0) * 10px + 2px) 3px ${rgba(P.t, .55)}}
.bo-jeu>.bo-ext{text-shadow:calc(var(--sx,0) * 0.25px) calc(var(--sy,0) * 0.25px) 0 color-mix(in srgb,var(--flanc) 95%,black),calc(var(--sx,0) * 0.5px) calc(var(--sy,0) * 0.5px) 0 color-mix(in srgb,var(--flanc) 91%,black),calc(var(--sx,0) * 0.75px) calc(var(--sy,0) * 0.75px) 0 color-mix(in srgb,var(--flanc) 86%,black),calc(var(--sx,0) * 1px) calc(var(--sy,0) * 1px) 0 color-mix(in srgb,var(--flanc) 82%,black),calc(var(--sx,0) * 1.25px) calc(var(--sy,0) * 1.25px) 0 color-mix(in srgb,var(--flanc) 77%,black),calc(var(--sx,0) * 1.5px) calc(var(--sy,0) * 1.5px) 0 color-mix(in srgb,var(--flanc) 72%,black),calc(var(--sx,0) * 1.75px) calc(var(--sy,0) * 1.75px) 0 color-mix(in srgb,var(--flanc) 68%,black),calc(var(--sx,0) * 2px) calc(var(--sy,0) * 2px) 0 color-mix(in srgb,var(--flanc) 63%,black),calc(var(--sx,0) * 2.25px) calc(var(--sy,0) * 2.25px) 0 color-mix(in srgb,var(--flanc) 59%,black),calc(var(--sx,0) * 2.5px) calc(var(--sy,0) * 2.5px) 0 color-mix(in srgb,var(--flanc) 54%,black),calc(var(--sx,0) * 2.75px) calc(var(--sy,0) * 2.75px) 0 color-mix(in srgb,var(--flanc) 50%,black),calc(var(--sx,0) * 3px) calc(var(--sy,0) * 3px) 0 color-mix(in srgb,var(--flanc) 45%,black),calc(var(--sx,0) * 4px + 1px) calc(var(--sy,0) * 4px + 2px) 3px ${rgba(P.t, .55)}}
/* l'encre : mate sur le paquet commun, métal qui glisse sur le brillant, irisée sur le rose */
.bo-commun .bo-encre{color:${P.t}}
.bo-commun .bo-pointilles{border-top-color:rgba(0,0,0,.3)}
.bo-brillant .bo-encre,.bo-rose .bo-encre{color:transparent;-webkit-background-clip:text;background-clip:text;background-size:300% 100%;animation:cs-encre 5s ease-in-out infinite alternate}
.bo-brillant .bo-encre{background-image:linear-gradient(100deg,${P.o} 10%,${RB.ciel} 26%,${P.o} 40%,${RB.turquoise} 52%,${P.o} 64%,${RB.ciel} 80%,${P.o} 92%)}
.bo-rose .bo-encre{background-image:linear-gradient(100deg,${P.o} 5%,${RC.legendaire} 20%,${P.o} 32%,${RC.peuCommun} 42%,${RC.rare} 54%,${RC.epique} 66%,${M1} 78%,${P.o} 90%)}
.bo-mat{background:linear-gradient(170deg,${P.o},color-mix(in srgb,${P.o} 78%,${P.r}) 75%)}      /* le paquet commun : de l'os (Jérôme, 4 déc.) */
.bo-rosee{background:linear-gradient(160deg,${M1} 0%,color-mix(in srgb,${M0} 60%,black) 40%,${M0} 62%,color-mix(in srgb,${M1} 60%,black) 82%,${M1} 100%)}
.bo-rosee .cs-foil{opacity:.5;z-index:1}
.bo-eclat{position:absolute;z-index:6;pointer-events:none}
.bo-cartes{position:absolute;inset:0;transform-style:preserve-3d}
.bo-cartes .cs-carte{position:absolute;left:${(W_BO - 150) / 2}px;top:${H_HAUT + 18}px}
.bo-dechirure{position:absolute;left:0;top:${H_HAUT - 2}px;height:3px;width:0;background:black;z-index:5;pointer-events:none}
.bo-table{position:relative;height:580px;overflow:hidden}
.bo-table>.bo{position:absolute;left:50%;top:276px;margin-left:-${W_BO / 2}px}
.bo-place{position:absolute;left:0;top:0}
.bo-place:hover{z-index:40!important}
.cs-eclat{z-index:6}
.bo-fente{position:absolute;pointer-events:none;opacity:0}
.bo-halo{position:absolute;width:0;height:0;z-index:5;pointer-events:none}
.bo-halo>*{position:absolute;bottom:0;pointer-events:none;opacity:0;transform-origin:50% 100%;mix-blend-mode:screen}
.bo-fente{left:2px;right:2px;top:${H_HAUT - 7}px;height:14px;border-radius:7px;filter:blur(3px)}
.bo-lumiere{left:-${Math.round(W_BO * 0.8)}px;width:${Math.round(W_BO * 1.6)}px;height:300px;filter:blur(8px)}
.bo-rai{clip-path:polygon(46% 100%,54% 100%,100% 0,0 0)}
.bo-bouche{position:absolute;left:-8px;right:-8px;top:${H_HAUT - 26}px;height:44px;border-radius:50%;filter:blur(5px);pointer-events:none;opacity:0;mix-blend-mode:screen}
.bo-etinc{position:absolute;width:3px;height:3px;rotate:45deg;pointer-events:none}
.bo-flash{position:absolute;inset:0;pointer-events:none;z-index:80}
/* la texture imprimée à l'encre, par rareté (Jérôme, 4 déc.) : le grain du mat, les petits points du brillant, les nuages du rose */
.bo-texture{position:absolute;inset:0;pointer-events:none}
.bo-commun .bo-texture{background:${encreSVG(0.85, 2, P.t, 1.5, 0.62, 3)},${encreSVG(0.06, 3, P.t, 1.4, 0.85, 9)};opacity:.75}
.bo-brillant .bo-texture{background:radial-gradient(circle,color-mix(in srgb,color-mix(in srgb,${P.n} 30%,black) 70%,transparent) 0 .9px,transparent 1.3px) 0 0/5px 5px,
  radial-gradient(circle,${rgba(RB.ciel, .4)} 0 .6px,transparent 1px) 2.5px 2.5px/5px 5px}
.bo-rose .bo-texture{background:${encreSVG(0.012, 4, P.t, 2.2, 1.05, 5)},${encreSVG(0.02, 4, P.o, 1.9, 1.05, 11)};opacity:.8}
/* le reflet holographique qui suit le curseur, sur toute la face (Jérôme, 4 déc. : « les paquets font pauvres ») */
.bo-holo{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:.22;transition:opacity .25s;mix-blend-mode:color-dodge;background-size:260% 260%;background-position:var(--mx,40%) var(--my,40%)}
.is-survol .bo-holo{opacity:.7}.bo-brillant .is-survol .bo-holo{opacity:.42}
.bo-commun .bo-holo{mix-blend-mode:soft-light;opacity:.45;background-image:linear-gradient(115deg,transparent 30%,${rgba(P.o, .9)} 46%,${rgba(P.r, .6)} 52%,transparent 68%)}
.bo-commun .is-survol .bo-holo{opacity:1}
.bo-brillant .bo-holo{background-image:linear-gradient(115deg,transparent 36%,${rgba(RB.turquoise, .55)} 43%,${rgba(P.o, .7)} 48%,${rgba(RB.ciel, .6)} 53%,${rgba(RB.turquoise, .4)} 58%,transparent 64%)}
.bo-rose .bo-holo{background-image:linear-gradient(115deg,transparent 32%,${rgba(RC.legendaire, .5)} 39%,${rgba(P.o, .6)} 44%,${rgba(RC.rare, .5)} 49%,${rgba(RC.epique, .5)} 54%,${rgba(M1, .55)} 59%,transparent 66%)}
/* l'illustration : le modèle vedette de la famille qui tourne, posé SUR le sachet comme un pin (Jérôme, 4 déc. : « pas de cadre du tout ! l'image est sur fond
   transparent ; elle n'a pas de texture mais un relief, comme un pin au-dessus ») : hors du découpage de la face (ni texture ni reflet dessus), un peu devant
   elle, un liseré de lumière en haut à gauche, d'ombre en bas à droite, et son ombre portée sur le papier ; les trois suivent la silhouette (des drop-shadow) */
.bo-illu{position:absolute;left:4px;right:4px;top:${H_HAUT + 112}px;height:134px;display:grid;place-items:center;transform:translateZ(2px);filter:${PIN}}
.bo-illu>img{width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.bo-illu>i{font-style:normal;font-size:52px;color:${P.o}}
/* le sceau doré en relief */
.bo-sceau{position:absolute;right:6px;top:${H_HAUT + 102}px;width:46px;height:46px;transform:translateZ(3px) rotate(-12deg);filter:drop-shadow(0 2px 1px rgba(0,0,0,.55)) drop-shadow(0 -.5px 0 ${rgba(P.o, .5)})}
.bo-sceau>svg{display:block}
.bo-sceau::after{content:"";position:absolute;inset:3px;border-radius:50%;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(circle at var(--mx,30%) var(--my,25%),${rgba(P.o, .75)},transparent 45%)}
/* la mise en scène du soir : le halo de la rareté au sol, le paquet qui flotte et respire */
.bo-sol{position:absolute;left:50%;top:${H_BO - 26}px;width:${Math.round(W_BO * 1.5)}px;height:58px;margin-left:-${Math.round(W_BO * 0.75)}px;border-radius:50%;pointer-events:none;
  background:radial-gradient(closest-side,var(--sol),transparent);opacity:.35;filter:blur(7px);mix-blend-mode:screen}
.bo-pose{animation:bo-flotte 3.2s ease-in-out infinite alternate;animation-delay:var(--retard,0s)}
.bo-pose>.bo-sol{animation:bo-sol 3.2s ease-in-out infinite alternate;animation-delay:var(--retard,0s)}
@keyframes bo-flotte{from{transform:translateY(0) scale(1)}to{transform:translateY(-9px) scale(1.012)}}
@keyframes bo-sol{from{opacity:.7;transform:translateY(0) scale(1)}to{opacity:.4;transform:translateY(9px) scale(.86)}}
@media (prefers-reduced-motion: reduce){.bo-pose,.bo-pose>.bo-sol{animation:none}}
@media (prefers-reduced-motion: reduce){.cs-foil,.bo-metal::after,.bo-encre{animation:none}}
`;
export const CSS_CARTES = `
.cs{font:13px/1.4 ui-monospace,"DejaVu Sans Mono",Menlo,Consolas,monospace;color:${P.o};background:${P.s};padding:20px;min-height:100%;box-sizing:border-box;position:relative}
.cs h3{margin:0 0 4px;font-size:15px;font-weight:600;letter-spacing:.04em}
.cs .cs-sous{color:${P.r};margin:0 0 16px}
.cs-rang{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-end;justify-content:center;margin:10px 0 18px}
.cs .labo-x,.cs button.essai{color:${P.t}}
.cs button.essai[aria-pressed=true]{background:${P.n};border-color:${P.n}}
.cs-six{display:grid;grid-template-columns:repeat(auto-fit,150px);gap:64px 70px;justify-content:center;padding:34px 0 24px}
@media (max-width:520px){.cs-six{gap:48px 24px}.cs{padding:12px}}
.cs-famille{margin-top:18px}.cs-famille>h3{border-bottom:1px solid ${P.g};padding-bottom:4px}
.cs-pied{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:6px}
.cs-legende{text-align:center;color:${P.r};margin-top:8px;font-size:12px}
.cs-terme{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:2px;cursor:help}
.cs-bulle{position:fixed;z-index:1000;width:max-content;max-width:260px;font-family:var(--jeu-police,monospace);line-height:1.35;background:${P.t};color:${P.o};border:1px solid ${P.g};padding:8px;font-size:12px;pointer-events:none;box-shadow:0 4px 0 rgba(0,0,0,.4)}
.cs-bulle b{display:block;margin-bottom:4px}
.cs-bulle .cs-img{border:1px dashed ${P.g};color:${P.r};padding:14px 6px;margin-bottom:6px;text-align:center;font-size:11px;background:${P.s}}
/* le paquet : un bouton (on le choisit) */
.cs-paquet{all:unset;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px;transition:transform .15s}
.cs-paquet:hover,.cs-paquet:focus-visible{transform:translateY(-6px)}
.cs-paquet:focus-visible{outline:2px solid ${P.n};outline-offset:6px}
.cs-paquet .cs-nom{font-weight:600}
.cs-paquet .cs-nb{color:${P.r};font-size:12px}
.cs-paquet.is-on .cs-nom{color:${P.n}}
/* A · le paquet ficelé : la pile (une tranche par carte), la ficelle, l'étiquette */
.cs-pile{position:relative;width:132px;height:184px}
.cs-dos{position:absolute;inset:0;background:${P.b};border:2px solid ${P.t};border-radius:6px;
  background-image:repeating-linear-gradient(45deg,rgba(228,223,208,.07) 0 2px,transparent 2px 8px)}
.cs-ficelle-h,.cs-ficelle-v{position:absolute;background:${P.h};box-shadow:0 1px 0 ${P.t}}
.cs-ficelle-h{left:-4px;right:-4px;top:50%;height:3px}
.cs-ficelle-v{top:-4px;bottom:-4px;left:50%;width:3px}
.cs-etiquette{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-4deg);background:${P.o};color:${P.t};padding:6px 10px;border-radius:2px;text-align:center;box-shadow:0 2px 0 ${P.t}}
.cs-etiquette i{font-style:normal;font-size:22px;display:block;line-height:1}
/* B · l'enveloppe et son cachet */
.cs-enveloppe{position:relative;width:184px;height:124px;background:${P.o};border-radius:3px;box-shadow:0 3px 0 ${P.t};perspective:600px}
.cs-enveloppe::before{content:"";position:absolute;inset:0;background:linear-gradient(150deg,transparent 49%,rgba(22,19,15,.18) 50%,transparent 51%),linear-gradient(30deg,transparent 49%,rgba(22,19,15,.18) 50%,transparent 51%)}
.cs-rabat{position:absolute;left:0;right:0;top:0;height:70px;transform-origin:top;background:${P.r};clip-path:polygon(0 0,100% 0,50% 100%);z-index:2}
.cs-cachet{position:absolute;left:50%;top:58px;width:38px;height:38px;margin-left:-19px;border-radius:50%;background:${P.b};color:${P.o};display:grid;place-items:center;font-size:18px;z-index:3;
  box-shadow:inset 0 0 0 3px ${P.s},0 2px 0 ${P.t}}
.cs-tranche{position:absolute;bottom:-4px;left:6px;right:6px;height:4px;background:${P.r};border-radius:0 0 3px 3px}
/* C · la caisse de largage */
.cs-caisse{position:relative;width:170px;height:130px;background:${P.g};border:3px solid ${P.b};box-sizing:border-box;
  background-image:repeating-linear-gradient(0deg,transparent 0 30px,${P.b} 30px 32px)}
.cs-caisse::after{content:"";position:absolute;inset:0;z-index:0;background:linear-gradient(to top right,transparent 48%,${P.b} 48% 52%,transparent 52%)}
.cs-couvercle{position:absolute;left:-8px;right:-8px;top:-16px;height:16px;background:${P.b};border:2px solid ${P.s};box-sizing:border-box;z-index:2}
.cs-pochoir{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;color:${P.o};font-weight:700;letter-spacing:.1em;z-index:2;text-shadow:0 1px 0 ${P.t}}
.cs-pochoir i{font-style:normal;display:block;font-size:24px}
/* la carte : face commune (la variante d'ouverture prend la A) */
.cs-carte{position:relative;width:150px;height:${H_CARTE}px;border-radius:7px;box-sizing:border-box;display:flex;flex-direction:column;flex:none;--ligne:${rgba(P.t, .11)}}
.cs-carte>*{position:relative;z-index:2}
.cs-carte .cs-titre{font-family:'Antonio','Arial Narrow',sans-serif;font-weight:300;font-size:19px;line-height:1.05;letter-spacing:.1em;text-transform:uppercase}
.cs-carte .cs-effet{font-size:11.5px;line-height:1.35}
/* A · le liseré */
.cs-image{position:relative;flex:none;height:92px;margin:7px 0;display:grid;place-items:center;background:${P.r};border:1px dashed ${P.e};border-radius:3px;overflow:hidden}
.cs-image i{font-style:normal;font-size:44px;line-height:1;color:${P.o}}
.cs-image span{position:absolute;left:4px;right:4px;bottom:3px;font-size:9px;line-height:1.2;color:${P.t};text-align:center}
/* A · le liseré */
.cs-a{background:${P.o};color:${P.t};border:var(--ep) solid var(--rc);padding:9px}
.cs-a .cs-effet{flex:1;margin-bottom:18px}
.cs-a .cs-image,.cs-b .cs-image{height:76px}
/* B · le tampon : une carte de boue, le tampon de la rareté (une à trois étoiles), un papier inséré */
.cs-b{background:${P.o};color:${P.t};border:2px solid var(--rc);padding:9px}
.cs-b .cs-titre{padding-right:42px;min-height:32px}
.cs-carte>.cs-tampon{position:absolute;right:6px;top:6px;width:38px;height:38px;border-radius:50%;border:2px solid var(--rc);color:var(--rc);display:grid;place-items:center;transform:rotate(-12deg);font-size:10px;letter-spacing:-1px}
.cs-b .cs-image{margin-top:2px}
.cs-b .cs-papier{background:${rgba(P.r, .35)};color:${P.t};flex:1;margin-bottom:18px;padding:6px;border-radius:2px}
/* C · l'étiquette : le bandeau de rareté en haut, l'image en grand */
.cs-c{background:${P.o};color:${P.t};border:var(--ep) solid var(--rc)}      /* le fond des cartes : de l'os (Jérôme, 4 déc. : plus aucun marron) */
.cs-c .cs-image{height:84px;margin:0;border:0;border-bottom:1px solid rgba(0,0,0,.25);border-radius:0;background:${P.r}}
.cs-c .cs-image i{color:${P.o}}
.cs-c .cs-corps{padding:7px 8px;display:flex;flex-direction:column;gap:5px}
.cs-c .cs-effet{font-size:10.5px;line-height:1.3}
.cs-c .cs-corps,.cs-b>.cs-titre{text-shadow:none}
.t-relique .cs-corps,.t-relique>.cs-titre{text-shadow:none}
/* les matières de chaque rareté : la texture et le foil sous le texte (.cs-tex), le reflet qui passe par-dessus (.cs-lustre) */
.cs-carte>.cs-tex,.cs-carte>.cs-lustre,.cs-carte>.cs-reflet{position:absolute;inset:0;border-radius:inherit;pointer-events:none}
.cs-carte>.cs-tex{z-index:1;background-position:0 0,var(--mx,50%) var(--my,50%),0 0;background-size:auto,260% 260%,auto}
.t-rare>.cs-tex{background:${rgba(RC.rare, .07)}}
.t-epique>.cs-tex{background:${rgba(RC.epique, .1)}}
.t-legendaire>.cs-tex{background:linear-gradient(115deg,transparent 15%,${rgba(P.o, .45)} 32%,${rgba(RC.rare, .14)} 40%,${rgba(RC.relique, .14)} 46%,${rgba(P.o, .5)} 52%,transparent 70%) var(--mx,30%) var(--my,30%)/260% 260%,
  radial-gradient(circle,${rgba(P.o, .35)} 0 .8px,transparent 1.2px) 0 0/5px 5px}      /* le doré partout : un reflet irisé qui suit le curseur, un grain de paillettes */
/* le foil n'est pas partout (Jérôme, 2 déc.) : sur le cadre et le bandeau dès le rare, et sur une tache de l'image dès l'épique, à une place
   propre à chaque carte (--fx, --fy) ; le texte reste mat. Chaque zone porte son calque .cs-zf. */
.cs-zf{position:absolute;inset:0;pointer-events:none;border-radius:inherit;mix-blend-mode:hard-light;opacity:.75}
.cs-carte>.cs-cadre{z-index:3;padding:5px;}
.cs-carte.t-relique>.cs-cadre{padding:7px}
.cs-carte>.cs-cadre{-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;
  mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.cs-image>i{position:relative;z-index:1}
.cs-image>.cs-zf{-webkit-mask:radial-gradient(ellipse 62% 78% at var(--fx,50%) var(--fy,50%),#000 30%,transparent 72%);
  mask:radial-gradient(ellipse 62% 78% at var(--fx,50%) var(--fy,50%),#000 30%,transparent 72%)}
.t-rare .cs-zf{background:repeating-linear-gradient(90deg,${rgba(RC.rare, .45)} 0 1px,transparent 1px 4px),
  linear-gradient(115deg,transparent 22%,${rgba(RC.rare, .6)} 40%,${rgba(P.o, .8)} 50%,${rgba(RC.rare, .6)} 60%,transparent 78%) var(--mx,30%) var(--my,30%)/260% 260%,${rgba(RC.rare, .25)}}
.t-epique .cs-zf{background:repeating-linear-gradient(45deg,${rgba(P.o, .35)} 0 1px,transparent 1px 5px),
  linear-gradient(115deg,transparent 18%,${rgba(RC.epique, .75)} 34%,${rgba(P.o, .85)} 46%,${rgba(RC.rare, .55)} 54%,${rgba(RC.relique, .5)} 62%,${rgba(RC.epique, .7)} 72%,transparent 86%) var(--mx,30%) var(--my,30%)/260% 260%,${IRIS(.28)},${rgba(RC.epique, .4)}}      /* un foil irisé mauve (Jérôme, 4 déc.) */
.t-legendaire .cs-zf{background:radial-gradient(circle,${rgba(P.o, .7)} 0 1px,transparent 1.6px) 0 0/6px 6px,
  linear-gradient(115deg,transparent 20%,${rgba(RC.legendaire, .6)} 38%,${rgba(P.o, .8)} 50%,${rgba(RC.legendaire, .6)} 62%,transparent 80%) var(--mx,30%) var(--my,30%)/260% 260%,${IRIS(.38)},${rgba(RC.legendaire, .3)}}
.t-relique .cs-zf{background:radial-gradient(ellipse 40% 28% at 20% 25%,${rgba(P.o, .6)},transparent 70%) 0 0/200% 200%,radial-gradient(ellipse 45% 30% at 75% 40%,${rgba(M1, .8)},transparent 70%) 0 0/200% 200%,
  radial-gradient(ellipse 50% 32% at 35% 70%,${rgba(P.o, .5)},transparent 70%) 0 0/200% 200%,${IRIS(.75)};opacity:.9;animation:cs-nuages 9s ease-in-out infinite alternate}
/* les losanges de la rareté (Jérôme, 2 déc. : le mot de la rareté n'est plus écrit) : un à cinq, dans le coin de l'image, à sa couleur ; ils se lisent sans elle */
.cs-losanges{position:absolute;top:3px;right:5px;z-index:3;font-size:12px;line-height:1;letter-spacing:1px;color:var(--rc);font-variant-emoji:text;
  text-shadow:0 0 2px black,0 1px 0 black,0 0 1px black}
.t-relique .cs-losanges{color:${M1}}
/* le relief en 3D de toutes les cartes (Jérôme, 2 déc. : « un relief léger, 0,5 mm environ, en 3D, quelle que soit la rareté ») : le nom, les losanges et
   l'image sont des piles de couches, chacune un peu plus près de l'œil (translateZ) ; la carte est en 3D (preserve-3d) et ses penchants les font voir de biais. */
.cs-carte.cs-3d,.cs-3d .cs-corps,.cs-3d .cs-image{transform-style:preserve-3d}
.cs-3d .cs-image{overflow:visible;transform:translateZ(var(--relief))}
.cs-image>.cs-socle{position:absolute;inset:0;border-radius:inherit;background:${P.r};transform:translateZ(calc(-1 * var(--relief)));pointer-events:none}
/* un calque en mode de fusion aplatit la 3D (Chromium, mesuré le 2 déc. : le relief disparaît) : sur ces cartes, le foil et le reflet se posent en fondu normal */
.cs-3d .cs-zf,.cs-3d>.cs-reflet{mix-blend-mode:normal}
.cs-3d .cs-zf{opacity:.5}
.cs-3d .cs-image>.cs-zf{opacity:.3}
.cs-3d>.cs-reflet{background:radial-gradient(circle at var(--mx,50%) var(--my,50%),${rgba(P.o, .16)},transparent 55%)}
.cs-relief{position:relative;transform-style:preserve-3d;text-shadow:none!important}
.cs-relief>b{position:absolute;inset:0;font:inherit;pointer-events:none;text-shadow:none}
.cs-relief>.cs-r0{position:relative;inset:auto;display:block}
.cs-losanges.cs-relief{position:absolute}
.cs-relief>.cs-rh{color:inherit}
/* les hautes raretés : la face irisée (les couleurs des raretés, qui glissent sans fin) */
.t-epique .cs-rh,.t-legendaire .cs-rh,.t-relique .cs-rh{color:transparent;-webkit-background-clip:text;background-clip:text;background-size:300% 100%;animation:cs-encre 6s ease-in-out infinite alternate}
@keyframes cs-encre{from{background-position:0% 0}to{background-position:100% 0}}
.t-epique .cs-rh{background-image:linear-gradient(100deg,${P.t} 15%,${FONCE(RC.rare)} 30%,${P.t} 42%,${FONCE(RC.epique)} 52%,${FONCE(P.e)} 62%,${P.t} 74%,${FONCE(RC.rare)} 88%)}      /* (sur la carte d'os, des reflets foncés : Jérôme, 4 déc.) */
.t-legendaire .cs-rh{background-image:linear-gradient(100deg,${P.t} 8%,${FONCE(RC.legendaire)} 26%,${P.t} 40%,${FONCE(RC.relique)} 48%,${FONCE(RC.rare)} 56%,${FONCE(RC.legendaire)} 70%,${P.t} 88%)}
.t-relique .cs-rh{background-image:linear-gradient(100deg,${P.t} 5%,${FONCE(RC.legendaire)} 20%,${P.t} 32%,${FONCE(RC.rare)} 48%,${FONCE(RC.epique)} 62%,${FONCE(M0)} 78%,${P.t} 90%)}
.cs-losanges.cs-relief>.cs-rh{background-size:200% 100%}
/* l'image de la carte : une capture du moteur (outils/cartes-images.mjs), sinon la place vide et ce qu'elle montrera */
.cs-image.cs-tour{background:radial-gradient(ellipse 58% 62% at 50% 44%,color-mix(in srgb,${P.o} 70%,${P.r}),${P.r} 78%)}
.cs-tour::after{content:"";position:absolute;left:28%;right:28%;bottom:9%;height:9%;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.3),transparent)}
.cs-rot{position:absolute;inset:0;background:0 50%/${VUES_ROTATION * 100}% auto no-repeat;image-rendering:pixelated;z-index:1;
  animation:cs-rot ${VUES_ROTATION / 10}s steps(${VUES_ROTATION}) infinite}      /* (le fond défile, la boîte ne bouge pas : une bande large déborderait de la carte, la 3D de l'ouverture ignorant le découpage) */
@keyframes cs-rot{to{background-position-x:${(VUES_ROTATION / (VUES_ROTATION - 1) * 100).toFixed(4)}%}}
@media (prefers-reduced-motion: reduce){.cs-rot{animation:none}}
.cs-image>img{z-index:0;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;border-radius:inherit}
.cs-c .cs-image{height:calc(112px - 2 * var(--ep));border-radius:5px 5px 0 0}      /* (le liseré prend sa place à l'image, pas au texte) */
/* le mythique (Jérôme, 4 déc.) : pas de cadre, l'image posée sur le rose de la carte, plus grande, en relief comme un pin (un liseré clair en haut, sombre en bas, une ombre portée) ;
   une scène (sans modèle) se fond dans la carte par ses bords */
.t-relique .cs-image,.t-relique.cs-c .cs-image{background:none;border:0;height:auto;flex:1 1 0;min-height:70px;max-height:104px}      /* (souple : un texte long lui reprend de la place)*/
.t-relique.cs-c .cs-effet{font-size:10px}      /* (la même hauteur : le texte du dessous garde sa place ; l'image, elle, déborde de sa boîte) */
.t-relique .cs-image>.cs-socle,.t-relique .cs-image>.cs-zf{display:none}
.t-relique .cs-rot{inset:-16px -12px -2px;filter:${PIN};transform:translateZ(calc(3 * var(--relief)))}
.t-relique .cs-tour::after{bottom:7%;background:radial-gradient(closest-side,${rgba(P.t, .45)},transparent)}
.t-relique .cs-image>img{inset:-8px -8px -4px;width:calc(100% + 16px);height:calc(100% + 12px);-webkit-mask:radial-gradient(ellipse 50% 50% at 50% 50%,#000 55%,transparent 100%);mask:radial-gradient(ellipse 50% 50% at 50% 50%,#000 55%,transparent 100%)}
@keyframes cs-nuages{from{background-position:0% 0%}to{background-position:100% 100%}}
.cs-carte>.cs-lustre{z-index:3;background:linear-gradient(105deg,transparent 42%,${rgba(P.o, .22)} 50%,transparent 58%) 0 0/300% 100%;animation:cs-lustre 4.5s linear infinite}
.t-relique>.cs-lustre{background-image:linear-gradient(105deg,transparent 38%,${rgba(P.o, .55)} 48%,${rgba(M1, .3)} 52%,transparent 62%);animation-duration:2.4s}
@keyframes cs-lustre{from{background-position:150% 0}to{background-position:-50% 0}}
/* épique : un halo d'argent, la carte qui flotte à peine (Jérôme, 26 nov. : « un peu trop neutre ») */
.t-epique{animation:cs-halo-argent 3s ease-in-out infinite,cs-flotte-leger 3.8s ease-in-out infinite}
@keyframes cs-halo-argent{0%,100%{box-shadow:0 0 5px 1px ${rgba(RC.epique, .45)}}50%{box-shadow:0 0 14px 3px ${rgba(RC.epique, .75)}}}
@keyframes cs-flotte-leger{0%,100%{translate:0 0}50%{translate:0 -3px}}
/* légendaire : la carte dorée partout (Jérôme, 4 déc.), le halo doré, la carte qui flotte */
.cs-carte.t-legendaire{background:linear-gradient(160deg,${OR.clair},${OR.moyen} 50%,${OR.clair} 80%,${OR.moyen});color:${P.t}}
.t-legendaire .cs-image.cs-tour{background:radial-gradient(ellipse 58% 62% at 50% 44%,${OR.clair},${OR.moyen} 85%)}
.t-legendaire .cs-image>.cs-socle{background:${OR.moyen}}
.t-epique .cs-image.cs-tour{background:radial-gradient(ellipse 58% 62% at 50% 44%,color-mix(in srgb,${RC.epique} 18%,${P.o}),color-mix(in srgb,${RC.epique} 34%,${P.r}) 85%)}
.cs-3d.t-epique>.cs-cadre.cs-zf{opacity:.85}
.cs-3d.t-epique .cs-image>.cs-zf{opacity:.55}
.t-legendaire{animation:cs-halo-or 2.6s ease-in-out infinite,cs-flotte 3.2s ease-in-out infinite}
@keyframes cs-halo-or{0%,100%{box-shadow:0 0 6px 1px ${rgba(RC.legendaire, .5)}}50%{box-shadow:0 0 18px 4px ${rgba(RC.legendaire, .8)}}}
@keyframes cs-flotte{0%,100%{translate:0 0}50%{translate:0 -6px}}
/* mythique : rose partout, le halo rose, les étincelles */
.cs-carte.t-relique{background:linear-gradient(160deg,${M1},${M0} 55%,${M1});color:${P.t};border-color:${P.o};animation:cs-halo-rose 2.2s ease-in-out infinite,cs-flotte 3s ease-in-out infinite}
.t-relique .cs-papier{background:${rgba(P.o, .82)}}
.t-relique .cs-terme{text-decoration-thickness:2px}
.t-relique>.cs-tampon{border-color:${P.t};color:${P.t}}
@keyframes cs-halo-rose{0%,100%{box-shadow:0 0 10px 2px ${rgba(M1, .55)}}50%{box-shadow:0 0 26px 7px ${rgba(M0, .85)}}}
.cs-carte>.cs-orbite{position:absolute;left:50%;top:50%;width:0;height:0;z-index:5;transform:scaleX(.68);pointer-events:none}
.cs-anneau{position:absolute;left:0;top:0;animation:cs-tourne 9s linear infinite}
@keyframes cs-tourne{to{rotate:360deg}}
.cs-etinc{position:absolute;left:-2px;top:-2px;width:4px;height:4px}
.cs-etinc::before{content:"";position:absolute;inset:0;background:${P.o};rotate:45deg;box-shadow:0 0 5px 1px ${M1};animation:cs-scintille 1.6s ease-in-out infinite;animation-delay:inherit}
.cs-etinc:nth-child(2n)::before{background:${M1};box-shadow:0 0 5px 1px ${P.o}}
@keyframes cs-scintille{0%,100%{opacity:.15;scale:.5}50%{opacity:1;scale:1.3}}
.cs-carte.is-garde{outline:3px solid ${P.n};outline-offset:6px}
.cs-carte.is-ecartee{opacity:.35;filter:grayscale(1)}
/* l'ouverture */
.cs-table{position:relative;height:420px;display:flex;justify-content:center;align-items:center}
.cs-table .cs-paquet{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.cs-table .cs-paquet:hover{transform:translate(-50%,calc(-50% - 6px))}
.cs-volet{position:absolute;inset:0;pointer-events:none}
.cs-volet .cs-place{position:absolute;left:50%;top:50%;pointer-events:auto;perspective:800px}
.cs-face,.cs-verso{backface-visibility:hidden}
.cs-tourne{position:relative;transform-style:preserve-3d;width:150px;height:${H_CARTE}px}
.cs-tourne>.cs-verso{position:absolute;inset:0;transform:rotateY(180deg)}
.cs-tourne>.cs-verso.cs-dos{border-radius:7px}
.cs-eclat{position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px;border-radius:50%;border:3px solid ${M1};pointer-events:none}
@media (prefers-reduced-motion: reduce){.cs-carte.t-relique,.cs-carte.t-legendaire,.cs-carte.t-epique,.t-relique .cs-zf,.cs-relief>.cs-rh,.cs-lustre,.cs-anneau,.cs-etinc::before{animation:none}.cs-paquet{transition:none}}
@font-face{font-family:'Antonio';font-weight:300;font-style:normal;src:url(vendor/fonts/Antonio-300.ttf) format('truetype')}
${CSS_BOOSTER}
`;

// ─── Le survol : la bulle d'un terme (une seule par sujet) ─────────────────────────────────────────
export function brancherBulles(racine, { maquette = false } = {}) {
  // la bulle vit dans <body> (Jérôme, 4 déc. : « l'infobulle apparaît au mauvais endroit » : posée dans le papier du soir, dont un ancêtre est transformé,
  // `position: fixed` y prenait ce papier pour repère) ; une seule pour toute la page
  const bulle = document.querySelector('body > .cs-bulle') ?? document.body.appendChild(el('div', 'cs-bulle')); bulle.hidden = true;
  const montrer = (t, x, y) => {
    const g = GLOSSAIRE[t]; if (!g) return;
    bulle.replaceChildren(...(maquette ? [el('div', 'cs-img', `image : ${g[1]}`)] : []), el('b', '', t), g[0]); typographier(bulle);      // (l'image à faire : au labo seulement)
    bulle.hidden = false;
    const w = 270, h = bulle.offsetHeight;
    bulle.style.left = `${Math.min(innerWidth - w - 8, x + 12)}px`;
    bulle.style.top = `${y + h + 20 > innerHeight ? y - h - 12 : y + 16}px`;
  };
  racine.addEventListener('pointerover', e => { const u = e.target.closest?.('.cs-terme'); if (u) montrer(u.dataset.terme, e.clientX, e.clientY); });
  racine.addEventListener('pointerout', e => { if (e.target.closest?.('.cs-terme')) bulle.hidden = true; });
  racine.addEventListener('focusin', e => { const u = e.target.closest?.('.cs-terme'); if (u) { const r = u.getBoundingClientRect(); montrer(u.dataset.terme, r.left, r.bottom); } });
  racine.addEventListener('focusout', () => { bulle.hidden = true; });
}
// La typographie (Jérôme, 4 déc. : « des points-virgules en début de ligne ») : la règle des bulles du jeu (une insécable avant « : ; ! ? », dans les guillemets),
// et un nombre ne quitte pas son unité (« 3 h », « 40 hommes », « 50 m »). `typographier` la pose sur tous les textes d'un nœud déjà construit (sans effet la seconde fois).
const NBSP = '\u00a0';      // (un terme souligné suivi de « ; » : le texte qui suit commence par l'espace, l'insécable le tient au terme)
export const typo = t => typographie(t).replace(/(\d) (?=[^\s\d])/g, `$1${NBSP}`);
export function typographier(n) {
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, { acceptNode: t => t.parentNode?.nodeName === 'STYLE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });      // (jamais une feuille de style)
  for (let t = w.nextNode(); t; t = w.nextNode()) { const v = typo(t.data); if (v !== t.data) t.data = v; }
  return n;
}
// « Chaque matin, une [[salve de 75]] » → du texte et des termes soulignés (focalisables au clavier)
function texte(s) {
  const f = document.createDocumentFragment();
  s.split(/(\[\[[^\]]+\]\])/).forEach(m => {
    if (!m.startsWith('[[')) { f.append(typo(m)); return; }
    const [t, vu = t] = m.slice(2, -2).split('|'), u = el('u', 'cs-terme', typo(vu)); u.dataset.terme = t; u.tabIndex = 0; f.append(u);
  });
  return f;
}

// ─── La carte, en trois dessins : seulement le nom, l'image, la description et la rareté (Jérôme, 26 nov.) ──────────
// Chaque rareté a sa matière (Jérôme, 26 nov.) : peu commun, des lignes horizontales ; rare, un foil bleu à lignes verticales ; épique, un foil
// d'argent à lignes obliques ; légendaire, un foil doré à points, un halo doré, la carte qui flotte, un reflet léger ; mythique, la carte rose
// partout, un foil rose en nuages, un halo rose, des étincelles qui tournent autour, la carte qui flotte, un reflet appuyé.
// l'image : la capture du moteur (assets/cartes/<id>.png) ; si elle manque, la place vide et ce qu'elle montrera
const image = (id, C, tier) => {
  const vide = () => [el('i', '', FAMILLES[C.famille].icone), el('span', '', `image : ${C.image}`)];
  const d = el('div', 'cs-image');
  // une arme ou un engin : son modèle tourne, sans fond (Jérôme, 4 déc.) ; la bande de ses vues défile (outils/cartes-rotations.mjs)
  // (une image par rareté quand elle en a une : les renforts, une foule qui grandit avec la carte)
  const tour = [`${id}-${tier}`, id].find(n => ROTATIONS_CARTES.includes(n));
  if (tour) { const r = el('div', 'cs-rot'); r.style.backgroundImage = `url(assets/cartes/${tour}-tour.png)`; d.classList.add('cs-tour'); d.append(r); return d; }
  if (!IMAGES_CARTES.includes(id)) { d.append(...vide()); return d; }      // (pas encore tournée : pas de requête qui échoue)
  const img = el('img'); img.alt = ''; img.decoding = 'async'; img.src = `assets/cartes/${id}.png`;
  img.onerror = () => { img.remove(); d.prepend(...vide()); };
  d.append(img);
  return d;
};
// le relief : `n` couches du même texte, de l'encre sombre (au fond) à l'encre irisée (devant, à `prof` px de la carte)
// le relief : 0,5 mm sur une carte de 63 mm de large (une carte à jouer), soit ~1,2 px pour nos 150 px ; quatre couches suffisent à cette épaisseur
const MM = 150 / 63, RELIEF = { mm: 0.5, n: 4 };
const PROF = RELIEF.mm * MM;
function relief(cls, texte, { n = RELIEF.n, prof = PROF } = {}) {
  const r = el('div', `${cls} cs-relief`);
  for (let k = 0; k < n; k++) {
    const c = el('b', k === 0 ? 'cs-r0' : k === n - 1 ? 'cs-rh' : 'cs-rc', texte);
    if (k) { c.setAttribute('aria-hidden', 'true'); c.style.transform = `translateZ(${(k / (n - 1) * prof).toFixed(2)}px)`; }
    if (k < n - 1) c.style.color = `color-mix(in srgb, var(--rc) ${Math.round(30 + 45 * k / (n - 1))}%, black)`;      // (noir, plus de terre : Jérôme, 4 déc.)      // les flancs : sombres au fond, plus clairs vers la face
    r.append(c);
  }
  return r;
}
const etincelles = () => el('div', 'cs-orbite', ...[[7, 128, 9], [5, 112, -13]].map(([n, rayon, tour]) => {
  const anneau = el('div', 'cs-anneau'); anneau.style.animationDuration = `${Math.abs(tour)}s`; if (tour < 0) anneau.style.animationDirection = 'reverse';
  for (let k = 0; k < n; k++) {
    const e = el('i', 'cs-etinc');
    e.style.transform = `rotate(${(k * 360 / n + rayon).toFixed(0)}deg) translateX(${rayon + (k % 3) * 6}px)`;
    e.style.animationDelay = `${(k * 0.37).toFixed(2)}s`;
    anneau.append(e);
  }
  return anneau;
}));
// le liseré, plus épais à chaque rareté ; aucun sur la carte commune (Jérôme, 4 déc.)
const LISERE = { commun: 0, rare: 3, epique: 4, legendaire: 5, relique: 6 };
const FOIL = new Set(['rare', 'epique', 'legendaire', 'relique']), HAUTES = new Set(['epique', 'legendaire', 'relique']);
// la place de la tache de foil sur l'image : propre à chaque carte (un hachage de son nom), la même à chaque tirage
const tache = id => { let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return [20 + h % 61, 25 + (h >>> 8) % 51]; };
export function carte(id, tier, style = 'a') {
  const C = CARTES[id], effet = C.r[tier] ?? C.r.commun, foil = FOIL.has(tier), haute = HAUTES.has(tier);
  const c = el('div', `cs-carte cs-${style} t-${tier}${tier === 'relique' ? ' is-myth' : ''} cs-3d`);
  c.style.setProperty('--relief', `${PROF.toFixed(2)}px`);
  c.style.setProperty('--rc', tier === 'commun' ? P.r : RC[tier]);      // (le commun : la brume, sur la carte d'os ; le gris os des caisses tirait sur le marron)
  c.style.setProperty('--ep', `${LISERE[tier]}px`);
  const [fx, fy] = tache(id); c.style.setProperty('--fx', `${fx}%`); c.style.setProperty('--fy', `${fy}%`);
  c.setAttribute('aria-label', `${C.nom}, ${NOM_TIER(tier)}`);
  c.title = NOM_TIER(tier);
  if (tier !== 'commun') c.append(el('div', 'cs-tex'));
  const img = image(id, C, tier), losanges = '◆'.repeat(CRANS[tier]);
  const titre = relief('cs-titre', C.nom);
  img.prepend(el('div', 'cs-socle'));
  img.append(relief('cs-losanges', losanges));
  if (HAUTES.has(tier)) img.append(el('div', 'cs-zf'));
  if (style === 'a') {
    c.append(titre, img, el('div', 'cs-effet', texte(effet)));
  } else if (style === 'b') {
    c.append(titre, el('div', 'cs-tampon', '★'.repeat(CRANS[tier])), img, el('div', 'cs-papier', el('div', 'cs-effet', texte(effet))));
  } else {
    c.append(img, el('div', 'cs-corps', titre, el('div', 'cs-effet', texte(effet))));
  }
  if (foil) c.append(el('div', 'cs-cadre cs-zf'));
  if (tier === 'legendaire' || tier === 'relique') c.append(el('div', 'cs-lustre'));
  c.append(el('div', 'cs-reflet'));
  if (tier === 'relique') c.append(etincelles());
  return inclinable(typographier(c), 22, { balance: haute ? 9 : 0 });      // (les hautes raretés se balancent au repos ; le relief se voit quand elle penche)
}

function cadre(stage, titre, sous) {
  const st = el('style', '', CSS_CARTES), r = el('div', 'cs', st, el('h3', '', typo(titre)), el('p', 'cs-sous', typo(sous)));
  stage.append(r); brancherBulles(r, { maquette: true });
  return r;
}

// ─── Les variantes : la carte, la même en trois raretés ───────────────────────────────────────────
export function cartesRaretes(stage, style) {
  const r = cadre(stage, 'Une carte, cinq raretés', 'La même carte : sa rareté change sa description et sa matière. Survolez une carte, puis un terme souligné.');
  const ids = ['depot', 'renforts', 'crapouillot'];
  let k = 0;
  const rang = el('div', 'cs-rang cs-six'), pied = el('div', 'cs-pied');
  const dessiner = () => {
    rang.replaceChildren(...TIERS.map(t => carte(ids[k], t, style)));
    pied.replaceChildren(...ids.map((id, j) => { const b = bouton(CARTES[id].nom, () => { k = j; dessiner(); }); b.setAttribute('aria-pressed', j === k); return b; }));
  };
  dessiner();
  r.append(pied, rang, el('p', 'cs-legende', `${TIERS.map(NOM_TIER).join(' · ')} : en jeu, la chance d'une rareté est celle des caisses, le peu commun versé au commun (${TIERS.map(t => RARETES_CARTES[t]).join(', ')} sur 100)`));
}

// ─── Toutes les cartes (Jérôme, 4 déc. : « ajoute la page avec toutes les cartes ») : chaque carte du jeu, par famille, à la rareté choisie ──────────
export function toutesLesCartes(stage) {
  const r = cadre(stage, 'Toutes les cartes', 'Chaque carte du jeu, rangée par famille, à la rareté choisie (les familles en réserve, jamais tirées, en dernier). Survolez une carte, puis un terme souligné.');
  const pied = el('div', 'cs-pied'), corps = el('div');
  let tier = 'commun';
  const familles = Object.keys(FAMILLES).sort((a, b) => !!FAMILLES[a].stock - !!FAMILLES[b].stock);
  const dessiner = () => {
    pied.replaceChildren(...TIERS.map(t => { const b = bouton(NOM_TIER(t), () => { tier = t; dessiner(); }); b.setAttribute('aria-pressed', t === tier); return b; }));
    corps.replaceChildren(...familles.map(f => {
      const ids = Object.keys(CARTES).filter(id => CARTES[id].famille === f);
      return el('section', 'cs-famille', el('h3', '', `${FAMILLES[f].nom}${FAMILLES[f].stock ? ' (en réserve)' : ''} · ${ids.length}`), el('div', 'cs-six', ...ids.map(id => carte(id, tier, 'c'))));
    }));
  };
  dessiner();
  r.append(pied, corps);
}

const anim = (e, kf, o) => reduit() ? (Object.assign(e.style, kf[kf.length - 1]), { finished: Promise.resolve() }) : e.animate(kf, { fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)', ...o });
export const attendre = ms => new Promise(res => setTimeout(res, reduit() ? 0 : ms));

// ─── Le booster (Jérôme, 26 nov. : « un paquet style Pokémon, même si pas historique ; effet 3D au survol » ; puis « seulement le nom du set, et en
// petit le nom du jeu ; trois raretés : les communs ne sont pas brillants, les moyens sont brillants, les rares sont brillants, roses, et ont toujours
// une carte rose ») ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const COULEUR_PAQUET = { commun: P.o, brillant: P.n, rose: RC.relique };
export const RARETES_PAQUET = { commun: 'Paquet commun (mat)', brillant: 'Paquet brillant', rose: 'Paquet rose (toujours un mythique)' };
// un petit hasard à graine (le labo dessine la même déchirure à chaque graine)
export const alea = graine => { let x = graine >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; };
// la ligne de déchirure : irrégulière, un peu en biais, en px dans le paquet
function ligneDechirure(u) {
  const n = 22, pente = (u() - 0.5) * 10, pts = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n * W_BO, y = H_HAUT + pente * (i / n - 0.5) + (u() - 0.5) * 9 + (i % 3 === 0 ? (u() - 0.5) * 6 : 0);
    pts.push([+(i === 0 ? 0 : i === n ? W_BO : x + (u() - 0.5) * 4).toFixed(1), +y.toFixed(1)]);
  }
  return pts;
}
const dentsHaut = (n, h) => Array.from({ length: n * 2 + 1 }, (_, i) => `${(i / (n * 2) * W_BO).toFixed(1)}px ${i % 2 ? 0 : h}px`);
const dentsBas = (n, h) => Array.from({ length: n * 2 + 1 }, (_, i) => `${((1 - i / (n * 2)) * W_BO).toFixed(1)}px ${H_BO - (i % 2 ? 0 : h)}px`);

// L'épaisseur du paquet : le papier et le bombé, et 0,6 mm par carte (avec l'air du sachet), à l'échelle des cartes (MM) ; une tranche par pixel d'épaisseur
const EPAISSEUR = { papier: 1.6, carte: 0.6 };      // (le bombé du sachet compte : 5 cartes font ~4,6 mm)
// le sceau de la famille, en relief : un disque doré cranté, « CYCLOPÉEN » tout autour, l'icône de la famille au centre
let nSceau = 0;
function sceau(F) {
  const id = `bo-sc${++nSceau}`, R = 23, dents = Array.from({ length: 48 }, (_, k) => { const a = k / 48 * Math.PI * 2, r = k % 2 ? R : R - 1.6; return `${(R + r * Math.cos(a)).toFixed(2)},${(R + r * Math.sin(a)).toFixed(2)}`; }).join(' ');
  const e = el('div', 'bo-sceau');
  e.innerHTML = `<svg viewBox="0 0 ${2 * R} ${2 * R}" width="${2 * R}" height="${2 * R}" aria-hidden="true"><defs><path id="${id}" d="M ${R} ${R} m -15.5 0 a 15.5 15.5 0 1 1 31 0 a 15.5 15.5 0 1 1 -31 0"/>`
    + `<radialGradient id="${id}g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${OR.clair}"/><stop offset=".55" stop-color="${OR.moyen}"/><stop offset="1" stop-color="${OR.fonce}"/></radialGradient></defs>`
    + `<polygon points="${dents}" fill="url(#${id}g)"/><circle cx="${R}" cy="${R}" r="${R - 4}" fill="none" stroke="${OR.fonce}" stroke-width=".8"/><circle cx="${R}" cy="${R}" r="${R - 11.5}" fill="none" stroke="${OR.fonce}" stroke-width=".7"/>`
    + `<text font-family="Antonio,'Arial Narrow',sans-serif" font-size="5.6" letter-spacing=".9" fill="${OR.fonce}"><textPath href="#${id}">CYCLOPÉEN ✦ CYCLOPÉEN ✦</textPath></text>`
    + `<text x="${R}" y="${R + 4.2}" text-anchor="middle" font-size="12" font-weight="700" fill="${OR.fonce}">${F.icone}</text></svg>`;
  return e;
}
// l'illustration du paquet : le modèle de la carte vedette de la famille qui tourne (la bande d'outils/cartes-rotations.mjs), sinon son image fixe
function illustration(F) {
  const d = el('div', 'bo-illu'), v = F.vedette;
  if (v && ROTATIONS_CARTES.includes(v)) { const r = el('div', 'cs-rot'); r.style.backgroundImage = `url(assets/cartes/${v}-tour.png)`; d.append(r); }
  else if (v && IMAGES_CARTES.includes(v)) { const i = el('img'); i.alt = ''; i.src = `assets/cartes/${v}.png`; d.append(i); }
  else d.append(el('i', '', F.icone));
  return d;
}
export function booster(p, { nb = true, graine = 7 } = {}) {
  const F = FAMILLES[p.famille], rar = p.rarete || 'brillant';
  const b = el('button', `bo bo-${rar}`); b.type = 'button';
  b.setAttribute('aria-label', `Paquet : ${F.nom}, ${RARETES_PAQUET[rar]}, 3 à 5 cartes`);
  const ligne = ligneDechirure(alea(graine + p.famille.length * 977));
  const L = ligne.map(([x, y]) => `${x}px ${y}px`), droit = [`0px ${H_HAUT}px`, `${W_BO}px ${H_HAUT}px`];
  const fini = rar === 'commun' ? 'bo-mat' : rar === 'rose' ? 'bo-metal bo-rosee' : 'bo-metal';
  // avant le clic, la soudure du haut est droite : la déchirure n'existe pas encore (Jérôme, 4 déc. : « je ne veux pas voir les déchirures avant le clic ») ;
  // `corps._dechirer()` pose la ligne irrégulière au premier geste de l'ouverture
  const clips = {
    bas: [`polygon(${[...droit, ...dentsBas(32, 3)].join(',')})`, `polygon(${[...L, ...dentsBas(32, 3)].join(',')})`],
    haut: [`polygon(${[...dentsHaut(32, 3), ...[...droit].reverse()].join(',')})`, `polygon(${[...dentsHaut(32, 3), ...[...L].reverse()].join(',')})`],
  };
  const ep = (EPAISSEUR.papier + p.cartes.length * EPAISSEUR.carte) * MM, n = Math.max(2, Math.round(ep));
  // les tranches : de la plus sombre (le dos) à la plus claire (contre la face) ; la face est à z = 0, le dos à z = -ep
  const tranches = cote => Array.from({ length: n }, (_, k) => {
    const t = el('div', 'bo-tranche'); t.dataset.clip = cote;
    t.style.transform = `translateZ(${(-ep + k * ep / n).toFixed(2)}px)`;
    t.style.background = `color-mix(in srgb, var(--fam) ${Math.round(45 + 35 * k / n)}%, var(--fond-tranche, black))`;
    return t;
  });
  // la face : le fond (mat ou métal), la texture à l'encre, le reflet holographique qui suit le curseur, le coussin (le bombé)
  const couches = () => [el('div', 'bo-texture'), el('div', 'bo-holo'), el('div', 'bo-coussin')];
  const face = el('div', `bo-face ${fini}`, el('div', 'bo-texture'), el('div', 'bo-holo'), el('div', 'bo-coussin'), el('div', 'bo-soudure'));
  const hautF = el('div', `bo-hautf ${fini}`, ...couches());
  face.dataset.clip = 'bas'; hautF.dataset.clip = 'haut';
  if (rar === 'rose') { face.append(el('div', 'cs-foil')); hautF.append(el('div', 'cs-foil')); }
  // les textes en relief, posés sur la face (hors de son découpage : un découpage aplatit ce qu'il contient)
  const texte3d = (cls, t) => { const e = el('div', `${cls} bo-txt`, el('div', 'bo-ext', t), el('div', 'bo-encre', t)); e.lastChild.setAttribute('aria-hidden', 'true'); return e; };
  const jeu = texte3d('bo-jeu', 'CYCLOPÉEN'), set = texte3d('bo-set', F.nom), sc = sceau(F);
  const bas = el('div', 'bo-3d', ...tranches('bas'), face, jeu, set, illustration(F), sc), haut = el('div', 'bo-haut bo-3d', ...tranches('haut'), hautF);
  const cartes = el('div', 'bo-cartes'); cartes.style.transform = `translateZ(${(-ep / 2).toFixed(2)}px)`;      // (dans le paquet, entre le dos et la face)
  const ombre = el('div', 'bo-ombre'); ombre.style.transform = `translateZ(${(-ep - 2).toFixed(2)}px)`;
  const corps = el('div', 'bo-corps', ombre, cartes, bas, haut, el('div', 'bo-pointilles'), rar === 'commun' ? null : el('div', 'cs-reflet'));
  const poserClips = k => corps.querySelectorAll('[data-clip]').forEach(e => { e.style.clipPath = clips[e.dataset.clip][k]; });
  poserClips(0);
  corps._dechirer = () => poserClips(1);
  // la couleur du paquet suit sa rareté (Jérôme, 4 déc. : plus aucun marron ; « os » pour le commun, le brillant bleu, le rose mythique)
  corps.style.setProperty('--fam', COULEUR_PAQUET[rar]);
  if (rar === 'commun') corps.style.setProperty('--fond-tranche', P.r);
  corps.style.setProperty('--flanc', rar === 'commun' ? P.r : `color-mix(in srgb, ${rar === 'rose' ? M0 : COULEUR_PAQUET[rar]} 55%, black)`);      // (le flanc des lettres : la couleur du paquet, foncée ; gris de brume sur l'os)
  corps._ligne = ligne; corps._ep = ep;
  inclinable(corps, 22, { balance: rar === 'commun' ? 2.5 : 5 });      // (tous se balancent un peu : l'épaisseur des lettres se voit)
  b.append(...[el('div', 'bo-sol'), corps, el('span', 'cs-nom', F.nom), nb ? el('span', 'cs-nb', `${RARETES_PAQUET[rar]} · 3 à 5 cartes`) : null].filter(Boolean));
  b.querySelector('.bo-sol').style.setProperty('--sol', LUMIERE_PAQUET[rar][0]);
  return b;
}

/* La mise en scène des paquets du soir (Jérôme, 4 déc.) : ils tombent sur la table un à un en tournant, rebondissent (un froissement de papier : `bruit`),
   puis flottent et respirent au-dessus d'un halo de leur rareté. `boutons` : les paquets (booster), déjà dans la page. */
export function miseEnScene(boutons, { bruit = () => {} } = {}) {
  boutons.forEach((b, i) => {
    if (reduit()) { b.classList.add('bo-pose'); return; }
    // (Jérôme, 4 déc. : « les paquets montent en glissant de bas en haut » : ils partaient de 520 px au-dessus, cachés par le bord de la scène presque toute la
    // chute, et l'on ne voyait que le rebond qui remontait) ; maintenant le paquet tombe vers la table depuis l'œil (grand, flou de vitesse, puis à sa taille),
    // toujours dans le cadre, s'écrase un instant au contact et se pose : aucun mouvement vers le haut
    const sens = i % 2 ? 1 : -1, tour = sens * (14 + i * 6), d = 120 + i * 220;
    b.style.opacity = 0;
    const a = b.animate([
      { transform: `translateY(-46px) rotate(${tour}deg) scale(1.6)`, opacity: 0, filter: 'blur(3px)', easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: `translateY(-34px) rotate(${tour * 0.85}deg) scale(1.48)`, opacity: 1, filter: 'blur(2px)', offset: 0.12, easing: 'cubic-bezier(.55,0,1,.45)' },
      { transform: `translateY(0) rotate(${-sens * 2}deg) scale(1.04, .95)`, opacity: 1, filter: 'blur(0)', offset: 0.7, easing: 'ease-out' },
      { transform: `translateY(0) rotate(${sens * 0.8}deg) scale(.99, 1.015)`, offset: 0.85, easing: 'ease-in-out' },
      { transform: 'translateY(0) rotate(0) scale(1)', opacity: 1, filter: 'blur(0)' }], { duration: 820, delay: d, fill: 'backwards' });
    setTimeout(() => { if (b.isConnected) bruit('papier'); }, d + 574);
    a.finished.then(() => { b.style.opacity = ''; b.classList.add('bo-pose'); b.style.setProperty('--retard', `${-(i * 1.3).toFixed(1)}s`); }).catch(() => {});
  });
}

export function choixBoosters(stage) {
  const r = cadre(stage, 'Le soir : choisissez un paquet', 'Trois familles, trois raretés de paquet : mat, brillant, rose (toujours un mythique). Survolez un paquet : il penche vers le curseur.');
  const rang = el('div', 'cs-rang'), dit = el('p', 'cs-legende', 'Aucun paquet choisi');
  rang.style.gap = '40px'; rang.style.marginTop = '34px';
  const poser = () => miseEnScene([...rang.querySelectorAll('.bo')]);
  const rejouer = el('div', 'cs-pied', bouton('Rejouer la chute', () => { rang.querySelectorAll('.bo').forEach(b => { b.getAnimations().forEach(a => a.cancel()); b.classList.remove('bo-pose'); }); poser(); }));
  TIRAGE.forEach(p => {
    const b = booster(p);
    b.onclick = () => { rang.querySelectorAll('.bo').forEach(x => x.classList.toggle('is-on', x === b)); dit.textContent = `Choisi : ${FAMILLES[p.famille].nom} (dans cet exemple, ${p.cartes.length} cartes)`; };
    rang.append(b);
  });
  r.append(rang, dit, rejouer);
  poser();
}

// Les éclats de papier : de petits morceaux qui sautent de la déchirure, retombent en tournant et s'effacent
function eclats(parent, x, y, couleurs, u, n = 3) {
  for (let k = 0; k < n; k++) {
    const e = el('div', 'bo-eclat'), w = 2 + u() * 4, h = 2 + u() * 3;
    e.style.cssText = `left:${x}px;top:${y}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;background:${couleurs[Math.floor(u() * couleurs.length)]}`;
    parent.append(e);
    const vx = (u() - 0.35) * 70, haut = 22 + u() * 40, chute = 50 + u() * 70, rot = (u() - 0.5) * 900, d = 650 + u() * 450;
    anim(e, [
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${(vx * .5).toFixed(1)}px,${(-haut).toFixed(1)}px) rotate(${(rot * .4).toFixed(0)}deg)`, opacity: 1, offset: .35, easing: 'ease-in' },
      { transform: `translate(${vx.toFixed(1)}px,${chute.toFixed(1)}px) rotate(${rot.toFixed(0)}deg)`, opacity: 0 }], { duration: d, easing: 'ease-out' })
      .finished.then(() => e.remove());
  }
}

// Les étincelles de l'ouverture : de petits losanges qui brillent, jaillissent vers le haut et s'éteignent
function etincellesOuverture(parent, x, y, coul, u, n) {
  for (let k = 0; k < n; k++) {
    const e = el('div', 'bo-etinc'), c = u() < 0.35 ? P.o : coul, t = 1.5 + u() * 2.5;
    e.style.cssText = `left:${(x + (u() - 0.5) * 8).toFixed(1)}px;top:${y.toFixed(1)}px;width:${t.toFixed(1)}px;height:${t.toFixed(1)}px;background:${c};box-shadow:0 0 4px 1px ${c}`;
    parent.append(e);
    const vx = (u() - 0.5) * 90, h = 40 + u() * 90, d = 500 + u() * 600;
    anim(e, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${(vx * .6).toFixed(1)}px,${(-h * .8).toFixed(1)}px) scale(1.3)`, opacity: 1, offset: .5 },
      { transform: `translate(${vx.toFixed(1)}px,${(-h + 20).toFixed(1)}px) scale(.2)`, opacity: 0 }], { duration: d, easing: 'ease-out' }).finished.then(() => e.remove());
  }
}

/* L'ouverture d'un paquet sur `table` : le paquet se déchire au clic, les cartes sortent de la moins rare à la plus rare, puis `surChoix(faces, cartes, disperser)` (les cartes
   sont posées de face, à choisir : `cartes[i].i` est la place de la carte dans le paquet ; `disperser(k)` éparpille tout sauf la carte k, posée au milieu). Le labo et le soir du jeu (hud/cartes-soir.js) s'en servent. Rend le paquet. */
const PERSP = 'perspective(800px)';
const ECLAT = { rare: 7, epique: 10, legendaire: 13, relique: 16 };      // l'éclat d'une carte qui se pose : jusqu'où il s'élargit
export function deroulerOuverture(table, p, { u, graine, vivant = () => true, surChoix, bruit = () => {} }) {
  const cartes = p.cartes.map(([id, t], i) => ({ id, t, i })).sort((a, b) => CRANS[a.t] - CRANS[b.t] || a.i - b.i);
  const b = booster({ ...p, cartes: cartes.map(c => [c.id, c.t]) }, { nb: false, graine });
  const corps = b.querySelector('.bo-corps'), haut = b.querySelector('.bo-haut'), ombre = b.querySelector('.bo-ombre'), ligne = corps._ligne;
  table.append(b);
  const couleurs = [P.o, P.r, getComputedStyle(corps).getPropertyValue('--fam').trim() || P.g];
  let ouvert = false;
  b.onclick = async () => {
    if (ouvert) return; ouvert = true;
    corps.dataset.fige = '1'; corps.style.transform = PERSP; corps.classList.remove('is-survol'); b.style.cursor = 'default';      // (la perspective reste : la bande se recourbe en 3D, les cartes se cabrent)
    b.querySelector('.bo-pointilles').remove();
    // 0. la lumière (Jérôme, 3 déc.) : sa force et ses effets suivent la carte la plus rare du paquet (niv : 1 commun … 5 mythique). Le sachet tremble, une fente
    //    lumineuse s'allume le long des pointillés et crache des étincelles ; à l'ouverture, une colonne de lumière sort, et des rais de lumière (Jérôme, 4 déc. :
    //    « réalistes et aléatoires ») : un nombre, des angles, des longueurs, des largeurs et un vacillement tirés au hasard, plus nombreux et plus vifs selon la rareté ;
    //    le mythique ajoute un éclair. La lumière est une couche de la table SOUS les cartes posées (`.bo-halo`, z-index 5 ; le sachet est à 60, les cartes à 10 et
    //    plus) : elle reste pendant toute la sortie et s'efface lentement après la dernière carte (Jérôme, 4 déc.).
    // la couleur suit le SACHET (Jérôme, 4 déc. : « lumière blanche, bleue et mythique en fonction des sachets ») : blanche au mat, bleue au brillant, mythique
    // (rose et rouge, des rais mêlés d'os) au rose ; la force, le nombre des rais et les étincelles suivent toujours la carte la plus rare (niv)
    const meilleure = cartes[cartes.length - 1].t, niv = CRANS[meilleure];
    const tons = LUMIERE_PAQUET[p.rarete] ?? LUMIERE_PAQUET.commun, coul = tons[0];
    const force = 0.3 + niv * 0.14;      // (0,44 au commun, 1 au mythique)
    const fente = el('div', 'bo-fente'), halo = el('div', 'bo-halo'), lumiere = el('div', 'bo-lumiere');
    fente.style.background = `linear-gradient(90deg,transparent,${coul} 15%,${P.o} 50%,${coul} 85%,transparent)`; fente.style.transform = 'translateZ(1px)';
    lumiere.style.background = `radial-gradient(ellipse 50% 100% at 50% 100%,${P.o} 0%,${coul} 30%,transparent 72%)`;
    // la source : une lueur sur la bouche du sachet, devant sa face (Jérôme, 4 déc. : « elle doit sortir de l'ouverture ») ; les rais partent d'elle, derrière les cartes
    const bouche = el('div', 'bo-bouche');
    bouche.style.background = `radial-gradient(ellipse 50% 50% at 50% 55%,${P.o} 0%,${coul} 38%,transparent 72%)`; bouche.style.transform = 'translateZ(1.5px)';
    corps.append(fente, bouche);
    // la couche de lumière, posée sur la table au MILIEU du sachet (Jérôme, 4 déc. : « les rayons sortent de l'intérieur du booster, environ à la moitié de sa
    // hauteur ») : le sachet passe devant, les rayons en sortent par l'ouverture (et, plus pâles, par les flancs quand ils penchent beaucoup)
    { const rc = corps.getBoundingClientRect(), rt = table.getBoundingClientRect(); halo.style.left = `${(rc.left - rt.left + rc.width / 2).toFixed(1)}px`; halo.style.top = `${(rc.top - rt.top + rc.height / 2).toFixed(1)}px`; }
    b.style.zIndex = 60;
    lumiere.style.height = `${H_BO / 2 + 280}px`;
    halo.append(lumiere); table.append(halo);
    /* les rayons : de puissants rais qui jaillissent, s'éteignent et sont remplacés par d'autres, sans fin, jusqu'à ce que la lumière s'efface ; TOUT est tiré
       au hasard : l'angle, la longueur, la largeur, l'opacité, le flou du bord (le « feather »), la durée de vie. Plus nombreux et plus vifs selon la rareté. */
    const ouverture = 20 + niv * 5;      // (un éventail de ±25° au commun à ±45° au mythique)
    const rai = () => {
      const r = el('div', 'bo-rai'), a = (u() + u() - 1) * ouverture, L = H_BO / 2 + 70 + u() * (150 + niv * 55), w = 3 + u() * u() * (34 + niv * 9);
      const flou = u() * u() * 11, op = Math.min(1, force * (0.55 + u() * 0.7)), vie = 450 + u() * 1500, ton = tons[Math.floor(u() * tons.length)];
      r.style.cssText = `left:${(-w / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${L.toFixed(0)}px;filter:blur(${flou.toFixed(1)}px);background:linear-gradient(to top,${P.o} 0%,${P.o} ${(H_BO / 2 / L * 100).toFixed(0)}%,${rgba(ton, 0.85)} ${(55 + u() * 25).toFixed(0)}%,transparent 100%)`;
      halo.append(r);
      if (reduit()) { r.style.opacity = op * 0.7; r.style.transform = `rotate(${a.toFixed(1)}deg)`; return; }
      const da = (u() - 0.5) * 8, monte = 0.06 + u() * 0.2;
      r.animate([{ opacity: 0, transform: `rotate(${a.toFixed(1)}deg) scaleY(.55)` }, { opacity: op, transform: `rotate(${(a + da * monte).toFixed(1)}deg) scaleY(1)`, offset: monte },
        { opacity: op * (0.6 + u() * 0.4), transform: `rotate(${(a + da * 0.7).toFixed(1)}deg) scaleY(1.04)`, offset: 0.6 + u() * 0.2 },
        { opacity: 0, transform: `rotate(${(a + da).toFixed(1)}deg) scaleY(1.08)` }], { duration: vie, easing: 'ease-out', fill: 'forwards' }).finished.then(() => r.remove()).catch(() => {});
    };
    let rayons = false;
    const jaillir = async () => {      // (lancé à l'ouverture ; s'arrête avec la lumière ou le départ de l'écran)
      for (let k = 0; k < 4 + niv * 2; k++) rai();
      if (reduit()) return;
      while (halo.isConnected && vivant()) { rai(); if (u() < 0.15 * niv) rai(); await attendre(60 + u() * (260 - niv * 30)); }
    };
    if (!reduit()) {
      const duree = 260 + niv * 170, amp = 0.6 + niv * 0.9, rot = 0.3 + niv * 0.45, kf = [];
      for (let k = 0; k <= 10; k++) { const a = k / 10 * amp, r = k / 10 * rot; kf.push({ transform: `${PERSP} translate(${((u() - 0.5) * 2 * a).toFixed(2)}px,${((u() - 0.5) * a).toFixed(2)}px) rotate(${((u() - 0.5) * 2 * r).toFixed(2)}deg)` }); }
      kf.push({ transform: PERSP });
      anim(corps, kf, { duration: duree, easing: 'linear' });
      anim(fente, [{ opacity: 0 }, { opacity: force }], { duration: duree });
      for (let t = 0; t < duree; t += 90) { etincellesOuverture(corps, 20 + u() * (W_BO - 40), H_HAUT, coul, u, Math.ceil(niv / 2)); await attendre(90); }
      if (!vivant()) return;
    } else fente.style.opacity = force;
    // 1. la déchirure court de gauche à droite : la bande se soulève et se recourbe vers nous à mesure (charnière au bout droit), des éclats sautent là où le papier cède
    corps._dechirer(); bruit('dechire');
    const pas = reduit() ? 1 : 9;
    for (let k = 1; k <= pas; k++) {
      if (!vivant()) return;
      const q = k / pas, j = Math.min(ligne.length - 1, Math.round(q * (ligne.length - 1)));
      haut.style.transform = `translateY(${(-q * 4).toFixed(1)}px) rotate(${(q * 7 + (u() - 0.5) * 1.5).toFixed(1)}deg) rotateX(${(q * 38).toFixed(1)}deg) rotateY(${(-q * 14).toFixed(1)}deg)`;
      if (!reduit()) { eclats(corps, ligne[j][0], ligne[j][1], couleurs, u, 3); etincellesOuverture(corps, ligne[j][0], ligne[j][1], coul, u, niv); }
      await attendre(40 + u() * 30);
    }
    if (!reduit()) eclats(corps, W_BO - 4, ligne[ligne.length - 1][1], couleurs, u, 7);
    // le sachet ouvert : la lumière sort (plus haute et plus vive selon la rareté), la fente s'efface
    anim(fente, [{ opacity: force }, { opacity: 0 }], { duration: 400 });
    anim(lumiere, [{ opacity: 0, transform: `scaleY(.2)` }, { opacity: force, transform: `scaleY(${(0.5 + niv * 0.12).toFixed(2)})` }], { duration: 500, easing: 'ease-out' });
    anim(bouche, [{ opacity: 0, transform: 'translateZ(1.5px) scaleX(.4)' }, { opacity: Math.min(1, force + 0.15), transform: 'translateZ(1.5px) scaleX(1)' }], { duration: 400, easing: 'ease-out' });
    if (!reduit()) setTimeout(() => { if (bouche.isConnected) bouche.animate([{ opacity: Math.min(1, force + 0.15) }, { opacity: force * 0.7 }], { duration: 700 + u() * 500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', fill: 'both' }); }, 420);
    if (!rayons) { rayons = true; jaillir(); }
    if (niv === 5 && !reduit()) {      // l'éclair du mythique
      const flash = el('div', 'bo-flash'); flash.style.background = `radial-gradient(circle at 50% 60%,${P.o},${rgba(M1, .6)} 40%,transparent 75%)`; table.append(flash);
      anim(flash, [{ opacity: 0 }, { opacity: 0.85, offset: .2 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' }).finished.then(() => flash.remove());
    }
    await anim(haut, [{ transform: haut.style.transform, opacity: 1 }, { transform: `translate(${120 + u() * 50}px,-${100 + u() * 40}px) rotate(${40 + u() * 25}deg) rotateX(${110 + u() * 60}deg) rotateY(${-40 - u() * 30}deg)`, opacity: 0 }], { duration: 620, easing: 'ease-in' }).finished;      // (elle s'envole en tournoyant)
    await attendre(120);
    // 2. les cartes montent hors du sachet, une à une, de face, puis se posent dans le rang
    const n = cartes.length, boite = table.getBoundingClientRect();
    // le léger éventail : les cartes se chevauchent, penchent du centre vers les bords et descendent un peu sur les côtés ; la dernière sortie est dessus
    const ecart = n > 1 ? Math.min(104, (boite.width - 160) / (n - 1)) : 0;      // (sur un écran étroit, l'éventail se resserre)
    const eventail = k => { const d = k - (n - 1) / 2; return { x: d * ecart, y: d * d * 7, a: d * 5 }; };
    for (const [k, c] of cartes.entries()) {
      if (!vivant()) return;
      const myth = c.t === 'relique', carteEl = carte(c.id, c.t, 'c');   // l'étiquette, le dessin retenu (Jérôme, 26 nov.)
      carteEl.dataset.fige = '1';
      corps.querySelector('.bo-cartes').append(carteEl);
      // avant la plus rare (rare et au-dessus, la dernière sortie) : le sachet luit de sa couleur, par-derrière
      if (k === n - 1 && CRANS[c.t] >= CRANS.rare) {
        const z = ombre.style.transform;
        anim(ombre, [{ background: 'rgba(0,0,0,.5)', opacity: 1, transform: `${z} scale(1)` }, { background: RC[c.t], opacity: 0.95, transform: `${z} scale(1.18)`, offset: .6 }, { background: RC[c.t], opacity: 0.6, transform: `${z} scale(1.1)` }], { duration: myth ? 900 : 600, easing: 'ease-out' });
        await attendre(myth ? 520 : 300);
      }
      anim(corps, [{ transform: `${PERSP} translateY(0)` }, { transform: `${PERSP} translateY(4px)` }, { transform: `${PERSP} translateY(0)` }], { duration: 260 });
      // elle monte droite (penchée dans le sachet, elle passerait à travers sa face : la 3D les trie)
      await anim(carteEl, [
        { transform: 'translateY(0) rotate(0)' },
        { transform: `translateY(-60px) rotate(${myth ? 0 : (k % 2 ? 1.5 : -1.5)}deg)`, offset: .35 },
        { transform: `translateY(-${H_HAUT + 18 + H_CARTE + 16}px) rotate(0)` }], { duration: myth ? 760 : 380, easing: 'cubic-bezier(.3,.1,.3,1)' }).finished;
      if (!vivant()) return;
      const rc = carteEl.getBoundingClientRect(), place = el('div', 'bo-place');
      place.style.left = `${rc.left - boite.left}px`; place.style.top = `${rc.top - boite.top}px`;
      carteEl.getAnimations().forEach(a => a.cancel());
      carteEl.style.position = 'static';
      place.append(carteEl); place.style.zIndex = 10 + k; table.append(place);
      const f = eventail(k), cx = boite.width / 2 + f.x - 75 - (rc.left - boite.left), cy = 30 + f.y - (rc.top - boite.top);
      anim(place, [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px) rotate(${f.a}deg)` }], { duration: 420 });
      place._pos = { x: cx, y: cy, a: f.a };
      // en se posant, elle se cabre puis retombe à plat : son relief et ses reflets jouent
      const cabre = myth ? 24 : 14 + CRANS[c.t] * 2, cote = k % 2 ? 1 : -1;
      anim(carteEl, [{ transform: `${PERSP} rotateX(0) rotateY(0)` }, { transform: `${PERSP} rotateX(${cabre}deg) rotateY(${cote * cabre * 0.6}deg)`, offset: .45 },
        { transform: `${PERSP} rotateX(${-cabre * 0.15}deg) rotateY(${-cote * cabre * 0.1}deg)`, offset: .8 }, { transform: `${PERSP} rotateX(0) rotateY(0)` }], { duration: myth ? 900 : 620, easing: 'ease-out' })
        .finished.then(() => carteEl.getAnimations().forEach(a => a.cancel()));
      // l'éclat de sa rareté, d'autant plus large qu'elle est rare (rien pour le commun)
      if (ECLAT[c.t]) {
        const e = el('div', 'cs-eclat'); e.style.borderColor = c.t === 'relique' ? M1 : RC[c.t]; place.append(e);
        anim(e, [{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${ECLAT[c.t]})`, opacity: 0 }], { duration: 400 + ECLAT[c.t] * 25, easing: 'ease-out' });
      }
      await attendre(myth ? 260 : 110);
    }
    if (!vivant()) return;
    // tout reste en place, le sachet, son ombre, la lumière et ses rayons, jusqu'au choix (Jérôme, 4 déc. : « la disparition du paquet ne va pas du tout ;
    // tout doit rester jusqu'à la sélection de la carte ; à ce moment-là, tous les éléments sont éparpillés en dehors de l'écran, sauf la carte choisie qui
    // s'applique ») : `disperser(k)` fait partir tout le reste, chacun dans sa direction en tournoyant, et pose la carte k au milieu, plus grande, avec son éclat
    const faces = [...table.querySelectorAll('.bo-place .cs-carte')];
    const disperser = async k => {
      const garde = faces[k].closest('.bo-place'), boite = table.getBoundingClientRect(), mx = boite.left + boite.width / 2, my = boite.top + boite.height / 2;
      faces.forEach(f => { f.style.pointerEvents = 'none'; }); b.style.pointerEvents = 'none';
      const autres = [b, halo, ...table.querySelectorAll('.bo-place, .bo-flash')].filter(e => e !== garde && e.isConnected);
      const partis = autres.map((e, i) => {
        const r = e === halo ? b.getBoundingClientRect() : e.getBoundingClientRect(), dx = r.left + r.width / 2 - mx, dy = r.top + r.height / 2 - my;
        const a = Math.atan2(Math.abs(dy) < 4 ? (u() - 0.5) : dy, Math.abs(dx) < 4 ? (u() - 0.5) : dx) + (u() - 0.5) * 0.7, d = Math.max(boite.width, boite.height) + 300 + u() * 300;
        const t0 = getComputedStyle(e).transform, t = t0 === 'none' ? '' : t0;
        e.getAnimations().forEach(x => x.cancel());
        return anim(e, [{ transform: `${t} translate(0,0)`, opacity: 1 }, { transform: `${t} translate(${(Math.cos(a) * d).toFixed(0)}px,${(Math.sin(a) * d).toFixed(0)}px) rotate(${((u() - 0.5) * 900).toFixed(0)}deg)`, opacity: e === halo ? 0 : 1 }],
          { duration: 620 + u() * 380, delay: i * 35, easing: 'cubic-bezier(.55,0,.9,.55)' }).finished.then(() => e.remove());
      });
      if (!reduit()) bruit('papier');
      // la carte gardée vient au milieu de la table, droite et plus grande, puis s'applique : un coup de tampon (elle s'écrase un instant) et l'éclat de sa rareté
      const rg = garde.getBoundingClientRect(), { x, y, a: a0 } = garde._pos ?? { x: 0, y: 0, a: 0 }, tx = x + mx - (rg.left + rg.width / 2), ty = y + my - (rg.top + rg.height / 2);
      garde.style.zIndex = 70; garde.getAnimations().forEach(a => a.cancel());
      await anim(garde, [{ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${a0}deg)` }, { transform: `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(0deg) scale(1.45)`, offset: 0.7 },
        { transform: `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(0deg) scale(1.22)`, offset: 0.86 }, { transform: `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(0deg) scale(1.3)` }], { duration: 900, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished;
      const t = cartes[k].t, e = el('div', 'cs-eclat'); e.style.borderColor = t === 'relique' ? M1 : RC[t] ?? P.o; garde.append(e);
      anim(e, [{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${ECLAT[t] ?? 6})`, opacity: 0 }], { duration: 700, easing: 'ease-out' }).finished.then(() => e.remove());
      await Promise.all(partis);
    };
    surChoix(faces, cartes, disperser);
  };
  return b;
}

// ─── L'ouverture : au clic, le haut du paquet se déchire (une ligne irrégulière, des éclats de papier) ; les cartes sortent par le haut,
// une à une, de face, de la plus commune à la plus rare ─────────────────────────────────────────────────────────────────────
export function dechirer(stage) {
  const r = cadre(stage, 'L\'ouverture : on déchire le paquet', 'Cliquez le paquet pour le déchirer ; les cartes sortent une à une, la plus rare en dernier. Cliquez ensuite celle à garder.');
  const table = el('div', 'bo-table'), dit = el('p', 'cs-legende', ' '), choix = el('div', 'cs-pied');
  let jeton = 0, quel = 2, tour = 0;
  const jouer = () => {
    const ce = ++jeton, vivant = () => ce === jeton, p = TIRAGE[quel], u = alea(1234 + tour++ * 7919);
    choix.querySelectorAll('button[data-k]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.k === quel));
    table.replaceChildren(); dit.textContent = ' ';
    deroulerOuverture(table, p, { u, graine: tour * 31 + 5, vivant, surChoix: (faces, cartes, disperser) => {
      dit.textContent = 'Cliquez la carte à garder (le clic est définitif)';
      faces.forEach((f, i) => {
        delete f.dataset.fige; f.style.cursor = 'pointer'; f.tabIndex = 0; f.setAttribute('role', 'button');
        let fait = false;
        const garder = () => {
          if (fait) return; fait = true;
          dit.textContent = `Gardée : ${CARTES[cartes[i].id].nom} (${NOM_TIER(cartes[i].t)})`;
          disperser(i);
        };
        f.onclick = e => { if (!e.target.closest('.cs-terme')) garder(); };
        f.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); garder(); } };
      });
    } });
  };
  choix.append(...TIRAGE.map((p, k) => { const x = bouton(RARETES_PAQUET[p.rarete], () => { quel = k; jouer(); }); x.dataset.k = k; return x; }), bouton('Rejouer', jouer));
  jouer();
  r.append(choix, table, dit);
  return () => { jeton++; };
}
