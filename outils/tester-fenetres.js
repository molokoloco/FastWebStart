#!/usr/bin/env node
/*
 * Fenêtres déplacées par leur barre de titre : à la souris, d'un clic sur la poignée, au clavier, et sur un téléphone.
 * node outils/tester-fenetres.js <dossier de travail> : Chrome invisible, profil neuf. Environ 15 secondes.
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
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profilJetable(travail, 'profil-fenetres-')}`, '--no-first-run', '--window-size=1536,900', 'about:blank'], { stdio: 'ignore' });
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
    const souris = (type, x, y, b = 1) => dire('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !b ? 'none' : 'left', buttons: b, clickCount: 1 }, sessionId);
    const glisser = async (x, y, dx, dy) => { await souris('mousePressed', x, y); for (let i = 1; i <= 5; i++) await souris('mouseMoved', x + (dx * i) / 5, y + (dy * i) / 5); await souris('mouseReleased', x + dx, y + dy, 0); await w(60); };
    const cliquer = async (x, y) => { await souris('mousePressed', x, y); await souris('mouseReleased', x, y, 0); await w(60); };
    const touche = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await dire('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }, sessionId); await w(40); };
    const boite = (sel) => ev(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), l: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), d: Math.round(r.right) }; })()`);
    const ouverte = (id) => ev(`document.querySelector('${id}').open`), pres = (a, b) => Math.abs(a - b) <= 1, milieu = (r) => [r.x + r.l / 2, r.y + r.h / 2];
    const ecran = (l, h, mobile = false) => dire('Emulation.setDeviceMetricsOverride', { width: l, height: h, deviceScaleFactor: 1, mobile }, sessionId);
    const voile = (id) => ev(`getComputedStyle(document.querySelector('${id}'), '::backdrop').backgroundColor`);

    await ecran(1536, 900); await aller(); await poser({});
    const LARGE = await ev('document.documentElement.clientWidth'); // sans la barre de défilement
    // L'éditeur de carte, à la souris
    const E = '#editeur'; await ev("document.querySelector('.carte [data-agir=modifier]').click()"); await w(150);
    const a = await boite(E), sombre = await voile(E), t = await boite(E + ' h1');
    await glisser(t.x + 20, t.y + 10, 260, 90); const b = await boite(E);
    voir('glissée par le titre : elle suit la souris', pres(b.x, a.x + 260) && pres(b.y, a.y + 90), JSON.stringify([a, b])); voir('le voile s’éclaircit', await voile(E) !== sombre, sombre);
    voir('« Enregistrer » reste à l’écran', (await boite(E + ' .principal')).b <= 900); await photo('editeur-deplace.png');
    await cliquer(5, 450); voir('déplacée, un clic à côté ne la ferme pas', await ouverte(E));
    await glisser(b.x + 40, b.y + 30, 1530 - b.x - 40, 895 - b.y - 30); const c = await boite(E), p2 = await boite(E + ' .principal'); voir('poussée dans le coin : le titre reste à portée', c.x === LARGE - 160 && c.y === 700 && c.b <= 901 && p2.b <= 901, JSON.stringify([c, p2]));
    await ev("document.querySelector('#editeur').style.left = '-500px'"); const k = await boite(E); await glisser(k.d - 130, k.y + 30, 3 - k.d + 130, 3 - k.y - 30); const d = await boite(E); voir('poussée en haut à gauche : pareil', d.d === 160 && d.y === 0, JSON.stringify(d));
    // Le texte garde sa sélection, la croix et les boutons restent des boutons
    await ev("document.querySelector('#editeur [data-fermer]').click()"); await w(80); voir('la croix ferme toujours', !await ouverte(E));
    // Un clic sur la poignée : à droite, à gauche, au centre
    const G = '#aide'; await ev("document.querySelector('[data-agir=aide]').click()"); await w(150); const g0 = await boite(G), m = async () => cliquer(...milieu(await boite(G + ' .poignee')));
    await m(); const g1 = await boite(G); await m(); const g2 = await boite(G); await m(); const g3 = await boite(G);
    voir('poignée, trois clics : à droite, à gauche, au centre', pres(g1.d, LARGE - 12) && pres(g2.x, 12) && pres(g3.x, g0.x) && pres(g3.y, g0.y), JSON.stringify([g0, g1, g2, g3])); voir('dit au lecteur d’écran', await ev("document.querySelector('#aide .d-tete [role=status]').textContent") === 'Fenêtre au centre');
    // Glisser la poignée elle-même n'est pas un clic
    const q = milieu(await boite(G + ' .poignee')); await glisser(...q, -100, 40); const g4 = await boite(G); voir('poignée glissée : pas comptée comme un clic', pres(g4.x, g0.x - 100) && pres(g4.y, g0.y + 40), JSON.stringify([g0, g4]));
    // Au clavier
    await ev("document.querySelector('#aide .poignee').focus()"); await touche('ArrowRight', 39); await touche('ArrowUp', 38); const g5 = await boite(G); voir('flèches sur la poignée', pres(g5.x, g4.x + 24) && pres(g5.y, g4.y - 24), JSON.stringify([g4, g5]));
    await glisser(g5.x + 40, g5.y + 30, 30, 10); await ev("document.querySelector('#aide .poignee').click()"); voir('après un glissement, Entrée sur la poignée compte', pres((await boite(G)).d, LARGE - 12), JSON.stringify(await boite(G)));
    await ecran(900, 600); await w(150); const g6 = await boite(G); voir('fenêtre du navigateur réduite : elle reste à portée', g6.x <= 740 && g6.y <= 400 && g6.b <= 601, JSON.stringify(g6)); await touche('Escape', 27); voir('Échap ferme', !await ouverte(G)); await ecran(1536, 900); await w(100);
    // Une fenêtre restée en place se ferme toujours d'un clic à côté
    await ev("document.querySelector('.carte [data-agir=modifier]').click()"); await w(100); await ev("document.querySelector('#editeur').close()"); await aller(); await ev("document.querySelector('[data-agir=aide]').click()"); await w(100); await cliquer(5, 450); voir('pas déplacée, un clic à côté la ferme', !await ouverte(G));
    // Les deux fenêtres des widgets
    await ev('FWSWidgets.ouvrir()'); await jusqua("document.querySelector('#w-dispo li')"); await w(150); const W = '#d-widgets', w0 = await boite(W), wt = await boite(W + ' h1'); voir('Widgets : la croix garde le clavier à l’ouverture', await ev("document.activeElement.matches('[data-fermer]')"), await ev('document.activeElement.className'));
    await glisser(wt.x + 20, wt.y + 10, -150, 60); const w1 = await boite(W); voir('Widgets : se déplace', pres(w1.x, w0.x - 150) && pres(w1.y, w0.y + 60), JSON.stringify([w0, w1]));
    await ev("document.querySelector('[data-w=creer]').click()"); await w(500); const C = '#atelier', c0 = await boite(C), ct = await boite(C + ' h1'); await glisser(ct.x + 20, ct.y + 10, 120, 50); const c1 = await boite(C); voir('Créer un widget : se déplace', pres(c1.x, c0.x + 120) && pres(c1.y, c0.y + 50), JSON.stringify([c0, c1]));
    // Téléphone : la poignée fait descendre la fenêtre, puis la recentre
    await ecran(390, 844, true); await aller(); await ev("document.querySelector('.carte [data-agir=modifier]').click()"); await w(150); const t0 = await boite(E); await ev("document.querySelector('#editeur .poignee').click()"); await w(80); const t1 = await boite(E), tp = await boite(E + ' .principal'); await photo('telephone-bas.png');
    await ev("document.querySelector('#editeur .poignee').click()"); await w(80); const t2 = await boite(E); voir('téléphone : en bas, puis au centre, sans débord', pres(t1.y, 422) && t1.x >= 0 && t1.d <= 390 && tp.b <= 845 && pres(t2.y, t0.y), JSON.stringify([t0, t1, t2, tp])); voir('téléphone : rien ne dépasse en largeur', await ev("document.querySelector('#editeur').scrollWidth <= document.querySelector('#editeur').clientWidth"));
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
