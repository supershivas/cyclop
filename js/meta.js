/* La progression d'une campagne à l'autre, dans l'édition itch (Jérôme, 24 nov. ; lot 5, 30 nov.) : les galons ouverts (une difficulté qui
   monte : finir une campagne au galon n ouvre le n+1) et les cartes débloquées pour de bon (une par campagne finie). Logique pure ; la donnée
   vit dans `cyclopeen-itch:meta` (js/lib/save.js), hors de la partie et de la campagne. `apresCampagne` est idempotente (une campagne déjà
   comptée ne compte pas deux fois). */
import { hash2 } from './lib/rng.js?v=0.176.11';
import { GALONS, CARTES_A_DEBLOQUER, LONGUEUR_DEFAUT } from './data/campagne-arbre.js?v=0.176.11';

export const CLE_META = 'meta';
export const VERSION_META = 1;

export const metaDeDepart = () => ({ v: VERSION_META, galon: 0, finies: 0, comptees: [], debloquees: [] });
// le plus haut galon qu'on peut choisir
export const galonOuvert = m => Math.min(GALONS.length - 1, m?.galon ?? 0);
// la première campagne est courte d'office (Jérôme, 30 nov.)
export const longueursOuvertes = m => ((m?.comptees?.length ?? 0) ? ['courte', 'longue'] : [LONGUEUR_DEFAUT]);

/* Après une campagne close (`terminee` ou `effondree`) : rend { meta, galon, carte } (ce qui vient de s'ouvrir, ou null) */
export function apresCampagne(m, c) {
  m = m ?? metaDeDepart();
  if (c.statut === 'en cours' || m.comptees.includes(c.id)) return { meta: m, galon: null, carte: null };
  const finie = c.statut === 'terminee';
  const galon = finie && c.galon >= m.galon && c.galon + 1 < GALONS.length ? c.galon + 1 : null;
  const reste = CARTES_A_DEBLOQUER.filter(id => !m.debloquees.includes(id));
  const carte = finie && reste.length ? reste[Math.floor(hash2(c.graine | 0, 7, 501) * reste.length)] : null;
  return {
    meta: { ...m, galon: galon ?? m.galon, finies: m.finies + (finie ? 1 : 0), comptees: [...m.comptees, c.id], debloquees: carte ? [...m.debloquees, carte] : m.debloquees },
    galon, carte,
  };
}
