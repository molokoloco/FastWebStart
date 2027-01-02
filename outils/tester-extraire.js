#!/usr/bin/env node
/* Tests de src/extraire.js : chaque format collé doit rendre les mêmes liens, dans l'ordre. `node outils/tester-extraire.js` */
const fs = require('fs'), path = require('path');
const E = require('../src/extraire.js');
const YT = 'https://www.youtube.com/', DZ = 'https://www.deezer.com/fr/', V20 = 'https://www.20minutes.fr/';
const YTR = 'https://www.youtube.com/results?search_query={R}';
const trois = [[YT, 'YouTube'], [DZ, 'Deezer'], [V20, '20 Minutes']];

const cas = {
  'éditeur : adresse titre': [`${YT} YouTube\n${DZ} Deezer\n${V20} 20 Minutes`, trois],
  'éditeur avec recherche': [`${YT} YouTube\n    ${YTR}\n${DZ} Deezer\n${V20} 20 Minutes`, [[YT, 'YouTube', YTR], [DZ, 'Deezer', ''], [V20, '20 Minutes', '']]],
  'titre puis adresse, une ligne': [`YouTube ${YT}\nDeezer : ${DZ}\n20 Minutes - ${V20}`, trois],
  'titre et adresse alternés': [`YouTube\n${YT}\nDeezer\n${DZ}\n20 Minutes\n${V20}`, trois],
  'adresse et titre alternés': [`${YT}\nYouTube\n${DZ}\nDeezer\n${V20}\n20 Minutes`, trois],
  'alternés, blocs séparés': [`YouTube\n${YT}\n\nDeezer\n${DZ}\n\n20 Minutes\n${V20}`, trois],
  'titres en forme de domaine': ['https://www.di.fm/ DI.FM\nhttps://web.dev/ web.dev\nhttps://www.data.gouv.fr/ data.gouv.fr', [['https://www.di.fm/', 'DI.FM'], ['https://web.dev/', 'web.dev'], ['https://www.data.gouv.fr/', 'data.gouv.fr']]],
  'domaines nus': ['youtube.com\nwww.deezer.com/fr\n- 20minutes.fr', [['https://youtube.com', ''], ['https://www.deezer.com/fr', ''], ['https://20minutes.fr', '']]],
  'phrase libre': [`Regarde ${YT}, puis (${DZ}).`, [[YT, null], [DZ, null]]],
  'adresse mail ignorée': [`contact@exemple.fr\n${YT} YouTube`, [[YT, 'YouTube']]],
  'markdown puces': [`# Musique\n\n- [YouTube](${YT} "Vidéos")\n- [ ] [Deezer](${DZ})\n1. [20 Minutes](<${V20}>)`, trois],
  'markdown références': [`[YouTube][1], [Deezer] et [20 Minutes][v]\n\n[1]: ${YT}\n[deezer]: <${DZ}> "x"\n[v]: ${V20}`, trois],
  'markdown image liée': [`[![YouTube](https://img.exemple.fr/a.png)](${YT})`, [[YT, 'YouTube']]],
  'markdown parenthèses': ['[Chat](https://fr.wikipedia.org/wiki/Chat_(animal))', [['https://fr.wikipedia.org/wiki/Chat_(animal)', 'Chat']]],
  'tableau markdown': [`| Titre | Adresse |\n|---|---|\n| YouTube | ${YT} |\n| Deezer | ${DZ} |\n| 20 Minutes | ${V20} |`, trois],
  'csv virgule': [`titre,url\n"YouTube","${YT}"\nDeezer,${DZ}\n"20 Minutes",${V20}`, trois],
  'csv point-virgule': [`url;titre\n${YT};YouTube\n${DZ};Deezer\n${V20};20 Minutes`, trois],
  'tableur (tabulations)': [`YouTube\t${YT}\nDeezer\t${DZ}\n20 Minutes\t${V20}`, trois],
  'json objets': [JSON.stringify([{ title: 'YouTube', url: YT }, { name: 'Deezer', href: DZ }, { nom: '20 Minutes', lien: V20 }]), trois],
  'json paires': [JSON.stringify([['YouTube', YT, YTR], [DZ, 'Deezer'], ['20 Minutes', V20]]), trois],
  'json clé/valeur': [JSON.stringify({ Médias: { YouTube: YT, Deezer: DZ, '20 Minutes': V20 } }), trois],
  'json une valeur par ligne': [trois.map(([url, title]) => JSON.stringify({ url, title })).join('\n'), trois],
  'json en bloc de code': ['```json\n' + JSON.stringify([{ title: 'YouTube', url: YT }]) + '\n```', [[YT, 'YouTube']]],
  'javascript approximatif': [`var SITES = [ // liens\n{title: 'VIDEO', data : [\n{href:'${YT}', result:'${YTR}', tips:'Vidéos', title:'<strong>YouTube</strong>'},\n{href:'${DZ}', title:'Deezer',},\n]},\n];`, [[YT, 'YouTube', YTR], [DZ, 'Deezer', '']]],
  'marque-pages chrome (json)': [JSON.stringify({ roots: { bookmark_bar: { name: 'Barre', children: [{ name: 'YouTube', type: 'url', url: YT }, { name: 'Musique', children: [{ name: 'Deezer', url: DZ }] }] } } }), [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'marque-pages html': [`<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<TITLE>Bookmarks</TITLE>\n<DL><p>\n<DT><H3>Médias</H3>\n<DL><p>\n<DT><A HREF="${YT}" ADD_DATE="1">YouTube</A>\n<DT><A HREF="${DZ}">Deezer</A>\n</DL><p>\n<DT><A HREF="${V20}">20 Minutes</A>\n</DL>`, trois],
  'html de page': [`<ul><li><a class="x" href="${YT}"><b>You</b>Tube</a></li><li><a href='${DZ}'><img src="x.png" alt="Deezer"></a></li><li><a href="/local">Local</a><a href="${V20}">20&nbsp;Minutes</a></ul>`, [[YT, 'You Tube'], [DZ, 'Deezer'], [V20, '20 Minutes']]],
  'opml': [`<?xml version="1.0"?><opml><head><title>x</title></head><body><outline text="Médias"><outline text="YouTube" htmlUrl="${YT}" xmlUrl="https://x.fr/rss"/><outline text="Deezer" htmlUrl="${DZ}"/></outline></body></opml>`, [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'rss': [`<rss><channel><item><title><![CDATA[YouTube]]></title><link>${YT}</link><description>https://autre.fr</description></item><item><title>Deezer</title><link>${DZ}</link></item></channel></rss>`, [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'atom': [`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>YouTube</title><link rel="self" href="https://x.fr/a"/><link rel="alternate" href="${YT}"/></entry></feed>`, [[YT, 'YouTube']]],
  'xbel': [`<xbel><folder><title>Médias</title><bookmark href="${YT}"><title>YouTube</title></bookmark></folder></xbel>`, [[YT, 'YouTube']]],
  'sitemap': [`<urlset><url><loc>${YT}</loc></url><url><loc>${DZ}</loc></url></urlset>`, [[YT, ''], [DZ, '']]],
  'xml maison': [`<liens><lien><nom>YouTube</nom><url>${YT}</url></lien><lien><nom>Deezer</nom><url>${DZ}</url></lien></liens>`, [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'opensearch': ['<OpenSearchDescription><ShortName>YouTube</ShortName><Url type="text/html" template="https://www.youtube.com/results?search_query={searchTerms}"/></OpenSearchDescription>', [[YT, 'YouTube', YTR]]],
  'raccourci windows': [`[InternetShortcut]\nURL=${YT}`, [[YT, '']]],
  'yaml': [`- title: YouTube\n  url: ${YT}\n- title: Deezer\n  url: ${DZ}`, [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'recherche seule, %s': ['YouTube https://www.youtube.com/results?search_query=%s', [[YT, 'YouTube', YTR]]],
  'entités': ['<a href="https://x.fr/?a=1&amp;b=2">L&#39;&eacute;t&eacute;</a>', [['https://x.fr/?a=1&b=2', "L'été"]]],
  'doublons': [`${YT} YouTube\nhttps://youtube.com YouTube bis\n${DZ} Deezer`, [[YT, 'YouTube'], [DZ, 'Deezer']]],
  'javascript: refusé': ['<a href="javascript:alert(1)">Piège</a><a href="data:text/html,x">D</a>', []],
  'rien': ['Bonjour, pas de lien ici.', []],
  'vide': ['', []],
};

let ko = 0;
for (const [nom, [entree, attendu]] of Object.entries(cas)) {
  const { liens, format } = E.lire(entree);
  const ok = liens.length === attendu.length && attendu.every(([u, t, r], i) => liens[i].u === u && (t === null || liens[i].t === t) && (r === undefined || liens[i].r === r));
  if (!ok) { ko++; console.log(`KO  ${nom} (${format})\n    attendu ${JSON.stringify(attendu)}\n    obtenu  ${JSON.stringify(liens)}`); }
}
const dossiers = E.lire(cas['marque-pages html'][0]).liens.map((l) => l.g).join('|');
if (dossiers !== 'Médias|Médias|') { ko++; console.log('KO  dossiers des marque-pages :', dossiers); }

// Aller-retour : les liens livrés, écrits puis relus, ne bougent pas
const f = path.join(__dirname, '../src/liens.txt');
if (fs.existsSync(f)) {
  const a = E.completer(E.lire(fs.readFileSync(f, 'utf8')).liens), b = E.completer(E.lire(E.enTexte(a, true)).liens);
  if (JSON.stringify(a) !== JSON.stringify(b)) { ko++; const i = a.findIndex((x, k) => JSON.stringify(x) !== JSON.stringify(b[k])); console.log('KO  aller-retour', a[i], b[i]); }
  else console.log(`aller-retour des ${a.length} liens livrés : identique`);
}
// L'éditeur ne perd ni n'abîme rien : relu sans connaître les liens, puis en les connaissant
const delicats = [
  ['http://nas/', 'Mon NAS'], ['http://nas:5000/', 'NAS, administration'], ['https://a.fr/x;jsessionid=12?p=1', 'Compte'], ['https://a.fr/x?f=a|b', 'Filtre'],
  ['https://fr.wikipedia.org/wiki/S.A.R.L.', 'SARL'], ['https://a.fr/1', '(Perso) Mail'], ['https://a.fr/2', '[Pro] CRM'], ['https://a.fr/3', '1. Banque'],
  ['https://a.fr/4', 'Site : essai'], ['https://a.fr/5', 'C# et .NET'], ['https://a.fr/6', 'Achats ; ventes'], ['mailto:moi@exemple.fr', 'M’écrire'],
].map(([u, t]) => ({ u, t, r: '' }));
const durs = [['https://a.fr/7', 'x'.repeat(90)], ['https://a.fr/8', 'Un | deux'], ['https://a.fr/9', '| **'], ['https://a.fr/10', 'https://b.fr/ copie'],
  ['http://a.fr/7', 'Doublon sans s'], ['https://a.fr/11', '# titre']].map(([u, t]) => ({ u, t, r: '' }));
durs.push({ u: 'https://a.fr/12', t: 'Cherche', r: 'https://ailleurs.com/?q={R}' });
const relu = (l, connus) => E.completer(E.lire(E.enTexte(l, true), connus).liens, [], false);
const juste = (nom, ok, vu) => { points++; if (!ok) { ko++; console.log('KO  ' + nom, vu === undefined ? '' : JSON.stringify(vu)); } };
let points = 0;
for (const l of delicats) { const r = relu([l]); juste('relu seul : ' + l.t, JSON.stringify(r) === JSON.stringify([l]), r); }
const tous = [...delicats, ...durs];
juste('relu en connaissant les liens', JSON.stringify(relu(tous, tous)) === JSON.stringify(tous), relu(tous, tous));
const plus = E.lire(E.enTexte(tous) + '\n<a href="https://neuf.fr/">Neuf</a>\nhttps://a.fr/2 Encore lui', tous).liens;
juste('collage sous des liens connus', plus.length === tous.length + 1 && plus.at(-1).u === 'https://neuf.fr/' && plus.at(-1).t === 'Neuf', plus.slice(-2));
const change = E.lire('https://a.fr/7 Titre court\nhttps://a.fr/8 Un | deux', durs).liens;
juste('titre changé', change.length === 2 && change[0].t === 'Titre court' && change[1].t === 'Un | deux', change);
const cherche = E.lire('https://a.fr/12 Cherche\n    https://autre.org/?q={R}', durs).liens;
juste('recherche changée', cherche.length === 1 && cherche[0].r === 'https://autre.org/?q={R}', cherche);
juste('recherche ôtée', E.lire('https://a.fr/12 Cherche', durs).liens[0].r === '');
for (const x of ['javascript:alert(1)', 'data:text/html,x', 'file:///c:/x', '', null, 'rien']) juste('refusé : ' + x, E.exacte(x) === '');
for (const x of ['http://nas/', 'https://fr.wikipedia.org/wiki/S.A.R.L.', 'https://a.fr/x?f=a|b', 'https://a.fr/?q={R}']) juste('gardé : ' + x, E.exacte(x) === x);

// Nom proposé par le bouton d'ajout : court, sans le nom du site hors de l'accueil
const nomCourt = require('../src/extension/nom-court.js');
for (const [u, t, attendu] of [
  ['https://julienweb.fr/', 'Création site internet Pantin — JulienWeb.fr Studio', 'JulienWeb.fr Studio'], ['https://fr.wikipedia.org/wiki/Pantin', 'Pantin — Wikipédia', 'Pantin'],
  ['https://fr.wikipedia.org/wiki/France', 'Café de France — Wikipédia', 'Café de France'], ['https://www.exemple.fr/a', '(3) Le jardin d’essai', 'Le jardin d’essai'], ['https://www.exemple.fr/a', '', ''],
  ['https://www.exemple.fr/a', 'Une recette de tarte aux pommes de ma grand-mère normande', 'Une recette de tarte aux pommes de ma…'], ['https://www.exemple.fr/', 'Exemple | Un site', 'Exemple'], ['https://www.exemple.fr/a', 'Exemple', 'Exemple'],
]) juste('nom court : ' + t, nomCourt(t, u) === attendu, nomCourt(t, u));

// Recherche d'un site, tirée d'une page de résultats par le bouton d'ajout
const { reconnaitreRecherche, memeRecherche, nomDuSite } = require('../src/extension/recherche.js');
for (const [u, t, attendu, nom] of [
  ['https://www.youtube.com/results?search_query=miles+davis&sp=EgIQAQ%253D%253D', '(2) miles davis - YouTube', 'https://www.youtube.com/results?search_query={R}', 'YouTube'],
  ['https://www.google.com/search?q=jazz&sxsrf=ABC123def&ei=x1Y2&oq=jazz&udm=2', 'jazz - Recherche Google', 'https://www.google.com/search?q={R}&udm=2', 'Google'],
  ['https://www.amazon.fr/s?k=velo&crid=2V9X8&sprefix=velo%2Caps%2C100&ref=nb_sb_noss_1', 'Amazon.fr : velo', 'https://www.amazon.fr/s?k={R}', 'Amazon.fr'],
  ['https://www.leboncoin.fr/recherche?text=v%C3%A9lo&page=3', 'Annonces Ventes : toute la France', 'https://www.leboncoin.fr/recherche?text={R}', ''],
  ['https://julienweb.fr/?s=wordpress', 'Vous avez cherché wordpress', 'https://julienweb.fr/?s={R}', ''],
  ['https://open.spotify.com/search/miles%20davis/tracks', 'Spotify – Recherche', 'https://open.spotify.com/search/{R}/tracks', 'Spotify'],
  ['https://www.marmiton.org/recettes/recherche.aspx?aqt=tarte&page=2', 'Recettes de tarte', 'https://www.marmiton.org/recettes/recherche.aspx?aqt={R}'], ['https://basta.media/spip.php?page=recherche&recherche=eau', 'Résultats', 'https://basta.media/spip.php?page=recherche&recherche={R}'], ['https://www.airbnb.fr/s/Nantes/homes', 'Airbnb | Nantes - Locations', 'https://www.airbnb.fr/s/{R}/homes', 'Airbnb'], ['https://a.fr/s/reglages', 'Mon compte', null], ['https://a.fr/article?slug=search-engine&ville=Nantes', 'Nantes, la ville', null], ['https://x.com/julien/status/12?s=20', 'Julien sur X', null], ['https://exemple.fr/?p=123', 'Un article', null],
  ['https://fr.wikipedia.org/w/index.php?title=Jazz&action=edit', 'Jazz — Wikipédia', null], ['https://www.youtube.com/watch?v=abcd', 'Jazz - YouTube', null], ['https://www.google.com/url?q=https://a.fr/', 'Google', null], ['https://a.fr/search?q=', 'Recherche', null], ['https://github.com/search/advanced', 'Advanced search', null], ['https://a.fr/blog/recherche/le-cancer', 'Actualités', null],
]) { const r = reconnaitreRecherche(u, t); juste('recherche : ' + u, (r?.r ?? null) === attendu && (attendu === null || E.exacte(r.r) === r.r), r); if (nom !== undefined) juste('nom du site : ' + t, nomDuSite(t, u, r?.mots || '') === nom, nomDuSite(t, u, r?.mots || '')); }
// Les adresses de recherche de la liste d'origine, remplies puis relues
const rech = [...new Set(fs.readFileSync(path.join(__dirname, '../src/liens.txt'), 'utf8').match(/^\s+https?:\S*\{R\}\S*/gm).map((x) => x.trim()))], ratees = rech.filter((r) => !memeRecherche(r, reconnaitreRecherche(r.replaceAll('{R}', 'miles%20davis'), 'miles davis')?.r));
juste('recherches de la liste d\'origine', ratees.length <= 10, ratees);
console.log(`recherches de la liste d'origine : ${rech.length - ratees.length} sur ${rech.length} reconnues ; non reconnues :\n  ${ratees.join('\n  ')}`);

// Les fichiers de 2011 sont relus par le même chemin
const vieux = path.join(__dirname, '../v1-2011/js/sitesDatas.js');
if (fs.existsSync(vieux)) { const r = E.lire(fs.readFileSync(vieux, 'utf8')); console.log(`fichier de 2011 : ${r.liens.length} liens, format ${r.format}, ${new Set(r.liens.map((l) => l.g)).size} dossiers`); if (r.liens.length < 150) ko++; }
// Vitesse : 5 000 liens
const gros = Array.from({ length: 5000 }, (_, i) => `https://exemple${i}.fr/ Titre ${i}`).join('\n');
const t0 = performance.now(); const n = E.lire(gros).liens.length; console.log(`${n} liens lus en ${Math.round(performance.now() - t0)} ms`);
console.log(`${Object.keys(cas).length + 1 + points - ko} contrôles justes, ${ko} en échec`);
process.exit(ko ? 1 : 0);
