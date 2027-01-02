/*
 * app.js : la page. construire.js met devant ce fichier extraire.js, rendu.js et la liste d'origine (FWS_DEFAUT).
 * Tout est gardé dans localStorage : fws-cartes (absent tant qu'on n'a rien changé), fws-reglages, fws-histo.
 */
/* global Extraire, Rendu, Commun, FWS_DEFAUT */
const FWS = (() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement, esc = Rendu.esc;
  const sobre = matchMedia('(prefers-reduced-motion: reduce)');

  // Dans l'extension : recherche par le moteur du navigateur et copie de sauvegarde (src/extension/pont.js). Absent sur le web.
  const EXT = window.FWS_EXT, { NAV, valides } = Commun;
  // Montrée par reglages.html dans un cadre : les liens n'y ouvrent rien
  const APERCU = window !== parent && new URLSearchParams(location.search).has('apercu');
  const CADRE = window !== parent && !APERCU; // montrée dans la page d'un autre site : beaucoup de sites refusent de s'y ouvrir

  const memoire = {
    lire(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); EXT?.garder(); return true; } catch { avis('Enregistrement impossible : le stockage du navigateur est plein ou bloqué.'); return false; } },
    oter(k) { try { localStorage.removeItem(k); EXT?.garder(k); } catch { /* rien à ôter */ } },
  };
  const copie = (v) => JSON.parse(JSON.stringify(v));
  // Relevé avant toute écriture : rien de gardé, c'est le premier lancement
  const NEUF = (() => { try { return !Object.keys(localStorage).some((k) => k.startsWith('fws-') && k !== 'fws-bords'); } catch { return false; } })();

  // ---------------------------------------------------------------- état
  /** La liste de la personne, complétée si elle date d'avant les trois pages, sinon celle d'origine. */
  function lireCartes(ecrire = true) {
    perso = memoire.lire('fws-cartes', null); if (!valides(perso)) { perso = null; return copie(FWS_DEFAUT); }
    const avant = perso, complet = Commun.completer(perso, FWS_DEFAUT); perso = Commun.partout(complet, FWS_DEFAUT); const n = perso.filter((c, i) => c.p !== complet[i].p).length;
    if (ecrire && (n || !avant.every((c) => c.p && !c.o))) memoire.ecrire('fws-cartes', perso);
    if (ecrire && n) passees = { n, avant: complet.map((c, i) => (c.p === perso[i].p ? c : { ...c, f: 1 })) };
    return perso;
  }
  let perso, passees = null, cartes = lireCartes(); // passees : cartes personnelles qui viennent de passer sur les trois pages, à dire une fois
  const reg = { ...Commun.REGLAGES, ...EXT?.reglages, ...Commun.lireReglages(memoire.lire('fws-reglages', {})) };
  { const avant = memoire.lire('fws-reglages', {}); if (avant?.taille || avant?.mise || (avant?.px !== undefined && Object.keys(Commun.DENSITES.tres).some((k) => avant[k] !== reg[k]))) memoire.ecrire('fws-reglages', reg); } // mesures d'avant les quatre densités, choix de mise en page retiré : réécrits une fois pour toutes
  const CONNUS = FWS_DEFAUT.flatMap((c) => c.l);
  const MOTEURS = { ...(EXT && { [NAV]: 'navigateur:{R}' }), Google: 'https://www.google.com/search?q={R}', 'Mode IA Google': 'https://www.google.com/search?udm=50&q={R}' };
  for (const n of Commun.MOTEURS) MOTEURS[n] = CONNUS.find((l) => l.t === n)?.r;
  /** Pas de Google sur la page rouge : DuckDuckGo y prend sa place. Tout autre moteur choisi est gardé. */
  const moteur = () => (reg.couleur === 'rouge' && /Google/.test(reg.moteur) ? 'DuckDuckGo' : reg.moteur);
  const ALIAS = { yt: 'YouTube', w: 'Wikipédia', m: 'Maps', im: 'Images', tr: 'Traduction', dl: 'DeepL', gm: 'Gmail', gd: 'Drive', gpt: 'ChatGPT', cl: 'Claude', px: 'Perplexity', dd: 'DuckDuckGo', br: 'Brave Search', x: 'X', bs: 'Bluesky', rd: 'Reddit', li: 'LinkedIn', fb: 'Facebook', ig: 'Instagram', dz: 'Deezer', sp: 'Spotify', sc: 'SoundCloud', az: 'Amazon', lbc: 'Leboncoin', vt: 'Vinted', osm: 'OpenStreetMap', gh: 'GitHub', so: 'Stack Overflow', mdn: 'MDN', npm: 'npm', lg: 'Légifrance', hn: 'Hacker News' };

  const q = $('#q'), zones = { haut: $('#haut'), bas: $('#bas') };
  const trouver = (id) => cartes.find((c) => c.id === id);
  const ici = (c) => c.p === 'toutes' || c.p === reg.couleur, visibles = () => cartes.filter(ici);
  const nommer = (c) => (ici(c) ? c.n : `${c.n} (page ${c.p})`);
  /** Tous les liens, ceux de la page ouverte d'abord, sans doublon. */
  const tous = () => { const vus = new Set(); return [...visibles(), ...cartes.filter((c) => !ici(c))].flatMap((c) => c.l).filter((l) => !vus.has(l.u) && vus.add(l.u)); };
  const nouvelId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  function dessiner() {
    zones.haut.innerHTML = Rendu.zone(cartes, 'haut');
    zones.bas.innerHTML = Rendu.zone(cartes, 'bas');
    masquer(); organiser(html.dataset.organiser === '1');
    marquer();
  }
  /** Cartes décochées dans les réglages. */
  function masquer() {
    for (const c of $$('.carte')) c.hidden = reg.cachees.includes(c.dataset.id);
    ranger();
  }
  /** En colonnes, les cartes d'une rangée qui tiennent l'une sous l'autre sans dépasser la plus haute partagent une colonne. */
  function ranger() {
    const noms = Object.keys(zones), tout = noms.flatMap((k) => [...zones[k].children]);
    for (const c of tout) c.style.gridArea = c.style.alignSelf = c.style.marginBlock = '';
    html.style.setProperty('--n', Commun.colonnes(cartes.filter((c) => !reg.cachees.includes(c.id)), reg.couleur));
    if (html.dataset.mise !== 'colonnes') return;
    const fin = noms.map((k) => getComputedStyle(zones[k]).alignItems === 'end'); // au-dessus du champ, sur grand écran, les cartes reposent sur le bas
    noms.forEach((k, i) => { if (!fin[i]) zones[k].style.alignItems = 'start'; }); // mesurer chaque carte à sa propre hauteur
    const lus = noms.map((k) => {
      const s = getComputedStyle(zones[k]), pistes = s.gridTemplateColumns.split(' ').map(parseFloat).filter((x) => x > 0);
      return { max: Math.max(1, pistes.length), large: pistes[0] || 0, entre: parseFloat(s.columnGap) || 0, ecart: parseFloat(s.rowGap) || 0, neuve: $('.nouvelle', zones[k]), v: [...zones[k].children].filter((c) => c.offsetWidth && c.matches('.carte')).map((c) => ({ c, h: c.getBoundingClientRect().height })) };
    });
    for (const k of noms) zones[k].style.alignItems = '';
    let n = 1; const col = parseFloat(getComputedStyle(html).getPropertyValue('--col')) || 157;
    lus.forEach(({ max, large, entre, ecart, neuve, v }, z) => {
      /** Les cartes, dans l'ordre, chacune sous la colonne la plus proche où elle tient, sinon dans une nouvelle. */
      const piles = (l) => { const haut = Math.max(...l.map((x) => x.h)) + 0.5, p = []; for (const x of l) { const sous = p.findLast((q) => q.h + ecart + x.h <= haut); if (sous) { sous.h += ecart + x.h; sous.l.push(x); } else p.push({ h: x.h, l: [x] }); } return p; };
      for (let i = 0, rang = 1; i < v.length; rang++) {
        let k = Math.min(max, v.length - i); for (let j = v.length - i; j > k; j--) if (piles(v.slice(i, i + j)).length <= max) { k = j; break; }
        const p = piles(v.slice(i, i + k)); i += k; n = Math.max(n, Math.ceil(p.length * (large + entre) / (col + entre) - 0.01));
        p.forEach((q, j) => { let y = 0; q.l.forEach(({ c, h }) => {
          c.style.gridArea = `${rang} / ${j + 1}`;
          if (q.l.length > 1) { if (fin[z]) c.style.marginBlock = `0 ${q.h - y - h}px`; else { c.style.alignSelf = 'start'; c.style.marginBlock = `${y}px 0`; } }
          y += h + ecart;
        }); });
        if (neuve && i >= v.length) { // « Nouvelle carte » : contre une carte courte de la dernière rangée, pour ne rien décaler ; sinon à la suite
          const haut = Math.max(...p.map((q) => q.h)), j = p.findLastIndex((q) => q.h + ecart + 64 <= haut);
          if (j >= 0) { if (!fin[z]) for (const { c } of p[j].l) c.style.alignSelf = 'start'; neuve.style.gridArea = `${rang} / ${j + 1}`; neuve.style.alignSelf = fin[z] ? 'end' : 'start'; neuve.style.marginBlock = fin[z] ? `0 ${p[j].h + ecart}px` : `${p[j].h + ecart}px 0`; }
        }
      }
    });
    html.style.setProperty('--n', n);
  }
  { // la place change : fenêtre, widgets posés sur un bord, police arrivée
    let place = ''; const revoir = () => { const p = [innerWidth, ...['gauche', 'droite'].map((k) => html.style.getPropertyValue('--b-' + k))].join(); if (p !== place) { place = p; ranger(); } };
    new ResizeObserver(revoir).observe($('#page')); addEventListener('resize', revoir); document.fonts.addEventListener('loadingdone', () => ranger());
  }
  function sauver() { perso = cartes; return memoire.ecrire('fws-cartes', cartes); }

  // Chaque changement garde l'état d'avant : « Annuler » dans l'avis, ou Ctrl+Z.
  const passe = [];
  function changer(message, f) {
    passe.push({ cartes: copie(cartes), perso: Boolean(perso) }); if (passe.length > 30) passe.shift();
    f(); const garde = sauver(); dessiner(); if (garde) avis(message, 'Annuler', annuler); // sinon l'avis d'échec reste affiché
  }
  function supprimerCarte(id) { const c = trouver(id); changer(`Carte ${c.n} supprimée.`, () => cartes.splice(cartes.indexOf(c), 1)); }
  function annuler() {
    const p = passe.pop(); if (!p) return;
    cartes = p.cartes;
    let ok = true; if (p.perso) ok = sauver(); else { perso = null; memoire.oter('fws-cartes'); }
    dessiner(); if (ok) avis('Changement annulé.');
  }

  let minuteurAvis;
  function avis(message, action, f) {
    const b = $('#avis'), ou = $$('dialog[open]').at(-1) || document.body; clearTimeout(minuteurAvis);
    if (b.parentNode !== ou) ou.append(b); // une fenêtre ouverte passe devant toute la page : l'avis s'affiche dedans
    b.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
    b.classList.add('vu');
    if (action) $('button', b).onclick = () => { b.classList.remove('vu'); f(); };
    minuteurAvis = setTimeout(() => { b.classList.remove('vu'); b.innerHTML = ''; }, action ? 9000 : 4000);
  }

  document.addEventListener('close', (e) => { const b = $('#avis'); if (b.parentNode === e.target) document.body.append(b); }, true);

  // ---------------------------------------------------------------- liens : ouvrir ou chercher
  const lienDe = (a) => { const c = a.closest('.carte'); return c && trouver(c.dataset.id)?.l[[...a.closest('ul').children].indexOf(a.parentNode)]; };
  const remplir = (r, texte) => r.replaceAll('{R}', encodeURIComponent(texte));
  /** Au survol, au focus et au clic : l'adresse du lien devient celle de la recherche si le champ est rempli. */
  function viser(a) {
    const l = lienDe(a); if (!l) return;
    const texte = q.value.trim(), cherche = Boolean(texte && l.r);
    a.href = cherche ? remplir(l.r, texte) : l.u;
    const neuf = CADRE || reg.ouvrir === 'toujours' || (reg.ouvrir === 'auto' && cherche);
    if (neuf) { a.target = '_blank'; a.rel = 'noopener'; } else a.removeAttribute('target');
    return cherche;
  }
  const surLien = (e) => { const a = e.target.closest?.('.carte li a'); if (a) viser(a); };
  for (const t of ['pointerover', 'focusin', 'pointerdown']) $('#page').addEventListener(t, surLien, { passive: true });
  $('#page').addEventListener('click', (e) => {
    const a = e.target.closest('.carte li a');
    if (a) {
      if (html.dataset.organiser === '1') { e.preventDefault(); menuLien(a); if (!e.detail) $('button:not(:disabled)', menu)?.focus(); return; } // ouvert au clavier : le menu prend la main
      if (viser(a)) retenir(q.value.trim());
      return;
    }
    if (e.target.closest('[data-agir="modifier"]')) ouvrirEditeur({ id: e.target.closest('.carte').dataset.id });
    if (e.target.closest('[data-agir="oter-carte"]')) {
      const croix = () => $$('[data-agir="oter-carte"]').filter((b) => b.offsetWidth), i = croix().indexOf(e.target.closest('button'));
      supprimerCarte(e.target.closest('.carte').dataset.id); const reste = croix(); (reste[i] || reste.at(-1))?.focus({ preventScroll: true }); // le clavier continue sur la carte suivante
    }
  });

  /** Pendant la frappe : les sites sans recherche s'estompent (CSS), ceux dont le nom commence pareil s'allument, dès la première lettre comme en 2011. */
  const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function marquer(lettre = '') {
    const texte = plat(lettre || q.value.trim());
    html.toggleAttribute('data-saisie', q.value.trim() !== '');
    for (const a of $$('.carte a.pareil')) a.classList.remove('pareil');
    if (!texte) return;
    for (const a of liensVus().filter((a) => plat(a.textContent).startsWith(texte))) a.classList.add('pareil'); // la page affichée seulement
    // Agrandi de 35 % s'il y a la place dans la colonne, moins sinon ; un nom sur deux lignes ne grandit presque pas. Tout est lu avant d'écrire.
    const la = $$('.carte a.pareil').filter((a) => a.offsetParent), s = la[0] && getComputedStyle(la[0]), ligne = s && Math.max(parseFloat(s.lineHeight) + 2 * parseFloat(s.paddingTop), parseFloat(s.minHeight) || 0) * 1.15;
    la.map((a) => [a, a.offsetHeight > ligne ? 1.06 : (a.parentNode.offsetWidth + 6) / a.offsetWidth]).forEach(([a, k]) => a.style.setProperty('--zoom', Math.min(1.35, Math.max(1.06, k)).toFixed(3)));
  }

  // ---------------------------------------------------------------- recherche
  const RE_ADRESSE = /^(?:https?:\/\/\S+|localhost(?::\d+)?(?:\/\S*)?|(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?)$/i;
  function comprendre(texte) {
    const m = /^(\S+)\s+(.+)$/.exec(texte);
    if (m) {
      const nom = ALIAS[m[1].toLowerCase()], l = nom && (tous().find((x) => x.t === nom && x.r) || CONNUS.find((x) => x.t === nom));
      if (l?.r) return { l, mots: m[2], url: remplir(l.r, m[2]), dit: `Entrée cherche « ${m[2]} » sur ${l.t}.` };
    }
    if (RE_ADRESSE.test(texte) && Extraire.adresse(texte)) { const u = Extraire.adresse(texte); return { url: u, direct: true, dit: `Entrée ouvre ${Rendu.site(u)}.` }; }
    return { mots: texte, url: remplir(MOTEURS[moteur()] || MOTEURS.Google, texte), dit: `Entrée cherche ${moteur() === NAV ? 'avec le moteur du navigateur' : `sur ${moteur()}`}. Un clic sur un site y cherche votre texte.` };
  }
  function partir(url) { if (url.startsWith('navigateur:')) EXT.chercher(decodeURIComponent(url.slice(11)), reg.ouvrir === 'toujours'); else if (CADRE || reg.ouvrir === 'toujours') window.open(url, '_blank', 'noopener'); else location.assign(url); }
  function retenir(texte) {
    if (!reg.histo || !texte) return;
    memoire.ecrire('fws-histo', [texte, ...memoire.lire('fws-histo', []).filter((x) => x !== texte)].slice(0, 60));
  }

  const liste = $('#propositions'); let choix = [], actif = -1, demande = 0, minuteurFrappe;
  function proposer(items) {
    choix = items; actif = -1;
    liste.hidden = !items.length; q.setAttribute('aria-expanded', String(items.length > 0)); q.removeAttribute('aria-activedescendant');
    liste.innerHTML = items.map((x, i) => `<li role="option" id="p${i}" aria-selected="false"><span>${esc(x.t)}</span><small>${esc(x.d)}</small></li>`).join('');
  }
  function pointer(i) {
    actif = (i + choix.length + 1) % (choix.length + 1); if (actif === choix.length) actif = -1;
    $$('li', liste).forEach((li, k) => li.setAttribute('aria-selected', String(k === actif)));
    if (actif >= 0) q.setAttribute('aria-activedescendant', 'p' + actif); else q.removeAttribute('aria-activedescendant');
  }
  const historique = (debut) => memoire.lire('fws-histo', []).filter((x) => plat(x).startsWith(debut) && plat(x) !== debut).map((x) => ({ t: x, d: 'Déjà cherché', mots: x }));
  function propositions() {
    const texte = q.value.trim(), p = plat(texte), items = [], m = /^(\S+)\s+(.+)$/.exec(texte);
    if (!texte) return proposer([]);
    if (m) { const debut = plat(m[1]); tous().filter((l) => l.r && debut.length > 2 && plat(l.t).split(' ')[0] === debut).slice(0, 2).forEach((l) => items.push({ t: m[2], d: `Chercher sur ${l.t}`, url: remplir(l.r, m[2]), mots: m[2] })); }
    if (p.length > 1) tous().filter((l) => plat(l.t).startsWith(p)).slice(0, 3).forEach((l) => items.push({ t: l.t, d: 'Ouvrir le site', url: l.u, direct: true }));
    items.push(...historique(p).slice(0, 3));
    proposer(items);
    clearTimeout(minuteurFrappe); const n = ++demande;
    // DuckDuckGo n'accepte pas l'appel d'une page web : extension seulement, avec l'autorisation donnée en cochant la case
    const sources = [EXT && reg.ddg && 'https://duckduckgo.com/ac/?type=list&kl=fr-fr&q=', reg.wiki && 'https://fr.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=5&search='].filter(Boolean);
    if (!sources.length || p.length < 3 || RE_ADRESSE.test(texte) || comprendre(texte).l) return;
    minuteurFrappe = setTimeout(() => sources.forEach(async (u) => {
      try {
        const mots = (await (await fetch(u + encodeURIComponent(texte), { credentials: 'omit' })).json())[1] || [];
        if (n !== demande || actif >= 0) return;
        const vus = new Set([p, ...items.map((x) => plat(x.t))]), plus = mots.filter((x) => typeof x === 'string' && !vus.has(plat(x)) && vus.add(plat(x))).slice(0, sources.length > 1 ? 4 : 6);
        if (plus.length) { items.push(...plus.map((x) => ({ t: x, d: 'Chercher', mots: x }))); proposer(items); } // à la suite : rien ne bouge sous la souris
      } catch { /* hors ligne ou autorisation retirée : les propositions locales suffisent */ }
    }), 160);
  }
  function suivre(x) { if (!x.direct) retenir(x.mots || q.value.trim()); proposer([]); partir(x.url || comprendre(x.mots).url); }

  q.addEventListener('input', () => { const t = q.value.trim(); $('#vider').hidden = !q.value; $('#indice').textContent = comprendre(t).dit; marquer(); propositions(); });
  q.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!choix.length && !q.value.trim()) proposer(historique('').slice(0, 8));
      if (choix.length) { e.preventDefault(); pointer(actif + (e.key === 'ArrowDown' ? 1 : -1)); } else if (e.key === 'ArrowDown') { e.preventDefault(); const v = liensVus(); (v.find((a) => a.classList.contains('pareil')) || v[0])?.focus(); }
    } else if (e.key === 'Enter' && actif >= 0) { e.preventDefault(); suivre(choix[actif]); } else if (e.key === 'Escape') { if (choix.length) proposer([]); else if (q.value) vider(); } else if (e.key === 'Tab' && !e.shiftKey && placeSuivante(q.selectionEnd)) e.preventDefault();
  });
  q.addEventListener('blur', () => proposer([])); q.addEventListener('focus', () => marquer());
  liste.addEventListener('pointerdown', (e) => { e.preventDefault(); const li = e.target.closest('li'); if (li) suivre(choix[[...liste.children].indexOf(li)]); });
  $('#chercher').addEventListener('submit', (e) => {
    e.preventDefault(); const texte = q.value.trim().replace(/[{}]/g, ''); if (!texte) { q.focus(); return; }
    const x = comprendre(texte); suivre({ ...x, mots: texte });
  });
  function vider() { q.value = ''; q.dispatchEvent(new Event('input')); q.focus(); }
  $('#vider').onclick = vider;

  // Recherche avancée : un modèle dans le champ, Tab passe d'un mot à remplacer au suivant
  const OPERATEURS = [['Sur un seul site', 'site:{exemple.fr} {mots}'], ['Expression exacte', '"{mots exacts}"'], ['Un type de fichier', 'filetype:{pdf} {mots}'], ['Mot dans le titre', 'intitle:{mot}'], ["Mot dans l'adresse", 'inurl:{mot}'], ['Sans un mot', '{mots} -{mot à écarter}'], ["L'un ou l'autre", '{mot} OR {autre mot}'], ['Depuis une date', '{mots} after:{2026-01-01}'], ['Entre deux nombres', '{vélo} {200}..{400} €'], ['Définition', 'définition {mot}'], ['Conversion', '{100} {euros} en {dollars}'], ['Météo', 'météo {ville}'], ["Heure d'une ville", 'heure {ville}'], ['Traduire', 'traduire {mots} en {anglais}'], ['Itinéraire', 'itinéraire {départ} {arrivée}']];
  $('#operateurs ul').innerHTML = OPERATEURS.map(([t, m], i) => `<li><button type="button" data-op="${i}"><span>${esc(t)}</span><code>${esc(m.replace(/[{}]/g, ''))}</code></button></li>`).join('');
  $('#operateurs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-op]'); if (!b) return;
    const deja = q.value.trim(); let m = OPERATEURS[b.dataset.op][1];
    if (deja && !/[{}]/.test(deja)) m = m.replace(/\{(mots?|mots exacts)\}/, () => deja);
    $('#operateurs').hidePopover(); q.focus(); q.value = m; q.dispatchEvent(new Event('input')); proposer([]);
    if (!placeSuivante(0)) q.setSelectionRange(m.length, m.length);
  });
  function placeSuivante(depuis) {
    const m = /\{[^}]*\}/g; m.lastIndex = depuis; const x = m.exec(q.value) || /\{[^}]*\}/.exec(q.value); if (!x) return false;
    // les accolades partent, le mot reste sélectionné : la frappe le remplace
    q.value = q.value.slice(0, x.index) + x[0].slice(1, -1) + q.value.slice(x.index + x[0].length);
    q.setSelectionRange(x.index, x.index + x[0].length - 2); return true;
  }

  // ---------------------------------------------------------------- clavier dans la grille
  const liensVus = () => $$('.carte li a').filter((a) => a.offsetParent);
  function voisin(a, touche) {
    const r = a.getBoundingClientRect(), x = r.left + Math.min(r.width, 60) / 2, y = r.top + r.height / 2; let mieux, d = Infinity;
    for (const b of liensVus()) {
      if (b === a) continue; const s = b.getBoundingClientRect(), dx = s.left + Math.min(s.width, 60) / 2 - x, dy = s.top + s.height / 2 - y;
      const ok = { ArrowUp: dy < -4, ArrowDown: dy > 4, ArrowLeft: dx < -4 && Math.abs(dy) < 40, ArrowRight: dx > 4 && Math.abs(dy) < 40 }[touche]; if (!ok) continue;
      const n = /Up|Down/.test(touche) ? Math.abs(dy) + Math.abs(dx) * 4 : Math.abs(dx) + Math.abs(dy) * 4; if (n < d) { d = n; mieux = b; }
    }
    return mieux;
  }
  $('#page').addEventListener('keydown', (e) => {
    const m = e.altKey && !e.ctrlKey && !e.metaKey && e.target.closest?.('.carte [data-agir="modifier"]'), pas = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (m && pas) { e.preventDefault(); deplacerCarte(m.closest('.carte').dataset.id, pas); return; }
    const a = e.target.closest?.('.carte li a'); if (!a || e.ctrlKey || e.metaKey) return;
    if (e.altKey) { const sens = { ArrowUp: 'monter', ArrowDown: 'descendre', Home: 'premier', End: 'dernier', ArrowLeft: 'avant', ArrowRight: 'apres' }[e.key]; if (sens) { e.preventDefault(); deplacer(...place(a), sens); } return; }
    if (/^Arrow/.test(e.key)) { e.preventDefault(); const v = voisin(a, e.key); if (v) v.focus(); else if (e.key === 'ArrowUp') q.focus(); }
  });
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const champ = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (e.key === '/' && !champ) { e.preventDefault(); q.focus(); q.select(); }
    // Hors d'un champ, une lettre allume tous les sites qui commencent ainsi et va au premier ; la même lettre passe au suivant
    if (!champ && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && /^[\p{L}\p{N}]$/u.test(e.key) && !$('[popover]:popover-open:not(#guide)')) {
      marquer(e.key); const t = liensVus(), i = t.indexOf(document.activeElement);
      [...t.slice(i + 1), ...t.slice(0, i + 1)].find((b) => b.classList.contains('pareil'))?.focus();
    }
    if (e.key === 'Escape' && !champ) { if (html.dataset.organiser === '1') organiser(false); q.focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && passe.length && (!champ || (document.activeElement === q && !q.value))) { e.preventDefault(); annuler(); }
  });

  // ---------------------------------------------------------------- ranger les liens
  const place = (a) => { const c = a.closest('.carte'); return [c.dataset.id, [...a.closest('ul').children].indexOf(a.parentNode)]; };
  function montrer(id, i) { const a = $(`.carte[data-id="${CSS.escape(id)}"] li:nth-child(${i + 1}) a`); a?.focus({ preventScroll: true }); a?.scrollIntoView({ block: 'nearest' }); return a; }
  /** Déplace un lien. `ou` : premier, monter, descendre, dernier, avant et apres (carte voisine), ou { id, i }. Rend sa nouvelle place. */
  function deplacer(id, i, ou, garderFocus = true) {
    const c = trouver(id), l = c?.l[i]; if (!l) return null;
    let but = c, j = i; const n = c.l.length;
    if (typeof ou === 'object') { but = trouver(ou.id); j = ou.i; if (but === c && j > i) j--; } else if (ou === 'premier') j = 0; else if (ou === 'dernier') j = n - 1; else if (ou === 'monter') j = Math.max(0, i - 1); else if (ou === 'descendre') j = Math.min(n - 1, i + 1); else { const rang = visibles().filter((x) => !reg.cachees.includes(x.id)).sort((a, b) => (a.z === b.z ? 0 : a.z === 'haut' ? -1 : 1)), k = rang.indexOf(c) + (ou === 'avant' ? -1 : 1); if (!rang[k]) return null; but = rang[k]; j = Math.min(i, but.l.length); }
    if (but === c && j === i) return { id, i };
    j = Math.min(j, but === c ? n - 1 : but.l.length);
    changer(but === c ? `${l.t} : place ${j + 1} sur ${n} dans ${c.n}.` : `${l.t} est maintenant dans ${nommer(but)}.`, () => { c.l.splice(i, 1); but.l.splice(j, 0, l); });
    if (garderFocus) montrer(but.id, j);
    return { id: but.id, i: j };
  }

  /** Déplace une carte d'une place parmi celles qui se voient ; au bout d'une zone, elle passe dans l'autre. */
  function deplacerCarte(id, sens) {
    const c = trouver(id), vues = ['haut', 'bas'].flatMap((z) => visibles().filter((x) => x.z === z && !reg.cachees.includes(x.id))), v = vues[vues.indexOf(c) + sens], autre = sens < 0 ? 'haut' : 'bas';
    if (!v && c.z === autre) return;
    changer(`Carte ${c.n} déplacée.`, () => {
      const passe = !v || v.z !== c.z; if (passe) c.z = autre;
      if (v) { cartes.splice(cartes.indexOf(c), 1); cartes.splice(cartes.indexOf(v) + ((sens > 0) !== passe ? 1 : 0), 0, c); }
    });
    $(`.carte[data-id="${CSS.escape(id)}"] [data-agir="modifier"]`)?.focus();
  }

  const menu = $('#menu'); let vise = null;
  function menuLien(a) {
    const [id, i] = place(a), c = trouver(id), l = c.l[i]; vise = { id, i };
    const b = (agir, nom, icone, off) => `<button type="button" data-m="${agir}"${off ? ' disabled' : ''}><svg aria-hidden="true"><use href="#i-${icone}"/></svg>${nom}</button>`;
    menu.innerHTML = `<p>${esc(l.t)}</p>${b('premier', 'En premier', 'premier', !i)}${b('monter', 'Plus haut', 'monter', !i)}${b('descendre', 'Plus bas', 'descendre', i === c.l.length - 1)}${b('dernier', 'En dernier', 'dernier', i === c.l.length - 1)}`
      + `<label for="m-carte">Vers une autre carte</label><select id="m-carte">${[...visibles(), ...cartes.filter((x) => !ici(x))].map((x) => `<option value="${esc(x.id)}"${x === c ? ' selected' : ''}>${esc(nommer(x))}</option>`).join('')}</select>${b('supprimer', 'Supprimer le lien', 'oter')}`;
    for (const x of $$('.carte a.vise')) x.classList.remove('vise'); a.classList.add('vise');
    if (!menu.matches(':popover-open')) menu.showPopover();
    const r = a.getBoundingClientRect(), m = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - m.width - 8)) + 'px';
    menu.style.top = (r.bottom + m.height + 12 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - m.height - 6)) + 'px';
  }
  menu.addEventListener('toggle', (e) => {
    if (e.newState !== 'closed') return;
    const a = $('.carte a.vise'); if (a && (document.activeElement === document.body || menu.contains(document.activeElement))) a.focus({ preventScroll: true }); // la carte redessinée : le clavier retrouve son lien
    for (const x of $$('.carte a.vise')) x.classList.remove('vise');
  });
  function suite(p, agir) { if (!p) return; const a = montrer(p.id, p.i); if (!a?.offsetParent) menu.hidePopover(); else { menuLien(a); ($(`[data-m="${agir}"]:not(:disabled)`, menu) || $('button:not(:disabled)', menu))?.focus(); } }
  menu.addEventListener('click', (e) => {
    const agir = e.target.closest('[data-m]')?.dataset.m; if (!agir || !vise) return; const { id, i } = vise;
    if (agir === 'supprimer') { const c = trouver(id), l = c.l[i]; menu.hidePopover(); changer(`${l.t} supprimé de ${c.n}.`, () => c.l.splice(i, 1)); montrer(id, Math.min(i, c.l.length - 1)); } else suite(deplacer(id, i, agir, false), agir);
  });
  menu.addEventListener('change', (e) => { if (e.target.id === 'm-carte') suite(deplacer(vise.id, vise.i, { id: e.target.value, i: 1e6 }, false), 'premier'); });

  function organiser(oui) {
    html.dataset.organiser = oui ? '1' : '';
    $('[data-agir="organiser"]').setAttribute('aria-pressed', String(oui)); $('[data-agir="organiser"]').textContent = oui ? 'Terminer' : 'Organiser';
    for (const t of $$('.carte .tete')) t.draggable = oui;
    for (const z of Object.values(zones)) {
      $$('.nouvelle', z).forEach((b) => b.remove());
      if (oui) z.insertAdjacentHTML('beforeend', '<button type="button" class="nouvelle" data-agir="nouvelle">Nouvelle carte</button>');
    }
    // À droite, là où un widget arrive
    $('#bord-droite > .nouvelle')?.remove(); if (oui) $('#bord-droite').insertAdjacentHTML('beforeend', '<button type="button" class="nouvelle" data-agir="widgets">Nouveau widget</button>');
    ranger(); document.dispatchEvent(new CustomEvent('fws-organiser', { detail: oui }));
  }

  // ---------------------------------------------------------------- glisser : liens, cartes, et tout lien venu d'ailleurs
  const repere = $('#repere'); let tire = null, cible = null;
  function tracer(x, y, l, h) { repere.hidden = false; repere.style.cssText = `left:${x}px;top:${y}px;width:${l}px;height:${h}px`; }
  function lacher() { repere.hidden = true; cible = null; }
  function viserLien(ul, x, y) {
    const lis = [...ul.children], enLigne = getComputedStyle(ul).display !== 'block', r = lis.map((li) => li.getBoundingClientRect());
    let i = r.findIndex((s) => (enLigne ? y < s.top || (y <= s.bottom && x < s.left + s.width / 2) : y < s.top + s.height / 2)); if (i < 0) i = lis.length;
    const p = r[i], d = r.at(-1), u = ul.getBoundingClientRect();
    if (enLigne) { const s = p || d; tracer((p ? s.left : s?.right ?? u.left) - 2, (s ?? u).top, 3, s?.height ?? 24); } else tracer(u.left, (p ? p.top : d?.bottom ?? u.top) - 2, u.width, 3);
    return i;
  }
  $('#page').addEventListener('dragstart', (e) => {
    const a = e.target.closest?.('.carte li a'), t = e.target.closest?.('.carte .tete[draggable="true"]');
    if (a) { const l = lienDe(a), [id, i] = place(a); a.href = l.u; tire = { sorte: 'lien', id, i }; e.dataTransfer.setData('text/uri-list', l.u); e.dataTransfer.setData('text/plain', `${l.u} ${l.t}`); e.dataTransfer.effectAllowed = 'copyMove'; a.classList.add('tire'); } else if (t) { const c = t.closest('.carte'); tire = { sorte: 'carte', id: c.dataset.id }; e.dataTransfer.setData('text/plain', trouver(c.dataset.id).n); e.dataTransfer.effectAllowed = 'move'; c.classList.add('tire'); }
  });
  $('#page').addEventListener('dragover', (e) => {
    if (e.target.closest('#chercher') || e.dataTransfer.types.includes('application/x-fws-widget')) return;
    const c = e.target.closest('.carte'), z = e.target.closest('.zone'); if (!z) { lacher(); return; }
    e.preventDefault(); e.dataTransfer.dropEffect = tire ? 'move' : 'copy';
    if (tire?.sorte === 'carte') {
      if (!c || c.dataset.id === tire.id) { lacher(); return; }
      const r = c.getBoundingClientRect(), enPile = r.width > (z.clientWidth || $('#page').clientWidth) * 0.7, apres = enPile ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
      cible = { id: c.dataset.id, apres }; if (enPile) tracer(r.left, (apres ? r.bottom : r.top) - 2, r.width, 4); else tracer((apres ? r.right : r.left) - 2, r.top, 4, r.height);
    } else if (c) cible = { id: c.dataset.id, i: viserLien($('ul', c), e.clientX, e.clientY) }; else lacher();
  });
  $('#page').addEventListener('drop', async (e) => {
    const b = cible; if (!e.target.closest('.zone')) return; e.preventDefault(); lacher(); if (!b) return;
    if (tire?.sorte === 'lien') deplacer(tire.id, tire.i, b, false); else if (tire?.sorte === 'carte') {
      const c = trouver(tire.id), v = trouver(b.id);
      changer(`Carte ${c.n} déplacée.`, () => { cartes.splice(cartes.indexOf(c), 1); c.z = v.z; cartes.splice(cartes.indexOf(v) + (b.apres ? 1 : 0), 0, c); });
    } else ajouterA(b.id, await depuisTransfert(e.dataTransfer), b.i);
  });
  addEventListener('dragend', () => { tire = null; lacher(); $$('.tire').forEach((x) => x.classList.remove('tire')); });

  /** Collage ou dépôt : on garde la lecture qui a trouvé le plus de liens et de titres (HTML de la page copiée, ou texte). */
  async function depuisTransfert(dt) {
    if (dt.files?.length) return Extraire.lire(await dt.files[0].text());
    const essais = ['text/html', 'text/x-moz-url', 'text/plain', 'text/uri-list'].map((t) => dt.getData(t)).filter(Boolean).map((x) => Extraire.lire(x));
    const note = (r) => r.liens.length * 2 + r.liens.filter((l) => l.t).length;
    return essais.sort((a, b) => note(b) - note(a))[0] || { liens: [], ecartes: 0 };
  }
  function fusion(l, neufs, i = l.length) {
    const deja = new Set(l.map((x) => Extraire.cle(x.u))), plus = neufs.filter((x) => !deja.has(Extraire.cle(x.u)));
    l.splice(i, 0, ...plus); return plus.length;
  }
  function ajouterA(id, trouve, i) {
    if (!trouve.liens.length) { avis('Aucun lien trouvé dans ce que vous avez déposé.'); return; }
    const c = trouver(id), neufs = Extraire.completer(trouve.liens, CONNUS), deja = new Set(c.l.map((x) => Extraire.cle(x.u))), n = neufs.filter((x) => !deja.has(Extraire.cle(x.u))).length;
    if (!n) { avis(`Déjà dans la carte ${c.n}.`); return; }
    changer(`${n > 1 ? `${n} liens ajoutés` : 'Lien ajouté'} à ${c.n}, ${Commun.dire(c.p)}.`, () => fusion(c.l, neufs, i));
  }

  // ---------------------------------------------------------------- éditeur de carte
  const ed = $('#editeur'), edT = $('#ed-texte'), edL = $('#ed-liste'), edR = $('#ed-rech');
  let edition = null, minuteurEd;
  const lireEd = () => {
    const r = Extraire.lire(edT.value, edition.lignes);
    // recherches masquées : on les reprend de la carte puis de la liste connue ; montrées : le texte fait foi
    return { ...r, liens: Extraire.completer(r.liens, edR.checked ? [] : [...edition.liens, ...CONNUS], !edR.checked).map((l, i) => ({ ...l, g: r.liens[i].g })) };
  };
  function ouvrirEditeur({ id = null, texte = '', ajout = false, brouillon = null }) {
    const c = trouver(id);
    edition = brouillon || { id, ajout, liens: copie(c?.l || []), depuis: copie(c?.l || []), lignes: copie(c?.l || []), depart: '' }; // liens : pour compléter ; lignes : celles du texte, reprises mot pour mot
    edR.checked = brouillon?.rech ?? false;
    const nouveau = !c && !edition.ajout;
    $('#ed-titre').textContent = edition.ajout ? 'Ajouter des liens' : nouveau ? 'Nouvelle carte' : `Modifier la carte ${c.n}`;
    $('#ed-p-nom').hidden = false; $('#ed-p-dest').hidden = !edition.ajout; $('#ed-nom').placeholder = edition.ajout ? 'Mes liens' : '';
    $('#ed-nom').value = brouillon?.nom ?? c?.n ?? ''; $('#ed-page').disabled = false; $('#ed-page').value = brouillon?.page ?? c?.z ?? (edition.ajout ? 'bas' : 'haut');
    $('#ed-couleur').disabled = false; $('#ed-couleur').value = brouillon?.couleur ?? c?.p ?? 'toutes';
    $('[data-ed="supprimer"]').hidden = !c || edition.ajout; $('[data-ed="origine"]').hidden = !FWS_DEFAUT.some((x) => x.id === edition.id);
    edT.value = brouillon?.texte ?? (texte || Extraire.enTexte(edition.liens));
    edition.depart = brouillon?.depart ?? $('#ed-nom').value + '\n' + $('#ed-page').value + $('#ed-couleur').value + '\n' + (texte ? '' : edT.value);
    ed.returnValue = ''; ed.showModal(); destinations(); apercu();
    if (nouveau) $('#ed-nom').focus(); else { edT.focus(); edT.setSelectionRange(edT.value.length, edT.value.length); edT.scrollTop = texte || edition.ajout ? edT.scrollHeight : 0; }
  }
  function destinations(dossiers = 0) {
    if (!edition.ajout) return; const s = $('#ed-dest'), garde = s.value;
    s.innerHTML = (dossiers > 1 ? `<option value="+">Une carte par dossier trouvé (${dossiers})</option>` : '') + '<option value="">Une nouvelle carte</option>' + ['toutes', reg.couleur].map((p) => { const l = visibles().filter((c) => c.p === p); return l.length ? `<optgroup label="${p === 'toutes' ? 'Sur les trois pages' : `Page ${p} seulement`}">${l.map((c) => `<option value="${esc(c.id)}">${esc(c.n)}</option>`).join('')}</optgroup>` : ''; }).join('');
    if ([...s.options].some((o) => o.value === garde)) s.value = garde; if (dossiers > 1 && !edition.dossiersVus) { edition.dossiersVus = true; s.value = '+'; }
    pageDest();
  }
  /** Une carte neuve prend le nom, l'emplacement et la page choisis ; une carte existante garde les siens, montrés sans pouvoir les changer ici. */
  function pageDest() {
    const c = trouver($('#ed-dest').value), s = $('#ed-couleur'), z = $('#ed-page');
    if (c) { if (!s.disabled) { edition.pageNeuve = s.value; edition.zoneNeuve = z.value; } s.value = c.p; z.value = c.z; } else if (s.disabled) { s.value = edition.pageNeuve; z.value = edition.zoneNeuve; }
    s.disabled = z.disabled = Boolean(c); $('#ed-p-nom').hidden = Boolean($('#ed-dest').value); // une carte par dossier : chacune a le nom du dossier
  }
  $('#ed-dest').addEventListener('change', pageDest);
  function apercu() {
    const r = lireEd(), n = r.liens.length; edition.apercu = r.liens; destinations(new Set(r.liens.map((l) => l.g).filter(Boolean)).size);
    $('#ed-bilan').textContent = !edT.value.trim() ? 'Les liens trouvés s\'affichent ici.' : !n ? 'Aucune adresse trouvée pour l\'instant.' : `${n} lien${n > 1 ? 's' : ''}${r.format === 'texte' ? '' : `, lu${n > 1 ? 's' : ''} en ${r.format}`}${r.ecartes ? `, ${r.ecartes} doublon${r.ecartes > 1 ? 's' : ''} écarté${r.ecartes > 1 ? 's' : ''}` : ''}`;
    const b = (agir, nom, l, off) => `<button type="button" data-l="${agir}" title="${nom}" aria-label="${nom} : ${esc(l.t)}"${off ? ' disabled' : ''}><svg aria-hidden="true"><use href="#i-${agir}"/></svg></button>`;
    edL.innerHTML = r.liens.map((l, i) => `<li draggable="true"><svg class="prise" aria-hidden="true"><use href="#i-prise"/></svg><span class="quoi"><b>${esc(l.t)}</b><small>${esc(Rendu.site(l.u))}${l.r ? ', avec recherche' : ''}</small></span>${b('premier', 'En premier', l, !i)}${b('monter', 'Plus haut', l, !i)}${b('descendre', 'Plus bas', l, i === n - 1)}${b('dernier', 'En dernier', l, i === n - 1)}${b('oter', 'Retirer', l)}</li>`).join('');
  }
  const ecrireEd = (liens) => { edition.liens = [...liens, ...edition.liens]; edition.lignes = copie(liens); edT.value = Extraire.enTexte(liens, edR.checked); apercu(); };
  edT.addEventListener('input', () => { clearTimeout(minuteurEd); minuteurEd = setTimeout(apercu, 120); });
  function inserer(trouve) {
    // Le collage devient tout de suite des lignes propres ; insertText garde l'annulation du navigateur (Ctrl+Z)
    const liens = Extraire.completer(trouve.liens, CONNUS); edition.liens.push(...liens); edition.lignes.push(...liens.map((l) => ({ ...l, neuf: true })));
    const groupes = edition.ajout && new Set(trouve.liens.map((l) => l.g).filter(Boolean)).size > 1; let g = null;
    const texte = groupes ? trouve.liens.map((l, i) => { const t = l.g !== g ? `\n# ${l.g || 'Autres liens'}\n` : ''; g = l.g; return t + Extraire.enTexte([liens[i]], edR.checked); }).join('\n').trim() : Extraire.enTexte(liens, edR.checked);
    const a = edT.value.slice(0, edT.selectionStart), z = edT.value.slice(edT.selectionEnd);
    edT.focus(); document.execCommand('insertText', false, (a && !a.endsWith('\n') ? '\n' : '') + texte + (z && !z.startsWith('\n') ? '\n' : ''));
    apercu();
  }
  edT.addEventListener('paste', (e) => {
    const dt = e.clipboardData, brut = dt.getData('text/plain').trim();
    const essais = [dt.getData('text/html'), brut].filter(Boolean).map((x) => Extraire.lire(x)).sort((a, b) => b.liens.length - a.liens.length || b.liens.filter((l) => l.t).length - a.liens.filter((l) => l.t).length);
    const r = essais[0]; if (!r?.liens.length) return;
    // une adresse collée au milieu d'une ligne : on laisse faire
    if (r.liens.length === 1 && Extraire.adresse(brut) && edT.value.slice(edT.value.lastIndexOf('\n', edT.selectionStart - 1) + 1, edT.selectionStart).trim()) return;
    e.preventDefault(); inserer(r);
  });
  edT.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  edT.addEventListener('drop', async (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); fichierLu(await e.dataTransfer.files[0].text()); });
  function fichierLu(texte) { const r = Extraire.lire(texte); if (r.liens.length) inserer(r); else $('#ed-bilan').textContent = 'Aucun lien trouvé dans ce fichier.'; }
  edR.addEventListener('change', () => { const c = !edR.checked; const l = Extraire.completer(Extraire.lire(edT.value, edition.lignes).liens, c ? [] : [...edition.liens, ...CONNUS], !c); edition.liens = [...l, ...edition.liens]; edition.lignes = copie(l); edT.value = Extraire.enTexte(l, edR.checked); apercu(); });

  const rangerEd = (i, agir) => {
    const l = edition.apercu, x = l[i], j = { premier: 0, monter: i - 1, descendre: i + 1, dernier: l.length - 1 }[agir];
    if (agir === 'oter') l.splice(i, 1); else { l.splice(i, 1); l.splice(j, 0, x); }
    ecrireEd(l); return j ?? Math.min(i, l.length - 1);
  };
  edL.addEventListener('click', (e) => {
    const b = e.target.closest('[data-l]'); if (!b) return; const agir = b.dataset.l, j = rangerEd([...edL.children].indexOf(b.closest('li')), agir), li = edL.children[j];
    if (li) { li.classList.add('bouge'); li.scrollIntoView({ block: 'nearest' }); ($(`[data-l="${agir}"]:not(:disabled)`, li) || $('button:not(:disabled)', li)).focus({ preventScroll: true }); }
  });
  let rang = -1;
  edL.addEventListener('dragstart', (e) => { rang = [...edL.children].indexOf(e.target.closest('li')); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ' '); });
  edL.addEventListener('dragover', (e) => { if (rang < 0) return; e.preventDefault(); const lis = [...edL.children]; let i = lis.findIndex((li) => { const r = li.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }); if (i < 0) i = lis.length; lis.forEach((li, k) => { li.classList.toggle('ici', k === i); li.classList.toggle('fin', i === lis.length && k === i - 1); }); edL.dataset.i = i; });
  edL.addEventListener('drop', (e) => { if (rang < 0) return; e.preventDefault(); const l = edition.apercu, [x] = l.splice(rang, 1); let i = Number(edL.dataset.i); if (i > rang) i--; l.splice(i, 0, x); ecrireEd(l); rang = -1; });
  edL.addEventListener('dragend', () => { rang = -1; $$('li', edL).forEach((li) => li.classList.remove('ici', 'fin')); });

  ed.addEventListener('click', (e) => {
    const agir = e.target.closest('[data-ed]')?.dataset.ed; if (!agir) return;
    if (agir === 'az') ecrireEd([...lireEd().liens].sort((a, b) => a.t.localeCompare(b.t, 'fr', { sensitivity: 'base', numeric: true })));
    if (agir === 'origine') { const c = FWS_DEFAUT.find((x) => x.id === edition.id); $('#ed-nom').value = c.n; edition.liens = []; ecrireEd(copie(c.l)); }
    if (agir === 'fichier') choisirFichier(fichierLu);
    if (agir === 'supprimer') { const c = trouver(edition.id); ed.returnValue = 'fait'; ed.close('fait'); supprimerCarte(c.id); }
  });
  $('form', ed).addEventListener('submit', (e) => {
    clearTimeout(minuteurEd); const { liens } = lireEd();
    if (edT.value.trim() && !liens.length) { e.preventDefault(); $('#ed-bilan').textContent = 'Aucune adresse trouvée : rien à enregistrer.'; edT.focus(); return; }
    if (edition.ajout) {
      if (!liens.length) { e.preventDefault(); edT.focus(); return; }
      const dest = $('#ed-dest').value, groupes = new Map();
      if (dest === '+') liens.forEach((l) => { const g = l.g || 'Autres liens'; groupes.set(g, [...(groupes.get(g) || []), l]); }); else groupes.set(dest ? null : ($('#ed-nom').value.trim() || liens.find((l) => l.g)?.g || 'Mes liens'), liens);
      let premier = null; const p = $('#ed-couleur').value, z = $('#ed-page').value, s = liens.length > 1 ? 's' : '', ou = groupes.size > 1 ? '' : ` dans ${dest ? trouver(dest)?.n ?? '' : [...groupes.keys()][0].slice(0, 40)}`;
      changer(`${liens.length} lien${s} enregistré${s}${ou}, ${Commun.dire(p)}.`, () => groupes.forEach((l, g) => {
        let c = g === null ? trouver(dest) : cartes.find((x) => x.p === p && plat(x.n) === plat(g.slice(0, 40)));
        if (!c) { c = { id: nouvelId(), n: g.slice(0, 40), z, ...Commun.surPage(p), l: [] }; cartes.push(c); }
        fusion(c.l, l.map(({ u, t, r }) => ({ u, t, r }))); premier ??= c.id;
      }));
      $(`.carte[data-id="${CSS.escape(premier)}"]`)?.scrollIntoView({ block: 'nearest' });
    } else {
      const c = trouver(edition.id), z = $('#ed-page').value, n = $('#ed-nom').value.trim() || c?.n || 'Sans nom', p = $('#ed-couleur').value, l = liens.map(({ u, t, r }) => ({ u, t, r }));
      // un lien arrivé dans la carte pendant ce temps, depuis un autre onglet ou le bouton du navigateur, reste
      const connu = new Set(edition.depuis.map((x) => Extraire.cle(x.u))); if (c) fusion(l, c.l.filter((x) => !connu.has(Extraire.cle(x.u))));
      changer(`Carte ${nommer({ n, p })} enregistrée.`, () => { const x = { n, z, ...Commun.surPage(p), l }; if (c) Object.assign(c, x); else cartes.push({ id: nouvelId(), ...x }); });
    }
  });
  /** Cartes choisies dans « Importer mes favoris » (src/extension/favoris.js) : [{ id ou null, n, l }]. Un seul « Annuler » les retire toutes. */
  function recevoir(groupes) {
    const n = groupes.reduce((t, g) => t + g.l.length, 0), s = n > 1 ? 's' : '', c = groupes.length; let premier = null;
    changer(`${n} lien${s} ajouté${s} dans ${c > 1 ? `${c} cartes` : groupes[0].n}.`, () => groupes.forEach((g) => {
      let x = trouver(g.id);
      if (!x) { x = { id: nouvelId(), n: g.n, z: 'bas', ...Commun.surPage('toutes'), l: [] }; cartes.push(x); }
      fusion(x.l, g.l); premier ??= x.id;
    }));
    $(`.carte[data-id="${CSS.escape(premier)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  const edModifie = () => $('#ed-nom').value + '\n' + $('#ed-page').value + $('#ed-couleur').value + '\n' + edT.value !== edition.depart && !(edition.ajout && !edT.value.trim());
  ed.addEventListener('close', () => {
    const fait = ed.returnValue; ed.returnValue = ''; if (fait || !edModifie()) return;
    const b = { ...edition, nom: $('#ed-nom').value, page: $('#ed-page').disabled ? edition.zoneNeuve : $('#ed-page').value, couleur: $('#ed-couleur').disabled ? edition.pageNeuve : $('#ed-couleur').value, texte: edT.value, rech: edR.checked };
    avis('Changements non enregistrés.', 'Les reprendre', () => ouvrirEditeur({ id: b.id, brouillon: b }));
  });

  // Coller n'importe où dans la page ouvre l'ajout ; dans le champ, seulement une liste d'au moins deux liens
  addEventListener('paste', async (e) => {
    if (document.querySelector('dialog[open]') || (e.target.matches?.('input, textarea, select') && e.target !== q)) return;
    const brut = e.clipboardData.getData('text/plain'), r = await depuisTransfert({ getData: (t) => (t === 'text/plain' ? brut : e.clipboardData.getData(t)) });
    if (r.liens.length < (e.target === q ? 2 : 1)) return;
    if (e.target === q) vider(); ouvrirEditeur({ ajout: true }); inserer(r);
  });

  // ---------------------------------------------------------------- réglages, fichiers
  let fichierPour = null;
  function choisirFichier(f) { fichierPour = f; const x = $('#fichier'); x.value = ''; x.click(); }
  $('#fichier').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) fichierPour(await f.text(), f.name); });
  function telecharger(nom, texte) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

  function regler(cle, valeur) {
    reg[cle] = valeur; memoire.ecrire('fws-reglages', reg); appliquer();
  }
  function appliquer() {
    if (!MOTEURS[reg.moteur]) reg.moteur = EXT?.reglages.moteur || 'Google';
    window.FWSPoser(reg); masquer(); marquer(); // les sites allumés sont ceux de la page affichée
    $$('[data-couleur-choix]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.couleurChoix === reg.couleur)));
    if (!q.value) $('#indice').textContent = comprendre('').dit;
    document.dispatchEvent(new Event('fws-theme'));
  }
  /** Bleue, blanche ou rouge : les trois jeux sont déjà dans la page, seul l'affichage change. */
  function changerCouleur(c) { if (c === reg.couleur) return; if (menu.matches(':popover-open')) menu.hidePopover(); regler('couleur', c); }
  $('#couleurs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) changerCouleur(b.dataset.couleurChoix); });
  addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open]')) return;
    const c = { b: 'bleue', w: 'blanche', r: 'rouge' }[/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.slice(3).toLowerCase()]; // Mac : Option change la lettre
    if (c) { e.preventDefault(); changerCouleur(c); }
  });
  const ouvrirReglages = () => { if (!APERCU) location.assign('reglages.html'); };
  /** Demandes venues de la page des réglages : index.html?saisie#modifier=ia, #ajouter, #arrivee, #widgets=w0, #exemple=hello-world, #aide. */
  function consigne() {
    const [quoi, id] = decodeURIComponent(location.hash.slice(1)).split('='); if (!quoi) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (ed.open && edModifie()) { avis("Enregistrez ou fermez d'abord la carte ouverte."); return; }
    $$('dialog[open]').forEach((d) => d.close());
    if (quoi === 'modifier' && trouver(id)) ouvrirEditeur({ id });
    if (quoi === 'ajouter') ouvrirEditeur({ ajout: true });
    if (quoi === 'arrivee') { const texte = sessionStorage.getItem('fws-arrivee'); sessionStorage.removeItem('fws-arrivee'); if (texte) { ouvrirEditeur({ ajout: true }); fichierLu(texte); } }
    const geste = { widgets: 'ouvrir', exemple: 'partir' }[quoi];
    if (geste) { if (window.FWSWidgets) window.FWSWidgets[geste](id); else addEventListener('load', () => window.FWSWidgets?.[geste](id), { once: true }); }
    if (quoi === 'aide') ouvrirAide();
  }

  const AIDE = [['/', 'Revenir au champ de recherche'], ['Alt + B, W, R', 'Page bleue, blanche (« white »), rouge'], ['Flèches', 'Passer d\'un lien à l\'autre'], ['Une lettre', 'Allumer tous les sites qui commencent ainsi'], ['Alt + haut, bas', 'Monter ou descendre le lien'], ['Alt + Début, Fin', 'Le mettre en premier, en dernier'], ['Alt + gauche, droite', 'L\'envoyer dans la carte voisine'], ['Alt + flèches, sur « Modifier »', 'Déplacer la carte'], ['Ctrl + Z', 'Annuler le dernier changement'], ['Ctrl + V', 'Coller des liens, n\'importe où dans la page'], ['Glisser', 'Déplacer un lien, ou en déposer un depuis un autre onglet'], ['Glisser le titre d\'une fenêtre', 'La déplacer, pour voir la page derrière']];
  function ouvrirAide() {
    $('#ai-liste').innerHTML = AIDE.map(([k, t]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(t)}</dd>`).join('');
    $('#ai-alias').innerHTML = Object.entries(ALIAS).map(([k, t]) => `<li><kbd>${k}</kbd> ${esc(t)}</li>`).join(''); $('#aide').showModal();
  }

  /** Prise en main (guide.js), chargée seulement quand elle sert. fws-guide : [étape, ouvertures], ou 0 une fois finie ; ignorée trois fois, elle ne revient plus. */
  function guide(etape = 1) {
    if (window.FWSGuide) { window.FWSGuide(etape); return; }
    const s = document.createElement('script'); s.src = 'guide.js'; s.onload = () => window.FWSGuide(etape); document.body.append(s);
  }
  async function premierLancement() {
    // La page repart, ou reprend sa copie de sauvegarde. Firefox laisse parfois la première lecture sans réponse : le guide ne l'attend que 3 s
    if (APERCU || EXT?.repart || await Promise.race([EXT?.prete, new Promise((r) => setTimeout(r, 3000))])) return;
    const [etape, vues = 0] = [].concat(memoire.lire('fws-guide', NEUF ? 1 : 0));
    if (etape > 0 && vues < 3 && !$('dialog[open]')) { memoire.ecrire('fws-guide', [etape, vues + 1]); guide(etape); }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fermer !== undefined) b.closest('dialog').close(); else if (b.dataset.agir) ({ ajouter: () => ouvrirEditeur({ ajout: true }), nouvelle: () => { ouvrirEditeur({}); $('#ed-page').value = b.parentNode.id; }, organiser: () => organiser(html.dataset.organiser !== '1'), reglages: ouvrirReglages, aide: ouvrirAide, guide: () => { $('#aide').close(); guide(); }, widgets: () => window.FWSWidgets?.ouvrir() })[b.dataset.agir]?.();
  });
  // Clic à côté d'une fenêtre : elle se ferme (l'éditeur propose de reprendre ce qui n'était pas enregistré). Déplacée, elle reste ouverte : on regarde la page
  for (const d of $$('dialog')) { let hors = false; const dehors = (e) => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }; d.addEventListener('pointerdown', (e) => { hors = dehors(e); }); d.addEventListener('pointerup', (e) => { if (hors && dehors(e) && !d.classList.contains('bougee')) d.close(); }); }
  // Fenêtre déplacée par sa barre de titre : la page se voit derrière. La poignée sert aussi sans glisser : un clic change de côté, les flèches déplacent
  function glisser(d) {
    const tete = $('.d-tete', d), prise = document.createElement('button'), dit = document.createElement('span'); let pris = null, tire = false, cote = 0;
    prise.type = 'button'; prise.className = 'fermer poignee'; prise.title = 'Déplacer la fenêtre : glissez la barre de titre, ou cliquez pour changer de côté';
    prise.setAttribute('aria-label', 'Déplacer la fenêtre : flèches du clavier, ou clic pour changer de côté'); prise.innerHTML = '<svg aria-hidden="true"><use href="#i-prise"/></svg>';
    dit.className = 'cache'; dit.setAttribute('role', 'status'); $('.fermer', tete).before(prise); tete.append(dit);
    const borne = (x, min, max) => Math.max(min, Math.min(x, max)), r = () => d.getBoundingClientRect();
    // Le titre reste à portée, et la fenêtre raccourcit en descendant : « Enregistrer » ne sort jamais de l'écran
    const poser = (x, y) => { const l = d.offsetWidth; d.classList.add('bougee'); d.style.left = borne(x, 160 - l, html.clientWidth - 160) + 'px'; d.style.setProperty('--haut', borne(y, 0, Math.max(0, innerHeight - 200)) + 'px'); };
    const centrer = () => { cote = 0; d.classList.remove('bougee'); d.style.left = ''; d.style.removeProperty('--haut'); };
    tete.addEventListener('pointerdown', (e) => { tire = false; if (e.button || !e.isPrimary || e.target.closest('button:not(.poignee)')) return; const b = r(); pris = { x: e.clientX, y: e.clientY, dx: e.clientX - b.left, dy: e.clientY - b.top }; (e.target.closest('.poignee') || tete).setPointerCapture(e.pointerId); }); // dès l'appui : un geste vif sort de la barre avant le premier mouvement
    tete.addEventListener('pointermove', (e) => {
      if (!pris || !e.isPrimary) return; if (!e.buttons) { pris = null; return; }
      if (!tire) { if (Math.hypot(e.clientX - pris.x, e.clientY - pris.y) < 4) return; tire = true; tete.classList.add('tenue'); }
      poser(e.clientX - pris.dx, e.clientY - pris.dy);
    });
    document.addEventListener('dragstart', (e) => { if (pris) { e.preventDefault(); e.stopPropagation(); } }, true); // un lien passé sous le curseur ne s'attrape pas
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tete.addEventListener(t, () => { pris = null; tete.classList.remove('tenue'); });
    prise.addEventListener('click', (e) => {
      const glissee = tire && e.detail; tire = false; if (glissee) return; // fin d'un glissement, pas un clic
      const libre = html.clientWidth - d.offsetWidth, large = libre > 160, p = (large ? [['à droite', libre - 12], ['à gauche', 12]] : [['en bas', libre / 2]])[cote++];
      if (p) poser(p[1], large ? r().top : innerHeight / 2); else centrer();
      dit.textContent = `Fenêtre ${p ? p[0] : 'au centre'}`;
    });
    prise.addEventListener('keydown', (e) => {
      const v = { ArrowLeft: [-24, 0, 'à gauche'], ArrowRight: [24, 0, 'à droite'], ArrowUp: [0, -24, 'vers le haut'], ArrowDown: [0, 24, 'vers le bas'] }[e.key]; if (!v || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault(); e.stopPropagation(); const b = r(); poser(b.left + v[0], b.top + v[1]); dit.textContent = `Fenêtre déplacée ${v[2]}`;
    });
    addEventListener('resize', () => { if (!d.classList.contains('bougee')) return; if (d.open) { const b = r(); poser(b.left, b.top); } else centrer(); });
  }
  $$('dialog').forEach(glisser);

  // ---------------------------------------------------------------- heure, Foxy
  function heure() {
    const d = new Date(), t = $('#heure time'), jour = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/(^| )\p{L}/gu, (l) => l.toUpperCase());
    const texte = `${jour} ${d.toLocaleTimeString('fr-FR').slice(0, 5)}`; if (t.textContent !== texte) { t.textContent = texte; t.dateTime = d.toISOString(); } // Samedi 2 Janvier 01:05
    setTimeout(heure, 1005 - (Date.now() % 1000)); // chaque seconde, pour être juste dès la sortie de veille
  }
  /** Comme en 2011 : il se tient à une demi-page de la souris, part lentement, un trajet à la fois. Approché, il file ; coincé au bord, il passe de l'autre côté. */
  function foxy() {
    const f = $('#foxy'); let x = innerWidth * 0.8, y = 300, prevu = 0, libre = 0, fuite = 0, but = 0;
    const borner = (v) => Math.round(Math.max(160, Math.min(innerWidth - 160, v)));
    const filer = (v, ms, courbe) => { but = v; libre = performance.now() + ms; f.style.transition = `transform ${Math.round(ms)}ms ${courbe}`; f.style.setProperty('--x', v + 'px'); };
    // Là où des liens montent jusqu'en haut de la page, Foxy se pose à l'endroit libre le plus proche, jamais sous la souris
    let pris = [], lu = -1e4, venu = false;
    const couverts = (v) => pris.filter(([g, d]) => v > g && v < d).length;
    function degager(v, loin = 200) {
      if (performance.now() - lu > 500) {
        lu = performance.now(); const r = f.getBoundingClientRect(), t = document.createRange(); pris = [];
        for (const c of $$('.carte')) if (c.offsetWidth && c.getBoundingClientRect().top < r.bottom) for (const a of c.querySelectorAll('h2, li a')) { t.selectNodeContents(a); const b = t.getBoundingClientRect(); if (b.width && b.top < r.bottom && b.bottom > r.top) pris.push([b.left - 24, b.right + 38]); }
      }
      let mieux = v, note = Infinity;
      for (let e = 0; e < innerWidth && note; e += 6) for (const c of [v - e, v + e]) if (c === borner(c) && Math.abs(c - x) >= loin) { const k = couverts(c); if (k < note) { note = k; mieux = c; } }
      return mieux;
    }
    function vivre() {
      prevu = 0; const r = f.getBoundingClientRect(); if (!r.width) return;
      const c = r.left + r.width / 2, dx = x - c, dy = y - r.top - 50, n = Math.hypot(dx, dy) || 1, t = performance.now(), L = innerWidth;
      f.style.setProperty('--ox', (dx / n * 3.5).toFixed(2) + 'px'); f.style.setProperty('--oy', (dy / n * 3).toFixed(2) + 'px');
      if (sobre.matches) return;
      if (Math.abs(dx) < 150 && y < r.bottom + 60) {
        if (t < fuite) return;
        const saut = Math.max(320, L * 0.3) * (dx > 0 ? -1 : 1), loin = c + saut; fuite = t + 450;
        filer(degager(borner(loin < 160 || loin > L - 160 ? x - saut : loin)), 650, 'cubic-bezier(.2, .7, .3, 1)');
      } else if (t >= libre) {
        const v = degager(borner(x < L / 2 ? x + L / 2 : x - L / 2)), trajet = Math.abs(v - c);
        if ((trajet > 60 || couverts(c) > couverts(v)) && v !== but) filer(v, 1400 + trajet, 'cubic-bezier(.6, .05, .5, 1)');
      }
    }
    const bientot = () => { prevu ||= requestAnimationFrame(vivre); };
    let repos; const reveiller = () => { f.classList.remove('parti'); clearTimeout(repos); repos = setTimeout(() => { if (!sobre.matches) f.classList.add('parti'); }, 11100); }; reveiller();
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !reg.foxy) return; venu = true; reveiller(); x = e.clientX; y = e.clientY; bientot(); }, { passive: true });
    f.addEventListener('transitionend', bientot);
    const replacer = () => { if (!f.offsetWidth) return; lu = -1e4; if (venu) bientot(); else { f.style.transition = 'none'; f.style.setProperty('--x', degager(borner(innerWidth * 0.78), 0) + 'px'); } };
    new ResizeObserver(replacer).observe($('#page')); document.fonts.addEventListener('loadingdone', replacer); // les titres changent de largeur quand leur police arrive
    addEventListener('load', () => { replacer(); setTimeout(() => { if (!venu) replacer(); }, 1000); }); // place revue une fois la page posée
  }

  if (perso) dessiner();
  if (APERCU) { html.dataset.apercu = '1'; const enHaut = () => { if (document.activeElement === q) { q.blur(); scrollTo(0, 0); } }; q.addEventListener('focus', () => setTimeout(enHaut, 0), { once: true }); addEventListener('load', enHaut); document.addEventListener('click', (e) => { if (e.target.closest('a[href]')) { e.preventDefault(); e.stopPropagation(); } }, true); document.addEventListener('submit', (e) => { if (e.target.id === 'chercher') { e.preventDefault(); e.stopPropagation(); } }, true); }
  delete html.dataset.attente;
  // Petite fenêtre ou grandes lettres : la page s'ouvre avec le champ de recherche à l'écran, jamais en dessous
  { let bouge = false; for (const t of ['wheel', 'pointerdown', 'keydown', 'touchstart']) addEventListener(t, () => { bouge = true; }, { once: true, passive: true });
    const situer = () => { const bas = $('#cadre').getBoundingClientRect().bottom + 36 - innerHeight; if (!bouge && !APERCU && !location.hash && bas > 36) scrollBy(0, bas); }; requestAnimationFrame(situer); addEventListener('load', situer); document.fonts.addEventListener('loadingdone', situer); }
  appliquer(); heure(); foxy(); consigne(); addEventListener('hashchange', consigne); Commun.auRetour();
  addEventListener('storage', (e) => {
    if (e.key === 'fws-cartes') { cartes = lireCartes(false); passe.length = 0; dessiner(); } // annuler ici effacerait un lien ajouté ailleurs
    if (e.key === 'fws-reglages') { Object.assign(reg, Commun.REGLAGES, EXT?.reglages, Commun.lireReglages(memoire.lire('fws-reglages', {}))); appliquer(); }
  });
  if (passees) { passe.push({ cartes: passees.avant, perso: true }); avis(passees.n > 1 ? `Vos ${passees.n} cartes personnelles se voient maintenant sur les trois pages.` : 'Votre carte personnelle se voit maintenant sur les trois pages.', 'Annuler', annuler); }
  premierLancement();
  if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => {
    // Nouvelle version reçue : la page se rouvre d'elle-même, sauf si on est en train de s'en servir
    if (navigator.serviceWorker.controller && !APERCU) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!q.value && !scrollY && html.dataset.organiser !== '1' && !document.querySelector('dialog[open], :popover-open')) location.reload(); }, { once: true });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
  return { $, $$, esc, memoire, avis, choisirFichier, telecharger, glisser, html, sobre, cartes: () => cartes, recevoir };
})();
