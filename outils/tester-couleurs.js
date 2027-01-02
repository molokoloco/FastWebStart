#!/usr/bin/env node
/*
 * Contrôle des pages bleue, blanche et rouge dans un Chrome invisible au profil neuf.
 * node outils/tester-couleurs.js <dossier de travail> [mises|reste] : le profil et les captures y sont écrits.
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2] && path.resolve(process.argv[2]); if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const partie = process.argv[3]; // « mises » ou « reste » : une moitié du contrôle, pour lancer les deux ensemble ; sans rien, tout
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9800 + (process.pid % 150);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profilJetable(travail, 'profil-coul-')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 80 && !v; i++) { await w(250); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
    const s = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; });
    let n = 0; const att = new Map(), journal = [];
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') journal.push(m.params.entry.text + ' ' + (m.params.entry.url || '')); };
    const dire = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; att.set(id, r); s.send(JSON.stringify({ id, method, params, sessionId })); });
    const { result: { targetId } } = await dire('Target.createTarget', { url: 'about:blank' }), { result: { sessionId } } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const d of ['Page', 'Runtime', 'Log']) await dire(d + '.enable', {}, sessionId);
    const ev = async (expression) => { const r = (await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description + ' ← ' + expression.slice(0, 90)); return r.result.value; };
    const jusqua = async (expression, ms = 5000) => { for (const t = Date.now(); Date.now() - t < ms; await w(80)) if (await ev(expression).catch(() => false)) return true; return false; };
    const taille = (width, height) => dire('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
    const theme = (value) => dire('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }, sessionId);
    const photo = async (nom) => { await w(300); fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, sessionId)).result.data, 'base64')); };
    const aller = async () => { await dire('Page.navigate', { url: base + 'index.html' }, sessionId); await w(150); return jusqua("typeof FWS_DEFAUT !== 'undefined' && document.querySelectorAll('.carte').length > 10 && document.readyState === 'complete'"); };
    const poser = async (cles) => { cles = { 'fws-guide': 0, ...cles }; await ev(`localStorage.clear(); Object.entries(${JSON.stringify(cles)}).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)))`); await aller(); };
    // Contrastes : texte des cartes, titres, barre et champ, sur les deux bouts du fond
    const contraste = `(() => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = (c, f = [255, 255, 255]) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = 'rgb(' + f + ')'; cv.fillRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lum = (c) => { const [r, g, b] = c.map((x) => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, k = (a, b) => { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
      const sonde = document.createElement('i'); document.body.append(sonde); const lire = (nom) => { sonde.style.color = ''; sonde.style.color = 'var(' + nom + ')'; return getComputedStyle(sonde).color; }, fonds = ['--fond', '--fond2'].map((x) => rgb(lire(x)));
      const pire = [];
      for (const e of document.querySelectorAll('h1, h2, #barre button, .carte a, .carte li, #q, footer *')) { if (!e.offsetWidth || ![...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim())) continue;
        const couches = []; let plein = false; for (let x = e; x && x !== document.body && !plein; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b !== 'rgba(0, 0, 0, 0)') { couches.unshift(b); plein = !/rgba|\\/ /.test(b); } }
        const enHaut = !!e.closest('#barre'), st = getComputedStyle(e), seuil = parseFloat(st.fontSize) >= 24 ? 3 : 4.5; for (const f of enHaut ? fonds.slice(0, 1) : [fonds[0].map((x, i) => x + (fonds[1][i] - x) * Math.min(1, (e.getBoundingClientRect().bottom + scrollY) / document.documentElement.scrollHeight))]) { const fond = couches.reduce((a, b) => rgb(b, a), f), r = k(rgb(st.color, fond), fond); if (r < seuil) pire.push(e.tagName + (e.id ? '#' + e.id : '') + ' « ' + e.textContent.trim().slice(0, 14) + ' » ' + r.toFixed(2)); } }
      const bord = Math.min(...fonds.map((f) => k(rgb(lire('--champ-bord'), f), f))), champ = Math.min(...fonds.map((f) => k(rgb(lire('--champ'), f), f))); sonde.remove(); return { pire: [...new Set(pire)], bord: +bord.toFixed(2), champ: +champ.toFixed(2) }; })()`;
    // Thèmes des réglages : lisibles en clair comme en sombre, titres distincts des liens, tous différents
    if (partie === 'themes') {
      await taille(1600, 900); await aller(); const themes = await ev('Commun.THEMES'), vus = new Set();
      for (const [cle, { r }] of Object.entries(themes)) for (const t of ['light', 'dark']) {
        await theme(t); const image = t === 'dark' || cle === 'nb'; await poser({ 'fws-reglages': r, 'fws-widgets': { poses: [{ k: 'w0', id: 'flat-clock-3d', bord: 'droite', place: 'fin', o: { modele: 'julien' } }], miens: [] } }); if (image) await jusqua("document.querySelector('.widget iframe:not(.attend)')", 4000);
        const m = await ev(contraste), d = await ev("(() => { const c = (e, p) => getComputedStyle(document.querySelector(e))[p]; return { titre: c('.tete h2', 'color'), lien: c('.carte li a', 'color'), fond: c('html', 'backgroundColor') }; })()");
        voir(`thème ${cle} ${t} : lisible`, !m.pire.length && Math.max(m.bord, m.champ) >= 3, `${m.pire.slice(0, 4).join(' ; ')} (champ ${m.champ}, son bord ${m.bord})`); voir(`thème ${cle} ${t} : titres distincts des liens`, d.titre !== d.lien, `${d.titre} / ${d.lien}`); vus.add(d.fond + d.titre); if (image) await photo(`theme-${cle}-${t}.png`);
      }
      voir('tous les thèmes sont différents', vus.size >= Object.keys(themes).length, String(vus.size)); voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | ')); return;
    }
    // Le principe de la page : un gros champ, centré sur les liens, des cartes de chaque côté, rien qui le touche
    if (partie !== 'reste') await aller();
    if (partie !== 'reste') for (const [x, y, gros] of [[1100, 800], [1366, 768], [1920, 950], [2560, 1300], [1366, 768, { px: 19 }], [1920, 950, { px: 19 }]]) { await taille(x, y); for (const mise of ['colonnes', 'lignes']) { const faux = []; for (const c of ['bleue', 'blanche', 'rouge']) {
      await poser({ 'fws-reglages': { mise, couleur: c, ...gros } }); await w(60);
      const r = await ev(`(() => { const b = (e) => e.getBoundingClientRect(), q = b(document.querySelector('#cadre')), v = [...document.querySelectorAll('.carte')].filter((e) => e.offsetWidth).map((e) => ({ n: e.textContent.trim().slice(0, 12), r: b(e) })), g = Math.min(...v.map((e) => e.r.left)), d = Math.max(...v.map((e) => e.r.right)), dit = [];
        if (q.height < 56 || q.width < 380) dit.push('petit champ ' + Math.round(q.width) + 'x' + Math.round(q.height)); if (Math.abs((q.left + q.right) - (g + d)) / 2 > 60) dit.push('décentré de ' + Math.round((q.left + q.right - g - d) / 2)); if (q.top < 0 || q.bottom > innerHeight) dit.push('hors écran');
        for (const e of v) if (e.r.left < q.right && e.r.right > q.left && e.r.top < q.bottom && e.r.bottom > q.top) dit.push('touche ' + e.n);
        const deux = v.some((e) => e.r.bottom <= q.top + 1) && v.some((e) => e.r.top >= q.bottom); if (!deux) dit.push('cartes toutes du même côté');
        for (let i = 0; i < v.length; i++) for (let j = 0; j < i; j++) { const a = v[i].r, z = v[j].r; if (a.left < z.right - 1 && a.right > z.left + 1 && a.top < z.bottom - 1 && a.bottom > z.top + 1) dit.push(v[i].n + ' sur ' + v[j].n); }
        if ('${mise}' === 'colonnes') { for (const id of ['haut', 'bas']) { const z = document.querySelector('#' + id), e = parseFloat(getComputedStyle(z).rowGap), rangs = {}; for (const c of z.querySelectorAll('.carte')) if (c.offsetWidth) { const [l, k] = c.style.gridArea.split(' / '); ((rangs[l] ||= {})[k] ||= []).push(b(c).height); }
          for (const l of Object.values(rangs).map((x) => Object.values(x).map((p) => p.reduce((a, h) => a + h + e, -e)))) { const t = [...l].sort((a, z) => a - z); if (t.length > 2 && t[0] + e + t[1] <= t.at(-1) - 1) dit.push(id + ' : deux colonnes à empiler'); } } }
        const trop = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (trop > 0) dit.push('déborde ' + trop); return dit; })()`);
      if (r.length) faux.push(c + ' : ' + r.slice(0, 3).join(', ')); if (c === 'blanche') await photo(`mise-${mise}-${x}${gros ? '-gros' : ''}.png`); } voir(`${mise}, ${x} px${gros ? ', grosses lettres' : ''} : gros champ au milieu`, !faux.length, faux.join(' | ')); } }
    if (partie === 'mises') return;
    const touche = async (key, code) => { const o = { key, code, modifiers: 1, windowsVirtualKeyCode: code.charCodeAt(3) }; await dire('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...o }, sessionId); await dire('Input.dispatchKeyEvent', { type: 'keyUp', ...o }, sessionId); await w(80); };
    const vues = "[...document.querySelectorAll('.carte')].filter((c) => c.offsetWidth).map((c) => c.dataset.id)", couleur = 'document.documentElement.dataset.couleur';
    const garde = (k) => ev(`JSON.parse(localStorage.getItem('${k}'))`);

    await taille(1536, 900); voir('page affichée', await aller()); await poser({});
    const defaut = await ev('FWS_DEFAUT'), attendues = (c) => defaut.filter((x) => x.p === c || x.p === 'toutes').map((x) => x.id).sort().join();
    voir('première ouverture : bleue', await ev(couleur) === 'bleue' && (await ev(vues)).sort().join() === attendues('bleue'));
    await ev("document.querySelector('#q')?.focus()"); const saisie = await ev("document.activeElement.value");
    for (const [k, code, c] of [['r', 'KeyR', 'rouge'], ['w', 'KeyW', 'blanche'], ['b', 'KeyB', 'bleue'], ['®', 'KeyR', 'rouge']]) { await touche(k, code); voir(`Alt + ${k} : ${c}`, await ev(couleur) === c && (await ev(vues)).sort().join() === attendues(c) && await ev(`document.querySelector('[data-couleur-choix=${c}]').getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#couleurs [aria-pressed=true]').length === 1`)); }
    voir('champ de recherche inchangé par les raccourcis', await ev('document.activeElement.value') === saisie);
    await aller(); voir('couleur retenue au retour', await ev(couleur) === 'rouge');
    const google = await ev("[...document.querySelectorAll('.carte')].filter((c) => c.offsetWidth).flatMap((c) => [...c.querySelectorAll('a')]).filter((a) => /(^|\\.)(google|youtube|gmail)\\./.test(new URL(a.href).hostname)).map((a) => a.href)");
    voir('page rouge sans Google', !google.length, google.join(' '));
    const indice = () => ev("document.querySelector('#indice').textContent"); voir('page rouge : Entrée sans Google', /sur DuckDuckGo/.test(await indice()), await indice());
    await ev("document.querySelector('[data-couleur-choix=blanche]').click()"); voir('page blanche : Entrée sur Google', /sur Google/.test(await indice()), await indice()); voir('page blanche avec Google', await ev("[...document.querySelectorAll('.carte')].some((c) => c.offsetWidth && c.querySelector('a[href^=\"https://www.google.com/\"]'))"));

    voir('un seul accueil, sans Accueil ni Code', await ev("!document.querySelector('nav, [data-onglet], .carte[data-o]')"));
    // Une liste gardée avant les trois pages : rien de ce que la personne a changé ne se perd
    const vieille = defaut.filter((c) => (c.p === 'bleue' || c.p === 'toutes') && c.id !== 'systemes' && c.id !== 'voyage').map(({ p: _, ...c }) => ({ ...c, ...(/^(doc-web|code-et-entraide)$/.test(c.id) ? { o: 'code' } : { o: 'accueil' }) })); vieille[0].n = 'Mes IA'; vieille[1].l = vieille[1].l.slice(0, 2); vieille.splice(3, 0, { id: 'c-perso', n: 'Perso', o: 'accueil', z: 'haut', l: [{ u: 'https://exemple.fr/', t: 'Exemple', r: '' }] });
    await poser({ 'fws-cartes': vieille }); const neuve = await garde('fws-cartes'), par = (id) => neuve.find((c) => c.id === id);
    voir('ancienne liste : changements gardés', par(vieille[0].id).n === 'Mes IA' && par(vieille[1].id).l.length === 2 && par('c-perso')?.p === 'toutes' && !par('voyage') && neuve.filter((c) => vieille.some((x) => x.id === c.id)).map((c) => c.id).join() === vieille.map((c) => c.id).join());
    voir('ancienne liste : cartes de la partie Code sur la page', ['doc-web', 'code-et-entraide'].every((id) => par(id)?.z === 'haut') && neuve.every((c) => !('o' in c)) && (await ev(vues)).includes('code-et-entraide'));
    voir('ancienne liste : pages ajoutées une fois', ['blanche', 'rouge'].every((c) => neuve.filter((x) => x.p === c).length === defaut.filter((x) => x.p === c).length) && !!par('systemes') && new Set(neuve.map((c) => c.id)).size === neuve.length);
    await aller(); voir('ancienne liste : stable au second passage', JSON.stringify(await garde('fws-cartes')) === JSON.stringify(neuve));

    for (const t of ['light', 'dark']) { await theme(t); for (const [nom, fond] of [['fond foncé', '#14213d'], ['dégradé', ''], ['fond clair', '#f1e7d6']]) for (const c of ['bleue', 'blanche', 'rouge']) {
      await poser({ 'fws-reglages': { couleur: c, fond } }); const r = await ev(contraste); voir(`contraste ${nom} ${c} ${t}`, !r.pire.length, `${r.pire.slice(0, 4).join(' ; ')} (bord du champ ${r.bord})`); await photo(`${nom.replace(' ', '-')}-${c}-${t}.png`);
    } }
    // Changer de page change les liens, aucune couleur : thème, fond à soi, clair, sombre et Foxy restent
    const TEINTES = "(() => { const c = (e, ...p) => { const s = getComputedStyle(document.querySelector(e)); return p.map((x) => s[x]).join(); }; const carte = [...document.querySelectorAll('.carte')].find((x) => x.offsetWidth); carte.id = 'x-vue'; const t = [c('html', 'backgroundColor', 'colorScheme'), c('body', 'backgroundImage', 'color'), c('#x-vue h2', 'color'), c('#x-vue li a', 'color'), c('#barre h1', 'color'), c('#q', 'backgroundColor', 'color', 'borderColor'), c('#ok', 'backgroundColor', 'color'), c('#sous', 'color'), c('.f1', 'fill'), c('.f3', 'fill')].join(' ; '); carte.removeAttribute('id'); return t; })()";
    const allures = new Set(), HABITS = [...Object.values(await ev('Commun.THEMES')).map((t) => t.r), { fond: '#f1e7d6', titre: '#6a3fb0' }];
    for (const t of ['light', 'dark']) { await theme(t); for (const habit of HABITS) for (const clair of ['auto', 'clair', 'sombre']) {
      await poser({ 'fws-reglages': { ...habit, theme: clair } }); const avant = await garde('fws-reglages'), vus = []; for (const c of ['bleue', 'blanche', 'rouge']) { await ev(`document.querySelector('[data-couleur-choix=${c}]').click()`); vus.push(await ev(TEINTES)); }
      await aller(); vus.push(await ev(TEINTES)); allures.add(vus[0]); // la page rouge rouverte : init.js seul décide, avant app.js
      const { couleur: c, ...reste } = await garde('fws-reglages'), { couleur: _, ...origine } = { ...await ev('Commun.REGLAGES'), ...avant }, memes = Object.keys(origine).every((k) => JSON.stringify(origine[k]) === JSON.stringify(reste[k]));
      if (new Set(vus).size > 1 || c !== 'rouge' || !memes) voir(`mêmes couleurs sur les trois pages : ${habit.fond || 'dégradé'} ${clair} ${t}`, false, [...new Set(vus)].join(' | '));
    } }
    voir('mêmes couleurs sur les trois pages, pour chaque thème, en clair et en sombre', allures.size >= HABITS.length, `${allures.size} apparences différentes`);
    await theme('light');
    for (const x of [320, 390, 768, 1024, 1280, 1366, 1920]) { await taille(x, 850); const trop = []; let barre; for (const c of ['bleue', 'blanche', 'rouge']) { await poser({ 'fws-reglages': { couleur: c } }); const d = await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth'); if (d > 0) trop.push(c + ' ' + d); barre = await ev("Math.round(document.querySelector('#barre').getBoundingClientRect().height)"); if (x === 390 || x === 1366) await photo(`large-${x}-${c}.png`); } voir(`${x} px sans débordement`, !trop.length, `${trop.join(' ')} barre ${barre} px`); }

    // Éditeur : une carte neuve naît sur la page ouverte, une carte existante peut en changer
    await taille(1536, 900); await poser({ 'fws-reglages': { couleur: 'rouge' } }); await ev("(document.querySelector('.carte[data-id=actus-rouge] [data-agir=modifier]') || document.querySelector('.carte[data-id=actus-rouge] button')).click()"); await w(300);
    const ouvert = await ev("document.querySelector('#editeur').open"); voir('éditeur ouvert, page rouge choisie', ouvert && await ev("document.querySelector('#ed-couleur').value === 'rouge'")); if (ouvert) await photo('editeur.png');
    if (ouvert) { await ev("document.querySelector('#ed-couleur').value = 'toutes'; document.querySelector('#editeur form').requestSubmit()"); await w(300); voir('carte passée sur les trois pages', (await garde('fws-cartes'))?.find((c) => c.id === 'actus-rouge')?.p === 'toutes'); await touche('b', 'KeyB'); voir('elle apparaît sur la page bleue', (await ev(vues)).includes('actus-rouge')); }
    // Annuler, puis exporter et importer depuis les réglages : la page de chaque carte suit
    await poser({ 'fws-reglages': { couleur: 'rouge' } }); await ev("document.querySelector('.carte[data-id=actus-rouge] [data-agir=modifier], .carte[data-id=actus-rouge] button').click()"); await w(200);
    await ev("document.querySelector('#ed-couleur').value = 'blanche'; document.querySelector('#editeur form').requestSubmit()"); await w(300); const parti = !(await ev(vues)).includes('actus-rouge');
    await dire('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', modifiers: 2, windowsVirtualKeyCode: 90 }, sessionId); await dire('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', modifiers: 2, windowsVirtualKeyCode: 90 }, sessionId); await w(300);
    voir('annuler : la carte revient sur sa page', parti && (await ev(vues)).includes('actus-rouge'), `partie ${parti}`);
    await dire('Page.navigate', { url: base + 'reglages.html#liens' }, sessionId); await w(200); const ong = async (k) => { await ev(`document.querySelector('[data-onglet="${k}"]').click()`); return ev("[...document.querySelectorAll('#cartes li')].map((x) => x.dataset.id).sort().join()"); }, listees = (k) => defaut.filter((c) => c.p === k || c.p === 'toutes').map((c) => c.id).sort().join();
    voir('réglages : un onglet par page, celui du moment ouvert', await jusqua("document.querySelector('#cartes [aria-pressed=true]')?.textContent === 'Rouge' && document.querySelectorAll('#cartes [data-onglet]').length === 3"));
    for (const k of ['bleue', 'blanche', 'rouge']) voir(`onglet ${k} : ses cartes et celles des trois pages`, await ong(k) === listees(k) && await ev(`document.activeElement.dataset.onglet === '${k}' || document.querySelector('[data-onglet="${k}"]').getAttribute('aria-pressed') === 'true'`)); await photo('reg-cartes.png');
    await ev("document.querySelector('[name=habit][value=foret]').click()"); voir('réglages : un thème habille aussi la page rouge, sans en partir', await jusqua("(() => { const h = document.querySelector('#vue').contentDocument.documentElement; return h.dataset.couleur === 'rouge' && getComputedStyle(h).backgroundColor === 'rgb(22, 54, 44)'; })()", 3000) && (await garde('fws-reglages')).couleur === 'rouge');
    await ev("window.telecharge = null; const cree = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => { window.telecharge = t; }); return cree.call(URL, b); }; HTMLAnchorElement.prototype.click = () => {}; document.querySelector('[data-agir=exporter]').click()"); await jusqua('window.telecharge');
    const importer = (texte) => ev(`(() => { document.querySelector('[data-agir=importer]').click(); const x = document.querySelector('#fichier'), d = new DataTransfer(); d.items.add(new File([${JSON.stringify(texte)}], 'e.json')); x.files = d.files; x.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await ev('HTMLInputElement.prototype.click = () => {}'); const fichier = await ev('window.telecharge'), pages = (v) => v.map((c) => c.id + ':' + c.p).join();
    await ev("localStorage.removeItem('fws-cartes')"); await importer(fichier); await w(500); voir('export puis import : pages gardées', pages(await garde('fws-cartes') || []) === pages(defaut), `${(await garde('fws-cartes'))?.length} cartes`);
    await importer(JSON.stringify({ fws: 2, cartes: vieille })); await w(500); const completees = await ev("(() => { const ids = new Set(); for (const o of ['bleue', 'blanche', 'rouge']) { document.querySelector(`[data-onglet=${o}]`).click(); document.querySelectorAll('#cartes [data-carte]').forEach((x) => ids.add(x.dataset.carte)); } return ids.size; })()");
    voir('import d’un export ancien : complété', completees === neuve.length, `${completees} cartes sur ${neuve.length}`);
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
