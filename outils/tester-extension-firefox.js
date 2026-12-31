#!/usr/bin/env node
/*
 * Charge extension/firefox dans un Firefox sans fenêtre au profil neuf et vérifie ses fonctions propres.
 * node outils/tester-extension-firefox.js <dossier de travail> <firefox.exe> [dossier de l'extension]
 */
const { spawn } = require('child_process'), fs = require('fs'), net = require('net'), path = require('path');
const [travail, FIREFOX, DOSSIER] = process.argv.slice(2); if (!travail || !FIREFOX) { console.error('Attendu : <dossier de travail> <firefox.exe>'); process.exit(2); }
const PORT = 2929, ext = path.resolve(DOSSIER || path.join(__dirname, '..', 'extension', 'firefox')), profil = fs.mkdtempSync(path.join(travail, 'profil-ff-'));
const PREFS = { 'marionette.port': PORT, 'browser.shell.checkDefaultBrowser': false, 'datareporting.policy.dataSubmissionEnabled': false, 'browser.aboutwelcome.enabled': false, 'browser.startup.homepage_override.mstone': 'ignore', 'app.update.enabled': false, 'toolkit.telemetry.reportingpolicy.firstRun': false };
fs.writeFileSync(path.join(profil, 'user.js'), Object.entries(PREFS).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n'));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  const p = spawn(FIREFOX, ['-headless', '-marionette', '-no-remote', '-profile', path.resolve(profil), '-width', '1400', '-height', '900', 'about:blank'], { stdio: 'ignore', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
  let mort = null; p.on('error', (e) => { mort = e; }); let s;
  try {
    for (let i = 0; i < 80 && !s; i++) { if (mort) throw mort; await w(250); s = await new Promise((r) => { const c = net.connect(PORT, '127.0.0.1', () => r(c)); c.on('error', () => r(null)); }); }
    if (!s) throw new Error('Firefox ne répond pas');
    // Marionette : « longueur:[type, id, commande, paramètres] »
    let tampon = Buffer.alloc(0), n = 0; const att = new Map();
    s.on('error', () => {}); s.on('data', (d) => { tampon = Buffer.concat([tampon, d]); for (;;) { const i = tampon.indexOf(58); if (i < 0) return; const l = Number(tampon.subarray(0, i)); if (tampon.length < i + 1 + l) return; const m = JSON.parse(tampon.subarray(i + 1, i + 1 + l)); tampon = tampon.subarray(i + 1 + l); if (Array.isArray(m)) { att.get(m[1])?.(m); att.delete(m[1]); } } });
    const dire = (cmd, params = {}) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m[2] ? ko(new Error(`${cmd} : ${m[2].message}`)) : ok(m[3]?.value ?? m[3]))); const t = Buffer.from(JSON.stringify([0, id, cmd, params])); s.write(Buffer.concat([Buffer.from(t.length + ':'), t])); });
    await dire('WebDriver:NewSession', { capabilities: { alwaysMatch: {} } });
    const lancer = async (contexte, script) => { await dire('Marionette:SetContext', { value: contexte }); return dire('WebDriver:ExecuteAsyncScript', { script: `const fin = arguments[arguments.length - 1]; (async () => { ${script} })().then(fin, (e) => fin('ERREUR ' + e));`, args: [], sandbox: null, newSandbox: true }); };
    const nav = (x) => lancer('chrome', x), page = (x) => lancer('content', x);
    const onglet = async () => { const avant = await dire('WebDriver:GetWindowHandles'); await nav('window.BrowserCommands.openTab();'); await w(2500); const h = (await dire('WebDriver:GetWindowHandles')).find((x) => !avant.includes(x)); await dire('WebDriver:SwitchToWindow', { handle: h, focus: true }); return h; };

    const id = await dire('Addon:Install', { path: path.resolve(ext), temporary: true }); voir('extension chargée', id === 'fast-web-start@julienweb.fr', id);
    await onglet();
    const adresse = await nav('return gBrowser.selectedBrowser.currentURI.spec;'); voir('le nouvel onglet est la page', /^moz-extension:.*index\.html/.test(adresse), adresse);
    voir("page d'accueil de Firefox", /^moz-extension:.*index\.html/.test(await nav("const { HomePage } = ChromeUtils.importESModule('resource:///modules/HomePage.sys.mjs'); return HomePage.get();")));
    voir('18 cartes, 170 liens', await page("return document.querySelectorAll('.carte').length + '/' + document.querySelectorAll('.carte li a').length;") === '18/170');
    voir('style Bleu 2011', await page('return document.documentElement.dataset.style;') === 'bleu');
    const barre = await nav('return gURLBar.focused;'); voir('champ prêt à la frappe', await page("return document.activeElement.id === 'q';") && !barre, `barre d'adresse active : ${barre}`);
    voir('moteur du navigateur par défaut', (await page("return document.querySelector('#indice').textContent;")).includes('moteur du navigateur'));
    voir('horloge affichée', await page("return !!document.querySelector('.widget iframe:not(.attend)');"));
    voir('cadre sans accès à la page', await page("try { return document.querySelector('.widget iframe').contentWindow.document === null; } catch { return true; }"));
    console.log('      premier affichage :', await page("return Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime);"), 'ms');
    fs.writeFileSync(path.join(travail, 'ext-firefox.png'), Buffer.from(await dire('WebDriver:TakeScreenshot', { full: false }), 'base64'));

    // Wikipédia éteinte au départ ; l'allumer demande l'accord de Firefox, que l'on refuse ici
    await page("setTimeout(() => location.assign('reglages.html#recherche'), 50);"); await w(2500);
    voir('réglages : la page est dans le panneau de gauche', await page("return location.pathname === '/reglages.html' && document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length === 170;"));
    voir('Wikipédia éteinte au départ', await page("return !document.querySelector('[data-reg=wiki]').checked;"));
    const { x, y } = await page("const r = document.querySelector('[data-reg=wiki]').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };");
    await dire('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'souris', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', x, y, duration: 0 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); await w(1200);
    const avis = await nav("const a = window.PopupNotifications.getNotification('addon-webext-permissions'); return a ? 'oui' : 'non';"); voir('Firefox demande l\'accord pour Wikipédia', avis === 'oui', avis);
    await nav("const b = document.querySelector('#addon-webext-permissions-notification'); b?.secondaryButton?.click() ?? b?.button?.click();"); await w(800);
    voir('refus respecté', await page("return !document.querySelector('[data-reg=wiki]').checked && JSON.parse(localStorage.getItem('fws-reglages')).wiki === false;"));
    fs.writeFileSync(path.join(travail, 'ext-firefox-reglages.png'), Buffer.from(await dire('WebDriver:TakeScreenshot', { full: false }), 'base64'));

    // Sauvegarde, puis localStorage effacé comme par un nettoyage du navigateur
    await page("document.querySelector('[name=style][value=nuit]').click();"); await w(500);
    await page('localStorage.clear();'); await onglet(); await w(1200);
    voir('réglages retrouvés après effacement', await page('return document.documentElement.dataset.style;') === 'nuit');

    // Relevé avant la recherche : ensuite, la console est celle du moteur
    const journal = await nav("return Services.console.getMessageArray().filter((m) => m instanceof Ci.nsIScriptError && m.sourceName.startsWith('moz-extension:')).map((m) => (m.flags & 1 ? 'avert. ' : 'erreur ') + m.errorMessage + ' (' + m.sourceName.split('/').pop() + ':' + m.lineNumber + ')');");
    voir('console sans erreur', !journal.some((m) => m.startsWith('erreur')), [...new Set(journal)].join(' | ').slice(0, 700));
    await page("const q = document.querySelector('#q'); q.value = 'été à Perpignan'; q.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(() => document.querySelector('#ok').click(), 50);"); await w(3000);
    const but = await nav('return gBrowser.selectedBrowser.currentURI.spec;'); voir('recherche partie chez le moteur du navigateur', /^https:/.test(but) && decodeURIComponent(but.replaceAll('+', ' ')).includes('Perpignan'), but.slice(0, 90));
    await dire('Marionette:Quit', { flags: ['eForceQuit'] }).catch(() => {});
  } finally { s?.destroy(); p.kill(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
