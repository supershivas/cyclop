// Les effets des cartes du soir, ce que chaque carte fait en jeu (Jérôme, 24-29 nov. ; ROADMAP, lot 1a ; la règle : js/cartes-effets.js ; le texte de chaque
// rareté : data/cartes.js). Lot 1a : la famille de la musette. Une carte sans entrée ici n'a pas encore d'effet (les autres familles viennent ensuite).
//
// Un effet : { quand, objets }
//   quand  : 'matin' (au début de chaque journée), 'midi' (à la mi-journée), 'matinMidi' (les deux), ou { partie: n } (une fois par partie, n fois :
//            le matin des n premiers jours ; « quand on veut » = dans la musette, qui garde l'objet jusqu'à ce qu'on le tire)
//   objets : les objets de la musette donnés à chaque fois (ids de OBJET, data/largages.js ; les variantes des cartes y sont aussi, jamais tirées des caisses)
export const CARTES_EFFETS = {
  milieuJour: 0.5,      // la part de la journée où tombe « midi » (la journée dure `R.jour.duree`, 6 h → 18 h)
};

const E = (...liste) => Object.fromEntries(['commun', 'peuCommun', 'rare', 'epique', 'legendaire', 'relique'].map((r, k) => [r, liste[k]]));
const matin = (...objets) => ({ quand: 'matin', objets });
const midi = (...objets) => ({ quand: 'midi', objets });
const deuxFois = (...objets) => ({ quand: 'matinMidi', objets });
const partie = (n, ...objets) => ({ quand: { partie: n }, objets });

export const EFFETS = {
  depot: E(matin('fuseeRouge'), matin('fuseeRouge', 'fuseeRouge'), matin('fuseeVerte'), matin('obus220'), deuxFois('fuseeVerte'), deuxFois('obus220')),
  roulant: E(midi('barrageRoulant'), midi('roulant4'), midi('roulant5'), midi('roulant5lourd'), deuxFois('roulant5'), deuxFois('roulant5lourd')),
  quatreCents: E(partie(1, 'obus220'), partie(1, 'tirLourd'), partie(1, 'trois220'), partie(1, 'obus400'), partie(2, 'obus400'), partie(3, 'obus400')),
};
