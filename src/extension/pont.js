/*
 * pont.js : ce que l'extension ajoute à la page. Chargé en premier, absent de la version web.
 * Moteur du navigateur, curseur dans le champ, copie de sauvegarde des liens et des réglages.
 */
window.FWS_EXT = (() => {
  'use strict';
  const nav = globalThis.browser ?? globalThis.chrome;
  const cles = () => Object.keys(localStorage).filter((k) => k.startsWith('fws-'));
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

  // Un nouvel onglet donne le clavier à la barre d'adresse ; seule une vraie navigation le rend à la page.
  const repart = !location.search && !location.pathname.endsWith('/reglages.html') && lire('fws-reglages')?.curseur !== false;
  if (repart) location.replace('index.html?saisie');

  // localStorage s'affiche sans attendre, mais un nettoyage du navigateur peut l'effacer : storage.local en garde une copie.
  const vide = !cles().length;
  const prete = (async () => {
    if (!vide || repart) return;
    const { copie } = await nav.storage.local.get('copie');
    if (!copie || !Object.keys(copie).length) return;
    for (const [k, v] of Object.entries(copie)) localStorage.setItem(k, v);
    location.reload();
  })().catch((e) => console.error('Copie de sauvegarde illisible', e));
  let prevu = false;
  async function garder() {
    if (prevu) return; prevu = true;
    await prete; prevu = false;
    try { await nav.storage.local.set({ copie: Object.fromEntries(cles().map((k) => [k, localStorage.getItem(k)])) }); } catch (e) { console.error('Copie de sauvegarde impossible', e); }
  }

  // Firefox demande un accord avant d'envoyer le texte tapé à Wikipédia
  addEventListener('change', async ({ target: x }) => {
    if (x.dataset?.reg !== 'wiki' || !x.checked || !globalThis.browser?.runtime.getBrowserInfo) return;
    const oui = await nav.permissions.request({ data_collection: ['searchTerms'] }).catch(() => false);
    if (!oui && x.checked) x.click();
  });

  return {
    reglages: { moteur: 'Moteur du navigateur', wiki: false, curseur: true },
    garder,
    chercher: (text, neuf) => nav.search.query({ text, disposition: neuf ? 'NEW_TAB' : 'CURRENT_TAB' }),
  };
})();
