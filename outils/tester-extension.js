#!/usr/bin/env node
/*
 * Charge extension/chrome dans un Chrome invisible au profil neuf et vérifie ses fonctions propres.
 * node outils/tester-extension.js <dossier de travail> [dossier de l'extension] : le profil et les captures y sont écrits.
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), fs = require('fs'), http = require('http'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const ext = path.resolve(process.argv[3] || path.join(__dirname, '..', 'extension', 'chrome')), profil = profilJetable(travail, 'profil-ext-');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

const BULLE = "(() => { const g = document.querySelector('#guide'); if (!g?.matches(':popover-open')) return null; const r = g.getBoundingClientRect(), c = document.querySelector('.g-cible').getBoundingClientRect(); return { n: g.querySelector('small').textContent, titre: g.querySelector('h2').textContent, sens: g.dataset.sens, dedans: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, cache: !(r.right <= c.left || r.left >= c.right || r.bottom <= c.top || r.top >= c.bottom), foyer: document.activeElement.id || document.activeElement.dataset.g }; })()";

(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<title>(3) Le jardin d’essai</title><h1>Le jardin</h1>'); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const jardin = `http://127.0.0.1:${srv.address().port}/tomates`;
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
  /** Attend que ce soit vrai, 10 s au plus : une machine chargée répond plus tard, pas autrement. */
  const bientot = async (o, expression, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms; await w(150)) if (await o.ev(expression).catch(() => false)) return true; return false; };
  async function onglet(url = 'chrome://newtab') {
    const { targetId } = await dire('Target.createTarget', { url }), { sessionId: s } = await dire('Target.attachToTarget', { targetId, flatten: true });
    for (const x of ['Page.enable', 'Runtime.enable', 'Log.enable']) await dire(x, {}, s);
    await dire('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, s);
    // Sur un ordinateur chargé, la page peut mettre plus de deux secondes : on attend qu'elle soit finie, 15 s au plus
    await w(1800); for (const t = Date.now(); Date.now() - t < 13000; await w(150)) { const r = await dire('Runtime.evaluate', { expression: "location.href !== 'about:blank' && document.readyState === 'complete'", returnByValue: true }, s).catch(() => null); if (r?.result?.value) break; }
    return { s, targetId, ev: async (expression) => { const r = await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      image: async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')) };
  }
  try {
    const { id } = await dire('Extensions.loadUnpacked', { path: ext }); voir('extension chargée', Boolean(id), id);
    let o = await onglet();
    voir('le nouvel onglet est la page', (await o.ev('location.href')).startsWith(`chrome-extension://${id}/index.html`), await o.ev('location.href'));
    voir('49 cartes, 484 liens', await o.ev("document.querySelectorAll('.carte').length + '/' + document.querySelectorAll('.carte li a').length") === '49/484');
    voir('mise en page de départ', await o.ev('document.documentElement.dataset.mise') === 'colonnes');
    voir('champ prêt à la frappe', await o.ev("document.activeElement.id === 'q' && document.hasFocus()"));
    voir('moteur du navigateur par défaut', (await o.ev("document.querySelector('#indice').textContent")).includes('moteur du navigateur'));
    // Attente bornée : sur un ordinateur chargé, l'horloge arrive après les cartes
    const delai = await o.ev("(async () => { FWSWidgets.ouvrir(); await new Promise((r) => setTimeout(r, 800)); document.querySelector('#w-dispo [data-w=ajouter]').click(); document.querySelector('#d-widgets').close(); const fin = Date.now() + 15000; while (Date.now() < fin) { if (document.querySelector('.widget iframe:not(.attend)') && performance.getEntriesByName('first-contentful-paint')[0]) return Math.round(performance.now()); await new Promise((r) => setTimeout(r, 100)); } return 0; })()");
    voir('horloge affichée', delai > 0, `vue ${delai} ms après l'ouverture, attente du test comprise`);
    voir('cadre sans accès à la page', await o.ev("(() => { try { return document.querySelector('.widget iframe').contentWindow.document === null; } catch { return true; } })()"));
    const temps = await o.ev("Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime)"); console.log('      premier affichage :', temps, 'ms');
    await o.image('ext-chrome.png');

    // Prise en main : s'ouvre au premier lancement, laisse le curseur au champ, s'efface pendant la frappe
    let b = await o.ev(BULLE); voir('guide au premier lancement, curseur laissé au champ', b?.n === '1 sur 4' && b.foyer === 'q', JSON.stringify(b));
    await o.ev("q.value = 'jardin'; q.dispatchEvent(new Event('input', { bubbles: true }))"); await w(200); voir('guide effacé pendant la frappe', await o.ev("getComputedStyle(document.querySelector('#guide')).visibility") === 'hidden');
    await o.ev("q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true }))"); await w(200);
    await o.ev("q.scrollIntoView({ block: 'nearest' })"); await w(200); // l'horloge, ajoutée guide ouvert, a pu pousser le champ sous l'écran
    for (let i = 1; i <= 4; i++) { b = await o.ev(BULLE); voir(`guide, étape ${i}`, b?.n === `${i} sur 4` && b.sens && b.dedans && !b.cache, JSON.stringify(b)); await w(250); await o.image(`guide-${i}.png`); await o.ev("document.querySelector('[data-g=apres]').click()"); await w(150); }
    voir('guide terminé, étape gardée à 0', await o.ev(BULLE) === null && await o.ev("localStorage.getItem('fws-guide')") === '0');
    const o3 = await onglet(); voir('guide absent des onglets suivants', await o3.ev("!document.querySelector('#guide')")); await dire('Target.closeTarget', { targetId: o3.targetId });
    await o.ev("document.querySelector('[data-agir=aide]').click(); document.querySelector('[data-agir=guide]').click()"); await w(300); b = await o.ev(BULLE); voir('guide revu depuis l’aide', b?.n === '1 sur 4', JSON.stringify(b));
    await dire('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, o.s); await w(200); voir('guide fermé par Échap', await o.ev(BULLE) === null);

    // Bouton du navigateur, par un vrai clic sur l'icône : l'autorisation activeTab en dépend
    const j = await onglet(jardin), cible = async () => (await dire('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos;
    const ouvrir = async (t) => {
      await dire('Target.activateTarget', { targetId: t.targetId }); const url = (await dire('Target.getTargetInfo', { targetId: t.targetId })).targetInfo.url;
      await dire('Extensions.triggerAction', { id, targetId: (await cible()).find((x) => x.url === url).targetId }); await w(900);
      let f; for (let i = 0; i < 40 && !f; i++) { f = (await dire('Target.getTargets')).targetInfos.find((x) => x.url.endsWith('/ajouter.html')); if (!f) await w(200); } if (!f) return null;
      const { sessionId: s } = await dire('Target.attachToTarget', { targetId: f.targetId, flatten: true }); await dire('Runtime.enable', {}, s);
      for (let i = 0; i < 40; i++) { const r = await dire('Runtime.evaluate', { expression: "document.querySelector('#ajout')?.hidden === false || document.querySelector('#fait')?.hidden === false", returnByValue: true }, s); if (r.result?.value) break; await w(200); } // la fenêtre est remplie
      return { targetId: f.targetId, ev: async (expression) => { const r = await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; }, image: async (nom) => fs.writeFileSync(path.join(travail, nom), Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')) };
    };
    const lue = "({ titre: titre.value, site: site.textContent, carte: carte.value, nom: nom.value, visible: !ajout.hidden, deja: deja.textContent, bloque: document.querySelector('.principal').disabled, dit: dit.textContent, foyer: document.activeElement.id })";
    let a = await ouvrir(j); voir('bouton : la fenêtre s’ouvre', Boolean(a));
    if (a) {
      let v = await a.ev(lue); voir('bouton : titre et site lus', v.titre === 'Le jardin d’essai' && v.site === '127.0.0.1' && v.visible && v.foyer === 'titre', JSON.stringify(v)); await a.image('ajout-1.png');
      await a.ev("carte.value = 'ia'; carte.dispatchEvent(new Event('change')); ajout.requestSubmit()"); await w(300); v = await a.ev(lue); voir('bouton : lien ajouté', v.dit === 'Le jardin d’essai est maintenant dans IA.', v.dit); await a.image('ajout-2.png');
      const present = `[...document.querySelectorAll('[data-id=ia] li a')].at(-1).href === ${JSON.stringify(jardin)}`; voir('bouton : la page ouverte montre le lien', await bientot(o, present));
      voir('bouton : copie de sauvegarde écrite', await bientot(o, "chrome.storage.local.get('copie').then((x) => (x.copie?.['fws-cartes'] || '').includes('/tomates'))"));
      await a.ev('annuler.click()'); await w(300); voir('bouton : ajout annulé', !(await o.ev(present)) && await o.ev("localStorage.getItem('fws-cartes')") === null);
      await dire('Target.closeTarget', { targetId: a.targetId }); await w(300);
      a = await ouvrir(j); v = await a.ev(lue); voir('bouton : dernière carte retenue', v.carte === 'ia', v.carte);
      await a.ev("carte.value = ''; carte.dispatchEvent(new Event('change')); nom.value = 'Jardin'; ajout.requestSubmit()"); await w(300); voir('bouton : nouvelle carte', await o.ev("[...document.querySelectorAll('.carte h2')].some((x) => x.textContent === 'Jardin')")); v = await o.ev("JSON.parse(localStorage.getItem('fws-cartes')).find((c) => c.n === 'Jardin')"); voir('bouton : nouvelle carte sur les trois pages', v?.p === 'toutes' && !v.f, JSON.stringify(v)); await dire('Target.closeTarget', { targetId: a.targetId }); await w(300);
      a = await ouvrir(j); v = await a.ev(lue); voir('bouton : doublon refusé', v.bloque && v.deja === 'Cette page est déjà dans Jardin.', v.deja); await a.image('ajout-3.png'); await dire('Target.closeTarget', { targetId: a.targetId }); await w(300);
      // Page de résultats : le site est proposé avec sa recherche
      const serveur = jardin.replace('tomates', ''), res = await onglet(serveur + 'recherche?q=rose%20rouge&page=2&sid=Ab12'), lue2 = "({ titre: titre.value, vu: !document.querySelector('#p-rech').hidden, coche: rech.checked, mots: mots.textContent, bouton: document.querySelector('.principal').textContent, bloque: document.querySelector('.principal').disabled, deja: deja.textContent, dit: dit.textContent })", mettre = "carte.value = 'ia'; carte.dispatchEvent(new Event('change'));";
      const ranges = `JSON.parse(localStorage.getItem('fws-cartes')).find((c) => c.id === 'ia').l.filter((l) => l.u.startsWith(${JSON.stringify(serveur)}))`;
      a = await ouvrir(res); v = await a.ev(`${mettre} ${lue2}`); voir('recherche : reconnue et proposée', v.vu && v.coche && v.mots === 'rose rouge' && !v.bloque, JSON.stringify(v)); await a.image('ajout-4.png');
      const nomSite = v.titre; v = await a.ev(`rech.click(); ${lue2}`); voir('recherche : case décochée, la page elle-même', v.titre === 'Le jardin d’essai' && nomSite !== v.titre, `${nomSite} / ${v.titre}`);
      await a.ev('rech.click(); ajout.requestSubmit()'); await w(300); v = await a.ev(lue2); voir('recherche : ajout annoncé', v.dit.endsWith('est maintenant dans IA, avec sa recherche.'), v.dit); await a.image('ajout-5.png');
      let l = await o.ev(ranges); voir('recherche : adresse gardée, sans les mots ni les jetons', l.length === 1 && l[0].u === serveur && l[0].r === serveur + 'recherche?q={R}', JSON.stringify(l)); await dire('Target.closeTarget', { targetId: a.targetId }); await w(300);
      const href = await o.ev(`(async () => { q.value = 'tulipe'; q.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); const x = [...document.querySelectorAll('[data-id=ia] li a')].at(-1); let vu = ''; const f = (e) => { vu = x.href; e.preventDefault(); }; document.addEventListener('click', f); x.click(); document.removeEventListener('click', f); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); return vu; })()`); voir('recherche : un clic cherche dans ce site', href === serveur + 'recherche?q=tulipe', href);
      a = await ouvrir(res); v = await a.ev(lue2); voir('recherche : doublon refusé', v.bloque && v.deja.endsWith('et sa recherche sont déjà dans IA.'), v.deja); await dire('Target.closeTarget', { targetId: a.targetId }); await w(300);
      await o.ev(`{ const v = JSON.parse(localStorage.getItem('fws-cartes')); v.find((c) => c.id === 'ia').l.at(-1).r = ''; localStorage.setItem('fws-cartes', JSON.stringify(v)); localStorage.setItem('fws-ajout', '"google"'); }`);
      a = await ouvrir(res); v = await a.ev(lue2); voir('recherche : lien sans recherche, à compléter', !v.bloque && v.bouton === 'Ajouter la recherche', JSON.stringify(v)); await a.image('ajout-6.png');
      await a.ev('ajout.requestSubmit()'); await w(300); l = await o.ev(ranges); voir('recherche : lien complété, pas doublé', l.length === 1 && l[0].r === serveur + 'recherche?q={R}', JSON.stringify(l)); await dire('Target.closeTarget', { targetId: a.targetId }); await dire('Target.closeTarget', { targetId: res.targetId }); await w(300);
      const c = await onglet('chrome://version'); a = await ouvrir(c); v = await a.ev(lue); voir('bouton : page du navigateur refusée', !v.visible && v.dit.startsWith('Cette page appartient au navigateur'), v.dit); await dire('Target.closeTarget', { targetId: a.targetId }); await dire('Target.closeTarget', { targetId: c.targetId });
      await o.ev("localStorage.removeItem('fws-cartes'); localStorage.removeItem('fws-ajout'); FWS_EXT.garder('fws-cartes', 'fws-ajout')");
    }
    await dire('Target.closeTarget', { targetId: j.targetId }); await dire('Target.activateTarget', { targetId: o.targetId }); await o.ev('location.reload()'); await w(1500);

    // Sauvegarde : un style choisi, puis localStorage effacé comme par un nettoyage du navigateur
    await o.ev("document.querySelector('[data-couleur-choix=rouge]').click()"); await w(400);
    voir('copie de sauvegarde écrite', await bientot(o, "chrome.storage.local.get('copie').then((x) => JSON.parse(x.copie['fws-reglages']).couleur === 'rouge')"));
    await o.ev('localStorage.clear()'); await dire('Target.closeTarget', { targetId: o.targetId });
    o = await onglet(); await w(800);
    voir('réglages retrouvés après effacement', await bientot(o, "document.documentElement.dataset.couleur === 'rouge'"));

    // Page des réglages
    const r = await onglet(`chrome-extension://${id}/reglages.html`);
    voir('réglages : la page est dans le panneau de gauche', await bientot(r, "location.pathname === '/reglages.html' && document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length === 484"));
    voir('réglages : départ de l’extension', await r.ev("!document.querySelector('[data-reg=wiki]').checked && !document.querySelector('[data-reg=ddg]').checked && !document.querySelector('[data-reg=ddg]').disabled && document.querySelector('[data-reg=curseur]').checked && !document.querySelector('#p-curseur').hidden && document.querySelector('#moteur').value === 'Moteur du navigateur'"));
    voir('DuckDuckGo : aucun accès sans accord', await r.ev("chrome.permissions.contains({ origins: ['https://duckduckgo.com/*'] })") === false);
    await r.ev("document.querySelector('[name=habit][value=foret]').click()"); await w(500);
    voir('réglages : la page ouverte à côté suit', await bientot(o, "document.documentElement.dataset.fond === 'foret'"));
    voir('réglages : copie de sauvegarde écrite', await bientot(r, "chrome.storage.local.get('copie').then((x) => JSON.parse(x.copie['fws-reglages']).fond === 'foret')"));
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
  } finally { p.kill(); srv.close(); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); process.exitCode = echecs ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exit(1); });
