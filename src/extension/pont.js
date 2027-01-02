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
  const repart = !location.search && /\/(index\.html)?$/.test(location.pathname) && lire('fws-reglages')?.curseur !== false;
  if (repart) location.replace('index.html?saisie');

  // localStorage s'affiche sans attendre, mais un nettoyage du navigateur peut l'effacer : storage.local en garde une copie.
  // Le témoin disparaît avec lui (son nom en majuscules le tient hors des clés « fws- ») : absent, on reprend ce qui manque.
  const TEMOIN = 'FWS-vie', depot = nav.storage.local;
  // « prete » rend vrai quand la copie vient d'être reprise : la page se recharge
  const prete = (async () => {
    if (repart || localStorage.getItem(TEMOIN)) return;
    const { copie = {} } = await depot.get('copie'), manque = Object.keys(copie).filter((k) => k !== 'fws-bords' && localStorage.getItem(k) === null);
    for (const k of manque) localStorage.setItem(k, copie[k]);
    localStorage.setItem(TEMOIN, '1');
    if (manque.length) { location.reload(); return true; }
  })().catch((e) => console.error('Copie de sauvegarde illisible', e));

  // La copie ne perd une clé que si la page dit l'avoir ôtée : une clé seulement absente a pu être effacée par le navigateur.
  let prevu = false, file = Promise.resolve(); const otees = new Set();
  function garder(...oter) {
    if (repart) return; for (const k of oter) otees.add(k);
    if (prevu) return; prevu = true;
    file = file.then(async () => {
      if (await prete) return; prevu = false;
      const { copie = {} } = await depot.get('copie'), lue = JSON.stringify(copie);
      for (const k of otees) delete copie[k]; otees.clear();
      for (const k of cles()) copie[k] = localStorage.getItem(k);
      if (JSON.stringify(copie) !== lue) await depot.set({ copie });
    }).catch((e) => { prevu = false; console.error('Copie de sauvegarde impossible', e); });
  }

  // Une fenêtre refermée trop vite (celle du bouton) peut laisser une copie en retard : la page suivante la remet à jour
  addEventListener('load', () => setTimeout(() => garder(), 1000));

  // Le texte tapé ne part qu'après un accord : Firefox le demande pour Wikipédia, les deux navigateurs pour DuckDuckGo. Décocher rend l'accès à DuckDuckGo.
  const FIREFOX = Boolean(globalThis.browser?.runtime.getBrowserInfo), DDG = { origins: ['https://duckduckgo.com/*'] };
  addEventListener('load', () => setTimeout(() => { if (!repart && lire('fws-reglages')?.ddg !== true) nav.permissions.remove(DDG).catch(() => {}); }, 1000)); // « remettre les réglages » l'éteint aussi
  addEventListener('change', async ({ target: x }) => {
    const ddg = x.dataset?.reg === 'ddg'; if (!ddg && (x.dataset?.reg !== 'wiki' || !FIREFOX)) return;
    if (!x.checked) { if (ddg) nav.permissions.remove(DDG).catch(() => {}); return; }
    const oui = await nav.permissions.request({ ...(ddg && DDG), ...(FIREFOX && { data_collection: ['searchTerms'] }) }).catch(() => false);
    if (!oui && x.checked) x.click();
  });

  return {
    reglages: { moteur: 'Moteur du navigateur', wiki: false, curseur: true },
    garder, prete, repart,
    bouton: 'En visitant un site, le bouton Fast Web Start du navigateur l\'ajoute aussi, avec sa recherche si vous êtes sur une page de résultats' + (globalThis.browser?.runtime.getBrowserInfo ? '.' : '. Pour le garder visible dans Chrome : l\'icône en forme de puzzle, à droite de la barre d\'adresse, puis l\'épingle.'),
    chercher: (text, neuf) => nav.search.query({ text, disposition: neuf ? 'NEW_TAB' : 'CURRENT_TAB' }),
  };
})();
