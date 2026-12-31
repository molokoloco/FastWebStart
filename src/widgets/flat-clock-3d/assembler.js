#!/usr/bin/env node
/**
 * Fabrique ../flat-clock-3d.widget.json depuis source.html et contrôle le format (../FORMAT.md, version 1).
 *
 *   node assembler.js                  écrit le JSON, sort 0 si tout est conforme, 1 sinon (rien n'est alors écrit)
 *   node assembler.js --page <chemin>  écrit en plus la page d'essai avec le widget dedans, à ouvrir d'un double-clic
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ICI = __dirname;
const SORTIE = path.join(ICI, '..', 'flat-clock-3d.widget.json');
const POIDS_MAX = 200 * 1024;

const args = process.argv.slice(2);
if (args.length && !(args.length === 2 && args[0] === '--page')) {
  console.error('Usage : node assembler.js [--page <chemin.html>]');
  process.exit(1);
}

// ---------------------------------------------------------------- fragment

const source = fs.readFileSync(path.join(ICI, 'source.html'), 'utf8').replace(/\r\n/g, '\n');
const html = source.replace(/\{\{police:([a-z_]+)\}\}/g, (_, nom) =>
  'data:font/woff2;base64,' + fs.readFileSync(path.join(ICI, 'polices', nom + '.woff2')).toString('base64')).trim();

const widget = {
  fwsWidget: 1,
  id: 'flat-clock-3d',
  nom: 'Flat Clock 3D',
  version: '1.0.0',
  auteur: 'Julien, JulienWeb',
  source: 'https://github.com/molokoloco/flat-clock-3d',
  licence: 'MIT pour le code. Polices en sous-ensemble, SIL Open Font License 1.1 (https://openfontlicense.org) : ' +
    'Orbitron, Copyright 2018 The Orbitron Project Authors ; Montserrat, Copyright 2024 The Montserrat.Git Project Authors ; ' +
    'Bebas Neue, Copyright 2010 by Dharma Type ; Playfair Display, Copyright 2017 The Playfair Display Project Authors.',
  description: "L'horloge en relief de Julien : six modèles, et un cadran qui se penche vers la souris.",
  taille: { l: 220, h: 220, min: 120, max: 420, ratio: true },
  options: [
    { cle: 'modele', nom: 'Modèle', type: 'choix', defaut: '2013',
      choix: [['2013', '2013'], ['julien', 'Julien'], ['noir-et-blanc', 'Noir et blanc'], ['gare', 'Gare'],
        ['classique', 'Classique'], ['minimal', 'Minimal']] },
    { cle: 'cadran', nom: 'Couleur du cadran', type: 'choix', defaut: 'modele',
      choix: [['modele', 'Celle du modèle'], ['#f5ff00', 'Jaune'], ['#026873', 'Turquoise'], ['#12233f', 'Bleu nuit'],
        ['#1f5fa8', 'Bleu'], ['#14503a', 'Vert sapin'], ['#6e1423', 'Bordeaux'], ['#c65a16', 'Orange'],
        ['#f4f4f1', 'Blanc'], ['#b6bbc1', 'Argent'], ['#2d3136', 'Anthracite'], ['#0a0a0b', 'Noir'], ['autre', 'Autre…']] },
    { cle: 'cadran_autre', nom: 'Autre couleur (avec « Autre… »)', type: 'couleur', defaut: '#026873' },
    { cle: 'trotteuse', nom: 'Trotteuse', type: 'choix', defaut: 'modele',
      choix: [['modele', 'Celle du modèle'], ['assortie', 'Assortie'], ['rouge', 'Rouge'], ['sans', 'Sans']] },
    { cle: 'date', nom: 'Date', type: 'choix', defaut: 'modele',
      choix: [['modele', 'Comme le modèle'], ['oui', 'Oui'], ['non', 'Non']] },
    { cle: 'reflets', nom: 'Reflets (% du modèle)', type: 'nombre', min: 0, max: 200, pas: 10, defaut: 100 },
    { cle: 'mouvement', nom: 'Mouvement 3D (% du modèle)', type: 'nombre', min: 0, max: 200, pas: 10, defaut: 100 },
    { cle: 'ombre', nom: 'Ombre', type: 'choix', defaut: 'portee',
      choix: [['portee', 'Portée, comme le fond animé'], ['resserree', 'Resserrée, montre plus grande']] },
  ],
  html,
};

// ---------------------------------------------------------------- contrôles

function controler(w) {
  const defauts = [];
  const exiger = (ok, message) => { if (!ok) defauts.push(message); };
  const CHAMPS = ['fwsWidget', 'id', 'nom', 'version', 'auteur', 'source', 'licence', 'description', 'taille', 'options', 'html'];
  for (const c of CHAMPS) exiger(c in w, `champ absent : ${c}`);
  for (const c of Object.keys(w)) exiger(CHAMPS.includes(c), `champ inconnu : ${c}`);
  exiger(w.fwsWidget === 1, 'fwsWidget doit valoir 1');
  exiger(/^[a-z0-9-]{1,40}$/.test(w.id), 'id : minuscules, chiffres et tirets, 40 caractères au plus');
  exiger(/^\d+\.\d+\.\d+$/.test(w.version), 'version : x.y.z');
  for (const c of ['nom', 'auteur', 'source', 'licence', 'description']) exiger(typeof w[c] === 'string' && w[c].trim(), `${c} : texte vide`);

  const t = w.taille;
  exiger([t.l, t.h, t.min, t.max].every((n) => Number.isInteger(n) && n > 0), 'taille : entiers positifs');
  exiger(t.min <= t.l && t.l <= t.max, 'taille.l hors de min et max');
  exiger(typeof t.ratio === 'boolean', 'taille.ratio : booléen');

  const cles = new Set();
  for (const o of w.options) {
    const ou = `option ${o.cle}`;
    exiger(o.cle && !cles.has(o.cle), `${ou} : clé absente ou en double`);
    cles.add(o.cle);
    exiger(typeof o.nom === 'string' && o.nom, `${ou} : nom absent`);
    if (o.type === 'choix') {
      exiger(Array.isArray(o.choix) && o.choix.every((c) => Array.isArray(c) && c.length === 2 && c.every((x) => typeof x === 'string')), `${ou} : choix mal formés`);
      exiger((o.choix || []).some((c) => c[0] === o.defaut), `${ou} : défaut hors des choix`);
    } else if (o.type === 'nombre') {
      exiger([o.min, o.max, o.pas, o.defaut].every(Number.isFinite) && o.min <= o.defaut && o.defaut <= o.max && o.pas > 0, `${ou} : bornes`);
    } else if (o.type === 'couleur') {
      exiger(/^#[0-9a-f]{6}$/i.test(o.defaut), `${ou} : couleur #rrggbb attendue`);
    } else if (o.type === 'oui-non') {
      exiger(typeof o.defaut === 'boolean', `${ou} : booléen attendu`);
    } else {
      exiger(o.type === 'texte', `${ou} : type inconnu « ${o.type} »`);
    }
    exiger(new RegExp(`\\bo\\.${o.cle}\\b`).test(w.html), `${ou} : jamais lue par le widget`);
  }

  const poids = Buffer.byteLength(w.html, 'utf8');
  exiger(poids <= POIDS_MAX, `html : ${poids} octets, 200 Ko au plus`);
  exiger(!/\{\{/.test(w.html), 'html : repère {{…}} non remplacé');

  // Hors commentaires et données : rien qui parle au réseau, au stockage ou à la page hôte.
  const code = w.html.replace(/<!--[\s\S]*?-->/g, '').replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/g, 'data:')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const INTERDITS = [
    [/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|WebTransport|RTCPeerConnection/, 'appel réseau'],
    [/\bimport\s*[({'"*]|importScripts|serviceWorker|new\s+Worker/, 'code chargé'],
    [/https?:\/\/|wss?:\/\/|["'(]\/\/[a-z0-9]/i, 'adresse externe'],
    [/@import/, '@import'],
    [/<(link|iframe|object|embed|base|form|a)\b/i, 'balise interdite'],
    [/\ssrc(set)?\s*=(?!\s*["']?data:)/i, 'src hors data:'],
    [/url\((?!\s*["']?data:)/i, 'url() hors data:'],
    [/localStorage|sessionStorage|indexedDB|document\.cookie/, 'stockage'],
    [/\b(alert|confirm|prompt)\s*\(|window\.open|\bparent\b|\bopener\b/, 'accès à la page hôte'],
    [/\beval\s*\(|new\s+Function\b/, 'code évalué (interdit par Manifest V3)'],
  ];
  for (const [motif, nom] of INTERDITS) {
    const m = code.match(motif);
    exiger(!m, `html : ${nom} (« ${m && m[0].trim()} »)`);
  }
  for (const m of w.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    try { new Function(m[1]); } catch (err) { defauts.push('script : ' + err.message); }
  }
  return { defauts, poids };
}

const { defauts, poids } = controler(widget);
if (defauts.length) {
  console.error('NON CONFORME, rien écrit :\n- ' + defauts.join('\n- '));
  process.exit(1);
}
const json = JSON.stringify(widget, null, 2) + '\n';
fs.writeFileSync(SORTIE, json);
console.log(`Conforme : ${SORTIE}`);
console.log(`Fragment ${(poids / 1024).toFixed(1)} Ko sur 200, fichier ${(Buffer.byteLength(json) / 1024).toFixed(1)} Ko, ${widget.options.length} options.`);

if (args[0] === '--page') {
  const page = fs.readFileSync(path.join(ICI, 'essai.html'), 'utf8')
    .replace('/*WIDGET*/null', () => json.trim().replace(/</g, '\\u003c'));
  fs.mkdirSync(path.dirname(path.resolve(args[1])), { recursive: true });
  fs.writeFileSync(args[1], page);
  console.log(`Page d'essai : ${path.resolve(args[1])}`);
}
