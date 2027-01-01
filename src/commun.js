/* commun.js : ce que la page de démarrage et la page des réglages partagent. construire.js le met devant app.js et reglages.js. */
const Commun = (() => {
  'use strict';
  const REGLAGES = { mise: 'colonnes', theme: 'auto', fond: '#14213d', titre: 'ambre', police: 'systeme', px: 15, pxTitre: 18, ligne: 23, col: 157, ecart: 14, largeur: 'normale', heure: true, foxy: true, moteur: 'Google', ouvrir: 'auto', wiki: true, histo: true, cachees: [], couleur: 'bleue' };
  /** Ce qu'un style enregistré retient ; le reste (recherche, données) ne change pas quand on l'applique. */
  const APPARENCE = ['mise', 'theme', 'fond', 'titre', 'police', 'px', 'pxTitre', 'ligne', 'col', 'ecart', 'largeur', 'heure', 'foxy'];
  const CHOIX = { mise: ['colonnes', 'lignes'], theme: ['auto', 'clair', 'sombre'], police: ['systeme', 'orbitron', 'montserrat', 'bebas', 'playfair', 'squada', 'tahoma', 'verdana', 'geo'], largeur: ['etroite', 'normale', 'pleine'], ouvrir: ['auto', 'toujours', 'jamais'], couleur: ['bleue', 'blanche', 'rouge'] };
  /** Mesures en pixels : la plus petite, la plus grande, le pas. */
  const MESURES = { px: [9, 24, 0.5], pxTitre: [9, 36, 0.5], ligne: [9, 48, 1], col: [60, 260, 2], ecart: [0, 40, 1] };
  /** Un seul réglage, cinq mesures liées. Largeur : le plus long titre d'origine tient sur une ligne ; dix colonnes tiennent sur 1920 px à côté d'un widget, jusqu'à Aérée. */
  const DENSITES = { tres: { px: 11, pxTitre: 14, ligne: 15, col: 126, ecart: 10 }, condensee: { px: 13, pxTitre: 16, ligne: 19, col: 144, ecart: 14 }, aeree: { px: 15, pxTitre: 18, ligne: 23, col: 157, ecart: 14 }, grande: { px: 19, pxTitre: 23, ligne: 29, col: 206, ecart: 24 } };
  const COULEURS = ['theme', 'ambre', 'ciel', 'menthe', 'corail', 'lilas', 'liens'];
  /** Thèmes : un clic pose le fond et les titres ; les couleurs sont dans style.css. p = fond et titres, pour les deux sélecteurs de couleur. */
  const THEMES = {
    julienweb: { n: 'JulienWeb', r: { fond: 'julienweb', titre: 'theme' }, p: ['#242139', '#f5ff00'] },
    nb: { n: 'Noir et blanc', r: { fond: 'nb', titre: 'theme' }, p: ['#0d0d0d', '#ffffff'] },
    marine: { n: 'Marine', r: { fond: '#14213d', titre: 'ambre' }, p: ['#14213d', '#ffbf47'] },
    origine: { n: '2011', r: { fond: '', titre: 'ambre' }, p: ['#1d3157', '#ffdfa3'] },
    papier: { n: 'Papier', r: { fond: 'papier', titre: 'theme' }, p: ['#f6efe2', '#8f3d12'] },
    foret: { n: 'Forêt', r: { fond: 'foret', titre: 'theme' }, p: ['#16362c', '#d5ea6a'] },
    ardoise: { n: 'Ardoise', r: { fond: 'ardoise', titre: 'theme' }, p: ['#2b3440', '#8fd0ff'] },
    crepuscule: { n: 'Crépuscule', r: { fond: 'crepuscule', titre: 'theme' }, p: ['#2a1a45', '#ffc08a'] },
  };
  const NAV = 'Moteur du navigateur', MOTEURS = ['DuckDuckGo', 'Brave Search', 'Qwant', 'Ecosia', 'Startpage', 'Bing', 'Perplexity', 'ChatGPT'];

  /** Widgets d'une page neuve : l'horloge de Julien, en bas à droite. */
  const WIDGETS = { poses: [{ k: 'w0', id: 'flat-clock-3d', bord: 'droite', place: 'fin', o: { modele: 'julien' } }], miens: [] };

  /** Ne garde d'un objet lu (stockage, fichier importé) que des réglages valables. */
  function lireReglages(x, seulement = [...Object.keys(REGLAGES), 'curseur']) {
    const r = {};
    if (x && typeof x === 'object') for (const k of seulement) {
      const v = x[k];
      if (k === 'fond' ? v === '' || /^#[0-9a-f]{6}$/i.test(v) || Object.values(THEMES).some((t) => t.r.fond === v) : k === 'titre' ? COULEURS.includes(v) || /^#[0-9a-f]{6}$/i.test(v) : MESURES[k] ? typeof v === 'number' && v >= MESURES[k][0] && v <= MESURES[k][1] : k === 'cachees' ? Array.isArray(v) : k === 'moteur' ? typeof v === 'string' : CHOIX[k] ? CHOIX[k].includes(v) : typeof v === 'boolean') r[k] = k === 'cachees' ? v.filter((i) => typeof i === 'string') : v;
    }
    // Réglages gardés avant les mesures au pixel : quatre tailles
    if (x?.taille && x.px === undefined && seulement.includes('px')) { if (/grande/.test(x.taille)) Object.assign(r, DENSITES.grande); }
    // Mesures réglées une par une, avant : la densité la plus proche les remplace, jamais un mélange. L'ancienne taille de départ (12 px, lignes de 16) n'était pas un choix : elle devient celle d'aujourd'hui
    if (r.px === 12 && r.ligne === 16) Object.assign(r, DENSITES.aeree); else if (r.px !== undefined) Object.assign(r, DENSITES[r.px < 12 ? 'tres' : r.px < 14 ? 'condensee' : r.px < 18 ? 'aeree' : 'grande']); else for (const k in MESURES) delete r[k];
    // L'ancien style Répertoire est devenu la mise en page Lignes
    if (x?.style === 'clair' && !r.mise && seulement.includes('mise')) r.mise = 'lignes';
    return r;
  }
  /** Nombre de colonnes utiles : les cartes montrées dans la plus longue des deux zones, haut et bas. */
  const colonnes = (cartes, couleur) => Math.max(1, ...['haut', 'bas'].map((z) => cartes.filter((c) => c.z === z && (!c.p || c.p === 'toutes' || c.p === couleur)).length));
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
  /**
   * Une carte personnelle se voit sur les trois pages, sauf si la personne en a choisi une (f, posé par l'éditeur). Avant la 2.4.0, elle
   * naissait sur la page ouverte, sans le dire. Reconnue à son identifiant : « c » et l'heure de sa création.
   */
  const pageDe = (c, defaut) => (!c.f && /^c[0-9a-z]{8,11}$/.test(c.id) && !defaut.some((x) => x.id === c.id) ? 'toutes' : c.p || 'toutes');
  const partout = (v, defaut) => v.map((c) => (c.p && pageDe(c, defaut) !== c.p ? { ...c, p: 'toutes' } : c));
  /** La page d'une carte, à ranger dans la carte ; une seule page est toujours un choix de la personne. */
  const surPage = (p) => ({ p, f: p === 'toutes' ? undefined : 1 });
  const dire = (p) => (p === 'toutes' ? 'sur les trois pages' : `page ${p} seulement`);
  /** Page reprise telle quelle par « Précédent » : si les liens ou les réglages ont changé entre-temps, elle se recharge. */
  function auRetour() {
    const etat = () => { try { return JSON.stringify(Object.entries(localStorage).filter(([k]) => /^fws-(cartes|reglages|widgets|styles)$/.test(k)).sort()); } catch { return ''; } };
    let parti = ''; addEventListener('pagehide', () => { parti = etat(); });
    addEventListener('pageshow', (e) => { if (e.persisted && parti !== etat()) location.reload(); });
  }
  return { completer, pageDe, partout, surPage, dire, auRetour, colonnes, MESURES, DENSITES, THEMES, REGLAGES, APPARENCE, WIDGETS, NAV, MOTEURS, lireReglages, valides };
})();
