#!/usr/bin/env node
/*
 * Charge extension/firefox dans un Firefox sans fenêtre au profil neuf et vérifie ses fonctions propres.
 * node outils/tester-extension-firefox.js <dossier de travail> <firefox.exe> [dossier de l'extension]
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), http = require('http'), net = require('net'), path = require('path');
const [travail, FIREFOX, DOSSIER] = process.argv.slice(2); if (!travail || !FIREFOX) { console.error('Attendu : <dossier de travail> <firefox.exe>'); process.exit(2); }
// Celui du Microsoft Store est le Firefox personnel de Julien, soupçonné dans cinq écrans bleus le 31/12/2026 : jamais lancé en automatique
if (/WindowsApps/i.test(FIREFOX)) { console.error('Firefox du Store refusé. Prendre C:/Program Files/Mozilla Firefox/firefox.exe'); process.exit(2); }
const PORT = 2900 + (process.pid % 900), ext = path.resolve(DOSSIER || path.join(__dirname, '..', 'extension', 'firefox')), profil = profilJetable(travail, 'profil-ff-');
const PREFS = { 'marionette.port': PORT, 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false, 'browser.aboutwelcome.enabled': false, 'browser.startup.homepage_override.mstone': 'ignore', 'app.update.enabled': false, 'toolkit.telemetry.reportingpolicy.firstRun': false };
fs.writeFileSync(path.join(profil, 'user.js'), Object.entries(PREFS).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<title>(3) Le jardin d’essai</title><h1>Le jardin</h1>'); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const jardin = `http://127.0.0.1:${srv.address().port}/tomates`;
  const p = spawn(FIREFOX, ['-headless', '-marionette', '-no-remote', '-profile', path.resolve(profil), '-width', '1400', '-height', '900', 'about:blank'], { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
  let mort = null; p.on('error', (e) => { mort = e; }); let s;
  try {
    for (let i = 0; i < 160 && !s; i++) { if (mort) throw mort; await w(250); s = await new Promise((r) => { const c = net.connect(PORT, '127.0.0.1', () => r(c)); c.on('error', () => r(null)); }); }
    if (!s) throw new Error('Firefox ne répond pas');
    // Marionette : « longueur:[type, id, commande, paramètres] »
    let tampon = Buffer.alloc(0), n = 0; const att = new Map();
    s.on('error', () => {}); s.on('data', (d) => { tampon = Buffer.concat([tampon, d]); for (;;) { const i = tampon.indexOf(58); if (i < 0) return; const l = Number(tampon.subarray(0, i)); if (tampon.length < i + 1 + l) return; const m = JSON.parse(tampon.subarray(i + 1, i + 1 + l)); tampon = tampon.subarray(i + 1 + l); if (Array.isArray(m)) { att.get(m[1])?.(m); att.delete(m[1]); } } });
    const dire = (cmd, params = {}) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m[2] ? ko(new Error(`${cmd} : ${m[2].message}`)) : ok(m[3]?.value ?? m[3]))); const t = Buffer.from(JSON.stringify([0, id, cmd, params])); s.write(Buffer.concat([Buffer.from(t.length + ':'), t])); });
    await dire('WebDriver:NewSession', { capabilities: { alwaysMatch: {} } });
    const lancer = async (contexte, script) => { await dire('Marionette:SetContext', { value: contexte }); return dire('WebDriver:ExecuteAsyncScript', { script: `const fin = arguments[arguments.length - 1]; (async () => { ${script} })().then(fin, (e) => fin('ERREUR ' + e));`, args: [], sandbox: null, newSandbox: true }); };
    const nav = (x) => lancer('chrome', x), page = (x) => lancer('content', x);
    const onglet = async () => { const avant = await dire('WebDriver:GetWindowHandles'); await nav('window.BrowserCommands.openTab();'); await w(2500); const h = (await dire('WebDriver:GetWindowHandles')).find((x) => !avant.includes(x)); await dire('WebDriver:SwitchToWindow', { handle: h, focus: true }); return h; };

    // Attente bornée : sur un ordinateur chargé, une page met parfois plus de trois secondes. Rend la dernière valeur lue, bonne ou non
    const jusqua = async (lire, bon, ms = 20000) => { let v; for (const t = Date.now(); Date.now() - t < ms; await w(250)) { v = await lire().catch((e) => 'ERREUR ' + e.message); if (bon(v)) break; } return v; };

    const id = await dire('Addon:Install', { path: path.resolve(ext), temporary: true }); voir('extension chargée', id === 'fast-web-start@julienweb.fr', id);
    await onglet();
    const adresse = await nav('return gBrowser.selectedBrowser.currentURI.spec;'); voir('le nouvel onglet est la page', /^moz-extension:.*index\.html/.test(adresse), adresse);
    voir("page d'accueil de Firefox", /^moz-extension:.*index\.html/.test(await nav("const { HomePage } = ChromeUtils.importESModule('resource:///modules/HomePage.sys.mjs'); return HomePage.get();")));
    voir('49 cartes, 484 liens', await page("return document.querySelectorAll('.carte').length + '/' + document.querySelectorAll('.carte li a').length;") === '49/484');
    voir('mise en page de départ', await page('return document.documentElement.dataset.mise;') === 'colonnes');
    const barre = await nav('return gURLBar.focused;'); voir('champ prêt à la frappe', await page("return document.activeElement.id === 'q';") && !barre, `barre d'adresse active : ${barre}`);
    voir('moteur du navigateur par défaut', (await page("return document.querySelector('#indice').textContent;")).includes('moteur du navigateur'));
    await page("FWSWidgets.ouvrir();"); await new Promise((r) => setTimeout(r, 800)); await page("document.querySelector('#w-dispo [data-w=ajouter]').click(); document.querySelector('#d-widgets').close();"); await new Promise((r) => setTimeout(r, 4000));
    voir('horloge affichée', await page("return !!document.querySelector('.widget iframe:not(.attend)');"));
    voir('cadre sans accès à la page', await page("try { return document.querySelector('.widget iframe').contentWindow.document === null; } catch { return true; }"));
    console.log('      premier affichage :', await page("return Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime);"), 'ms');
    fs.writeFileSync(path.join(travail, 'ext-firefox.png'), Buffer.from(await dire('WebDriver:TakeScreenshot', { full: false }), 'base64'));

    // Prise en main au premier lancement
    const guide = "const g = document.querySelector('#guide'); return g?.matches(':popover-open') ? g.querySelector('small').textContent : '';";
    const t0 = Date.now(), g1 = await jusqua(() => page(guide), (v) => v === '1 sur 4', 30000); // il attend la première lecture de storage.local, lente sur un profil neuf
    voir('guide au premier lancement', g1 === '1 sur 4', g1 === '1 sur 4' ? `${g1}, attendu ${Date.now() - t0} ms` : g1 + ' ' + JSON.stringify(await page("return { cles: Object.entries(localStorage).map(([k, v]) => k + '=' + v.slice(0, 40)), scripts: [...document.scripts].map((x) => x.src.split('/').pop()), bulle: !!document.querySelector('#guide') };")));
    await page("for (let i = 0; i < 4; i++) document.querySelector('[data-g=apres]').click();"); voir('guide terminé', await jusqua(async () => await page(guide) === '' && await page("return localStorage.getItem('fws-guide');") === '0', Boolean, 5000) === true);

    // Profil neuf : Firefox met parfois plus de dix secondes à ouvrir son stockage. La page attend avant de toucher aux liens, la suite aussi
    voir('stockage ouvert, copie des liens en place', await jusqua(() => page("return localStorage.getItem('FWS-vie') === '1';"), (v) => v === true, 60000) === true, `${Date.now() - t0} ms`);

    // Bouton de la barre d'outils : la fenêtre s'ouvre sur une vraie page, Entrée ajoute le lien
    const accueil = await dire('WebDriver:GetWindowHandle'); await onglet(); await dire('Marionette:SetContext', { value: 'content' }); await dire('WebDriver:Navigate', { url: jardin });
    const visible = await nav("return !!document.querySelector('#nav-bar [id^=\"fast-web-start_julienweb_fr\"]');"); voir('bouton : présent dans la barre d\'outils', visible);
    // Un vrai clic de souris : la commande interne de Firefox (triggerAction) ouvre la fenêtre sans lui donner le clavier
    const rb = await nav("const r = document.querySelector('#nav-bar .unified-extensions-item[id^=\"fast-web-start_julienweb_fr\"], #nav-bar [id^=\"fast-web-start_julienweb_fr\"]').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };");
    await dire('Marionette:SetContext', { value: 'chrome' }); await dire('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x: rb.x, y: rb.y, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
    // Attente bornée : le formulaire doit être rempli, son bouton prêt, avant la touche Entrée
    const FENETRE = "const b = [...document.querySelectorAll('browser')].find((x) => x.currentURI?.spec.endsWith('/ajouter.html')); if (!b) return '';";
    let rempli = ''; for (let i = 0; i < 40 && !rempli; i++) { await w(250); rempli = await nav(FENETRE + " return b.closest('panel')?.state === 'open' && !b.webProgress?.isLoadingDocument ? 'oui' : '';"); } await w(1200);
    const VUE = "const i = await b.browsingContext.currentWindowGlobal.drawSnapshot(null, 1, 'white'); const c = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/png').split(',')[1];";
    const vue = await nav(FENETRE + VUE);
    voir('bouton : la fenêtre s\'ouvre', vue.length > 1000); if (vue) fs.writeFileSync(path.join(travail, 'ajout-firefox.png'), Buffer.from(vue, 'base64'));
    // Ce que voit la fenêtre, lu de l'intérieur : le curseur doit être dans le titre sans aide, une seule touche Entrée suffit
    const DEDANS = FENETRE + " return await new Promise((ok) => { const m = b.messageManager; m.addMessageListener('fws', function f(e) { m.removeMessageListener('fws', f); ok({ ...e.data, cadre: document.activeElement === b, tient: (document.activeElement?.localName || '') + '#' + (document.activeElement?.id || '') }); }); m.loadFrameScript('data:,' + encodeURIComponent(`const d = content.document; sendAsyncMessage('fws', { foyer: d.activeElement.id, clavier: d.hasFocus(), dit: d.querySelector('#dit').textContent })`), false); setTimeout(() => ok({}), 1500); });";
    let etat = {}; for (let i = 0; i < 12 && !(etat.foyer && etat.clavier); i++) { await w(250); etat = await nav(DEDANS) || {}; } voir('bouton : curseur dans le titre', etat.foyer === 'titre' && etat.clavier, JSON.stringify(etat));
    // Sans écran, Firefox garde le clavier pour lui (cadre : false), même quand ajouter.js ne demande aucun curseur : on le donne à la fenêtre.
    // La frappe juste après un vrai clic, dans un Firefox visible, se vérifie donc à la main.
    await nav(FENETRE + ' b.focus(); return true;'); await w(200); etat = await nav(DEDANS) || {}; voir('bouton : le clavier donné, le curseur reste dans le titre', etat.foyer === 'titre' && etat.cadre, JSON.stringify(etat));
    await dire('Marionette:SetContext', { value: 'chrome' }); await dire('WebDriver:PerformActions', { actions: [{ type: 'key', id: 'clavier', actions: [{ type: 'keyDown', value: '\uE007' }, { type: 'keyUp', value: '\uE007' }] }] });
    for (let i = 0; i < 12 && !etat.dit; i++) { await w(250); etat = await nav(DEDANS) || {}; } voir('bouton : ajout annoncé', etat.foyer === 'annuler' && Boolean(etat.dit), JSON.stringify(etat));
    const apres = await nav(FENETRE + VUE);
    if (apres) fs.writeFileSync(path.join(travail, 'ajout-firefox-2.png'), Buffer.from(apres, 'base64'));
    await dire('Marionette:SetContext', { value: 'content' }); await dire('WebDriver:SwitchToWindow', { handle: accueil, focus: true });
    let lien = ''; for (let i = 0; i < 20 && !lien; i++) { await w(250); lien = await page("const a = [...document.querySelectorAll('.carte li a')].find((x) => x.href.endsWith('/tomates')); return a ? a.textContent + ' / ' + a.closest('.carte').querySelector('h2').textContent : '';"); } voir('bouton : lien ajouté, page ouverte à jour', lien === 'Le jardin d’essai / Mes liens', lien);
    await page("localStorage.removeItem('fws-cartes'); localStorage.removeItem('fws-ajout');");

    // Wikipédia éteinte au départ ; l'allumer demande l'accord de Firefox, que l'on refuse ici
    await page("setTimeout(() => location.assign('reglages.html#recherche'), 50);");
    const liensVus = await jusqua(() => page("return location.pathname === '/reglages.html' ? document.querySelector('#vue')?.contentDocument?.querySelectorAll('.carte li a').length ?? -1 : -2;"), (n) => n === 484); voir('réglages : la page est dans le panneau de gauche', liensVus === 484, `${liensVus} liens`);
    voir('Wikipédia éteinte au départ', await page("return !document.querySelector('[data-reg=wiki]').checked;"));
    const { x, y } = await page("const r = document.querySelector('[data-reg=wiki]').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };");
    await dire('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); await w(1200);
    const avis = await nav("const a = window.PopupNotifications.getNotification('addon-webext-permissions'); return a ? 'oui' : 'non';"); voir('Firefox demande l\'accord pour Wikipédia', avis === 'oui', avis);
    await nav("const b = document.querySelector('#addon-webext-permissions-notification'); b?.secondaryButton?.click() ?? b?.button?.click();"); await w(800);
    voir('refus respecté', await page("return !document.querySelector('[data-reg=wiki]').checked && JSON.parse(localStorage.getItem('fws-reglages')).wiki === false;"));
    // DuckDuckGo : même demande, acceptée cette fois ; les suggestions arrivent, puis décocher rend l'accès
    const cocher = async () => { const c = await page("const e = document.querySelector('[data-reg=ddg]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };"); await dire('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', ...c, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); await w(1200); };
    const acces = () => page("return await browser.permissions.contains({ origins: ['https://duckduckgo.com/*'] });");
    await cocher(); voir('DuckDuckGo : accord demandé, aucun accès avant', await nav("return Boolean(window.PopupNotifications.getNotification('addon-webext-permissions'));") === true && await acces() === false);
    await nav("document.querySelector('#addon-webext-permissions-notification').button.click();"); voir('DuckDuckGo : accès donné', await jusqua(acces, (v) => v === true) === true);
    // Tapé dans la page de gauche : les réglages, eux, n'ont pas le droit d'appeler l'extérieur
    await page("const f = document.querySelector('#vue').contentWindow, q = f.document.querySelector('#q'); q.focus(); q.value = 'perpig'; q.dispatchEvent(new f.Event('input', { bubbles: true }));");
    const mots = await jusqua(() => page("return [...document.querySelector('#vue').contentDocument.querySelectorAll('[role=option]')].map((x) => x.textContent).filter((x) => /^perpig/i.test(x));"), (v) => v?.length > 0); voir('DuckDuckGo : suggestions proposées', mots?.length > 0, JSON.stringify(mots).slice(0, 160));
    await cocher(); voir('DuckDuckGo : décocher rend l’accès', await jusqua(acces, (v) => v === false) === false);
    fs.writeFileSync(path.join(travail, 'ext-firefox-reglages.png'), Buffer.from(await dire('WebDriver:TakeScreenshot', { full: false }), 'base64'));

    // « Importer mes favoris » : marque-pages et historique fabriqués dans ce profil neuf ; le vrai accord de Firefox, refusé puis donné
    await nav(`const { PlacesUtils: P } = ChromeUtils.importESModule('resource://gre/modules/PlacesUtils.sys.mjs'), lien = (x, n) => ({ title: x + ' ' + n, url: 'https://' + x + n + '.example/page' });
      await P.bookmarks.insertTree({ guid: P.bookmarks.toolbarGuid, children: [{ title: 'Travail', type: P.bookmarks.TYPE_FOLDER, children: [1, 2, 3, 4].map((n) => lien('outil', n)) }, { type: P.bookmarks.TYPE_SEPARATOR }, lien('seul', 1)] });
      await P.history.insertMany([[1, 2], [2, 5], [3, 1]].map(([n, v]) => ({ url: 'https://outil' + n + '.example/page', visits: Array.from({ length: v }, (_, i) => ({ date: new Date(Date.now() - 864e5 * 200 - i * 6e4) })) })));`);
    await dire('Marionette:SetContext', { value: 'content' }); const accueil2 = await onglet(); await jusqua(() => page("return Boolean(document.querySelector('#fa-ouvrir')) && document.readyState === 'complete';"), (v) => v === true);
    const cliquer = async (x) => { const c = await page(`const e = document.querySelector(${JSON.stringify(x)}); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };`); await dire('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', ...c, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); await w(300); };
    const demande = () => jusqua(() => nav("const b = document.querySelector('#addon-webext-permissions-notification'); return window.PopupNotifications.getNotification('addon-webext-permissions') && b ? b.textContent.replace(/\\s+/g, ' ').trim() || 'oui' : '';"), (v) => Boolean(v) && !v.startsWith('ERREUR'), 5000);
    const ouvertes = () => page("return (await browser.permissions.getAll()).permissions.filter((x) => ['bookmarks', 'history'].includes(x)).sort().join();");
    await cliquer('[data-agir=ajouter]'); voir('favoris : aucun accès avant, rien de demandé', await ouvertes() === '' && await nav("return !window.PopupNotifications.getNotification('addon-webext-permissions');"));
    await cliquer('#fa-ouvrir'); let mot = await demande(); voir('favoris : Firefox demande l\'accord', Boolean(mot), mot);
    await nav("document.querySelector('#addon-webext-permissions-notification').secondaryButton.click();"); mot = await jusqua(() => page("return document.querySelector('#fa-dit').textContent;"), Boolean, 5000); voir('favoris : refus dit simplement', mot.startsWith('Accès refusé') && await ouvertes() === '', mot);
    await cliquer('[data-fa=visites]'); await demande(); await nav("document.querySelector('#addon-webext-permissions-notification').button.click();");
    const lus = await jusqua(() => page("return [...document.querySelectorAll('#fa-cartes li')].map((l) => [l.querySelector('b').textContent, l.querySelector('.fa-n')?.textContent, l.querySelector('input').checked]);"), (v) => v?.length > 0, 10000);
    voir('favoris : lus aussitôt après l\'accord, visites anciennes comptées', JSON.stringify(lus) === JSON.stringify([['outil 2', '5 visites', true], ['outil 1', '2 visites', true], ['outil 3', '1 visite', true]]), JSON.stringify(lus));
    fs.writeFileSync(path.join(travail, 'favoris-firefox.png'), Buffer.from(await dire('WebDriver:TakeScreenshot', { full: false }), 'base64'));
    await cliquer('#fa-ok'); const mis = await jusqua(() => page("const c = [...document.querySelectorAll('.carte')].find((x) => x.querySelector('h2').textContent === 'Travail'); return c ? [...c.querySelectorAll('li a')].map((a) => a.textContent).join() : '';"), Boolean, 5000); voir('favoris : carte ajoutée', mis === 'outil 2,outil 1,outil 3', mis);
    voir('favoris : accès rendu à la fermeture', await jusqua(ouvertes, (v) => v === '', 5000) === '');
    // Onglet fermé pendant l'import : l'accès est rendu par la page suivante
    await cliquer('[data-agir=ajouter]'); await cliquer('#fa-ouvrir'); await demande(); await nav("document.querySelector('#addon-webext-permissions-notification').secondaryButton.click();"); await w(500); await cliquer('[data-fa=favoris]'); await demande(); await nav("document.querySelector('#addon-webext-permissions-notification').button.click();"); const seuls = await jusqua(ouvertes, (v) => v === 'bookmarks', 5000); voir('favoris seuls : l\'historique n\'est pas demandé', seuls === 'bookmarks', seuls);
    await dire('WebDriver:CloseWindow'); await dire('WebDriver:SwitchToWindow', { handle: (await dire('WebDriver:GetWindowHandles')).find((x) => x !== accueil2), focus: true }); await w(500); await onglet();
    voir('favoris : onglet fermé en plein import, accès rendu à l\'ouverture suivante', await jusqua(ouvertes, (v) => v === '', 5000) === ''); 
    // Case décochée : l'accès reste, et l'import suivant ne demande plus rien
    await cliquer('[data-agir=ajouter]'); await cliquer('#fa-ouvrir'); await cliquer('#fa-rendre'); await demande(); await nav("document.querySelector('#addon-webext-permissions-notification').button.click();"); await jusqua(ouvertes, (v) => v === 'bookmarks,history', 5000);
    await cliquer('#d-favoris .d-pied [data-fermer]'); await page('setTimeout(() => location.reload(), 50);'); await w(2500); const reste = await ouvertes(); await cliquer('[data-agir=ajouter]'); await cliquer('#fa-ouvrir');
    voir('favoris : case décochée, accès gardé et choix retenu', reste === 'bookmarks,history' && await jusqua(() => page("return !document.querySelector('#fa-rendre').checked && !document.querySelector('[data-etape=choix]').hidden;"), (v) => v === true, 5000) === true, reste);
    await cliquer('#fa-rendre'); await cliquer('#d-favoris .d-pied [data-fermer]'); voir('favoris : case recochée, accès rendu', await jusqua(ouvertes, (v) => v === '', 5000) === '');
    await page("localStorage.removeItem('fws-cartes'); setTimeout(() => location.assign('reglages.html#recherche'), 50);"); await jusqua(() => page("return Boolean(document.querySelector('[name=habit][value=foret]'));"), (v) => v === true);

    // Sauvegarde, puis localStorage effacé comme par un nettoyage du navigateur
    await page("document.querySelector('[name=habit][value=foret]').click();"); await jusqua(() => page("return ((await browser.storage.local.get('copie')).copie?.['fws-reglages'] || '').includes('foret');"), (v) => v === true);
    await page('localStorage.clear();'); await onglet(); await w(1200);
    voir('réglages retrouvés après effacement', await jusqua(() => page('return document.documentElement.dataset.fond;'), (v) => v === 'foret') === 'foret');

    // Relevé avant la recherche : ensuite, la console est celle du moteur
    const journal = await nav("return Services.console.getMessageArray().filter((m) => m instanceof Ci.nsIScriptError && m.sourceName.startsWith('moz-extension:')).map((m) => (m.flags & 1 ? 'avert. ' : 'erreur ') + m.errorMessage + ' (' + m.sourceName.split('/').pop() + ':' + m.lineNumber + ')');");
    voir('console sans erreur', !journal.some((m) => m.startsWith('erreur')), [...new Set(journal)].join(' | ').slice(0, 700));
    await page("const q = document.querySelector('#q'); q.value = 'été à Perpignan'; q.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(() => document.querySelector('#ok').click(), 50);");
    const partie = (u) => /^https:/.test(u) && u.includes('Perpignan'), but = String(await jusqua(() => nav('return gBrowser.selectedBrowser.currentURI.spec;'), partie)); voir('recherche partie chez le moteur du navigateur', partie(but), but.slice(0, 90));
    await dire('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {});
  } finally { s?.destroy(); p.kill(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
