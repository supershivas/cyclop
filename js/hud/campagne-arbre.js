/* La campagne en arbre, à l'écran (édition itch, lot 5 ; Jérôme, 30 nov.). Trois papiers posés sur le champ (`#arbre`, la forme du papier de
   campagne) : le départ (le boss annoncé, la longueur, le galon, une doctrine parmi trois), l'arbre entre deux parties (les secteurs reliés au
   dernier : terrain, mission, durée, récompense ; le reste caché jusqu'au premier matin), la fin. Au premier matin, l'ordre de mission dit ce
   qui était caché (`#ordre-revele`). La règle est dans campagne-arbre.js et meta.js ; ce module ne fait que montrer et brancher.
   ctx : { $, store, R, edition, lancer, nouvelleBataille, confirmer, montrerTitre, toast, DEBUG }. main.js l'appelle à deux endroits :
   `titre()` (l'écran titre) et `fin(B)` (la fin d'une bataille : vrai si c'est une partie de campagne en arbre). */
import { el, bouton, info } from './papier-nuit.js?v=0.176.12';
import { t } from '../textes.js?v=0.176.12';
import {
  CLE_ARBRE, tirage, nouvelleCampagneArbre, arbre, noeudDe, terrainDe, partieDe, choix, choisir, cloturerPartieDansLeStore,
} from '../campagne-arbre.js?v=0.176.12';
import { CLE_META, metaDeDepart, galonOuvert, longueursOuvertes, apresCampagne } from '../meta.js?v=0.176.12';
import { LONGUEURS, GALONS, DOCTRINES } from '../data/campagne-arbre.js?v=0.176.12';
import { CARTES } from '../data/cartes.js?v=0.176.12';
import { RARETES } from '../data/largages.js?v=0.176.12';

const rareteNom = r => RARETES[r]?.nom.toLowerCase() ?? r;
const carteNom = id => CARTES[id]?.nom ?? id;

export function creerCampagneArbre(ctx) {
  const { $, store, R, edition, lancer, nouvelleBataille, confirmer, montrerTitre, toast, DEBUG } = ctx;
  const racine = $('arbre'), revele = $('ordre-revele');
  const lire = () => { const c = store.load(CLE_ARBRE); return c?.statut === 'en cours' ? c : null; };
  const meta = () => store.load(CLE_META) ?? metaDeDepart();
  $('dialogue-ordre').addEventListener('close', () => { revele.hidden = true; revele.replaceChildren(); });

  function cacher() { racine.hidden = true; racine.replaceChildren(); }
  // le papier se pose seul sur le champ : le HUD de la partie finie et le bandeau d'un objet parachuté se cachent (jouer() rend le HUD)
  function poser(...kids) {
    $('hud').hidden = true; $('objet-bandeau').hidden = true;
    racine.replaceChildren(...kids.filter(Boolean)); racine.hidden = false; racine.scrollTop = 0;
  }
  const titre2 = s => el('h2', '', s);
  const rangee = (cls, ...kids) => el('div', `ar-rangee ${cls}`, ...kids);
  // une tuile à choisir (une seule de son groupe est pressée)
  function tuile(groupe, valeur, presse, ...kids) {
    const b = bouton(`bouton ar-tuile`, ...kids); b.dataset.groupe = groupe; b.dataset.valeur = valeur; b.setAttribute('aria-pressed', String(presse));
    return b;
  }
  function presser(groupe, valeur) { for (const b of racine.querySelectorAll(`[data-groupe="${groupe}"]`)) b.setAttribute('aria-pressed', String(b.dataset.valeur === String(valeur))); }

  /* Le départ : le boss annoncé (la graine le tire, on le voit), la longueur, le galon, la doctrine */
  function ouvrirDepart(graine) {
    const T = tirage(graine), M = meta(), longueurs = longueursOuvertes(M), sel = { longueur: longueurs[0], galon: galonOuvert(M), doctrine: T.doctrines[0] };
    const boss = el('div', 'ar-boss', el('span', 'ar-icone', '☠'), el('b', '', t(`arbre.boss.${T.boss}`)), el('span', 'discret', t(`arbre.boss.${T.boss}.court`)));
    const longueur = rangee('', ...Object.keys(LONGUEURS).map(l => {
      const b = tuile('longueur', l, l === sel.longueur, el('b', '', t(`arbre.longueur.${l}`)));
      if (!longueurs.includes(l)) { b.disabled = true; info(b, `# ${t(`arbre.longueur.${l}`)}\n${t('arbre.longueur.ferme')}`); }
      b.onclick = () => { sel.longueur = l; presser('longueur', l); };
      return b;
    }));
    const galons = rangee('', ...GALONS.slice(0, galonOuvert(M) + 1).map((g, n) => {
      const b = tuile('galon', n, n === sel.galon, el('b', '', t('arbre.galon.nom', { n })), el('span', 'discret', t(`arbre.galon.${n}`)));
      info(b, t('arbre.galon.info', { n })); b.onclick = () => { sel.galon = n; presser('galon', n); };
      return b;
    }));
    const doctrines = rangee('', ...T.doctrines.map(d => {
      const D = DOCTRINES[d], nom = t(`arbre.doctrine.${d}`);
      const b = tuile('doctrine', d, d === sel.doctrine, el('b', '', nom), el('span', '', `+ ${carteNom(D.carte)}`), el('span', 'discret', `− ${t(`arbre.doctrine.${d}.cout`)}`));
      info(b, t('arbre.doctrine.info', { nom, carte: carteNom(D.carte), cout: t(`arbre.doctrine.${d}.cout`) })); b.onclick = () => { sel.doctrine = d; presser('doctrine', d); };
      return b;
    }));
    const partir = bouton('bouton ar-action', t('arbre.partir')); partir.id = 'arbre-partir'; info(partir, t('arbre.partir.info'));
    partir.onclick = () => {
      const r = nouvelleCampagneArbre({ graine, ...sel, debloquees: meta().debloquees });
      if (r.refus) return toast(r.refus, 'refus');
      store.save(CLE_ARBRE, r.campagne); store.clear('partie');
      cacher(); jouerPartie(r.campagne);
    };
    const retour = bouton('bouton', t('arbre.retour')); retour.onclick = () => { cacher(); montrerTitre(); };
    poser(titre2(t('arbre.depart.titre')),
      el('h4', 'ar-sous', t('arbre.boss')), boss,
      el('h4', 'ar-sous', t('arbre.longueur')), longueur,
      el('h4', 'ar-sous', t('arbre.galon')), galons,
      el('h4', 'ar-sous', t('arbre.doctrine')), doctrines,
      el('footer', 'ar-bas', retour, partir));
    partir.focus();
  }

  /* Lance la partie au bout du chemin, puis dit au premier matin ce qui était caché */
  async function jouerPartie(c) {
    const p = partieDe(c);
    if (!p) return montrerTitre();
    function* etapes() {
      yield [0.1, 'Le terrain et les régiments'];
      const b = nouvelleBataille(p.graine, R, { ...p.opts, camp: true, cartes: edition.cartes });
      yield [0.9, 'La mise en place'];
      return b;
    }
    revele.hidden = true;
    await lancer(t('arbre.etage', { n: p.n }), etapes());
    const n = p.noeud, A = arbre(c), lignes = [];
    if (p.n === 1) lignes.push(t('arbre.revele.general', { nom: A.general.nom }));
    if (n.nouvelle) lignes.push(t('arbre.revele.nouvelle', { nom: t(`arbre.meca.${n.nouvelle}`) }));
    if (n.elite) lignes.push(t('arbre.revele.elite', { nom: t(`arbre.elite.${n.elite}`) }));
    if (n.etrange) lignes.push(t('arbre.revele.etrange', { nom: t(`arbre.etrange.${n.etrange}`) }));
    if (p.contre) lignes.push(t('arbre.revele.contre', { nom: t(`arbre.contre.${p.contre}`) }));
    lignes.push(t('arbre.revele.particularite', { nom: t(`arbre.part.${n.particularite}`) }));
    revele.replaceChildren(...lignes.map(l => el('span', 'ar-revele', l)));
    revele.hidden = false;
  }

  // une tuile de l'arbre : la mission, les jours, la récompense ; le nom du terrain si on peut le choisir ou si on y est passé
  function noeudTuile(c, n, etat) {
    const T = etat !== 'loin' ? terrainDe(n) : null, R = RARETES[n.recompense];
    const kids = [
      el('b', '', T ? T.nom : n.boss ? t(`arbre.boss.${n.boss}`) : t('arbre.cache')),
      el('span', '', `${t(`arbre.mission.${n.mission}`)} · ${t('arbre.jours', { n: n.jours })}`),
      el('span', 'ar-recompense', '◆ ', rareteNom(n.recompense)),
    ];
    const b = etat === 'choix' ? bouton('bouton ar-noeud', ...kids) : el('div', 'ar-noeud', ...kids);
    b.classList.add(`ar-${etat}`); b.dataset.noeud = n.id;
    b.querySelector('.ar-recompense').style.color = R?.couleur ?? '';
    if (etat === 'choix') info(b, t('arbre.partir.vers.info', { nom: T.nom, mission: t(`arbre.mission.${n.mission}`), jours: t('arbre.jours', { n: n.jours }), rarete: rareteNom(n.recompense) }));
    return b;
  }

  /* L'arbre entre deux parties : les étages de gauche à droite, le chemin pris, les secteurs reliés au dernier à choisir */
  function ouvrirArbre(c) {
    const A = arbre(c), l = choix(c), faits = new Set(c.chemin), libres = new Set(l.map(n => n.id)), derniere = c.parties.at(-1);
    const plan = el('div', 'ar-plan'), traits = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    traits.setAttribute('class', 'ar-traits'); traits.setAttribute('aria-hidden', 'true');
    let choisi = null;
    const partir = bouton('bouton ar-action', t('arbre.choisir')); partir.id = 'arbre-partir'; partir.disabled = true;
    A.etages.forEach((E, k) => plan.append(el('div', 'ar-etage', el('small', '', t('arbre.etage', { n: k + 1 })), ...E.map(n => {
      const etat = faits.has(n.id) ? 'fait' : libres.has(n.id) ? 'choix' : 'loin', b = noeudTuile(c, n, etat);
      if (etat === 'choix') b.onclick = () => {
        choisi = n.id; for (const x of plan.querySelectorAll('.ar-choix')) x.setAttribute('aria-pressed', String(x.dataset.noeud === n.id));
        partir.disabled = false; partir.textContent = t('arbre.partir.vers', { nom: terrainDe(n).nom });
      };
      return b;
    }))));
    plan.append(traits);
    partir.onclick = () => {
      const r = choisir(c, choisi);
      if (r.refus) return toast(r.refus, 'refus');
      store.save(CLE_ARBRE, r.campagne); cacher(); jouerPartie(r.campagne);
    };
    const titre = bouton('bouton', t('arbre.titre')); titre.onclick = () => { cacher(); montrerTitre(); };
    const regs = derniere ? el('div', 'ar-regs', ...derniere.regiments.map(r => {
      const barre = el('span', 'barre'), d = el('i', 'debout'); d.style.width = `${Math.min(100, r.survivants.length / 94 * 100)}%`; barre.append(d);
      return el('div', 'ar-reg', el('b', '', r.nom), barre, el('span', 'discret', String(r.survivants.length)));
    })) : null;
    const cartes = el('div', 'ar-cartes', ...Object.entries(c.cartes).map(([id, r]) => { const s = el('span', 'ar-carte', carteNom(id)); s.style.borderColor = RARETES[r]?.couleur ?? ''; return s; }));
    poser(titre2(derniere ? t('arbre.entre.titre', { n: derniere.n }) : t('arbre.depart.titre')),
      derniere ? el('p', '', `${terrainDe(noeudDe(c, derniere.noeud)).nom} : ${t(`arbre.issue.${derniere.issue?.reussie ? 'reussie' : 'manquee'}`)}`, derniere.recompense ? el('span', 'discret', ` · ${t('arbre.recompense.gagnee', { nom: carteNom(derniere.recompense[0]) })}`) : null) : null,
      plan,
      regs && el('h4', 'ar-sous', t('arbre.regiments')), regs,
      el('h4', 'ar-sous', t('arbre.cartes')), cartes,
      el('footer', 'ar-bas', titre, partir));
    requestAnimationFrame(() => tracer(plan, traits, A, faits));
    (plan.querySelector('.ar-choix') ?? partir).focus();
  }
  // les liens entre étages, en traits (le chemin pris, plein)
  function tracer(plan, svg, A, faits) {
    const o = plan.getBoundingClientRect(), pos = id => { const r = plan.querySelector(`[data-noeud="${id}"]`)?.getBoundingClientRect(); return r && [r.right - o.left, r.left - o.left, r.top + r.height / 2 - o.top]; };
    svg.setAttribute('width', o.width); svg.setAttribute('height', o.height);
    svg.replaceChildren(...A.etages.slice(0, -1).flatMap((E, k) => E.flatMap(a => a.vers.map(i => {
      const b = A.etages[k + 1][i], p = pos(a.id), q = pos(b.id); if (!p || !q) return null;
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('x1', p[0]); ln.setAttribute('y1', p[2]); ln.setAttribute('x2', q[1]); ln.setAttribute('y2', q[2]);
      ln.setAttribute('class', faits.has(a.id) && faits.has(b.id) ? 'pris' : faits.has(a.id) ? 'ouvert' : '');
      return ln;
    }))).filter(Boolean));
  }

  /* La fin : une ligne par partie, ce qui s'ouvre pour la suite (le galon, la carte débloquée) */
  function ouvrirFin(c, ouvert) {
    const b = bouton('bouton ar-action', t('arbre.titre')); b.onclick = () => { cacher(); montrerTitre(); };
    poser(titre2(t(`arbre.fin.${c.statut === 'terminee' ? 'terminee' : 'effondree'}`)),
      el('div', 'registre', ...c.parties.map(p => el('p', 'ligne-bataille', `${t('arbre.etage', { n: p.n })} · ${terrainDe(noeudDe(c, p.noeud)).nom} : ${t(`arbre.issue.${p.issue?.reussie ? 'reussie' : 'manquee'}`)}`, el('span', 'discret', ` · ${p.tombes.length} †`)))),
      ouvert.galon != null ? el('p', '', t('arbre.fin.galon', { n: ouvert.galon })) : null,
      ouvert.carte ? el('p', '', t('arbre.fin.carte', { nom: carteNom(ouvert.carte) })) : null,
      el('footer', 'ar-bas', b));
    b.focus();
  }

  async function nouvelleCampagne() {
    if ((lire() || store.has('partie')) && !await confirmer(t('arbre.remplacer'), t('arbre.depart.titre'))) return;
    $('titre').hidden = true;
    ouvrirDepart(window.__seed ?? Date.now() % 100000);
  }
  function continuer() {
    const c = lire();
    if (!c) return montrerTitre();
    $('titre').hidden = true;
    if (partieDe(c)) { store.clear('partie'); return jouerPartie(c); }       // le secteur est choisi, la partie pas encore jouée (ou remplacée) : on la relance
    ouvrirArbre(c);
  }
  $('nouvelle-campagne').onclick = nouvelleCampagne;
  $('continuer-campagne').onclick = continuer;

  return {
    /* L'écran titre de l'édition : ni « Nouvelle partie » ni secteurs fixes ; « Continuer la campagne » quand une campagne attend son secteur suivant */
    titre() {
      cacher();
      $('nouvelle').hidden = true;
      const c = lire(), partie = store.has('partie') ? store.load('partie') : null;
      $('continuer-campagne').hidden = !c || (partie?.campagne?.id === c.id);
      $('continuer-campagne').textContent = t('arbre.continuer');
      ($('continuer').hidden ? ($('continuer-campagne').hidden ? $('nouvelle-campagne') : $('continuer-campagne')) : $('continuer')).focus();
    },
    /* La fin d'une bataille : clôt la partie (avant tout écran : une coupure ne perd rien), puis l'arbre ou la fin. Faux si ce n'est pas une partie de campagne en arbre. */
    fin(B) {
      if (!B.etat.campagne?.arbre) return false;
      let c = null;
      try { c = cloturerPartieDansLeStore(store, B); } catch (e) { toast(`Campagne : ${e.message}`, 'alerte'); }
      if (!c) return false;
      store.clear('partie');
      if (c.statut === 'en cours') { ouvrirArbre(c); return true; }
      const r = apresCampagne(meta(), c);
      if (!DEBUG || store.load(CLE_META)) store.save(CLE_META, r.meta);
      ouvrirFin(c, r);
      return true;
    },
    demarrer: (graine, sel) => { const r = nouvelleCampagneArbre({ graine, ...sel, debloquees: meta().debloquees }); if (r.refus) return r; store.save(CLE_ARBRE, r.campagne); store.clear('partie'); return jouerPartie(r.campagne); },
    get ouvert() { return !racine.hidden; },
    texte: () => racine.textContent,
  };
}
