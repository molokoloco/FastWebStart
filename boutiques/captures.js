#!/usr/bin/env node
/*
 * Captures prises dans la vraie extension : Chrome invisible, profil neuf, aucune donnée personnelle.
 * La page est affichée en 2160 × 1350 : chaque moitié tient sur une rangée et l'ensemble est centré. Plus étroite, une carte passe à la
 * ligne ou la page penche à gauche, et le script finit en échec. Deux tailles : boutiques/captures/ en 1280 × 800, imposé par Chrome ;
 * boutiques/captures/grandes/ en taille réelle, pour GitHub, le site et Mozilla.
 * node boutiques/captures.js <dossier de travail, chemin complet> <dossier de l'extension Chrome> [dossier de sortie]
 * Le dossier de l'extension vient de « node outils/construire-extension.js <dossier> » : prendre <dossier>/chrome.
 */
const profilJetable = require('../outils/profil'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [travail, ext, sortie = path.join(__dirname, 'captures')] = process.argv.slice(2).map((x) => path.resolve(x));
if (!travail || !ext) { console.error('Attendu : <dossier de travail> <dossier de l’extension>'); process.exit(2); }
const debut = Date.now(), LARGE = 2160, HAUT = 1350, w = (ms) => new Promise((r) => setTimeout(r, ms));

const COURRIEL = `Bonjour,

Voici mes adresses pour le potager :
- Potager, l'article : https://fr.wikipedia.org/wiki/Potager
- La flore de France : https://www.tela-botanica.org/
- Livres anciens de jardinage : https://gallica.bnf.fr/
- Jardins partagés sur la carte : https://www.openstreetmap.org/
- La météo de la semaine : https://meteofrance.com/

Bonne plantation !`;
const taper = (t) => `q.focus(); q.value = ${JSON.stringify(t)}; q.dispatchEvent(new Event('input', { bubbles: true }))`;

const TAILLES = [{ dossier: '', echelle: 1280 / LARGE }, { dossier: 'grandes', echelle: 1 }];

/** page, réglages de départ, geste, puis condition à attendre avant la photo. */
const VUES = [
  { nom: '1-page', reglages: {}, pret: "document.querySelector('.widget iframe:not(.attend)')" },
  { nom: '2-chercher', reglages: {}, geste: taper('w'), pret: "document.querySelectorAll('.pareil').length > 0 && document.querySelector('.widget iframe:not(.attend)')" },
  { nom: '3-coller', reglages: {}, geste: `document.querySelector('[data-agir=ajouter]').click(); const t = document.querySelector('#ed-texte'); t.value = ${JSON.stringify(COURRIEL)}; t.dispatchEvent(new Event('input', { bubbles: true })); t.blur()`, pret: "document.querySelectorAll('#ed-liste li').length === 5" },
  { nom: '4-reglages', page: 'reglages.html', reglages: { fond: 'foret', titre: 'theme', mise: 'lignes', couleur: 'blanche' }, pret: "document.querySelector('#vue').contentDocument.querySelectorAll('.carte li a').length > 100" },
  { nom: '5-lignes', reglages: { mise: 'lignes', couleur: 'blanche', fond: 'julienweb', titre: 'theme' }, pret: "document.querySelector('.widget iframe:not(.attend)')" },
  { nom: '6-rouge', reglages: { couleur: 'rouge' }, grande: true, large: 2320, haut: 1450, pret: "document.querySelector('.widget iframe:not(.attend)')" }, // onze colonnes ; pour GitHub seulement, les boutiques s'arrêtent à cinq
];

async function prendre({ dossier, echelle }) {
  const ici = path.join(sortie, dossier); fs.mkdirSync(travail, { recursive: true }); fs.mkdirSync(ici, { recursive: true });
  const profil = profilJetable(travail, 'profil-');
  // Chrome n'accepte de charger une extension que par le tube de débogage
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, `--window-size=${LARGE},${HAUT + 100}`, '--no-first-run', '--lang=fr', `--force-device-scale-factor=${echelle}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let n = 0, reste = ''; const att = new Map();
  const dire = (method, params = {}, sessionId) => new Promise((ok, ko) => { const id = ++n; att.set(id, (m) => (m.error ? ko(new Error(`${method} : ${m.error.message}`)) : ok(m.result))); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  p.stdio[4].on('data', (d) => { reste += d; const lots = reste.split('\0'); reste = lots.pop(); for (const m of lots.map((x) => JSON.parse(x))) if (m.id) { att.get(m.id)?.(m); att.delete(m.id); } });
  let rates = 0;
  try {
    const { id } = await dire('Extensions.loadUnpacked', { path: ext }), base = `chrome-extension://${id}/`;
    const { targetId } = await dire('Target.createTarget', { url: base + 'bac.html' }), { sessionId: s } = await dire('Target.attachToTarget', { targetId, flatten: true });
    await dire('Page.enable', {}, s); await dire('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, s);
    // L'échelle est celle de Chrome, pas une échelle simulée : celle-ci n'atteint pas le cadre isolé du widget et coupait l'ombre de l'horloge
    const cadrer = (width, height) => dire('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile: false }, s); await cadrer(LARGE, HAUT);
    await dire('Emulation.setFocusEmulationEnabled', { enabled: true }, s); await dire('Emulation.setScrollbarsHidden', { hidden: true }, s);
    console.log(`      Chrome prêt en ${Math.round((Date.now() - debut) / 1000)} s`);
    const ev = async (expression) => { const r = await dire('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const attendre = async (condition) => { for (const t = Date.now(); Date.now() - t < 15000; await w(150)) if (await ev(`return document.readyState === 'complete' && Boolean(${condition})`).catch(() => false)) return true; return false; };
    for (const v of VUES.filter((x) => dossier || !x.grande)) {
      // Page d'extension ordinaire, le temps d'écrire les réglages : la suivante s'ouvre comme chez une personne qui les a choisis
      await dire('Page.navigate', { url: base + 'index.html?saisie' }, s); await attendre("window.FWS_EXT && location.pathname === '/index.html'");
      await ev(`localStorage.clear(); localStorage.setItem('FWS-vie', '1'); localStorage.setItem('fws-guide', '0'); localStorage.setItem('fws-reglages', JSON.stringify(${JSON.stringify(v.reglages)})); await chrome.storage.local.clear()`);
      const large = v.large || LARGE, haut = v.haut || HAUT, L = Math.round(large * echelle), H = Math.round(haut * echelle); await cadrer(large, haut);
      await dire('Page.navigate', { url: base + (v.page || 'index.html?saisie') }, s); await w(600);
      let ok = await attendre(v.page ? "document.querySelector('#vue')" : "document.querySelector('#q')"); await w(700);
      if (v.geste) await ev(v.geste);
      ok = await attendre(v.pret) && ok; await w(1200); // polices, transitions et horloge posées
      const cache = v.page ? '' : await ev("const b = document.querySelector('#foxy').getBoundingClientRect(), x = b.left + b.width / 2; return [...document.querySelectorAll('.carte li a, .carte h2')].filter((a) => { const r = document.createRange(); r.selectNodeContents(a); const t = r.getBoundingClientRect(); return t.width && t.left < x + 20 && t.right > x - 34 && t.top < b.bottom && t.bottom > b.top; }).map((a) => a.textContent.trim()).join(', ')");
      if (cache) { ok = false; console.log('      Foxy cache :', cache); }
      // Colonnes : les titres s'alignent par le bas en haut de la page, par le haut en bas ; sinon une carte est passée à la ligne
      const rangs = v.page || v.reglages.mise === 'lignes' ? '' : await ev("return ['#haut', '#bas'].filter((z) => new Set([...document.querySelectorAll(z + ' .carte h2')].filter((t) => t.getClientRects().length).map((t) => Math.round(t.getBoundingClientRect()[z === '#haut' ? 'bottom' : 'top'] / 4))).size !== 1).join(', ')");
      if (rangs) { ok = false; console.log('      Carte passée à la ligne :', rangs); }
      const penche = v.page ? 0 : await ev("const r = document.querySelector('#q').closest('form').getBoundingClientRect(); return Math.round(Math.abs(r.left + r.right - innerWidth) / 2)");
      if (penche > 8) { ok = false; console.log('      Page décentrée de', penche, 'px'); }
      const image = Buffer.from((await dire('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64'), taille = `${image.readUInt32BE(16)} × ${image.readUInt32BE(20)}`;
      ok = ok && taille === `${L} × ${H}` && image[25] === 2; if (!ok) rates++;
      fs.writeFileSync(path.join(ici, v.nom + '.png'), image);
      console.log(ok ? 'ok   ' : 'ÉCHEC', path.join(dossier, v.nom), taille, image[25] === 2 ? 'sans transparence' : 'AVEC transparence', `${Math.round(image.length / 1024)} Ko`);
    }
  } finally { // fermeture demandée à Chrome, forcée au bout de 5 s : un tube resté ouvert empêcherait le script de finir
    const fini = new Promise((r) => p.once('exit', r)); dire('Browser.close').catch(() => {}); await Promise.race([fini, w(5000)]); p.kill();
  }
  return rates;
}

Promise.all(TAILLES.map(prendre)).then((rates) => process.exit(rates.some(Boolean) ? 1 : 0)).catch((e) => { console.error(e.message); process.exit(1); });
