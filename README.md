# Fast Web Start

Une page de démarrage qui s'affiche tout de suite : vos liens rangés en cartes, un seul champ pour chercher partout.
Première version en 2011, réécrite fin 2026 en HTML, CSS et JavaScript natifs, sans dépendance ni serveur.

## Ce qu'elle fait

- **Un champ, tous les sites.** Tapez, puis cliquez sur un site : la recherche s'ouvre chez lui. Entrée cherche sur le moteur de votre choix.
- **Raccourcis.** `yt miles davis` cherche sur YouTube. Une adresse tapée s'ouvre directement.
- **Vos liens, en texte.** Chaque carte se modifie dans un champ de texte : une adresse et son titre par ligne.
- **Collez n'importe quoi.** Page web, marque-pages, JSON, XML, CSV, Markdown, mail : les liens et leurs titres sont retrouvés.
- **Une lettre allume les sites.** Tapez `t` : tous les liens qui commencent par T grossissent, comme en 2011. `tw` resserre la sélection.
- **L'ordre à la souris ou au clavier.** Glisser-déposer, menu par lien, `Alt` + flèches, `Alt` + `Début` ou `Fin`, `Ctrl` + `Z`.
- **Widgets sur les bords.** Créer, importer, exporter, placer. Chacun tourne dans un cadre isolé. Le premier est l'horloge [Flat Clock 3D](https://github.com/molokoloco/flat-clock-3d).
- **Trois pages, un bouton.** Bleue : les sites les plus officiels. Rouge : l'alternative, médias indépendants, Linux et logiciels libres, aucun lien Google. Blanche : un peu des deux, en plus court. `Alt` + `B`, `W` ou `R`. Chaque carte peut être sur une page ou sur les trois.
- **Quatre mises en page**, un gros champ de recherche toujours au milieu : colonnes, couronne, côtés, lignes. Clair et sombre, avec la couleur de fond, celle des titres et la police des liens (neuf) au choix.
- **Au pixel.** Taille des liens (dès 9 px), taille des titres, hauteur des lignes, largeur des colonnes, écart entre les cartes : un curseur et deux boutons pour chacun, ou quatre densités toutes prêtes.
- **Une page de réglages** à côté de la vôtre : chaque changement se voit aussitôt. Une apparence se garde sous un nom, s'exporte et s'importe.
- **Prise en main.** Un guide en quatre étapes au premier lancement, à revoir par « Raccourcis et aide ».
- **Ajouter cette page à mes liens.** Dans l'extension : un bouton du navigateur range la page ouverte dans une carte, avec annulation.

Liens, réglages et historique restent dans le navigateur. La seule requête extérieure est la suggestion Wikipédia, désactivable dans les réglages.

## Travailler dessus

```
node outils/construire.js        # fabrique site/
node outils/tester-extraire.js   # teste la lecture des liens collés
node outils/verifier-liens.js    # teste les adresses de src/liens.txt
node outils/tester-reglages.js <dossier de travail>   # teste la page des réglages dans un navigateur invisible
node outils/tester-couleurs.js <dossier de travail>   # teste les pages bleue, blanche et rouge de la même façon
python -m http.server 8811 --directory site
```

- `src/liens.txt` : les cartes livrées avec la page. `# Nom [haut rouge]` ouvre une carte de la page rouge, sans couleur elle est sur les trois ; `= Gmail, Drive` reprend des liens déjà écrits ailleurs.
- `src/commun.js` : les réglages de départ (fond, police, widgets).
- `src/guide.js` : le guide de prise en main.
- `outils/polices.py` : prépare les polices des liens, `src/polices/liens-*.woff2`, d'après Flat Clock 3D. Une police n'est lue que si elle est choisie.
- `src/widgets/FORMAT.md` : le format d'un widget.
- `v1-2011/` : la version d'origine, en PHP et jQuery, gardée telle quelle (étiquette `v1-2011`).

## L'extension

```
node outils/construire-extension.js [dossier de sortie]   # fabrique chrome, firefox et leurs .zip, dans extension/ par défaut
node outils/tester-extension.js <dossier de travail> [dossier de l'extension]   # teste celle de Chrome dans un navigateur invisible
node outils/tester-extension-firefox.js <dossier de travail> <firefox.exe> [dossier de l'extension]   # la même chose dans Firefox (C:/Program Files/Mozilla Firefox/firefox.exe, jamais celui du Store)
```

- `src/extension/pont.js` : ce que l'extension ajoute, moteur du navigateur, curseur dans le champ, copie de sauvegarde.
- `src/extension/ajouter.html`, `.css`, `.js` : la fenêtre du bouton « Ajouter cette page à mes liens ».
- Chrome : `chrome://extensions`, mode développeur, « Charger l'extension non empaquetée », dossier `extension/chrome`.
- Firefox 154 ou plus récent : `about:debugging`, « Ce Firefox », module temporaire, `extension/firefox/manifest.json`.
- Textes et autorisations pour les boutiques : `CHROMEWEBSTORE.md`.

## Licence des polices

Geo, Squada One, Orbitron, Montserrat, Bebas Neue et Playfair Display, licence SIL Open Font (voir `src/polices/`).

Par [JulienWeb](https://julienweb.fr/).
