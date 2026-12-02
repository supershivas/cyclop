// Les effets des cartes du soir en jeu (ROADMAP, lot 1, S1 ; docs/chantiers/cartes-wtf.md) : ce que fait chaque carte tenue, à chacune de ses six raretés.
// La règle est dans js/cartes-effets.js ; le texte que lit le joueur, dans data/cartes.js (`r`) : les deux disent la même chose, rareté par rareté.
// Une carte ne s'appuie que sur ce qui existe : un objet des largages (data/largages.js, `OBJET`) qui revient, un caprice (data/caprices.js) en poche.
//
// Chaque rareté est une liste d'actes ; un acte dit QUAND (`q`) et QUOI (une seule clé parmi celles plus bas).
//   q : 'matin' (le premier pas du jour), 'midi', 'soir' (à `soir` du jour, avant la nuit), 'jour' (une heure tirée de la graine dans `heure`),
//       'partie' (`n` fois dans la bataille : donné au matin jusqu'à en avoir donné `n` ; une rareté qui monte donne la différence),
//       'ordre' (le `n` premiers régiments qui reçoivent un ordre ce jour-là), 'assaut' (les `n` premiers assauts du jour : un ordre au-delà de notre
//       première ligne), 'personne' (l'homme qu'on prend à la personne, une fois par jour ; avec `n` : `n` fois dans la bataille), 'continu' (chaque seconde)
//   tous : un jour sur `tous` (compté depuis le premier jour où la carte est tenue)
//   musette : des objets dans la musette (une pile attend qu'une place s'y libère : rien n'est perdu, Jérôme, 25 nov.)
//   heros : { n, duree } des hommes de notre première ligne invincibles qui chargent (le caprice « les héros », pour nous seuls)
//   caisses : { n, ecart, cote, monte } des caisses lâchées tout de suite (`cote` : de 0, le milieu du no man's land, à 1, notre première ligne ; `monte` : raretés en plus)
//   reglage : { cote, monte } toutes les caisses du jour (le calendrier et les pluies)
//   hommes : { n, regs } des hommes en plus pour nos `regs` régiments les plus éprouvés
//   clairon : { duree } le régiment a le clairon (data/largages.js, `clairon`)
//   regs : { vit, intrepide, jusqua } tous nos régiments, jusqu'à la fraction `jusqua` du jour
//   flammes : { hommes, duree } un lance-flammes à des hommes du régiment, quand l'ennemi est à `approche` m ; grenades : { n, portee }, de même
//   moteur : { vit, duree } nos chars sur le champ (`duree` absente : jusqu'au soir)
//   chars : { n, blinde, fous } des chars neufs (`fous` : ils foncent sur leur première ligne, sinon ils s'arrêtent sur la nôtre, sous nos ordres)
//   avions : n avions de plus à l'aérodrome ; flotte : { repare, letal } (l'objet `escadrille`, les balles incendiaires)
//   personne : { o, duree, e, autres } l'objet `o` pour l'homme qu'on incarne (`duree` absente : jusqu'au soir ; `e` : ce qui change de l'objet ;
//              `autres` : autant d'hommes de son régiment l'ont aussi)
//   absurde : { clairon, flammes } l'ordre absurde, chez nous seuls ; tirCourt : { surEux } ; perdus : { duree } une heure d'obus perdus sur tout le champ
// Les durées sont en secondes de jeu (une journée de 12 h fait 360 s : une heure, `H`).

const H = 30;
const R6 = (commun, peuCommun, rare, epique, legendaire, relique) => ({ commun, rare, epique, legendaire, relique });      // le peu commun n'est plus lu (RARETES_CARTES)
const TOUT = 99;      // « à chaque assaut »

export const CARTES_JEU = {
  midi: 0.5, soir: 0.85,      // fractions du jour
  heure: [60, 240],           // s du jour : un acte « dans la journée » tombe entre ces deux temps (un hachage de la graine, du jour, de la carte)
  assaut: 3,                  // m au-delà de notre première ligne : un ordre qui y mène est un assaut
  approche: 40,               // m : les lance-flammes et les grenades d'un assaut attendent qu'un ennemi soit à cette distance d'un homme du régiment
  ligne: 4,                   // m : un héros est pris à moins de cette distance de notre première ligne
  cote: 0.5,                  // une caisse « de notre côté » : à mi-chemin du milieu du no man's land et de notre première ligne
  ecart: 5,                   // s entre deux caisses d'une pluie
  relais: 1.2,                // s : un boost de régiment « toute la journée » se refait chaque seconde pour cette durée (comme l'aura du drapeau)
  versLeur: 6,                // m au-delà de leur première ligne : là où foncent les chars fous (comme les chars perdus)
  sel: 1800,                  // le sel des hachages des effets (le tirage du soir a le sien)
};

export const EFFETS_CARTES = {
  // ─── La musette ───
  depot: R6(
    [{ q: 'matin', musette: ['fuseeRouge'] }],
    [{ q: 'matin', musette: ['fuseeRouge', 'fuseeRouge'] }],
    [{ q: 'matin', musette: ['fuseeVerte'] }],
    [{ q: 'matin', musette: ['obus220'] }],
    [{ q: 'matin', musette: ['fuseeVerte'] }, { q: 'midi', musette: ['fuseeVerte'] }],
    [{ q: 'matin', musette: ['obus220'] }, { q: 'midi', musette: ['obus220'] }]),
  roulant: R6(
    [{ q: 'midi', musette: ['barrageRoulant'] }],
    [{ q: 'midi', musette: ['roulant4'] }],
    [{ q: 'midi', musette: ['roulant5'] }],
    [{ q: 'midi', musette: ['roulant155'] }],
    [{ q: 'matin', musette: ['roulant5'] }, { q: 'midi', musette: ['roulant5'] }],
    [{ q: 'matin', musette: ['roulant155'] }, { q: 'midi', musette: ['roulant155'] }]),
  quatreCents: R6(
    [{ q: 'partie', n: 1, musette: ['obus220'] }],
    [{ q: 'partie', n: 1, musette: ['tirLourd'] }],
    [{ q: 'partie', n: 1, musette: ['tirTriple'] }],
    [{ q: 'partie', n: 1, musette: ['obus400'] }],
    [{ q: 'partie', n: 2, musette: ['obus400'] }],
    [{ q: 'partie', n: 3, musette: ['obus400'] }]),
  // ─── Les caprices ───
  bonneEtoile: R6(
    [{ q: 'jour', caisses: { n: 1, cote: CARTES_JEU.cote } }],
    [{ q: 'jour', caisses: { n: 1, cote: CARTES_JEU.cote, monte: 1 } }],
    [{ q: 'jour', caisses: { n: 2, cote: CARTES_JEU.cote, monte: 1 } }],
    [{ q: 'matin', reglage: { cote: CARTES_JEU.cote } }],
    [{ q: 'matin', reglage: { cote: CARTES_JEU.cote, monte: 1 } }],
    [{ q: 'matin', reglage: { cote: CARTES_JEU.cote, monte: 2 } }]),
  heros: R6(
    [{ q: 'matin', tous: 2, heros: { n: 1, duree: H } }],
    [{ q: 'matin', heros: { n: 1, duree: H } }],
    [{ q: 'matin', heros: { n: 1, duree: 3 * H } }],
    [{ q: 'matin', heros: { n: 2, duree: 3 * H } }],
    [{ q: 'matin', heros: { n: 3, duree: 3 * H } }],
    [{ q: 'matin', heros: { n: 3, duree: 3 * H } }, { q: 'midi', heros: { n: 3, duree: 3 * H } }]),
  zeppelin: R6(
    [{ q: 'partie', n: 1, musette: ['capZeppelin'] }],
    [{ q: 'partie', n: 2, musette: ['capZeppelin'] }],
    [{ q: 'matin', tous: 2, musette: ['capZeppelin'] }],
    [{ q: 'matin', musette: ['capZeppelin'] }],
    [{ q: 'matin', musette: ['capZeppelinLent'] }],
    [{ q: 'matin', musette: ['capZeppelinLent'] }, { q: 'midi', musette: ['capZeppelinLent'] }]),
  as: R6(
    [{ q: 'partie', n: 1, musette: ['capAs'] }],
    [{ q: 'partie', n: 2, musette: ['capAs'] }],
    [{ q: 'matin', tous: 2, musette: ['capAs'] }],
    [{ q: 'matin', musette: ['capAs'] }],
    [{ q: 'matin', musette: ['capAs6'] }],
    [{ q: 'matin', musette: ['capAs6'] }, { q: 'midi', musette: ['capAs6'] }]),
  mine: R6(
    [{ q: 'partie', n: 1, musette: ['capMine'] }],
    [{ q: 'partie', n: 2, musette: ['capMine'] }],
    [{ q: 'partie', n: 3, musette: ['capMine'] }],
    [{ q: 'matin', tous: 3, musette: ['capMine'] }],
    [{ q: 'matin', tous: 2, musette: ['capMine'] }],
    [{ q: 'matin', musette: ['capMine'] }]),
  // ─── Les hommes ───
  renforts: R6(
    [{ q: 'soir', hommes: { n: 10, regs: 1 } }],
    [{ q: 'soir', hommes: { n: 15, regs: 1 } }],
    [{ q: 'soir', hommes: { n: 20, regs: 1 } }],
    [{ q: 'soir', hommes: { n: 30, regs: 1 } }],
    [{ q: 'soir', hommes: { n: 40, regs: 1 } }],
    [{ q: 'soir', hommes: { n: 40, regs: 2 } }]),
  clairon: R6(
    [{ q: 'ordre', n: 1, clairon: { duree: H } }],
    [{ q: 'ordre', n: 1, clairon: { duree: 2 * H } }],
    [{ q: 'ordre', n: 1, clairon: { duree: 4 * H } }],
    [{ q: 'ordre', n: 2, clairon: { duree: 4 * H } }],
    [{ q: 'ordre', n: 3, clairon: { duree: 4 * H } }],
    [{ q: 'continu', regs: { vit: 1.5, intrepide: true, jusqua: 1 } }]),
  flammes: R6(
    [{ q: 'assaut', n: 1, flammes: { hommes: 1, duree: H } }],
    [{ q: 'assaut', n: 1, flammes: { hommes: 1, duree: 2 * H } }],
    [{ q: 'assaut', n: 1, flammes: { hommes: 2, duree: H } }],
    [{ q: 'assaut', n: 1, flammes: { hommes: 3, duree: H } }],
    [{ q: 'assaut', n: 2, flammes: { hommes: 2, duree: H } }],
    [{ q: 'assaut', n: TOUT, flammes: { hommes: 3, duree: H } }]),
  grenadiers: R6(
    [{ q: 'assaut', n: 1, grenades: { n: 1, portee: 30 } }],
    [{ q: 'assaut', n: 1, grenades: { n: 2, portee: 30 } }],
    [{ q: 'assaut', n: 1, grenades: { n: 3, portee: 30 } }],
    [{ q: 'assaut', n: 2, grenades: { n: 3, portee: 30 } }],
    [{ q: 'assaut', n: TOUT, grenades: { n: 3, portee: 30 } }],
    [{ q: 'assaut', n: TOUT, grenades: { n: 3, portee: 45 } }]),
  // ─── La percée ───
  ftMatin: R6(
    [{ q: 'matin', tous: 2, chars: { n: 1 } }],
    [{ q: 'matin', chars: { n: 1 } }],
    [{ q: 'matin', chars: { n: 1, blinde: 2 } }],
    [{ q: 'matin', chars: { n: 2 } }],
    [{ q: 'matin', chars: { n: 2, blinde: 2 } }],
    [{ q: 'matin', chars: { n: 3, blinde: 2 } }]),
  moteur: R6(
    [{ q: 'assaut', n: 1, moteur: { vit: 2, duree: H } }],
    [{ q: 'assaut', n: 1, moteur: { vit: 2, duree: 2 * H } }],
    [{ q: 'assaut', n: 1, moteur: { vit: 2, duree: 4 * H } }],
    [{ q: 'assaut', n: 2, moteur: { vit: 2, duree: 4 * H } }],
    [{ q: 'assaut', n: TOUT, moteur: { vit: 2, duree: 4 * H } }],
    [{ q: 'continu', moteur: { vit: 2 } }]),
  crapouillot: R6(
    [{ q: 'matin', musette: ['crapouillot'] }],
    [{ q: 'matin', musette: ['crapouillot', 'crapouillot'] }],
    [{ q: 'matin', musette: ['crapouillot'] }, { q: 'midi', musette: ['crapouillot'] }],
    [{ q: 'matin', musette: ['crapouillot', 'crapouillot'] }, { q: 'midi', musette: ['crapouillot', 'crapouillot'] }],
    [{ q: 'matin', musette: ['crapouillot', 'crapouillot', 'crapouillot'] }, { q: 'midi', musette: ['crapouillot', 'crapouillot', 'crapouillot'] }],
    [{ q: 'matin', musette: ['crapouillot', 'crapouillot', 'crapouillot'] }, { q: 'midi', musette: ['crapouillot', 'crapouillot', 'crapouillot'] }, { q: 'soir', musette: ['crapouillot', 'crapouillot', 'crapouillot'] }]),
  nidMatin: R6(
    [{ q: 'matin', tous: 2, musette: ['hotchkiss'] }],
    [{ q: 'matin', musette: ['hotchkiss'] }],
    [{ q: 'matin', musette: ['hotchkiss'] }, { q: 'midi', musette: ['hotchkiss'] }],
    [{ q: 'matin', musette: ['hotchkiss', 'hotchkiss'] }],
    [{ q: 'matin', musette: ['hotchkiss', 'hotchkiss'] }, { q: 'midi', musette: ['hotchkiss'] }],
    [{ q: 'matin', musette: ['hotchkiss', 'hotchkiss', 'hotchkiss'] }, { q: 'midi', musette: ['hotchkiss'] }]),
  escadrille: R6(
    [{ q: 'partie', n: 1, avions: 1 }],
    [{ q: 'partie', n: 2, avions: 1 }],
    [{ q: 'partie', n: 2, avions: 1 }, { q: 'matin', flotte: { repare: TOUT } }],
    [{ q: 'partie', n: 2, avions: 1 }, { q: 'matin', flotte: { letal: 2 } }],
    [{ q: 'partie', n: 3, avions: 1 }, { q: 'matin', flotte: { letal: 2 } }],
    [{ q: 'partie', n: 4, avions: 1 }, { q: 'matin', flotte: { letal: 2, repare: TOUT } }]),
  // ─── La main : l'homme qu'on incarne (le Revenant d'une carte n'a que ce que dit la carte : `e` retire le reste de l'objet) ───
  revenant: R6(
    [{ q: 'personne', n: 1, personne: { o: 'revenant', duree: 2 * H, e: { vit: 1, sur: false, frais: false } } }],
    [{ q: 'personne', n: 2, personne: { o: 'revenant', duree: 2 * H, e: { tir: 1, vit: 1, sur: false, infini: false, frais: false } } }],
    [{ q: 'personne', tous: 2, personne: { o: 'revenant', duree: 2 * H, e: { tir: 1, vit: 1, sur: false, infini: false, frais: false } } }],
    [{ q: 'personne', personne: { o: 'revenant', duree: 2 * H, e: { tir: 1, vit: 1, sur: false, infini: false, frais: false } } }],
    [{ q: 'personne', personne: { o: 'revenant', duree: 4 * H, e: { tir: 1, vit: 1, sur: false, infini: false, frais: false } } }],
    [{ q: 'personne', personne: { o: 'revenant', duree: 4 * H, e: { tir: 1, sur: false, infini: false } } }]),
  chauchat: R6(
    [{ q: 'personne', personne: { o: 'chauchat', duree: H } }],
    [{ q: 'personne', personne: { o: 'chauchat', duree: 2 * H } }],
    [{ q: 'personne', personne: { o: 'chauchat', duree: 4 * H } }],
    [{ q: 'personne', personne: { o: 'chauchat' } }],
    [{ q: 'personne', personne: { o: 'chauchat', e: { sur: true } } }],
    [{ q: 'personne', personne: { o: 'chauchat', e: { sur: true, frais: true } } }]),
  tromblon: R6(
    [{ q: 'personne', personne: { o: 'vb', duree: H } }],
    [{ q: 'personne', personne: { o: 'vb', duree: 2 * H } }],
    [{ q: 'personne', personne: { o: 'vb', duree: 4 * H } }],
    [{ q: 'personne', personne: { o: 'vb' } }],
    [{ q: 'personne', personne: { o: 'vb', autres: 1 } }],
    [{ q: 'personne', personne: { o: 'vb', autres: 2 } }]),
  lunette: R6(
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: 10 } } }],
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: 20 } } }],
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: 40 } } }],
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: 60 } } }],
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: 100 } } }],
    [{ q: 'personne', personne: { o: 'lunette', e: { coups: null } } }]),
  canonnier: R6(
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 6 } } }],
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 12 } } }],
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 24 } } }],
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 12, obus: '155' } } }],
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 24, obus: '155' } } }],
    [{ q: 'personne', personne: { o: 'canonnier', e: { coups: 12, obus: '220' } } }]),
  // ─── Les maudites ───
  artilleursIvres: R6(
    [{ q: 'matin', musette: ['fuseeVerte', 'fuseeVerte'] }, { q: 'jour', tirCourt: {} }],
    [{ q: 'matin', musette: ['fuseeVerte', 'fuseeVerte', 'fuseeRouge'] }, { q: 'jour', tirCourt: {} }],
    [{ q: 'matin', musette: ['fuseeVerte', 'fuseeVerte', 'fuseeVerte'] }, { q: 'jour', tirCourt: {} }],
    [{ q: 'matin', musette: ['obus220', 'obus220'] }, { q: 'jour', tirCourt: {} }],
    [{ q: 'matin', musette: ['obus220', 'obus220', 'obus220'] }, { q: 'jour', tirCourt: {} }],
    [{ q: 'matin', musette: ['obus220', 'obus220', 'obus220'] }, { q: 'jour', tirCourt: { surEux: 0.5 } }]),
  ventQuiTourne: R6(
    [{ q: 'partie', n: 1, musette: ['capGaz'] }],
    [{ q: 'matin', tous: 2, musette: ['capGaz'] }],
    [{ q: 'matin', musette: ['capGaz'] }],
    [{ q: 'matin', musette: ['capGazLarge'] }],
    [{ q: 'matin', musette: ['capGaz'] }, { q: 'midi', musette: ['capGaz'] }],
    [{ q: 'matin', musette: ['capGaz'] }, { q: 'midi', musette: ['capGaz'] }]),      // (le vent qu'on voit avant de lâcher : l'écran, S2)
  chargeFolle: R6(
    [{ q: 'continu', regs: { intrepide: true, jusqua: 0.25 } }, { q: 'jour', absurde: {} }],
    [{ q: 'continu', regs: { intrepide: true, jusqua: 0.5 } }, { q: 'jour', absurde: {} }],
    [{ q: 'continu', regs: { intrepide: true, jusqua: 1 } }, { q: 'jour', absurde: {} }],
    [{ q: 'continu', regs: { intrepide: true, jusqua: 1 } }, { q: 'jour', absurde: { clairon: true } }],
    [{ q: 'continu', regs: { intrepide: true, jusqua: 1 } }, { q: 'jour', absurde: { clairon: true, flammes: 2 } }],
    [{ q: 'continu', regs: { intrepide: true, jusqua: 1 } }, { q: 'jour', tous: 2, absurde: { clairon: true, flammes: 2 } }]),
  charsFous: R6(
    [{ q: 'matin', tous: 2, chars: { n: 1, fous: true } }],
    [{ q: 'matin', chars: { n: 1, fous: true } }],
    [{ q: 'matin', chars: { n: 1, blinde: 2, fous: true } }],
    [{ q: 'matin', chars: { n: 2, fous: true } }],
    [{ q: 'matin', chars: { n: 2, blinde: 2, fous: true } }],
    [{ q: 'matin', chars: { n: 3, blinde: 2, fous: true } }]),
  obusDeTous: R6(
    [{ q: 'matin', musette: ['obus220'] }, { q: 'jour', perdus: { duree: H } }],
    [{ q: 'matin', musette: ['obus220', 'fuseeRouge'] }, { q: 'jour', perdus: { duree: H } }],
    [{ q: 'matin', musette: ['obus220', 'obus220'] }, { q: 'jour', perdus: { duree: H } }],
    [{ q: 'matin', musette: ['obus220'] }, { q: 'midi', musette: ['obus220'] }, { q: 'jour', perdus: { duree: H } }],
    [{ q: 'matin', musette: ['obus220', 'obus220'] }, { q: 'midi', musette: ['obus220', 'obus220'] }, { q: 'jour', perdus: { duree: H } }],
    [{ q: 'matin', musette: ['obus220', 'obus220'] }, { q: 'midi', musette: ['obus220', 'obus220'] }, { q: 'jour', perdus: { duree: H / 2 } }]),
  foireCaisses: R6(
    [{ q: 'jour', tous: 2, caisses: { n: 5 } }],
    [{ q: 'jour', caisses: { n: 5 } }],
    [{ q: 'jour', caisses: { n: 5, cote: 0.2 } }],      // (« nos coureurs partent les premiers » : les caisses tombent un peu de notre côté)
    [{ q: 'jour', caisses: { n: 5, monte: 1 } }],
    [{ q: 'jour', caisses: { n: 5 } }, { q: 'jour', caisses: { n: 5 } }],
    [{ q: 'jour', caisses: { n: 5, monte: 1 } }, { q: 'jour', caisses: { n: 5, monte: 1 } }]),
};
