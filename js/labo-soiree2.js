// « La soirée », deuxième jet (Jérôme, 18 nov., après un brainstorm et sa maquette : « les CTA peuvent avoir une couleur hors palette… le rouge sang » ; « la hauteur doit être la même
// sur les trois étapes » ; « le titre dans un header en os sur fond sombre » ; « les cases d'améliorations n'ont pas d'icônes ; les rendre plus élégantes » ; « on peut améliorer les deux
// branches de chaque niveau » (les choix par lignée, « si cela a une logique ») ; « les améliorations sont disponibles immédiatement » (acquises au clic, rendues d'un clic jusqu'à l'aube)).
// Les deux règles neuves sont SIMULÉES ici (le jeu les prendra au lot suivant) : `LIGNEE` dit quel choix du niveau 2 ouvre chaque choix du niveau 3 (null : l'un ou l'autre).
import { BATIMENTS, EQUIPEMENT, EQUIPEMENTS } from './data/batiments.js?v=0.187.0';
import { el, html, info, bouton, tuilesJour, medailles, puceReleve, graphe, frise, corvee, etat } from './hud/papier-nuit.js?v=0.187.0';
import { iconeCorvee } from './hud/icones-nuit.js?v=0.187.0';
import { iconeCamp, iconeEquipement } from './hud/icones-camp.js?v=0.187.0';
import { cadre, CSS_NUIT, CSS_FIN } from './labo-papiers.js?v=0.187.0';
import { soireeExemple } from './labo-soiree.js?v=0.187.0';

const TRANSFERT = '<svg class="pic" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="4" r="2"/><path d="M2 14v-4a3 3 0 0 1 6 0v4M9.5 9h5M12.5 6.5L15 9l-2.5 2.5"/></svg>';
const pts = n => `${n} pt${n > 1 ? 's' : ''}`;
const ROMAIN = ['I', 'II', 'III'];
const NOMS = { dispersion: 'Dispersion', recharge: 'Recharge', salve220: 'Salve du 220', recharge220: 'Recharge du 220', longueur: 'Longueur de passe', pv: 'Points de vie', letal: 'Touche',
  franchit: 'Franchissement', canon: 'Recharge du canon', vitesse: 'Vitesse', travail: 'Durée du travail', hommes: 'Hommes par section', retour: 'Retour des blessés', vivres: 'Vivres',
  mort: 'Mort des blessés', reserves: 'Régiments en réserve', obus: 'Morts par obus', melee: 'Coups qui portent', portee: 'Portée du tir', mortBlesse: 'Mort des blessés' };
// le chiffre d'un effet : { nom, gain : « −20 % » ou « +1 », avant, apres } ; le premier effet d'un palier
function chiffre(effets) {
  const [k, f] = Object.entries(effets ?? {})[0] ?? [];
  if (!k) return null;
  const nom = NOMS[k.replace(/^\+/, '').split('.').pop()] ?? k;
  if (k.startsWith('+')) return { nom, gain: `+${f}`, avant: null };
  const p = Math.round((f - 1) * 100);
  return { nom, gain: `${p > 0 ? '+' : '−'}${Math.abs(p)} %`, avant: 100, apres: Math.round(f * 100) };
}
const carres = (n, pleins, cls = '') => html('span', `ps-carres ${cls}`, Array.from({ length: n }, (_, k) => `<i class="${k < pleins ? 'plein' : ''}"></i>`).join(''));

// ─── La feuille ──────────────────────────────────────────────────────────
// Le rouge sang des boutons d'action (Jérôme, 18 nov. : « les CTA peuvent avoir une couleur hors palette… le rouge sang ») : hors palette, comme l'orange et le rouge du moral ;
// mesuré au brainstorm : le texte d'os sur le repos 8,2 : 1, sur le survol 6,3 : 1. Il ne se confond pas avec le rouge de déroute (#e5533d, vif, réservé au « ! ») : plus sombre, toujours un bouton plein.
export const CSS_SOIREE2 = `
.ps-e { --action: #7a0f1c; --action-survol: #9b1426; --action-appui: #5a0a14; --ps-h: clamp(260px, calc(100dvh - 372px), 430px);
  grid-template-columns: minmax(0, 1fr); grid-template-areas: none; row-gap: 0; }
.pn.ps-e { padding-top: 0; }
.ps-e > * { grid-area: auto; min-width: 0; }
/* l'en-tête : une bande sombre, le titre en os */
.papier.ps-e > .ps-bande { display: flex; align-items: center; justify-content: space-between; gap: var(--e4); margin: 0 calc(-1 * var(--e5)); padding: var(--pas) var(--e5); background: var(--jeu-fond); color: var(--jeu-encre); }
.ps-e .ps-bande h2 { color: var(--jeu-encre); white-space: nowrap; }
.ps-e .ps-fil { display: flex; align-items: center; gap: var(--e1); }
.ps-e .ps-fleche { color: var(--jeu-accent); }
.papier.ps-e .ps-bande .ps-pas { display: flex; align-items: center; gap: var(--e1); min-height: var(--jeu-cible); padding: 0 var(--e3); background: transparent; color: var(--jeu-encre); border: 1px dashed var(--jeu-accent); box-shadow: none; }
.ps-e .ps-pas kbd { font: inherit; font-size: var(--texte-petit); border: 1px solid currentColor; padding: 0 4px; }
.papier.ps-e .ps-bande .ps-pas.fait { border: 1px solid var(--jeu-encre); }
.papier.ps-e .ps-bande .ps-pas[aria-current="true"] { background: var(--jeu-encre); color: var(--jeu-fond); border: 1px solid var(--jeu-encre); font-weight: bold; }
/* le corps : la même hauteur aux trois étapes */
.ps-e .ps-corps { height: var(--ps-h); overflow: auto; padding: var(--e4) 0; box-sizing: border-box; }
.ps-e .ps-corps > .ps-panneau { height: 100%; box-sizing: border-box; }
/* le pied : « ← Retour » et le bouton d'action, rouge sang */
.ps-e .ps-bas { display: flex; justify-content: space-between; align-items: center; margin: 0 calc(-1 * var(--e5)); padding: var(--e3) var(--e5) 0; border-top: 1px solid var(--jeu-accent); }
.ps-e .ps-bas .bouton { min-height: var(--jeu-cible); }
.ps-e .bouton.ps-action { min-width: 16rem; background: var(--action); color: var(--jeu-encre); border-color: var(--jeu-fond); font-weight: bold; font-size: var(--texte-moyen); }
.ps-e .bouton.ps-action:hover, .ps-e .bouton.ps-action.est-survol { background: var(--action-survol); color: var(--jeu-encre); }
.ps-e .bouton.ps-action:active { background: var(--action-appui); transform: translate(2px, 2px); box-shadow: none; }
.ps-e .bouton.ps-action:focus-visible { outline: 3px double var(--jeu-encre); outline-offset: 3px; }
/* 1 */
.ps-e .ps-journee { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--e5); align-content: start; }
.ps-e .ps-decompte { display: grid; align-content: start; font-size: var(--texte-moyen); }
.ps-e .ps-l { display: flex; justify-content: space-between; align-items: baseline; padding: var(--e1) 0; border-bottom: 1px dotted var(--jeu-accent); }
.ps-e .ps-l b { font-size: var(--titre-3); min-width: 3ch; text-align: right; }
.ps-e .ps-l.discret { color: #42392e; }
.ps-e .ps-l.ps-total { border-top: 3px solid var(--jeu-fond); border-bottom: 0; margin-top: var(--e1); padding-top: var(--pas); font-weight: bold; }
.ps-e .ps-l.ps-total b { font-size: 56px; line-height: 1; font-family: var(--police-titre); }
.ps-e .ps-chiffres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--pas); }
.ps-e .ps-chiffre { display: grid; border-top: 3px solid var(--jeu-accent); padding-top: var(--e1); }
.ps-e .ps-chiffre.nous { border-top-color: var(--jeu-nous); } .ps-e .ps-chiffre.eux { border-top-color: var(--jeu-eux); }
.ps-e .ps-chiffre b { font-size: var(--titre-2); } .ps-e .ps-chiffre span { font-size: var(--texte-petit); color: #42392e; }
.ps-e .ps-faits { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--pas); }
.ps-e .ps-fait { display: grid; grid-template-columns: auto auto; grid-template-rows: auto auto auto; align-items: center; justify-content: start; gap: 2px var(--e1); padding: var(--pas); border: 1px solid var(--jeu-fond); min-height: 64px; box-sizing: border-box; }
.ps-e .ps-fait b { font-size: var(--titre-3); }
.ps-e .ps-fait > span:not(.ps-fait-ic) { grid-column: 1 / -1; font-size: var(--texte-petit); color: #42392e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-e .ps-fait-ic { display: inline-grid; } .ps-fait-ic svg { width: 18px; height: 18px; }
.ps-e .ps-fait-barre { grid-column: 1 / -1; display: block; height: 6px; border: 1px solid var(--jeu-fond); }
.ps-e .ps-fait-barre i { display: block; height: 100%; background: var(--jeu-nous); }
.ps-e .ps-lien { justify-self: start; background: none; border: 0; box-shadow: none; padding: 0; min-height: var(--jeu-cible); color: var(--jeu-fond); text-decoration: underline; text-underline-offset: 3px; }
.ps-e .ps-histo { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--pas); }
/* 2 */
.ps-e .ps-camp3 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 300px); gap: var(--e5); }
.ps-e .ps-camp3 > .ps-col { grid-template-rows: auto minmax(0, 1fr); }
.ps-e .ps-tabs { display: flex; gap: var(--e1); border: 0; }
.ps-e .ps-tab { flex: 1 1 0; min-width: 0; display: grid; justify-items: center; gap: 4px; min-height: var(--jeu-cible); padding: var(--e1) var(--e1); background: var(--jeu-brume); color: var(--jeu-fond); border: 1px solid var(--jeu-fond); box-shadow: none; position: relative; font-weight: bold; font-size: var(--texte-petit); }
.ps-e .ps-tab > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.ps-e .ps-tab[aria-selected="true"] { background: var(--jeu-encre); border-bottom-color: var(--jeu-encre); border-width: 2px 2px 0; padding-bottom: calc(var(--e1) + 2px); margin-bottom: -2px; }
.ps-e .ps-plus { position: absolute; top: -1px; right: -1px; width: 14px; height: 14px; display: grid; place-items: center; background: var(--jeu-fond); color: var(--jeu-encre); font: bold 12px/1 var(--jeu-police); font-style: normal; }
.ps-e .ps-carres { display: inline-flex; gap: 3px; vertical-align: middle; }
.ps-e .ps-carres i { width: 9px; height: 9px; border: 1.5px solid currentColor; box-sizing: border-box; }
.ps-e .ps-carres i.plein { background: currentColor; }
.ps-e .ps-arbre2 { display: grid; grid-template-columns: minmax(0, 0.8fr) 36px minmax(0, 1fr) 36px minmax(0, 1fr); grid-template-rows: auto auto auto; gap: var(--e4) 0; align-items: center; align-content: start; padding-top: var(--pas); border-top: 2px solid var(--jeu-fond); }
.ps-e .ps-rang-t { font: bold var(--titre-3) var(--police-titre); letter-spacing: .1em; border-bottom: 1px solid var(--jeu-fond); }
.ps-e .ps-lien1, .ps-e .ps-lien2 { align-self: stretch; position: relative; min-height: 0; }
.ps-e .ps-lien1 svg, .ps-e .ps-lien2 svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ps-e .ps-lien1 path, .ps-e .ps-lien2 path { fill: none; stroke: var(--jeu-accent); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-dasharray: 4 3; }
.ps-e .ps-lien1 path.ok, .ps-e .ps-lien2 path.ok { stroke: var(--jeu-fond); stroke-width: 3; stroke-dasharray: none; }
.ps-e .ps-n { position: relative; display: grid; justify-items: center; align-content: center; gap: 4px; min-height: 92px; padding: var(--pas) var(--e1); text-align: center; background: var(--jeu-encre); color: var(--jeu-fond); border: 2px solid var(--jeu-fond); box-shadow: 4px 4px 0 var(--jeu-fond); font-size: var(--texte-petit); }
.ps-e .ps-n b { line-height: 1.2; }
.ps-e .ps-n-ic svg, .ps-e .ps-nt-ic svg { width: 26px; height: 26px; }
.ps-e .ps-n.acquis, .ps-e .ps-n.soir { background: var(--jeu-brume); box-shadow: none; outline: 2px solid var(--jeu-fond); outline-offset: -6px; }
.ps-e .ps-n.soir { background: repeating-linear-gradient(135deg, var(--jeu-brume) 0 6px, var(--jeu-encre) 6px 8px); }
.ps-e .ps-n.cher { box-shadow: none; }
.ps-e .ps-n.verrou { box-shadow: none; border-style: dashed; border-color: var(--jeu-accent); color: #42392e; }
.ps-e .ps-n.verrou .ps-n-ic { opacity: .6; }
.ps-e .ps-n[aria-pressed="true"] { outline: 3px solid var(--jeu-fond); outline-offset: 4px; }
.ps-e .ps-n-coin { position: absolute; top: 4px; right: 4px; width: 16px; height: 16px; display: grid; place-items: center; }
.ps-e .ps-n.acquis .ps-n-coin, .ps-e .ps-n.soir .ps-n-coin { background: var(--jeu-fond); color: var(--jeu-encre); }
.ps-e .ps-cote { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--e4); padding-left: var(--e4); border-left: 2px solid var(--jeu-fond); }
.ps-e .ps-caisse { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; align-items: end; gap: 0 var(--pas); }
.ps-e .ps-caisse b { grid-row: 1 / 3; font: 64px/0.85 var(--police-titre); }
.ps-e .ps-jetons i { width: 16px; height: 16px; }
.ps-e .ps-jetons i.depense { background: repeating-linear-gradient(135deg, currentColor 0 2px, transparent 2px 5px); }
.ps-e .ps-noeud3 { display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; gap: var(--pas); min-height: 0; }
.ps-e .ps-nt { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: var(--pas); align-items: center; }
.ps-e .ps-nt-ic { display: grid; place-items: center; width: 56px; height: 56px; border: 2px solid var(--jeu-fond); box-sizing: border-box; }
.ps-e .ps-nt h3 { font-size: var(--titre-2); line-height: 1; }
.ps-e .ps-nt-sous { display: flex; align-items: center; gap: var(--e1); }
.ps-effet { display: grid; gap: var(--e1); }
.ps-effet-t { display: flex; justify-content: space-between; align-items: baseline; }
.ps-effet-t span { font-weight: bold; }
.ps-effet-t b { font: 36px/1 var(--police-titre); }
.ps-e .ps-ab { display: grid; grid-template-columns: auto minmax(0, 1fr) 5ch; gap: var(--e1) var(--pas); align-items: center; font-size: var(--texte-petit); }
.ps-e .ps-ab small { text-align: right; font-weight: bold; }
.ps-e .ps-ab-b { display: block; height: 12px; border: 1.5px solid var(--jeu-fond); }
.ps-e .ps-ab-b i { display: block; height: 100%; background: var(--jeu-accent); }
.ps-e .ps-ab-b.apres i { background: var(--jeu-fond); }
.ps-effet-txt { margin: 0; }
.ps-e .ps-acheter { min-height: var(--jeu-cible); background: var(--jeu-fond); color: var(--jeu-encre); font-weight: bold; }
.ps-e .ps-rendre { min-height: var(--jeu-cible); }
.ps-e .ps-raison { margin: 0; padding: var(--pas); border: 1px dashed var(--jeu-accent); color: #42392e; text-align: center; }
.ps-equip3 { align-content: start; gap: var(--e3); }
.ps-e .ps-pieces3 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--pas); padding-top: var(--pas); border-top: 2px solid var(--jeu-fond); }
.ps-e .ps-pieces3 .ps-n { min-height: 76px; }
.ps-e .ps-regs3 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--e1); }
.ps-e .ps-reg3 { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--e1); min-height: var(--jeu-cible); padding: 0 var(--pas); text-align: left; }
.ps-e .ps-reg3 span:not(.ps-places) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-e .ps-reg3.choisi { background: var(--jeu-fond); color: var(--jeu-encre); }
.ps-e .ps-reg3.plein { opacity: .55; }
.ps-e .ps-reg3 .ps-places { display: flex; gap: 2px; }
.ps-e .ps-reg3 .ps-places i { display: grid; place-items: center; width: 20px; height: 20px; border: 1px solid currentColor; box-sizing: border-box; }
.ps-e .ps-reg3 .ps-places i svg { width: 14px; height: 14px; }
.ps-e .ps-reg3 .ps-places i.soir { background: repeating-linear-gradient(135deg, transparent 0 3px, var(--jeu-brume) 3px 5px); }
/* 3 */
.ps-e .ps-regiments3 { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--pas); }
.ps-e .ps-regs-tete { display: flex; justify-content: space-between; align-items: center; }
.ps-e .ps-tous { display: flex; align-items: center; gap: var(--e1); font-weight: bold; }
.ps-e .ps-cartes3 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: var(--pas); min-height: 0; }
.ps-e .ps-carte3 { position: relative; display: grid; grid-template-rows: auto auto 1fr; gap: var(--e1); padding: var(--pas); border: 1px solid var(--jeu-fond); cursor: grab; min-width: 0; box-sizing: border-box; }
.ps-e .ps-carte3.source { background: var(--jeu-brume); outline: 2px solid var(--jeu-fond); }
.ps-e .ps-carte3.depot { outline: 3px dashed var(--jeu-fond); outline-offset: 2px; }
.ps-e .ps-c3-tete { display: flex; align-items: center; gap: var(--e1); min-width: 0; }
.ps-e .ps-c3-tete > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: bold; }
.ps-e .ps-carte3 .pn-etat { min-width: 0; }
.ps-e .ps-carte3 .pn-mj { display: none; }
.ps-e .ps-poignee, .ps-e .ps-tr { min-height: 28px; min-width: 28px; padding: 0 4px; display: inline-flex; align-items: center; gap: 2px; box-shadow: none; }
.ps-e .ps-tr { border: 1px solid var(--jeu-fond); font-size: var(--texte-petit); }
.ps-e .ps-tr-x { font-style: normal; color: #42392e; margin-left: 2px; }
.ps-e .ps-corvees3 { display: flex; gap: var(--e1); align-items: end; }
.ps-e .ps-corvees3 .pn-c { width: 40px; height: 40px; min-height: 40px; }
.ps-e .ps-corvees3 .pn-c.refus, .ps-e .ps-corvees3 .pn-c[aria-disabled="true"] { background: none; border-style: dotted; opacity: .5; }
.ps-e .ps-contact3 { display: grid; place-items: center; width: 40px; height: 40px; border: 1px dashed var(--jeu-fond); }
.ps-e .ps-depot { position: absolute; inset: auto 0 0 0; background: var(--jeu-encre); border-top: 2px solid var(--jeu-fond); padding: var(--e1); display: grid; gap: var(--e1); z-index: 2; }
.ps-e .ps-depot-b { display: flex; gap: var(--e1); flex-wrap: wrap; }
.ps-e .ps-depot-b .bouton { min-height: 32px; padding: 0 var(--pas); }

.ps-e .ps-n.ps-n1 { min-height: var(--jeu-cible); grid-auto-flow: column; justify-content: start; align-items: center; gap: var(--pas); padding: 0 var(--pas); text-align: left; }
.ps-e .ps-n.ps-n1 .ps-n-ic svg { width: 20px; height: 20px; }
.ps-e .ps-col { display: grid; gap: var(--pas); align-content: start; min-width: 0; }
.ps-e .ps-histo-tete { display: flex; justify-content: space-between; align-items: center; }
.ps-e .ps-histo-corps { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: var(--e5); min-height: 0; }
.ps-e .ps-graphe svg { width: 100%; height: auto; display: block; }
`;
