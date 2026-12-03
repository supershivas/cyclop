// Test de fumée de l'ÉDITION ITCH dans le navigateur (ROADMAP, garde-fou n°3 : le moteur vérifié dans les deux éditions ; `fumee.mjs` ne joue que le jeu actuel).
// Un scénario fixe (graine 5) : l'écran titre, le départ de la campagne en arbre, le premier jour (écran allégé, guide, barrage, vue à la personne),
// le soir des cartes (on déchire un paquet, on garde une carte), la fin de partie et l'arbre. Il n'accepte :
//   - aucune erreur de console, aucun élément `hidden` affiché ;
//   - AUCUN ORDRE CACHÉ le jour (Jérôme, 3 déc. : « tous les ordres doivent rester accessibles ») : chaque batterie, chaque case de la musette, le camp et
//     « À la personne » sont dans l'écran, assez hauts (40 px), non recouverts (le point du milieu tombe sur eux), sans `visibility: hidden` ni opacité sous 0,5
//     (hors une case vide de musette, pâle exprès). Coût : l'écran allégé (v0.172.0) repliait les batteries et le camp en languettes de 10 px, rien ne l'a vu.
//   - l'empreinte du HUD (texte et attributs des éléments à id) identique à la référence `test/fumee-itch.json` (sauf le soir des cartes, animé : on y
//     vérifie la forme, trois paquets puis des cartes à garder).
//
//   node outils/fumee-itch.mjs            → compare ; code 1 au moindre écart, erreur ou ordre caché
//   node outils/fumee-itch.mjs --ecrire   → réécrit la référence
//   node outils/fumee-itch.mjs --detail   → une ligne par étape
import { readFile, writeFile } from 'node:fs/promises';
import { servir, lancerChromium, options } from './navigateur.mjs';

const o = options(process.argv.slice(2), { graine: '5', ref: 'test/fumee-itch.json' });
const srv = await servir('.');
const nav = await lancerChromium();
const contexte = await nav.newContext({ viewport: { width: 1280, height: 800 } });
await contexte.route('**/assets/design/*.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
const page = await contexte.newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(`exception : ${e.message}`));
page.on('console', m => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });

// (les mêmes que fumee.mjs, plus le soir des cartes, animé, et le guide, dont l'effacement suit l'horloge réelle)
const ignorer = ['canvas', 'ecran', 'etiquettes', 'chars-etiq', 'equerres', 'repere', 'repere-soldat', 'bulle', 'visee', 'visee-nid', 'version', 'changelog', 'objet-bandeau', 'cartes-soir', 'cartes-soir-action', 'hud'];      // ('hud' : le conteneur entier, plus de 4 000 caractères donc sa seule longueur, qui varie à la fin selon l'instant ; ses éléments à id sont relevés un à un)
const empreinte = () => page.evaluate(ignorer => {
  const sortie = {};
  for (const e of document.querySelectorAll('[id]')) {
    if (ignorer.includes(e.id) || e.closest('#cartes-soir') || e.closest('dialog:not([open])')) continue;
    const h = e.innerHTML;
    sortie[e.id] = `${e.hidden ? 'H|' : ''}${e.className}|${h.length > 4000 ? h.length : h}`;
  }
  return sortie;
}, ignorer);
const cachesVisibles = () => page.evaluate(() => [...document.querySelectorAll('[hidden]')].filter(e => getComputedStyle(e).display !== 'none' && !e.matches('.terrain, .frise-icone, .jeu-toast')).map(e => e.id || e.className));

// Les ordres du jour : rend la liste des entorses (vide si tout est sous la main)
const ordresCaches = () => page.evaluate(() => {
  const out = [], nom = el => el.id || `${el.className.split(' ')[0]}[${el.dataset.cal ?? el.dataset.k ?? ''}]`;
  const ordres = [...document.querySelectorAll('#batteries .batterie, #musette .musette-case, #camp-btn, #entrer')];
  if (!ordres.some(e => e.closest('#musette'))) out.push('la musette n\'a aucune case');
  for (const el of ordres) {
    const n = nom(el);
    if (el.closest('[hidden]')) { out.push(`${n} : hidden`); continue; }
    const b = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') { out.push(`${n} : ${s.display === 'none' ? 'display none' : 'visibility hidden'}`); continue; }
    let op = 1; for (let p = el; p; p = p.parentElement) op *= +getComputedStyle(p).opacity;
    if (op < 0.5 && !el.classList.contains('vide')) out.push(`${n} : opacité ${op.toFixed(2)}`);
    if (b.height < 40 || b.width < 40) out.push(`${n} : ${Math.round(b.width)} × ${Math.round(b.height)} px`);
    if (b.x < 0 || b.y < 0 || b.right > innerWidth || b.bottom > innerHeight) out.push(`${n} : hors de l'écran`);
    const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    if (t && t !== el && !el.contains(t)) out.push(`${n} : recouvert par ${t.id || t.className}`);
  }
  return out;
});

const etapes = {};
const sansBulle = () => page.evaluate(() => { document.dispatchEvent(new PointerEvent('pointerdown')); const b = document.getElementById('infobulle'); b.innerHTML = ''; delete b.dataset.texte; });
async function etape(nom, { jour = false, empr = true } = {}) {
  await page.waitForTimeout(250); await sansBulle();
  if (empr) etapes[nom] = await empreinte();
  for (const f of await cachesVisibles()) erreurs.push(`${nom} : « ${f} » est hidden mais affiché`);
  if (jour) for (const f of await ordresCaches()) erreurs.push(`${nom} : ordre caché, ${f}`);
  if (o.detail) console.log(`· ${nom}`);
}
const jeu = f => page.evaluate(f);

await page.goto(`${srv.base}index.html?edition=itch&debug=1&seed=${o.graine}`);
await page.waitForTimeout(800);
await etape('titre');
await page.click('#nouvelle-campagne'); await page.waitForTimeout(400);
await etape('depart');
await page.click('[data-groupe="doctrine"]:nth-child(2)'); await page.click('#arbre-partir');
await page.waitForFunction(() => window.__jeu?.bataille?.()?.etat?.phase === 'jour', null, { timeout: 20000 });
await page.waitForTimeout(800);
await page.keyboard.press('F9');
await page.evaluate(() => { __jeu.setSeed(7); document.getElementById('temps-pause').click(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
await page.mouse.move(640, 300);
await etape('jour-debut', { jour: true });

await page.keyboard.press('t');
await etape('tous-choisis', { jour: true });
await page.keyboard.press('Digit1');                                  // le 75 visé : les batteries restent là, la case visée marquée
await page.waitForTimeout(200);
if (!await page.evaluate(() => !!document.querySelector('#batteries .vise'))) erreurs.push('la touche 1 ne vise pas le 75');
await etape('75-vise', { jour: true });
await page.keyboard.press('Escape');
await jeu(() => { __jeu.marche([0, 1], 200, 170); __jeu.barrage('75', 200, 100); __jeu.avancer(60, false); });
await etape('apres-ordres', { jour: true });
// un objet dans la musette : sa case pleine se voit
await jeu(() => { const L = __jeu.bataille().etat.largages; if (L) L.musette[0][0] = 'cartouches'; __jeu.avancer(1, false); });
await etape('musette-pleine', { jour: true });
await page.mouse.move(640, 300);
await page.keyboard.press('KeyV');                                    // à la personne
await page.waitForTimeout(400);
const dedans = await page.evaluate(() => !!__jeu.suivi?.actif);
if (!dedans) erreurs.push('V n\'entre pas dans un homme');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await etape('personne-sortie', { jour: true, empr: false });

// le soir des cartes
await jeu(() => { const B = __jeu.bataille(); while (B.etat.phase === 'jour') __jeu.avancer(300, false); });
await jeu(() => __jeu.nuit?.());
await page.waitForTimeout(600);
const paquets = await page.evaluate(() => { const p = document.getElementById('cartes-soir'); return p.hidden ? -1 : p.querySelectorAll('.cs-soir-rang > *').length; });
if (paquets !== 3) erreurs.push(`le soir : ${paquets} paquet(s) au lieu de 3`);
await etape('soir-paquets', { empr: false });
await page.evaluate(() => document.querySelector('#cartes-soir .cs-soir-rang > *').click());
await page.waitForFunction(() => document.querySelectorAll('#cartes-soir [role="button"]').length >= 3, null, { timeout: 15000 }).catch(() => erreurs.push('le paquet ouvert ne montre pas de cartes à garder'));
await page.evaluate(() => document.querySelector('#cartes-soir [role="button"]')?.click());
const garder = await page.evaluate(() => { const b = document.getElementById('cartes-soir-action'); return b && !b.disabled; });
if (!garder) erreurs.push('une carte choisie, « Garder » reste fermé');
await page.evaluate(() => document.getElementById('cartes-soir-action')?.click());
await page.waitForTimeout(800);
const gardees = await jeu(() => __jeu.bataille().etat.cartes?.histo.length ?? 0);      // (une carte déjà tenue monte de rareté : on compte l'historique, pas les tenues)
if (gardees < 1) erreurs.push('la carte choisie n\'est pas gardée');
await etape('soir-garde', { empr: false });

await jeu(() => { __jeu.avancer(1e6, true); __jeu.fin(); });
await page.waitForTimeout(1500);
await etape('arbre');

await nav.close(); await srv.close();

let code = 0;
if (erreurs.length) { console.log('✗ erreurs :'); for (const e of [...new Set(erreurs)].slice(0, 12)) console.log(`  ${e}`); code = 1; }
if (o.ecrire) {
  await writeFile(o.ref, JSON.stringify(etapes, null, 1));
  console.log(`✓ empreinte de référence écrite : ${o.ref} (${Object.keys(etapes).length} étapes)`);
} else {
  const ref = JSON.parse(await readFile(o.ref, 'utf8'));
  for (const [nom, vue] of Object.entries(etapes)) {
    const r = ref[nom] || {};
    const ecarts = [...new Set([...Object.keys(vue), ...Object.keys(r)])].filter(k => vue[k] !== r[k]);
    if (ecarts.length) { code = 1; console.log(`✗ ${nom} : ${ecarts.length} écart(s) — ${ecarts.slice(0, 8).join(', ')}`); }
  }
  if (!code) console.log(`✓ édition itch : ${Object.keys(etapes).length} étapes identiques à la référence, aucun ordre caché`);
}
process.exit(code);
