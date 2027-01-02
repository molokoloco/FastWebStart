#!/usr/bin/env node
/*
 * Rien ne se perd : stockage plein, deux onglets, import, copie de sauvegarde de l'extension, widgets, cartes au clavier.
 * node outils/tester-pertes.js <dossier de travail> : Chrome invisible, profil neuf. Environ 30 secondes.
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', SITE = path.join(__dirname, '..', 'site');
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
fs.mkdirSync(travail, { recursive: true });
const w = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(d); }); });
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, ok ? '' : detail); };

/** pont.js tel quel, devant un localStorage et un storage.local simulés. */
async function copieDeSauvegarde() {
  const src = fs.readFileSync(path.join(__dirname, '../src/extension/pont.js'), 'utf8');
  function page(o, sto, search) {
    const api = { getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: (k) => { delete o[k]; } };
    const localStorage = new Proxy({}, { get: (t, k) => api[k], ownKeys: () => Object.keys(o), getOwnPropertyDescriptor: (t, k) => (k in o ? { enumerable: true, configurable: true, value: o[k] } : undefined) });
    const chrome = { storage: { local: { get: async () => JSON.parse(JSON.stringify(sto)), set: async (x) => Object.assign(sto, JSON.parse(JSON.stringify(x))) } } };
    const ev = [], location = { search, pathname: '/index.html', replace: () => ev.push('part'), reload: () => ev.push('recharge') }, window = {};
    new Function('window', 'localStorage', 'location', 'globalThis', 'addEventListener', src)(window, localStorage, location, { chrome }, () => {});
    return { E: window.FWS_EXT, l: localStorage, ev };
  }
  const plein = () => ({ copie: { 'fws-cartes': 'mes liens', 'fws-reglages': '{}' } }), liens = (s) => s.copie['fws-cartes'] === 'mes liens';
  let s = plein(), o = {}; const a = page(o, s, '?saisie'); await w(20);
  voir('copie : reprise après un nettoyage, une seule fois', a.ev.join() === 'recharge' && o['fws-cartes'] === 'mes liens'); const a2 = page(o, s, '?saisie'); await w(20); voir('copie : pas de rechargement en boucle', !a2.ev.length);
  s = plein(); o = {}; const b = page(o, s, ''); b.l.setItem('fws-bords', '{}'); b.E.garder(); await w(20); voir('copie : intacte quand la page repart', liens(s));
  page(o, s, '?saisie'); await w(20); voir('copie : reprise même si une clé est déjà là', o['fws-cartes'] === 'mes liens');
  s = plein(); o = { ...s.copie, 'FWS-vie': '1' }; const c = page(o, s, '?saisie'); await w(20); for (const k in o) delete o[k]; c.l.setItem('fws-reglages', '{"a":1}'); c.E.garder(); await w(20);
  voir('copie : liens gardés si le nettoyage arrive page ouverte', liens(s) && s.copie['fws-reglages'] === '{"a":1}');
  s = plein(); o = { ...s.copie, 'FWS-vie': '1' }; const d = page(o, s, '?saisie'); await w(20); d.l.removeItem('fws-cartes'); d.E.garder('fws-cartes'); d.E.garder(); await w(20); voir('copie : ce que la personne ôte part vraiment', !('fws-cartes' in s.copie) && 'fws-reglages' in s.copie);
}

(async () => {
  await copieDeSauvegarde();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, port = 9900 + (process.pid % 90);
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profilJetable(travail, 'profil-pertes-')}`, '--no-first-run', '--window-size=1500,900', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 80 && !v; i++) { await w(250); v = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
    const s = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; });
    let n = 0; const att = new Map(), journal = [];
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    const dire = (method, params = {}, sessionId) => new Promise((r) => { const id = ++n; att.set(id, r); s.send(JSON.stringify({ id, method, params, sessionId })); });
    async function onglet() { // chaque onglet a sa fenêtre : aucun n'est ralenti par l'autre
      const { result: { targetId } } = await dire('Target.createTarget', { url: 'about:blank', newWindow: true }), { result: { sessionId } } = await dire('Target.attachToTarget', { targetId, flatten: true });
      for (const d of ['Page', 'Runtime']) await dire(d + '.enable', {}, sessionId);
      const ev = async (expression) => { const r = (await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId)).result; if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n' + expression); return r.result.value; };
      const jusqua = async (expression, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms; await w(60)) if (await ev(expression).catch(() => false)) return true; return false; };
      const aller = async (u, pret = "typeof FWS === 'object' && window.FWSWidgets && document.querySelectorAll('.carte').length > 10") => { await dire('Page.navigate', { url: base + u }, sessionId); await w(150); return jusqua(pret); };
      const touche = async (key, modifiers = 0) => { const code = { Enter: 13, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key]; for (const type of ['keyDown', 'keyUp']) await dire('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code, modifiers, ...(key === 'Enter' && type === 'keyDown' && { text: '\r' }) }, sessionId); await w(60); };
      return { ev, jusqua, aller, touche, photo: async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, sessionId)).result.data, 'base64')) };
    }
    const A = await onglet(), AVIS = "document.querySelector('#avis').textContent", carte = (id) => `JSON.parse(localStorage.getItem('fws-cartes')).find((c) => c.id === '${id}')`;
    voir('page prête', await A.aller('index.html')); await A.ev("localStorage.setItem('fws-guide', '0')"); await A.aller('index.html');
    const [id, id2] = await A.ev("[...document.querySelectorAll('#haut .carte')].filter((c) => c.offsetWidth).slice(0, 2).map((c) => c.dataset.id)");
    const modifier = (o, i) => o.ev(`document.querySelector('.carte[data-id="${i}"] [data-agir="modifier"]').click()`), enregistrer = (o) => o.ev("document.querySelector('#editeur .principal').click()");
    const ecrire = (o, js) => o.ev(`(() => { const t = document.querySelector('#ed-texte'); t.value = ${js}; t.dispatchEvent(new Event('input')); })()`);

    // Liens délicats par l'éditeur
    await modifier(A, id); await ecrire(A, "t.value + '\\nhttp://nas:5000/ (Maison) Fichiers'"); await enregistrer(A); await w(100);
    voir('éditeur : serveur de la maison gardé', await A.ev(`(() => { const l = ${carte(id)}.l.at(-1); return l.u === 'http://nas:5000/' && l.t === '(Maison) Fichiers'; })()`), await A.ev(`JSON.stringify(${carte(id)}.l.at(-1))`));
    const avant = await A.ev(`JSON.stringify(${carte(id)}.l)`); await modifier(A, id); await enregistrer(A); await w(100); voir('éditeur : ouvrir et enregistrer ne change rien', avant === await A.ev(`JSON.stringify(${carte(id)}.l)`));

    // Collage de liens déjà là, liens de même adresse
    const presse = (o, texte) => o.ev(`(() => { const t = document.querySelector('#ed-texte'), d = new DataTransfer(); t.focus(); t.setSelectionRange(t.value.length, t.value.length); d.setData('text/plain', ${JSON.stringify(texte)}); t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
    const n0 = await A.ev(`${carte(id)}.l.length`), un = await A.ev(`${carte(id)}.l[0].u`); await modifier(A, id); await presse(A, `${un} Autre titre\nhttps://neuf.exemple/ Neuf`); await presse(A, 'https://neuf.exemple/ Neuf'); await enregistrer(A); await w(100);
    voir('collage de liens déjà là : aucun doublon', await A.ev(`${carte(id)}.l.length`) === n0 + 1, await A.ev(`${carte(id)}.l.length`) + ' au lieu de ' + (n0 + 1));
    await A.ev(`(() => { const v = JSON.parse(localStorage.getItem('fws-cartes')); v.find((c) => c.id === '${id}').l.push({ u: 'https://meme.exemple/', t: 'Un', r: '' }, { u: 'https://meme.exemple/', t: 'Deux', r: 'https://meme.exemple/?q={R}' }); localStorage.setItem('fws-cartes', JSON.stringify(v)); })()`); await A.aller('index.html');
    const memes = await A.ev(`JSON.stringify(${carte(id)}.l)`); await modifier(A, id); await enregistrer(A); await w(100); voir('deux liens de même adresse : chacun garde sa recherche', memes === await A.ev(`JSON.stringify(${carte(id)}.l)`));
    await modifier(A, id); await ecrire(A, "t.value.replace('meme.exemple/ Un', 'meme.exemple/ Premier')"); await enregistrer(A); await w(100); voir('renommer l’un des deux garde l’autre', await A.ev(`${carte(id)}.l.filter((l) => /meme/.test(l.u)).map((l) => l.t + ':' + Boolean(l.r)).join()`) === 'Premier:false,Deux:true', await A.ev(`JSON.stringify(${carte(id)}.l.slice(-2))`));

    // Deux onglets
    const B = await onglet(); await B.aller('index.html'); await modifier(A, id); await ecrire(A, "t.value + '\\nhttps://exemple-a.fr/ Depuis A'");
    await modifier(B, id); await ecrire(B, "t.value + '\\nhttps://exemple-b.fr/ Depuis B'"); await enregistrer(B); await w(300); await enregistrer(A); await w(150);
    voir('deux onglets : les deux liens restent', await A.ev(`${carte(id)}.l.filter((l) => /exemple-[ab]\\.fr/.test(l.u)).length === 2`));

    // Consigne pendant une saisie
    await modifier(A, id); await ecrire(A, "t.value + '\\nhttps://exemple-c.fr/ C'"); await A.ev(`location.hash = 'modifier=${id2}'`); await w(200);
    voir('carte ouverte et modifiée : elle le reste', await A.ev("document.querySelector('#editeur').open && /exemple-c/.test(document.querySelector('#ed-texte').value)") && /Enregistrez ou fermez/.test(await A.ev(AVIS)));
    voir("avis visible par-dessus la fenêtre ouverte", await A.ev("(() => { const r = document.querySelector('#avis span').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(e?.closest('#avis')); })()")); await w(300); await A.photo('avis-fenetre.png');
    await A.ev("document.querySelector('#editeur [data-fermer]').click()"); voir('fermée sans enregistrer : « Les reprendre »', await A.jusqua("(() => { const a = document.querySelector('#avis'); return /Les reprendre/.test(a.textContent) && a.parentNode === document.body; })()", 4000), await A.ev("document.querySelector('#avis').parentNode.id + ' ' + " + AVIS));

    // Cartes au clavier
    const ordre = () => A.ev("[...document.querySelectorAll('.zone .carte')].filter((c) => c.offsetWidth).map((c) => c.dataset.id).join()"), o0 = await ordre();
    await A.ev(`document.querySelector('.carte[data-id="${id}"] [data-agir="modifier"]').focus()`); await A.touche('ArrowRight', 1); const o1 = await ordre();
    voir('Alt + droite sur « Modifier » : la carte passe après sa voisine', o1.startsWith(`${id2},${id},`), o1.slice(0, 60)); voir('le clavier reste sur la carte', await A.ev("document.activeElement.closest('.carte')?.dataset.id") === id);
    await A.touche('ArrowLeft', 1); voir('Alt + gauche : retour', o0 === await ordre());
    const derniere = await A.ev("[...document.querySelectorAll('#haut .carte')].filter((c) => c.offsetWidth).at(-1).dataset.id"); await A.ev(`document.querySelector('.carte[data-id="${derniere}"] [data-agir="modifier"]').focus()`); await A.touche('ArrowDown', 1);
    voir('au bout du haut, elle passe en bas', await A.ev("[...document.querySelectorAll('#bas .carte')].filter((c) => c.offsetWidth)[0].dataset.id") === derniere && o0 === await ordre()); await A.touche('ArrowUp', 1); voir('et revient en haut', await A.ev("[...document.querySelectorAll('#haut .carte')].filter((c) => c.offsetWidth).at(-1).dataset.id") === derniere);
    // Carte cachée, menu au clavier
    await A.ev(`(() => { const r = { ...JSON.parse(localStorage.getItem('fws-reglages') || '{}'), cachees: ['${id2}'] }; localStorage.setItem('fws-reglages', JSON.stringify(r)); })()`); await A.aller('index.html');
    const nb = await A.ev(`${carte(id2)}.l.length`); await A.ev(`document.querySelector('.carte[data-id="${id}"] li a').focus()`); await A.touche('ArrowRight', 1); voir('un lien ne part jamais dans une carte cachée', nb === await A.ev(`${carte(id2)}.l.length`) && /maintenant dans/.test(await A.ev(AVIS)));
    const CROIX = "[...document.querySelectorAll('[data-agir=\"oter-carte\"]')].filter((b) => b.offsetWidth)", sansCroix = await A.ev(CROIX + '.length'), avantCroix = await ordre();
    await A.ev("document.querySelector('[data-agir=\"organiser\"]').click()"); const otee = await A.ev(`(() => { const b = ${CROIX}[1]; b.click(); return b.getAttribute('aria-label'); })()`); await w(200);
    voir('la croix : seulement dans « Organiser », efface la carte, le clavier passe à la suivante', sansCroix === 0 && (await ordre()) !== avantCroix && await A.ev(`document.activeElement === ${CROIX}[1] && document.activeElement.getAttribute('aria-label') !== ${JSON.stringify(otee)} && document.documentElement.dataset.organiser === '1'`), otee);
    await A.ev("document.querySelector('#avis button').click()"); await w(200); voir('la croix : « Annuler » remet la carte à sa place', (await ordre()) === avantCroix); await A.ev("document.querySelector('[data-agir=\"organiser\"]').click()");
    await A.ev("document.querySelector('[data-agir=\"organiser\"]').click(); [...document.querySelectorAll('.carte li a')].find((a) => a.offsetWidth).focus()"); await A.touche('Enter'); voir('« Organiser » au clavier : le menu prend la main', await A.ev("Boolean(document.activeElement.closest('#menu'))"));
    await A.ev("document.querySelector('#menu').hidePopover(); document.querySelector('[data-agir=\"organiser\"]').click()");

    await A.ev("document.querySelector('[data-agir=\"organiser\"]').click(); const a = [...document.querySelectorAll('.carte li a')].filter((x) => x.offsetWidth)[2]; a.focus()"); await A.touche('Enter'); await A.ev("document.querySelector('[data-m=\"monter\"]')?.click(); 1"); await w(200); await A.ev("document.querySelector('#menu').hidePopover()"); await w(300);
    voir('menu fermé après « Plus haut » : le clavier reste sur le lien', await A.ev("Boolean(document.activeElement.closest('.carte li a'))"), await A.ev("document.activeElement.outerHTML.slice(0, 120)")); await A.ev("document.querySelector('[data-agir=\"organiser\"]').click()");

    // Stockage plein
    await A.ev("window.vrai = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('plein', 'QuotaExceededError'); }"); await modifier(A, id); await ecrire(A, "t.value + '\\nhttps://exemple-d.fr/ D'"); await enregistrer(A); await w(100);
    voir('stockage plein : la page le dit', /impossible/.test(await A.ev(AVIS)), await A.ev(AVIS)); await A.ev('Storage.prototype.setItem = window.vrai');

    // Widgets
    const W = (nom) => JSON.stringify(JSON.stringify({ fwsWidget: 1, id: 'essai-perte', nom, taille: { min: 80, max: 300, ratio: true, l: 120, h: 80 }, options: [], html: `<p>${nom}</p><script>document.body.dataset.rtc = typeof RTCPeerConnection</` + 'script>' }));
    const deposer = (o, js, nom = 'x.json') => o.ev(`(() => { const d = new DataTransfer(); d.items.add(new File([${js}], '${nom}')); const f = document.querySelector('#fichier'); f.files = d.files; f.dispatchEvent(new Event('change')); })()`);
    const MIENS = "JSON.parse(localStorage.getItem('fws-widgets')).miens.map((m) => m.nom).join('|')"; await A.ev('FWSWidgets.ouvrir()');
    for (const nom of ['Essai', 'Essai', 'Autre']) { await A.ev("document.querySelector('#d-widgets [data-w=\"importer\"]').click()"); await deposer(A, W(nom)); await w(400); }
    voir('widget du même nom : aucun écrasé', await A.ev(MIENS) === 'Essai|Autre (2)', await A.ev(MIENS));
    await A.ev("document.querySelector('#d-widgets [data-w=\"creer\"]').click()"); await w(200); await A.ev("document.querySelector('#at-html').value = 'mon code'; document.querySelector('#atelier [data-fermer]').click()"); 
    voir('atelier fermé par erreur : proposé à la reprise', await A.jusqua(`/Le reprendre/.test(${AVIS})`, 4000), await A.ev(AVIS)); await A.ev("document.querySelector('#avis button').click()"); await w(100); voir('code retrouvé', await A.ev("document.querySelector('#atelier').open && document.querySelector('#at-html').value === 'mon code'"));
    await A.ev("document.querySelector('#atelier [data-fermer]').click()"); await w(150); await A.ev("document.querySelector('#d-widgets [data-w=\"creer\"]').click()"); await w(150); voir('« Créer un widget » reprend le brouillon', await A.ev("document.querySelector('#at-html').value === 'mon code'"));
    await A.ev("document.querySelector('#avis button').click()"); await w(150); voir('et le modèle reste à un clic', await A.ev("document.querySelector('#atelier').open && document.querySelector('#at-html').value !== 'mon code'"));

    // Réglages : import, liens d'avant
    const REG = "document.querySelector('#vue')?.contentDocument?.querySelectorAll('.carte li a').length > 100 && document.querySelectorAll('#cartes li').length > 10", agir = (a) => B.ev(`document.querySelector('[data-agir="${a}"]').click()`);
    await B.aller('reglages.html#donnees', REG); voir("« liens d'avant » absent au départ", await B.ev("document.querySelector('[data-agir=\"liens-avant\"]').hidden"));
    const l0 = await B.ev("localStorage.getItem('fws-cartes')"); await agir('importer'); await deposer(B, JSON.stringify(JSON.stringify({ fws: 2, cartes: [{ id: 'z', n: 'Seule', l: [{ u: 'http://nas/', t: 'Nas' }, { u: 'javascript:alert(1)', t: 'Non' }, null, { u: 'https://a.fr/S.A.R.L.', t: 'S' }] }], widgets: { poses: [], miens: [] } }))); await w(300);
    voir('import : adresses exactes, illisibles comptés', await B.ev("JSON.parse(localStorage.getItem('fws-cartes'))[0].l.map((l) => l.u).join()") === 'http://nas/,https://a.fr/S.A.R.L.' && /2 liens illisibles/.test(await B.ev(AVIS)), await B.ev(AVIS)); voir('import : mes widgets restent', await B.ev(MIENS) === 'Essai|Autre (2)');
    await agir('liens-avant'); await w(150); voir("« Revenir à mes liens d'avant » : tout revient", l0 === await B.ev("localStorage.getItem('fws-cartes')"));
    await agir('liens-origine'); await w(150); await agir('liens-avant'); await w(150); voir("après « Liens d'origine » aussi", l0 === await B.ev("localStorage.getItem('fws-cartes')")); await B.photo('donnees.png');
    await B.ev("window.vrai = Storage.prototype.setItem; let k = 0; Storage.prototype.setItem = function (c, v) { if (c === 'fws-reglages') throw new DOMException('plein', 'QuotaExceededError'); return window.vrai.call(this, c, v); }"); await agir('importer'); await deposer(B, JSON.stringify(JSON.stringify({ fws: 2, cartes: [{ id: 'z', n: 'Seule', l: [] }], reglages: { px: 14 } }))); await w(200);
    voir('import qui échoue : rien à moitié', l0 === await B.ev("localStorage.getItem('fws-cartes')") && /impossible/.test(await B.ev(AVIS)), await B.ev(AVIS + " + ' / ' + localStorage.getItem('fws-cartes').slice(0, 90) + ' / avant : '") + l0.slice(0, 90));
    voir('journal vide', !journal.length, [...new Set(journal)].slice(0, 4).join(' | '));
  } finally { p.kill(); srv.close(); }
})().then(() => { console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exit(echecs ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
