/*
 * widgets.js : poser, régler, importer, exporter et créer des widgets sur les quatre bords de la page.
 * Chaque widget tourne dans bac.html, un cadre isolé. fws-widgets = { poses: [{ k, id, bord, place, l, h, o }], miens: [widget] }.
 */
/* global FWS, Commun */
window.FWSWidgets = (() => {
  'use strict';
  const { $, $$, esc, memoire, avis, html, sobre } = FWS;
  const LIVRES = ['flat-clock-3d', 'hello-world'], DEPART = { 'flat-clock-3d': { place: 'fin', o: { modele: 'julien' } } }; // l'horloge arrive en bas du bord, au modèle de Julien
  const BORDS = { haut: 'En haut', droite: 'À droite', bas: 'En bas', gauche: 'À gauche' }, PLACES = { debut: 'Au début', milieu: 'Au milieu', fin: 'À la fin' };
  const livres = new Map(), vivants = new Map();

  // ---------------------------------------------------------------- lire et valider
  const nombre = (v, d, a, z) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(z, +v)) : d);
  function valider(x) {
    if (!x || x.fwsWidget !== 1) throw new Error("Ce fichier n'est pas un widget Fast Web Start.");
    if (!/^[a-z0-9-]{1,40}$/.test(x.id)) throw new Error("L'identifiant du widget n'est pas valable.");
    if (typeof x.html !== 'string' || !x.html.trim()) throw new Error('Ce widget est vide.');
    if (x.html.length > 200 * 1024) throw new Error('Ce widget dépasse 200 Ko.');
    const t = x.taille || {}, min = nombre(t.min, 80, 40, 600), max = nombre(t.max, 480, min, 900), s = (v, n) => String(v ?? '').slice(0, n);
    const options = (Array.isArray(x.options) ? x.options : []).filter((o) => o && /^[\w-]{1,40}$/.test(o.cle) && ['choix', 'oui-non', 'nombre', 'couleur', 'texte'].includes(o.type) && (o.type !== 'choix' || Array.isArray(o.choix)));
    return { fwsWidget: 1, id: x.id, nom: s(x.nom || x.id, 60), version: s(x.version || '1.0.0', 20), auteur: s(x.auteur, 80), source: /^https?:\/\//.test(x.source) ? s(x.source, 300) : '', licence: s(x.licence, 800), description: s(x.description, 300), taille: { l: nombre(t.l, 220, min, max), h: nombre(t.h, 220, 40, 900), min, max, ratio: t.ratio !== false }, options, html: x.html };
  }
  function lireEtat(v) {
    if (!v || !Array.isArray(v.poses)) return JSON.parse(JSON.stringify(Commun.WIDGETS));
    const miens = (v.miens || []).flatMap((x) => { try { return [valider(x)]; } catch { return []; } });
    return { miens, poses: v.poses.filter((p) => p && BORDS[p.bord] && typeof p.id === 'string').map((p) => ({ k: String(p.k), id: p.id, bord: p.bord, place: PLACES[p.place] ? p.place : 'debut', l: p.l, h: p.h, o: p.o && typeof p.o === 'object' ? p.o : {} })) };
  }
  let etat = lireEtat(memoire.lire('fws-widgets', null));
  async function modele(id) {
    const mien = etat.miens.find((x) => x.id === id); if (mien) return mien;
    if (!LIVRES.includes(id)) return null;
    if (!livres.has(id)) livres.set(id, fetch(`widgets/${id}.widget.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(valider).catch(() => { livres.delete(id); return null; }));
    return livres.get(id);
  }
  const reglages = (m, o) => Object.fromEntries(m.options.map((x) => [x.cle, o[x.cle] ?? x.defaut]));
  const taille = (m, p) => { const l = nombre(p.l, m.taille.l, m.taille.min, m.taille.max); return { l, h: m.taille.ratio ? Math.round(l * m.taille.h / m.taille.l) : nombre(p.h, m.taille.h, 40, 900) }; };

  // ---------------------------------------------------------------- dialogue avec le cadre
  const sonde = document.createElement('i'); sonde.id = 'sonde'; sonde.hidden = true; document.body.append(sonde);
  function theme() {
    const lire = (v) => { sonde.style.color = `var(${v})`; return getComputedStyle(sonde).color; }, texte = lire('--texte'), n = (texte.match(/[\d.]+/g) || []).map(Number);
    return { sombre: (n[0] * 3 + n[1] * 6 + n[2]) / 10 > 128, fond: lire('--fond'), texte, accent: lire('--accent') };
  }
  /** Crée un cadre isolé et lui donne le widget dès qu'il se dit prêt. */
  function cadre(m, options) {
    const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.title = m.nom; f.className = 'attend';
    const v = { f, options, vu: true, pret: false, erreur: null };
    v.dire = (x) => { if (v.pret) f.contentWindow?.postMessage(x, '*'); };
    v.portee = () => { const r = f.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { cx: x, cy: y, x: Math.max(x, innerWidth - x, 1), y: Math.max(y, innerHeight - y, 1) }; };
    v.recevoir = (e) => {
      if (e.source !== f.contentWindow) return;
      if (e.data?.fws === 'pret') { v.pret = true; const p = v.portee(); v.dire({ sorte: 'monter', html: m.html, options: v.options, theme: theme(), langue: 'fr', reduit: sobre.matches, portee: { x: p.x, y: p.y } }); }
      if (e.data?.fws === 'dessine') f.classList.remove('attend'); // avant sa première image, Chrome peint le cadre en gris
      if (e.data?.fws === 'erreur') v.erreur?.(String(e.data.texte));
    };
    addEventListener('message', v.recevoir);
    v.finir = () => { removeEventListener('message', v.recevoir); f.remove(); };
    f.src = 'bac.html'; return v;
  }
  let prevu = 0, souris;
  addEventListener('pointermove', (e) => {
    souris = e; prevu ||= requestAnimationFrame(() => { prevu = 0; for (const v of vivants.values()) { if (!v.vu) continue; const p = v.portee(), b = (n) => Math.max(-1, Math.min(1, n)); v.dire({ sorte: 'pointeur', p: { x: b((souris.clientX - p.cx) / p.x), y: b((souris.clientY - p.cy) / p.y) }, portee: { x: p.x, y: p.y } }); } });
  }, { passive: true });
  const voir = (v) => { const oui = v.ecran !== false && !document.hidden; if (oui !== v.vu) { v.vu = oui; v.dire({ sorte: 'visible', oui }); } };
  const oeil = new IntersectionObserver((es) => es.forEach((e) => { const v = [...vivants.values()].find((x) => x.boite === e.target); if (v) { v.ecran = e.isIntersecting; voir(v); } }));
  document.addEventListener('visibilitychange', () => vivants.forEach(voir));
  const direTheme = () => requestAnimationFrame(() => { const t = theme(); vivants.forEach((v) => v.dire({ sorte: 'theme', theme: t })); });
  document.addEventListener('fws-theme', direTheme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', direTheme);

  // ---------------------------------------------------------------- poser sur les bords
  let garde = true;
  function sauver() {
    garde = memoire.ecrire('fws-widgets', etat);
  }
  /** Dit que c'est fait, sauf si l'enregistrement vient d'échouer : l'avis d'échec reste affiché. */
  const annoncer = (...a) => { if (garde) avis(...a); };
  /** Largeur des bords latéraux, gardée pour que init.js la réserve avant le premier affichage. */
  function largeurs(modeles) {
    const b = { gauche: 0, droite: 0 };
    etat.poses.forEach((p) => { const m = modeles.get(p.id); if (m && p.bord in b) b[p.bord] = Math.max(b[p.bord], taille(m, p).l + 16); });
    for (const k in b) html.style.setProperty('--b-' + k, b[k] + 'px');
    memoire.ecrire('fws-bords', b);
  }
  async function poser() {
    const modeles = new Map(); for (const p of etat.poses) if (!modeles.has(p.id)) modeles.set(p.id, await modele(p.id));
    for (const [k, v] of vivants) if (!etat.poses.some((p) => p.k === k)) { oeil.unobserve(v.boite); v.finir(); v.boite.remove(); vivants.delete(k); }
    for (const p of etat.poses) {
      const m = modeles.get(p.id); if (!m) continue;
      let v = vivants.get(p.k); const bord = $('#bord-' + p.bord), zone = $('.nouvelle', bord), o = reglages(m, p.o); // zone : « Nouveau widget », toujours en dernier
      if (v && v.m !== m) { oeil.unobserve(v.boite); v.finir(); v.boite.remove(); vivants.delete(p.k); v = null; }
      if (!v) {
        v = cadre(m, o); v.m = m; v.boite = document.createElement('div'); v.boite.className = 'widget'; v.boite.dataset.k = p.k;
        v.boite.innerHTML = `<div class="w-prise" draggable="true"><b>${esc(m.nom)}</b><button type="button" data-w="regler">Régler</button><button type="button" data-w="oter">Retirer</button></div>`;
        v.boite.append(v.f); vivants.set(p.k, v); bord.insertBefore(v.boite, zone); oeil.observe(v.boite);
      } else if (JSON.stringify(v.options) !== JSON.stringify(o)) { v.options = o; v.dire({ sorte: 'options', options: o }); }
      // Déplacer un cadre le recharge, sauf avec moveBefore : on ne le bouge que si son bord change
      if (v.boite.parentNode !== bord) { if (bord.moveBefore) { try { bord.moveBefore(v.boite, zone); } catch { v.pret = false; bord.insertBefore(v.boite, zone); } } else { v.pret = false; bord.insertBefore(v.boite, zone); } }
      const t = taille(m, p); v.boite.style.cssText = `width:${t.l}px;height:${t.h}px;order:${etat.poses.indexOf(p)}`; v.boite.dataset.place = p.place;
    }
    largeurs(modeles);
  }
  const changer = (f) => { f(); sauver(); return poser(); };
  function retirer(k) {
    const i = etat.poses.findIndex((p) => p.k === k); if (i < 0) return; const p = etat.poses[i];
    changer(() => etat.poses.splice(i, 1)); lister();
    annoncer('Widget retiré de la page.', 'Annuler', () => { changer(() => etat.poses.splice(i, 0, p)); lister(); });
  }
  function ajouter(id, bord = 'droite') { const k = 'w' + Date.now().toString(36); return changer(() => etat.poses.push({ k, id, bord, place: 'debut', o: {}, ...structuredClone(DEPART[id]) })).then(() => { lister(k); }); }

  // Mode « Organiser » : le widget se prend et se dépose sur l'un des quatre bords
  const cibles = document.createElement('div'); cibles.id = 'cibles'; cibles.hidden = true;
  cibles.innerHTML = Object.entries(BORDS).map(([b, n]) => `<div data-bord="${b}"><span>${n}</span></div>`).join(''); document.body.append(cibles);
  let porte = null;
  document.addEventListener('dragstart', (e) => { const w = e.target.closest?.('.w-prise')?.parentNode; if (!w) return; porte = w.dataset.k; e.dataTransfer.setData('application/x-fws-widget', porte); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => { cibles.hidden = false; }); });
  document.addEventListener('dragend', () => { porte = null; cibles.hidden = true; });
  cibles.addEventListener('dragover', (e) => { if (!porte) return; const c = e.target.closest('[data-bord]'); $$('.ici', cibles).forEach((x) => x.classList.toggle('ici', x === c)); if (c) { e.preventDefault(); c.classList.add('ici'); } });
  cibles.addEventListener('drop', (e) => { const c = e.target.closest('[data-bord]'); if (!porte || !c) return; e.preventDefault(); const p = etat.poses.find((x) => x.k === porte); cibles.hidden = true; changer(() => { p.bord = c.dataset.bord; }); annoncer(`Widget placé : ${BORDS[c.dataset.bord].toLowerCase()}.`); });
  document.addEventListener('click', (e) => { const b = e.target.closest('.w-prise [data-w]'); if (!b) return; const k = b.closest('.widget').dataset.k; if (b.dataset.w === 'oter') retirer(k); else ouvrir(k); });

  // ---------------------------------------------------------------- la fenêtre
  const dlg = document.createElement('dialog'); dlg.id = 'd-widgets'; dlg.setAttribute('aria-labelledby', 'w-titre');
  const croix = '<button type="button" class="fermer" data-fermer autofocus title="Fermer" aria-label="Fermer"><svg><use href="#i-oter"/></svg></button>';
  dlg.innerHTML = `<form method="dialog"><div class="d-tete"><h1 id="w-titre">Widgets</h1>${croix}</div><h2>Sur la page</h2><div id="w-poses"></div><h2>À ajouter</h2><ul id="w-dispo"></ul><p class="aide">Un widget tient dans un seul fichier. Il s'exécute dans un cadre isolé : il ne voit ni vos liens ni vos recherches, et n'accède pas au réseau.</p><div class="d-pied"><button type="button" data-w="importer">Importer un widget</button><button type="button" data-w="creer">Créer un widget</button><span></span><button type="submit" class="principal">Terminé</button></div></form>`;
  document.body.append(dlg); FWS.glisser(dlg);
  const choix = (obj, v) => Object.entries(obj).map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
  function champ(o, v, k) {
    const id = `o-${k}-${o.cle}`, a = `id="${esc(id)}" data-o="${esc(o.cle)}"`, l = `<label for="${esc(id)}">${esc(o.nom || o.cle)}</label>`;
    if (o.type === 'oui-non') return `<p><label class="coche"><input type="checkbox" ${a}${v ? ' checked' : ''}> ${esc(o.nom || o.cle)}</label></p>`;
    if (o.type === 'choix') return `<p>${l}<select ${a}>${choix(Object.fromEntries(o.choix.map((c) => (Array.isArray(c) ? c : [c, c])).map(([x, n]) => [x, n ?? x])), String(v))}</select></p>`;
    if (o.type === 'nombre') return `<p>${l}<input type="number" ${a} value="${esc(v)}"${['min', 'max'].map((b) => (Number.isFinite(o[b]) ? ` ${b}="${o[b]}"` : '')).join('')} step="${Number.isFinite(o.pas) ? o.pas : 'any'}"></p>`;
    return `<p>${l}<input type="${o.type === 'couleur' ? 'color' : 'text'}" ${a} value="${esc(v)}" maxlength="200"></p>`;
  }
  async function lister(ouvert) {
    if (!dlg.open) return; const blocs = [];
    for (const p of etat.poses) {
      const m = await modele(p.id); if (!m) { blocs.push(`<details data-k="${esc(p.k)}"><summary>${esc(p.id)}, introuvable</summary><p class="d-actions"><button type="button" data-w="oter">Retirer</button></p></details>`); continue; }
      const t = taille(m, p), o = reglages(m, p.o);
      blocs.push(`<details data-k="${esc(p.k)}"${ouvert === p.k || (!ouvert && etat.poses.length === 1) ? ' open' : ''}><summary>${esc(m.nom)}</summary><div class="d-champs">`
        + `<p><label for="b-${esc(p.k)}">Bord</label><select id="b-${esc(p.k)}" data-p="bord">${choix(BORDS, p.bord)}</select></p><p><label for="pl-${esc(p.k)}">Place sur le bord</label><select id="pl-${esc(p.k)}" data-p="place">${choix(PLACES, p.place)}</select></p>`
        + `<p><label for="l-${esc(p.k)}">Taille</label><input id="l-${esc(p.k)}" type="range" data-p="l" min="${m.taille.min}" max="${m.taille.max}" value="${t.l}"></p>${m.taille.ratio ? '' : `<p><label for="h-${esc(p.k)}">Hauteur</label><input id="h-${esc(p.k)}" type="range" data-p="h" min="40" max="900" value="${t.h}"></p>`}`
        + `${m.options.map((x) => champ(x, o[x.cle], p.k)).join('')}</div><p class="d-actions"><button type="button" data-w="exporter">Exporter</button><button type="button" data-w="modifier">${etat.miens.includes(m) ? 'Modifier le code' : 'Copier et modifier'}</button>${etat.poses.length > 1 ? '<button type="button" data-w="avant">Monter dans l’ordre</button>' : ''}<button type="button" class="danger" data-w="oter">Retirer</button></p></details>`);
    }
    $('#w-poses').innerHTML = blocs.join('') || "<p>Aucun widget pour l'instant.</p>";
    const dispo = []; for (const id of new Set([...LIVRES, ...etat.miens.map((x) => x.id)])) { const m = await modele(id); if (m) dispo.push(`<li data-id="${esc(id)}"><div><b>${esc(m.nom)}</b><small>${esc([m.description, m.auteur && `par ${m.auteur}`].filter(Boolean).join(' '))}</small></div><button type="button" data-w="ajouter" aria-label="Ajouter ${esc(m.nom)}">Ajouter</button>${etat.miens.includes(m) ? `<button type="button" class="danger" data-w="effacer" aria-label="Supprimer ${esc(m.nom)}">Supprimer</button>` : ''}</li>`); }
    $('#w-dispo').innerHTML = dispo.join('');
  }
  function ouvrir(k) { if (!dlg.open) dlg.showModal(); lister(k); }
  dlg.addEventListener('input', async (e) => {
    const x = e.target, p = etat.poses.find((y) => y.k === x.closest('[data-k]')?.dataset.k); if (!p) return;
    const v = x.type === 'checkbox' ? x.checked : /^(range|number)$/.test(x.type) ? Number(x.value) : x.value;
    if (x.type === 'number' && !x.checkValidity()) return;
    changer(() => { if (x.dataset.p) p[x.dataset.p] = v; else if (x.dataset.o) p.o[x.dataset.o] = v; });
  });
  dlg.addEventListener('click', async (e) => {
    const agir = e.target.closest('[data-w]')?.dataset.w; if (!agir) return;
    const k = e.target.closest('[data-k]')?.dataset.k, i = etat.poses.findIndex((p) => p.k === k), id = etat.poses[i]?.id || e.target.closest('[data-id]')?.dataset.id;
    if (agir === 'oter') retirer(k);
    if (agir === 'avant' && i > 0) { await changer(() => etat.poses.splice(i - 1, 0, ...etat.poses.splice(i, 1))); lister(k); }
    if (agir === 'exporter') { const m = await modele(id); FWS.telecharger(`${id}.widget.json`, JSON.stringify(m, null, 1)); }
    if (agir === 'ajouter') ajouter(id);
    if (agir === 'effacer') { const avant = JSON.parse(JSON.stringify(etat)); await changer(() => { etat.miens = etat.miens.filter((x) => x.id !== id); etat.poses = etat.poses.filter((p) => p.id !== id); }); lister(); annoncer('Widget supprimé.', 'Annuler', () => { changer(() => { etat = avant; }); lister(); }); }
    if (agir === 'importer') FWS.choisirFichier(importer);
    if (agir === 'creer') creer();
    if (agir === 'modifier') creer(await modele(id));
  });
  async function importer(texte) {
    let m; try { m = valider(JSON.parse(texte)); } catch (e) { avis(e instanceof SyntaxError ? "Ce fichier n'est pas un widget Fast Web Start." : e.message); return; }
    if (LIVRES.includes(m.id)) m.id = m.id.slice(0, 34) + '-perso';
    const deja = etat.miens.find((x) => x.id === m.id);
    if (deja && JSON.stringify(deja) !== JSON.stringify(m)) { m.id = `${m.id.slice(0, 32)}-${Date.now().toString(36).slice(-5)}`; m.nom = `${m.nom.slice(0, 56)} (2)`; } // celui d'ici, peut-être retouché, reste
    await enregistrer(m); annoncer(`${m.nom} importé.`);
  }
  async function enregistrer(m) {
    const i = etat.miens.findIndex((x) => x.id === m.id); if (i < 0) etat.miens.push(m); else etat.miens[i] = m;
    if (etat.poses.some((p) => p.id === m.id)) { sauver(); await poser(); lister(); } else await ajouter(m.id);
  }

  // ---------------------------------------------------------------- créer
  const EXEMPLE = `<style>
  body { display: grid; place-items: center; font: 600 15px system-ui; }
  #jours { font-size: 44px; }
</style>
<div id="jours"></div><div id="mot"></div>
<script>
  // widget.options, widget.theme et widget.quand() viennent de la page
  function dessiner() {
    const fin = new Date(new Date().getFullYear() + 1, 0, 1);
    document.body.style.color = widget.theme.texte;
    jours.textContent = Math.ceil((fin - Date.now()) / 864e5);
    mot.textContent = widget.options.mot;
  }
  dessiner();
  widget.quand('theme', dessiner);
  widget.quand('options', dessiner);
</scr` + `ipt>`;
  const OPTIONS = '[\n  { "cle": "mot", "nom": "Texte", "type": "texte", "defaut": "jours avant le Nouvel An" }\n]';
  let atelier = null, essai = null, minuteur, base = null, depart = '';
  const champs = () => $$('input, textarea', atelier), saisie = () => champs().map((x) => x.value).join('\n');
  const brouillons = new Map(); // par widget, '' pour un nouveau : ce qui a été tapé sans être enregistré
  function construireAtelier() {
    atelier = document.createElement('dialog'); atelier.id = 'atelier'; atelier.setAttribute('aria-labelledby', 'at-titre');
    atelier.innerHTML = `<form method="dialog"><div class="d-tete"><h1 id="at-titre">Créer un widget</h1>${croix}</div><div class="d-champs"><p><label for="at-nom">Nom</label><input id="at-nom" type="text" maxlength="60" required></p><p><label for="at-auteur">Auteur</label><input id="at-auteur" type="text" maxlength="80"></p><p><label for="at-l">Largeur</label><input id="at-l" type="number" min="40" max="900" required></p><p><label for="at-h">Hauteur</label><input id="at-h" type="number" min="40" max="900" required></p></div><div class="ed-corps"><div class="ed-gauche"><label for="at-html">Code du widget, en HTML, CSS et JavaScript</label><textarea id="at-html" spellcheck="false"></textarea><label for="at-options">Réglages proposés, en JSON</label><textarea id="at-options" spellcheck="false" rows="4"></textarea></div><div class="ed-droite"><p id="at-bilan" role="status">Aperçu</p><div id="at-vue"></div></div></div><div class="d-pied"><button type="button" class="lien" id="at-exporter">Exporter</button><span></span><button type="button" data-fermer>Annuler</button><button type="submit" class="principal">Enregistrer</button></div></form>`;
    document.body.append(atelier); FWS.glisser(atelier);
    atelier.addEventListener('input', () => { clearTimeout(minuteur); minuteur = setTimeout(voirEssai, 300); });
    // croix et Annuler : le clic remonte jusqu'à app.js, qui ferme la fenêtre
    atelier.addEventListener('close', () => {
      clearTimeout(minuteur); essai?.finir(); essai = null; if (saisie() === depart) return;
      const m = base; brouillons.set(m?.id || '', champs().map((x) => x.value)); avis('Widget non enregistré.', 'Le reprendre', () => creer(m));
    });
    $('#at-exporter').onclick = () => { const m = lireAtelier(); if (m) FWS.telecharger(`${m.id}.widget.json`, JSON.stringify(m, null, 1)); };
    $('form', atelier).addEventListener('submit', (e) => { const m = lireAtelier(); if (!m) { e.preventDefault(); return; } depart = saisie(); brouillons.delete(base?.id || ''); enregistrer(m); annoncer(`${m.nom} enregistré.`); });
  }
  function lireAtelier() {
    const v = (id) => $('#at-' + id).value;
    try {
      let options = []; if (v('options').trim()) { try { options = JSON.parse(v('options')); } catch { throw new Error('Les réglages ne sont pas du JSON valable.'); } }
      const nom = v('nom').trim() || 'Mon widget', mien = base && etat.miens.includes(base), l = Number(v('l')), h = Number(v('h'));
      const id = mien ? base.id : `${nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'widget'}-${jeton}`;
      return valider({ ...(base || {}), fwsWidget: 1, id, nom, auteur: v('auteur').trim(), taille: { min: Math.min(l, base?.taille.min ?? Math.round(l / 2)), max: Math.max(l, base?.taille.max ?? l * 2), ratio: base?.taille.ratio ?? true, l, h }, options, html: v('html') });
    } catch (e) { $('#at-bilan').textContent = e.message; return null; }
  }
  function voirEssai() {
    const m = lireAtelier(); essai?.finir(); essai = null; if (!m) return;
    $('#at-bilan').textContent = 'Aperçu';
    essai = cadre(m, reglages(m, {})); essai.erreur = (t) => { $('#at-bilan').textContent = t; };
    essai.f.style.cssText = `width:${m.taille.l}px;height:${m.taille.h}px`; $('#at-vue').append(essai.f);
  }
  let jeton = '';
  function creer(m, neuf) {
    if (!atelier) construireAtelier();
    base = m || null; jeton = Date.now().toString(36).slice(-5);
    $('#at-titre').textContent = m ? `Modifier ${m.nom}` : 'Créer un widget';
    $('#at-nom').value = m ? m.nom + (etat.miens.includes(m) ? '' : ' (copie)') : 'Compte à rebours'; $('#at-auteur').value = m?.auteur || '';
    $('#at-l').value = m?.taille.l ?? 200; $('#at-h').value = m?.taille.h ?? 120; $('#at-html').value = m?.html ?? EXEMPLE; $('#at-options').value = m ? JSON.stringify(m.options, null, 1) : OPTIONS;
    depart = saisie(); const cle = m?.id || '', b = !neuf && brouillons.get(cle); brouillons.delete(cle);
    if (b) champs().forEach((x, i) => { x.value = b[i]; });
    if (!atelier.open) atelier.showModal(); voirEssai(); if (b) avis('Brouillon repris.', 'Repartir du modèle', () => creer(m, true));
  }

  document.addEventListener('fws-widgets', (e) => { if (e.detail?.poses) { etat = lireEtat(e.detail); sauver(); poser(); } });
  addEventListener('storage', (e) => { if (e.key === 'fws-widgets') { etat = lireEtat(memoire.lire('fws-widgets', null)); poser(); } });
  // Les widgets arrivent après la page : ils ne retardent jamais son affichage
  const lancer = () => ('requestIdleCallback' in window ? requestIdleCallback(poser, { timeout: 800 }) : setTimeout(poser, 50));
  if (document.readyState === 'complete') lancer(); else addEventListener('load', lancer, { once: true });
  /** Depuis les réglages : ouvre le code d'un exemple. L'enregistrer en fait une copie, posée sur la page. */
  async function partir(id) { const m = await modele(id); if (m) creer(m); }
  return { ouvrir, partir };
})();
