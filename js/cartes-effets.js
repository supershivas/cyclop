/* Les effets des cartes du soir en jeu (Jérôme, 24-29 nov. ; ROADMAP, lot 1a ; docs/domaines/bataille.md, « Les cartes du soir »). Les données : data/cartes-effets.js.
   Lot 1a : la musette. Une carte tenue donne des objets à viser à des heures fixes de la journée (`avancerCartes`, un appel par pas de la bataille, avant la foule) ;
   la musette (largages.js) les garde, on les tire avec les touches 7, 8, 9. Aucun tirage du générateur : les effets de la musette ne tirent rien.

   L'état vit dans `etat.cartes` : `vu` (id → la dernière demi-journée jouée, `jour × 2 + 0 (matin) ou 1 (midi)` : une partie relue ne redonne rien), `dons` (id → les fois
   où une carte « par partie » a joué). Une musette pleine perd l'objet, et le dit : l'événement `carte-effet` porte `perdus`. */
import { EFFETS, CARTES_EFFETS as C } from './data/cartes-effets.js?v=0.170.8';
import { LARGAGE } from './data/largages.js?v=0.170.8';

const NOUS = 0;
const CRENEAUX = { matin: [0], midi: [1], matinMidi: [0, 1] };

// Les demi-journées où l'effet joue
const creneaux = quand => typeof quand === 'string' ? CRENEAUX[quand] : [0];

/* Les cartes tenues ont-elles quelque chose à donner maintenant ? Donne les objets dans la musette de NOS lignes. Rend les événements écrits. */
export function avancerCartes(B) {
  const { etat, R } = B, K = etat.cartes, LG = etat.largages;
  if (!K || !LG || etat.phase !== 'jour') return;
  const t = etat.tickJour / 30, ouvert = [true, t >= R.jour.duree * C.milieuJour];      // le matin est ouvert dès le premier pas, midi à la mi-journée
  for (const [id, rarete] of Object.entries(K.tenues)) {
    const eff = EFFETS[id]?.[rarete]; if (!eff) continue;
    for (const c of creneaux(eff.quand)) {
      const cle = etat.jour * 2 + c;
      if (!ouvert[c] || cle <= (K.vu[id] ?? -1)) continue;
      K.vu[id] = cle;
      if (typeof eff.quand === 'object') { if ((K.dons[id] ?? 0) >= eff.quand.partie) continue; K.dons[id] = (K.dons[id] ?? 0) + 1; }
      const donnes = []; let perdus = 0;
      for (const o of eff.objets) {
        if (LG.musette[NOUS].length < LARGAGE.musette) { LG.musette[NOUS].push(o); donnes.push(o); } else perdus++;
      }
      B.evenements.push({ type: 'carte-effet', camp: NOUS, carte: id, rarete, objets: donnes, perdus });
    }
  }
}
