/* commun.js : ce que la page de démarrage et la page des réglages partagent. construire.js le met devant app.js et reglages.js. */
const Commun = (() => {
  'use strict';
  const REGLAGES = { style: 'bleu', theme: 'auto', fond: '#14213d', police: 'systeme', taille: 'normale', air: 'normal', largeur: 'normale', heure: true, foxy: true, moteur: 'Google', ouvrir: 'auto', wiki: true, histo: true, cachees: [], couleur: 'bleue' };
  /** Ce qu'un style enregistré retient ; le reste (recherche, données) ne change pas quand on l'applique. */
  const APPARENCE = ['style', 'theme', 'fond', 'police', 'taille', 'air', 'largeur', 'heure', 'foxy'];
  const CHOIX = { style: ['bleu', 'nuit', 'clair'], theme: ['auto', 'clair', 'sombre'], police: ['systeme', 'orbitron', 'montserrat', 'bebas', 'playfair', 'squada'], taille: ['petite', 'normale', 'grande', 'tres-grande'], air: ['serre', 'normal', 'large'], largeur: ['etroite', 'normale', 'pleine'], ouvrir: ['auto', 'toujours', 'jamais'], couleur: ['bleue', 'blanche', 'rouge'] };
  const NAV = 'Moteur du navigateur', MOTEURS = ['DuckDuckGo', 'Brave Search', 'Qwant', 'Ecosia', 'Startpage', 'Bing', 'Perplexity', 'ChatGPT'];

  /** Le style de départ a son fond sombre ; les autres gardent leurs couleurs. */
  const fondDe = (style) => (style === REGLAGES.style ? REGLAGES.fond : '');
  /** Widgets d'une page neuve : l'horloge de Julien, en bas à droite. */
  const WIDGETS = { poses: [{ k: 'w0', id: 'flat-clock-3d', bord: 'droite', place: 'fin', o: { modele: 'julien' } }], miens: [] };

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
  /**
   * Une carte est sur une page (p : bleue, blanche, rouge) ou sur les trois (toutes). Une liste gardée avant ces pages n'a pas de p :
   * les cartes d'origine restent à leur page, celles de la personne valent partout, les cartes ajoutées depuis viennent à leur place.
   * Les anciennes parties Accueil et Code (o) n'existent plus : toutes les cartes sont sur la même page.
   */
  function completer(v, defaut) {
    v = v.map(({ o, ...c }) => c);
    if (v.some((c) => c.p)) return v.map((c) => (c.p ? c : { ...c, p: 'toutes' }));
    const r = v.map((c) => ({ ...c, p: defaut.find((x) => x.id === c.id)?.p || 'toutes' })), rang = (id) => r.findIndex((x) => x.id === id);
    defaut.forEach((c, i) => {
      if (rang(c.id) >= 0 || !(c.p === 'blanche' || c.p === 'rouge' || c.id === 'systemes')) return; // absente et ancienne : la personne l'a supprimée
      let j = -1; for (let k = i - 1; k >= 0 && j < 0; k--) j = rang(defaut[k].id);
      r.splice(j < 0 ? r.length : j + 1, 0, JSON.parse(JSON.stringify(c)));
    });
    return r;
  }
  return { completer, REGLAGES, APPARENCE, WIDGETS, fondDe, NAV, MOTEURS, lireReglages, valides };
})();
