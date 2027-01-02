# Fast Web Start 2.5.0

[![Version 2.5.0](https://img.shields.io/badge/version-2.5.0-F0B429)](https://github.com/molokoloco/FastWebStart/releases/latest "Version 2.5.0 : fichiers pour Chrome et Firefox")
[![Chrome 125+](https://img.shields.io/badge/Chrome-125%2B-4285F4?logo=googlechrome&logoColor=white)](#installer-lextension "Chrome 125 ou plus récent : installer l'extension")
[![Firefox 154+](https://img.shields.io/badge/Firefox-154%2B-FF7139?logo=firefoxbrowser&logoColor=white)](#installer-lextension "Firefox 154 ou plus récent : installer l'extension")
[![Dépendances : 0](https://img.shields.io/badge/d%C3%A9pendances-0-brightgreen)](#travailler-dessus "Dépendances : aucune, seul Node.js sert à fabriquer la page")
[![Données récupérées : 0](https://img.shields.io/badge/donn%C3%A9es%20r%C3%A9cup%C3%A9r%C3%A9es-0-brightgreen)](#vie-privée "Données récupérées : aucune par l'extension, détail plus bas")
[![Licence MIT](https://img.shields.io/badge/licence-MIT-green)](LICENSE "Licence MIT : texte complet")
[![Par JulienWeb.fr](https://img.shields.io/badge/par-JulienWeb.fr-5A4095)](https://julienweb.fr/ "Par JulienWeb.fr : site de l'auteur")

Une page de démarrage qui s'affiche tout de suite : vos liens rangés en cartes, un seul champ pour chercher partout.
Première version en 2011, réécrite fin 2026 en HTML, CSS et JavaScript natifs, sans dépendance ni serveur.

**Open source, sous [licence MIT](LICENSE "Licence MIT : texte complet").** Tout le code est ici, et chacun peut le lire, le modifier et le partager.

**Aucune donnée personnelle récupérée.** Dans l'extension, vos liens, vos réglages et vos recherches récentes restent dans votre
navigateur : ni compte, ni publicité, ni mesure d'audience. [Ce qui reste chez vous, ce qui part, et comment le vérifier](#vie-privée "Vie privée : plus bas dans cette page").

![La page bleue : le champ de recherche au milieu, les cartes de liens autour](boutiques/captures/grandes/1-page.png "La page bleue, celle du premier lancement")

**[Essayer la page en ligne](https://fastwebstart.julienweb.fr/ "Essayer la page en ligne : fastwebstart.julienweb.fr, sans installation")**
ou installer l'extension : [depuis le Chrome Web Store](https://chromewebstore.google.com/detail/fast-web-start/lpfhhhdmmgdkflmdakbpoceebigcccef "Depuis le Chrome Web Store : fiche de Fast Web Start"), ou [à la main](#installer-lextension "À la main : étapes pour Chrome et Firefox, plus bas dans cette page").

> **In English:** a fast new tab page, open source under the MIT license. The extension collects no personal data: your links,
> settings and recent searches stay in your browser, with no account, no ads and no analytics. One search field for every site,
> your links as plain text cards, paste links in any format, widgets. The interface is in French for now.
> Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/fast-web-start/lpfhhhdmmgdkflmdakbpoceebigcccef "Chrome Web Store: Fast Web Start"). Files for Chrome and Firefox are in the [releases](https://github.com/molokoloco/FastWebStart/releases "Releases: extension files for Chrome and Firefox").

## Ce qu'elle fait

- **Un champ, tous les sites.** Tapez, puis cliquez sur un site : la recherche s'ouvre chez lui. Entrée cherche avec le moteur de votre choix.
- **Raccourcis.** `yt miles davis` cherche sur YouTube. Une adresse tapée s'ouvre directement.
- **Une lettre allume les sites.** Tapez `t` : tous les liens qui commencent par T grossissent, comme en 2011. `tw` resserre la sélection.
- **Vos liens, en texte.** Chaque carte se modifie dans un champ de texte : une adresse et son titre par ligne.
- **Collez n'importe quoi.** Page web, marque-pages, JSON, XML, CSV, Markdown, mail : les liens et leurs titres sont retrouvés.
- **L'ordre à la souris ou au clavier.** Glisser-déposer, menu par lien, `Alt` + flèches, `Alt` + `Début` ou `Fin`, `Ctrl` + `Z`.
- **Ajouter cette page à mes liens.** Dans l'extension, un bouton du navigateur range la page ouverte dans une carte, avec annulation. Sur une page de résultats, il ajoute le site avec sa recherche.
- **Widgets sur les bords.** Aucun au départ : « Organiser », puis « Nouveau widget ». Créer, importer, exporter, placer. Chacun tourne dans un cadre isolé. Le premier est l'horloge [Flat Clock 3D](https://github.com/molokoloco/flat-clock-3d "Flat Clock 3D : dépôt de l'appli Android dont vient l'horloge"). Réglages, Widgets, « Créez le vôtre » ouvre le code de deux exemples, Hello World et l'horloge. Pour aller plus loin, partez de l'[horloge d'exemple](https://github.com/molokoloco/fastwebstart-widget-clock "Horloge d'exemple : un petit dépôt à télécharger et à transformer").

![La lettre W tapée dans le champ : Wikipédia, WhatsApp, WordPress et Windows grossissent, les sites sans recherche pâlissent](boutiques/captures/grandes/2-chercher.png "Une lettre allume les sites")

![Un mail collé dans la fenêtre « Ajouter des liens » : cinq liens retrouvés avec leur titre](boutiques/captures/grandes/3-coller.png "Un mail collé, cinq liens retrouvés")

## Trois pages

- **Bleue** : les sites les plus officiels. **Rouge** : médias indépendants, Linux et logiciels libres, sans les services Google (reste un outil pour développeurs, web.dev). **Blanche** : un peu des deux, en plus court. On passe de l'une à l'autre par `Alt` + `B`, `W` ou `R`. Seuls les liens changent, jamais les couleurs.
- **Vos cartes** : elles se voient sur les trois pages. Le choix « Page » en réserve une à la bleue, à la blanche ou à la rouge.
- **S'adapte à l'écran** : des colonnes sur un ordinateur, des lignes sur un téléphone, autour d'un gros champ de recherche. En colonnes, deux petites cartes se rangent l'une sous l'autre quand elles tiennent dans la hauteur de la rangée.

![La page rouge : médias indépendants, logiciels libres et outils sans Google](boutiques/captures/grandes/6-rouge.png "La page rouge")

![La page blanche : des sites connus et des logiciels libres, au-dessus et au-dessous du champ de recherche](boutiques/captures/grandes/5-blanche.png "La page blanche")

## Réglages

Huit thèmes, ou vos propres couleurs pour le fond et les titres. Neuf polices pour les liens. Une seule densité, en quatre crans, règle
ensemble les titres, les liens et l'espace. Chaque changement se voit aussitôt sur la page, à gauche. Une apparence
se garde sous un nom, s'exporte et s'importe.

![Les réglages à droite, la page à gauche avec un fond vert](boutiques/captures/grandes/4-reglages.png "Les réglages, à côté de la page")

## Vie privée

L'extension n'envoie rien à JulienWeb : elle n'a pas de serveur.

**Ce qui reste dans votre navigateur** : vos liens, vos réglages, vos widgets et vos 60 dernières recherches, pour vous les
proposer pendant la frappe. Une case des réglages arrête cet enregistrement et efface la liste.

**Ce qui part, et vers qui**
- Votre recherche, quand vous la lancez : elle va au moteur ou au site que vous avez choisi.
- Le texte tapé, vers Wikipédia, pour proposer des articles. Cette option est éteinte au départ dans l'extension.
- Le texte tapé, vers DuckDuckGo, pour proposer des recherches. Cette option n'existe que dans l'extension et elle est éteinte au départ. Le navigateur demande votre accord quand vous la cochez ; la décocher retire l'accès.

**Trois autorisations** : `storage` pour garder vos liens, `search` pour chercher avec le moteur du navigateur, `activeTab` pour
lire l'adresse et le titre de l'onglet quand vous cliquez sur son bouton. Une quatrième, facultative : l'accès à `duckduckgo.com`,
demandé seulement si vous allumez ses suggestions. Deux autres, facultatives aussi, pour « Importer mes favoris » : vos favoris et votre
historique, demandés quand vous lancez l'import, lus dans le navigateur, rendus à la fermeture de la fenêtre. Le contenu des pages visitées n'est jamais lu.

**À vérifier vous-même** : `node outils/tester-reseau.js <dossier de travail>` ouvre l'extension dans Chrome, tape du texte, change de
page et de thème, et relève chaque requête. Il n'en trouve aucune vers l'extérieur. Il allume ensuite Wikipédia, puis DuckDuckGo, pour montrer
qu'il sait voir un appel. Dans le code, la règle de sécurité en tête de [src/gabarit.html](src/gabarit.html "src/gabarit.html : la page et sa règle de sécurité") n'autorise les appels en arrière-plan que vers Wikipédia ; celle de l'extension y ajoute DuckDuckGo.

**La page en ligne** marche de la même façon, à deux différences près : Wikipédia y est allumée au départ, et l'hébergeur reçoit
l'adresse IP des visiteurs, comme pour tout site.

Texte complet : [règles de confidentialité](https://fastwebstart.julienweb.fr/confidentialite/ "Règles de confidentialité de l'extension : fastwebstart.julienweb.fr").

## Installer l'extension

**Chrome 125 ou plus récent** : [installez-la depuis le Chrome Web Store](https://chromewebstore.google.com/detail/fast-web-start/lpfhhhdmmgdkflmdakbpoceebigcccef "Installez-la depuis le Chrome Web Store : fiche de Fast Web Start").
Elle y est en version 2.4.0 depuis le 2 janvier 2027, et Chrome la met à jour tout seul. Ouvrez ensuite un nouvel onglet ; si Chrome demande une confirmation, gardez la page.

**La 2.5.0 dans Chrome, à la main.** Son fichier est dans la [dernière version publiée](https://github.com/molokoloco/FastWebStart/releases/latest "Dernière version publiée : fichiers pour Chrome et Firefox").
1. Téléchargez `fast-web-start-2.5.0-chrome.zip` et décompressez-le dans un dossier que vous garderez : Chrome y relit l'extension à chaque démarrage.
2. Ouvrez `chrome://extensions` et activez le mode développeur, en haut à droite.
3. Cliquez sur « Charger l'extension non empaquetée » et choisissez le dossier.
4. Ouvrez un nouvel onglet. Si Chrome demande une confirmation, gardez la page.

**Firefox 154 ou plus récent**, pour un essai. L'extension attend la validation de Mozilla ; d'ici là, Firefox retire à sa fermeture une extension que Mozilla n'a pas signée.
1. Téléchargez `fast-web-start-2.5.0-firefox.zip` dans la même [dernière version publiée](https://github.com/molokoloco/FastWebStart/releases/latest "Dernière version publiée : fichiers pour Chrome et Firefox").
2. Ouvrez `about:debugging`, puis « Ce Firefox ».
3. Cliquez sur « Charger un module complémentaire temporaire » et choisissez le fichier.

Avant de changer de version, exportez vos liens depuis les réglages, partie « Données ».

## Travailler dessus

Il faut Node.js 24, et Chrome pour les contrôles. Rien à installer d'autre.

```
node outils/construire.js             # fabrique site/
node outils/construire-extension.js   # fabrique extension/chrome, extension/firefox et leurs .zip
python -m http.server 8811 --directory site
```

- `src/liens.txt` : les cartes livrées avec la page. `# Nom [haut rouge]` ouvre une carte de la page rouge, sans couleur elle est sur les trois ; `= Gmail, Drive` reprend des liens déjà écrits ailleurs.
- `src/commun.js` : les réglages de départ (fond, police, widgets).
- `src/guide.js` : le guide de prise en main.
- `src/extension/pont.js` : ce que l'extension ajoute, moteur du navigateur, curseur dans le champ, copie de sauvegarde.
- `src/extension/favoris.js` : « Importer mes favoris », les plus visités d'abord, une carte par dossier.
- `src/extension/ajouter.html`, `.css`, `.js` : la fenêtre du bouton « Ajouter cette page à mes liens ». `recherche.js` reconnaît une page de résultats et en tire l'adresse de recherche du site.
- `src/widgets/FORMAT.md` : le format d'un widget.
- `outils/polices.py` : prépare les polices des liens, `src/polices/liens-*.woff2`, d'après Flat Clock 3D. Une police n'est lue que si elle est choisie.
- `boutiques/captures.js` : refait les captures de cette page.
- `v1-2011/` : la version d'origine, en PHP et jQuery, gardée telle quelle (étiquette `v1-2011`).

Contrôles, à lancer après `construire.js`. Le dossier de travail reçoit les profils jetables des navigateurs.

```
node outils/tester-extraire.js                       # lecture des liens collés
node outils/verifier-liens.js                        # adresses de src/liens.txt
node outils/tester-reglages.js <dossier de travail>  # page des réglages
node outils/tester-couleurs.js <dossier de travail>  # pages bleue, blanche et rouge
node outils/tester-clavier.js <dossier de travail>   # lettre qui allume les sites
node outils/tester-perso.js <dossier de travail>     # cartes personnelles, sur trois pages ou une seule
node outils/tester-fenetres.js <dossier de travail>  # fenêtres déplacées, souris, clavier, téléphone
node outils/tester-pertes.js <dossier de travail>    # aucun lien perdu
node outils/tester-reseau.js <dossier de travail>     # aucun appel vers l'extérieur
node outils/tester-favoris.js <dossier de travail> [dossier de l'extension]  # import des favoris les plus visités
node outils/tester-extension.js <dossier de travail> [dossier de l'extension]
node outils/tester-extension-firefox.js <dossier de travail> <firefox.exe> [dossier de l'extension]
```

Le contrôle de Firefox attend celui de `C:/Program Files/Mozilla Firefox/`, pas celui du Microsoft Store.

Un défaut, une idée : [ouvrir un ticket](https://github.com/molokoloco/FastWebStart/issues "Ouvrir un ticket : défauts et idées, sur GitHub").

Versions : [CHANGELOG.md](CHANGELOG.md "CHANGELOG.md : ce qui change à chaque version"). Textes et autorisations pour les boutiques : [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md "CHROMEWEBSTORE.md : fiche pour les boutiques Chrome et Firefox").

## Licence

Code sous [licence MIT](LICENSE "Licence MIT : texte complet"). Les polices Poppins, Geo, Squada One, Orbitron, Montserrat, Bebas Neue
et Playfair Display sont sous licence SIL Open Font, textes dans [src/polices](src/polices "src/polices : les polices et leurs licences").
Dans `v1-2011/`, jQuery et ses extensions gardent la licence de leurs auteurs. Les noms des sites cités appartiennent à leurs propriétaires.

Par [JulienWeb](https://julienweb.fr/ "JulienWeb : site de l'auteur").
