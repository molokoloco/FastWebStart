/* Avant le premier affichage : l'apparence choisie. Tient en une lecture de localStorage. */
const petit = matchMedia('(max-width: 760px)'); let pose = {}; petit.addEventListener('change', () => window.FWSPoser(pose)); // l'écran tourne, la fenêtre change de largeur
window.FWSPoser = (r, h = document.documentElement) => {
  const d = h.dataset;
  const page = h === document.documentElement; if (page) pose = r;
  if (r.mise || page) d.mise = r.mise === 'lignes' || (page && petit.matches) ? 'lignes' : 'colonnes'; // « PC » : colonnes, et lignes sur un écran de téléphone ; « Mobile » : lignes partout
  if (r.couleur) d.couleur = r.couleur;
  if (r.police && r.police !== 'systeme') d.police = r.police; else delete d.police;
  if (r.theme && r.theme !== 'auto') d.theme = r.theme; else delete d.theme;
  if (r.largeur && r.largeur !== 'normale') d.largeur = r.largeur; else delete d.largeur;
  for (const k of ['px', 'pxTitre', 'ligne', 'col', 'ecart']) if (typeof r[k] === 'number') h.style.setProperty('--' + k, r[k] + 'px'); else h.style.removeProperty('--' + k); // au pixel
  if (/^#/.test(r.titre)) { d.titre = 'libre'; h.style.setProperty('--tl', r.titre); } else { if (r.titre && r.titre !== 'ambre') d.titre = r.titre; else delete d.titre; h.style.removeProperty('--tl'); }
  for (const k of ['foxy', 'heure']) if (r[k] === false) d[k] = 'non'; else delete d[k];
  if (/^#[0-9a-f]{6}$/i.test(r.fond)) { // texte blanc ou noir, selon ce qui se lit le mieux ; « juste » : pas de texte adouci
    const [R, V, B] = [1, 3, 5].map((i) => { const c = parseInt(r.fond.substr(i, 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const l = 0.2126 * R + 0.7152 * V + 0.0722 * B, blanc = 1.05 / (l + 0.05), noir = (l + 0.05) / 0.061;
    d.fond = (blanc >= noir ? 'fonce' : 'clair') + (Math.max(blanc, noir) < 7 ? '-juste' : ''); h.style.setProperty('--p-fond', r.fond);
  } else { if (/^[a-z]+$/.test(r.fond)) d.fond = r.fond; else delete d.fond; h.style.removeProperty('--p-fond'); } // un nom : thème de style.css
};
(() => {
  const h = document.documentElement;
  window.FWSPoser({ fond: '/*FOND*/' });
  try {
    const r = JSON.parse(localStorage.getItem('fws-reglages')) || {};
    window.FWSPoser({ fond: '/*FOND*/', ...r });
    const b = JSON.parse(localStorage.getItem('fws-bords')); // place des widgets, réservée pour que rien ne bouge
    if (b) for (const k of ['gauche', 'droite']) h.style.setProperty('--b-' + k, (Number(b[k]) || 0) + 'px');
    if (localStorage.getItem('fws-cartes') || r.cachees?.length) h.dataset.attente = '1'; // cartes personnelles : app.js les pose avant de montrer
  } catch { /* stockage bloqué : la page d'origine s'affiche */ }
})();
