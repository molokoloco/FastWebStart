# Changelog de Fast Web Start

La plus récente en haut. À compléter à chaque version, avant de fabriquer l'extension.

## À venir

- Réglages : le numéro de version s'affiche à côté du titre, et en entier dans « Données », « À propos ».

## 2.5.0, 02/01/2027

- Foxy est suspendu en haut de la page et la décolle : on voit le creux sombre derrière. Ses contours sont plus lisses. Il flotte, va et vient en transparence, puis s'en va après onze secondes sans souris, comme en 2011.
- En colonnes, deux petites cartes se rangent l'une sous l'autre quand elles tiennent ensemble dans la hauteur de la rangée.
- Plus de choix entre « Colonnes » et « Lignes » : la page s'adapte à la largeur de l'écran, en colonnes sur un ordinateur, en lignes sur un téléphone.
- Aucun widget au départ. « Organiser » affiche une zone « Nouveau widget » à droite, là où le widget arrive ; le bouton Widgets quitte la barre du haut.
- Réglages, Widgets : « Créez le vôtre », avec deux exemples à ouvrir ou à télécharger, Hello World et Flat Clock 3D, et le guide sur GitHub.
- Réglages, Liens : un onglet par page, « Ajouter » en haut, l'export et le retour aux liens d'origine en bas.
- « Modifier » devient un crayon qui se dessine au survol du titre d'une carte. Rien ne bouge plus quand on passe sur les liens, et tout le titre se clique.
- « Organiser » ajoute une croix à côté du crayon : la carte s'efface d'un clic, « Annuler » ou Ctrl + Z la remet.
- Les fenêtres se déplacent par leur barre de titre, et le voile s'éclaircit : la page se voit derrière pendant qu'on modifie une carte. La poignée marche aussi d'un clic ou avec les flèches.
- « Nouvelle carte » se place contre une carte courte, sans repousser le champ de recherche.
- Liens d'origine : les cartes « Contrôles » et « Polices et icônes » (page bleue) sont retirées, Google Fonts passe dans la carte « Google », « Réseaux sociaux » s'appelle « RS ».
- Barre du haut en trois zones : les trois pages à gauche, en puces de couleur avec leur nom au survol, puis le nom du site, la date en toutes lettres et l'heure, sans les secondes, au centre, les boutons à droite. En bas, la signature passe à droite, plus discrète.
- Réglages, Recherche : les suggestions de DuckDuckGo pendant la frappe, en option, éteintes au départ. Dans l'extension seulement ; le navigateur demande votre accord quand vous cochez la case.
- Ajouter des liens : « Analyser mes favoris et importer les plus visités », en tête de la fenêtre, dans l'extension seulement. Vos favoris sont proposés avec leur nombre de visites, une carte par dossier, les 24 premiers cochés ; ceux déjà dans vos cartes sont écartés. Rien n'est ajouté sans votre validation, et « Annuler » retire tout d'un coup. L'accès aux favoris et à l'historique est demandé au clic sur ce bouton, jamais avant, puis rendu à la fermeture. Rien ne sort du navigateur (`outils/tester-favoris.js`).
- Bouton « Ajouter cette page à mes liens » : sur une page de résultats, il propose le site avec sa recherche, et complète un lien déjà rangé qui n'en avait pas. Une case permet de garder la page de résultats telle quelle. Expliqué dans « Raccourcis et aide ».

## 2.4.0, 01/01/2027

- Bleue, Blanche et Rouge ne changent plus que les liens. Le fond, les titres et le thème choisis valent pour les trois pages.
- Une carte que vous créez se voit sur les trois pages. Le choix « Page » la réserve à une seule.
- Vos cartes déjà créées passent aussi sur les trois pages, une seule fois. Un message le dit, avec « Annuler ». Aucun lien ne change.
- « Ranger les liens dans » classe les cartes : sur les trois pages, ou sur une seule.

## 2.3.1, 01/01/2027

- Le bas de la page affiche le numéro de version.

## 2.3.0, 01/01/2027

- Huit thèmes, en un clic : JulienWeb, Noir et blanc, Marine, 2011, Papier, Forêt, Ardoise, Crépuscule. Ils ont leur onglet dans les réglages, avant Apparence.
- Les pastilles de couleur sont remplacées par ces thèmes. Le fond et les titres se règlent toujours à la main, et les couleurs déjà choisies sont gardées.
- Bouton « Ajouter cette page à mes liens » : il propose un nom court, le nom du site pour un accueil, le titre de la page sinon. Il reste modifiable.
- Un contrôle relève les appels de l'extension vers l'extérieur : aucun, tant que vous ne lancez pas de recherche et que Wikipédia reste éteinte (`outils/tester-reseau.js`).

## 2.2.0, 01/01/2027

- Deux mises en page, Colonnes et Lignes. Couronne et Côtés sont retirées : qui les avait choisies retrouve Colonnes, avec ses liens, ses couleurs et ses tailles.
- L'extension renvoie vers le site, https://fastwebstart.julienweb.fr/.

## 2.1.0, 31/12/2026

- Réglages : une seule densité, quatre crans, à la place des cinq mesures au pixel. « Aérée » au départ ; les anciennes mesures passent à la densité la plus proche.
- Titres en Poppins, plus grands que les liens.
- Foxy ne se pose plus sur un nom de site, dans aucune mise en page.
- Petite fenêtre ou grandes lettres : le champ de recherche est à l'écran dès l'ouverture.
- Page montrée dans le cadre d'un autre site : les liens s'ouvrent dans un nouvel onglet, pas dans le cadre.
- Premier lancement dans Firefox : le guide s'affiche même si le stockage du navigateur tarde à répondre.

## 2.0.0, sur GitHub depuis le 31/12/2026

Réécriture complète, en HTML, CSS et JavaScript natifs. Pour la première fois, une extension pour Chrome et pour Firefox,
en plus de la page en ligne.

### Ajouté
- Extension : la page remplace le nouvel onglet, et un bouton du navigateur ajoute le site ouvert à vos liens.
- Trois pages, bleue, blanche et rouge : 488 liens livrés en 51 cartes.
- Collage de liens depuis une page web, des marque-pages, du JSON, du XML, du CSV, du Markdown ou un mail.
- Un champ de texte par carte, une adresse et son titre par ligne.
- Quatre mises en page : colonnes, couronne, côtés, lignes.
- Page de réglages : couleurs, neuf polices pour les liens, cinq mesures au pixel, apparences à garder et à échanger.
- Widgets sur les bords de la page, à créer, importer et exporter. Le premier est l'horloge Flat Clock 3D.
- Raccourcis de recherche (`yt miles davis`), articles de Wikipédia proposés pendant la frappe, au choix.
- Guide en quatre étapes au premier lancement.
- Copie de sauvegarde des liens dans l'extension.

### Gardé de 2011
- Un champ de recherche au milieu, tous les sites autour : un clic sur un site y cherche le texte tapé.
- La lettre tapée qui allume les sites.
- Foxy, qui suit la souris et ne se laisse pas attraper.

### Retiré
- PHP, jQuery et leurs extensions : la page n'a plus besoin de serveur.

## Version 1, février 2011

Première version, en PHP et jQuery. Elle reste dans `v1-2011/`, sous l'étiquette `v1-2011`.
