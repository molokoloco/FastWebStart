/*
 * reglages.js : la page des réglages. Elle écrit dans localStorage ; la page de démarrage, montrée dans un cadre,
 * l'apprend par l'événement « storage » et se redessine toute seule. fws-styles = [{ n: nom, r: réglages d'apparence }].
 */
/* global Extraire, Rendu, Commun, FWS_DEFAUT */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], esc = Rendu.esc;
  const EXT = window.FWS_EXT, { NAV, APPARENCE, MESURES, DENSITES, lireReglages, valides } = Commun, ORIGINE = { ...Commun.REGLAGES, ...EXT?.reglages };
  let panne = false; // un enregistrement a échoué
  const memoire = {
    lire(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); EXT?.garder(); return true; } catch { panne = true; avis('Enregistrement impossible : le stockage du navigateur est plein ou bloqué.'); return false; } },
    oter(k) { try { localStorage.removeItem(k); EXT?.garder(k); } catch { /* rien à ôter */ } },
  };
  let reg = {};
  const relire = () => { reg = { ...ORIGINE, ...lireReglages(memoire.lire('fws-reglages', {})) }; };
  const cartes = () => { const v = memoire.lire('fws-cartes', null); return valides(v) ? Commun.completer(v, FWS_DEFAUT) : FWS_DEFAUT; };
  const styles = () => { const v = memoire.lire('fws-styles', []); return (Array.isArray(v) ? v : []).filter((s) => s && typeof s.n === 'string').map((s) => ({ n: s.n.slice(0, 30), r: { ...apparence(ORIGINE), ...lireReglages(s.r, APPARENCE) } })); };
  const apparence = (r) => Object.fromEntries(APPARENCE.map((k) => [k, r[k]]));

  let minuteur;
  function avis(message, action, f) {
    const b = $('#avis'); clearTimeout(minuteur);
    b.innerHTML = `<span>${esc(message)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`; b.classList.add('vu');
    if (action) $('button', b).onclick = () => { b.classList.remove('vu'); f(); };
    minuteur = setTimeout(() => { b.classList.remove('vu'); b.innerHTML = ''; }, action ? 9000 : 4000);
  }
  /** Fait un changement qu'on peut reprendre : tout ce que la page garde est remis comme avant. */
  function avecRetour(message, f) {
    const cles = () => Object.keys(localStorage).filter((k) => k.startsWith('fws-')), avant = cles().map((k) => [k, localStorage.getItem(k)]);
    const remettre = () => { const neuves = cles().filter((k) => !avant.some(([a]) => a === k)); neuves.forEach((k) => localStorage.removeItem(k)); avant.forEach(([k, v]) => { if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }); EXT?.garder(...neuves); relire(); montrer(); };
    panne = false; f();
    if (panne) { remettre(); return; } // rien n'est fait à moitié : l'avis d'échec reste affiché
    relire(); montrer(); avis(message, 'Annuler', () => { remettre(); avis('Changement annulé.'); });
  }
  function regler(changements) { Object.assign(reg, changements); memoire.ecrire('fws-reglages', reg); montrer(); }

  // ---------------------------------------------------------------- construire les choix
  const NOMS = { colonnes: 'Colonnes', couronne: 'Couronne', cotes: 'Côtés', lignes: 'Lignes' }, FONDS = [['#14213d', 'Marine'], ['#17392f', 'Forêt'], ['#3b1f3f', 'Prune'], ['#5a2a22', 'Brique'], ['#2f3a45', 'Ardoise'], ['#f1e7d6', 'Sable'], ['#e1ebf2', 'Brume']];
  const CASES = { colonnes: 5, couronne: 7, cotes: 6, lignes: 3 }, mini = (m) => { const rang = `<span class="rang">${'<i></i>'.repeat(CASES[m] || 5)}</span>`; return `<span class="mini" data-mise="${m}" aria-hidden="true">${rang}<span class="champ"></span>${rang}</span>`; };
  $('#mises').innerHTML = Object.entries(NOMS).map(([k, n]) => `<label><input type="radio" name="mise" value="${k}">${mini(k)}<b>${n}</b></label>`).join('');
  $('#fonds').innerHTML = `<label title="Dégradé d'origine"><input type="radio" name="fond" value="" aria-label="Dégradé d'origine"><i class="origine"></i></label>` + FONDS.map(([c, n]) => `<label title="${n}"><input type="radio" name="fond" value="${c}" aria-label="${n}"><i style="--c:${c}"></i></label>`).join('') + '<label class="libre"><input type="color" id="fond-libre"> Autre couleur</label>';
  const TITRES = [['ambre', 'Ambre', '#ffbf47'], ['ciel', 'Ciel', '#63cdff'], ['menthe', 'Menthe', '#6fe3b0'], ['corail', 'Corail', '#ff9d85'], ['lilas', 'Lilas', '#cdb4ff']];
  $('#titres').innerHTML = TITRES.map(([v, n, c]) => `<label title="${n}"><input type="radio" name="titre" value="${v}" aria-label="${n}"><i style="--c:${c}"></i></label>`).join('') + '<label title="Comme les liens"><input type="radio" name="titre" value="liens" aria-label="Comme les liens"><i style="--c:var(--texte)"></i></label><label class="libre"><input type="color" id="titre-libre"> Autre couleur</label>';
  const NOMS_D = { tres: 'Très dense', condensee: 'Dense', aeree: 'Aérée', grande: 'Grande' }, NOMS_M = { px: 'Taille des liens', pxTitre: 'Taille des titres', ligne: 'Hauteur des lignes', col: 'Largeur des colonnes', ecart: 'Écart entre les cartes' };
  $('#densites').innerHTML = Object.entries(NOMS_D).map(([k, n]) => `<button type="button" data-densite="${k}">${n}</button>`).join('');
  $('#mesures').innerHTML = Object.entries(NOMS_M).map(([k, n]) => { const [min, max, pas] = MESURES[k]; return `<div class="mesure"><label for="m-${k}">${n}</label><button type="button" data-pas="${k}" data-sens="-1" aria-label="${n} : moins" title="Moins ${String(pas).replace('.', ',')} pixel">−</button><input type="range" id="m-${k}" data-mesure="${k}" min="${min}" max="${max}" step="${pas}"><button type="button" data-pas="${k}" data-sens="1" aria-label="${n} : plus" title="Plus ${String(pas).replace('.', ',')} pixel">+</button><output for="m-${k}"></output></div>`; }).join('');
  for (const s of $$('.segments[data-options]')) s.innerHTML = s.dataset.options.split('|').map((o) => { const [v, n] = o.split(':'); return `<label><input type="radio" name="${s.dataset.choix}" value="${v}"><span>${esc(n)}</span></label>`; }).join('');
  $('#moteur').innerHTML = [...(EXT ? [NAV] : []), 'Google', 'Mode IA Google', ...Commun.MOTEURS].map((n) => `<option>${esc(n)}</option>`).join('');
  $('#p-curseur').hidden = !EXT;

  // ---------------------------------------------------------------- montrer l'état
  function montrer() {
    window.FWSPoser(reg);
    for (const x of $$('input[type="radio"][name]')) x.checked = x.value === reg[x.name];
    for (const x of $$('[data-reg]')) if (x.type === 'checkbox') x.checked = reg[x.dataset.reg]; else x.value = reg[x.dataset.reg];
    if ($('#moteur').selectedIndex < 0) $('#moteur').value = ORIGINE.moteur;
    for (const m of $$('#mises .mini')) window.FWSPoser({ ...reg, mise: m.dataset.mise }, m);
    window.FWSPoser({ mise: reg.mise, theme: reg.theme }, $('#fonds .origine'));
    for (const x of $$('[data-mesure]')) { const k = x.dataset.mesure, dit = `${String(reg[k]).replace('.', ',')} px`; if (k === 'ligne') x.min = Math.ceil(reg.px); x.value = reg[k]; x.setAttribute('aria-valuetext', dit); x.parentNode.querySelector('output').value = dit; for (const b of $$(`[data-pas="${k}"]`)) b.disabled = b.dataset.sens < 0 ? reg[k] <= x.min : reg[k] >= x.max; }
    for (const b of $$('[data-densite]')) b.setAttribute('aria-pressed', String(Object.entries(DENSITES[b.dataset.densite]).every(([k, v]) => reg[k] === v)));
    const tl = $('#titre-libre'), t = TITRES.find((x) => x[0] === reg.titre); if (document.activeElement !== tl) tl.value = /^#/.test(reg.titre) ? reg.titre : t ? t[2] : '#ffffff';
    $('#n-titre').hidden = !/^#/.test(reg.titre) || contraste(reg.titre, getComputedStyle($('#fonds .origine').closest('html')).getPropertyValue('--fond')) >= 3;
    const libre = $('#fond-libre'); if (document.activeElement !== libre) libre.value = reg.fond || '#2c5f7c';
    $('#n-theme').hidden = !reg.fond; $('#n-fond').hidden = reg.couleur === 'bleue';
    montrerStyles(); montrerCartes(); montrerWidgets(); $('[data-agir="liens-avant"]').hidden = !memoire.lire('fws-avant', null);
  }
  /** Contraste entre une couleur et celle du fond, lue une fois calculée par le navigateur. */
  function contraste(a, b) {
    const l = (c) => { const e = $('#avis'); e.style.outlineColor = c; const v = getComputedStyle(e).outlineColor; e.style.outlineColor = ''; const [R, V, B] = v.match(/[\d.]+/g).map((n) => { const x = n / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * R + 0.7152 * V + 0.0722 * B; };
    const [x, y] = [l(a), l(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05);
  }
  /** Une mesure change ; une ligne n'est jamais plus basse que ses lettres. */
  function mesurer(k, v) { const [min, max] = MESURES[k], r = { [k]: Math.min(max, Math.max(min, v)) }; const px = r.px ?? reg.px, ligne = r.ligne ?? reg.ligne; if (ligne < px) r.ligne = Math.ceil(px); regler(r); }
  function montrerStyles() {
    const v = styles(), actuel = JSON.stringify(apparence(reg));
    $('#miens').innerHTML = v.map((s, i) => `<div><button type="button" class="vignette" data-style-mien="${i}" title="Appliquer ce style" aria-pressed="${JSON.stringify(s.r) === actuel}">${mini(s.r.mise || 'colonnes')}<b>${esc(s.n)}</b></button><button type="button" class="lien oter" data-style-oter="${i}" aria-label="Supprimer le style ${esc(s.n)}">Supprimer</button></div>`).join('');
    $$('#miens .mini').forEach((m, i) => window.FWSPoser(v[i].r, m)); $('[data-agir="styles-exporter"]').hidden = !v.length;
  }
  function montrerCartes() {
    const liste = (p) => cartes().filter((c) => (c.p || 'toutes') === p).map((c) => `<li><label class="coche"><input type="checkbox" data-carte="${esc(c.id)}"${reg.cachees.includes(c.id) ? '' : ' checked'}> ${esc(c.n)}</label><small>${c.l.length} lien${c.l.length > 1 ? 's' : ''}</small><button type="button" data-demande="modifier=${esc(c.id)}" aria-label="Modifier la carte ${esc(c.n)}${c.p && c.p !== 'toutes' ? `, page ${c.p}` : ''}">Modifier</button></li>`).join('');
    const garde = document.activeElement?.dataset?.carte;
    $('#cartes').innerHTML = [['bleue', 'Page bleue'], ['blanche', 'Page blanche'], ['rouge', 'Page rouge'], ['toutes', 'Sur les trois pages']].sort(([a], [b]) => (b === reg.couleur) - (a === reg.couleur)).map(([p, n]) => { const l = liste(p); return l && `<div><h3>${n}</h3><ul>${l}</ul></div>`; }).join('');
    if (garde) $(`[data-carte="${CSS.escape(garde)}"]`)?.focus();
  }
  const BORDS = { haut: 'en haut', droite: 'à droite', bas: 'en bas', gauche: 'à gauche' }, noms = new Map();
  async function montrerWidgets() {
    const e = memoire.lire('fws-widgets', null), poses = Array.isArray(e?.poses) ? e.poses : Commun.WIDGETS.poses;
    for (const m of Array.isArray(e?.miens) ? e.miens : []) noms.set(m.id, String(m.nom || m.id));
    for (const p of poses) if (!noms.has(p.id)) noms.set(p.id, await fetch(`widgets/${p.id}.widget.json`).then((r) => r.json()).then((x) => x.nom).catch(() => p.id));
    $('#poses').innerHTML = poses.map((p) => `<li><b>${esc(noms.get(p.id))}</b><small>${esc(BORDS[p.bord] || '')}</small><button type="button" data-demande="widgets=${esc(p.k)}" aria-label="Régler ${esc(noms.get(p.id))}">Régler</button></li>`).join('');
  }

  // ---------------------------------------------------------------- changer
  document.addEventListener('change', (e) => {
    const x = e.target;
    if (x.type === 'radio' && x.name) regler({ [x.name]: x.value });
    else if (x.dataset.reg) { regler({ [x.dataset.reg]: x.type === 'checkbox' ? x.checked : x.value }); if (x.dataset.reg === 'histo' && !x.checked) memoire.oter('fws-histo'); }
    else if (x.dataset.carte) regler({ cachees: x.checked ? reg.cachees.filter((i) => i !== x.dataset.carte) : [...reg.cachees, x.dataset.carte] });
  });
  let trame = 0;
  const bientot = (f) => { cancelAnimationFrame(trame); trame = requestAnimationFrame(f); };
  $('#mesures').addEventListener('input', (e) => { const x = e.target; bientot(() => mesurer(x.dataset.mesure, Number(x.value))); });
  $('#titre-libre').addEventListener('input', (e) => { const v = e.target.value; bientot(() => regler({ titre: v })); });
  $('#fond-libre').addEventListener('input', (e) => { const v = e.target.value; cancelAnimationFrame(trame); trame = requestAnimationFrame(() => regler({ fond: v })); });
  $('#garder').addEventListener('submit', (e) => {
    e.preventDefault(); const n = $('#nom-style').value.trim(); if (!n) return;
    const v = styles(), i = v.findIndex((s) => s.n.toLowerCase() === n.toLowerCase()), s = { n, r: apparence(reg) }; if (i < 0) v.push(s); else v[i] = s;
    if (memoire.ecrire('fws-styles', v)) { $('#nom-style').value = ''; montrerStyles(); avis(i < 0 ? `Style « ${n} » gardé.` : `Style « ${n} » remplacé.`); }
  });

  function telecharger(nom, contenu) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(contenu, null, 1)], { type: 'application/json' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  let fichierPour = null;
  const choisirFichier = (f) => { fichierPour = f; const x = $('#fichier'); x.value = ''; x.click(); };
  $('#fichier').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) fichierPour(await f.text()); });
  const carteLue = (c) => ({ id: c.id, n: String(c.n), z: c.z === 'bas' ? 'bas' : 'haut', ...(/^(bleue|blanche|rouge|toutes)$/.test(c.p) && { p: c.p }), l: c.l.filter((l) => Extraire.exacte(l?.u)).map((l) => ({ u: Extraire.exacte(l.u), t: String(l.t ?? '') || Extraire.nomDeDomaine(l.u), r: Extraire.exacte(l.r) })) });
  /** Les liens remplacés restent repris d'un clic (« Revenir à mes liens d'avant »). Pas la place de les garder : on s'en passe. */
  function mettreDeCote() { const v = localStorage.getItem('fws-cartes'); if (v) try { localStorage.setItem('fws-avant', v); } catch { memoire.oter('fws-avant'); } }
  const stylesLus = (v) => (Array.isArray(v) ? v : []).filter((s) => s && typeof s.n === 'string' && s.r).map((s) => ({ n: s.n.slice(0, 30), r: lireReglages(s.r, APPARENCE) }));
  function ajouterStyles(neufs) { const v = styles(); for (const s of neufs) { const i = v.findIndex((x) => x.n === s.n); if (i < 0) v.push(s); else v[i] = s; } memoire.ecrire('fws-styles', v); }

  const ACTIONS = {
    exporter() { telecharger(`fast-web-start-${new Date().toISOString().slice(0, 10)}.json`, { fws: 2, cartes: cartes(), reglages: reg, styles: styles(), widgets: memoire.lire('fws-widgets', []) }); },
    importer() {
      choisirFichier((texte) => {
        let x = null; try { x = JSON.parse(texte); } catch { /* pas un export : lecture libre */ }
        if (x?.fwsStyles === 1) return importerStyles(x);
        if (x?.fws !== 2 || !valides(x.cartes)) {
          texte = texte.replace(/\sICON(?:_URI)?="[^"]*"/gi, ''); // les images d'un fichier de marque-pages pèsent l'essentiel
          try { sessionStorage.setItem('fws-arrivee', texte); } catch { avis("Fichier trop gros pour passer par ici : déposez-le dans « Ajouter », sur la page de démarrage."); return; }
          demander('arrivee'); return;
        }
        const lues = x.cartes.map(carteLue), perdus = x.cartes.reduce((n, c, i) => n + c.l.length - lues[i].l.length, 0);
        avecRetour(`Export rétabli.${perdus ? ` ${perdus} lien${perdus > 1 ? 's' : ''} illisible${perdus > 1 ? 's' : ''} laissé${perdus > 1 ? 's' : ''} de côté.` : ''}`, () => {
          mettreDeCote(); memoire.ecrire('fws-cartes', lues);
          // dans l'extension, l'envoi à Wikipédia garde son réglage : il demande un accord que le fichier ne donne pas
          if (x.reglages) memoire.ecrire('fws-reglages', { ...ORIGINE, ...lireReglages(x.reglages), ...(EXT && { wiki: reg.wiki }) });
          if (x.styles) ajouterStyles(stylesLus(x.styles));
          if (Array.isArray(x.widgets?.poses)) {
            const du = (v) => (Array.isArray(v?.miens) ? v.miens : []), miens = du(x.widgets); // les widgets écrits ici et absents du fichier restent
            memoire.ecrire('fws-widgets', { ...x.widgets, miens: [...miens, ...du(memoire.lire('fws-widgets', null)).filter((m) => m && !miens.some((n) => JSON.stringify(n) === JSON.stringify(m)))
              .map((m) => (miens.some((n) => n?.id === m.id) ? { ...m, id: `${m.id.slice(0, 32)}-${Math.random().toString(36).slice(2, 7)}`, nom: `${m.nom.slice(0, 56)} (2)` } : m))] }); // retouché depuis l'export : gardé à côté
          }
        });
      });
    },
    'styles-exporter'() { telecharger('mes-styles-fast-web-start.json', { fwsStyles: 1, styles: styles() }); },
    'styles-importer'() { choisirFichier((texte) => { let x = null; try { x = JSON.parse(texte); } catch { /* dit plus bas */ } importerStyles(x); }); },
    oublier() { avecRetour('Recherches effacées.', () => memoire.oter('fws-histo')); },
    'reglages-origine'() { avecRetour("Réglages d'origine rétablis.", () => memoire.oter('fws-reglages')); },
    'liens-origine'() { avecRetour("Liens d'origine rétablis.", () => { const v = localStorage.getItem('fws-cartes'); memoire.oter('fws-cartes'); if (v) localStorage.setItem('fws-avant', v); }); },
    'liens-avant'() { avecRetour("Vos liens d'avant sont revenus.", () => { const v = memoire.lire('fws-avant', null), a = memoire.lire('fws-cartes', null); if (!valides(v)) return; if (a) memoire.ecrire('fws-avant', a); else memoire.oter('fws-avant'); memoire.ecrire('fws-cartes', v); }); },
    async copier() { try { await navigator.clipboard.writeText(cartes().map((c) => `# ${c.n}${c.p && c.p !== 'toutes' ? ` (page ${c.p})` : ''}\n${Extraire.enTexte(c.l, true)}`).join('\n\n')); avis('Tous vos liens sont copiés, une adresse et un titre par ligne.'); } catch { avis('Copie refusée par le navigateur.'); } },
  };
  function importerStyles(x) { const v = stylesLus(x?.styles); if (!v.length) { avis('Aucun style dans ce fichier.'); return; } avecRetour(v.length > 1 ? `${v.length} styles importés.` : `Style « ${v[0].n} » importé.`, () => ajouterStyles(v)); }

  /** Ce qui se fait sur la page elle-même : dans l'aperçu, ou en y retournant quand il est trop petit pour y travailler. */
  function demander(quoi) { if (matchMedia('(max-width: 900px)').matches) location.assign(`index.html?saisie#${quoi}`); else { $('#vue').contentWindow.location.hash = quoi; $('#vue').focus(); } }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, #sommaire a'); if (!b) return; const d = b.dataset;
    if (d.agir) ACTIONS[d.agir]();
    else if (d.densite) regler(DENSITES[d.densite]);
    else if (d.pas) mesurer(d.pas, reg[d.pas] + d.sens * MESURES[d.pas][2]);
    else if (d.demande) demander(d.demande);
    else if (d.styleMien) regler(styles()[d.styleMien].r);
    else if (d.styleOter) { const s = styles()[d.styleOter]; avecRetour(`Style « ${s.n} » supprimé.`, () => memoire.ecrire('fws-styles', styles().filter((_, i) => i !== Number(d.styleOter)))); }
    else if (b.hash) { e.preventDefault(); ici(b.hash.slice(1)); history.replaceState(null, '', b.hash); $('#corps').scrollTop = 0; }
  });

  // ---------------------------------------------------------------- une partie à la fois
  const parties = $$('section'), liens = $$('#sommaire a');
  function ici(id) { if (!parties.some((s) => s.id === id)) id = 'apparence'; parties.forEach((s) => s.classList.toggle('vue', s.id === id)); liens.forEach((a) => { if (a.hash === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
  addEventListener('hashchange', () => ici(location.hash.slice(1)));
  addEventListener('storage', (e) => { if (e.key?.startsWith('fws-') && e.key !== 'fws-bords') { relire(); montrer(); } });

  // Le champ de recherche de l'aperçu prendrait le clavier à l'ouverture : la touche Tab part du titre de cette page
  $('#tete h1').focus({ preventScroll: true });
  relire(); montrer(); ici(location.hash.slice(1)); Commun.auRetour();
})();
