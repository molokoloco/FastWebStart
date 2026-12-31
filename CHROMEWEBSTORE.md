# Fiche des boutiques d'extensions

Textes à copier dans le tableau de bord du Chrome Web Store et d'addons.mozilla.org. Rien n'est encore déposé.
Mise à jour : 31/12/2026, version 2.0.0.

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
> Quatre mises en page autour d'un gros champ de recherche : colonnes, couronne, côtés, lignes. En clair et en sombre. La page des réglages montre la vôtre à côté : couleur de fond et des titres, police des liens, tailles et hauteur des lignes au pixel, chaque changement se voit aussitôt. Une apparence se garde sous un nom.
>
> Vos liens et vos réglages s'exportent dans un fichier.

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
- Liens, réglages et historique de recherche restent sur l'appareil. Rien n'est envoyé à JulienWeb.
- Suggestions de Wikipédia : éteintes au départ. Si la personne les allume, le texte tapé est envoyé à fr.wikipedia.org. Firefox demande alors son accord (`searchTerms`).
- Un widget s'exécute dans un cadre isolé : il ne voit ni les liens, ni les réglages, ni les recherches, et la politique de sécurité de ce cadre bloque ses requêtes vers le réseau.

## Avant le dépôt

- [x] Compte développeur Chrome Web Store (31/12/2026) : inscription payée, profil rempli et contact vérifié par Julien
  - Nom d'éditeur affiché : **JulienWeb**, comme sur Google Play. Statut : commerçant.
  - Chrome interdit aux extensions d'agir sur les pages du Chrome Web Store : Claude in Chrome n'y lit ni n'y clique rien, le dépôt se fera à la main.
- [x] Compte addons.mozilla.org (31/12/2026) : ancien compte Mozilla de Julien repris, profil vérifié en ligne
  - Nom affiché : **JulienWeb**, site https://julienweb.fr. Le contrat de distribution s'accepte au premier dépôt.
- [x] Page de confidentialité en ligne (31/12/2026) : https://julienweb.fr/demo/fast-web-start-k7m2qd/confidentialite/
  - Source : `confidentialite/`. Elle décrit la version en finition : la relire contre le code avant le dépôt, et à chaque changement de données ou d'autorisation.
  - 🔴 Adresse à donner aux boutiques : https://fastwebstart.julienweb.fr/confidentialite/, pas celle de `/demo/`. Sous-domaine pas encore ouvert le 31/12/2026 : ne rien déclarer avant d'avoir vu la page y répondre.
  - Search Console : facultative. Elle sert seulement au champ « Official URL » de Chrome (lien officiel sous le titre) ; une propriété de type domaine sur julienweb.fr couvre le sous-domaine. Pas demandée pour la confidentialité, l'accueil ni l'assistance.
  - Dépôt depuis Julienweb.fr : `node ops/scripts/_sftp_op.js --no-mirror put demo/fast-web-start-k7m2qd/confidentialite/index.html <source>` (`MSYS_NO_PATHCONV=1`).
- [x] Captures en 1280 × 800 (31/12/2026) : cinq images dans `boutiques/captures/`, les mêmes pour Chrome et Firefox, à déposer dans l'ordre des numéros
  - Prises dans l'extension construite depuis `8acd117`, profil neuf. À refaire si la page change d'allure : `node outils/construire-extension.js <dossier>`, puis `node boutiques/captures.js <dossier de travail> <dossier>/chrome` (30 s).
- [ ] Petite image de présentation en 440 × 280 : facultative, mais Chrome affiche après les autres les extensions qui n'en ont pas
- [x] Essai dans Firefox 162 (31/12/2026)
- [ ] Marques citées dans les liens livrés : à garder dans la page, jamais dans le nom ni le résumé

## Versions

- **2.0.0** (31/12/2026, pas encore déposée) : première extension, d'après la page de démarrage de 2011 réécrite.
