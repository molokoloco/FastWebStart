#!/usr/bin/env node
/*
 * Captures des boutiques, 1280 × 800, prises dans la vraie extension : Chrome invisible, profil neuf, aucune donnée personnelle.
 * La page est affichée en 1600 × 1000, où elle tient en entier, puis réduite à la taille demandée par les boutiques.
 * node boutiques/captures.js <dossier de travail, chemin complet> <dossier de l'extension Chrome> [dossier de sortie]
 * Le dossier de l'extension vient de « node outils/construire-extension.js <dossier> » : prendre <dossier>/chrome.
 */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [travail, ext, sortie = path.join(__dirname, 'captures')] = process.argv.slice(2).map((x) => path.resolve(x));
if (!travail || !ext) { console.error('Attendu : <dossier de travail> <dossier de l’extension>'); process.exit(2); }
const debut = Date.now(), L = 1280, H = 800, ECHELLE = 0.8, w = (ms) => new Promise((r) => setTimeout(r, ms));

const COURRIEL = `Bonjour,

Voici mes adresses pour le potager :
- Potager, l'article : https://fr.wikipedia.org/wiki/Potager
- La flore de France : https://www.tela-botanica.org/
- Livres anciens de jardinage : https://gallica.bnf.fr/
- Jardins partagés sur la carte : https://www.openstreetmap.org/
- La météo de la semaine : https://meteofrance.com/

Bonne plantation !`;
const taper = (t) => `q.focus(); q.value = ${JSON.stringify(t)}; q.dispatchEvent(new Event('input', { bubbles: true }))`;

/** page, réglages de départ, geste, puis condition à attendre avant la photo. */
const VUES = [
  { nom: '1-page', reglages: {}, pret: "document.querySelector('.widget iframe:not(.attend)')" },
  { nom: '2-chercher', reglages: {}, geste: taper('w'), pret: "document.querySelectorAll('.pareil').length > 0 && document.querySelector('.widget iframe:not(.attend)')" },
  { nom: '3-coller', reglages: {}, geste: `document.querySelector('[data-agir=ajouter]').click(); const t = document.querySelector('#ed-texte'); t.value = ${JSON.stringify(COURRIEL)}; t.dispatchEvent(new Event('input', { bubbles: true })); t.blur()`, pret: "document.querySelectorAll('#ed-liste li').length === 5" },
  { nom: '4-reglages', page: 'reglages.html', reglages: { fond: 'foret', titre: 'theme' }, pret: "document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length > 400" },
  { nom: '5-lignes', reglages: { mise: 'lignes', couleur: 'blanche', fond: 'julienweb', titre: 'theme' }, pret: "document.querySelector('.widget iframe:not(.attend)')" },
];

(async () => {
  fs.mkdirSync(travail, { recursive: true }); fs.mkdirSync(sortie, { recursive: true });
  const profil = fs.mkdtempSync(path.join(travail, 'profil-'));
  // Chrome n'accepte de charger une extension que par le tube de débogage
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, `--window-size=${L / ECHELLE},${H / ECHELLE + 100}`, '--no-first-run', '--lang=fr', `--force-device-scale-factor=${ECHELLE}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, reste = ''; const att = new Map();
  const dire = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m.error ? ko(new Error(`${method} : ${m.error.message}`)) : ok(m.result))); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  p.stdio[4].on('data', (d) => { reste += d; const lots = reste.split('\0'); reste = lots.pop(); for (const m of lots.map((x) => JSON.parse(x))) if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } });
  let rates = 0;
  try {
    const { id } = await dire('Extensions.loadUnpacked', { path: ext }), base = `chrome-extension://${id}/`;
    const { targetId } = await dire('Target.createTarget', { url: base + 'bac.html' }), { sessionId: s } = await dire('Target.attachToTarget', { targetId, flatten: true });
    await dire('Page.enable', {}, s); await dire('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, s);
    // L'échelle est celle de Chrome, pas une échelle simulée : celle-ci n'atteint pas le cadre isolé du widget et coupait l'ombre de l'horloge
    await dire('Emulation.setDeviceMetricsOverride', { width: L / ECHELLE, height: H / ECHELLE, deviceScaleFactor: 0, mobile: false }, s);
    await dire('Emulation.setFocusEmulationEnabled', { enabled: true }, s); await dire('Emulation.setScrollbarsHidden', { hidden: true }, s);
    console.log(`      Chrome prêt en ${Math.round((Date.now() - debut) / 1000)} s`);
    const ev = async (expression) => { const r = await dire('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const attendre = async (condition) => { for (const t = Date.now(); Date.now() - t < 15000; await w(150)) if (await ev(`return document.readyState === 'complete' && Boolean(${condition})`).catch(() => false)) return true; return false; };
    for (const v of VUES) {
      // Page d'extension ordinaire, le temps d'écrire les réglages : la suivante s'ouvre comme chez une personne qui les a choisis
      await dire('Page.navigate', { url: base + 'index.html?saisie' }, s); await attendre("window.FWS_EXT && location.pathname === '/index.html'");
      await ev(`localStorage.clear(); localStorage.setItem('FWS-vie', '1'); localStorage.setItem('fws-guide', '0'); localStorage.setItem('fws-reglages', JSON.stringify(${JSON.stringify(v.reglages)})); await chrome.storage.local.clear()`);
      await dire('Page.navigate', { url: base + (v.page || 'index.html?saisie') }, s); await w(600);
      let ok = await attendre(v.page ? "document.querySelector('#vue')" : "document.querySelector('#q')"); await w(700);
      if (v.geste) await ev(v.geste);
      ok = await attendre(v.pret) && ok; await w(1200); // polices, transitions et horloge posées
      const cache = v.page ? '' : await ev("const b = document.querySelector('#foxy').getBoundingClientRect(), x = b.left + b.width / 2; return [...document.querySelectorAll('.carte li a, .carte h2')].filter((a) => { const r = document.createRange(); r.selectNodeContents(a); const t = r.getBoundingClientRect(); return t.width && t.left < x + 20 && t.right > x - 34 && t.top < b.bottom && t.bottom > b.top; }).map((a) => a.textContent.trim()).join(', ')");
      if (cache) { ok = false; console.log('      Foxy cache :', cache); }
      const image = Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'), taille = `${image.readUInt32BE(16)} × ${image.readUInt32BE(20)}`;
      ok = ok && taille === `${L} × ${H}` && image[25] === 2; if (!ok) rates++;
      fs.writeFileSync(path.join(sortie, v.nom + '.png'), image);
      console.log(ok ? 'ok   ' : 'ÉCHEC', v.nom, taille, image[25] === 2 ? 'sans transparence' : 'AVEC transparence', `${Math.round(image.length / 1024)} Ko`);
    }
  } finally { // fermeture demandée à Chrome, forcée au bout de 5 s : un tube resté ouvert empêcherait le script de finir
    const fini = new Promise((r) => p.once('exit', r)); dire('Browser.close').catch(() => {}); await Promise.race([fini, w(5000)]); p.kill();
  }
  await w(500); try { fs.rmSync(profil, { recursive: true, force: true }); } catch { /* Chrome tient encore un fichier : le dossier de travail est jetable */ }
  process.exit(rates ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
