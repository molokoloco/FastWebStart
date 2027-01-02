#!/usr/bin/env node
/*
 * Preuve de la promesse « aucune donnée récupérée » : ouvre l'extension dans un Chrome invisible au profil neuf, s'en sert,
 * et relève toutes les requêtes de ses pages et de ses cadres. Aucune ne doit sortir de l'extension.
 * Témoin : avec les suggestions de Wikipédia puis de DuckDuckGo allumées, le même relevé doit voir l'appel. Sans lui, un zéro ne prouverait rien.
 * Aucun nom de domaine n'est résolu pendant l'essai : rien ne part vraiment.
 * node outils/tester-reseau.js <dossier de travail> [dossier de l'extension]
 */
const profilJetable = require('./profil'), { spawn } = require('child_process'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const travail = process.argv[2]; if (!travail) { console.error('Dossier de travail attendu.'); process.exit(2); }
const ext = path.resolve(process.argv[3] || path.join(__dirname, '..', 'extension', 'chrome')), profil = profilJetable(travail, 'profil-reseau-');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let echecs = 0; const voir = (nom, ok, detail = '') => { if (!ok) echecs++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, detail); };

(async () => {
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, '--window-size=1400,900', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, reste = ''; const att = new Map(), pages = new Map(), vues = [];
  const dire = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m.error ? ko(new Error(`${method} : ${m.error.message}`)) : ok(m.result))); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  // Chaque page et chaque cadre attend à sa naissance que le relevé soit branché : la première requête est vue aussi
  const brancher = (x) => dire('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, x);
  const suivre = async ({ sessionId: s, targetInfo }) => { pages.set(targetInfo.targetId, s); for (const f of [() => dire('Network.enable', {}, s), () => brancher(s), () => dire('Runtime.runIfWaitingForDebugger', {}, s)]) await f().catch(() => {}); };
  p.stdio[4].on('data', (d) => {
    reste += d; const lots = reste.split('\0'); reste = lots.pop();
    for (const m of lots.map((x) => JSON.parse(x))) {
      if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } else if (m.method === 'Target.attachedToTarget') suivre(m.params);
      else if (m.method === 'Network.requestWillBeSent') vues.push(m.params.request.url); else if (m.method === 'Network.webSocketCreated') vues.push(m.params.url);
    }
  });
  const dehors = () => vues.filter((u) => !/^(chrome-extension|data|blob|about|chrome):/.test(u));
  const ouvrir = async (url) => {
    const { targetId } = await dire('Target.createTarget', { url }); for (let i = 0; i < 100 && !pages.has(targetId); i++) await w(50);
    const s = pages.get(targetId), ev = async (expression) => { const r = await dire('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    for (let i = 0; i < 100; i++) { if (await ev("location.href !== 'about:blank' && document.readyState === 'complete'").catch(() => false)) break; await w(150); }
    return { s, ev, taper: async (mots) => { for (const c of mots) { await dire('Input.insertText', { text: c }, s); await w(120); } await w(1200); } };
  };
  try {
    await brancher(); const { id } = await dire('Extensions.loadUnpacked', { path: ext }), racine = `chrome-extension://${id}/`;
    let o = await ouvrir(racine + 'index.html?saisie');
    voir("page ouverte, horloge affichée", await o.ev("(async () => { while (!window.FWSWidgets) await new Promise((r) => setTimeout(r, 100)); FWSWidgets.ouvrir(); await new Promise((r) => setTimeout(r, 800)); document.querySelector('#w-dispo [data-w=ajouter]').click(); document.querySelector('#d-widgets').close(); for (let i = 0; i < 150; i++) { if (document.querySelector('.widget iframe:not(.attend)')) return document.querySelectorAll('.carte').length === 49; await new Promise((r) => setTimeout(r, 100)); } return false; })()"));
    voir('le relevé voit les fichiers de la page', vues.some((u) => u.startsWith(racine)), `${vues.length} requêtes`);
    await o.ev('q.focus()'); await o.taper('perpignan'); voir('texte tapé', await o.ev('q.value') === 'perpignan');
    voir('aucun appel extérieur : page ouverte, texte tapé', !dehors().length, dehors().join(' '));
    for (const c of ['rouge', 'blanche']) { await o.ev(`localStorage.setItem('fws-reglages', JSON.stringify({ ...JSON.parse(localStorage.getItem('fws-reglages') || '{}'), couleur: '${c}' }))`); o = await ouvrir(racine + 'index.html?saisie'); await w(800); }
    voir('aucun appel extérieur : pages rouge et blanche', !dehors().length, dehors().join(' '));
    const g = await ouvrir(racine + 'reglages.html'); await w(1500); await g.ev("document.querySelectorAll('#habits button, #habits input').forEach((x) => x.click())"); await w(800);
    await g.ev("document.querySelectorAll('#sommaire a').forEach((x) => x.click())"); await w(500); await ouvrir(racine + 'ajouter.html'); await w(800);
    voir("aucun appel extérieur : réglages, thèmes, bouton d'ajout", !dehors().length, dehors().join(' '));
    await o.ev("localStorage.setItem('fws-reglages', JSON.stringify({ ...JSON.parse(localStorage.getItem('fws-reglages') || '{}'), wiki: true }))");
    o = await ouvrir(racine + 'index.html?saisie'); await o.ev('q.focus()'); await o.taper('perpignan');
    const d = dehors(); voir('témoin : Wikipédia allumée, le relevé voit son appel, et lui seul', d.length > 0 && d.every((u) => u.startsWith('https://fr.wikipedia.org/')), [...new Set(d.map((u) => u.split('/')[2]))].join(' '));
    vues.length = 0; await o.ev("localStorage.setItem('fws-reglages', JSON.stringify({ ...JSON.parse(localStorage.getItem('fws-reglages') || '{}'), wiki: false, ddg: true }))");
    o = await ouvrir(racine + 'index.html?saisie'); await o.ev('q.focus()'); await o.taper('perpignan');
    const d2 = dehors(); voir('témoin : DuckDuckGo allumé, le relevé voit son appel, et lui seul', d2.length > 0 && d2.every((u) => u.startsWith('https://duckduckgo.com/ac/')), [...new Set(d2.map((u) => u.split('/')[2]))].join(' '));
  } catch (e) { echecs++; console.log('ÉCHEC', e.stack); }
  console.log(echecs ? `${echecs} échec(s)` : 'tout est bon'); await dire('Browser.close').catch(() => {}); p.kill();
  process.exit(echecs ? 1 : 0);
})();
