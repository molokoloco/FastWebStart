/*
 * Profil de navigateur neuf pour un test, effacé quand le script se termine, réussi ou non.
 * Sans cet effacement, chaque lancement laisse 50 Mo ou plus : 24 Go en deux jours, disque plein le 01/01/2027.
 */
const fs = require('fs'), path = require('path');
const ESSAIS = 160, PAUSE = 250; // le navigateur lâche ses fichiers après sa fermeture, parfois plus de 10 s si le PC est chargé : 40 s au plus

module.exports = function profilJetable(travail, prefixe) {
  const dossier = fs.mkdtempSync(path.join(path.resolve(travail), prefixe));
  process.on('exit', () => {
    let erreur;
    for (let i = 0; i < ESSAIS; i++) {
      try { fs.rmSync(dossier, { recursive: true, force: true }); return; } catch (e) { erreur = e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE);
    }
    console.error(`Profil non effacé, à supprimer à la main : ${dossier} (${erreur.code})`);
  });
  return dossier;
};
