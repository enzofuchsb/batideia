"""Gera os ícones PNG do app (icons/) a partir de assets/sprites/bat-morcego.svg.
Lê os <path> do SVG em pixel art (só retângulos "Mx yhWvHh-Wz") e pinta com Pillow.
Uso (na raiz do projeto): python ferramentas/gerar-icones.py"""
import os, re
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
svg = open(os.path.join(RAIZ, "assets", "sprites", "bat-morcego.svg"), encoding="utf-8").read()
W, H = map(int, re.search(r'viewBox="0 0 (\d+) (\d+)"', svg).groups())
# lista de (cor, x, y, largura, altura)
rets = [(cor, int(x), int(y), int(w), int(h))
        for cor, d in re.findall(r'<path fill="([^"]+)" d="([^"]+)"', svg)
        for x, y, w, h in re.findall(r"M(\d+) (\d+)h(\d+)v(\d+)h-\d+z", d)]

def icone(tam, margem):
    img = Image.new("RGB", (tam, tam), "#2B2352")
    esc = (tam - 2 * margem) // max(W, H)
    x0, y0 = (tam - W * esc) // 2, (tam - H * esc) // 2
    for cor, x, y, w, h in rets:
        img.paste(cor, (x0 + x * esc, y0 + y * esc, x0 + (x + w) * esc, y0 + (y + h) * esc))
    return img

for nome, tam, m in (("icon-180", 180, 10), ("icon-192", 192, 10), ("icon-512", 512, 30), ("icon-512-maskable", 512, 90)):
    icone(tam, m).save(os.path.join(RAIZ, "icons", nome + ".png"))
print("ícones gerados")
