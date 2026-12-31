# Format d'un widget Fast Web Start (version 1)

Un widget est un seul fichier `<id>.widget.json`. On l'importe, on l'exporte, on se le passe par mail. Il ne dépend
d'aucun fichier voisin et n'appelle jamais le réseau.

```json
{
  "fwsWidget": 1,
  "id": "flat-clock-3d",
  "nom": "Flat Clock 3D",
  "version": "1.0.0",
  "auteur": "Julien, JulienWeb",
  "source": "https://github.com/molokoloco/flat-clock-3d",
  "licence": "MIT",
  "description": "L'horloge en relief de Julien.",
  "taille": { "l": 220, "h": 220, "min": 120, "max": 420, "ratio": true },
  "options": [
    { "cle": "modele", "nom": "Modèle", "type": "choix", "defaut": "2013",
      "choix": [["2013", "2013"], ["julien", "Julien"]] },
    { "cle": "trotteuse", "nom": "Trotteuse", "type": "oui-non", "defaut": true }
  ],
  "html": "<style>…</style><div id=\"w\"></div><script>…</script>"
}
```

- `id` : minuscules, chiffres et tirets, 40 caractères au plus.
- `taille` : largeur et hauteur de départ en px, bornes `min` et `max` de la largeur, `ratio` garde les proportions.
- `options.type` : `choix`, `oui-non`, `nombre` (avec `min`, `max`, `pas`), `couleur` (`#rrggbb`), `texte`.
- `html` : fragment complet, `<style>` et `<script>` en ligne compris. 200 Ko au plus. Images et polices en `data:`.

## Où il s'exécute

Dans `bac.html`, un cadre `sandbox="allow-scripts"` au fond transparent, sans accès à la page, aux liens, au stockage
ni au réseau (`default-src 'none'`). Le même montage passe dans une extension Chrome ou Firefox en Manifest V3.
`localStorage`, `fetch`, `alert`, les liens et les fenêtres y sont donc inutilisables.

## Ce que la page fournit

`window.widget` existe avant le premier `<script>` du fragment :

| | |
|---|---|
| `widget.options` | valeurs choisies par l'utilisateur, défauts compris |
| `widget.theme` | `{ sombre, fond, texte, accent }`, couleurs CSS du style en cours |
| `widget.langue` | `"fr"` |
| `widget.reduit` | `true` si l'utilisateur a demandé moins de mouvement |
| `widget.quand('options', f)` | rappelle `f(options)` après un réglage, sans recharger |
| `widget.quand('theme', f)` | rappelle `f(theme)` au changement de style ou de clair/sombre |
| `widget.quand('pointeur', f)` | rappelle `f({ x, y })` : position de la souris dans la page, de -1 à 1, relative au centre du widget (0, 0 au centre, -1 à gauche et en haut), au plus une fois par image |
| `widget.quand('visible', f)` | rappelle `f(true ou false)` : à `false`, arrêter toute boucle |

Le cadre prend toute la place donnée : dessiner en 100 % de `innerWidth` × `innerHeight`, et suivre `resize`.
