/* rendu.js : une carte en HTML. Le même code sert à fabriquer la page (Node) et à la redessiner (navigateur). */
const Rendu = (() => {
  'use strict';
  const C = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => C[c]);
  const site = (u) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') || u; } catch { return u; } };
  const lien = (l) => `<li><a href="${esc(l.u)}" title="${esc(l.t)} : ${l.r ? `ouvre ${esc(site(l.u))}, ou y cherche votre texte` : `ouvre ${esc(site(l.u))}`}"${l.r ? '' : ' class="sans"'}>${esc(l.t)}</a></li>`;
  const carte = (c) => `<section class="carte" data-id="${esc(c.id)}"${c.p && c.p !== 'toutes' ? ` data-p="${esc(c.p)}"` : ''} aria-labelledby="t-${esc(c.id)}">`
    + `<div class="tete"><h2 id="t-${esc(c.id)}">${esc(c.n)}</h2><button type="button" class="mod" data-agir="modifier" title="Modifier la carte ${esc(c.n)}" aria-label="Modifier la carte ${esc(c.n)}"><svg aria-hidden="true"><use href="#i-crayon"/></svg></button><button type="button" class="mod ote" data-agir="oter-carte" title="Supprimer la carte ${esc(c.n)}" aria-label="Supprimer la carte ${esc(c.n)}"><svg aria-hidden="true"><use href="#i-oter"/></svg></button></div>`
    + `<ul>${c.l.map(lien).join('')}</ul></section>`;
  const zone = (cartes, z) => cartes.filter((c) => c.z === z).map(carte).join('');
  return { esc, site, carte, zone };
})();
if (typeof module !== 'undefined') module.exports = Rendu;
