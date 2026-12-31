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
// Les fichiers de 2011 sont relus par le même chemin
const vieux = path.join(__dirname, '../v1-2011/js/sitesDatas.js');
if (fs.existsSync(vieux)) { const r = E.lire(fs.readFileSync(vieux, 'utf8')); console.log(`fichier de 2011 : ${r.liens.length} liens, format ${r.format}, ${new Set(r.liens.map((l) => l.g)).size} dossiers`); if (r.liens.length < 150) ko++; }
// Vitesse : 5 000 liens
const gros = Array.from({ length: 5000 }, (_, i) => `https://exemple${i}.fr/ Titre ${i}`).join('\n');
const t0 = performance.now(); const n = E.lire(gros).liens.length; console.log(`${n} liens lus en ${Math.round(performance.now() - t0)} ms`);
console.log(`${Object.keys(cas).length + 1 - ko} contrôles justes, ${ko} en échec`);
process.exit(ko ? 1 : 0);
