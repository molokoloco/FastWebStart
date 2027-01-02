#!/usr/bin/env node
/*
 * Fabrique les deux extensions à partir de site/ : node outils/construire-extension.js [dossier de sortie]
 * extension/chrome/ et extension/firefox/ se chargent tels quels ; les .zip sont les fichiers à déposer sur les boutiques.
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { VERSION, tete, couleurs, serrer, lire, sansModule } = require('./construire.js');
const RACINE = path.join(__dirname, '..'), SITE = path.join(RACINE, 'site'), EXT = path.join(RACINE, 'src', 'extension'), SORTIE = path.resolve(process.argv[2] || path.join(RACINE, 'extension'));

const remplacer = (s, avant, apres) => { if (s.split(avant).length !== 2) throw new Error('Repère absent ou en double : ' + avant); return s.replace(avant, () => apres); };
let page = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
// Une extension refuse les scripts écrits dans la page : init.js redevient un fichier, précédé du pont
const init = /<script>([\s\S]*?)<\/script>/.exec(page);
page = remplacer(page, init[0], '<script src="pont.js"></script>\n<script src="init.js"></script>');
page = page.replace(/ 'sha256-[^']+'/, '');
page = remplacer(page, "connect-src 'self' https://fr.wikipedia.org;", "connect-src 'self' https://fr.wikipedia.org https://duckduckgo.com;"); // suggestions : option éteinte au départ
for (const ligne of ['<link rel="manifest" href="manifeste.webmanifest">\n', '<meta name="robots" content="noindex, nofollow">\n']) page = remplacer(page, ligne, '');
page = remplacer(page, 'Entrée cherche sur Google.', 'Entrée cherche avec le moteur du navigateur.');
// « Importer mes favoris » : bouton dans « Ajouter des liens », fenêtre à part et son script, dans l'extension seulement
page = remplacer(page, '</style>', serrer(lire('extension/favoris.css')) + '</style>');
page = remplacer(page, '<div class="d-champs"><p id="ed-p-dest">', '<div class="fa-entree"><button type="button" class="principal" id="fa-ouvrir">Analyser mes favoris et importer les plus visités</button><p>Le navigateur demande votre accord. Rien n\'est envoyé, et vous choisissez les liens à ajouter.</p></div>\n<div class="d-champs"><p id="ed-p-dest">');
page = remplacer(page, '<input type="file" id="fichier"', '<!--FAVORIS-->\n<input type="file" id="fichier"');
page = remplacer(page, '<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="favoris.js" defer></script>');
let reglages = fs.readFileSync(path.join(SITE, 'reglages.html'), 'utf8');
reglages = remplacer(reglages, '<script src="init.js"></script>', '<script src="pont.js"></script>\n<script src="init.js"></script>');
reglages = remplacer(reglages, '<meta name="robots" content="noindex, nofollow">\n', '');

const commun = {
  manifest_version: 3,
  name: 'Fast Web Start',
  version: VERSION,
  description: 'Un nouvel onglet immédiat : un champ pour chercher partout, vos liens en cartes, faciles à coller et à ranger, et des widgets.',
  author: 'JulienWeb',
  homepage_url: 'https://fastwebstart.julienweb.fr/',
  icons: Object.fromEntries([16, 32, 48, 128].map((n) => [n, `icones/${n}.png`])),
  chrome_url_overrides: { newtab: 'index.html' },
  options_ui: { page: 'reglages.html', open_in_tab: true },
  action: { default_title: 'Ajouter cette page à mes liens', default_popup: 'ajouter.html', default_icon: Object.fromEntries([16, 32, 48].map((n) => [n, `icones/${n}.png`])) },
  permissions: ['activeTab', 'search', 'storage'], // activeTab : l'adresse et le titre de l'onglet, au clic sur le bouton seulement
  optional_host_permissions: ['https://duckduckgo.com/*'], // suggestions pendant la frappe : demandée quand la personne coche la case
  optional_permissions: ['bookmarks', 'history'], // « Importer mes favoris » : demandées au clic, rendues à la fermeture de la fenêtre
  // Les widgets tournent dans une page sans accès à l'extension, au réseau ni aux liens
  sandbox: { pages: ['bac.html'] },
  content_security_policy: { sandbox: "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:" },
};
const MANIFESTES = {
  chrome: { ...commun, author: undefined, minimum_chrome_version: '125' },
  firefox: {
    ...commun,
    action: { ...commun.action, default_area: 'navbar' },
    chrome_settings_overrides: { homepage: 'index.html' },
    browser_specific_settings: { gecko: { id: 'fast-web-start@julienweb.fr', strict_min_version: '154.0', data_collection_permissions: { required: ['none'], optional: ['searchTerms'] } } },
  },
};
if (commun.description.length > 132) throw new Error('Description trop longue pour le Chrome Web Store : ' + commun.description.length);

// Chaque navigateur a ses mots pour l'accord, et garde l'historique à sa façon (Chrome : 90 jours ; Firefox : tant qu'il y a la place)
const FAVORIS = {
  chrome: ["Chrome demande l'accès à vos favoris et à votre historique, y compris en modification : c'est sa formule, l'import ne fait que lire.", 'Visites des 90 derniers jours, la durée que Chrome garde.'],
  firefox: ["Firefox demande l'accès à vos marque-pages et à votre historique, y compris en modification : c'est sa formule, l'import ne fait que lire.", "Visites comptées dans tout l'historique que Firefox a gardé."],
};
const avecFavoris = (nom) => Buffer.from(remplacer(page, '<!--FAVORIS-->', remplacer(remplacer(lire('extension/favoris.html'), '<!--ACCORD-->', FAVORIS[nom][0]), '<!--DUREE-->', `${FAVORIS[nom][1]} Pour l'accueil d'un site, toutes ses pages comptent.`).trim()));

const fichiers = { 'reglages.html': Buffer.from(reglages), 'pont.js': fs.readFileSync(path.join(EXT, 'pont.js')) };
fichiers['ajouter.html'] = Buffer.from(remplacer(lire('extension/ajouter.html'), '/*CSS*/', serrer(couleurs + lire('extension/ajouter.css'))));
fichiers['ajouter.js'] = Buffer.from(tete + '\n' + lire('extension/nom-court.js') + '\n' + sansModule(lire('extension/recherche.js')) + '\n' + lire('extension/ajouter.js'));
fichiers['favoris.js'] = Buffer.from(sansModule(lire('extension/nom-court.js')) + '\n' + sansModule(lire('extension/favoris.js')));
for (const f of fs.readdirSync(SITE, { recursive: true }).map((x) => x.replaceAll('\\', '/'))) {
  if (['index.html', 'reglages.html', 'sw.js', 'manifeste.webmanifest'].includes(f) || !fs.statSync(path.join(SITE, f)).isFile()) continue;
  fichiers[f] = fs.readFileSync(path.join(SITE, f));
}
for (const f of fs.readdirSync(path.join(EXT, 'icones'))) if (f.endsWith('.png')) fichiers['icones/' + f] = fs.readFileSync(path.join(EXT, 'icones', f));

/** Archive zip sans dépendance ; date fixe, pour que deux fabrications identiques donnent le même fichier. */
function zip(entrees) {
  const corps = [], index = []; let place = 0;
  for (const [nom, contenu] of Object.entries(entrees).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const n = Buffer.from(nom), serre = zlib.deflateRawSync(contenu, { level: 9 }), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x0800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(0x5c21, 8);
    h.writeUInt32LE(zlib.crc32(contenu), 10); h.writeUInt32LE(serre.length, 14); h.writeUInt32LE(contenu.length, 18); h.writeUInt16LE(n.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), h, n, serre]), fin = Buffer.alloc(14); fin.writeUInt32LE(place, 10);
    index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, fin.subarray(0, 14), n])); corps.push(local); place += local.length;
  }
  const table = Buffer.concat(index), pied = Buffer.alloc(22); pied.write('PK\x05\x06', 0, 'latin1');
  pied.writeUInt16LE(index.length, 8); pied.writeUInt16LE(index.length, 10); pied.writeUInt32LE(table.length, 12); pied.writeUInt32LE(place, 16);
  return Buffer.concat([...corps, table, pied]);
}

for (const [nom, manifeste] of Object.entries(MANIFESTES)) {
  const tout = { ...fichiers, 'index.html': avecFavoris(nom), 'manifest.json': Buffer.from(JSON.stringify(manifeste, null, 2) + '\n') };
  for (const [f, c] of Object.entries(tout)) { const p = path.join(SORTIE, nom, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); }
  const de_trop = fs.readdirSync(path.join(SORTIE, nom), { recursive: true }).map((x) => x.replaceAll('\\', '/')).filter((f) => !(f in tout) && fs.statSync(path.join(SORTIE, nom, f)).isFile());
  if (de_trop.length) console.warn(`extension/${nom} : fichiers en trop, absents du zip : ${de_trop.join(', ')}`);
  const paquet = zip(tout); fs.writeFileSync(path.join(SORTIE, `fast-web-start-${VERSION}-${nom}.zip`), paquet);
  console.log(`extension/${nom} : ${Object.keys(tout).length} fichiers, zip ${(paquet.length / 1024).toFixed(0)} Ko`);
}
