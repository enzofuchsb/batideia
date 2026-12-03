"""Gera os sprites do app em assets/ usando o gerador-pixel-art.py.
- bat-bravo/comendo/dormindo/triste.svg: o morcego com outros rostos
- coco.svg e osso.svg
- os ícones PNG em icons/ (a partir do morcego)
Uso (na raiz do projeto): python ferramentas/gerar-sprites.py"""
import importlib.util, os
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("gpa", os.path.join(RAIZ, "gerador-pixel-art.py"))
gpa = importlib.util.module_from_spec(spec); spec.loader.exec_module(gpa)

W, H = 41, 32
CX = 20.5  # centro do morcego

def svg(grade, cores):
    w, h = len(grade[0]), len(grade)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges">%s</svg>'
            % (w, h, gpa.paths(grade, cores)))

def espelho(x):  # coluna do outro lado do rosto
    return W - 1 - x

def apagar_boca(g):
    """Pinta a área da boca com a cor da pele/barriga."""
    for j in range(21, 25):
        for i in range(16, 25):
            if g[j][i] in ("T", "W", "C") and not (j == 21):
                g[j][i] = "B" if gpa.in_ellipse(i + .5, j + .5, CX, 25.5, 5, 3.2) else "M"

def fechar_olhos(g):
    """Olho fechado: apaga o olho e desenha um tracinho curvo."""
    for ex in (16.5, W - 16.5):
        gpa.fill_ellipse(g, ex, 16.5, 3.6, 4.3, "M", only=("K", "W"))
    for x0 in (14, espelho(18)):
        for k in range(5):
            linha = 17 if k in (0, 4) else 18   # pontas em cima, meio embaixo: ‿
            g[linha][x0 + k] = "K"

def bravo():
    g = gpa.make_bat()
    # sobrancelhas inclinadas pra dentro
    gpa.line(g, 13, 11, 19, 13, "K"); gpa.line(g, espelho(13), 11, espelho(19), 13, "K")
    gpa.line(g, 13, 12, 18, 14, "K"); gpa.line(g, espelho(13), 12, espelho(18), 14, "K")
    apagar_boca(g)
    for i in range(18, 23): g[23][i] = "T"   # boca reta e tensa
    g[24][17] = "T"; g[24][23] = "T"         # cantos pra baixo
    return g

def comendo():
    g = gpa.make_bat()
    apagar_boca(g)
    gpa.fill_ellipse(g, CX, 23.5, 3.6, 2.2, "T")   # boca bem aberta
    for i in range(19, 22): g[24][i] = "C"          # linguinha
    g[22][18] = "W"; g[22][22] = "W"               # dentinhos
    return g

def dormindo():
    g = gpa.make_bat()
    fechar_olhos(g)
    apagar_boca(g)
    for i in range(19, 22): g[22][i] = "T"   # boquinha pequena
    return g

def triste():
    g = gpa.make_bat()
    apagar_boca(g)
    for i in range(18, 23): g[22][i] = "T"   # boca em arco pra baixo
    g[23][17] = "T"; g[23][23] = "T"
    return g

def escrever(nome, texto):
    with open(os.path.join(RAIZ, "assets", nome), "w", encoding="utf-8") as f:
        f.write(texto)

for nome, fn in (("bravo", bravo), ("comendo", comendo), ("dormindo", dormindo), ("triste", triste)):
    escrever("bat-%s.svg" % nome, svg(fn(), gpa.BATC))
escrever("coco.svg", svg(gpa.sprite_from_map(gpa.POOP, gpa.POOPC), gpa.POOPC))
OSSO_C = {"#": "#F2EEFF"}
escrever("osso.svg", svg(gpa.sprite_from_map(gpa.BONE, OSSO_C), OSSO_C))

# Ícones PNG: morcego feliz centralizado no fundo roxo
def icone(tam, margem):
    g = gpa.make_bat()
    img = Image.new("RGB", (tam, tam), "#2B2352")
    esc = (tam - 2 * margem) // W
    x0, y0 = (tam - W * esc) // 2, (tam - H * esc) // 2
    for j, linha in enumerate(g):
        for i, c in enumerate(linha):
            if c: img.paste(gpa.BATC[c], (x0 + i * esc, y0 + j * esc, x0 + (i + 1) * esc, y0 + (j + 1) * esc))
    return img

os.makedirs(os.path.join(RAIZ, "icons"), exist_ok=True)
for nome, tam, m in (("icon-180", 180, 10), ("icon-192", 192, 10), ("icon-512", 512, 30), ("icon-512-maskable", 512, 90)):
    icone(tam, m).save(os.path.join(RAIZ, "icons", nome + ".png"))
print("sprites e ícones gerados")
