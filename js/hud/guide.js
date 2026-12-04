/* Le premier jour guidé (Jérôme, 24 nov. ; ROADMAP, lot 4 ; data/guide.js) : une consigne d'une ligne en bas de l'écran, au moment où elle sert : choisir un régiment, le
   faire marcher, viser un barrage, entrer dans un homme. Elle s'efface seule après `GUIDE.duree` s ou dès qu'elle est remplie (la suivante vient), et se coupe d'un bouton
   ou dans les réglages (`prefs.guide`). Seulement le premier jour de la première partie : finie (ou le premier jour passé), `prefs.guideVu` la retire pour de bon.
   Le dessin seulement : rien n'écrit dans la bataille ; `maj()` est appelé par `majHud` (main.js). `ctx` : { $, bataille, prefs, sauver, suivi, choisis(), actif }. */
import { GUIDE } from '../data/guide.js?v=0.176.11';
import { t } from '../textes.js?v=0.176.11';

const NOUS = 0;
export function creerGuide({ $, bataille, prefs, sauver, suivi, choisis, actif }) {
  const p = $('guide'), texte = $('guide-texte'), reglage = $('guide-actif');
  let i = 0, depuis = 0, vu = false, minuteur = 0, entre = false;      // `entre` : on est déjà entré dans un homme ou un engin
  reglage.closest('label').hidden = !actif;
  reglage.checked = prefs.guide !== false;
  reglage.onchange = () => { prefs.guide = reglage.checked; sauver(); maj(); };
  $('guide-couper').onclick = () => { prefs.guide = false; reglage.checked = false; sauver(); maj(); };

  // ce que chaque consigne attend
  const faite = (nom, B) => {
    const e = B.etat;
    if (nom === 'choisi') return choisis().size > 0;
    if (nom === 'marche') return e.regiments.some(r => r.camp === NOUS && r.effectif && (Math.abs(r.ordre.y - r.depart.y) > 1 || Math.abs(r.ordre.x - r.depart.x) > 1));
    if (nom === 'barrage') return e.barrages.some(b => b.camp === NOUS) || Object.values(e.batteries ?? {}).some(v => v > e.temps);
    return entre;
  };
  function cacher() { p.hidden = true; clearTimeout(minuteur); }
  function maj() {
    const B = bataille();
    if (!actif || !B || prefs.guide === false || prefs.guideVu) return cacher();
    const e = B.etat;
    if (e.jour > 1) { prefs.guideVu = true; sauver(); return cacher(); }      // le premier jour est passé : on ne guide plus
    if (suivi.actif) entre = true;
    if (e.phase !== 'jour' || suivi.actif || document.querySelector('dialog[open]')) return cacher();
    while (i < GUIDE.consignes.length && faite(GUIDE.consignes[i].fait, B)) { i++; depuis = 0; vu = false; }
    if (i >= GUIDE.consignes.length) { prefs.guideVu = true; sauver(); return cacher(); }
    if (!vu) { vu = true; depuis = performance.now(); clearTimeout(minuteur); minuteur = setTimeout(cacher, GUIDE.duree * 1000); texte.textContent = t(GUIDE.consignes[i].texte); }
    if (performance.now() - depuis < GUIDE.duree * 1000) p.hidden = false;
  }
  if (actif) setInterval(maj, 500);      // (majHud ne passe pas pendant une vue à la personne : on y est entré sans qu'il le voie)
  return { maj };
}
