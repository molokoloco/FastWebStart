#!/usr/bin/env node
/*
 * Contrôle de la page des réglages dans un Chrome invisible au profil neuf.
 * node outils/tester-reglages.js <dossier de travail> : le profil et les captures y sont écrits.
 */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9400 + (process.pid % 400);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(path.join(travail, 'profil-reg-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 80 && !v; i++) { await w(250); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
    const s = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; });
    let n = 0; const att = new Map(), journal = [];
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') journal.push(m.params.entry.text + ' ' + (m.params.entry.url || '')); };
    const dire = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; att.set(id, r); s.send(JSON.stringify({ id, method, params, sessionId })); });
    const { result: { targetId } } = await dire('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const d of ['Page', 'Runtime', 'Log']) await dire(d + '.enable', {}, sessionId);
    const ev = async (expression) => { const r = (await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description + ' ← ' + expression.slice(0, 90)); return r.result.value; };
    const jusqua = async (expression, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await w(100)) if (await ev(expression).catch(() => false)) return true; return false; };
    const taille = (width, height) => dire('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
    const photo = async (nom) => { await w(500); fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, sessionId)).result.data, 'base64')); };
    const pret = "document.querySelector('#vue')?.contentDocument?.querySelectorAll('.carte li a').length > 100 && document.querySelectorAll('#cartes li').length > 10";
    const aller = async (u, attendu = pret) => { await dire('Page.navigate', { url: base + u }, sessionId); await w(200); return jusqua(attendu); };
    const dans = (sel, prop) => `getComputedStyle(document.querySelector('#vue').contentDocument.querySelector('${sel}')).${prop}`;

    await taille(1863, 960);
    voir('page des réglages et aperçu affichés', await aller('reglages.html')); await w(2500); await photo('reg.png');
    const clic = (sel) => ev(`document.querySelector('${sel}').click()`);
    await clic('[name="style"][value="nuit"]'); voir('style changé en direct', await jusqua("document.querySelector('#vue').contentDocument.documentElement.dataset.style === 'nuit'", 2000));
    await clic('[name="fond"][value="#f1e7d6"]'); voir('fond changé, texte foncé', await jusqua(`${dans('html', 'backgroundColor')} === 'rgb(241, 231, 214)' && ${dans('body', 'color')} === 'rgb(26, 29, 34)'`, 2000)); await photo('reg-sable.png');
    const avant = await ev(`parseFloat(${dans('body', 'fontSize')})`); await clic('[name="taille"][value="grande"]'); await w(200); voir('texte agrandi', await ev(`parseFloat(${dans('body', 'fontSize')})`) > avant * 1.1);
    await ev("document.querySelector('#nom-style').value = 'Plage'; document.querySelector('#garder').requestSubmit()"); voir('style gardé', await ev("document.querySelectorAll('#miens .vignette').length === 1"));
    await clic('[name="style"][value="bleu"]'); voir('fond remis en changeant de style', await ev("JSON.parse(localStorage.getItem('fws-reglages')).fond === ''"));
    await clic('[data-style-mien="0"]'); voir('style gardé appliqué', await ev("(() => { const r = JSON.parse(localStorage.getItem('fws-reglages')); return r.style === 'nuit' && r.fond === '#f1e7d6' && r.taille === 'grande'; })()"));
    await clic('[data-style-oter="0"]'); await clic('#avis button'); voir('suppression annulée', await ev("document.querySelectorAll('#miens .vignette').length === 1"));
    await clic('[data-carte="ia"]'); voir('carte cachée en direct', await jusqua("document.querySelector('#vue').contentDocument.querySelector('[data-id=ia]').offsetWidth === 0", 2000)); await clic('[data-carte="ia"]');
    await clic('[data-reg="heure"]'); voir('heure cachée', await jusqua(`${dans('#heure', 'display')} === 'none'`, 2000));
    await clic('[data-agir="reglages-origine"]'); voir("réglages d'origine", await jusqua("document.querySelector('#vue').contentDocument.documentElement.dataset.style === 'bleu' && !document.querySelector('#vue').contentDocument.documentElement.dataset.fond", 2000));
    voir('widget nommé', await ev("/Flat Clock/.test(document.querySelector('#poses').textContent)"));
    await clic('[name="style"][value="clair"]'); await clic('#sommaire a[href="#liens"]'); await photo('reg-liens.png');
    voir('une partie à la fois', await ev("[...document.querySelectorAll('section')].filter((x) => x.offsetHeight).length === 1"));
    await clic('[data-demande="modifier=ia"]'); voir("« Modifier » s'ouvre dans la page", await jusqua("document.querySelector('#vue').contentDocument.querySelector('#editeur').open")); await photo('reg-modifier.png');
    await ev("document.querySelector('#vue').contentDocument.querySelector('#editeur').close(); document.querySelector('#vue').contentDocument.querySelector('.carte li a').click()"); await w(500); voir("un lien de l'aperçu n'ouvre rien", await ev("document.querySelector('#vue').contentWindow.location.pathname.endsWith('index.html')"));

    voir('« Réglages » depuis la page', (await aller('index.html', "document.querySelector('[data-agir=reglages]')")) && (await clic('[data-agir="reglages"]'), await jusqua("location.pathname.endsWith('reglages.html')")));
    for (const x of [390, 1024, 1280, 1920, 2560]) {
      await taille(x, x < 500 ? 844 : 900); await aller('reglages.html'); await w(200);
    let trop = []; for (const partie of ['apparence', 'recherche', 'liens', 'widgets', 'donnees']) { await clic(`#sommaire a[href="#${partie}"]`); const v = await ev("(() => { const l = document.documentElement.clientWidth, t = [...document.querySelectorAll('header *, nav *, main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.right > l + 1 && !e.closest('.cache, #sommaire'); }); return [document.documentElement.scrollWidth - l, t.slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 20)).join(' ; ')]; })()"); if (v[0] > 0 || v[1]) trop.push(partie + ' ' + v); }
      voir(`${x} px sans débordement`, !trop.length, trop.join(' | ')); if (x < 1300) { await clic('#sommaire a[href="#apparence"]'); await photo(`reg-${x}.png`); }
    }
    await taille(390, 844); await aller('reglages.html#liens'); await clic('[data-demande="modifier=ia"]'); voir('petit écran : « Modifier » ouvre la carte sur la page', await jusqua("location.pathname.endsWith('index.html') && document.querySelector('#editeur').open && document.querySelector('#ed-nom').value === 'IA'"));
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
