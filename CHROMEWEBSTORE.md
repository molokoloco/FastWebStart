# Fiche des boutiques d'extensions

Textes à copier dans le tableau de bord du Chrome Web Store et d'addons.mozilla.org. Chrome : 2.4.0 [parue le 02/01/2027](https://chromewebstore.google.com/detail/fast-web-start/lpfhhhdmmgdkflmdakbpoceebigcccef "Parue le 02/01/2027 : fiche du Chrome Web Store"). Mozilla : 2.4.0 soumise le 01/01/2027, en attente de validation.
Mise à jour : 02/01/2027, version 2.5.0.

## Fiche

- **Nom** : Fast Web Start
- **Résumé** (132 caractères au plus) : Un nouvel onglet immédiat : un champ pour chercher partout, vos liens en cartes, faciles à coller et à ranger, et des widgets.
- **Catégorie** : Productivité · **Langue** : français
- **But unique** : remplacer la page « nouvel onglet » par vos liens préférés et un champ de recherche.

**Description**

> Fast Web Start remplace la page « nouvel onglet » de votre navigateur et, dans Firefox, la page d'accueil aussi. Vos liens s'y affichent en cartes, autour d'un seul champ de recherche.
>
> Tapez votre recherche. Entrée la lance avec le moteur réglé dans votre navigateur ; un clic sur un site la lance chez lui.
>
> Vos liens se modifient dans un champ de texte, une adresse et son titre par ligne. Collez une page web, des marque-pages, du JSON ou un mail : les liens et leurs titres sont retrouvés.
>
> Déjà des favoris ? L'extension peut vous proposer les plus visités, une carte par dossier. Le navigateur demande votre accord à ce moment-là, et vous cochez les liens à garder.
>
> Trois listes de liens au choix, d'un clic : la bleue part des grands sites, la rouge réunit logiciels libres et médias indépendants, la blanche prend un peu des deux. Vos propres cartes se voient sur les trois.
>
> Un bouton du navigateur ajoute la page ouverte à vos liens, dans la carte de votre choix. Sur une page de résultats, il ajoute le site avec sa recherche.
>
> L'ordre se change à la souris ou au clavier, et chaque changement s'annule.
>
> Des widgets peuvent se placer sur les bords de la page. Il n'y en a aucun au départ : ajoutez l'horloge fournie, importez-en d'autres ou créez les vôtres.
>
> La page s'adapte à la largeur de la fenêtre, en colonnes ou en lignes, en clair et en sombre. La page des réglages montre la vôtre à côté : huit thèmes, couleurs à vous, police des liens, densité, chaque changement se voit aussitôt. Une apparence se garde sous un nom.
>
> Vos liens et vos réglages s'exportent dans un fichier.
>
> Aucune donnée personnelle récupérée : liens, réglages et recherches récentes restent dans votre navigateur, sans compte, publicité ni mesure d'audience. Les suggestions de Wikipédia et de DuckDuckGo sont éteintes au départ ; si vous les allumez, le texte tapé leur est envoyé. L'extension est open source, sous licence MIT : github.com/molokoloco/FastWebStart

## Chrome Web Store, onglet par onglet

- **Fiche** : nom, résumé, description, catégorie et langue ci-dessus ; icône `src/extension/icones/128.png` ; captures et petite image, voir « Avant le dépôt ».
- **Site** : https://fastwebstart.julienweb.fr/ · **Assistance** : https://fastwebstart.julienweb.fr/aide/ · **Contenu pour adultes** : non
- **Confidentialité** : but unique ci-dessus, une raison par autorisation (tableau suivant), code chargé à distance : non, adresse des règles https://fastwebstart.julienweb.fr/confidentialite/
- **Données à déclarer** : l'historique web, pour l'adresse et le titre de la page ajoutée au clic, et, à partir de la 2.5.0, pour les visites comptées par « Importer mes favoris ». Chrome demande de déclarer même ce qui reste sur l'appareil. Les engagements d'usage limité sont tous vrais : ni vente, ni usage sans rapport avec la fonction, ni crédit.
- **Distribution** : publique, gratuite, tous les pays
- **Envoi à l'examen** : garder la publication automatique : la version paraît dès qu'elle est acceptée.

## addons.mozilla.org

- **Fichier** : le zip `firefox` · **Plateforme** : Firefox pour ordinateur, Android décoché
- **Code source** : oui, à joindre, l'archive de l'étiquette publiée. Les commandes sont dans `BUILD.md`.
- **Catégories** : Onglets, Marque-pages · **Licence** : MIT · **Expérimental** : non · **Paiement demandé** : non
- **Site et assistance** : les mêmes adresses · **Règles de confidentialité** : recopier le texte de la page
- **Publication** : aucun report possible, la version paraît dès que Mozilla la valide.

**Note au relecteur**

```text
Source code: https://github.com/molokoloco/FastWebStart/tree/v2.4.0 (MIT). The same archive will be attached to this version.

Build: see BUILD.md (Node.js 24, no npm package). "node outils/construire.js" then "node outils/construire-extension.js" gives the submitted zip. The JavaScript is neither minified nor obfuscated.

The extension replaces the new tab page and the home page with a page contained in the package. No account or login is needed.

Data: nothing is sent to the developer. A search goes to the browser's search engine, or to the site the user clicks. Wikipedia suggestions send the typed text to fr.wikipedia.org: they are off by default, and turning them on asks for the optional "searchTerms" permission. DuckDuckGo suggestions work the same way: off by default, they send the typed text to duckduckgo.com/ac/, and turning them on asks for the optional host permission "https://duckduckgo.com/*" (that address sends no CORS header). Turning them off removes it.

Bookmark import: "bookmarks" and "history" are optional permissions, requested only when the user clicks "Analyser mes favoris et importer les plus visités", never at install. The extension only calls bookmarks.getTree() and history.search(), in src/extension/favoris.js. Visit counts stay in memory while the window is open: they are neither stored nor sent, so no data collection permission applies. Only the links the user ticks are saved, in the local list of links. Both permissions are removed when the window closes, unless the user unticks the box.

Widgets and the "content_security_policy.sandbox" warning: a user can import a widget file. It runs in bac.html, a sandboxed page with "default-src 'none'" and no "allow-same-origin": no access to the extension, the links or the network. 'unsafe-inline' is only there for that page. No remote code.

"Unsafe assignment to innerHTML" warnings: text coming from the user or from an imported file goes through esc(), which escapes & < > " and ', and numbers are checked when a widget is read. Extension pages keep the default CSP, without inline scripts.
```

## Autorisations

| Autorisation | Raison à donner |
|---|---|
| Remplacer la page « nouvel onglet » | C'est la fonction de l'extension. |
| `search` | La touche Entrée lance la recherche avec le moteur choisi par la personne dans son navigateur. |
| `activeTab` | Lit l'adresse et le titre de l'onglet ouvert, seulement au clic sur le bouton de l'extension, pour ajouter cette page aux liens. |
| `storage` | Garde sur l'appareil une copie des liens, des réglages, des widgets et des recherches passées, pour les retrouver après un nettoyage du navigateur. Rien n'est envoyé. |
| `https://duckduckgo.com/*` (facultative) | Recevoir les suggestions de recherche de DuckDuckGo pendant la frappe. Demandée seulement quand la personne coche cette option, rendue quand elle la décoche. |
| `bookmarks` (facultative) | « Importer mes favoris » lit l'adresse, le titre et le dossier des favoris pour les proposer en cartes. Demandée au clic sur l'import, rendue à la fermeture de la fenêtre, sauf si la personne décoche la case prévue. Aucun favori n'est modifié. |
| `history` (facultative) | Compter les visites de chaque favori, pour proposer les plus visités d'abord. Demandée avec `bookmarks`, rendue de même ; l'import marche aussi sans elle. Aucune visite n'est enregistrée ni envoyée, et l'historique n'est pas modifié. |
| Page d'accueil (Firefox seulement) | Au lancement, Firefox ouvre la page d'accueil et non un nouvel onglet : la même page s'y affiche. |

Le contenu des pages visitées n'est jamais lu. Aucun code chargé à distance.

## Données

- Bouton « Ajouter cette page » : l'adresse et le titre de l'onglet sont lus au clic, puis gardés sur l'appareil avec les autres liens.
- « Importer mes favoris » : favoris et historique de navigation sont lus dans le navigateur après accord, gardés en mémoire le temps de la fenêtre, jamais envoyés. Seuls les liens cochés sont gardés, sur l'appareil.
- Liens, réglages et historique de recherche restent sur l'appareil. Rien n'est envoyé à JulienWeb : `outils/tester-reseau.js` le contrôle.
- Suggestions de Wikipédia : éteintes au départ. Si la personne les allume, le texte tapé est envoyé à fr.wikipedia.org. Firefox demande alors son accord (`searchTerms`).
- Suggestions de DuckDuckGo : éteintes au départ. Si la personne les allume, le texte tapé est envoyé à duckduckgo.com, après l'accord demandé par Chrome ou Firefox.
- Un widget s'exécute dans un cadre isolé : il ne voit ni les liens, ni les réglages, ni les recherches, et la politique de sécurité de ce cadre bloque ses requêtes vers le réseau.

## Avant le dépôt

- [x] Page de confidentialité : https://fastwebstart.julienweb.fr/confidentialite/, en ligne, juste pour la 2.5.0 (relue le 02/01/2027). Source : `confidentialite/`, à relire contre le code à chaque changement de données ou d'autorisation.
- [x] Captures en 1280 × 800 : cinq images dans `boutiques/captures/` pour Chrome, les mêmes en grand dans `boutiques/captures/grandes/` pour Firefox (sans `6-rouge`), à déposer dans l'ordre des numéros. Refaites le 02/01/2027 pour la 2.5.0 ; `5-blanche` remplace `5-lignes`, gardée pour mémoire, à ne plus déposer. À refaire si la page change d'allure : `node outils/construire-extension.js <dossier>`, puis `node boutiques/captures.js <dossier de travail> <dossier>/chrome`.
- [x] Petite image de présentation en 440 × 280 : `boutiques/presentation.png`, choisie le 01/01/2027, source `boutiques/presentation.html`
- [x] Essais automatiques de la 2.4.0 dans Chrome et Firefox (01/01/2027)
- [x] 2.5.0 : essais automatiques du paquet publié dans Chrome (02/01/2027)
- [x] 2.5.0, au dépôt (02/01/2027) : donner les raisons de `bookmarks`, `history` et `https://duckduckgo.com/*` dans la console Chrome
- [ ] Marques citées dans les liens livrés : à garder dans la page, jamais dans le nom ni le résumé

## Versions

- **2.5.0** (02/01/2027, à l'examen chez Chrome) : import des favoris les plus visités, fenêtres déplaçables, suggestions DuckDuckGo en option, aucun widget au départ.
- **2.4.0** (01/01/2027, parue chez Chrome le 02/01/2027, à l'examen chez Mozilla) : bleue, blanche et rouge ne changent que les liens ; les cartes personnelles se voient sur les trois pages.
- **2.3.1** (01/01/2027, jamais déposée) : le numéro de version en bas de la page.
- **2.3.0** (01/01/2027, jamais déposée) : huit thèmes de couleurs, dans leur propre onglet des réglages.
- **2.2.0** (01/01/2027, jamais déposée) : deux mises en page, Colonnes et Lignes ; le lien de l'extension mène à fastwebstart.julienweb.fr.
- **2.1.0** (31/12/2026, jamais déposée) : une seule densité, titres en Poppins, Foxy ne cache plus de nom.
- **2.0.0** (31/12/2026, sur GitHub seulement) : première extension, d'après la page de démarrage de 2011 réécrite.
