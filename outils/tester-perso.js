#!/usr/bin/env node
/*
 * Liens personnels : sur les trois pages, ou sur la page choisie ; cartes d'avant la 2.4.0 passées partout, avec « Annuler ».
 * node outils/tester-perso.js <dossier de travail> : Chrome invisible, profil neuf. Environ 15 secondes.
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
fs.mkdirSync(travail, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, ok ? '' : detail); };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9600 + (process.pid % 150);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profilJetable(travail, 'profil-perso-')}`, '--no-first-run', '--window-size=1536,900', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 80 && !v; i++) { await w(250); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
    const s = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; });
    let n = 0; const att = new Map(), journal = [];
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const dire = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; att.set(id, r); s.send(JSON.stringify({ id, method, params, sessionId })); });
    const { result: { targetId } } = await dire('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const d of ['Page', 'Runtime']) await dire(d + '.enable', {}, sessionId);
    const ev = async (expression) => { const r = (await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result; if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n' + expression.slice(0, 200)); return r.result.value; };
    const jusqua = async (expression, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await w(60)) if (await ev(expression).catch(() => false)) return true; return false; };
    const aller = async (u = 'index.html', pret = "typeof FWS === 'object' && window.FWSWidgets && document.querySelectorAll('.carte').length > 10") => { await dire('Page.navigate', { url: base + u }, sessionId); await w(150); return jusqua(pret); };
    const photo = async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, sessionId)).result.data, 'base64'));
    const poser = async (cles) => { await ev(`localStorage.clear(); Object.entries(${JSON.stringify({ 'fws-guide': 0, ...cles })}).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)))`); await aller(); };
    const garde = () => ev("JSON.parse(localStorage.getItem('fws-cartes'))"), avis = () => ev("document.querySelector('#avis span')?.textContent || ''"), clicAvis = () => ev("document.querySelector('#avis button').click()");
    /** Les pages où une carte de ce nom se voit, avec ce lien. */
    const ou = (nom, u) => ev(`(() => { const r = []; for (const c of ['bleue', 'blanche', 'rouge']) { document.querySelector('[data-couleur-choix=' + c + ']').click(); if ([...document.querySelectorAll('.carte')].some((x) => x.offsetWidth && x.querySelector('h2').textContent === ${JSON.stringify(nom)} && x.querySelector('a[href="${u}"]'))) r.push(c); } return r.join(); })()`);
    const page = (c) => ev(`document.querySelector('[data-couleur-choix=${c}]').click()`), ouvrir = () => ev("document.querySelector('[data-agir=ajouter]').click()");
    const ecrire = async (t) => { await ev(`(() => { const t = document.querySelector('#ed-texte'); t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('input')); })()`); await w(200); };
    const choisir = (id, val) => ev(`(() => { const x = document.querySelector('#${id}'); x.value = ${JSON.stringify(val)}; x.dispatchEvent(new Event('change', { bubbles: true })); })()`), enregistrer = async () => { await ev("document.querySelector('#editeur .principal').click()"); await w(100); };
    const PAGE = "(() => { const x = document.querySelector('#ed-couleur'); return x.value + (x.disabled ? ' figée' : '') + (x.offsetWidth ? '' : ' cachée'); })()";

    voir('page prête', await aller()); await poser({});
    const defaut = await ev('FWS_DEFAUT'), nb = (v) => v.reduce((k, c) => k + c.l.length, 0);

    // Ajouter des liens
    await page('rouge'); await ouvrir(); voir('ajout : « Page » visible, sur les trois', await ev(PAGE) === 'toutes', await ev(PAGE));
    voir('ajout : mêmes champs que « Modifier », éteints quand la carte existe déjà', await ev("(() => { const q = (s) => document.querySelector(s), d = q('#ed-dest'), vu = () => [q('#ed-p-nom').hidden, q('#ed-page').disabled, q('#ed-couleur').disabled].join(), va = (v) => { d.value = v; d.dispatchEvent(new Event('change')); return vu(); }; const a = vu(), b = va([...d.options].find((o) => o.value && o.value !== '+').value); return a === 'false,false,false' && b === 'true,true,true' && va('') === a; })()"));
    voir('ajout : cartes rangées par page', (await ev("[...document.querySelectorAll('#ed-dest optgroup')].map((x) => x.label).join()")) === 'Sur les trois pages,Page rouge seulement' && await ev("document.querySelectorAll('#ed-dest option').length >= 1 + [...document.querySelectorAll('.carte')].filter((c) => c.offsetWidth).length"), await ev("[...document.querySelectorAll('#ed-dest optgroup')].map((x) => x.label).join()"));
    await ecrire('https://perso.exemple/ Perso'); await photo('ajout.png'); await enregistrer(); voir('ajout : le message dit où', await avis() === '1 lien enregistré dans Mes liens, sur les trois pages.', await avis());
    voir('ajout depuis la page rouge : visible sur les trois pages', await ou('Mes liens', 'https://perso.exemple/') === 'bleue,blanche,rouge', await ou('Mes liens', 'https://perso.exemple/'));
    await page('blanche'); await ouvrir(); await ecrire('https://perso2.exemple/ Perso 2'); await enregistrer(); voir('second ajout : même carte, pas de doublon', (await garde()).filter((c) => c.n === 'Mes liens').length === 1 && await ou('Mes liens', 'https://perso2.exemple/') === 'bleue,blanche,rouge');
    await page('bleue'); await ouvrir(); await choisir('ed-couleur', 'rouge'); await ecrire('https://rouge.exemple/ Rouge'); await enregistrer(); voir('ajout réservé à la page rouge : dit et respecté', await avis() === '1 lien enregistré dans Mes liens, page rouge seulement.' && await ou('Mes liens', 'https://rouge.exemple/') === 'rouge', await avis());
    await aller(); voir('page choisie : gardée au retour, sans message', await ou('Mes liens', 'https://rouge.exemple/') === 'rouge' && !await avis(), await avis());
    await page('bleue'); await ouvrir(); await choisir('ed-couleur', 'blanche'); await choisir('ed-dest', 'ia'); const p1 = await ev(PAGE); await photo('ajout-carte.png'); await choisir('ed-dest', ''); const p2 = await ev(PAGE); voir('carte existante : sa page est montrée, sans pouvoir la changer ici', p1 === 'bleue figée' && p2 === 'blanche', p1 + ' / ' + p2);
    await choisir('ed-dest', 'ia'); await ecrire('https://ia.exemple/ Mon IA'); await enregistrer(); voir('lien dans une carte livrée : il reste avec elle', await avis() === '1 lien enregistré dans IA, page bleue seulement.' && await ou('IA', 'https://ia.exemple/') === 'bleue', await avis());
    await page('bleue'); await ouvrir(); await choisir('ed-dest', ''); await ecrire('# Jardin\nhttps://a.exemple/ A\n\n# Cuisine\nhttps://b.exemple/ B'); await choisir('ed-dest', '+'); await enregistrer(); voir('une carte par dossier : partout', await ou('Jardin', 'https://a.exemple/') === 'bleue,blanche,rouge' && await ou('Cuisine', 'https://b.exemple/') === 'bleue,blanche,rouge', JSON.stringify((await garde()).slice(-3)));
    await page('bleue'); await ev("document.querySelector('[data-agir=organiser]').click(); document.querySelector('#haut .nouvelle').click()"); const p3 = await ev(PAGE); await ev("document.querySelector('#ed-nom').value = 'Neuve'"); await ecrire('https://neuve.exemple/ N'); await enregistrer(); await ev("document.querySelector('[data-agir=organiser]').click()"); voir('« Nouvelle carte » : partout', p3 === 'toutes' && await ou('Neuve', 'https://neuve.exemple/') === 'bleue,blanche,rouge', p3);
    await page('bleue'); await ouvrir(); await choisir('ed-couleur', 'rouge'); await ecrire('https://z.exemple/ Z'); await ev("document.querySelector('#editeur [data-fermer]').click()"); await jusqua("/Les reprendre/.test(document.querySelector('#avis').textContent)", 3000); await clicAvis(); await w(200); voir('ajout fermé par erreur : la page choisie revient aussi', await ev(PAGE) === 'rouge', await ev(PAGE)); await ev("document.querySelector('#ed-texte').value = ''; document.querySelector('#editeur [data-fermer]').click()");

    // Cartes d'avant la 2.4.0
    const perso = (id, nom, pg, u, plus) => ({ id, n: nom, z: 'bas', p: pg, l: [{ u, t: nom, r: '' }], ...plus }), A = perso('cmjv0abcd', 'Ma bleue', 'bleue', 'https://un.exemple/'), B = perso('cmjv0abcdx7f', 'Ma rouge', 'rouge', 'https://deux.exemple/'), C = perso('cmjv0abce', 'Partout', 'toutes', 'https://trois.exemple/'), D = perso('cmjv0abcf', 'Choisie', 'blanche', 'https://quatre.exemple/', { f: 1 });
    const avant = [...defaut, A, B, C, D]; await poser({ 'fws-cartes': avant }); let g = await garde(); const dit = await avis(), de = (v, id) => v.find((c) => c.id === id)?.p; await photo('mise-a-jour.png');
    voir('mise à jour : cartes personnelles partout, et c’est dit', de(g, A.id) === 'toutes' && de(g, B.id) === 'toutes' && dit === 'Vos 2 cartes personnelles se voient maintenant sur les trois pages.', dit);
    voir('mise à jour : page choisie et cartes livrées inchangées', de(g, D.id) === 'blanche' && defaut.every((c) => de(g, c.id) === c.p)); voir('mise à jour : aucun lien perdu, même ordre', nb(g) === nb(avant) && g.map((c) => c.id).join() === avant.map((c) => c.id).join() && JSON.stringify(g.map((c) => c.l)) === JSON.stringify(avant.map((c) => c.l)));
    voir('mise à jour : visibles sur les trois pages', await ou('Ma rouge', 'https://deux.exemple/') === 'bleue,blanche,rouge'); await aller(); voir('mise à jour : dite une seule fois', !await avis(), await avis());
    await poser({ 'fws-cartes': avant }); await clicAvis(); await w(100); g = await garde(); voir('« Annuler » : chaque carte reprend sa page', de(g, A.id) === 'bleue' && de(g, B.id) === 'rouge' && nb(g) === nb(avant)); await aller(); voir('« Annuler » : respecté au retour', de(await garde(), B.id) === 'rouge' && !await avis(), await avis());
    await poser({}); voir('première ouverture : rien d’écrit, rien de dit', await garde() === null && !await avis(), await avis());

    // Export d'avant, rétabli depuis les réglages
    await poser({ 'fws-cartes': [...defaut, D] }); await aller('reglages.html#donnees', "document.querySelectorAll('#cartes li').length > 10 && document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length > 100");
    await ev(`(() => { HTMLInputElement.prototype.click = () => {}; document.querySelector('[data-agir=importer]').click(); const x = document.querySelector('#fichier'), d = new DataTransfer(); d.items.add(new File([${JSON.stringify(JSON.stringify({ fws: 2, cartes: avant }))}], 'e.json')); x.files = d.files; x.dispatchEvent(new Event('change', { bubbles: true })); })()`); await w(400);
    g = await garde(); voir('export rétabli : cartes personnelles partout, page choisie gardée', nb(g) === nb(avant) && de(g, A.id) === 'toutes' && de(g, D.id) === 'blanche' && g.find((c) => c.id === D.id).f === 1);
    voir('réglages : une carte des trois pages est dans chaque onglet', await ev("['bleue', 'blanche', 'rouge'].every((k) => { document.querySelector(`[data-onglet=${k}]`).click(); return [...document.querySelectorAll('#cartes li')].some((l) => l.textContent.includes('Ma rouge') && l.textContent.includes('3 pages')); })"));
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
