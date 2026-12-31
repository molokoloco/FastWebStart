#!/usr/bin/env node
/*
 * Teste les adresses de src/liens.txt : node outils/verifier-liens.js [mot cherché]
 * Accueil et recherche de chaque site. « bloque les robots » n'est pas une panne : à ouvrir dans un navigateur.
 * Sortie 1 si une page n'existe plus (404) ou si un domaine a disparu.
 */
const fs = require('fs'), path = require('path');
const Extraire = require('../src/extraire.js');
const MOT = process.argv[2] || 'jazz';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const domaine = (h) => h.replace(/^www\./, '').split('.').slice(-2).join('.');

async function voir(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9', Accept: 'text/html,*/*' }, signal: AbortSignal.timeout(12000) });
    r.body?.cancel().catch(() => {});
    if ([401, 403, 405, 429, 503, 999, 202].includes(r.status)) return 'bloque les robots';
    if (r.status >= 400) return 'erreur ' + r.status;
    return domaine(new URL(r.url).hostname) === domaine(new URL(url).hostname) ? 'ok' : 'redirigé vers ' + new URL(r.url).hostname;
  } catch (e) { return 'injoignable (' + (e.cause?.code || e.name) + ')'; }
}

(async () => {
  const texte = fs.readFileSync(path.join(__dirname, '..', 'src', 'liens.txt'), 'utf8').replace(/\r\n/g, '\n');
  const vus = new Set(); // carte par carte, comme construire.js : un même site peut être dans plusieurs cartes
  const liens = texte.split(/^# .*$/m).flatMap((b) => Extraire.lire(b.replace(/^= .*$/gm, '')).liens);
  const essais = liens.flatMap((l) => [[l.t, 'accueil', l.u], ...(l.r ? [[l.t, 'recherche', l.r.replaceAll('{R}', MOT)]] : [])]).filter(([, , u]) => !vus.has(u) && vus.add(u));
  const bilan = {}, graves = []; let i = 0;
  await Promise.all(Array.from({ length: 24 }, async () => {
    while (i < essais.length) {
      const [nom, quoi, url] = essais[i++], etat = await voir(url), sorte = etat.split(' (')[0].replace(/ vers .*/, '');
      bilan[sorte] = (bilan[sorte] || 0) + 1;
      if (etat !== 'ok') { console.log(`${nom} · ${quoi} · ${etat} · ${url}`); if (/^(erreur 404|injoignable \(ENOTFOUND)/.test(etat)) graves.push(nom); }
    }
  }));
  console.log(`\n${essais.length} adresses :`, bilan);
  process.exit(graves.length ? 1 : 0);
})();
