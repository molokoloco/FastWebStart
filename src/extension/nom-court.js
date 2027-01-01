/*
 * nom-court.js : le nom proposé par le bouton « Ajouter cette page à mes liens ». Le titre d'une page est souvent trop long pour une carte.
 * Accueil d'un site : son nom. Autre page : son titre, sans le nom du site. 40 caractères au plus, coupés sur un mot.
 */
function nomCourt(titre, adresse) {
  const MAX = 40, u = new URL(adresse), plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const t = (titre || '').replace(/^\(\d+\)\s*/, '').replace(/\s+/g, ' ').trim(); if (!t) return '';
  // « fr » ou « m » se retrouvent dans trop de mots pour désigner le site
  const noms = u.hostname.replace(/^www\./, '').split('.').slice(0, -1).map(plat).filter((x) => x.length > 2);
  const duSite = (p) => { const x = plat(p); return x.length > 2 && noms.some((n) => x.includes(n) || n.includes(x)); };
  const parts = t.split(/\s+[–—\-·•»:]\s+|\s*\|\s*|\s?:\s+/).map((x) => x.trim()).filter(Boolean), accueil = u.pathname === '/' && !u.search;
  const site = parts.filter(duSite).sort((a, b) => a.length - b.length)[0], reste = parts.find((p) => !duSite(p));
  let r = parts.length > 1 && site ? (accueil ? site : reste || t) : t;
  if (accueil && r.length > MAX && duSite(r.split(/,\s/)[0])) r = r.split(/,\s/)[0];
  if (r.length <= MAX) return r;
  const coupe = r.slice(0, MAX - 1), i = coupe.lastIndexOf(' ');
  return (i > 15 ? coupe.slice(0, i) : coupe).replace(/[\s,;:.–—-]+$/, '') + '…';
}
if (typeof module !== 'undefined') module.exports = nomCourt;
