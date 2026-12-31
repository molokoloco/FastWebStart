#!/usr/bin/env node
/*
 * Contrôle de la lettre qui allume les sites, avec de vraies frappes, dans un Chrome invisible au profil neuf (quelques secondes).
 * node outils/tester-clavier.js <dossier de travail> : le profil et les captures y sont écrits.
 */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
fs.mkdirSync(travail, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9850 + (process.pid % 400);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(path.join(travail, 'profil-cla-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 80 && !v; i++) { await w(250); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
    const s = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; });
    let n = 0; const att = new Map(), journal = [];
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const dire = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; att.set(id, r); s.send(JSON.stringify({ id, method, params, sessionId })); });
    const { result: { targetId } } = await dire('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const d of ['Page', 'Runtime']) await dire(d + '.enable', {}, sessionId);
    const ev = async (expression) => { const r = (await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description + ' ← ' + expression.slice(0, 90)); return r.result.value; };
    const jusqua = async (expression, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await w(100)) if (await ev(expression).catch(() => false)) return true; return false; };
    const touche = async (key, texte) => { const base = { key, code: texte ? 'Key' + key.toUpperCase() : key, windowsVirtualKeyCode: { Escape: 27, ArrowDown: 40, Backspace: 8 }[key] || key.toUpperCase().charCodeAt(0) }; await dire('Input.dispatchKeyEvent', { type: 'keyDown', text: texte, ...base }, sessionId); await dire('Input.dispatchKeyEvent', { type: 'keyUp', ...base }, sessionId); await w(200); };
    const photo = async (nom) => { await w(300); fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, sessionId)).result.data, 'base64')); };
    // Liste attendue calculée à part, sur les noms visibles, sans passer par le code de la page
    const attendus = (debut) => ev(`[...document.querySelectorAll('.carte li a')].filter((a) => a.offsetParent).map((a) => a.textContent).filter((t) => t.normalize('NFD').replace(/\\p{M}/gu, '').toLowerCase().startsWith('${debut}')).join('|')`);
    const allumes = () => ev("[...document.querySelectorAll('.carte li a.pareil')].map((a) => a.textContent).join('|')");
    const cadres = () => ev("JSON.stringify([...document.querySelectorAll('.carte')].filter((c) => c.offsetParent).map((c) => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }))");

    // L'ancienne page est marquée ; la nouvelle est prête quand app.js, lancé en dernier, a écrit l'heure
    const recharger = async (mise = 'colonnes') => { await ev('window.ancienne = true'); await dire('Page.reload', {}, sessionId); if (!await jusqua(`!window.ancienne && document.readyState === 'complete' && document.querySelector('#heure b') && document.documentElement.dataset.mise === '${mise}'`, 15000)) throw new Error(`page non rechargée en 15 s (${mise}) : ` + await Promise.race([ev("JSON.stringify({ ancienne: Boolean(window.ancienne), etat: document.readyState, heure: Boolean(document.querySelector('#heure b')), mise: document.documentElement.dataset.mise, adresse: location.href })").catch((e) => e.message), w(3000).then(() => 'la page ne répond pas')])); };
    await dire('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    await dire('Page.navigate', { url: base + 'index.html' }, sessionId); await jusqua("document.querySelectorAll('.carte li a').length > 100");
    // Profil neuf, machine chargée : le guide peut tarder. Absent au bout de 30 s, c'est un échec
    if (!await jusqua("document.querySelector('#guide')?.matches(':popover-open')", 30000)) throw new Error('guide absent au premier lancement'); const anneau = () => ev("getComputedStyle(document.querySelector('.g-cible')).outlineColor"), a0 = await anneau();
    await ev("document.querySelector('#q').focus()"); await touche('t', 't'); const a1 = await anneau();
    voir('pendant la frappe, la prise en main s\'efface avec son cadre', a0 !== 'rgba(0, 0, 0, 0)' && a1 === 'rgba(0, 0, 0, 0)' && await ev("getComputedStyle(document.querySelector('#guide')).visibility === 'hidden'"), `${a0} puis ${a1}`);
    await ev("localStorage.setItem('fws-guide', '0')"); await recharger();
    await ev("document.querySelector('#q').focus()"); await w(200);
    const avant = await cadres(), police = await ev("getComputedStyle(document.querySelector('.carte li a')).color");

    await touche('t', 't'); let vu = await allumes(); const t = await attendus('t');
    voir('« t » dans la recherche : tous les sites en T, et eux seuls', t.split('|').length > 1 && vu === t, vu);
    voir('allumés : plus grands et d\'une autre couleur', await jusqua(`(() => { const a = document.querySelector('.pareil'); return a.getBoundingClientRect().height > a.offsetHeight * 1.2 && getComputedStyle(a).color !== '${police}'; })()`, 6000));
    voir('rien ne bouge autour', await cadres() === avant); await photo('lettre-t.png');
    await touche('w', 'w'); vu = await allumes(); voir('« tw » resserre', vu === await attendus('tw') && vu.split('|').length < t.split('|').length, vu);
    await touche('Backspace'); await touche('Backspace'); voir('champ vidé : tout s\'éteint', await allumes() === '');

    await touche('g', 'g'); await touche('Escape'); await ev("document.querySelector('#q').value = ''; document.querySelector('#q').dispatchEvent(new Event('input'))");
    await touche('g', 'g'); await touche('ArrowDown'); if (await ev("document.activeElement.id === 'q'")) await touche('ArrowDown');
    voir('flèche bas : va au premier site allumé', await ev("document.activeElement === [...document.querySelectorAll('.pareil')].find((a) => a.offsetParent)"), await ev('document.activeElement.textContent'));

    await ev("document.querySelector('#q').value = ''; document.querySelector('#q').dispatchEvent(new Event('input')); document.activeElement.blur()"); await w(100);
    await touche('m', 'm'); const un = await ev('document.activeElement.textContent'); voir('« m » hors du champ : sites en M allumés, curseur sur le premier', await allumes() === await attendus('m') && /^m/i.test(un), un);
    await touche('m', 'm'); const deux = await ev('document.activeElement.textContent'); voir('« m » encore : site suivant', /^m/i.test(deux) && deux !== un, deux);
    await touche('Escape'); voir('Échap : tout s\'éteint, retour à la recherche', await allumes() === '' && await ev("document.activeElement.id === 'q'"));

    // Changer de page pendant la frappe : les sites allumés suivent, le texte reste
    await ev("document.querySelector('#q').focus()"); await touche('t', 't'); const suivis = [];
    for (const c of ['rouge', 'blanche', 'bleue']) { await ev(`document.querySelector('[data-couleur-choix=${c}]').click()`); await w(100); const la = await allumes(); suivis.push(la !== '' && la === await attendus('t') && await ev("document.querySelector('#q').value === 't'") ? la.split('|').length : 0); }
    voir('changer de page pendant la frappe : les sites allumés suivent', suivis.every(Boolean), suivis.join(', '));

    // Montrée dans la page d'un autre site : rien ne s'ouvre dans le cadre
    const cadre = await ev(`(async () => {
      document.querySelector('#q').value = '';
      const f = document.createElement('iframe'); f.src = 'index.html'; f.width = 1200; f.height = 800; document.body.append(f);
      const viser = (d) => { const a = [...d.querySelectorAll('.carte li a')].find((x) => x.offsetParent); a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return a.target; };
      for (let i = 0; i < 100 && !(f.contentDocument?.readyState === 'complete' && f.contentDocument.querySelector('#heure b')); i++) await new Promise((r) => setTimeout(r, 100));
      const g = f.contentWindow, d = f.contentDocument, ouverts = []; g.open = (u, ou) => { ouverts.push(ou + ' ' + u); };
      const lien = viser(d); d.querySelector('#q').value = 'potager'; d.querySelector('#chercher').requestSubmit(); await new Promise((r) => setTimeout(r, 400));
      const resultat = { dedans: lien, dehors: viser(document), ouverts, reste: /index\\.html$/.test(g.location.pathname) }; f.remove(); return resultat;
    })()`);
    voir('dans un cadre : liens et recherche dans un nouvel onglet, comme avant hors du cadre', cadre.dedans === '_blank' && cadre.dehors === '' && cadre.ouverts.length === 1 && /^_blank https.*potager/.test(cadre.ouverts[0]) && cadre.reste, JSON.stringify(cadre));

    // Toutes les lettres, sur les trois pages, dans les trois styles et à trois largeurs : rien de terne, rien qui morde sur un voisin, rien qui bouge
    const BALAYAGE = `(async () => {
      const q = document.querySelector('#q'), faux = [], poser = (v) => { q.value = v; q.dispatchEvent(new Event('input')); };
      const texte = (a) => { const r = document.createRange(); r.selectNodeContents(a); return r.getBoundingClientRect(); };
      document.head.insertAdjacentHTML('beforeend', '<style>.carte li a { transition: none !important; }</style>');
      const vus = [...document.querySelectorAll('.carte li a')].filter((a) => a.offsetParent), place = () => vus.map((a) => { const r = a.parentNode.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }).join(' ');
      poser(''); const avant = place(); let n = 0;
      for (const l of 'abcdefghijklmnopqrstuvwxyz0123456789') {
        poser(l); const la = vus.filter((a) => a.classList.contains('pareil')); n += la.length; if (place() !== avant) faux.push(l + ' : la page bouge');
        const tr = vus.map(texte);
        for (const a of la) { const r = texte(a); if (getComputedStyle(a).opacity !== '1') faux.push(a.textContent + ' terne');
          vus.forEach((b, i) => { const s = tr[i]; if (b !== a && Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 9) faux.push(a.textContent + ' mord sur ' + b.textContent); }); }
      }
      poser(''); return { n, faux: [...new Set(faux)] };
    })()`;
    // « 1 » ou « 2 » après le dossier de travail : une moitié du balayage, pour lancer les deux ensemble
    for (const couleur of ['bleue', 'blanche', 'rouge']) for (const mise of ['colonnes', 'couronne', 'cotes', 'lignes']) for (const largeur of [390, 1100, 1600]) {
      if ((process.argv[3] === '1' && !/^co[lu]/.test(mise)) || (process.argv[3] === '2' && /^co[lu]/.test(mise))) continue;
      if (largeur < 1100 && /co[ut]/.test(mise)) continue; // sous 1100 px, ces deux-là s'empilent comme les colonnes
      await dire('Emulation.setDeviceMetricsOverride', { width: largeur, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
      await ev(`localStorage.setItem('fws-reglages', JSON.stringify({ mise: '${mise}', couleur: '${couleur}' }))`); await recharger(mise);
      const b = await ev(BALAYAGE); voir(`page ${couleur}, ${mise}, ${largeur} px : ${b.n} noms allumés, lisibles, sans mordre ni bouger`, b.n > (couleur === 'blanche' ? 60 : 100) && !b.faux.length, b.faux.slice(0, 8).join(' ; ') + (b.faux.length > 8 ? ` (${b.faux.length})` : ''));
    }
    await dire('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
    for (const mise of ['lignes', 'couronne', 'cotes']) {
      await ev(`localStorage.setItem('fws-reglages', JSON.stringify({ mise: '${mise}' }))`); await recharger(mise);
      await ev("document.querySelector('#q').focus()"); await touche('t', 't'); voir(`mise en page ${mise} : sites en T allumés`, await allumes() === await attendus('t')); await photo(`lettre-${mise}.png`);
    }
    // Extension dont le stockage ne répond jamais : le guide vient quand même
    const { result: { browserContextId } } = await dire('Target.createBrowserContext'), neuf = (await dire('Target.createTarget', { url: 'about:blank', browserContextId })).result.targetId, s2 = (await dire('Target.attachToTarget', { targetId: neuf, flatten: true })).result.sessionId;
    await dire('Page.enable', {}, s2); await dire('Page.addScriptToEvaluateOnNewDocument', { source: 'window.FWS_EXT = { reglages: {}, garder() {}, chercher() {}, repart: false, prete: new Promise(() => {}) };' }, s2); await dire('Page.navigate', { url: base + 'index.html' }, s2);
    let tard = 0; for (const t = Date.now(); Date.now() - t < 30000 && !tard; await w(100)) tard = (await dire('Runtime.evaluate', { expression: "document.querySelector('#guide')?.matches(':popover-open') ? Math.round(performance.now()) : 0", returnByValue: true }, s2)).result?.result?.value || 0;
    voir('stockage muet : le guide vient quand même, après 3 s', tard >= 3000, `${tard} ms`); await dire('Target.disposeBrowserContext', { browserContextId });
    voir('aucune erreur dans la console', !journal.length, journal.join(' | '));
  } catch (e) { voir('déroulement', false, e.message); } finally { p.kill(); srv.close(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0);
})();
