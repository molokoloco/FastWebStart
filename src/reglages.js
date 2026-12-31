/*
 * reglages.js : la page des réglages. Elle écrit dans localStorage ; la page de démarrage, montrée dans un cadre,
 * l'apprend par l'événement « storage » et se redessine toute seule. fws-styles = [{ n: nom, r: réglages d'apparence }].
 */
/* global Extraire, Rendu, Commun, FWS_DEFAUT */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, esc = Rendu.esc;
  const EXT = window.FWS_EXT, { NAV, APPARENCE, lireReglages, valides } = Commun, ORIGINE = { ...Commun.REGLAGES, ...EXT?.reglages };
  const memoire = {
    lire(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); EXT?.garder(); return true; } catch { avis('Enregistrement impossible : le stockage du navigateur est plein ou bloqué.'); return false; } },
    oter(k) { try { localStorage.removeItem(k); EXT?.garder(); } catch { /* rien à ôter */ } },
  };
  let reg = {};
  const relire = () => { reg = { ...ORIGINE, ...lireReglages(memoire.lire('fws-reglages', {})) }; };
  const cartes = () => { const v = memoire.lire('fws-cartes', null); return valides(v) ? v : FWS_DEFAUT; };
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
    f(); relire(); montrer();
    avis(message, 'Annuler', () => { cles().forEach((k) => localStorage.removeItem(k)); avant.forEach(([k, v]) => localStorage.setItem(k, v)); EXT?.garder(); relire(); montrer(); avis('Changement annulé.'); });
  }
  function regler(changements) { Object.assign(reg, changements); memoire.ecrire('fws-reglages', reg); montrer(); }

  // ---------------------------------------------------------------- construire les choix
  const NOMS = { bleu: 'Bleu 2011', nuit: 'Nuit', clair: 'Répertoire' }, FONDS = [['#14213d', 'Marine'], ['#17392f', 'Forêt'], ['#3b1f3f', 'Prune'], ['#5a2a22', 'Brique'], ['#2f3a45', 'Ardoise'], ['#f1e7d6', 'Sable'], ['#e1ebf2', 'Brume']];
  const rang = '<span class="rang"><i></i><i></i><i></i><i></i></span>', mini = (s) => `<span class="mini" data-style="${s}" aria-hidden="true">${s === 'bleu' ? rang : ''}<span class="champ"></span>${rang}</span>`;
  $('#styles').innerHTML = Object.entries(NOMS).map(([k, n]) => `<label><input type="radio" name="style" value="${k}">${mini(k)}<b>${n}</b></label>`).join('');
  $('#fonds').innerHTML = `<label title="Couleur d'origine du style"><input type="radio" name="fond" value="" aria-label="Couleur d'origine du style"><i class="origine"></i></label>` + FONDS.map(([c, n]) => `<label title="${n}"><input type="radio" name="fond" value="${c}" aria-label="${n}"><i style="--c:${c}"></i></label>`).join('') + '<label class="libre"><input type="color" id="fond-libre"> Autre couleur</label>';
  for (const s of $$('.segments')) s.innerHTML = s.dataset.options.split('|').map((o) => { const [v, n] = o.split(':'); return `<label><input type="radio" name="${s.dataset.choix}" value="${v}"><span>${esc(n)}</span></label>`; }).join('');
  $('#moteur').innerHTML = [...(EXT ? [NAV] : []), 'Google', 'Mode IA Google', ...Commun.MOTEURS].map((n) => `<option>${esc(n)}</option>`).join('');
  $('#p-curseur').hidden = !EXT;

  // ---------------------------------------------------------------- montrer l'état
  function montrer() {
    window.FWSPoser(reg);
    for (const x of $$('input[type="radio"][name]')) x.checked = x.value === reg[x.name];
    for (const x of $$('[data-reg]')) if (x.type === 'checkbox') x.checked = reg[x.dataset.reg]; else x.value = reg[x.dataset.reg];
    if ($('#moteur').selectedIndex < 0) $('#moteur').value = ORIGINE.moteur;
    for (const m of $$('#styles .mini')) window.FWSPoser({ style: m.dataset.style, theme: reg.theme }, m);
    const vraie = getComputedStyle($(`#styles .mini[data-style="${reg.style}"]`)); $('#fonds').style.setProperty('--o1', vraie.getPropertyValue('--fond')); $('#fonds').style.setProperty('--o2', vraie.getPropertyValue('--fond2'));
    const libre = $('#fond-libre'); if (document.activeElement !== libre) libre.value = reg.fond || '#2c5f7c';
    $$('[name="theme"]').forEach((x) => { x.disabled = Boolean(reg.fond); }); $('#n-theme').hidden = !reg.fond;
    montrerStyles(); montrerCartes(); montrerWidgets();
  }
  function montrerStyles() {
    const v = styles(), actuel = JSON.stringify(apparence(reg));
    $('#miens').innerHTML = v.map((s, i) => `<div><button type="button" class="vignette" data-style-mien="${i}" title="Appliquer ce style" aria-pressed="${JSON.stringify(s.r) === actuel}">${mini(s.r.style)}<b>${esc(s.n)}</b></button><button type="button" class="lien oter" data-style-oter="${i}" aria-label="Supprimer le style ${esc(s.n)}">Supprimer</button></div>`).join('');
    $$('#miens .mini').forEach((m, i) => window.FWSPoser(v[i].r, m)); $('[data-agir="styles-exporter"]').hidden = !v.length;
  }
  function montrerCartes() {
    const liste = (o) => cartes().filter((c) => c.o === o).map((c) => `<li><label class="coche"><input type="checkbox" data-carte="${esc(c.id)}"${reg.cachees.includes(c.id) ? '' : ' checked'}> ${esc(c.n)}</label><small>${c.l.length} lien${c.l.length > 1 ? 's' : ''}</small><button type="button" data-demande="modifier=${esc(c.id)}" aria-label="Modifier la carte ${esc(c.n)}">Modifier</button></li>`).join('');
    const garde = document.activeElement?.dataset?.carte;
    $('#cartes').innerHTML = [['accueil', 'Page Accueil'], ['code', 'Page Code']].map(([o, n]) => { const l = liste(o); return l && `<div><h3>${n}</h3><ul>${l}</ul></div>`; }).join('');
    if (garde) $(`[data-carte="${CSS.escape(garde)}"]`)?.focus();
  }
  const BORDS = { haut: 'en haut', droite: 'à droite', bas: 'en bas', gauche: 'à gauche' }, noms = new Map();
  async function montrerWidgets() {
    const e = memoire.lire('fws-widgets', null), poses = Array.isArray(e?.poses) ? e.poses : [{ k: 'w0', id: 'flat-clock-3d', bord: 'droite' }];
    for (const m of Array.isArray(e?.miens) ? e.miens : []) noms.set(m.id, String(m.nom || m.id));
    for (const p of poses) if (!noms.has(p.id)) noms.set(p.id, await fetch(`widgets/${p.id}.widget.json`).then((r) => r.json()).then((x) => x.nom).catch(() => p.id));
    $('#poses').innerHTML = poses.map((p) => `<li><b>${esc(noms.get(p.id))}</b><small>${esc(BORDS[p.bord] || '')}</small><button type="button" data-demande="widgets=${esc(p.k)}" aria-label="Régler ${esc(noms.get(p.id))}">Régler</button></li>`).join('');
  }

  // ---------------------------------------------------------------- changer
  document.addEventListener('change', (e) => {
    const x = e.target;
    if (x.name === 'style') regler({ style: x.value, fond: '' });
    else if (x.type === 'radio' && x.name) regler({ [x.name]: x.value });
    else if (x.dataset.reg) { regler({ [x.dataset.reg]: x.type === 'checkbox' ? x.checked : x.value }); if (x.dataset.reg === 'histo' && !x.checked) memoire.oter('fws-histo'); }
    else if (x.dataset.carte) regler({ cachees: x.checked ? reg.cachees.filter((i) => i !== x.dataset.carte) : [...reg.cachees, x.dataset.carte] });
  });
  let trame = 0;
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
  const carteLue = (c) => ({ id: c.id, n: String(c.n), o: c.o === 'code' ? 'code' : 'accueil', z: c.z === 'bas' ? 'bas' : 'haut', l: c.l.filter((l) => Extraire.adresse(l.u)).map((l) => ({ u: Extraire.adresse(l.u), t: String(l.t), r: Extraire.adresse(l.r || '') })) });
  const stylesLus = (v) => (Array.isArray(v) ? v : []).filter((s) => s && typeof s.n === 'string' && s.r).map((s) => ({ n: s.n.slice(0, 30), r: lireReglages(s.r, APPARENCE) }));
  function ajouterStyles(neufs) { const v = styles(); for (const s of neufs) { const i = v.findIndex((x) => x.n === s.n); if (i < 0) v.push(s); else v[i] = s; } memoire.ecrire('fws-styles', v); }

  const ACTIONS = {
    exporter() { telecharger(`fast-web-start-${new Date().toISOString().slice(0, 10)}.json`, { fws: 2, cartes: cartes(), reglages: reg, styles: styles(), widgets: memoire.lire('fws-widgets', []) }); },
    importer() {
      choisirFichier((texte) => {
        let x = null; try { x = JSON.parse(texte); } catch { /* pas un export : lecture libre */ }
        if (x?.fwsStyles === 1) return importerStyles(x);
        if (x?.fws !== 2 || !valides(x.cartes)) { sessionStorage.setItem('fws-arrivee', texte); demander('arrivee'); return; }
        avecRetour('Export rétabli.', () => {
          memoire.ecrire('fws-cartes', x.cartes.map(carteLue));
          if (x.reglages) memoire.ecrire('fws-reglages', { ...ORIGINE, ...lireReglages(x.reglages) });
          if (x.styles) ajouterStyles(stylesLus(x.styles));
          if (Array.isArray(x.widgets?.poses)) memoire.ecrire('fws-widgets', x.widgets);
        });
      });
    },
    'styles-exporter'() { telecharger('mes-styles-fast-web-start.json', { fwsStyles: 1, styles: styles() }); },
    'styles-importer'() { choisirFichier((texte) => { let x = null; try { x = JSON.parse(texte); } catch { /* dit plus bas */ } importerStyles(x); }); },
    oublier() { avecRetour('Recherches effacées.', () => memoire.oter('fws-histo')); },
    'reglages-origine'() { avecRetour("Réglages d'origine rétablis.", () => memoire.oter('fws-reglages')); },
    'liens-origine'() { avecRetour("Liens d'origine rétablis.", () => memoire.oter('fws-cartes')); },
    async copier() { try { await navigator.clipboard.writeText(cartes().map((c) => `# ${c.n}\n${Extraire.enTexte(c.l, true)}`).join('\n\n')); avis('Tous vos liens sont copiés, une adresse et un titre par ligne.'); } catch { avis('Copie refusée par le navigateur.'); } },
  };
  function importerStyles(x) { const v = stylesLus(x?.styles); if (!v.length) { avis('Aucun style dans ce fichier.'); return; } avecRetour(v.length > 1 ? `${v.length} styles importés.` : `Style « ${v[0].n} » importé.`, () => ajouterStyles(v)); }

  /** Ce qui se fait sur la page elle-même : dans l'aperçu s'il est en vraie grandeur, sinon en y retournant. */
  function demander(quoi) { if (html.dataset.vue === 'panneau') { $('#vue').contentWindow.location.hash = quoi; $('#vue').focus(); } else location.assign(`index.html?saisie#${quoi}`); }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, #sommaire a'); if (!b) return; const d = b.dataset;
    if (d.agir) ACTIONS[d.agir]();
    else if (d.demande) demander(d.demande);
    else if (d.vueChoix) vue(d.vueChoix);
    else if (d.styleMien) regler(styles()[d.styleMien].r);
    else if (d.styleOter) { const s = styles()[d.styleOter]; avecRetour(`Style « ${s.n} » supprimé.`, () => memoire.ecrire('fws-styles', styles().filter((_, i) => i !== Number(d.styleOter)))); }
    else if (b.hash) { ici(b.hash.slice(1)); if (html.dataset.vue === 'panneau') { e.preventDefault(); history.replaceState(null, '', location.pathname + location.search + b.hash); $('#corps').scrollTop = 0; } }
  });

  // ---------------------------------------------------------------- sommaire, aperçu, direction
  const parties = $$('section'), liens = $$('#sommaire a');
  function ici(id) { if (!parties.some((s) => s.id === id)) id = 'apparence'; parties.forEach((s) => s.classList.toggle('vue', s.id === id)); liens.forEach((a) => { if (a.hash === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
  let attente = 0;
  addEventListener('scroll', () => { attente ||= requestAnimationFrame(() => {
    attente = 0; if (html.dataset.vue !== 'page') return;
    const bas = scrollY + innerHeight >= document.documentElement.scrollHeight - 4, s = bas ? parties.at(-1) : parties.findLast((x) => x.getBoundingClientRect().top < innerHeight * 0.35) || parties[0]; ici(s.id);
  }); }, { passive: true });
  /** Miniature exacte de l'écran : la page y a la taille de cette fenêtre, réduite. */
  function cadrer() {
    const f = $('#vue'), b = $('#ecran'); if (html.dataset.vue !== 'page') { f.inert = false; return; }
    const l = Math.max(innerWidth, 1120), h = Math.max(innerHeight, Math.round(l * 0.5)), e = b.clientWidth / l;
    f.inert = true; f.style.width = l + 'px'; f.style.height = h + 'px'; f.style.transform = `scale(${e})`; b.style.height = Math.round(h * e) + 'px';
  }
  function vue(v) {
    html.dataset.vue = v; $$('[data-vue-choix]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vueChoix === v)));
    if (v === 'panneau') $('#ecran').style.height = ''; const u = new URL(location.href); u.searchParams.set('direction', v); history.replaceState(null, '', u); cadrer();
  }
  addEventListener('resize', cadrer);
  addEventListener('storage', (e) => { if (e.key?.startsWith('fws-') && e.key !== 'fws-bords') { relire(); montrer(); } });

  relire(); montrer(); ici(location.hash.slice(1)); vue(new URLSearchParams(location.search).get('direction') === 'panneau' ? 'panneau' : 'page');
})();
