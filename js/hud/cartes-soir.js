/* Le soir de l'édition itch : les cartes du soir (Jérôme, 24-26 nov. ; ROADMAP, lot 1, S2 ; maquette : sujet « Les cartes du soir » du labo, le paquet-sachet et l'étiquette retenus).
   Trois paquets (trois familles) ; on en déchire un, ses 3 à 5 cartes sortent de face, on en garde une, « Continuer la bataille » lance la nuit. Le dessin est celui du labo
   (js/labo-cartes-soir.js : `booster`, `carte`, `deroulerOuverture`) ; la règle est celle de cartes.js (`offrirCartes`, `ouvrirPaquet`, `garderCarte`), qui dit ses refus.
   Reprise : une partie relue le soir retrouve son offre (`etat.cartes.offre`) ; un paquet déjà ouvert se rejoue d'un clic, une carte déjà gardée se montre avec « Continuer ».
   `ctx` : { $, bataille, passer, sauvegarder, dire, bruit (un son de l'interface : 'papier', 'dechire') }. Même forme que la soirée (`montrer`, `fermer`) : nuit.js choisit l'écran du soir selon l'édition. */
import { el, bouton, info } from './papier-nuit.js?v=0.188.1';
import { booster, carte, brancherBulles, deroulerOuverture, miseEnScene, alea, typographier, CSS_CARTES } from '../labo-cartes-soir.js?v=0.188.1';
import { offrirCartes, ouvrirPaquet, garderCarte } from '../cartes.js?v=0.188.1';
import { CARTES, FAMILLES_CARTES, PAQUETS } from '../data/cartes.js?v=0.188.1';
import { RARETES } from '../data/largages.js?v=0.188.1';
import { t } from '../textes.js?v=0.188.1';
import { PALETTE as P } from '../palette.js?v=0.188.1';

export function creerCartesSoir(ctx) {
  const { $, bataille, passer, sauvegarder, dire, bruit = () => {} } = ctx, p = $('cartes-soir');
  let jeton = 0, garde_ = null;      // chaque ouverture de l'écran (ou départ de l'écran) arrête les animations de la précédente

  function montrer() {
    const B = bataille(), e = B.etat, K = e.cartes, vivant = (ce => () => ce === jeton)(++jeton);
    const racine = el('div', 'cs cs-soir'), titre = el('h3', '', t('soir.titre', { jour: e.jour })), sous = el('p', 'cs-sous', ''), scene = el('div', 'cs-soir-scene'), dit = el('p', 'cs-legende', ' ');
    const cta = bouton('bouton ps-action', t('soir.continuer')); cta.id = 'cartes-soir-action';
    const bas = el('footer', 'ps-bas cs-soir-bas', dit, cta);
    racine.append(el('style', '', CSS_CARTES + CSS_SOIR), titre, sous, scene, bas);
    p.replaceChildren(racine); brancherBulles(racine); p.hidden = false;
    // la typographie sur tout ce qui s'écrit ici (les titres, les légendes, le bouton, les cartes) : la règle des bulles du jeu, un nombre tenu à son unité
    if (garde_) garde_.disconnect();
    typographier(racine); garde_ = new MutationObserver(() => typographier(racine)); garde_.observe(racine, { childList: true, subtree: true, characterData: true });

    const continuer = (texte, aide, faire) => { cta.textContent = texte; cta.disabled = !faire; cta.onclick = faire; info(cta, aide); };
    const garde = (id, rarete) => {      // la carte est tenue : on la montre, la nuit peut commencer
      sous.textContent = t('soir.gardee', { nom: CARTES[id].nom });
      scene.replaceChildren(el('div', 'cs-soir-gardee', carte(id, rarete, 'c')));
      dit.textContent = ' ';
      continuer(t('soir.continuer'), t('soir.continuer.info'), () => passer());
    };

    // le papier de ce soir : rien à tirer (sans cartes dans la partie, ou plus aucune famille)
    const deja = K?.histo.find(h => h[0] === e.jour);
    if (!K) { sous.textContent = t('soir.sans'); continuer(t('soir.continuer'), t('soir.continuer.info'), () => passer()); return; }
    if (deja) return garde(deja[1], deja[2]);
    const { offre } = offrirCartes(e);
    if (!offre.paquets.length) { sous.textContent = t('soir.vide'); continuer(t('soir.continuer'), t('soir.continuer.info'), () => passer()); return; }

    continuer(t('soir.choisir'), t('soir.choisir.info'), null);
    const ouvrir = (i, rejoue) => {
      const r = rejoue ? { ok: true, paquet: offre.paquets[i] } : ouvrirPaquet(e, i);
      if (!r.ok) return dire(r);
      if (!rejoue) sauvegarder();
      const table = el('div', 'bo-table');
      scene.replaceChildren(table); sous.textContent = t('soir.ouvert'); dit.textContent = ' ';
      const b = deroulerOuverture(table, r.paquet, { u: alea((e.graine | 0) + e.jour * 7919 + i), graine: e.jour * 31 + i + 5, vivant, bruit, surChoix: (faces, cartes, disperser) => {
        sous.textContent = t('soir.garder'); dit.textContent = t('soir.garder.dit');
        let fait = false;
        faces.forEach((f, k) => {
          delete f.dataset.fige; f.style.cursor = 'pointer'; f.tabIndex = 0; f.setAttribute('role', 'button');
          // le clic est définitif (Jérôme, 4 déc.) : la carte est gardée, tout le reste s'éparpille hors de l'écran, elle se pose au milieu
          const choisir = () => {
            if (fait) return;
            const c = cartes[k], g = garderCarte(e, c.i);
            if (!g.ok) return dire(g);
            fait = true; sauvegarder();
            sous.textContent = t('soir.gardee', { nom: CARTES[c.id].nom });
            dit.textContent = t('soir.choisie', { nom: CARTES[c.id].nom, rarete: RARETES[c.t].nom });
            continuer(t('soir.continuer'), t('soir.continuer.info'), () => passer());
            disperser(k);
          };
          f.onclick = ev => { if (!ev.target.closest('.cs-terme')) choisir(); };
          f.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choisir(); } };
        });
      } });
      b.click();      // le clic sur le paquet a déjà eu lieu : la déchirure part tout de suite
    };
    if (offre.ouvert >= 0) { sous.textContent = t('soir.ouvert'); ouvrir(offre.ouvert, true); return; }

    // trois paquets à choisir
    sous.textContent = t('soir.choisir.sous');
    const rang = el('div', 'cs-rang cs-soir-rang');
    offre.paquets.forEach((q, i) => {
      const b = booster(q, { nb: true, graine: e.jour * 17 + i });
      info(b, `# ${FAMILLES_CARTES[q.famille].nom}\n${t('soir.paquet.nature')} | **${PAQUETS[q.rarete].nom}**\n${t('soir.paquet.dit')} | ${FAMILLES_CARTES[q.famille].dit}`);
      b.onclick = () => ouvrir(i, false);
      rang.append(b);
    });
    scene.replaceChildren(rang);
    miseEnScene([...rang.children], { bruit });      // (ils tombent sur la table, puis flottent au-dessus du halo de leur rareté)
  }
  const fermer = () => { garde_?.disconnect(); garde_ = null; jeton++; p.hidden = true; p.replaceChildren(); };
  return { montrer, fermer };
}

// La mise en page du soir (la feuille des cartes vient du labo : CSS_CARTES) : le papier du jeu, le pied avec « Continuer la bataille ».
const CSS_SOIR = `
.cs-soir{min-height:min(620px,80vh);display:flex;flex-direction:column}
.cs-soir-scene{flex:1;display:flex;align-items:center;justify-content:center;min-height:380px;overflow:hidden}
.cs-soir-scene .bo-table{width:100%}
.cs-soir-rang{gap:48px;margin:0}
.cs-soir .bo{background:none;border:0;box-shadow:none;padding:0;min-height:0}
.cs-soir .bo:hover,.cs-soir .bo:focus-visible{background:none}
.cs-soir .cs-carte{box-shadow:none}
.cs-soir .bo .cs-nom,.cs-soir .bo .cs-nb{color:${P.o}}
.cs-soir-gardee{transform:scale(1.15)}
.cs-soir-bas{display:flex;justify-content:space-between;align-items:center;gap:16px;border-top:1px solid currentColor;padding-top:12px}
.cs-soir-bas .cs-legende{margin:0;text-align:left}
.cs-soir-bas .bouton{min-height:44px}
.cs-soir-bas .bouton.ps-action{min-width:16rem;background:#7a0f1c;color:${P.o};border-color:${P.t};font-weight:bold}
.cs-soir-bas .bouton.ps-action:hover{background:#9b1426}
.cs-soir-bas .bouton.ps-action:disabled{background:none;color:${P.o};opacity:.45;font-weight:normal}
`;
