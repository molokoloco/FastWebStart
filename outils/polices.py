"""Polices proposées pour les liens : les cinq de Flat Clock 3D (SIL OFL 1.1), réduites aux lettres latines.

    python outils/polices.py "<chemin du dépôt flat-clock-3d>"

Orbitron, Playfair Display et Squada One ont un nom réservé : une version modifiée doit s'appeler autrement, d'où
« FWS ... ». Mention d'auteur et licence restent dans le fichier ; les textes OFL sont dans src/polices/.
"""
import os
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = os.path.join(sys.argv[1], "app", "src", "main", "res", "font")
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "polices")
TEXTE = "".join(map(chr, [*range(0x20, 0x7F), *range(0xA0, 0x180)])) + "\u2009\u202f–—‘’‚“”„†•…‰‹›€™→"
POLICES = [
    # fichier, nom, graisse figée, chiffres alignés
    ("orbitron", "FWS Orb", 500, False),
    ("montserrat", "FWS Mon", 500, False),
    ("bebas_neue", "FWS Beb", None, False),
    ("playfair_display", "FWS Pla", 500, True),
    ("squada_one", "FWS Squ", None, False),
]


def aligner(f):
    """Chiffres alignés de Playfair Display (« 'lnum' 1 ») à la place des elzéviriens."""
    gsub = f["GSUB"].table
    lookups = {i for r in gsub.FeatureList.FeatureRecord if r.FeatureTag == "lnum" for i in r.Feature.LookupListIndex}
    remplace = {}
    for i in lookups:
        for st in gsub.LookupList.Lookup[i].SubTable:
            remplace.update(getattr(st, "ExtSubTable", st).mapping)
    for table in f["cmap"].tables:
        for code, glyphe in list(table.cmap.items()):
            if 48 <= code <= 57:
                table.cmap[code] = remplace.get(glyphe, glyphe)


for fichier, nom, graisse, alignes in POLICES:
    f = TTFont(os.path.join(SOURCE, fichier + ".ttf"))
    if graisse:
        f = instancer.instantiateVariableFont(f, {"wght": graisse})
    if alignes:
        aligner(f)
    o = subset.Options()
    o.flavor = "woff2"
    o.layout_features = ["kern", "mark", "ccmp", "liga"]
    o.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
    o.hinting = False
    o.desubroutinize = True
    s = subset.Subsetter(o)
    s.populate(text=TEXTE)
    s.subset(f)
    for r in f["name"].names:
        if r.nameID in (1, 4):
            r.string = nom
        elif r.nameID in (3, 6):
            r.string = nom.replace(" ", "")
    f.flavor = "woff2"
    chemin = os.path.join(SORTIE, "liens-" + fichier.split("_")[0] + ".woff2")
    f.save(chemin)
    c, e = f.getBestCmap(), f["head"].unitsPerEm
    x = f["glyf"][c[120]].yMax / e if "glyf" in f else 0
    manque = "".join(k for k in "éèêëàâçùûîïôœÉÈÀÇŒ’…–—«»€" if ord(k) not in c)
    # Largeur moyenne d'un mot courant, pour régler size-adjust dans style.css
    mot = "Bibliothèque nationale"
    large = sum(f["hmtx"][c[ord(k)]][0] for k in mot if ord(k) in c) / e / len(mot)
    print(os.path.basename(chemin), os.path.getsize(chemin), "octets, x", round(x, 3), "largeur", round(large, 3), "manque", ascii(manque))
