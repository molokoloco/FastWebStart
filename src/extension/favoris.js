/*
 * favoris.js : « Importer mes favoris », dans l'extension seulement. construire-extension.js met nom-court.js devant ce fichier.
 * Favoris et historique sont lus après l'accord de la personne, gardés en mémoire le temps de la fenêtre, jamais enregistrés ni envoyés.
 * Seuls les liens cochés rejoignent les cartes. L'accès est rendu à la fermeture, sauf si la case est décochée.
 */
/* global FWS, FWS_DEFAUT, Extraire, Rendu, nomCourt */
const Favoris = ((Extraire) => {
  'use strict';
  const MINCE = 3, DIVERS = 'Mes favoris';
  const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /** Une page, sans son ancre : « site.fr/a#b » et « site.fr/a » sont la même. */
  const page = (u) => Extraire.cle(u.replace(/#.*$/, ''));
  const accueil = (u) => { const x = new URL(u); return x.pathname === '/' && !x.search && !/^#.?\//.test(x.hash); };

  /** L'arbre du navigateur → [{ u, t, chemin, vu }]. Les dossiers du navigateur lui-même (barre, autres favoris) ne comptent pas dans le chemin. */
  function lire(arbre) {
    const liens = [], vus = new Set();
    (function suivre(noeuds, chemin, niveau) {
      for (const n of noeuds || []) {
        if (n.children) { suivre(n.children, niveau > 1 && n.title?.trim() ? [...chemin, n.title.trim()] : chemin, niveau + 1); continue; }
        if (!/^https?:\/\//i.test(n.url || '') || !Extraire.exacte(n.url)) continue; // dossier vide, séparateur, script, page du navigateur
        const k = Extraire.cle(n.url); if (vus.has(k)) continue; vus.add(k);
        const t = (n.title || '').replace(/\s+/g, ' ').trim();
        liens.push({ u: n.url, t: (t.length > 28 || /^https?:/.test(t) ? nomCourt(/^https?:/.test(t) ? '' : t, n.url) : t) || Extraire.nomDeDomaine(n.url), chemin, vu: n.dateLastUsed || 0 });
      }
    })(arbre, [], 0);
    return liens;
  }

  /** Visites de chaque favori. L'accueil d'un site compte toutes les pages du site, une autre page compte pour elle seule. */
  function compter(liens, historique) {
    const pages = new Map(), sites = new Map(), plus = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
    for (const { url, visitCount: n = 0 } of historique) if (/^https?:\/\//i.test(url || '')) { plus(pages, page(url), n); plus(sites, Extraire.hote(url), n); }
    return liens.map((l) => ({ ...l, n: (accueil(l.u) ? sites.get(Extraire.hote(l.u)) : pages.get(page(l.u))) || 0 }));
  }

  /**
   * Favoris comptés et cartes de la page → { groupes: [{ id, n, l }], deja } : une carte par dossier de favoris, les plus visités d'abord.
   * id : la carte des trois pages qui porte déjà ce nom, celle d'un import précédent le plus souvent ; null pour une nouvelle.
   */
  function proposer(liens, cartes) {
    const ou = new Map(); for (const c of cartes) for (const l of c.l) if (!ou.has(Extraire.cle(l.u))) ou.set(Extraire.cle(l.u), c.n);
    const deja = liens.filter((l) => ou.has(Extraire.cle(l.u))).map((l) => ({ ...l, carte: ou.get(Extraire.cle(l.u)) }));
    const neufs = liens.filter((l) => !ou.has(Extraire.cle(l.u))).sort((a, b) => b.n - a.n || b.vu - a.vu), groupes = new Map();
    // Un dossier de moins de trois liens rejoint celui qui le contient, puis la carte « Mes favoris »
    const chemins = new Map(neufs.map((l) => [l, l.chemin])), cle = (c) => c.join('\n');
    for (let p = Math.max(0, ...neufs.map((l) => l.chemin.length)); p > 0; p--) {
      const nb = new Map(); for (const c of chemins.values()) if (c.length === p) nb.set(cle(c), (nb.get(cle(c)) || 0) + 1);
      for (const [l, c] of chemins) if (c.length === p && nb.get(cle(c)) < MINCE) chemins.set(l, c.slice(0, -1));
    }
    for (const l of neufs) {
      const n = (chemins.get(l).at(-1) || DIVERS).slice(0, 40), k = plat(n);
      if (!groupes.has(k)) { const c = cartes.find((x) => x.p === 'toutes' && plat(x.n) === k); groupes.set(k, { id: c?.id ?? null, n: c?.n ?? n, l: [] }); }
      groupes.get(k).l.push(l);
    }
    return { groupes: [...groupes.values()], deja };
  }
  return { lire, compter, proposer };
})(typeof Extraire === 'undefined' ? require('../extraire.js') : Extraire);

if (typeof document !== 'undefined') (() => {
  'use strict';
  const nav = globalThis.browser ?? globalThis.chrome, { $, $$, esc } = FWS, d = $('#d-favoris');
  const TOUT = { permissions: ['bookmarks', 'history'] }, DEPART = 24, GARDE = 'FWS-favoris'; // GARDE : la personne a choisi de laisser l'accès ouvert
  let liens = [], groupes = [], coches = new Set(), compte = false, tours = 0;
  const nombre = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
  const etape = (x) => { for (const e of $$('[data-etape]', d)) e.hidden = e.dataset.etape !== x; };
  const dire = (t) => { $('#fa-dit').textContent = t; };

  /** Le clic ouvre la fenêtre et demande l'accord aussitôt, sans attente : les navigateurs exigent que la demande parte du clic. Accès déjà donné : ils ne demandent rien. */
  function ouvrir() {
    $('#editeur').open && $('#editeur').close(); $('#fa-rendre').checked = !localStorage.getItem(GARDE); etape('accord'); d.showModal(); demander(true);
  }
  function demander(visites) {
    const tour = ++tours, accord = nav.permissions.request(visites ? TOUT : { permissions: ['bookmarks'] }); dire('Répondez à la demande du navigateur.');
    accord.catch(() => false).then((oui) => {
      if (!d.open) { if ($('#fa-rendre').checked) rendre(); return; }
      if (tour !== tours) return;
      if (oui) return lister(visites);
      dire(visites ? 'Accès refusé, rien n\'a été lu. Vous pouvez essayer sans l\'historique : vos favoris seront proposés sans nombre de visites.' : 'Accès refusé, rien n\'a été lu. Vous pouvez toujours coller vos liens dans « Ajouter des liens ».');
    });
  }
  const rendre = () => nav.permissions.remove(TOUT).catch(() => {});

  async function lister(visites) {
    const tour = tours; dire('Lecture de vos favoris…');
    try {
      const lus = Favoris.lire(await nav.bookmarks.getTree()); let passe = [];
      if (visites) passe = await nav.history.search({ text: '', startTime: 0, maxResults: 1e5 }).catch(() => []);
      if (tour !== tours || !d.open) return;
      liens = Favoris.compter(lus, passe); compte = liens.some((l) => l.n); // historique vide ou effacé : les favoris seuls
    } catch (e) { console.error('Favoris illisibles', e); dire('Le navigateur n\'a pas donné vos favoris. Fermez cette fenêtre et réessayez.'); return; }
    if (!liens.length) { dire('Aucun favori trouvé dans ce navigateur.'); return; }
    dire(''); etape('choix'); $('#fa-jamais').checked = !compte; $('#fa-p-jamais').hidden = !compte; $('#fa-combien').value = compte ? String(DEPART) : '0'; $('#fa-par').hidden = !compte;
    former();
  }

  /** Forme les cartes, coche les premiers, puis affiche. */
  function former() {
    const r = Favoris.proposer(liens, FWS.cartes()); groupes = r.groupes;
    $('#fa-deja').hidden = !r.deja.length; $('#fa-deja summary').textContent = `${nombre(r.deja.length, 'favori')} déjà dans vos cartes`;
    $('#fa-deja p').textContent = r.deja.map((l) => `${l.t} (${l.carte})`).join(', ');
    cocher();
  }
  const montres = (g) => g.l.filter((l) => $('#fa-jamais').checked || l.n);
  function cocher() {
    const tous = groupes.flatMap(montres).sort((a, b) => b.n - a.n || b.vu - a.vu), n = Number($('#fa-combien').value);
    coches = new Set(tous.slice(0, n < 0 ? Infinity : n)); dessiner();
  }
  function dessiner() {
    $('#fa-cartes').innerHTML = groupes.map((g, i) => {
      const l = montres(g); if (!l.length) return '';
      return `<section><label class="coche fa-tete"><input type="checkbox" data-g="${i}"><b>${esc(g.n)}</b><small>${g.id ? 'Carte déjà là' : 'Nouvelle carte'}</small></label><ul>`
        + l.map((x) => `<li><label class="coche"><input type="checkbox" data-l="${i}.${g.l.indexOf(x)}"${coches.has(x) ? ' checked' : ''}><span class="quoi"><b>${esc(x.t)}</b><small>${esc(Rendu.site(x.u))}</small></span>${compte ? `<small class="fa-n">${x.n ? nombre(x.n, 'visite') : 'aucune'}</small>` : ''}</label></li>`).join('') + '</ul></section>';
    }).join('') || '<p class="aide">Aucun favori nouveau à proposer.</p>';
    bilan();
  }
  function bilan() {
    for (const b of $$('[data-g]', d)) { const l = montres(groupes[b.dataset.g]), n = l.filter((x) => coches.has(x)).length; b.checked = n === l.length; b.indeterminate = n > 0 && n < l.length; }
    const n = coches.size, c = groupes.filter((g) => g.l.some((x) => coches.has(x))).length;
    $('#fa-bilan').textContent = n ? `${nombre(n, 'lien')} dans ${nombre(c, 'carte')}` : 'Cochez les liens à ajouter.';
    $('#fa-ok').disabled = !n; $('#fa-ok').textContent = n ? `Ajouter ${nombre(n, 'lien')}` : 'Ajouter';
  }

  $('#fa-cartes').addEventListener('change', ({ target: x }) => {
    if (x.dataset.g) { for (const l of montres(groupes[x.dataset.g])) coches[x.checked ? 'add' : 'delete'](l); for (const b of $$(`[data-l^="${x.dataset.g}."]`, d)) b.checked = x.checked; } else if (x.dataset.l) { const [g, i] = x.dataset.l.split('.'); coches[x.checked ? 'add' : 'delete'](groupes[g].l[i]); }
    bilan();
  });
  $('#fa-combien').addEventListener('change', cocher);
  $('#fa-jamais').addEventListener('change', (e) => { if (!e.target.checked) for (const l of coches) if (!l.n) coches.delete(l); dessiner(); });
  d.addEventListener('click', (e) => { const agir = e.target.closest('[data-fa]')?.dataset.fa; if (agir) demander(agir === 'visites'); });
  $('#fa-ouvrir').addEventListener('click', ouvrir);
  $('form', d).addEventListener('submit', (e) => {
    if (!coches.size) { e.preventDefault(); return; }
    const connus = FWS_DEFAUT.flatMap((c) => c.l);
    FWS.recevoir(groupes.map((g) => ({ id: g.id, n: g.n, l: Extraire.completer(g.l.filter((x) => coches.has(x)).map(({ u, t }) => ({ u, t })), connus) })).filter((g) => g.l.length));
  });
  // Rien de ce qui a été lu ne survit à la fenêtre
  d.addEventListener('close', () => { tours++; liens = []; groupes = []; coches = new Set(); $('#fa-cartes').textContent = $('#fa-deja p').textContent = ''; if ($('#fa-rendre').checked) { localStorage.removeItem(GARDE); rendre(); } else localStorage.setItem(GARDE, '1'); });
  // Onglet fermé en plein import : l'ordre de rendre l'accès se perdrait, la page suivante s'en charge
  addEventListener('load', () => setTimeout(() => { if (!d.open && !localStorage.getItem(GARDE)) rendre(); }, 1000));
})();
if (typeof module !== 'undefined') module.exports = Favoris;
