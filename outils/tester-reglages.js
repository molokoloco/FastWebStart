#!/usr/bin/env node
/*
 * Contrôle de la page des réglages dans un Chrome invisible au profil neuf.
 * node outils/tester-reglages.js <dossier de travail> [1 ou 2] : le profil et les captures y sont écrits.
 * 1 = réglages en direct ; 2 = prise en main, Foxy, largeurs d'écran. Sans numéro, tout. Les deux parties peuvent tourner en même temps.
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const PARTIE = process.argv[3] || '';
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9400 + (process.pid % 400);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profilJetable(travail, 'profil-reg-')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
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

    const clic = (sel) => ev(`document.querySelector('${sel}').click()`);
    await taille(1863, 960);
    if (PARTIE !== '2') {
    voir('page des réglages et aperçu affichés', await aller('reglages.html')); await w(2500);
    voir('au départ : aucun widget, ni bouton dans la barre', await ev("(() => { const d = document.querySelector('#vue').contentDocument; return !d.querySelector('.widget') && !d.querySelector('#barre [data-agir=widgets]') && /Aucun widget/.test(document.querySelector('#poses').textContent); })()"));
    await aller('index.html', "window.FWSWidgets && document.querySelector('.carte li a')"); await ev("localStorage.setItem('fws-guide', '0')"); await ev("document.querySelector('[data-agir=organiser]').click(); document.querySelector('#bord-droite > [data-agir=widgets]').click()");
    voir('« Organiser » : zone « Nouveau widget »', await jusqua("document.querySelector('#d-widgets')?.open && document.querySelector('#w-dispo [data-w=ajouter]')", 5000)); await ev("document.querySelector('#w-dispo [data-w=ajouter]').click()"); await jusqua("document.querySelector('#bord-droite .widget')", 5000);
    await ev("document.querySelector('#d-widgets').close(); document.querySelector('[data-agir=organiser]').click()"); voir('« Terminer » : zones retirées', await ev("!document.querySelector('.nouvelle')"));
    await aller('reglages.html'); await jusqua("document.querySelector('#vue').contentDocument.querySelector('#bord-droite .widget')?.offsetWidth", 15000); await w(2500);
    voir('au départ : fond sombre', await ev(`${dans('html', 'backgroundColor')} === 'rgb(20, 33, 61)' && document.querySelector('[name=habit]:checked').value === 'marine'`));
    voir('horloge ajoutée : en bas à droite', await ev("(() => { const v = document.querySelector('#vue'), x = v.contentDocument.querySelector('#bord-droite .widget'); const r = x.getBoundingClientRect(); return x.dataset.place === 'fin' && r.right > v.clientWidth - 40 && r.bottom <= v.clientHeight && r.bottom > v.clientHeight - 90; })()"), await ev("JSON.stringify(document.querySelector('#vue').contentDocument.querySelector('.widget').getBoundingClientRect())"));
    voir("au départ : l'heure à droite des couleurs, sur la même ligne", await ev("(() => { const d = document.querySelector('#vue').contentDocument, r = d.querySelector('#heure').getBoundingClientRect(), c = d.querySelector('#couleurs').getBoundingClientRect(); return c.right < r.left && c.bottom > r.top; })()"));
    const LIEN = "document.querySelector('#vue').contentDocument.querySelector('.carte li a')", aucune = await ev("document.querySelector('#vue').contentWindow.performance.getEntriesByType('resource').filter((x) => x.name.includes('/liens-')).length"); voir('aucune police de liens lue au départ', aucune === 0, String(aucune));
    for (const [cle, nom] of [['orbitron', 'FWS Orb'], ['montserrat', 'FWS Mon'], ['bebas', 'FWS Beb'], ['playfair', 'FWS Pla'], ['squada', 'FWS Squ']]) {
      await ev(`document.querySelector('[name="police"][value="${cle}"]').click()`); const vue = "document.querySelector('#vue').contentDocument";
      voir(`police ${cle} : lue et posée sur les liens seulement`, await jusqua(`[...${vue}.fonts].some((f) => f.family.includes('${nom}') && f.status === 'loaded') && getComputedStyle(${LIEN}).fontFamily.includes('${nom}') && !getComputedStyle(${vue}.querySelector('.tete h2')).fontFamily.includes('${nom}')`, 10000)); await photo(`police-${cle}.png`);
    }
    await ev(`document.querySelector('[name="police"][value="systeme"]').click()`); voir('police du système remise', await jusqua(`!getComputedStyle(${LIEN}).fontFamily.includes('FWS')`, 2000)); await photo('reg.png');
    voir('plus de choix de mise en page : la largeur décide', await ev("!document.querySelector('[name=mise], #mises') && !document.querySelector('#vue').contentDocument.querySelector('#mises, [data-mise-choix]')"));
    const couleur = (id, v) => ev(`(() => { const x = document.querySelector('#${id}'); x.value = '${v}'; x.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    const fonds = new Set(); for (const k of await ev('Object.keys(Commun.THEMES)')) { await clic(`[name="habit"][value="${k}"]`); await w(200); fonds.add(await ev(dans('html', 'backgroundColor')) + await ev(dans('.tete h2', 'color'))); if (k === 'julienweb') await photo('reg-julienweb.png'); } voir('un clic par thème, tous visibles dans la page', fonds.size === await ev('Object.keys(Commun.THEMES).length'), String(fonds.size));
    await couleur('fond-libre', '#f1e7d6'); voir('couleur à soi : plus aucun thème coché, et c’est dit', await jusqua("!document.querySelector('[name=habit]:checked') && !document.querySelector('#n-habit').hidden", 2000)); voir('fond changé, texte foncé', await jusqua(`${dans('html', 'backgroundColor')} === 'rgb(241, 231, 214)' && ${dans('body', 'color')} === 'rgb(26, 29, 34)'`, 2000)); await photo('reg-sable.png');
    // Tailles au pixel : ce qui est écrit dans les réglages est ce qui est affiché
    const mesure = () => ev(`(() => { const a = ${LIEN}, h = a.ownerDocument.querySelector('.tete h2'), z = a.ownerDocument.querySelector('.zone'); return { px: getComputedStyle(a).fontSize, haut: a.offsetHeight, titre: getComputedStyle(h).fontSize, col: a.closest('.carte').offsetWidth, coul: getComputedStyle(h).color, lien: getComputedStyle(a).color }; })()`);
    for (const [k, px, ligne, titre, col] of [['tres', 11, 15, 14, 126], ['condensee', 13, 19, 16, 144], ['aeree', 15, 23, 18, 157]]) {
      await clic(`[data-densite="${k}"]`); await w(250); const m = await mesure();
      voir(`densité ${k} : mesures exactes, titres plus grands que les liens`, m.px === px + 'px' && m.haut === ligne && m.titre === titre + 'px' && m.col === col && titre > px, JSON.stringify(m));
      const deux = await ev("[...document.querySelector('#vue').contentDocument.querySelectorAll('.tete h2')].filter((h) => h.offsetWidth && h.clientHeight > parseFloat(getComputedStyle(h).fontSize) * 2.4).map((h) => h.textContent).join(', ')");
      voir(`densité ${k} : chaque titre d'origine sur une ligne`, !deux, deux);
    }
    voir('DuckDuckGo : éteint et grisé hors de l’extension, avec la raison', await ev("(() => { const c = document.querySelector('[data-reg=ddg]'); return !c.checked && c.disabled && /extension seulement/.test(c.closest('label').textContent); })()"));
    voir('un seul réglage de taille, plus de curseur', await ev("document.querySelectorAll('[data-densite]').length === 4 && !document.querySelector('#apparence input[type=range]')")); let m;
    const teintes = new Set(); for (const t of ['#ffbf47', '#63cdff', '#cdb4ff']) { await couleur('titre-libre', t); await w(250); m = await mesure(); if (m.coul !== m.lien) teintes.add(m.coul); } voir('couleur de titres à soi, différente des liens', teintes.size === 3, [...teintes].join(' '));
    voir('anciennes couleurs de titres toujours lues', await ev("['ambre', 'ciel', 'menthe', 'corail', 'lilas', 'liens'].every((t) => Commun.lireReglages({ titre: t }).titre === t) && !Commun.lireReglages({ fond: 'autre' }).fond"));
    voir('anciens réglages « grande » repris', await ev("(() => { const r = Commun.lireReglages({ taille: 'tres-grande', onglet: 'accueil' }); return r.px === 19 && r.ligne === 29 && !r.onglet && !Object.keys(Commun.lireReglages({ px: 3, ligne: 900, titre: 'url(x)' })).length; })()"));
    voir('anciennes mesures ramenées à une densité', await ev("[[10, 11], [12, 13], [14, 15], [17, 15], [18, 19]].every(([a, b]) => { const r = Commun.lireReglages({ px: a, pxTitre: 14, ligne: 20, col: 142, ecart: 24 }); return r.px === b && Object.entries(Object.values(Commun.DENSITES).find((d) => d.px === b)).every(([k, v]) => r[k] === v); })"));
    voir("ancienne taille de départ : Aérée", await ev("Commun.lireReglages({ px: 12, pxTitre: 14, ligne: 16, col: 124, ecart: 12 }).px === Commun.REGLAGES.px"));
    await clic('[data-densite="grande"]'); await w(200); voir('texte agrandi', (await mesure()).px === '19px');
    await ev("document.querySelector('#nom-style').value = 'Plage'; document.querySelector('#garder').requestSubmit()"); voir('style gardé', await ev("document.querySelectorAll('#miens .vignette').length === 1"));
    voir('anciennes mises en page : lues sans erreur, puis oubliées', await ev("['couronne', 'cotes', 'lignes', 'colonnes'].every((m) => { const r = Commun.lireReglages({ mise: m, fond: '#f1e7d6' }), h = document.createElement('div'); FWSPoser({ mise: m }, h); return !('mise' in r) && r.fond === '#f1e7d6' && h.dataset.mise === 'colonnes'; })"));
    await clic('[data-style-mien="0"]'); voir('style gardé appliqué', await ev("(() => { const r = JSON.parse(localStorage.getItem('fws-reglages')); return !('mise' in r) && r.fond === '#f1e7d6' && r.px === 19 && r.titre === '#cdb4ff'; })()"));
    await clic('[data-style-oter="0"]'); await clic('#avis button'); voir('suppression annulée', await ev("document.querySelectorAll('#miens .vignette').length === 1"));
    await clic('[data-carte="ia"]'); voir('carte cachée en direct', await jusqua("document.querySelector('#vue').contentDocument.querySelector('[data-id=ia]').offsetWidth === 0", 2000)); await clic('[data-carte="ia"]');
    await clic('[data-reg="heure"]'); voir('heure cachée', await jusqua(`${dans('#heure', 'display')} === 'none'`, 2000));
    await clic('[data-agir="reglages-origine"]'); voir("réglages d'origine", await jusqua("document.querySelector('#vue').contentDocument.documentElement.dataset.mise === 'colonnes' && document.querySelector('#vue').contentDocument.documentElement.dataset.fond === 'fonce'", 2000));
    voir('numéro de version : en haut et dans « À propos », le même que sur la page', await ev("(() => { const n = document.querySelector('#vue').contentDocument.querySelector('#pied p').textContent.match(/V\\d+\\.\\d+\\.\\d+/)[0], t = document.querySelector('#tete small'); return t.textContent === n && t.offsetHeight > 0 && document.querySelector('#donnees').textContent.includes('Fast Web Start ' + n); })()"));
    voir('onglet Thème en premier, ouvert au départ', await ev("document.querySelector('#sommaire a').hash === '#theme' && document.querySelector('#theme').offsetHeight > 0 && document.querySelectorAll('#sommaire a').length === 6"));
    await clic('[data-demande="exemple=hello-world"]'); voir('« Créez le vôtre » : le code de Hello World s’ouvre', await jusqua("(() => { const d = document.querySelector('#vue').contentDocument; return d.querySelector('#atelier')?.open && d.querySelector('#at-nom').value === 'Hello World (copie)' && d.querySelector('#at-vue iframe:not(.attend)'); })()", 8000));
    await ev("document.querySelector('#vue').contentDocument.querySelector('#atelier [data-fermer]').click()"); voir('exemples à télécharger', await ev("Promise.all([...document.querySelectorAll('#exemples a')].map((a) => fetch(a.href).then((r) => r.json()).then((x) => x.fwsWidget === 1))).then((v) => v.length === 2 && v.every(Boolean))"));
    voir('widget nommé', await ev("/Flat Clock/.test(document.querySelector('#poses').textContent)"));
    await clic('#sommaire a[href="#liens"]'); await photo('reg-liens.png');
    voir('une partie à la fois', await ev("[...document.querySelectorAll('section')].filter((x) => x.offsetHeight).length === 1"));
    await clic('[data-demande="modifier=ia"]'); voir("« Modifier » s'ouvre dans la page", await jusqua("document.querySelector('#vue').contentDocument.querySelector('#editeur').open")); await photo('reg-modifier.png');
    await ev("document.querySelector('#vue').contentDocument.querySelector('#editeur').close(); document.querySelector('#vue').contentDocument.querySelector('.carte li a').click()"); await w(500); voir("un lien de l'aperçu n'ouvre rien", await ev("document.querySelector('#vue').contentWindow.location.pathname.endsWith('index.html')"));

    }
    if (PARTIE !== '1') {
    if (PARTIE) await aller('index.html', "document.querySelector('.carte li a')");
    // Prise en main, aux tailles d'écran courantes
    const BULLE = "(() => { const g = document.querySelector('#guide'); if (!g?.matches(':popover-open')) return null; const r = g.getBoundingClientRect(), c = document.querySelector('.g-cible').getBoundingClientRect(); return { n: g.querySelector('small').textContent, titre: g.querySelector('h2').textContent, sens: g.dataset.sens, dedans: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, cache: !(r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom), foyer: document.activeElement.id || document.activeElement.dataset.g }; })()";
    for (const [l, h] of [[320, 568], [390, 844], [768, 1024], [1280, 720], [1920, 1080]]) {
      await taille(l, h); await ev("localStorage.setItem('fws-guide', '[1,0]')"); await aller('index.html', "document.querySelector('#guide')?.matches(':popover-open')"); const faux = [];
      for (let i = 1; i <= 4; i++) { await w(150); const b = await ev(BULLE); if (b?.n !== `${i} sur 4` || !b.dedans || b.cache) faux.push(JSON.stringify(b)); if (l === 390 || l === 320) await photo(`guide-${l}-${i}.png`); await clic('[data-g="apres"]'); }
      voir(`guide à ${l} px : dans l'écran, sans cacher ce qu'il montre`, !faux.length, faux.join(' | '));
    }
    await ev("localStorage.setItem('fws-guide', '[2,0]')"); await aller('index.html', "document.querySelector('#guide small')?.textContent === '2 sur 4'"); voir('guide repris à son étape', (await ev(BULLE))?.n === '2 sur 4');
    await ev("localStorage.setItem('fws-guide', '[2,3]')"); await aller('index.html', "document.querySelector('[data-agir=reglages]')"); await w(400); voir('guide ignoré trois fois : il ne revient plus', await ev("!document.querySelector('#guide')")); await taille(1863, 960);

    // Foxy : lent, à une demi-page de la souris, insaisissable
    await ev("localStorage.setItem('fws-guide', '0'); localStorage.removeItem('fws-reglages')"); await taille(1600, 900); await aller('index.html', "document.querySelector('#foxy')?.offsetWidth && document.querySelector('#heure time[datetime]')");
    const souris = (x, y) => dire('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, pointerType: 'mouse' }, sessionId), ou = () => ev("(() => { const r = document.querySelector('#foxy').getBoundingClientRect(); return Math.round(r.left + r.width / 2); })()");
    // Loin de l'horloge en bas à droite : son cadre isolé garde les mouvements de souris pour lui
    // Durée prise à l'horloge de la page, du mouvement de souris à l'arrivée : la charge de la machine n'y compte pas
    await ev("addEventListener('pointermove', () => { window.t0 = performance.now(); }, { once: true }); document.querySelector('#foxy').addEventListener('transitionend', (e) => { if (e.propertyName === 'transform') window.t1 ||= performance.now(); }); true");
    const f0 = await ou(); await souris(1420, 400); await jusqua('window.t1', 6000); const f2 = await ou(), duree = Math.round(await ev('window.t1 - window.t0'));
    // 620, une demi-page plus loin, ou la place libre la plus proche quand un lien monte jusque-là
    voir('Foxy lent : deux secondes pour se poser à une demi-page', duree > 1800 && duree < 2600 && Math.abs(f2 - 620) < 40, `départ ${f0}, arrivé ${f2} en ${duree} ms`);
    // Écart relevé par la page à l'arrivée de Foxy, pas après un délai fixe : son trajet prend 650 ms, une machine chargée le retarde. Seul un trajet court compte : le trajet lent dure au moins 1,4 s. Sans fuite, 0 et le contrôle échoue
    // Foxy se promène : si la souris arrive à plus de 150 px de lui, il n'a pas à fuir. L'approche est alors refaite, cinq fois au plus
    const approcher = async (sens) => { for (let i = 0; i < 5; i++) { const e = await approche(sens); if (e !== null) return e; } return 0; };
    const approche = async (sens) => {
      const sx = await ou() + sens * 60; await ev("window.pose = 0; window.arrivee = null; addEventListener('pointermove', (e) => requestAnimationFrame(() => { const r = document.querySelector('#foxy').getBoundingClientRect(); window.arrivee = Math.abs(r.left + r.width / 2 - e.clientX); }), { once: true }); document.querySelector('#foxy').addEventListener('transitionend', (e) => { if (e.propertyName === 'transform' && e.elapsedTime < 1 && !window.pose) { const r = document.querySelector('#foxy').getBoundingClientRect(); window.pose = Math.round(r.left + r.width / 2); } }); true");
      await souris(sx, 110); await jusqua('window.arrivee !== null', 5000); const loin = await ev('window.arrivee === null || window.arrivee >= 140'); return await jusqua('window.pose', loin ? 700 : 2500) ? Math.abs(await ev('window.pose') - sx) : loin ? null : 0;
    };
    const ecarts = []; for (let i = 0; i < 10; i++) ecarts.push(await approcher(i % 2 ? 1 : -1));
    voir('Foxy insaisissable : dix approches', Math.min(...ecarts) >= 150, ecarts.join(' '));
    // Là où les liens montent jusqu'en haut, Foxy n'en cache aucun au repos et fuit toujours la souris. Son corps va de 34 px à gauche à 20 px à droite de son centre
    const caches = () => ev("(() => { const b = document.querySelector('#foxy').getBoundingClientRect(), x = b.left + b.width / 2; return [...document.querySelectorAll('.carte li a, .carte h2')].filter((a) => { const r = document.createRange(); r.selectNodeContents(a); const t = r.getBoundingClientRect(); return t.width && t.left < x + 20 && t.right > x - 34 && t.top < b.bottom && t.bottom > b.top; }).map((a) => a.textContent.trim()).join(', '); })()");
    for (const [mise, couleur, densite] of [['colonnes', 'bleue', 'tres'], ['colonnes', 'rouge', 'aeree']]) {
      await ev(`localStorage.setItem('fws-reglages', JSON.stringify({ couleur: '${couleur}', ...Commun.DENSITES.${densite} }))`); await taille(...(densite === 'tres' ? [1600, 850] : [1920, 950])); await aller('index.html', "document.querySelector('#foxy')?.offsetWidth && document.querySelector('#heure time[datetime]')"); await w(300);
      const depart = await caches(); await ev('scrollTo(0, 0)'); const defile = await ev('document.documentElement.scrollHeight - innerHeight'), pres = [], vus = [];
      for (let i = 0; i < 5; i++) pres.push(await approcher(i % 2 ? 1 : -1));
      // Posé : plus aucun trajet en cours, deux relevés de suite
      for (const x of [480, densite === 'tres' ? 1120 : 1152]) { await souris(x, 500); let n = 0; for (let k = 0; k < 60 && n < 3; k++) { await w(150); n = await ev("document.querySelector('#foxy').getAnimations().length") ? 0 : n + 1; } vus.push(await caches()); }
      voir(`${mise} ${couleur}, ${densite} : Foxy ne cache aucun nom${densite === 'tres' ? ', pas de défilement en 1600 x 850' : ''}`, !depart && !vus.join('') && (densite !== 'tres' || defile <= 0), `${depart} | ${vus.join(' | ')} | défile de ${defile} px`); voir(`${mise} ${couleur} : Foxy insaisissable`, Math.min(...pres) >= 150, pres.join(' '));
    }
    await ev("localStorage.removeItem('fws-reglages')"); await taille(1863, 960);

    voir('« Réglages » depuis la page', (await aller('index.html', "document.querySelector('[data-agir=reglages]') && document.querySelector('#heure time[datetime]')")) && (await clic('[data-agir="reglages"]'), await jusqua("location.pathname.endsWith('reglages.html')")));
    for (const x of [320, 390, 1024, 1280, 1920, 2560]) {
      await taille(x, x < 500 ? 844 : 900); await aller('reglages.html'); await w(200);
    let trop = []; for (const partie of ['theme', 'apparence', 'recherche', 'liens', 'widgets', 'donnees']) { await clic(`#sommaire a[href="#${partie}"]`); const v = await ev("(() => { const l = document.documentElement.clientWidth, t = [...document.querySelectorAll('header *, nav *, main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.right > l + 1 && !e.closest('.cache, #sommaire'); }); return [document.documentElement.scrollWidth - l, t.slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 20)).join(' ; ')]; })()"); if (v[0] > 0 || v[1]) trop.push(partie + ' ' + v); }
      voir(`${x} px sans débordement`, !trop.length, trop.join(' | ')); if (x < 1300) { await clic('#sommaire a[href="#theme"]'); await photo(`reg-${x}.png`); }
    }
    await taille(390, 844); await aller('reglages.html#liens'); await clic('[data-demande="modifier=ia"]'); voir('petit écran : « Modifier » ouvre la carte sur la page', await jusqua("location.pathname.endsWith('index.html') && document.querySelector('#editeur').open && document.querySelector('#ed-nom').value === 'IA'"));

    // Des lignes sur un téléphone, des colonnes dès que la fenêtre s'élargit, même si un ancien réglage disait autre chose
    const MISE = 'document.documentElement.dataset.mise', charge = "document.querySelectorAll('.carte li a').length > 100 && document.querySelector('#heure time[datetime]')";
    await ev("localStorage.setItem('fws-reglages', JSON.stringify({ mise: 'lignes' }))"); await aller('index.html', charge); const tel = await ev(MISE); voir('ancien choix de mise en page effacé', await ev("!('mise' in JSON.parse(localStorage.getItem('fws-reglages')))")); await taille(1863, 960);
    voir('téléphone en lignes, grand écran en colonnes', tel === 'lignes' && await jusqua(`${MISE} === 'colonnes'`, 2000), tel);
    await taille(760, 900); const a760 = await jusqua(`${MISE} === 'lignes'`, 2000); await taille(761, 900); voir('bascule à 760 px, dans les deux sens', a760 && await jusqua(`${MISE} === 'colonnes'`, 2000));
    for (const l of [1863, 1400, 1100]) { await taille(l, 900); await w(300); const b = await ev("(() => { const R = (x) => document.querySelector(x).getBoundingClientRect(), h = R('#heure'); return { ecart: Math.round(h.left + h.width / 2 - document.documentElement.clientWidth / 2), ordre: R('#couleurs').right < h.left && h.right < R('#outils').left, ligne: R('#barre').height < 50 }; })()"); voir(`barre à ${l} px : date au centre, boutons à droite, une ligne`, Math.abs(b.ecart) <= 2 && b.ordre && b.ligne, JSON.stringify(b)); }
    const h1 = await ev("document.querySelector('#heure').textContent");
    await ev('{ const V = Date; window.Date = class extends V { constructor(...a) { if (a.length) super(...a); else super(V.now() + 60000); } }; } 1');
    voir("l'heure : « Samedi 2 Janvier 01:05 », sans secondes ni gras, et les minutes tournent", /^\p{Lu}\p{Ll}+ \d{1,2} \p{Lu}\p{Ll}+ \d\d:\d\d$/u.test(h1) && !await ev("document.querySelector('#heure b')") && await jusqua(`document.querySelector('#heure').textContent !== ${JSON.stringify(h1)}`, 2500), h1);

    // L'onglet Liens : ranger, annuler, exporter, reprendre l'origine
    await aller('reglages.html#liens'); const ordre = () => ev("[...document.querySelector('#cartes ul').children].slice(0, 3).map((x) => x.dataset.id).join()"), o1 = await ordre(), [a, b, c] = o1.split(',');
    voir('« Ajouter des liens » en premier', await ev("document.querySelector('#liens button').dataset.demande === 'ajouter'"));
    await clic('#cartes li [data-l="descendre"]'); const o2 = await ordre();
    voir('une carte descend, sur la page aussi', o2 === [b, a, c].join() && await jusqua(`(() => { const l = [...document.querySelector('#vue').contentDocument.querySelectorAll('.carte')].map((x) => x.dataset.id); return l.indexOf('${b}') < l.indexOf('${a}'); })()`, 2000), o2);
    await clic('#avis button'); voir('« Annuler » la remet', await ordre() === o1, await ordre());
    await ev("(() => { window.lu = null; const f = URL.createObjectURL; URL.createObjectURL = (x) => { x.text().then((t) => { window.lu = JSON.parse(t); }); return f.call(URL, x); }; })()"); await clic('#liens [data-agir="liens-exporter"]');
    voir('export des liens : les cartes, rien de privé', await jusqua("window.lu && Object.keys(window.lu).join() === 'fws,cartes' && window.lu.cartes.length === FWS_DEFAUT.length", 3000), await ev("window.lu && Object.keys(window.lu).join()"));
    await clic('#cartes [data-carte="ia"]'); await clic('#cartes li [data-l="descendre"]'); await clic('#liens [data-agir="liens-origine"]');
    voir("liens d'origine : ordre remis, carte cachée revenue", await ordre() === o1 && await ev("document.querySelector('[data-carte=ia]').checked && !document.querySelector('#liens [data-agir=liens-avant]').hidden"), await ordre());
    }
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
