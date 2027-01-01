/*
 * ajouter.js : le bouton du navigateur, « Ajouter cette page à mes liens ». construire-extension.js met devant ce fichier
 * extraire.js, rendu.js, commun.js, nom-court.js et la liste d'origine. L'adresse de l'onglet n'est lue qu'au clic (autorisation activeTab).
 * Une page déjà ouverte se redessine toute seule, par l'événement « storage ». fws-ajout = dernière carte choisie.
 */
/* global Extraire, Rendu, Commun, FWS_DEFAUT, nomCourt */
(async () => {
  'use strict';
  const $ = (s) => document.querySelector(s), nav = globalThis.browser ?? globalThis.chrome, EXT = window.FWS_EXT;
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const cartes = () => { const v = lire('fws-cartes'); return Commun.valides(v) ? Commun.completer(v, FWS_DEFAUT) : JSON.parse(JSON.stringify(FWS_DEFAUT)); };
  const page = Commun.lireReglages(lire('fws-reglages') || {}).couleur || Commun.REGLAGES.couleur, ou = (c) => Commun.pageDe(c, FWS_DEFAUT), ici = (c) => ou(c) === page || ou(c) === 'toutes', nommer = (c) => (ici(c) ? c.n : `${c.n} (page ${c.p})`);
  const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const dire = (texte, fini) => { $('#dit').textContent = texte; $('#ajout').hidden = true; $('#fait').hidden = false; $('#annuler').hidden = !fini; };

  if (await EXT.prete) return; // copie de sauvegarde reprise : la fenêtre se recharge
  const [onglet] = await nav.tabs.query({ active: true, currentWindow: true }), u = onglet?.url || '';
  if (!/^https?:\/\//i.test(u)) { dire("Cette page appartient au navigateur\u00a0: elle ne peut pas devenir un lien. Ouvrez un site, puis cliquez de nouveau sur ce bouton."); return; }

  const cle = Extraire.cle(u), contient = (c) => c.l.some((l) => Extraire.cle(l.u) === cle), liste = cartes().sort((a, b) => ici(b) - ici(a)); // les cartes de la page du moment d'abord
  $('#titre').value = nomCourt(onglet.title, u) || Extraire.nomDeDomaine(u); $('#site').textContent = Rendu.site(u);
  const groupe = (titre, f) => { const l = liste.filter(f); return l.length ? `<optgroup label="${titre}">${l.map((c) => `<option value="${Rendu.esc(c.id)}">${Rendu.esc(c.n)}</option>`).join('')}</optgroup>` : ''; };
  $('#carte').innerHTML = `<option value="">Une nouvelle carte</option>` + ['toutes', page, ...['bleue', 'blanche', 'rouge'].filter((p) => p !== page)].map((p) => groupe(p === 'toutes' ? 'Sur les trois pages' : `Page ${p} seulement`, (c) => ou(c) === p)).join('');
  // Proposée d'abord : la dernière carte choisie, sinon une carte qui a déjà ce site, sinon une nouvelle
  const derniere = liste.find((c) => c.id === lire('fws-ajout')) || liste.find((c) => c.l.some((l) => Extraire.hote(l.u) === Extraire.hote(u)));
  $('#carte').value = derniere?.id ?? ''; $('#nom').value = 'Mes liens';
  function suivre() {
    const c = liste.find((x) => x.id === $('#carte').value), ailleurs = liste.find(contient); $('#p-nom').hidden = Boolean(c);
    const dedans = Boolean(c && contient(c)); $('#ajout .principal').disabled = dedans;
    $('#deja').textContent = dedans ? `Cette page est déjà dans ${nommer(c)}.` : `Cette carte se voit ${c && ou(c) !== 'toutes' ? `sur la page ${ou(c)} seulement` : 'sur les trois pages'}.${ailleurs ? ` Cette page est aussi dans ${nommer(ailleurs)}.` : ''}`;
  }
  $('#carte').addEventListener('change', () => { suivre(); if (!$('#carte').value) $('#nom').select(); });
  $('#ajout').hidden = false; suivre();
  // Firefox charge cette fenêtre à part puis la transfère à l'écran, et le curseur s'y perd : on le remet tant qu'il n'est nulle part
  const viser = () => { if (!$('#ajout').hidden && (!document.activeElement || document.activeElement === document.body)) { $('#titre').focus(); $('#titre').select(); } };
  viser(); addEventListener('focus', viser); addEventListener('resize', viser);
  let essais = 0; const veille = setInterval(() => { viser(); if (++essais > 30) clearInterval(veille); }, 100);

  $('#ajout').addEventListener('submit', (e) => {
    e.preventDefault();
    const avant = localStorage.getItem('fws-cartes'), v = cartes(), nom = $('#nom').value.trim() || 'Mes liens';
    let c = v.find((x) => x.id === $('#carte').value) || (!$('#carte').value && v.find((x) => ou(x) === 'toutes' && plat(x.n) === plat(nom)));
    if (!c) { c = { id: 'c' + Date.now().toString(36), n: nom, z: 'bas', p: 'toutes', l: [] }; v.push(c); }
    if (contient(c)) { $('#deja').textContent = `Cette page est déjà dans ${nommer(c)}.`; return; }
    const [lien] = Extraire.completer([{ u, t: $('#titre').value.trim() }], FWS_DEFAUT.flatMap((x) => x.l)); c.l.push(lien);
    try { localStorage.setItem('fws-cartes', JSON.stringify(v)); localStorage.setItem('fws-ajout', JSON.stringify(c.id)); } catch { dire('Enregistrement impossible : le stockage du navigateur est plein ou bloqué.'); return; }
    EXT.garder(); dire(`${lien.t} est maintenant dans ${nommer(c)}.`, true); $('#annuler').focus();
    $('#annuler').onclick = () => { if (avant === null) localStorage.removeItem('fws-cartes'); else localStorage.setItem('fws-cartes', avant); EXT.garder(...(avant === null ? ['fws-cartes'] : [])); dire('Ajout annulé.'); };
  });
})();
