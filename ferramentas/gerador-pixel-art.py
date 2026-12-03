#!/usr/bin/env python3
# Gera as telas pixel art do Morcego a partir de grades de celulas.
import sys
from collections import defaultdict

OUT = '/home/claude/morcego-design/project/'
FONT = "'Pixelify Sans',monospace"

# ---------------------------------------------------------------- grade
def new_grid(w, h): return [[None] * w for _ in range(h)]

def in_ellipse(px, py, cx, cy, rx, ry):
    return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1.0

def fill_ellipse(g, cx, cy, rx, ry, c, only=None):
    for j in range(len(g)):
        for i in range(len(g[0])):
            if in_ellipse(i + .5, j + .5, cx, cy, rx, ry):
                if only is None or g[j][i] in only: g[j][i] = c

def in_poly(px, py, pts):
    inside = False
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % n]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside

def fill_poly(g, pts, c):
    for j in range(len(g)):
        for i in range(len(g[0])):
            if in_poly(i + .5, j + .5, pts): g[j][i] = c

def fill_rect(g, x, y, w, h, c):
    for j in range(y, y + h):
        for i in range(x, x + w):
            if 0 <= j < len(g) and 0 <= i < len(g[0]): g[j][i] = c

def line(g, x0, y0, x1, y1, c):
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx = 1 if x0 < x1 else -1; sy = 1 if y0 < y1 else -1
    err = dx + dy
    while True:
        if 0 <= y0 < len(g) and 0 <= x0 < len(g[0]): g[y0][x0] = c
        if x0 == x1 and y0 == y1: break
        e2 = 2 * err
        if e2 >= dy: err += dy; x0 += sx
        if e2 <= dx: err += dx; y0 += sy

def outline(g, c):
    h, w = len(g), len(g[0])
    add = []
    for j in range(h):
        for i in range(w):
            if g[j][i] is None:
                for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = i + di, j + dj
                    if 0 <= a < w and 0 <= b < h and g[b][a] is not None:
                        add.append((i, j)); break
    for i, j in add: g[j][i] = c

def rects(g):
    h, w = len(g), len(g[0])
    used = [[False] * w for _ in range(h)]
    out = defaultdict(list)
    for y in range(h):
        for x in range(w):
            c = g[y][x]
            if c is None or used[y][x]: continue
            x2 = x
            while x2 + 1 < w and g[y][x2 + 1] == c and not used[y][x2 + 1]: x2 += 1
            y2 = y
            while y2 + 1 < h and all(g[y2 + 1][i] == c and not used[y2 + 1][i] for i in range(x, x2 + 1)): y2 += 1
            for j in range(y, y2 + 1):
                for i in range(x, x2 + 1): used[j][i] = True
            out[c].append((x, y, x2 - x + 1, y2 - y + 1))
    return out

def paths(g, cols, ox=0, oy=0):
    parts = []
    for c, lst in rects(g).items():
        d = ''.join('M%d %dh%dv%dh-%dz' % (x + ox, y + oy, w, h, w) for x, y, w, h in lst)
        parts.append('<path fill="%s" d="%s"/>' % (cols[c], d))
    return ''.join(parts)

def sprite_from_map(rows, cmap):
    g = new_grid(len(rows[0]), len(rows))
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch in cmap: g[j][i] = ch
    return g

def mono_icon(rows, px=2, color='currentColor', extra=''):
    g = sprite_from_map(rows, {'#': 1})
    d = ''.join('M%d %dh%dv%dh-%dz' % (x, y, w, h, w) for lst in rects(g).values() for x, y, w, h in lst)
    w, h = len(rows[0]), len(rows)
    return ('<svg width="%d" height="%d" viewBox="0 0 %d %d" shape-rendering="crispEdges" aria-hidden="true" %s>'
            '<path fill="%s" d="%s"/></svg>') % (w * px, h * px, w, h, extra, color, d)

# ---------------------------------------------------------------- sprites
BATC = dict(K='#1B1030', M='#8B6CE0', L='#B49BFA', S='#6B4FC6', WM='#5A3EA8', WB='#7D60D0',
            P='#F29BC8', B='#DCCBFF', W='#FFFFFF', C='#FF8FB0', T='#3A1A4D')

def make_bat():
    W, H = 41, 32
    g = new_grid(W, H)
    mx = lambda pts: [(W - x, y) for x, y in pts]
    wing = [(11, 13), (1, 6), (4, 13), (1, 18), (5, 22), (3, 28), (8, 24), (11, 25)]
    fill_poly(g, wing, 'WM'); fill_poly(g, mx(wing), 'WM')
    for x1, y1, x2, y2 in [(10, 14, 2, 7), (10, 15, 2, 18), (10, 17, 4, 28)]:
        line(g, x1, y1, x2, y2, 'WB'); line(g, W - 1 - x1, y1, W - 1 - x2, y2, 'WB')
    cx, cy, r = 20.5, 18.5, 9.5
    for j in range(H):
        for i in range(W):
            dx, dy = i + .5 - cx, j + .5 - cy
            if dx * dx + dy * dy <= r * r:
                c = 'M'
                if dx + dy > 9: c = 'S'
                elif (dx + 5) ** 2 + (dy + 5) ** 2 < 20: c = 'L'
                g[j][i] = c
    ear = [(11.5, 11), (12, 2.5), (18.5, 9)]
    inner = [(13, 10), (13, 5.5), (16.5, 9)]
    for p, c in ((ear, 'M'), (mx(ear), 'M'), (inner, 'P'), (mx(inner), 'P')): fill_poly(g, p, c)
    fill_ellipse(g, 20.5, 25.5, 5, 3.2, 'B', only=('M', 'S', 'L'))
    for ex in (16.5, W - 16.5):
        fill_ellipse(g, ex, 16.5, 3.6, 4.3, 'K')
        fill_ellipse(g, ex, 16.5, 2.7, 3.4, 'W')
    for px_ in (17.3, W - 17.3):
        fill_ellipse(g, px_, 17.3, 1.7, 1.7, 'K')
    g[16][17] = 'W'; g[16][23] = 'W'
    for c in (13, 14, 26, 27): g[21][c] = 'C'
    for c in range(17, 24): g[22][c] = 'T'
    for c in range(18, 23): g[23][c] = 'T'
    g[22][18] = 'W'; g[22][22] = 'W'; g[23][20] = 'C'
    fill_rect(g, 15, 28, 3, 2, 'S'); fill_rect(g, 23, 28, 3, 2, 'S')
    for c in (15, 17, 23, 25): g[30][c] = 'S'
    outline(g, 'K')
    return g

POOP = ["....k....", "...kbk...", "..kbhbk..", "..kbbbk..", ".kbbbbbk.", "kbbkbkbbk", "kbbbbbbbk", ".kkkkkkk."]
POOPC = dict(k='#3B2312', b='#8A5A2B', h='#BF8A4C')
def poop_svg(px=4):
    g = sprite_from_map(POOP, POOPC)
    return ('<svg width="%d" height="%d" viewBox="0 0 9 8" shape-rendering="crispEdges" aria-hidden="true">%s</svg>'
            % (9 * px, 8 * px, paths(g, POOPC)))

BONE = ["##.....##", ".#######.", ".#######.", "##.....##"]
SMILE = [".#####.", "#.....#", "#.#.#.#", "#.....#", "#.###.#", "#.....#", ".#####."]
SPARK = ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", ".#...#."]
BATI = ["##........##", "####....####", "############", "###.####.###", "############", ".##..##..##.", "..#......#.."]
POOPI = ["....#....", "...###...", "..#####..", "..#####..", ".#######.", "###.#.###", "#########", ".#######."]
def game_rows():
    rows = [list('.##########.'), list('############'), list('############'), list('############'), list('.####..####.'), list('..##....##..')]
    for x, y in ((2, 2), (1, 3), (2, 3), (3, 3), (2, 4)): rows[y][x] = '.'
    for x, y in ((9, 2), (10, 3)): rows[y][x] = '.'
    return [''.join(r) for r in rows]

# ---------------------------------------------------------------- cenario
SC = dict(wa='#2B2352', wb='#32295F', wp='#241C46', rail='#40337A', base='#1B1030',
          fl='#5A3D2B', fline='#46301F', fhi='#6A4A35', fr='#6B4423', fr2='#8A5A31',
          sky='#171B4B', star='#FFF3B0', moon='#FFF3B0', rug1='#6B3F94', rug2='#47296B',
          sh='#3A261B', pic='#3A2C70', fly='#1B1030')

def make_scene():
    W, H = 65, 112
    g = new_grid(W, H)
    for y in range(0, 70):
        for x in range(W): g[y][x] = 'wb' if (x % 8) < 4 else 'wa'
    fill_rect(g, 0, 70, W, 1, 'rail')
    fill_rect(g, 0, 71, W, 11, 'wp')
    for x in range(6, W, 13): fill_rect(g, x, 72, 1, 9, 'wb')
    fill_rect(g, 0, 82, W, 1, 'base')
    fill_rect(g, 0, 83, W, 29, 'fl')
    fill_rect(g, 0, 83, W, 1, 'fhi')
    lines = [88, 94, 101, 109]
    for ly in lines: fill_rect(g, 0, ly, W, 1, 'fline')
    bands = [83] + lines
    for k, y0 in enumerate(bands):
        y1 = (bands + [112])[k + 1]
        for x in range((k * 17) % 26, W, 26): fill_rect(g, x, y0 + 1, 1, y1 - y0 - 1, 'fline')
    # janela
    fill_rect(g, 3, 48, 17, 2, 'fr2')
    fill_rect(g, 5, 26, 13, 22, 'fr'); fill_rect(g, 7, 28, 9, 18, 'sky')
    fill_rect(g, 11, 28, 1, 18, 'fr'); fill_rect(g, 7, 36, 9, 1, 'fr')
    for x, y in ((8, 30), (9, 43), (14, 40), (8, 33), (15, 44), (13, 29), (10, 39)): g[y][x] = 'star'
    fill_ellipse(g, 13.7, 32.2, 2.7, 2.7, 'moon', only=('sky',))
    fill_ellipse(g, 14.9, 31.4, 2.4, 2.4, 'sky', only=('moon',))
    # quadro
    fill_rect(g, 49, 28, 11, 13, 'fr'); fill_rect(g, 50, 29, 9, 11, 'pic')
    fill_ellipse(g, 54.5, 33.5, 2.2, 2.2, 'moon', only=('pic',))
    for x, y in ((52, 31), (57, 37), (51, 38)): g[y][x] = 'star'
    # tapete e sombra
    fill_ellipse(g, 32.5, 97, 24, 7, 'rug1'); fill_ellipse(g, 32.5, 97, 21, 5.6, 'rug2')
    fill_ellipse(g, 32.5, 91.4, 15, 1.9, 'sh')
    return g

def scene_svg():
    bat = make_bat()
    scene = make_scene()
    cols = dict(SC); cols.update(BATC)
    body = paths(scene, SC)
    body += '<g>' + paths(bat, BATC, 12, 61) + '</g>'
    pg = sprite_from_map(POOP, POOPC)
    for (x, y) in ((7, 99), (29, 104), (47, 97)):
        body += paths(pg, POOPC, x, y)
    body += '<path fill="#1B1030" d="M9 95h1v1h-1zM13 94h1v1h-1z"/>'
    return ('<svg viewBox="0 0 65 112" width="390" height="672" shape-rendering="crispEdges" '
            'style="position:absolute;left:0;top:0;display:block" role="img" '
            'aria-label="Quarto do morcego, com janela, tapete e três cocôs no chão">%s</svg>' % body)

# ---------------------------------------------------------------- pecas de UI
def poly(n):
    return ('polygon(%dpx 0,calc(100%% - %dpx) 0,calc(100%% - %dpx) %dpx,100%% %dpx,100%% calc(100%% - %dpx),'
            'calc(100%% - %dpx) calc(100%% - %dpx),calc(100%% - %dpx) 100%%,%dpx 100%%,%dpx calc(100%% - %dpx),'
            '0 calc(100%% - %dpx),0 %dpx,%dpx %dpx)') % (n, n, n, n, n, n, n, n, n, n, n, n, n, n, n, n)

def pbox(inner, bg, border='#1B1030', n=3, so='', si=''):
    return ('<div style="clip-path:%s;background:%s;padding:%dpx;%s"><div style="clip-path:%s;background:%s;%s">%s</div></div>'
            % (poly(n), border, n, so, poly(n), bg, si, inner))

def pbtn(text, bg, fg='#1B1030', h=44, so=''):
    return ('<button type="button" style="border:0;margin:0;padding:3px;background:#1B1030;clip-path:%s;cursor:pointer;display:block;%s">'
            '<span style="display:flex;align-items:center;justify-content:center;height:%dpx;padding:0 14px;background:%s;color:%s;'
            'clip-path:%s;box-shadow:inset 0 -4px 0 rgba(0,0,0,.25);font:600 15px %s">%s</span></button>'
            % (poly(3), so, h - 6, bg, fg, poly(3), FONT, text))

def bar(pct, color, h=10):
    return ('<div style="background:#1B1030;padding:2px"><div style="background:#14102A;height:%dpx">'
            '<div style="width:%d%%;height:%dpx;background:repeating-linear-gradient(90deg,%s 0 6px,#14102A 6px 8px)"></div></div></div>'
            % (h, pct, h, color))

def nav(active):
    def tab(href, label, icon, key, extra=''):
        on = key == active
        col = '#FFD27A' if on else '#B3A9D9'
        cur = ' aria-current="page"' if on else ''
        bar_ = '<span style="position:absolute;top:-3px;left:22%%;right:22%%;height:3px;background:%s"></span>' % ('#FFD27A' if on else 'transparent')
        return ('<a href="%s"%s style="flex:1;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;'
                'color:%s;font:%d 13px %s;text-decoration:none">%s%s%s</a>'
                % (href, cur, col, 700 if on else 500, FONT, bar_, icon, label))
    badge = ('<span style="position:relative;display:flex">%s<span style="position:absolute;top:-8px;right:-12px;min-width:16px;height:16px;'
             'background:#FFD27A;color:#1B1030;font:700 11px %s;display:flex;align-items:center;justify-content:center">3</span></span>'
             % (mono_icon(POOPI, 3), FONT))
    return ('<nav style="height:76px;flex:none;box-sizing:border-box;background:#241C46;border-top:3px solid #40337A;display:flex">'
            + tab('Main.dc.html', 'Início', mono_icon(BATI, 3), 'home')
            + tab('Lembretes.dc.html', 'Lembretes', badge, 'rem')
            + tab('Jogos.dc.html', 'Jogos', mono_icon(game_rows(), 3), 'games')
            + '</nav>')

HEAD = ('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<title>%s</title>\n<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n'
        '<helmet>\n<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">\n'
        '<style>\nbody{margin:0}\na{text-decoration:none;color:inherit}\ninput::placeholder{color:#8F89AB}\n</style>\n</helmet>\n')
TAIL = ('\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{"$preview":{"width":390,"height":844}}\'>\n'
        'class Component extends DCLogic {\n  renderVals() { return {}; }\n}\n</script>\n</body>\n</html>\n')
ROOT = ('<div style="width:390px;height:844px;box-sizing:border-box;background:#2B2352;color:#F2EEFF;font-family:%s;'
        'display:flex;flex-direction:column;overflow:hidden;position:relative">' % FONT)
STRIPES = 'background:repeating-linear-gradient(90deg,#2B2352 0 32px,#32295F 32px 64px)'
SHADOW = 'text-shadow:3px 3px 0 #1B1030'

# ---------------------------------------------------------------- Inicio
def stat(icon, label, pct, color):
    inner = ('<div style="padding:6px 8px 7px;display:flex;flex-direction:column;gap:5px">'
             '<div style="display:flex;align-items:center;gap:6px;font:600 12px %s;letter-spacing:.5px">%s%s</div>%s</div>'
             % (FONT, icon, label, bar(pct, color)))
    return '<div style="flex:1;min-width:0">%s</div>' % pbox(inner, '#241C46')

def slot(label, pct):
    if label is None:
        inner = '<div style="height:44px;display:flex;align-items:center;justify-content:center;font:500 13px %s;color:#B3A9D9">livre</div>' % FONT
    else:
        inner = ('<div style="height:44px;box-sizing:border-box;padding:6px 8px;display:flex;flex-direction:column;justify-content:space-between">'
                 '<span style="font:600 14px %s">%s</span>%s</div>' % (FONT, label, bar(pct, '#A78BFA', 6)))
    return '<div style="flex:1;min-width:0">%s</div>' % pbox(inner, '#241C46')

def bubble(text):
    tail = ''
    for w, iw in ((18, 12), (12, 6), (6, 0)):
        inner = '<div style="width:%dpx;height:6px;background:#F2EEFF;margin:0 auto"></div>' % iw if iw else ''
        tail += '<div style="width:%dpx;height:6px;background:#1B1030;margin:0 auto;display:flex;align-items:center">%s</div>' % (w, inner)
    tail = tail.replace('margin:0 auto;display:flex;align-items:center"><div style="width:12px;height:6px;background:#F2EEFF;margin:0 auto">',
                        'margin:-3px auto 0;display:flex;align-items:center;position:relative"><div style="width:12px;height:6px;background:#F2EEFF;margin:0 auto">', 1)
    box = pbox('<div style="padding:10px 14px;font:600 17px %s;color:#1B1030;text-align:center;white-space:nowrap">%s</div>' % (FONT, text), '#F2EEFF')
    return '<div style="position:absolute;left:0;right:0;top:306px;display:flex;flex-direction:column;align-items:center">%s%s</div>' % (box, tail)

def page_main():
    hud = ('<div style="position:absolute;left:0;right:0;top:0;padding:14px 16px 0;display:flex;flex-direction:column;gap:10px">'
           '<div style="display:flex;gap:8px">%s%s%s</div>'
           '<div style="display:flex;align-items:center;gap:8px"><span style="font:700 12px %s;letter-spacing:.5px;width:58px">BARRIGA</span>%s%s%s</div></div>'
           % (stat(mono_icon(BONE, 2, '#FFD27A'), 'FOME', 35, '#FFB547'),
              stat(mono_icon(SMILE, 2, '#C4B0FF'), 'HUMOR', 70, '#A78BFA'),
              stat(mono_icon(SPARK, 2, '#7BE0B8'), 'LIMPEZA', 40, '#4FD1A0'),
              FONT, slot('2h 10m', 28), slot('3h 40m', 8), slot(None, 0)))
    panel_in = ('<div style="height:96px;box-sizing:border-box;padding:8px 16px 12px;display:flex;flex-direction:column;gap:6px;background:#1B1030">'
                '<label for="idea" style="font:500 13px %s;color:#B3A9D9">Cada palavra leva 1 hora pra digerir.</label>'
                '<div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0">%s</div>%s</div></div>'
                % (FONT,
                   pbox('<input id="idea" type="text" placeholder="ex: ligar pro cliente" style="display:block;width:100%%;box-sizing:border-box;height:38px;border:0;outline:0;background:transparent;color:#F2EEFF;font:500 16px %s;padding:0 10px">' % FONT, '#14102A', '#40337A'),
                   pbtn('ALIMENTAR', '#FFB547')))
    return (HEAD % 'Início' + ROOT
            + '<div style="position:relative;width:390px;height:672px;flex:none">' + scene_svg()
            + '<h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);margin:0">Morcego</h1>'
            + hud + bubble('Tô com fome de ideia!') + '</div>' + panel_in + nav('home') + '</div>' + TAIL)

# ---------------------------------------------------------------- Lembretes
def reminder(text, meta, old=False):
    flag = ''
    if old:
        flag = ('<span style="background:#FFD27A;color:#1B1030;font:700 11px %s;padding:2px 6px;margin-left:8px">FEDENDO</span>' % FONT)
    row = ('<div style="display:flex;align-items:center;gap:12px;padding:12px">'
           '<div style="flex:none;width:44px;display:flex;justify-content:center">%s</div>'
           '<div style="flex:1;min-width:0"><div style="font:600 17px %s;line-height:1.2">%s</div>'
           '<div style="margin-top:5px;font:500 14px %s;color:#B3A9D9">%s%s</div></div>%s</div>'
           % (poop_svg(4), FONT, text, FONT, meta, flag, pbtn('LIMPAR', '#FFB547')))
    return pbox(row, '#241C46', '#1B1030')

def page_rem():
    body = ('<div style="flex:1;min-height:0;%s;padding:26px 16px 16px;display:flex;flex-direction:column;gap:14px">'
            '<div><h1 style="margin:0;font:700 30px %s;letter-spacing:1px;%s">LEMBRETES</h1>'
            '<div style="margin-top:6px;font:500 16px %s;color:#B3A9D9">3 prontos pra limpar</div></div>'
            '<div style="display:flex;flex-direction:column;gap:10px">%s%s%s</div>'
            '<div style="margin-top:auto">%s</div></div>'
            % (STRIPES, FONT, SHADOW, FONT,
               reminder('Ligar pro cliente da loja de tênis', 'solto há 2 dias', True),
               reminder('Mandar o relatório do projeto', 'solto há 5h'),
               reminder('Comprar um cabo mini-USB', 'solto há 1h 12min'),
               pbox('<div style="padding:12px;font:500 15px %s;line-height:1.3;color:#B3A9D9">Lembrete parado há mais de 24 h começa a feder e o morcego fica bravo. Se limpar sem querer, dá pra desfazer na hora.</div>' % FONT, '#241C46', '#40337A')))
    return HEAD % 'Lembretes' + ROOT + body + nav('rem') + '</div>' + TAIL

# ---------------------------------------------------------------- Jogos
def square4():
    cs = ['#FF6B8A', '#4FD1A0', '#6AB7FF', '#FFB547']
    return ('<div style="display:grid;grid-template-columns:repeat(2,14px);gap:4px">%s</div>'
            % ''.join('<div style="width:14px;height:14px;background:%s"></div>' % c for c in cs))

def game(icon, title, desc, tag, tagbg, tagfg='#1B1030', dim=False):
    row = ('<div style="display:flex;align-items:center;gap:12px;padding:12px;%s">'
           '<div style="flex:none;width:52px;height:52px;background:#14102A;display:flex;align-items:center;justify-content:center">%s</div>'
           '<div style="flex:1;min-width:0"><div style="font:700 18px %s">%s</div>'
           '<div style="margin-top:4px;font:500 14px %s;color:#B3A9D9;line-height:1.25">%s</div></div>'
           '<span style="flex:none;background:%s;color:%s;font:700 12px %s;padding:5px 8px">%s</span></div>'
           % ('opacity:.8;' if dim else '', icon, FONT, title, FONT, desc, tagbg, tagfg, FONT, tag))
    return pbox(row, '#241C46', '#1B1030')

def page_games():
    body = ('<div style="flex:1;min-height:0;%s;padding:26px 16px 16px;display:flex;flex-direction:column;gap:14px">'
            '<div><h1 style="margin:0;font:700 30px %s;letter-spacing:1px;%s">JOGOS</h1>'
            '<div style="margin-top:6px;font:500 16px %s;color:#B3A9D9;line-height:1.3">Ganhar adianta a digestão da ideia mais atrasada, até 60 min. Cada jogo descansa 20 min.</div></div>'
            '<div style="display:flex;flex-direction:column;gap:10px">%s%s%s</div></div>'
            % (STRIPES, FONT, SHADOW, FONT,
               game(mono_icon(BONE, 5, '#F2EEFF'), 'OSSO VOADOR', 'Arraste o dedo e pegue os ossos que caem.', 'PRONTO', '#7BE0B8'),
               game(poop_svg(5), 'CAÇA-COCÔ', 'Toque nos cocôs antes que eles sumem.', 'PRONTO', '#7BE0B8'),
               game(square4(), 'MEMÓRIA', 'Repita a ordem em que as luzes acendem.', '12 MIN', '#FFD27A', dim=True)))
    return HEAD % 'Jogos' + ROOT + body + nav('games') + '</div>' + TAIL

PAGES = {'main': ('Main.dc.html', page_main), 'lembretes': ('Lembretes.dc.html', page_rem), 'jogos': ('Jogos.dc.html', page_games)}

if __name__ == '__main__':
    name, fn = PAGES[sys.argv[1]]
    html = fn()
    open(OUT + name, 'w').write(html)
    print(name, len(html), 'chars')