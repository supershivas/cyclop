// La campagne en arbre de l'édition itch (lot 5) dans le navigateur : l'écran titre (ni « Nouvelle partie » ni secteurs fixes), le papier du départ
// (le boss, la longueur, le galon, trois doctrines), la partie 1 (deux régiments, ni chars ni 155), sa fin en accéléré, l'arbre, le choix d'un secteur,
// la partie 2 lancée avec les survivants et les cartes ; aucune erreur dans la console ; une capture de chaque papier (≈ 2 min).
//   node outils/campagne-arbre.mjs [--captures dossier]
import { servir, lancerChromium } from './navigateur.mjs';

const dossier = process.argv.includes('--captures') ? process.argv[process.argv.indexOf('--captures') + 1] : null;
const srv = await servir('.'), nav = await lancerChromium();
const contexte = await nav.newContext({ viewport: { width: 1280, height: 800 } });
await contexte.route('**/assets/design/*.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
const page = await contexte.newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(`exception : ${e.message}`));
page.on('console', m => { if (m.type() === 'error') erreurs.push(`console : ${m.text()}`); });
const verifier = (ok, texte) => { console.log(`${ok ? '✓' : '✗'} ${texte}`); if (!ok) erreurs.push(texte); };
const capture = async nom => { if (dossier) await page.screenshot({ path: `${dossier}/${nom}.png` }); };
const visible = id => page.evaluate(i => { const e = document.getElementById(i); return !!e && !e.hidden && e.offsetParent !== null; }, id);

await page.goto(`${srv.base}index.html?edition=itch&debug=1&seed=5`);
await page.waitForTimeout(1500);
verifier(!(await visible('nouvelle')) && await visible('nouvelle-campagne'), 'écran titre de l\'édition itch : « Nouvelle campagne », pas de « Nouvelle partie »');

await page.click('#nouvelle-campagne'); await page.waitForTimeout(500);
const depart = await page.evaluate(() => ({ ouvert: !document.getElementById('arbre').hidden, doctrines: document.querySelectorAll('[data-groupe="doctrine"]').length, longue: document.querySelector('[data-groupe="longueur"][data-valeur="longue"]')?.disabled, texte: document.getElementById('arbre').textContent }));
verifier(depart.ouvert && depart.doctrines === 3, `le départ : trois doctrines (${depart.doctrines})`);
verifier(depart.longue === true, 'la première campagne est courte d\'office (la longue est fermée)');
verifier(/boss/i.test(depart.texte), 'le boss est annoncé');
await capture('arbre-depart');
await page.click('[data-groupe="doctrine"]:nth-child(2)');
await page.click('#arbre-partir'); await page.waitForTimeout(4000);

let e = await page.evaluate(() => { const e = __jeu.bataille().etat; return { campagne: e.campagne, regs: e.regiments.filter(r => r.camp === 0).length, jours: e.meteo.length, coupes: e.coupes, tenues: e.cartes?.tenues }; });
verifier(e.campagne?.arbre === '0-0' && e.campagne.n === 1, `la partie 1 (${JSON.stringify(e.campagne)})`);
verifier(e.regs === 2 && e.jours >= 1 && e.jours <= 2, `deux régiments, ${e.jours} jour(s)`);
verifier(['char', 'avion', '155'].every(c => e.coupes.calibres.includes(c)), 'ni chars, ni avions, ni 155 à la partie 1');
verifier(Object.keys(e.tenues ?? {}).length >= 1, `la carte de la doctrine est tenue (${JSON.stringify(e.tenues)})`);
const refus = await page.evaluate(() => __jeu.barrage('char', 200, 150));
verifier(!!refus?.refus && !/refus\./.test(refus.refus), `le char se refuse à voix haute : « ${refus?.refus} »`);

await page.evaluate(() => __jeu.avancer(1e6, true));
await page.evaluate(() => __jeu.fin()); await page.waitForTimeout(1500);
const papier = await page.evaluate(() => __jeu.papierArbre());
const choixN = await page.evaluate(() => document.querySelectorAll('#arbre .ar-choix').length);
verifier(papier.ouvert && choixN >= 2, `l'arbre après la partie 1 : ${choixN} secteurs au choix`);
await capture('arbre-entre');
await page.click('#arbre .ar-choix'); await page.click('#arbre-partir'); await page.waitForTimeout(5000);
e = await page.evaluate(() => { const e = __jeu.bataille().etat; return { campagne: e.campagne, regs: e.regiments.filter(r => r.camp === 0).map(r => r.nom), numeros: Object.keys(e.numeros ?? {}).length, tenues: e.cartes?.tenues }; });
verifier(e.campagne?.n === 2 && e.regs.length === 3, `la partie 2 : trois régiments (${e.regs.join(', ')})`);
verifier(e.numeros > 0, 'les survivants de la partie 1 sont repris (numéros de campagne)');
const revele = await page.evaluate(() => document.getElementById('ordre-revele').textContent);
verifier(true, `l'ordre du premier matin dit : « ${revele} »`);
await capture('arbre-partie2');

console.log(erreurs.length ? `\n${erreurs.length} erreur(s) :\n${erreurs.join('\n')}` : '\nAucune erreur.');
await nav.close(); srv.close();
process.exit(erreurs.length ? 1 : 0);
