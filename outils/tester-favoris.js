#!/usr/bin/env node
/*
 * « Importer mes favoris » : les règles de rangement, puis la fenêtre dans un Chrome invisible au profil neuf, avec des favoris et un historique fabriqués ici.
 * La fenêtre d'accord de Chrome ne se clique pas par le débogage : le refus est joué à sa place, et l'import tourne dans une copie de
 * l'extension où les deux autorisations sont données d'office. Le vrai accord est contrôlé dans Firefox par tester-extension-firefox.js.
 * node outils/tester-favoris.js <dossier de travail> [dossier de l'extension]
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const ext = path.resolve(process.argv[3] || path.join(__dirname, '..', 'extension', 'chrome')), profil = profilJetable(travail, 'profil-favoris-'), copie = profilJetable(travail, 'ext-favoris-');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, ok && String(detail).length > 200 ? '' : detail); };
const egal = (nom, a, b) => voir(nom, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));

// 1. Les règles, sans navigateur
{
  const F = require('../src/extension/favoris.js'), lien = (title, url) => ({ title, url }), d = (title, ...children) => ({ title, children });
  const arbre = [d('', d('Barre de favoris', lien('Accueil du site', 'https://site.example/'), lien('Script', 'javascript:alert(1)'), lien('Réglages', 'chrome://settings'),
    d('Travail', lien('Un', 'https://un.example/a'), lien('Deux', 'https://deux.example/b'), lien('Trois', 'https://trois.example/c'), d('Petit', lien('Quatre', 'https://quatre.example/d'))),
    d('Seul', lien('Cinq', 'https://cinq.example/e')), { title: '', url: 'data:', type: 'separator' }, d('Vide')), d('Autres favoris', lien('Encore un', 'https://un.example/a')))];
  const lus = F.lire(arbre); egal('lecture : adresses web seulement, sans doublon', lus.map((l) => l.t), ['Accueil du site', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq']);
  egal('lecture : dossiers du navigateur laissés de côté', lus.map((l) => l.chemin.join('/')), ['', 'Travail', 'Travail', 'Travail', 'Travail/Petit', 'Seul']);
  const visites = [['https://site.example/', 2], ['https://site.example/page', 5], ['https://un.example/a#haut', 1], ['https://un.example/a', 3], ['https://un.example/autre', 50], ['https://trois.example/c', 9], ['file:///C:/a.html', 7]].map(([url, visitCount]) => ({ url, visitCount }));
  const comptes = F.compter(lus, visites); egal('visites : tout le site pour un accueil, la page seule sinon', comptes.map((l) => l.n), [7, 4, 0, 9, 0, 0]);
  const r = F.proposer(comptes, [{ id: 'x', n: 'Ma carte', p: 'toutes', l: [{ u: 'https://deux.example/b', t: 'Deux' }] }, { id: 'y', n: 'TRAVAIL', p: 'bleue', l: [] }]);
  egal('cartes : une par dossier, petits dossiers regroupés, plus visités d\'abord', r.groupes.map((g) => [g.id, g.n, g.l.map((l) => l.t)]), [[null, 'Travail', ['Trois', 'Un', 'Quatre']], [null, 'Mes favoris', ['Accueil du site', 'Cinq']]]);
  egal('doublons écartés, avec leur carte', r.deja.map((l) => [l.t, l.carte]), [['Deux', 'Ma carte']]);
  egal('second import : la carte du même nom sert encore', F.proposer(comptes, [{ id: 'z', n: 'travail', p: 'toutes', l: [] }]).groupes[0].id, 'z');
  egal('aucun favori', F.proposer(F.compter(F.lire([d('', d('Barre'))]), []), []), { groupes: [], deja: [] });
}

// 2. La fenêtre, dans Chrome
(async () => {
  fs.cpSync(ext, copie, { recursive: true }); const fm = path.join(copie, 'manifest.json'), m = JSON.parse(fs.readFileSync(fm, 'utf8'));
  egal('manifeste : favoris et historique facultatifs', [m.optional_permissions, m.permissions], [['bookmarks', 'history'], ['activeTab', 'search', 'storage']]);
  m.permissions.push(...m.optional_permissions); delete m.optional_permissions; fs.writeFileSync(fm, JSON.stringify(m));
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, '--window-size=1400,950', '--no-first-run', '--force-device-scale-factor=1', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, reste = ''; const att = new Map(), journal = [], vues = [];
  const dire = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; att.set(id, (x) => (x.error ? ko(new Error(`${method} : ${x.error.message}`)) : ok(x.result))); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  p.stdio[4].on('data', (d) => {
    reste += d; const lots = reste.split('\0'); reste = lots.pop();
    for (const x of lots.map((y) => JSON.parse(y))) {
      if (x.id) { att.get(x.id)?.(x); att.delete(x.id); } else if (x.method === 'Runtime.exceptionThrown') journal.push(x.params.exceptionDetails.exception?.description || x.params.exceptionDetails.text); else if (x.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(x.params.type)) journal.push(x.params.args.map((a) => a.value ?? a.description).join(' ')); else if (x.method === 'Log.entryAdded' && x.params.entry.level !== 'info') journal.push(x.params.entry.text); else if (x.method === 'Network.requestWillBeSent') vues.push(x.params.request.url);
    }
  });
  const bientot = async (o, expression, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms; await w(100)) if (await o.ev(expression).catch(() => false)) return true; return false; };
  const ouvrir = async (url) => {
    const { targetId } = await dire('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const x of ['Page', 'Runtime', 'Log', 'Network']) await dire(x + '.enable', {}, s);
    await dire('Page.navigate', { url }, s);
    const o = { s, ev: async (expression) => { const r = await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; }, image: async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')) };
    await bientot(o, "document.readyState === 'complete' && !!document.querySelector('#fa-ouvrir')", 15000); await o.ev("localStorage.setItem('fws-guide', '0'); document.querySelector('#guide')?.hidePopover?.()"); return o;
  };
  const clic = (o, x) => o.ev(`document.querySelector(${JSON.stringify(x)}).click()`);
  const VUE = `(() => { const d = document.querySelector('#d-favoris'); return { etape: [...d.querySelectorAll('[data-etape]')].filter((e) => !e.hidden).map((e) => e.dataset.etape).join(), dit: d.querySelector('#fa-dit').textContent, bilan: d.querySelector('#fa-bilan').textContent, deja: d.querySelector('#fa-deja').hidden ? '' : d.querySelector('#fa-deja').textContent, ok: !d.querySelector('#fa-ok').disabled,
    cartes: [...d.querySelectorAll('#fa-cartes section')].map((s) => ({ n: s.querySelector('.fa-tete b').textContent, genre: s.querySelector('.fa-tete small').textContent, l: [...s.querySelectorAll('li')].map((l) => [l.querySelector('b').textContent, l.querySelector('.fa-n')?.textContent ?? null, l.querySelector('input').checked]) })) }; })()`;
  const TENUES = "document.querySelector('#d-favoris #fa-cartes section') !== null";
  try {
    // La vraie extension : rien de lisible sans accord, un refus se dit simplement
    const vraie = (await dire('Extensions.loadUnpacked', { path: ext })).id, r = await ouvrir(`chrome-extension://${vraie}/index.html?saisie`);
    voir('sans accord, ni favoris ni historique', await r.ev("chrome.bookmarks === undefined && chrome.history === undefined && chrome.permissions.contains({ permissions: ['bookmarks'] }).then((x) => !x)"));
    await r.ev('window.demandes = []; chrome.permissions.request = (x) => { demandes.push(x.permissions.join()); return new Promise((ok) => { window.repondre = ok; }); }; 0');
    await clic(r, '[data-agir=ajouter]'); await r.image('favoris-0-entree.png'); voir('rien de demandé avant le clic sur le bouton', await r.ev("demandes.length === 0 && document.querySelector('#fa-ouvrir').checkVisibility()"));
    await clic(r, '#fa-ouvrir'); let v = await r.ev(VUE); voir('un clic : la demande part, la fenêtre l\'explique', await r.ev('demandes.length') === 1 && v.etape === 'accord' && !v.ok && await r.ev("document.querySelector('#d-favoris').open && !document.querySelector('#editeur').open"), JSON.stringify(v));
    await r.image('favoris-1-accord.png');
    await r.ev('repondre(false)'); await w(200); v = await r.ev(VUE); voir('refus : message, rien ne casse', v.etape === 'accord' && v.dit.startsWith('Accès refusé, rien n\'a été lu.'), v.dit); await r.image('favoris-2-refus.png');
    await clic(r, '[data-fa=favoris]'); await r.ev('repondre(false)'); await w(200); egal('demandes : les deux, ou les favoris seuls', await r.ev('demandes'), ['bookmarks,history', 'bookmarks']);
    await clic(r, '#d-favoris .d-pied [data-fermer]'); await w(200); voir('refus : rien d\'enregistré', await r.ev("!document.querySelector('#d-favoris').open && localStorage.getItem('fws-cartes') === null"));
    await clic(r, '.carte [data-agir=modifier]'); voir('bouton absent quand on modifie une carte', await r.ev("document.querySelector('#editeur').open && !document.querySelector('#fa-ouvrir').checkVisibility()"));

    // La copie, autorisations données : favoris fabriqués, historique encore vide
    const essai = (await dire('Extensions.loadUnpacked', { path: copie })).id, url = `chrome-extension://${essai}/index.html?saisie`; let o = await ouvrir(url);
    await o.ev(`(async () => {
      const B = chrome.bookmarks, dossier = async (parentId, title) => (await B.create({ parentId, title })).id, lien = (parentId, title, url) => B.create({ parentId, title, url });
      const t = await dossier('1', 'Travail'); for (let i = 1; i <= 30; i++) await lien(t, 'Outil ' + i, 'https://outil' + i + '.example/page');
      const c = await dossier('2', 'Cuisine <b>'); for (const x of ['pain', 'soupe', 'tarte']) await lien(c, 'Recette ' + x, 'https://cuisine.example/' + x);
      await lien('1', 'GitHub', 'https://github.com/'); await lien('1', 'Journal', 'https://journal.example/'); await lien('1', 'Marque-page actif', 'javascript:void(0)'); })()`);
    await clic(o, '[data-agir=ajouter]'); await clic(o, '#fa-ouvrir'); voir('accès déjà donné : lecture directe', await bientot(o, TENUES)); v = await o.ev(VUE);
    voir('historique vide : les favoris seuls, rien de coché, aucun nombre', v.etape === 'choix' && !v.ok && v.cartes.flatMap((c) => c.l).length === 34 && v.cartes.every((c) => c.l.every((l) => l[1] === null && !l[2])), JSON.stringify(v)); await o.image('favoris-3-sans-visites.png');
    await o.ev("document.querySelector('#d-favoris').close()");

    // Un historique fabriqué : des visites datées de maintenant
    await o.ev(`(async () => { const H = chrome.history, aller = async (url, n) => { for (let i = 0; i < n; i++) await H.addUrl({ url }); };
      for (let i = 1; i <= 28; i++) await aller('https://outil' + i + '.example/page', 1 + (i % 3)); await aller('https://cuisine.example/soupe', 9); await aller('https://journal.example/', 2); await aller('https://journal.example/article', 4); await aller('https://secret.example/jamais-montre', 12); })()`);
    await clic(o, '#fa-ouvrir'); await bientot(o, TENUES); v = await o.ev(VUE); await o.image('favoris-4-choix.png');
    egal('les plus visités d\'abord, avec leur nombre', [v.cartes.map((c) => c.n), v.cartes.find((c) => c.n === 'Cuisine <b>')?.l, v.cartes.find((c) => c.n === 'Mes favoris')?.l], [['Cuisine <b>', 'Mes favoris', 'Travail'], [['Recette soupe', '9 visites', true]], [['Journal', '6 visites', true]]]);
    voir('24 liens cochés au départ', v.bilan === '24 liens dans 3 cartes' && v.cartes.flatMap((c) => c.l).filter((l) => l[2]).length === 24, v.bilan);
    voir('favori déjà dans une carte : écarté et dit', /^1 favori déjà dans vos cartes/.test(v.deja) && v.deja.includes('GitHub'), v.deja);
    await clic(o, '#fa-jamais'); voir('favoris sans visite : à la demande', (await o.ev(VUE)).cartes.flatMap((c) => c.l).length === 34); await clic(o, '#fa-jamais');
    await o.ev("(() => { const s = document.querySelector('#fa-combien'); s.value = '12'; s.dispatchEvent(new Event('change', { bubbles: true })); })()"); voir('12 premiers', (await o.ev(VUE)).bilan.startsWith('12 liens'), (await o.ev(VUE)).bilan);
    await o.ev("document.querySelectorAll('#fa-cartes [data-g]').forEach((b) => { if (b.checked || b.indeterminate) { b.checked = true; b.click(); } })"); v = await o.ev(VUE); voir('tout décoché : rien à ajouter', !v.ok && v.bilan === 'Cochez les liens à ajouter.', v.bilan);
    await clic(o, '#d-favoris .d-pied [data-fermer]'); await w(200); voir('fermée sans valider : cartes intactes', await o.ev("localStorage.getItem('fws-cartes') === null && document.querySelectorAll('.carte').length === 49 && document.querySelector('#fa-cartes').textContent === ''"));

    // Import, annulation, second import
    const importer = async () => { await clic(o, '#fa-ouvrir'); await bientot(o, TENUES); const x = await o.ev(VUE); await clic(o, '#fa-ok'); await w(400); return x; };
    const LIENS = "[...document.querySelectorAll('.carte')].filter((c) => ['Travail', 'Cuisine <b>', 'Mes favoris'].includes(c.querySelector('h2').textContent)).map((c) => c.querySelectorAll('li a').length)";
    await importer(); const faits = await o.ev(LIENS); voir('import : trois cartes, 24 liens', faits.length === 3 && faits.reduce((a, b) => a + b, 0) === 24, JSON.stringify(faits)); await o.image('favoris-5-page.png');
    const garde = await o.ev("chrome.storage.local.get(null).then((x) => JSON.stringify(localStorage) + JSON.stringify(x))"); voir('enregistré : les liens cochés, ni visite ni autre page', garde.includes('cuisine.example/soupe') && !/visite|secret\.example|cuisine\.example\/pain/.test(garde));
    egal('enregistré : les cartes sont sur les trois pages, sans nombre de visites', await o.ev("JSON.parse(localStorage.getItem('fws-cartes')).filter((c) => c.n === 'Cuisine <b>').map((c) => [c.p, c.l])"), [['toutes', [{ u: 'https://cuisine.example/soupe', t: 'Recette soupe', r: '' }]]]);
    await o.ev("[...document.querySelectorAll('button')].find((b) => b.textContent === 'Annuler' && !b.closest('dialog')).click()"); await w(300); voir('« Annuler » retire tout d\'un coup', (await o.ev(LIENS)).length === 0 && await o.ev("document.querySelectorAll('.carte').length") === 49);
    await importer(); v = await importer(); voir('second import : même carte, sans doublon', v.cartes.find((c) => c.n === 'Travail')?.genre === 'Carte déjà là' && (await o.ev(LIENS)).length === 3 && await o.ev("(() => { const u = [...document.querySelectorAll('.carte li a')].map((a) => a.href).filter((x) => x.includes('outil')); return u.length === 28 && new Set(u).size === 28; })()"), JSON.stringify(v.cartes.map((c) => [c.n, c.genre, c.l.length])));
    // Chrome note aussi les pages de l'extension dans l'historique : seules les adresses web fabriquées ci-dessus sont comptées
    egal('favoris et historique du navigateur intacts', await o.ev("Promise.all([chrome.bookmarks.search('example'), chrome.history.search({ text: '', startTime: 0, maxResults: 1000 })]).then(([b, h]) => [b.length, h.filter((x) => x.url.startsWith('https:')).length])"), [34, 32]);
    const dehors = vues.filter((u) => !/^(chrome-extension|data|blob|about|chrome):/.test(u)); voir('aucun appel extérieur', vues.some((u) => u.startsWith('chrome-extension:')) && !dehors.length, `${vues.length} requêtes vues ${dehors.join(' ')}`);
    voir('journal vide', !journal.length, [...new Set(journal)].join(' | ').slice(0, 600));
  } catch (e) { echecs++; console.log('ÉCHEC', e.stack); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); await dire('Browser.close').catch(() => {}); p.kill(); process.exit(echecs ? 1 : 0);
})();
