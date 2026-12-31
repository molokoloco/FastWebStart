/* Avant le premier affichage : style, thème et onglet choisis. Tient en une lecture de localStorage. */
(() => {
  const h = document.documentElement;
  try {
    const r = JSON.parse(localStorage.getItem('fws-reglages')) || {};
    if (r.style) h.dataset.style = r.style;
    if (r.theme && r.theme !== 'auto') h.dataset.theme = r.theme;
    if (r.onglet) h.dataset.onglet = r.onglet;
    if (r.foxy === false) h.dataset.foxy = 'non';
    const b = JSON.parse(localStorage.getItem('fws-bords')); // place des widgets, réservée pour que rien ne bouge
    if (b) for (const k of ['gauche', 'droite']) h.style.setProperty('--b-' + k, (Number(b[k]) || 0) + 'px');
    if (localStorage.getItem('fws-cartes')) h.dataset.attente = '1'; // cartes personnelles : app.js les pose avant de montrer
  } catch { /* stockage bloqué : la page d'origine s'affiche */ }
})();
