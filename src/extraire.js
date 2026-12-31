/*
 * extraire.js : retrouve les liens et leurs titres dans n'importe quel texte collé.
 * JSON (même approximatif : clés sans guillemets, virgules en trop, `var X = …`), marque-pages Chrome et Firefox,
 * HTML, OPML, RSS, Atom, XBEL, sitemap, Markdown, CSV, tableau copié, YAML simple, texte libre.
 * Aucune dépendance, aucun accès à la page : le même fichier sert au navigateur, à l'extension et aux tests Node.
 *
 * Extraire.lire(texte, connus) → { format, liens: [{ u, t, r, g }], ecartes }
 *   u : adresse · t : titre · r : adresse de recherche avec {R} · g : dossier ou rubrique d'origine
 */
const Extraire = (() => {
  'use strict';

  const TITRE_MAX = 80;
  const CLES_URL = ['htmlurl', 'href', 'url', 'uri', 'link', 'lien', 'adresse', 'address', 'loc', 'website', 'site', 'homepage', 'u', 'xmlurl'];
  const CLES_TITRE = ['title', 'titre', 'name', 'nom', 'label', 'text', 'texte', 'shortname', 't', 'n', 'tips', 'description'];
  const CLES_RECHERCHE = ['result', 'search', 'recherche', 'searchurl', 'search_url', 'template', 'r'];
  const CLES_NEUTRES = new Set(['children', 'data', 'items', 'item', 'links', 'liens', 'l', 'cartes', 'cards', 'bookmarks', 'roots',
    'entries', 'results', 'sites', 'list', 'body', 'outline', 'outlines', 'urls', 'favoris', 'feed', 'channel']);
  const EXTENSIONS = 'com|fr|org|net|io|ai|dev|app|tv|fm|eu|be|ch|ca|uk|de|es|it|pt|nl|lu|info|me|co|gg|to|xyz|cat|bzh|paris|shop|blog|cloud|tech|social|gouv|news|link|page|site|online|studio|design|garden|earth|wiki|us|jp|pl|se|no|dk|fi|at|cz|ie|in|br|au|nz|sh|ly|so|gl|re|nc|pf';

  // Une adresse avec son protocole, « www. » compris. Les accolades restent : {R} marque la place des mots cherchés.
  const MOTIF_URL = '(?:(?:https?|ftp):\\/\\/|mailto:|www\\.)[^\\s<>"“”«»`\\\\^|]+';
  const MOTIF_NU = `(?<![\\w@./-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:${EXTENSIONS})(?![\\w-])(?:[/?#][^\\s<>"“”«»\`|]*)?`;
  const RE_AVEC = new RegExp(MOTIF_URL, 'gi');
  const RE_NU = new RegExp(MOTIF_NU, 'gi');
  const RE_ENTIERE = new RegExp(`^(?:${MOTIF_URL}|${MOTIF_NU})$`, 'i');

  // ---------------------------------------------------------------- petites briques

  const NOMMEES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë',
    agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', icirc: 'î', iuml: 'ï', ugrave: 'ù', ucirc: 'û', rsquo: '’', lsquo: '‘',
    laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', middot: '·', Eacute: 'É', copy: '©', reg: '®', trade: '™' };
  function decoder(s) {
    if (!s.includes('&')) return s;
    return s.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (tout, hex, dec, nom) => {
      if (nom) return NOMMEES[nom] ?? tout;
      const n = hex ? parseInt(hex, 16) : Number(dec);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : tout;
    });
  }

  function adresse(brut) {
    if (typeof brut !== 'string') return '';
    let s = decoder(brut).trim().replace(/^[<("'[]+/, '').replace(/[>"'\]]+$/, '');
    s = s.replace(/\{searchTerms\??\}|\{query\}|\{q\}|%s(?![\da-z])/gi, '{R}').replace(/%7BR%7D/gi, '{R}');
    s = s.replace(/[.,;:!'’»*]+$/, '');
    while (s.endsWith(')') && (s.match(/\(/g) || []).length < (s.match(/\)/g) || []).length) s = s.slice(0, -1);
    if (!RE_ENTIERE.test(s)) return '';
    if (!/^(https?|ftp|mailto):/i.test(s)) s = 'https://' + s;
    try {
      new URL(s.replaceAll('{R}', 'R'));
    } catch { return ''; }
    return s;
  }

  /** Une adresse déjà enregistrée : rendue telle quelle si elle est utilisable, vide sinon (« javascript: », « data: »…). */
  function exacte(brut) {
    if (typeof brut !== 'string') return '';
    const s = brut.trim().replace(/\s/g, encodeURIComponent);
    try { return /^(?:https?|ftp|mailto):$/.test(new URL(s.replaceAll('{R}', 'R')).protocol) ? s : ''; } catch { return ''; }
  }

  /** Forme de comparaison : sans protocole, sans www, sans barre finale. */
  function cle(u) {
    return u.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').replace(/^[^/?#]+/, (h) => h.toLowerCase());
  }
  function hote(u) {
    try { return new URL(u.replaceAll('{R}', 'R')).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
  }
  const domaine = (h) => h.split('.').slice(-2).join('.');

  function nettoyer(titre) {
    let s = decoder(String(titre ?? '')).replace(/<[^>]*>/g, ' ').replace(/[*_~`]{2,}|`/g, '').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(?:[-*•–—>#|]+\s+|\d+[.)]\s+|\[[ x]\]\s+)+/i, '');
    s = s.replace(/^(?:(?:title|titre|name|nom|text|texte|label|url|href|link|lien|adresse|site)\s*[:=]\s*)+/i, '');
    s = s.replace(/^[\s:;,=>→|•–—("'[«-]+/, '').replace(/[\s:;,=>→|•–—("'[«<-]+$/, '').trim();
    if (/^(url|href|link|lien|title|titre|http|https|et|ou|voir|sur|and|ici|here|clic|cliquez ici)$/i.test(s)) return '';
    if (/["”»)\]]$/.test(s) && !/["“«([]/.test(s)) s = s.replace(/["”»)\]]+$/, '');
    if (!/[\p{L}\p{N}]/u.test(s) || s.length > TITRE_MAX) return '';
    return s;
  }

  /** Titre de secours tiré du domaine : https://www.mon-site.fr/x → « Mon-site ». */
  function nomDeDomaine(u) {
    if (/^mailto:/i.test(u)) return u.slice(7).split('?')[0];
    const h = hote(u), bouts = h.split('.');
    if (bouts.length > 2 && /^(m|fr|en|app|web|my)$/.test(bouts[0])) bouts.shift();
    if (bouts.length > 1) bouts.pop();
    if (bouts.length > 1 && /^(co|com|gouv|org|ac)$/.test(bouts.at(-1))) bouts.pop();
    const n = bouts.reverse().slice(0, 2).join(' ');
    return n ? n[0].toUpperCase() + n.slice(1) : u;
  }

  // ---------------------------------------------------------------- JSON, même approximatif

  /** Lit une suite de valeurs JSON ou de littéraux JavaScript. Lève une erreur au premier signe étranger. */
  function lireJson(s) {
    let i = 0;
    const faute = () => { throw new SyntaxError('JSON illisible, position ' + i); };
    const blanc = () => {
      for (;;) {
        while (i < s.length && /[\s\uFEFF]/.test(s[i])) i++;
        if (s.startsWith('//', i)) { while (i < s.length && s[i] !== '\n') i++; } else if (s.startsWith('/*', i)) { const f = s.indexOf('*/', i + 2); i = f < 0 ? s.length : f + 2; } else return;
      }
    };
    const ECH = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' };
    const texte = () => {
      const q = s[i++]; let o = '';
      while (i < s.length && s[i] !== q) {
        if (s[i] !== '\\') { o += s[i++]; continue; }
        const c = s[++i]; i++;
        if (c === 'u') { o += String.fromCharCode(parseInt(s.substr(i, 4), 16) || 63); i += 4; } else if (c === 'x') { o += String.fromCharCode(parseInt(s.substr(i, 2), 16) || 63); i += 2; } else o += ECH[c] ?? c ?? '';
      }
      if (i >= s.length) faute();
      i++; return o;
    };
    const mot = () => { const m = /^[\w$.+-]+/.exec(s.slice(i, i + 200)); if (!m) faute(); i += m[0].length; return m[0]; };
    const valeur = (prof) => {
      if (prof > 200) faute();
      blanc();
      const c = s[i];
      if (c === '"' || c === "'" || c === '`') return texte();
      if (c === '[') {
        i++; const a = [];
        for (;;) { blanc(); if (s[i] === ']') { i++; return a; } if (s[i] === ',') { i++; continue; } a.push(valeur(prof + 1)); blanc(); if (s[i] !== ',' && s[i] !== ']') faute(); }
      }
      if (c === '{') {
        i++; const o = [];
        for (;;) {
          blanc(); if (s[i] === '}') { i++; return new Map(o); } if (s[i] === ',') { i++; continue; }
          const k = /["'`]/.test(s[i]) ? texte() : mot(); blanc(); if (s[i++] !== ':') faute();
          o.push([k, valeur(prof + 1)]); blanc(); if (s[i] !== ',' && s[i] !== '}') faute();
        }
      }
      const m = mot();
      if (/^(true|false|null|undefined)$/.test(m)) return m === 'true' ? true : m === 'false' ? false : null;
      if (/^[-+]?[\d.]+(e[-+]?\d+)?$/i.test(m)) return Number(m);
      return faute();
    };
    const suite = [];
    for (;;) {
      blanc(); while (/[;,)]/.test(s[i] || '')) { i++; blanc(); }
      if (i >= s.length) return suite;
      const m = /^(?:export\s+default\s+|module\.exports\s*=\s*|(?:var|let|const)\s+[\w$]+\s*=\s*|[\w$.]+\s*=\s*)/.exec(s.slice(i, i + 200));
      if (m) i += m[0].length;
      suite.push(valeur(0));
    }
  }

  function depuisJson(texte) {
    const out = [];
    const visiter = (v, g) => {
      if (typeof v === 'string') {
        const u = adresse(v);
        if (u) out.push({ u, t: '', r: '', g }); else if (/https?:\/\//i.test(v)) depuisTexte(v).forEach((x) => out.push({ ...x, g: x.g || g }));
        return;
      }
      if (Array.isArray(v)) {
        const mots = v.filter((x) => typeof x === 'string' && x);
        if (mots.length === v.length || (v.length <= 4 && mots.length >= v.length - 1 && !v.some((x) => x && typeof x === 'object'))) {
          const urls = mots.map(adresse), pages = urls.filter((u) => u && !u.includes('{R}')), rech = urls.find((u) => u.includes('{R}')) || '';
          const titre = mots.find((x, k) => !urls[k]);
          if (mots.length <= 4 && titre !== undefined && pages.length === 1) { out.push({ u: pages[0], t: nettoyer(titre), r: rech, g }); return; }
        }
        v.forEach((x) => visiter(x, g));
        return;
      }
      if (!(v instanceof Map)) return;
      const bas = new Map([...v].map(([k, x]) => [k.toLowerCase(), x]));
      let u = '', cu = '';
      for (const k of CLES_URL) { const a = adresse(bas.get(k)); if (a && !a.includes('{R}')) { u = a; cu = k; break; } }
      let r = '';
      for (const k of [...CLES_RECHERCHE, ...CLES_URL]) { const a = k === cu ? '' : adresse(bas.get(k)); if (a.includes('{R}')) { r = a; break; } }
      let t = '';
      for (const k of CLES_TITRE) { const x = bas.get(k); if (typeof x === 'string' && k !== cu && (t = nettoyer(x))) break; }
      if (u || r) out.push({ u, t, r, g });
      for (const [k, x] of v) {
        const neutre = CLES_NEUTRES.has(k.toLowerCase()) || /^\d+$/.test(k);
        if (x && typeof x === 'object') visiter(x, (neutre || u) ? (t || g) : (nettoyer(k) || t || g));
        else if (!u && !r && typeof x === 'string') { const a = adresse(x); if (a) out.push({ u: a, t: nettoyer(k), r: '', g: t || g }); }
      }
    };
    lireJson(texte).forEach((v) => visiter(v, ''));
    return out;
  }

  // ---------------------------------------------------------------- HTML et XML

  const RE_BALISE = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|<[!?][^>]*>|[^<]+|</g;
  function attributs(s) {
    const o = {};
    for (const m of s.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) o[m[1].toLowerCase()] = decoder(m[2] ?? m[3] ?? m[4] ?? '');
    return o;
  }

  function depuisHtml(texte) {
    const out = [], pile = [];
    let g = '', titreG = null, lien = null, muet = '';
    for (const m of texte.matchAll(RE_BALISE)) {
      const nom = (m[3] || '').toLowerCase(), ferme = m[2] === '/';
      if (muet) { if (ferme && nom === muet) muet = ''; continue; }
      if (!nom) {
        const brut = m[1] ?? (m[0][0] === '<' && m[0].length > 1 ? '' : m[0]);
        if (lien) lien.t += brut; else if (titreG !== null) titreG += brut;
        continue;
      }
      if (nom === 'script' || nom === 'style') { if (!ferme) muet = nom; continue; }
      if (nom === 'a') {
        if (lien) { if (lien.u) out.push({ u: lien.u, t: nettoyer(lien.t) || nettoyer(lien.secours), r: lien.u.includes('{R}') ? lien.u : '', g }); lien = null; }
        if (!ferme) { const a = attributs(m[4]); lien = { u: adresse(a.href || ''), t: '', secours: a.title || a['aria-label'] || '' }; }
      } else if (lien) { if (nom === 'img') lien.secours ||= attributs(m[4]).alt || ''; else lien.t += ' '; } else if (/^(h[1-6]|summary|legend|caption)$/.test(nom)) {
        if (!ferme) titreG = ''; else if (titreG !== null) { const t = nettoyer(titreG); if (t) g = t; titreG = null; }
      } else if (nom === 'dl') { if (!ferme) pile.push(g); else g = pile.length > 1 ? (pile.pop(), pile.at(-1)) : (pile.pop() ?? ''); }
    }
    if (lien?.u) out.push({ u: lien.u, t: nettoyer(lien.t) || nettoyer(lien.secours), r: '', g });
    return out;
  }

  function depuisXml(texte) {
    const racine = { nom: '', a: {}, txt: '', e: [] }, pile = [racine];
    for (const m of texte.matchAll(RE_BALISE)) {
      const ici = pile.at(-1);
      if (m[3]) {
        const nom = m[3].toLowerCase().replace(/^.*:/, '');
        if (m[2]) { const k = pile.findLastIndex((n) => n.nom === nom); if (k > 0) pile.length = k; continue; }
        const n = { nom, a: attributs(m[4]), txt: '', e: [] };
        ici.e.push(n);
        if (!/\/\s*$/.test(m[4])) pile.push(n);
      } else if (m[1] !== undefined) ici.txt += m[1]; else if (m[0][0] !== '<') ici.txt += decoder(m[0]);
    }
    const out = [];
    const visiter = (n, g) => {
      let u = '', r = '', t = ''; const pris = new Set();
      const garder = (brut) => { const a = adresse(brut); if (a.includes('{R}')) r ||= a; else u ||= a; return a; };
      for (const k of CLES_URL) if (n.a[k]) garder(n.a[k]);
      if (n.a.template) garder(n.a.template);
      for (const f of n.e) {
        if (!CLES_URL.includes(f.nom) && !CLES_RECHERCHE.includes(f.nom)) continue;
        if (f.nom === 'link' && f.a.rel && f.a.rel !== 'alternate') { pris.add(f); continue; }
        if (!f.e.length && garder(f.txt.trim() || f.a.href || f.a.template || f.a.url || '')) pris.add(f);
      }
      for (const k of ['title', 'text', 'name', 'label', 'nom', 'titre']) if ((t = nettoyer(n.a[k]))) break;
      if (!t) for (const f of n.e) if (CLES_TITRE.includes(f.nom) && !f.e.length && (t = nettoyer(f.txt))) break;
      if (!t && u && !n.e.length) t = nettoyer(n.txt);
      if (!u && !r && !n.e.length && !CLES_TITRE.includes(n.nom)) garder(n.txt.trim());
      if (u || r) out.push({ u, t, r, g });
      n.e.forEach((f) => pris.has(f) || visiter(f, u || r || !t ? (n.nom === 'channel' && t) || g : t));
    };
    visiter(racine, '');
    return out;
  }

  // ---------------------------------------------------------------- Markdown, CSV, texte libre

  const RE_MD = /\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?((?:[^\s()<>]|\([^\s()]*\))+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
  function cellules(ligne, sep) {
    const out = []; let c = '', q = false;
    for (let i = 0; i < ligne.length; i++) {
      const x = ligne[i];
      if (x === '"' && (q || !c.trim())) { if (q && ligne[i + 1] === '"') { c += '"'; i++; } else q = !q; } else if (x === sep && !q) { out.push(c.trim()); c = ''; } else c += x;
    }
    out.push(c.trim());
    return out;
  }

  /**
   * « https://… Titre », la forme de l'éditeur : l'adresse s'arrête au premier blanc, le reste est le titre, gardé presque
   * tel quel (« (Perso) Mail », « [Pro] CRM », « 1. Banque »). Rend null si la ligne n'a pas cette forme.
   */
  const RE_DIRECT = /^\s*((?:https?|ftp):\/\/(?:[^\s;|?]|;(?=[\w.-]+=))+(?:\?(?:[^\s;]|;(?=[\w.-]+=))*)?|mailto:[^\s;]+)[ \t]+(\S.*)$/i;
  function ligneDirecte(ligne) {
    const m = RE_DIRECT.exec(ligne);
    if (!m || new RegExp(MOTIF_URL, 'i').test(m[2]) || /^\w+:\/\/[^/?#]*,/.test(m[1]) || /\{(?:R|q|query|searchTerms\??)\}|%s(?![\da-z])|%7BR%7D/i.test(m[1])) return null;
    let a = decoder(m[1]).replace(/[,:;!'"»*>]+$/, '');
    while (a.endsWith(')') && a.split('(').length < a.split(')').length) a = a.slice(0, -1);
    const u = exacte(a);
    if (!u) return null;
    let t = decoder(m[2]).replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(?:[-–—:=>→|•;,]+\s+)+/, '').replace(/(?:\s*[|;,]|\s+[-–—])+$/, '');
    t = t.replace(/^"([^"]*)"$|^“([^”]*)”$|^«\s*([^»]*?)\s*»$|^\(([^()]*)\)$/, (tout, ...g) => g.slice(0, 4).find((x) => x !== undefined)).trim();
    return { u, t: nettoyer(t.slice(0, TITRE_MAX)) && t.length <= 2 * TITRE_MAX ? t : '', r: '' };
  }

  /** Une ligne → { liens, reste } ; reste : le texte d'une ligne qui n'a pas d'adresse. */
  function lireLigne(ligne, refs) {
    const liens = [];
    let s = ligne.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
    s = s.replace(RE_MD, (tout, t, u) => { const a = adresse(u); if (!a) return tout; liens.push({ u: a, t: nettoyer(t), r: '' }); return ' '; });
    if (refs.size) s = s.replace(/\[([^\]]+)\](?:\[([^\]]*)\])?/g, (tout, t, k) => { const a = refs.get((k || t).toLowerCase()); if (!a) return tout; liens.push({ u: a, t: nettoyer(t), r: '' }); return ' '; });
    if (liens.length && !/https?:\/\//i.test(s)) return { liens, reste: '' };

    const direct = liens.length ? null : ligneDirecte(s);
    if (direct) return { liens: [direct], reste: '' };
    if (!/^\s*(?:(?:https?|ftp):\/\/|mailto:)[^\s;]+[ \t]+[^\s;|]/i.test(s) || /https?:\/\/.*https?:\/\//i.test(s)) {
      for (const sep of ['\t', ';', '|', ',']) {
        if (!s.includes(sep)) continue;
        const c = cellules(s.replace(/^\s*\|/, '').replace(/\|\s*$/, ''), sep).filter(Boolean), a = c.map((x) => adresse(x));
        const pages = a.filter((x) => x && !x.includes('{R}')), t = c.find((x, i) => !a[i] && nettoyer(x) && /\p{L}/u.test(x) && !/https?:\/\//i.test(x));
        if (c.length < 2 || pages.length !== 1 || t === undefined) continue;
        liens.push({ u: pages[0], t: nettoyer(t), r: a.find((x) => x.includes('{R}')) || '' });
        return { liens, reste: '' };
      }
    }
    let trouves = [...s.matchAll(RE_AVEC)];
    if (!trouves.length) trouves = [...s.matchAll(RE_NU)];
    const valides = trouves.map((m) => ({ u: adresse(m[0]), i: m.index, f: m.index + m[0].length })).filter((m) => m.u);
    if (!valides.length) return { liens, reste: liens.length ? '' : s };
    const devant = nettoyer(s.slice(0, valides[0].i)) !== '';
    valides.forEach((m, k) => {
      const t = devant ? s.slice(k ? valides[k - 1].f : 0, m.i) : s.slice(m.f, valides[k + 1]?.i ?? s.length);
      if (m.u.includes('{R}') && liens.length && domaine(hote(liens.at(-1).u)) === domaine(hote(m.u))) liens.at(-1).r = m.u;
      else liens.push({ u: m.u.includes('{R}') ? '' : m.u, t: nettoyer(t), r: m.u.includes('{R}') ? m.u : '' });
    });
    return { liens, reste: '' };
  }

  function depuisTexte(texte) {
    const refs = new Map();
    const lignes = texte.replace(/^\s*\[([^\]]+)\]:\s*<?(\S+?)>?(?:\s+["'(].*)?\s*$/gm, (tout, k, u) => { const a = adresse(u); if (!a) return tout; refs.set(k.toLowerCase(), a); return ''; }).split(/\r\n?|\n/);
    // Trois sortes de lignes : seule (adresse sans titre), titre (texte sans adresse), faite (complète ou vide)
    const suite = lignes.map((brut) => {
      if (!brut.trim()) return { vide: true };
      const rubrique = /^\s*(?:#{1,6}\s+(.+?)#*|={2,}\s*(.+?)\s*={2,})\s*$/.exec(brut);
      if (rubrique && !/https?:\/\//i.test(brut)) return { rubrique: nettoyer(rubrique[1] || rubrique[2]) };
      const { liens, reste } = lireLigne(brut, refs);
      if (/^\s/.test(brut) && liens.length === 1 && !liens[0].u && !liens[0].t) liens[0].suite = true; // ligne en retrait : la recherche du lien du dessus
      if (liens.length) return { liens, seule: liens.length === 1 && !liens[0].t && liens[0].u !== '' };
      if (/^\s*(\[InternetShortcut\]|IconFile=|[-|:\s]+|[{}[\]();,]+)\s*$/i.test(brut) || /^\W*(titre|title|name|nom|url|lien|adresse)\W*[,;\t|]/i.test(brut)) return {};
      const section = /^\s*\[([^\]]+)\]\s*$/.exec(brut);
      return section ? { rubrique: nettoyer(section[1]) } : { titre: nettoyer(reste) };
    });
    let avant = 0, apres = 0;
    suite.forEach((x, i) => { if (x.seule) { if (suite[i - 1]?.titre) avant++; if (suite[i + 1]?.titre) apres++; } });
    const premier = suite.find((x) => x.seule || x.titre);
    const pas = avant > apres || (avant === apres && premier?.titre) ? -1 : 1;
    suite.forEach((x, i) => { const v = suite[i + pas]; if (x.seule && v?.titre && !v.pris) { x.liens[0].t = v.titre; v.pris = true; } });
    const out = []; let g = '';
    suite.forEach((x) => {
      if (x.rubrique) g = x.rubrique; else if (x.titre && !x.pris && x.titre.length <= 40) g = x.titre;
      x.liens?.forEach((l) => out.push({ ...l, g }));
    });
    return out;
  }

  // ---------------------------------------------------------------- assemblage

  /** retouchees : les liens connus dont la ligne a changé. Deux liens de même adresse dans une carte y restent, même si l'un change de titre. */
  function finir(bruts, retouchees = []) {
    const liens = [], vus = new Map(), surs = new Set(bruts.filter((b) => b.sur).map((b) => cle(b.u))); let ecartes = 0;
    for (const b of bruts) {
      if (b.sur) { liens.push({ u: b.u, t: b.t, r: b.r, g: b.g, sue: b.sue }); continue; }
      if (!b.u && b.r) {
        const p = liens.at(-1);
        if (p && !p.r && (b.suite || domaine(hote(p.u)) === domaine(hote(b.r)))) { p.r = b.r; continue; }
        b.u = new URL(b.r.replaceAll('{R}', 'R')).origin + '/';
      }
      if (!b.u) continue;
      if (b.u.includes('{R}')) { b.r ||= b.u; b.u = new URL(b.u.replaceAll('{R}', 'R')).origin + '/'; }
      const k = cle(b.u), deja = vus.get(k);
      if (surs.has(k)) {
        const i = b.neuf ? -1 : retouchees.findIndex((c) => cle(c.u) === k); if (i < 0) { ecartes++; continue; }
        const [c] = retouchees.splice(i, 1); liens.push({ u: b.u, t: b.t || '', r: b.r || '', g: b.g || '', sue: c.r || '' }); continue;
      }
      if (deja) { deja.t ||= b.t; deja.r ||= b.r; ecartes++; continue; }
      const l = { u: b.u, t: b.t || '', r: b.r || '', g: b.g || '' };
      vus.set(k, l); liens.push(l);
    }
    return { liens, ecartes };
  }

  /** Un bloc sans lien connu → { format, bruts }. */
  function lireBloc(bloc) {
    let s = bloc.trim();
    const cloture = /^```[\w-]*\s*\n([\s\S]*?)\n```\s*$/.exec(s);
    if (cloture) s = cloture[1].trim();
    const essais = [];
    if (/^(?:[[{]|\/[/*]|(?:var|let|const|export|module)\b|[\w$.]+\s*=\s*[[{])/.test(s)) essais.push(['JSON', depuisJson]);
    if (/<a\s[^>]*href/i.test(s)) essais.push(['HTML', depuisHtml]);
    else if (/^\s*<[?!a-z]/i.test(s) && /<\/|\/>/.test(s)) essais.push(['XML', depuisXml]);
    essais.push([/\]\(\s*<?(?:https?:|www\.)|^\s*\[[^\]]+\]:\s*<?http/im.test(s) ? 'Markdown' : 'texte', depuisTexte]);
    for (const [format, f] of essais) {
      let bruts = [];
      try { bruts = f(s); } catch { /* pas ce format-là : on passe au suivant */ }
      if (bruts.some((b) => b.u || b.r)) return { format, bruts };
    }
    return { format: '', bruts: [] };
  }

  /**
   * connus : les liens affichés par l'éditeur avant la saisie. Une de leurs lignes laissée intacte est reprise mot pour mot,
   * quels que soient sa longueur et ses signes ; seul ce qui a changé passe par la lecture.
   * Un lien connu marqué « neuf » vient d'être collé : il est lu mot pour mot aussi, mais s'efface devant le même lien déjà là.
   */
  function lire(texte, connus = []) {
    const parLigne = new Map(), bruts = []; let format = '', bloc = [], haut = null, dossier = '';
    for (const c of connus) { const l = `${c.u} ${c.t}`.trim(); parLigne.set(l, [...(parLigne.get(l) || []), c]); }
    const vider = () => {
      if (!bloc.join('').trim()) { bloc = []; return; }
      const b = lireBloc(bloc.join('\n'));
      if (haut && b.bruts[0] && !b.bruts[0].u && /^\s/.test(bloc.find((x) => x.trim()))) b.bruts[0].suite = true;
      for (const x of b.bruts) x.g ||= dossier;
      for (const x of bloc) { const m = /^\s*#{1,6}\s+(.+?)#*\s*$/.exec(x); if (m) dossier = nettoyer(m[1]) || dossier; }
      format ||= b.format; bruts.push(...b.bruts); bloc = []; haut = null;
    };
    for (const ligne of String(texte ?? '').replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
      if (haut?.c.r && !bloc.length && ligne.trim() === haut.c.r && /^\s/.test(ligne)) { haut.b.r = haut.c.r; continue; }
      const c = parLigne.get(ligne.trim())?.shift();
      if (!c) { bloc.push(ligne); continue; }
      vider();
      haut = { c, b: { u: c.u, t: c.t, r: '', g: dossier, sur: !c.neuf, neuf: c.neuf, sue: c.r || '' } };
      bruts.push(haut.b); format ||= 'texte';
    }
    vider();
    const r = finir(bruts, [...parLigne.values()].flat().filter((c) => !c.neuf));
    return { format: r.liens.length ? format : '', ...r };
  }

  /** Complète titres et recherches manquants depuis des liens connus, puis depuis le nom de domaine. */
  function completer(liens, connus = [], avecRecherche = true) {
    const parCle = new Map([...connus].reverse().map((c) => [cle(c.u), c])); // le premier de la liste l'emporte
    return liens.map((l) => {
      const c = parCle.get(cle(l.u));
      return { u: l.u, t: l.t || c?.t || nomDeDomaine(l.u), r: l.r || (avecRecherche ? l.sue ?? (c?.r || '') : '') }; // sue : la recherche de cette ligne-là, même si une autre a la même adresse
    });
  }

  /** La forme éditable d'une carte : une adresse et son titre par ligne. */
  function enTexte(liens, avecRecherche = false) {
    return liens.map((l) => `${l.u} ${l.t}${avecRecherche && l.r ? `\n    ${l.r}` : ''}`).join('\n');
  }

  return { lire, completer, enTexte, adresse, exacte, cle, hote, nomDeDomaine };
})();
if (typeof module !== 'undefined') module.exports = Extraire;
