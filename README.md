# Fast Web Start

Une page de démarrage qui s'affiche tout de suite : vos liens rangés en cartes, un seul champ pour chercher partout.
Première version en 2011, réécrite fin 2026 en HTML, CSS et JavaScript natifs, sans dépendance ni serveur.

## Ce qu'elle fait

- **Un champ, tous les sites.** Tapez, puis cliquez sur un site : la recherche s'ouvre chez lui. Entrée cherche sur le moteur de votre choix.
- **Raccourcis.** `yt miles davis` cherche sur YouTube. Une adresse tapée s'ouvre directement.
- **Vos liens, en texte.** Chaque carte se modifie dans un champ de texte : une adresse et son titre par ligne.
- **Collez n'importe quoi.** Page web, marque-pages, JSON, XML, CSV, Markdown, mail : les liens et leurs titres sont retrouvés.
- **L'ordre à la souris ou au clavier.** Glisser-déposer, menu par lien, `Alt` + flèches, `Alt` + `Début` ou `Fin`, `Ctrl` + `Z`.
- **Widgets sur les bords.** Créer, importer, exporter, placer. Chacun tourne dans un cadre isolé. Le premier est l'horloge [Flat Clock 3D](https://github.com/molokoloco/flat-clock-3d).
- **Trois styles**, clair et sombre.

Liens, réglages et historique restent dans le navigateur. La seule requête extérieure est la suggestion Wikipédia, désactivable dans les préférences.

## Travailler dessus

```
node outils/construire.js        # fabrique site/
node outils/tester-extraire.js   # teste la lecture des liens collés
node outils/verifier-liens.js    # teste les adresses de src/liens.txt
python -m http.server 8811 --directory site
```

- `src/liens.txt` : les cartes livrées avec la page.
- `src/widgets/FORMAT.md` : le format d'un widget.
- `v1-2011/` : la version d'origine, en PHP et jQuery, gardée telle quelle (étiquette `v1-2011`).

## L'extension

```
node outils/construire-extension.js                    # fabrique extension/chrome, extension/firefox et leurs .zip
node outils/tester-extension.js <dossier de travail>   # teste celle de Chrome dans un navigateur invisible
node outils/tester-extension-firefox.js <dossier de travail> <firefox.exe>   # la même chose dans Firefox
```

- `src/extension/pont.js` : ce que l'extension ajoute, moteur du navigateur, curseur dans le champ, copie de sauvegarde.
- Chrome : `chrome://extensions`, mode développeur, « Charger l'extension non empaquetée », dossier `extension/chrome`.
- Firefox 154 ou plus récent : `about:debugging`, « Ce Firefox », module temporaire, `extension/firefox/manifest.json`.
- Textes et autorisations pour les boutiques : `CHROMEWEBSTORE.md`.

## Licence des polices

Geo et Squada One, licence SIL Open Font (voir `src/polices/`).

Par [JulienWeb](https://julienweb.fr/).
