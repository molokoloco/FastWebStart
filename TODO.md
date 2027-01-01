# À faire

Plan validé par Julien le 31/12/2026 : même finition que Flat Clock 3D avant le dépôt sur les boutiques.
Extension en français seulement pour commencer. Accord de Julien avant chaque mise en ligne.

> Deux sessions sur ce dossier : « Refonte FastWebStart » suit la liste ci-dessous, « page bleue, page rouge » le concept en bas de page.
> Avant de modifier un fichier : `git status`, le relire, commit court. `construire-extension.js` sans dossier de sortie remplace
> l'extension que Julien utilise : d'abord un essai dans `D:/.scratch/FastWebStart/ext`, contrôles verts, ensuite seulement.

- [x] Démo : contenu centré, en ligne sur https://julienweb.fr/demo/fast-web-start-k7m2qd/
- [x] Essai par Julien dans son Chrome (dossier `extension/chrome`, chargé non empaqueté) : « ça marche », 31/12
- [x] Page des réglages : panneau à droite de la page, choisi par Julien le 31/12, cinq parties, « Mes styles » avec export et import. Dans l'extension ; pas encore dans la démo en ligne
- [x] Prise en main : guide en quatre étapes au premier lancement, bouton du navigateur « Ajouter cette page à mes liens » (autorisation `activeTab`), 31/12
- [x] Demandes de Julien du 31/12 : Foxy lent et insaisissable, fond Marine et horloge « Julien » en bas à droite au départ, heure et date à droite de la barre, police des liens au choix (les cinq de Flat Clock 3D). Pas encore dans la démo en ligne
- [x] La lettre qui allume les sites, comme en 2011 : `t` agrandit tous les noms en T, `tw` resserre (`outils/tester-clavier.js`), 31/12. Pas encore dans la démo en ligne
- [x] Dense et au pixel, demandé par Julien le 31/12 : couleur propre aux titres, cinq mesures réglables, quatre densités, tous les liens sur une page. Pas encore dans la démo en ligne
- [x] Une seule densité, demandée par Julien le 31/12 : elle remplace les cinq mesures réglables. Titres en Poppins, « Aérée » au départ (branche `densite`)
- [x] Couleurs et tailles choisies par Julien le 31/12 : fond marine, titres ambre à 14 px, liens à 12 px. **Présentation figée** (« ne touche à rien d'autre ») : la finition ne change ni la place des éléments ni le principe de la page
- [x] Finition : icône, mode clair, clavier, petits écrans, relecture indépendante (trois passages), 31/12
- [x] GitHub : licence MIT, CHANGELOG, README avec captures, release 2.0.0 avec les deux fichiers, fabriqués depuis une copie neuve du dépôt, 31/12
- [x] Version 2.1.0 : densité unique, titres en Poppins, Foxy, 31/12
- [x] Couronne et Côtés retirées, demandé par Julien le 01/01/2027 : il reste Colonnes et Lignes (2.2.0)
- [x] Huit thèmes, gardés tous les huit par Julien le 01/01/2027, dans un onglet « Thème » avant Apparence (2.3.0)
- [ ] Adresse fastwebstart.julienweb.fr : README fait, `homepage_url` part avec la prochaine version ; champ « site web » de GitHub changé le 01/01
- [x] Page montrée dans un cadre (article) : les liens s'ouvrent dans un nouvel onglet, 31/12
- [x] Site : page, confidentialité et aide en images sur https://fastwebstart.julienweb.fr/, 31/12
- [ ] Article dans Réalisations, mot-clé réservé d'abord au KEYWORD-MAP de Julienweb.fr
- [ ] Boutiques Chrome et Firefox : fiche développeur, captures, visuels, questionnaires (`CHROMEWEBSTORE.md`)

## Idées de Julien, session « page bleue, page rouge »

- [x] **Pages bleue, blanche et rouge** (31/12) : 51 cartes, bascule en haut, `Alt` + `B`, `W`, `R`. Sur la rouge, pas de Google,
  Entrée cherche avec DuckDuckGo si le moteur réglé est Google.
- [x] **Un seul accueil** (31/12) : plus de parties Accueil et Code, la page est bleue, blanche ou rouge ; toutes les cartes y sont.
- [x] **Noms des sites** (31/12) : capitales pour les sigles seulement (SNCF, EFF) ; un sigle long qui se lit comme un mot n'en garde qu'une (Chatons, Gimp).
- [x] **Médias alternatifs** (31/12) : 33 choisis par Julien, en deux cartes rouges, « Actus » et « Enquêtes et revues ».
- [x] **Quatre mises en page** (31/12), à la place des styles 2011, Nuit et Répertoire : colonnes, couronne, côtés, lignes, un gros champ toujours au milieu. Avis de Julien attendu.
- [x] **Trait blanc près de l'horloge** (31/12) : curseur de texte masqué dans les widgets. Pas reproduit en contrôle ; cause probable, la navigation au curseur de Chrome (touche F7). À confirmer par Julien.
- [ ] Jitsi Meet (`meet.jit.si`) en erreur 400 le 31/12 : la page rouge mène à `jitsi.org`, à réessayer en janvier.
