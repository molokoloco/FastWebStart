# Fiche des boutiques d'extensions

Textes à copier dans le tableau de bord du Chrome Web Store et d'addons.mozilla.org. Rien n'est encore déposé.
Mise à jour : 01/01/2027, version 2.3.1.

## Fiche

- **Nom** : Fast Web Start
- **Résumé** (132 caractères au plus) : Un nouvel onglet immédiat : un champ pour chercher partout, vos liens en cartes, faciles à coller et à ranger, et des widgets.
- **Catégorie** : Productivité · **Langue** : français
- **But unique** : remplacer la page « nouvel onglet » par vos liens préférés et un champ de recherche.

**Description**

> Chaque nouvel onglet ouvre vos liens, rangés en cartes, autour d'un seul champ de recherche.
>
> Tapez votre recherche. Entrée la lance avec le moteur réglé dans votre navigateur ; un clic sur un site la lance chez lui.
>
> Vos liens se modifient dans un champ de texte, une adresse et son titre par ligne. Collez une page web, des marque-pages, du JSON ou un mail : les liens et leurs titres sont retrouvés.
>
> Un bouton du navigateur ajoute la page ouverte à vos liens, dans la carte de votre choix.
>
> L'ordre se change à la souris ou au clavier, et chaque changement s'annule.
>
> Des widgets se placent sur les bords de la page. Une horloge est fournie, vous pouvez en importer ou en créer d'autres.
>
> Deux mises en page autour d'un gros champ de recherche : colonnes ou lignes. En clair et en sombre. La page des réglages montre la vôtre à côté : huit thèmes, couleurs à vous, police des liens, densité, chaque changement se voit aussitôt. Une apparence se garde sous un nom.
>
> Vos liens et vos réglages s'exportent dans un fichier.
>
> Aucune donnée personnelle récupérée : liens, réglages et recherches récentes restent dans votre navigateur, sans compte, publicité ni mesure d'audience. L'extension est open source, sous licence MIT : github.com/molokoloco/FastWebStart

## Autorisations

| Autorisation | Raison à donner |
|---|---|
| Remplacer la page « nouvel onglet » | C'est la fonction de l'extension. |
| `search` | La touche Entrée lance la recherche avec le moteur choisi par la personne dans son navigateur. |
| `activeTab` | Lit l'adresse et le titre de l'onglet ouvert, seulement au clic sur le bouton de l'extension, pour ajouter cette page aux liens. |
| `storage` | Garde sur l'appareil une copie des liens, des réglages, des widgets et des recherches passées, pour les retrouver après un nettoyage du navigateur. Rien n'est envoyé. |
| Page d'accueil (Firefox seulement) | Au lancement, Firefox ouvre la page d'accueil et non un nouvel onglet : la même page s'y affiche. |

Le contenu des pages visitées n'est jamais lu. Aucun code chargé à distance.

## Données

- Bouton « Ajouter cette page » : l'adresse et le titre de l'onglet sont lus au clic, puis gardés sur l'appareil avec les autres liens.
- Liens, réglages et historique de recherche restent sur l'appareil. Rien n'est envoyé à JulienWeb : `outils/tester-reseau.js` le contrôle.
- Suggestions de Wikipédia : éteintes au départ. Si la personne les allume, le texte tapé est envoyé à fr.wikipedia.org. Firefox demande alors son accord (`searchTerms`).
- Un widget s'exécute dans un cadre isolé : il ne voit ni les liens, ni les réglages, ni les recherches, et la politique de sécurité de ce cadre bloque ses requêtes vers le réseau.

## Avant le dépôt

- [ ] Page de confidentialité : https://fastwebstart.julienweb.fr/confidentialite/, à donner aux boutiques une fois vue en ligne. Source : `confidentialite/`, à relire contre le code à chaque changement de données ou d'autorisation.
- [x] Captures en 1280 × 800 : cinq images dans `boutiques/captures/`, les mêmes pour Chrome et Firefox, à déposer dans l'ordre des numéros. À refaire si la page change d'allure : `node outils/construire-extension.js <dossier>`, puis `node boutiques/captures.js <dossier de travail> <dossier>/chrome`.
- [x] Petite image de présentation en 440 × 280 : `boutiques/presentation.png`, choisie le 01/01/2027, source `boutiques/presentation.html`
- [x] Essais automatiques dans Chrome et Firefox 162 (31/12/2026)
- [ ] Marques citées dans les liens livrés : à garder dans la page, jamais dans le nom ni le résumé

## Versions

- **2.3.1** (01/01/2027, pas encore déposée) : le numéro de version en bas de la page.
- **2.3.0** (01/01/2027, jamais déposée) : huit thèmes de couleurs, dans leur propre onglet des réglages.
- **2.2.0** (01/01/2027, jamais déposée) : deux mises en page, Colonnes et Lignes ; le lien de l'extension mène à fastwebstart.julienweb.fr.
- **2.1.0** (31/12/2026, jamais déposée) : une seule densité, titres en Poppins, Foxy ne cache plus de nom.
- **2.0.0** (31/12/2026, sur GitHub seulement) : première extension, d'après la page de démarrage de 2011 réécrite.
