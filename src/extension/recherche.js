/*
 * recherche.js : reconnaît une page de résultats et en tire l'adresse de recherche du site, avec {R} à la place des mots cherchés.
 * « youtube.com/results?search_query=jazz », titre « jazz - YouTube » → { mots: 'jazz', r: '…?search_query={R}', accueil: 'https://www.youtube.com/' }.
 * Une adresse de résultats porte souvent des jetons de session et des numéros de page : seuls les réglages courts et lisibles restent.
 */
function reconnaitreRecherche(adresse, titre = '') {
  const u0 = (x) => x.split(/[?#]/)[0];
  // Ces noms-là ne servent qu'à chercher ; les autres servent aussi à autre chose (?p=12, ?s=20) et demandent une preuve
  const SURS = /^(q|query|qry|search|searchterms?|search[_-]?(query|terms?|text|word|for|keywords?)|quicksearch|keywords?|field-keywords|_nkw|kw|recherche|rech|mots?|mots?[_-]?cles?|requete|phrase|text|texte|termes?|terms?|request|pattern|wd|ntt|find_desc)$/i;
  const DOUTEUX = /^(s|p|k|w|st|sq|qs)$/i, CHEMIN = /^(search|recherches?|rechercher|chercher|find|resultats?|results?)$/i;
  const JETES = /^(utm_.*|start|offset|from|first|ref|ref_|source|src|sourceid|client|rlz|sxsrf|ei|ved|uact|oq|aqs|gs_.*|sca_.*|sclient|crid|sprefix|qid|ie|oe|biw|bih|dpr|sid|session.*|token|csrf.*|nonce|cx|form|cvid|pq|sc|sk|sp)$/i;
  const AUTRES = /^(title|titre|slug|id|lang|hl|locale|type|cat.*|tag|list|user.*)$/i, RESULTATS = /recherch|search|result|trouv/i.test(`${u0(adresse)} ${titre}`); // un nom inconnu ne compte que sur une page qui se dit page de résultats
  const NON = /^(advanced|avancee?|new|index|results?|resultats?|latest|top|all|tags?|users?)(\.\w+)?$/i;
  const plat = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  let u; try { u = new URL(adresse); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const mots = (v) => v.trim().length > 0 && v.length <= 120 && !/:\/\//.test(v) && plat(v) !== '', dansTitre = (v) => plat(v).length > 1 && ` ${plat(titre)} `.includes(` ${plat(v)} `);
  const params = [...u.searchParams], accueil = u.origin + '/', enc = encodeURIComponent;
  const lettre = (v) => /\p{L}/u.test(v), prouve = ([k, v]) => DOUTEUX.test(k) && mots(v) && lettre(v) && (dansTitre(v) || (k === 's' && u.pathname === '/'));
  const trouve = params.find(([k, v]) => SURS.test(k) && mots(v)) || params.find(prouve) || params.find(([k, v]) => RESULTATS && !JETES.test(k) && !AUTRES.test(k) && mots(v) && lettre(v) && dansTitre(v));
  if (trouve) {
    const cherche = plat(trouve[1]);
    const garde = params.filter((p) => p === trouve || (p[0] !== trouve[0] && !JETES.test(p[0]) && !(/^(page|pg?|paged)$/i.test(p[0]) && /^\d+$/.test(p[1])) && /^[a-z]{1,16}$|^\d{1,4}$|^[a-z]{1,8}[_:-][a-z]{1,8}$/i.test(p[1]) && plat(p[1]) !== cherche));
    return { mots: trouve[1].trim(), r: u.origin + u.pathname + '?' + garde.map((p) => `${enc(p[0])}=${p === trouve ? '{R}' : enc(p[1])}`).join('&'), accueil };
  }
  // Les mots sont dans le chemin : /search/jazz, /fr/search/albums/jazz, ou /s/jazz quand le titre le confirme
  const bouts = u.pathname.split('/'), clair = (b) => { try { return decodeURIComponent(b.replace(/\+/g, ' ')); } catch { return ''; } };
  const i = bouts.findIndex((b) => CHEMIN.test(b) || b === 's'); if (i < 0) return null;
  let n = bouts.findIndex((b, k) => k > i && mots(clair(b)) && dansTitre(clair(b)) && !NON.test(b));
  if (n < 0 && i === 1 && bouts[i] !== 's' && bouts[2] && mots(clair(bouts[2])) && !NON.test(bouts[2])) n = 2;
  if (n < 0) return null;
  const v = clair(bouts[n]); bouts[n] = '{R}';
  return { mots: v.trim(), r: u.origin + bouts.join('/'), accueil };
}

/** Deux adresses de recherche mènent au même endroit : même page, mêmes mots au même endroit, et les réglages de la première dans la seconde. */
function memeRecherche(connue, lue) {
  const lire = (x) => { try { const u = new URL(x.replaceAll('{R}', 'R_R')); return { ou: u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, ''), p: u.searchParams }; } catch { return null; } };
  const a = connue && lire(connue), b = lue && lire(lue);
  return Boolean(a && b && a.ou === b.ou && [...a.p].every(([k, v]) => b.p.get(k) === v));
}
/** Le nom du site, lu dans le titre d'une page de résultats : « jazz - YouTube » → « YouTube ». Vide si le titre ne le dit pas. */
function nomDuSite(titre, adresse, mots) {
  const plat = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''), noms = new URL(adresse).hostname.replace(/^www\./, '').split('.').slice(0, -1).map(plat).filter((x) => x.length > 2);
  const parts = (titre || '').replace(/^\(\d+\)\s*/, '').split(/\s+[–—\-·•»:/]\s+|\s*\|\s*|\s?:\s+/).map((x) => x.trim().replace(/^(recherche|search)\s+((sur|dans|on)\s+)?/i, ''));
  return parts.filter((p) => { const x = plat(p); return x.length > 2 && p.length <= 30 && x !== plat(mots) && noms.some((n) => x.includes(n) || n.includes(x)); }).sort((a, b) => a.length - b.length)[0] || '';
}
if (typeof module !== 'undefined') module.exports = { reconnaitreRecherche, memeRecherche, nomDuSite };
