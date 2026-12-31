/* commun.js : ce que la page de démarrage et la page des réglages partagent. construire.js le met devant app.js et reglages.js. */
const Commun = (() => {
  'use strict';
  const REGLAGES = { style: 'bleu', theme: 'auto', fond: '', taille: 'normale', air: 'normal', largeur: 'normale', heure: true, foxy: true, moteur: 'Google', ouvrir: 'auto', wiki: true, histo: true, cachees: [], onglet: 'accueil' };
  /** Ce qu'un style enregistré retient ; le reste (recherche, données) ne change pas quand on l'applique. */
  const APPARENCE = ['style', 'theme', 'fond', 'taille', 'air', 'largeur', 'heure', 'foxy'];
  const CHOIX = { style: ['bleu', 'nuit', 'clair'], theme: ['auto', 'clair', 'sombre'], taille: ['petite', 'normale', 'grande', 'tres-grande'], air: ['serre', 'normal', 'large'], largeur: ['etroite', 'normale', 'pleine'], ouvrir: ['auto', 'toujours', 'jamais'], onglet: ['accueil', 'code'] };
  const NAV = 'Moteur du navigateur', MOTEURS = ['DuckDuckGo', 'Brave Search', 'Qwant', 'Ecosia', 'Startpage', 'Bing', 'Perplexity', 'ChatGPT'];

  /** Ne garde d'un objet lu (stockage, fichier importé) que des réglages valables. */
  function lireReglages(x, seulement = [...Object.keys(REGLAGES), 'curseur']) {
    const r = {};
    if (x && typeof x === 'object') for (const k of seulement) {
      const v = x[k];
      if (k === 'fond' ? v === '' || /^#[0-9a-f]{6}$/i.test(v) : k === 'cachees' ? Array.isArray(v) : k === 'moteur' ? typeof v === 'string' : CHOIX[k] ? CHOIX[k].includes(v) : typeof v === 'boolean') r[k] = k === 'cachees' ? v.filter((i) => typeof i === 'string') : v;
    }
    return r;
  }
  const valides = (v) => Array.isArray(v) && v.every((c) => c && typeof c.id === 'string' && Array.isArray(c.l));
  return { REGLAGES, APPARENCE, NAV, MOTEURS, lireReglages, valides };
})();
