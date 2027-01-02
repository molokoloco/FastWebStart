/*
 * guide.js : la prise en main en quatre étapes. app.js ne charge ce fichier qu'au premier lancement ou sur demande.
 * Une bulle désigne ce dont elle parle, sans prendre le curseur ni bloquer la page. fws-guide = [étape en cours, ouvertures], 0 une fois fini.
 */
/* global FWS */
window.FWSGuide = (() => {
  'use strict';
  const { $, memoire, avis } = FWS, q = $('#q'), bouton = window.FWS_EXT?.bouton;
  const ETAPES = [
    ['#chercher', 'Cherchez partout', "Tapez votre recherche, puis Entrée. Ou cliquez sur un site, YouTube ou Wikipédia par exemple : la recherche s'ouvre chez lui."],
    ['[data-agir="ajouter"]', 'Collez vos liens', 'Copiez une page web, des marque-pages ou un mail, puis collez ici : les liens et leurs titres sont retrouvés.' + (bouton ? ' ' + bouton : '')],
    ['[data-agir="organiser"]', 'Rangez à la souris', "Glissez un lien pour le changer de place ou de carte, Ctrl + Z annule. « Organiser » permet aussi de déplacer ou de supprimer une carte, et de déplacer les widgets."],
    ['[data-agir="reglages"]', 'Choisissez votre style', 'Couleurs, densité, moteur de recherche, cartes affichées : chaque changement se voit aussitôt sur votre page.'],
  ];
  document.head.insertAdjacentHTML('beforeend', `<style>
#guide { inset: auto; margin: 0; padding: 0; width: min(350px, calc(100vw - 16px)); overflow: visible; box-shadow: 0 12px 36px rgb(0 0 0 / .4); }
#guide:popover-open { display: flex; flex-direction: column; max-height: calc(100dvh - 16px); }
#guide::before { content: ""; position: absolute; left: calc(var(--f, 50%) - 7px); width: 14px; height: 14px; rotate: 45deg; background: var(--d-fond); border: solid var(--d-trait); border-width: 1px 0 0 1px; }
#guide[data-sens="bas"]::before { top: -8px; } #guide[data-sens="haut"]::before { bottom: -8px; border-width: 0 1px 1px 0; } #guide[data-sens=""]::before { display: none; }
#g-texte { padding: 16px 18px 4px; overflow: auto; } #guide h2 { font-size: 18px; line-height: 1.3; margin-bottom: 6px; } #guide p { line-height: 1.5; }
.g-pied { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 18px 14px; } .g-pied small { flex: 1; font-size: 14px; color: var(--d-doux); white-space: nowrap; }
.g-pied button { min-height: 36px; padding: 4px 12px; border: 1px solid var(--d-bord); border-radius: 6px; background: none; } .g-pied button:hover { background: var(--d-creux); } .g-pied [data-g="fermer"] { border-color: transparent; }
.g-pied .principal { border-color: transparent; background: var(--d-accent); color: var(--d-sur-accent); font-weight: 650; } .g-pied .principal:hover { background: var(--d-accent); filter: brightness(1.1); }
[data-saisie] #guide, :root:has(#propositions:not([hidden])) #guide { visibility: hidden; }
.g-cible { outline: 2px solid var(--marque) !important; outline-offset: 4px; border-radius: var(--rayon); }
[data-saisie] .g-cible, :root:has(#propositions:not([hidden])) .g-cible { outline-color: transparent !important; }
</style>`);
  $('#page').insertAdjacentHTML('beforebegin', `<div id="guide" popover="manual" role="dialog" aria-labelledby="g-titre"><div id="g-texte" aria-live="polite"><h2 id="g-titre"></h2><p></p></div>
<div class="g-pied"><small></small><button type="button" data-g="fermer">Passer</button><button type="button" data-g="avant">Précédent</button><button type="button" data-g="apres" class="principal">Suivant</button></div></div>`);
  const g = $('#guide'), bout = (x) => $(`[data-g="${x}"]`, g); let i = 0, cible = null;
  const ouvert = () => g.matches(':popover-open');

  function placer() {
    if (!ouvert()) return;
    const c = cible.getBoundingClientRect(), r = g.getBoundingClientRect(), milieu = c.left + c.width / 2;
    const x = Math.max(8, Math.min(milieu - r.width / 2, innerWidth - r.width - 8)), dessous = c.bottom + 16, dessus = c.top - r.height - 16;
    const sens = c.bottom > 0 && dessous + r.height + 8 <= innerHeight ? 'bas' : c.top < innerHeight && dessus >= 8 ? 'haut' : '';
    g.dataset.sens = sens; g.style.left = x + 'px'; g.style.setProperty('--f', Math.max(20, Math.min(milieu - x, r.width - 20)) + 'px');
    g.style.top = (sens === 'bas' ? dessous : sens === 'haut' ? dessus : innerHeight - r.height - 8) + 'px';
  }
  function aller(n, venir) {
    i = n; cible?.classList.remove('g-cible'); const [ou, titre, texte] = ETAPES[i]; cible = $(ou);
    if (!ouvert()) g.showPopover();
    $('h2', g).textContent = titre; $('p', g).textContent = texte.replace(/ (?=[:;?!»])|(?<=«) /g, '\u00a0'); $('small', g).textContent = `${i + 1} sur ${ETAPES.length}`;
    const dernier = i === ETAPES.length - 1; bout('apres').textContent = dernier ? 'Terminer' : 'Suivant'; bout('fermer').hidden = dernier; bout('avant').hidden = !i;
    if (g.contains(document.activeElement) || document.activeElement === document.body) { if (document.activeElement.hidden) bout('apres').focus(); }
    cible.classList.add('g-cible'); if (venir) cible.scrollIntoView({ block: 'nearest' });
    memoire.ecrire('fws-guide', [i + 1, [].concat(memoire.lire('fws-guide', 0))[1] || 0]); placer();
  }
  function fermer(dit = true) {
    if (!ouvert()) return; const dedans = g.contains(document.activeElement);
    g.hidePopover(); cible.classList.remove('g-cible'); if (dedans) q.focus({ preventScroll: true });
    if (dit) { memoire.ecrire('fws-guide', 0); avis('Ce guide reste dans « Raccourcis et aide », en bas de page.'); }
  }
  g.addEventListener('click', (e) => { const x = e.target.closest('[data-g]')?.dataset.g; if (x === 'fermer' || (x === 'apres' && i === ETAPES.length - 1)) fermer(); else if (x) aller(i + (x === 'apres' ? 1 : -1), true); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert() && !q.value && $('#propositions').hidden && !$('dialog[open], [popover]:popover-open:not(#guide)')) fermer(); }, true);
  for (const t of ['scroll', 'resize']) addEventListener(t, placer, { passive: true });
  new ResizeObserver(placer).observe($('#page')); new ResizeObserver(placer).observe($('#barre'));
  // Fini dans un autre onglet : il se ferme ici aussi
  addEventListener('storage', (e) => { if (e.key === 'fws-guide' && e.newValue === '0') fermer(false); });
  return (n) => aller(Math.max(1, Math.min(n, ETAPES.length)) - 1, n === 1);
})();
