#!/usr/bin/env node
/*
 * Charge extension/chrome dans un Chrome invisible au profil neuf et vérifie ses fonctions propres.
 * node outils/tester-extension.js <dossier de travail> [dossier de l'extension] : le profil et les captures y sont écrits.
 */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const ext = path.resolve(process.argv[3] || path.join(__dirname, '..', 'extension', 'chrome')), profil = fs.mkdtempSync(path.join(travail, 'profil-ext-'));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  // Chrome n'accepte de charger une extension que par le tube de débogage, pas par un port
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, '--window-size=1400,900', '--no-first-run', '--force-device-scale-factor=1', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, reste = ''; const att = new Map(), journal = [];
  const dire = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m.error ? ko(new Error(`${method} : ${m.error.message}`)) : ok(m.result))); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  p.stdio[4].on('data', (d) => {
    reste += d; const lots = reste.split('\0'); reste = lots.pop();
    for (const m of lots.map((x) => JSON.parse(x))) {
      if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push('exception ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); else if (m.method === 'Log.entryAdded' && m.params.entry.level !== 'info') journal.push(`${m.params.entry.level} ${m.params.entry.text}`); else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) journal.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); else if (m.method === 'Target.attachedToTarget') for (const x of ['Runtime.enable', 'Log.enable']) dire(x, {}, m.params.sessionId).catch(() => {});
    }
  });
  async function onglet(url = 'chrome://newtab') {
    const { targetId } = await dire('Target.createTarget', { url }), { sessionId: s } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const x of ['Page.enable', 'Runtime.enable', 'Log.enable']) await dire(x, {}, s);
    await dire('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, s);
    await w(1800);
    return { s, targetId, ev: async (expression) => { const r = await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      image: async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')) };
  }
  try {
    const { id } = await dire('Extensions.loadUnpacked', { path: ext }); voir('extension chargée', Boolean(id), id);
    let o = await onglet();
    voir('le nouvel onglet est la page', (await o.ev('location.href')).startsWith(`chrome-extension://${id}/index.html`), await o.ev('location.href'));
    voir('18 cartes, 170 liens', await o.ev("document.querySelectorAll('.carte').length + '/' + document.querySelectorAll('.carte li a').length") === '18/170');
    voir('style Bleu 2011', await o.ev('document.documentElement.dataset.style') === 'bleu');
    voir('champ prêt à la frappe', await o.ev("document.activeElement.id === 'q' && document.hasFocus()"));
    voir('moteur du navigateur par défaut', (await o.ev("document.querySelector('#indice').textContent")).includes('moteur du navigateur'));
    // Attente bornée : sur un ordinateur chargé, l'horloge arrive après les cartes
    const delai = await o.ev("(async () => { const fin = Date.now() + 15000; while (Date.now() < fin) { if (document.querySelector('.widget iframe:not(.attend)') && performance.getEntriesByName('first-contentful-paint')[0]) return Math.round(performance.now()); await new Promise((r) => setTimeout(r, 100)); } return 0; })()");
    voir('horloge affichée', delai > 0, `vue ${delai} ms après l'ouverture, attente du test comprise`);
    voir('cadre sans accès à la page', await o.ev("(() => { try { return document.querySelector('.widget iframe').contentWindow.document === null; } catch { return true; } })()"));
    const temps = await o.ev("Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime)"); console.log('      premier affichage :', temps, 'ms');
    await o.image('ext-chrome.png');

    // Sauvegarde : un style choisi, puis localStorage effacé comme par un nettoyage du navigateur
    await o.ev("document.querySelector('[data-style-choix=nuit]').click()"); await w(400);
    voir('copie de sauvegarde écrite', await o.ev("chrome.storage.local.get('copie').then((x) => JSON.parse(x.copie['fws-reglages']).style)") === 'nuit');
    await o.ev('localStorage.clear()'); await dire('Target.closeTarget', { targetId: o.targetId });
    o = await onglet(); await w(800);
    voir('réglages retrouvés après effacement', await o.ev('document.documentElement.dataset.style') === 'nuit');

    // Page des réglages
    const r = await onglet(`chrome-extension://${id}/reglages.html`);
    voir('réglages : la page est dans le panneau de gauche', await r.ev("location.pathname === '/reglages.html' && document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length === 170"));
    voir('réglages : départ de l’extension', await r.ev("!document.querySelector('[data-reg=wiki]').checked && document.querySelector('[data-reg=curseur]').checked && !document.querySelector('#p-curseur').hidden && document.querySelector('#moteur').value === 'Moteur du navigateur'"));
    await r.ev("document.querySelector('[name=fond][value=\"#17392f\"]').click()"); await w(500);
    voir('réglages : la page ouverte à côté suit', (await o.ev('document.documentElement.dataset.fond')) === 'fonce');
    voir('réglages : copie de sauvegarde écrite', await r.ev("chrome.storage.local.get('copie').then((x) => JSON.parse(x.copie['fws-reglages']).fond)") === '#17392f');
    await r.image('ext-chrome-reglages.png');

    // Curseur laissé à la barre d'adresse
    await r.ev("document.querySelector('[data-reg=curseur]').click()"); await w(300);
    const o2 = await onglet(); voir('option curseur respectée', !(await o2.ev('location.href')).includes('?saisie'), `clavier dans la page : ${await o2.ev('document.hasFocus()')}`);
    await dire('Target.closeTarget', { targetId: o2.targetId }); await dire('Target.closeTarget', { targetId: r.targetId });

    const t2 = await onglet(); console.log('      onglets suivants, premier affichage :', await t2.ev("Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime)"), 'ms'); await dire('Target.closeTarget', { targetId: t2.targetId });
    // Relevé avant la recherche : ensuite, le journal est celui du moteur
    voir('journal vide', journal.length === 0, [...new Set(journal)].join(' | ').slice(0, 600));
    // Recherche par le moteur du navigateur
    await o.ev("q.value = 'été à Perpignan'; q.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#ok').click()"); await w(2500);
    const { targetInfos } = await dire('Target.getTargets'), but = targetInfos.find((t) => t.targetId === o.targetId)?.url || '';
    voir('recherche partie chez le moteur du navigateur', /^https:\/\/www\.google\./.test(but) && decodeURIComponent(but.replaceAll('+', ' ')).includes('Perpignan'), but.slice(0, 90));
  } finally { p.kill(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exitCode = echecs ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exit(1); });
