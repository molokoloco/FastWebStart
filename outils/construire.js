#!/usr/bin/env node
/*
 * Fabrique la page dans site/ : node outils/construire.js
 * CSS et cartes sont écrites dans index.html, pour que la page s'affiche dès le premier fichier reçu.
 */
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { gzipSync } = require('zlib');
const RACINE = path.join(__dirname, '..'), SRC = path.join(RACINE, 'src'), SITE = path.join(RACINE, 'site');
const lire = (f) => fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\r\n/g, '\n');
const Extraire = require(path.join(SRC, 'extraire.js')), Rendu = require(path.join(SRC, 'rendu.js'));

// liens.txt → cartes. « # Nom [haut rouge] » ouvre une carte, sans couleur elle est sur les trois pages.
// « = Gmail, Drive » reprend des liens écrits ailleurs dans le fichier ; le reste est lu comme dans l'éditeur.
// Une carte renommée garde son identifiant : les listes et les cartes cachées déjà enregistrées la retrouvent.
const IDS = { RS: 'reseaux-sociaux' };
const cartes = [];
for (const bloc of lire('liens.txt').split(/^(?=# )/m).filter((b) => b.startsWith('# '))) {
  const [tete, ...corps] = bloc.split('\n'), m = /^# (.+?) \[(haut|bas)(?: (bleue|blanche|rouge))?\]\s*$/.exec(tete);
  if (!m) throw new Error('Titre de carte illisible : ' + tete);
  const p = m[3] || 'toutes', id = (IDS[m[1]] || m[1]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + (/^(blanche|rouge)$/.test(p) ? '-' + p : '');
  if (cartes.some((c) => c.id === id)) throw new Error('Carte en double : ' + id);
  cartes.push({ id, n: m[1], z: m[2], p, l: corps.join('\n').split(/^(=.*)$/m).flatMap((x) => (x[0] === '=' ? x.slice(1).split(',').map((t) => t.trim()) : Extraire.lire(x).liens.map(({ u, t, r }) => ({ u, t, r })))) });
}
const ecrits = cartes.flatMap((c) => c.l).filter((l) => l.u);
for (const c of cartes) c.l = c.l.map((l) => { const x = l.u ? l : ecrits.find((e) => e.t === l); if (!x) throw new Error(`${c.n} : lien inconnu « ${l} »`); return x; });

const VERSION = '2.5.0'; // celle de la page et des deux extensions
// Le README suit : titre, étiquette du haut et noms des fichiers à télécharger
const LISEZ = path.join(RACINE, 'README.md'), lisez = fs.readFileSync(LISEZ, 'utf8'), N = '\\d+\\.\\d+\\.\\d+';
const aJour = [`(^# Fast Web Start )${N}`, `(\\[Version )${N}`, `(badge/version-)${N}`, `("Version )${N}`, `(fast-web-start-)${N}`].reduce((t, r) => {
  if (!new RegExp(r, 'm').test(t)) throw new Error('README.md : version introuvable, ' + r); return t.replace(new RegExp(r, 'gm'), (_, avant) => avant + VERSION); }, lisez);
if (aJour !== lisez) fs.writeFileSync(LISEZ, aJour);
const sortie = {};
const FOND = /fond: '(#[0-9a-f]{6})'/.exec(lire('commun.js'))[1]; // le même avant et après le premier affichage
const init = lire('init.js').trim().replaceAll('/*FOND*/', FOND), empreinte = createHash('sha256').update(init).digest('base64');
const serrer = (x) => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '').replace(/\s*([{};,])\s*/g, '$1').replace(/;}/g, '}');
const poser = (s, repere, v) => { if (!s.includes(repere)) throw new Error('Repère absent : ' + repere); return s.replace(repere, () => v); };
let page = lire('gabarit.html');
// Nombre de colonnes de chaque page, écrit d'avance : rien ne bouge quand app.js arrive
const { colonnes } = new Function(lire('commun.js') + '; return Commun;')();
const grilles = ['bleue', 'blanche', 'rouge'].map((c) => `[data-couleur="${c}"] { --n: ${colonnes(cartes, c)}; }`).join('');
page = poser(page, '/*CSS*/', serrer(poser(lire('style.css'), '/*COLONNES*/', grilles)));
page = poser(page, '<!--VERSION-->', VERSION);
page = poser(page, '<!--HAUT-->', Rendu.zone(cartes, 'haut'));
page = poser(page, '<!--BAS-->', Rendu.zone(cartes, 'bas'));
page = poser(page, '<script src="init.js"></script>', `<script>${init}</script>`);
page = poser(page, "script-src 'self'", `script-src 'self' 'sha256-${empreinte}'`);
sortie['index.html'] = page;
const sansModule = (s) => s.replace(/^if \(typeof module.*$/m, '');
const tete = [sansModule(lire('extraire.js')), sansModule(lire('rendu.js')), lire('commun.js'), `const FWS_DEFAUT = ${JSON.stringify(cartes)};`].join('\n');
sortie['app.js'] = tete + '\n' + lire('app.js');
// La page des réglages reprend les couleurs de style.css : ses vignettes suivent les vrais styles
const couleurs = lire('style.css').split('/* ---------- base */')[0];
const icones = /<svg width="0"[\s\S]*?<\/svg>/.exec(lire('gabarit.html'))[0]; // les mêmes flèches que dans l'éditeur de carte
sortie['reglages.html'] = poser(poser(lire('reglages.html'), '/*CSS*/', serrer(couleurs + lire('reglages.css'))), '<!--ICONES-->', icones).replaceAll('<!--VERSION-->', VERSION);
sortie['guide.js'] = lire('guide.js');
sortie['reglages.js'] = tete + '\n' + lire('reglages.js'); sortie['init.js'] = init;
for (const f of ['widgets.js', 'bac.html', 'icone.svg', 'manifeste.webmanifest']) sortie[f] = lire(f);
for (const f of fs.readdirSync(path.join(SRC, 'widgets')).filter((x) => x.endsWith('.widget.json'))) sortie['widgets/' + f] = JSON.stringify(JSON.parse(lire('widgets/' + f)));
for (const f of fs.readdirSync(path.join(SRC, 'polices'))) sortie['polices/' + f] = fs.readFileSync(path.join(SRC, 'polices', f));

const version = createHash('sha256'); for (const [f, c] of Object.entries(sortie)) version.update(f).update(c);
const copies = ['./', ...Object.keys(sortie).filter((f) => !f.endsWith('.txt') && !f.startsWith('polices/liens-'))];
sortie['sw.js'] = poser(poser(lire('sw.js'), '/*VERSION*/', version.digest('hex').slice(0, 10)), '/*FICHIERS*/', copies.map((f) => `'${f}'`).join(', '));

for (const [f, c] of Object.entries(sortie)) { const p = path.join(SITE, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); }
const ko = (c) => (gzipSync(c).length / 1024).toFixed(1) + ' Ko';
console.log(`site/ : ${cartes.length} cartes, ${cartes.reduce((n, c) => n + c.l.length, 0)} liens · compressé : index.html ${ko(sortie['index.html'])}, app.js ${ko(sortie['app.js'])}, widgets.js ${ko(sortie['widgets.js'])}`);
module.exports = { VERSION, tete, couleurs, serrer, lire, sansModule }; // repris par construire-extension.js
