"""Sous-ensembles des quatre polices de l'application (SIL OFL 1.1) pour le widget.

    python sous-ensembles.py "<chemin du dépôt flat-clock-3d>"

Lettres latines et chiffres seulement, graisse figée comme dans ClockStyle.kt (enum ClockFont), chiffres alignés de
Playfair Display (« 'lnum' 1 ») mis à la place des elzéviriens. Orbitron et Playfair Display ont un nom réservé :
une version modifiée doit s'appeler autrement, d'où « FC3D ... ». Mention d'auteur et licence restent dans le fichier.
"""
import os
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = os.path.join(sys.argv[1], "app", "src", "main", "res", "font")
ICI = os.path.dirname(os.path.abspath(__file__))
TEXTE = "".join(map(chr, range(32, 127))) + "\u00a0àâäáãåæçèéêëìíîïñòóôöõøœùúûüýßÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ’"
POLICES = [
    # fichier, nom du sous-ensemble, graisse figée, chiffres alignés
    ("orbitron", "FC3D Orb", 400, False),
    ("montserrat", "FC3D Mon", 600, False),
    ("bebas_neue", "FC3D Beb", None, False),
    ("playfair_display", "FC3D Pla", 600, True),
]

for fichier, nom, graisse, alignes in POLICES:
    f = TTFont(os.path.join(SOURCE, fichier + ".ttf"))
    if graisse:
        f = instancer.instantiateVariableFont(f, {"wght": graisse})
    if alignes:
        gsub = f["GSUB"].table
        lookups = {i for r in gsub.FeatureList.FeatureRecord if r.FeatureTag == "lnum" for i in r.Feature.LookupListIndex}
        remplace = {}
        for i in lookups:
            for st in gsub.LookupList.Lookup[i].SubTable:
                remplace.update(getattr(st, "ExtSubTable", st).mapping)
        for table in f["cmap"].tables:
            for code, glyphe in list(table.cmap.items()):
                if 48 <= code <= 57:
                    table.cmap[code] = remplace.get(glyphe, glyphe)  # tables partagées : déjà fait
    o = subset.Options()
    o.flavor = "woff2"
    o.layout_features = ["kern", "mark", "ccmp"]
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
    sortie = os.path.join(ICI, fichier + ".woff2")
    f.save(sortie)
    # Cotes reprises dans source.html : jambages (hhea) et hauteur du H, en part du corps.
    e = f["head"].unitsPerEm
    h = f["glyf"][f.getBestCmap()[72]]
    print(fichier, os.path.getsize(sortie), "octets ; montante", f["hhea"].ascent / e, "descendante", -f["hhea"].descent / e, "H", h.yMax / e)
