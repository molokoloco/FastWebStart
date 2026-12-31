"""Icônes PNG de l'extension, d'après src/icone.svg : python outils/icones.py"""
from pathlib import Path
from PIL import Image, ImageDraw

SORTIE = Path(__file__).parent.parent / 'src/extension/icones'
HAUT, BAS = (0x41, 0x60, 0x8F), (0x0F, 0x78, 0x96)
E = 16  # dessin seize fois plus grand que le repère de 64, puis réduction
grand = Image.new('RGBA', (64 * E, 64 * E))
fond = Image.new('RGBA', grand.size)
trait = ImageDraw.Draw(fond)
for y in range(64 * E):
    t = y / (64 * E - 1)
    trait.line([(0, y), (64 * E, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(HAUT, BAS)) + (255,))
masque = Image.new('L', grand.size)
ImageDraw.Draw(masque).rounded_rectangle([0, 0, 64 * E - 1, 64 * E - 1], 14 * E, fill=255)
grand.paste(fond, mask=masque)
d = ImageDraw.Draw(grand)
bloc = lambda x, y, l, h, r, c: d.rounded_rectangle([x * E, y * E, (x + l) * E - 1, (y + h) * E - 1], r * E, fill=c)
for y in (11, 41):
    for x in (12, 27, 42):
        bloc(x, y, 10, 12, 2, '#d4ecff')
bloc(8, 27, 48, 10, 3, '#fff')
SORTIE.mkdir(parents=True, exist_ok=True)
for n in (16, 32, 48, 128):
    grand.resize((n, n), Image.LANCZOS).save(SORTIE / f'{n}.png', optimize=True)
