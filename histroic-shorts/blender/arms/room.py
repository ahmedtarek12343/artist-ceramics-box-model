# Peter's room in Aunt May's house (Forest Hills, Queens), for the six-arms test.
#   blender -b -P blender/arms/room.py -- <morning|night> <capture.json> <mattes dir> <out dir> [preview|final] [f0 f1] [--norender]
# The layout (bed seat, desk, flask) is src/data/arms.layout.json, shared with SpideyArms.tsx. Three.js units, 1.6 a metre.
import json, math, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import kit
from kit import box, cyl, ball, lathe, grid, mat, hexc, rnd

HERE = os.path.dirname(os.path.abspath(__file__))
LAY = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "arms.layout.json")))
ROOM = LAY["room"]
S = kit.args()
NIGHT = S["look"] == "night"
kit.setup(samples=24)

BACK, LEFT, RIGHT, FRONT, CEIL = -4.16, -4.4, 3.6, 4.8, 4.2
SEAT, FLASK, PHOTO = LAY["seat"], LAY["flask"], LAY["photo"]
WIN = [(-3.05, -1.65, 1.85, 3.75), (0.85, 2.15, 1.75, 3.75)]  # windows in the back wall: x0, x1, y0, y1
DESK_Y = 1.2


# ------------------------------------------------------------------ textures (numpy, linear colour)
def planks(w=1024, h=1024):
    """Oak floor boards: long planks with staggered ends, grain, and a darker seam."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    rows = 8
    r = np.floor(y * rows)
    off = (np.sin(r * 12.9898) * 43758.5453) % 1
    u = (x + off) * 2 % 1
    plank = np.floor((x + off) * 2) + r * 7
    tone = 0.82 + 0.22 * ((np.sin(plank * 78.233) * 43758.5453) % 1)
    grain = 0.93 + 0.07 * np.sin((y * rows * 40 + np.sin(x * 30 + plank) * 2.5) * 3.1)
    seam = np.minimum(np.minimum((y * rows) % 1, 1 - (y * rows) % 1) * 60, 1) * np.minimum(np.minimum(u, 1 - u) * 200, 1)
    base = kit.lin("#8A5A34")
    img = base[None, None, :] * (tone * grain * (0.45 + 0.55 * seam))[..., None]
    return np.dstack([img, np.ones((h, w))])


def wallpaper(w=512, h=512):
    """Aunt May's wallpaper: soft sage stripes with a small cream sprig between them."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    stripe = (np.abs(((x * 8) % 1) - 0.5) < 0.07).astype(float)
    sprig = ((((x * 8 + 0.5) % 1 - 0.5) ** 2 + (((y * 6) % 1) - 0.5) ** 2 * 0.4) < 0.004).astype(float)
    c = kit.lin("#9DB39A") * (1 - 0.12 * stripe)[..., None] + (kit.lin("#E9E2C8") - kit.lin("#9DB39A")) * (0.55 * sprig)[..., None]
    return np.dstack([c, np.ones((h, w))])


def quilt(w=512, h=512):
    """A patchwork quilt: squares of faded blue, cream and brick red."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    i, j = np.floor(x * 8), np.floor(y * 8)
    k = ((np.sin(i * 12.9 + j * 78.2) * 43758.5) % 1)
    cols = np.stack([kit.lin("#5F7FA6"), kit.lin("#E4DCC4"), kit.lin("#A8473A"), kit.lin("#7E9A8A")])
    c = cols[np.minimum((k * 4).astype(int), 3)]
    seam = np.minimum(np.minimum((x * 8) % 1, 1 - (x * 8) % 1) * 80, 1) * np.minimum(np.minimum((y * 8) % 1, 1 - (y * 8) % 1) * 80, 1)
    return np.dstack([c * (0.7 + 0.3 * seam)[..., None], np.ones((h, w))])


def poster(w=360, h=512):
    """A science poster: a grid of coloured element tiles under a dark band (no real brand or chart)."""
    img = np.ones((h, w, 3)) * kit.lin("#F1ECDD")
    img[: h // 6] = kit.lin("#22324A")
    pal = [kit.lin(c) for c in ("#E07A5F", "#81B29A", "#F2CC8F", "#3D5A80", "#98C1D9")]
    for r in range(8):
        for c in range(10):
            if (r == 0 and 0 < c < 9) or (r in (1, 2) and 1 < c < 8):
                continue
            x0, y0 = 12 + c * 34, h // 6 + 20 + r * 40
            img[y0:y0 + 34, x0:x0 + 30] = pal[(r * 3 + c) % 5]
    return np.dstack([img, np.ones((h, w))])


def facade(w=512, h=512, brick="#8C4A36", night=False):
    """A brick house front for across the street: courses of brick, three rows of windows (lit ones at night)."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    row = np.floor(y * 60)
    bx = (x * 24 + 0.5 * (row % 2)) % 1
    mortar = ((y * 60) % 1 < 0.12) | (bx < 0.06)
    tone = 0.85 + 0.2 * ((np.sin(np.floor(x * 24 + 0.5 * (row % 2)) * 12.9 + row * 78.2) * 43758.5) % 1)
    c = kit.lin(brick) * tone[..., None]
    c[mortar] = kit.lin("#B9B0A0")
    em = np.zeros((h, w))
    for r, y0 in enumerate((0.12, 0.42, 0.72)):
        for k, x0 in enumerate((0.12, 0.42, 0.72)):
            m = (y > y0) & (y < y0 + 0.17) & (x > x0) & (x < x0 + 0.16)
            trim = (y > y0 - 0.015) & (y < y0 + 0.185) & (x > x0 - 0.015) & (x < x0 + 0.175)
            c[trim] = kit.lin("#E8E2D2")
            lit = night and ((r * 3 + k + w) % 4 in (0, 1))
            c[m] = kit.lin("#FFC77A") if lit else kit.lin("#2A3440")
            if lit:
                em[m] = 1
    return np.dstack([c, np.ones((h, w))]), em


T_FLOOR = kit.image("planks", planks())
T_WALL = kit.image("wallpaper", wallpaper())
T_QUILT = kit.image("quilt", quilt())
T_POSTER = kit.image("poster", poster())

# ------------------------------------------------------------------ materials
M = dict(
    floor=mat("floor", "#8A5A34", rough=0.42, tex=T_FLOOR, tex_scale=0.55, coat=0.25),
    wall=mat("wall", "#9DB39A", rough=0.85, tex=T_WALL, tex_scale=0.9, bump=0.08, scale=40),
    trim=mat("trim", "#EFE9DA", rough=0.45),
    ceil=mat("ceil", "#E9E4D6", rough=0.9),
    wood=mat("wood", "#6B4429", rough=0.5, noise=0.25, scale=6, bump=0.05),
    darkwood=mat("darkwood", "#3E2618", rough=0.45, noise=0.2, scale=6),
    sheet=mat("sheet", "#E9E6DC", rough=0.9, bump=0.15, scale=9),
    quilt=mat("quilt", "#5F7FA6", rough=0.88, tex=T_QUILT, tex_scale=0.6, bump=0.25, scale=12),
    pillow=mat("pillow", "#F2EEE4", rough=0.9, bump=0.2, scale=6),
    rug=mat("rug", "#7A3B33", rough=0.95, bump=0.35, scale=60, noise=0.15),
    glass=mat("glass", "#DDE8EE", rough=0.06),
    pane=mat("pane", "#C8D8E0", rough=0.02, trans=0.95),
    brass=mat("brass", "#C59A4A", rough=0.3, metal=1.0),
    steel=mat("steel", "#9AA0A6", rough=0.35, metal=1.0),
    paper=mat("paper", "#F3EFE3", rough=0.95),
    book=[mat(f"book{i}", c, rough=0.7) for i, c in enumerate(("#8E2A2A", "#2F4F6F", "#3F6B3A", "#C9A24A", "#5A3E6E", "#2E2E2E"))],
    poster=mat("poster", "#FFFFFF", rough=0.8, tex=T_POSTER, tex_scale=0.9),
    curtain=mat("curtain", "#C9B48A", rough=0.95, bump=0.15, scale=30),
    cork=mat("cork", "#B08456", rough=0.95, bump=0.4, scale=80, noise=0.2),
    fabric=mat("fabric", "#3D4F6B", rough=0.95, bump=0.25, scale=25),
    rubber=mat("rubber", "#1E1E1E", rough=0.8),
    shoe=mat("shoe", "#E6E1D6", rough=0.7),
    liquid=mat("liquid", "#57E06A", rough=0.05, trans=0.6, emit="#3BE85A", emit_k=0.6 if NIGHT else 0.0),
    red=mat("red", "#B23A2E", rough=0.55),
    radiator=mat("radiator", "#D9D2C2", rough=0.5, metal=0.3),
)
# Poly Haven (CC0) surfaces in our colours, when the render asks for them (--ph)
M["floor"] = kit.ph("ph-floor", "oak_wood_planks", "#8A5A34", contrast=0.7, size=1.6, rough=0.45, coat=0.25) or M["floor"]

# glassware: see-through by blending (refraction hid what is inside the flask)
_g = M["glass"]
_g.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.22
kit.tryset(_g, "surface_render_method", "BLENDED")
kit.tryset(_g, "use_transparent_shadow", True)


# ------------------------------------------------------------------ the room shell
def shell():
    grid((0.5 * (LEFT + RIGHT), 0, 0.5 * (BACK + FRONT)), RIGHT - LEFT, FRONT - BACK, M["floor"], name="floor")
    box((0.5 * (LEFT + RIGHT), CEIL + 0.1, 0.5 * (BACK + FRONT)), (RIGHT - LEFT + 0.6, 0.2, FRONT - BACK + 0.6), M["ceil"], bevel=0, name="ceiling")
    T = 0.3  # wall thickness
    # the back wall, with the two window openings cut out of it
    xs = sorted({LEFT, RIGHT, *[w[0] for w in WIN], *[w[1] for w in WIN]})
    for a, b in zip(xs, xs[1:]):
        w = next((w for w in WIN if w[0] == a and w[1] == b), None)
        cx = 0.5 * (a + b)
        if w is None:
            box((cx, CEIL / 2, BACK - T / 2), (b - a, CEIL, T), M["wall"], bevel=0, name="wall-back")
        else:
            box((cx, w[2] / 2, BACK - T / 2), (b - a, w[2], T), M["wall"], bevel=0, name="wall-under")
            box((cx, 0.5 * (w[3] + CEIL), BACK - T / 2), (b - a, CEIL - w[3], T), M["wall"], bevel=0, name="wall-over")
    box((LEFT - T / 2, CEIL / 2, 0.5 * (BACK + FRONT)), (T, CEIL, FRONT - BACK), M["wall"], bevel=0, name="wall-left")
    box((RIGHT + T / 2, CEIL / 2, 0.5 * (BACK + FRONT)), (T, CEIL, FRONT - BACK), M["wall"], bevel=0, name="wall-right")
    box((0.5 * (LEFT + RIGHT), CEIL / 2, FRONT + T / 2), (RIGHT - LEFT, CEIL, T), M["wall"], bevel=0, name="wall-front")
    # baseboards, a chair rail and the crown moulding, run along every wall (they catch a line of light)
    for (x, z, w, d) in ((0.5 * (LEFT + RIGHT), BACK + 0.03, RIGHT - LEFT, 0.06), (LEFT + 0.03, 0.5 * (BACK + FRONT), 0.06, FRONT - BACK), (RIGHT - 0.03, 0.5 * (BACK + FRONT), 0.06, FRONT - BACK)):
        box((x, 0.16, z), (w, 0.32, d), M["trim"], bevel=0.01, name="baseboard")
        box((x, 0.33, z), (w + 0.01, 0.03, d + 0.02), M["trim"], bevel=0.008, name="base-cap")
        box((x, CEIL - 0.1, z), (w, 0.2, d + 0.02), M["trim"], bevel=0.02, name="crown")
        box((x, CEIL - 0.22, z), (w, 0.04, d + 0.05), M["trim"], bevel=0.01, name="crown-step")
    for (x0, x1, y0, y1) in WIN:
        window(x0, x1, y0, y1)
    # a cast-iron radiator under the desk window
    for i in range(12):
        x = WIN[1][0] + 0.12 + i * 0.09
        box((x, 0.62, BACK + 0.2), (0.05, 0.7, 0.16), M["radiator"], bevel=0.02, name="rad-fin")
    box((0.5 * (WIN[1][0] + WIN[1][1]), 0.25, BACK + 0.2), (1.12, 0.05, 0.12), M["radiator"], name="rad-pipe")
    # the door on the right wall, its frame and a brass knob
    box((RIGHT - 0.02, 1.7, 1.9), (0.06, 3.4, 1.6), M["wood"], bevel=0.015, name="door")
    for dz in (-0.45, 0.45):
        for y in (2.5, 1.0):
            box((RIGHT - 0.06, y, 1.9 + dz * 0.8), (0.03, 1.0 if y > 2 else 1.3, 0.5), M["wood"], bevel=0.02, name="door-panel")
    for dz in (-0.85, 0.85):
        box((RIGHT - 0.04, 1.75, 1.9 + dz), (0.1, 3.5, 0.12), M["trim"], bevel=0.015, name="door-frame")
    box((RIGHT - 0.04, 3.5, 1.9), (0.1, 0.12, 1.82), M["trim"], bevel=0.015, name="door-head")
    ball((RIGHT - 0.12, 1.65, 1.35), (0.05, 0.05, 0.05), M["brass"], name="knob")
    # a ceiling light (off in the morning, off at night: he works by the desk lamp)
    lathe((0, CEIL - 0.02, 0.2), [(0.0, -0.22), (0.25, -0.2), (0.3, -0.1), (0.28, 0.0), (0.0, 0.0)], M["glass"], name="ceiling-light")


def window(x0, x1, y0, y1):
    cx, w, h = 0.5 * (x0 + x1), x1 - x0, y1 - y0
    z = BACK - 0.15
    f = 0.09
    # the casing around the opening, the sill and its apron
    box((cx, y1 + f / 2, BACK + 0.02), (w + 2 * f, f + 0.02, 0.06), M["trim"], bevel=0.012, name="casing-top")
    box((cx, y1 + f + 0.04, BACK + 0.03), (w + 2 * f + 0.1, 0.05, 0.09), M["trim"], bevel=0.01, name="casing-cap")
    for x in (x0 - f / 2, x1 + f / 2):
        box((x, 0.5 * (y0 + y1), BACK + 0.02), (f, h, 0.06), M["trim"], bevel=0.012, name="casing-side")
    box((cx, y0 - 0.02, BACK + 0.06), (w + 2 * f + 0.12, 0.05, 0.3), M["trim"], bevel=0.015, name="sill")
    box((cx, y0 - 0.12, BACK + 0.02), (w + 2 * f, 0.14, 0.04), M["trim"], bevel=0.01, name="apron")
    # two sashes (the lower one pushed up a little), each with six panes
    for (sy0, sy1, sz) in ((y0, 0.5 * (y0 + y1) + 0.03, z + 0.05), (0.5 * (y0 + y1) - 0.03, y1, z - 0.04)):
        sh = sy1 - sy0
        for y in (sy0 + 0.03, sy1 - 0.03):
            box((cx, y, sz), (w, 0.06, 0.05), M["trim"], bevel=0.008, name="sash-rail")
        for x in (x0 + 0.03, x1 - 0.03, cx - w / 6, cx + w / 6):
            box((x, 0.5 * (sy0 + sy1), sz), (0.035 if abs(x - cx) < w / 4 else 0.06, sh, 0.045), M["trim"], bevel=0.006, name="muntin")
        box((cx, 0.5 * (sy0 + sy1), sz), (w, 0.03, 0.04), M["trim"], bevel=0.006, name="muntin-h")
        g = box((cx, 0.5 * (sy0 + sy1), sz), (w - 0.04, sh - 0.04, 0.01), M["pane"], bevel=0, name="pane")
        g.visible_shadow = False
    # curtains on a brass rod, gathered to the sides
    box((cx, y1 + 0.28, BACK + 0.16), (w + 0.9, 0.03, 0.03), M["brass"], bevel=0.01, name="rod")
    for side in (-1, 1):
        x = (x0 - 0.18) if side < 0 else (x1 + 0.18)
        k = rnd(f"cur{x0}{side}")
        grid((x, y1 + 0.26 - (h + 0.55) / 2, BACK + 0.2), 0.48, h + 0.55, M["curtain"], cuts=(24, 30), rot=(math.pi / 2, 0, 0), name="curtain",
             height=lambda u, v, k=k: 0.06 * math.sin(u * 40 + k * 6) * (0.6 + 0.4 * math.cos(v * 2)))


# ------------------------------------------------------------------ furniture
def bed():
    x0, x1, z0, z1 = LEFT + 0.05, SEAT[0] + 1.0, SEAT[2] - 0.12, SEAT[2] - 1.6
    cx, cz = 0.5 * (x0 + x1), 0.5 * (z0 + z1)
    top = LAY["seatH"]
    # the frame: rails, four turned posts, a slatted headboard
    box((cx, 0.42, z0), (x1 - x0, 0.22, 0.08), M["wood"], bevel=0.02, name="rail-front")
    box((cx, 0.42, z1), (x1 - x0, 0.22, 0.08), M["wood"], bevel=0.02, name="rail-back")
    for x in (x0 + 0.06, x1 - 0.06):
        for z in (z0, z1):
            hgt = 2.1 if x < cx else 1.35
            cyl((x, hgt / 2, z), 0.07, hgt, M["wood"], seg=16, name="post")
            ball((x, hgt + 0.06, z), (0.09, 0.09, 0.09), M["wood"], name="finial")
    for i in range(7):
        z = z1 + (z0 - z1) * (i + 0.5) / 7
        box((x0 + 0.06, 1.45, z), (0.05, 0.95, 0.1), M["wood"], bevel=0.015, name="slat")
    box((x0 + 0.06, 1.95, cz), (0.08, 0.12, z0 - z1), M["wood"], bevel=0.02, name="head-top")
    box((x0 + 0.06, 0.95, cz), (0.08, 0.1, z0 - z1), M["wood"], bevel=0.02, name="head-bottom")
    for i in range(4):
        z = z1 + (z0 - z1) * (i + 0.5) / 4
        box((x1 - 0.06, 0.95, z), (0.05, 0.5, 0.12), M["wood"], bevel=0.015, name="foot-slat")
    box((x1 - 0.06, 1.25, cz), (0.08, 0.1, z0 - z1), M["wood"], bevel=0.02, name="foot-top")
    # mattress, sheet, the quilt thrown back where he got up, the pillow still dented
    box((cx, 0.72, cz), (x1 - x0 - 0.2, 0.36, z0 - z1 - 0.12), M["sheet"], bevel=0.08, name="mattress")
    grid((cx - 0.2, top - 0.02, cz), x1 - x0 - 0.5, z0 - z1 + 0.06, M["quilt"], cuts=(60, 30), name="quilt",
         height=lambda u, v: 0.06 * math.sin(u * 7 + v * 3) * math.cos(v * 9) + (0.14 * math.exp(-((u + 0.3) ** 2) * 6) if u > -1.3 else 0) - (0.05 if u > 0.55 else 0))
    grid((cx, top - 0.22, z0 + 0.02), x1 - x0 - 0.3, 0.42, M["quilt"], cuts=(60, 8), rot=(math.pi / 2, 0, 0), name="quilt-drop",
         height=lambda u, v: 0.04 * math.sin(u * 22) * (0.5 - v))
    ball((x0 + 0.55, top + 0.12, cz), (0.32, 0.13, 0.55), M["pillow"], name="pillow")
    # a nightstand at the head, an alarm clock and a glass of water on it
    ns = (x0 + 0.35, 0, z0 + 0.55)
    box((ns[0], 0.6, ns[2]), (0.62, 1.15, 0.62), M["darkwood"], bevel=0.02, name="nightstand")
    box((ns[0], 1.2, ns[2]), (0.68, 0.05, 0.68), M["darkwood"], bevel=0.015, name="nightstand-top")
    box((ns[0], 0.75, ns[2] + 0.31), (0.5, 0.3, 0.02), M["wood"], bevel=0.01, name="drawer")
    ball((ns[0] + 0.01, 0.75, ns[2] + 0.33), (0.03, 0.03, 0.03), M["brass"], name="pull")
    cyl((ns[0] - 0.1, 1.36, ns[2]), 0.12, 0.08, M["red"], rot=(math.pi / 2, 0, 0), seg=24, name="clock")
    for dx in (-0.08, 0.08):
        ball((ns[0] - 0.1 + dx, 1.5, ns[2]), (0.05, 0.05, 0.05), M["brass"], name="bell")
    cyl((ns[0] + 0.15, 1.31, ns[2] - 0.05), 0.05, 0.18, M["glass"], seg=20, name="water")
    # an oval rag rug at the bedside
    grid((SEAT[0] + 0.1, 0.012, SEAT[2] + 0.75), 2.4, 1.3, M["rug"], cuts=(4, 4), name="rug")


def desk():
    x0, x1, z0, z1 = 0.2, 2.8, -3.12, BACK + 0.05
    cx, cz = 0.5 * (x0 + x1), 0.5 * (z0 + z1)
    box((cx, DESK_Y - 0.035, cz), (x1 - x0, 0.07, z0 - z1), M["wood"], bevel=0.02, name="desk-top")
    for x in (x0 + 0.08, x1 - 0.08):
        for z in (z0 - 0.07, z1 + 0.07):
            box((x, (DESK_Y - 0.07) / 2, z), (0.08, DESK_Y - 0.07, 0.08), M["wood"], bevel=0.015, name="desk-leg")
    box((x1 - 0.45, 0.85, cz), (0.75, 0.6, z0 - z1 - 0.1), M["wood"], bevel=0.015, name="drawers")
    for y in (0.7, 1.0):
        box((x1 - 0.45, y, z0 - 0.04), (0.68, 0.24, 0.03), M["wood"], bevel=0.01, name="drawer-front")
        cyl((x1 - 0.45, y, z0 - 0.07), 0.025, 0.04, M["brass"], rot=(math.pi / 2, 0, 0), seg=12, name="drawer-pull")
    # a small shelf above the desk with books and jars
    box((0.55, 3.95, BACK + 0.18), (0.6, 0.04, 0.3), M["wood"], bevel=0.01, name="shelf")
    books((0.32, DESK_Y, -3.85), 9, along="x")
    # the chemistry set: a test-tube rack, beakers, a burner, a notebook, the photo, the lamp
    rx, rz = 2.15, -3.75
    box((rx, DESK_Y + 0.15, rz), (0.5, 0.03, 0.14), M["wood"], bevel=0.005, name="rack-top")
    box((rx, DESK_Y + 0.02, rz), (0.5, 0.03, 0.14), M["wood"], bevel=0.005, name="rack-base")
    for dx in (-0.24, 0.24):
        box((rx + dx, DESK_Y + 0.09, rz), (0.03, 0.17, 0.14), M["wood"], bevel=0.005, name="rack-end")
    cols = ("#57E06A", "#E0C857", "#5795E0", "#E0577A", "#57E0D4")
    for i, c in enumerate(cols):
        x = rx - 0.18 + i * 0.09
        cyl((x, DESK_Y + 0.17, rz), 0.03, 0.3, M["glass"], seg=16, name="tube")
        cyl((x, DESK_Y + 0.1 + 0.03 * (i % 3), rz), 0.024, 0.1 + 0.06 * (i % 3), mat(f"tube-liquid{i}", c, rough=0.1, trans=0.5, emit=c if NIGHT else None, emit_k=0.4), seg=16, name="tube-liquid")
    lathe((1.75, DESK_Y, -3.55), [(0.0, 0.0), (0.09, 0.0), (0.1, 0.01), (0.1, 0.22), (0.115, 0.235)], M["glass"], name="beaker")
    cyl((1.75, DESK_Y + 0.05, -3.55), 0.085, 0.1, mat("beaker-liquid", "#5795E0", rough=0.05, trans=0.6), seg=24, name="beaker-liquid")
    cyl((0.62, DESK_Y + 0.02, -3.45), 0.09, 0.04, M["steel"], seg=24, name="burner-base")
    cyl((0.62, DESK_Y + 0.15, -3.45), 0.025, 0.26, M["steel"], seg=16, name="burner")
    cyl((0.95, DESK_Y + 0.25, -3.62), 0.012, 0.5, M["steel"], seg=8, name="stand-rod")
    box((0.95, DESK_Y + 0.01, -3.62), (0.25, 0.02, 0.16), M["steel"], bevel=0.005, name="stand-base")
    box((0.98, DESK_Y + 0.005, -3.3), (0.44, 0.01, 0.3), M["paper"], rot=(0, 0.12, 0), bevel=0, name="notebook")
    box((0.98, DESK_Y + 0.012, -3.3), (0.01, 0.006, 0.3), M["rubber"], rot=(0, 0.12, 0), bevel=0, name="spine")
    cyl((1.12, DESK_Y + 0.012, -3.24), 0.008, 0.18, M["red"], rot=(0, 0.5, math.pi / 2), seg=8, name="pencil")
    # Gwen's photo in a frame, tilted back on its stand (in one shot he lifts it: keyed from the capture)
    held = any("photo" in p for p in S["props"].values())
    fr = box((PHOTO[0], DESK_Y + 0.17, PHOTO[2]), (0.26, 0.32, 0.025), M["brass"], rot=(0 if held else -0.18, 0 if held else -0.25, 0), bevel=0.008, name="frame")
    ph = box((PHOTO[0], DESK_Y + 0.17, PHOTO[2] + 0.014), (0.2, 0.26, 0.005), mat("photo", "#E8C9A8", rough=0.3, noise=0.35, scale=4), bevel=0, name="photo")
    ph.parent = fr
    ph.matrix_parent_inverse = fr.matrix_world.inverted()
    if held:
        kit.key_prop(fr, "photo")
    # the desk lamp: weighted base, two arms, a green shade
    lx, lz = 2.55, -3.85
    cyl((lx, DESK_Y + 0.025, lz), 0.13, 0.05, M["brass"], seg=24, name="lamp-base")
    cyl((lx, DESK_Y + 0.3, lz), 0.018, 0.55, M["brass"], seg=12, name="lamp-arm")
    cyl((lx - 0.13, DESK_Y + 0.6, lz + 0.05), 0.016, 0.34, M["brass"], rot=(0, 0, 1.1), seg=12, name="lamp-arm2")
    lathe((lx - 0.28, DESK_Y + 0.7, lz + 0.08), [(0.03, 0.0), (0.05, -0.02), (0.15, -0.16), (0.16, -0.18)], mat("shade", "#2F5A3A", rough=0.4, metal=0.4), name="shade")
    if NIGHT:
        bulb = ball((lx - 0.28, DESK_Y + 0.58, lz + 0.08), (0.04, 0.04, 0.04), kit.emissive("bulb", "#FFD9A0", 40), name="bulb")
        bulb.visible_shadow = False
    # the chair pushed back from the desk, a jacket over it
    chair((1.95, 0, -2.25), 0.5)


def wardrobe():
    """A tall wardrobe against the right wall, its doors open: shirts on a rail, a drawer, a mirror inside a door."""
    x, _, z = ROOM["wardrobe"]
    box((x, 1.9, z), (0.9, 3.8, 1.6), M["darkwood"], bevel=0.02, name="wardrobe")
    box((x - 0.44, 1.9, z), (0.04, 3.6, 1.46), mat("wardrobe-in", "#2A1A12", rough=0.8), bevel=0, name="wardrobe-in")
    box((x, 3.85, z), (1.0, 0.12, 1.7), M["wood"], bevel=0.02, name="wardrobe-top")
    for sd in (-1, 1):
        box((x - 0.75, 1.95, z + sd * 1.12), (0.05, 3.4, 0.74), M["darkwood"], rot=(0, sd * 0.35, 0), bevel=0.015, name="wardrobe-door")
        if sd > 0:
            box((x - 0.79, 2.2, z + sd * 1.1), (0.01, 2.2, 0.56), mat("mirror", "#DDE6EE", rough=0.02, metal=1.0), rot=(0, sd * 0.35, 0), bevel=0, name="mirror")
    cyl((x - 0.25, 3.3, z), 0.02, 1.4, M["brass"], rot=(math.pi / 2, 0, 0), seg=10, name="rail")
    for i, c in enumerate(("#C24A3A", "#3E6EA8", "#E8E2D2", "#4F7A3A", "#8E2A2A", "#2F4F6F")):
        zz = z - 0.6 + i * 0.24
        box((x - 0.28, 2.75, zz), (0.5, 1.0, 0.05), mat(f"cloth{i}", c, rough=0.95, bump=0.2, scale=20), rot=(0, 0.1 * (rnd(f"sh{i}") - 0.5), 0), bevel=0.03, name="shirt")
    box((x - 0.3, 0.45, z), (0.6, 0.5, 1.4), M["wood"], bevel=0.015, name="wardrobe-drawer")


def chair(at, turn):
    x, _, z = at
    pts = lambda dx, dz: (x + dx * math.cos(turn) + dz * math.sin(turn), z - dx * math.sin(turn) + dz * math.cos(turn))
    for dx in (-0.32, 0.32):
        for dz in (-0.3, 0.3):
            px, pz = pts(dx, dz)
            cyl((px, 0.39, pz), 0.035, 0.78, M["wood"], seg=10, name="chair-leg")
    box((x, 0.8, z), (0.76, 0.06, 0.72), M["wood"], rot=(0, turn, 0), bevel=0.02, name="seat")
    for dx in (-0.32, 0.32):
        px, pz = pts(dx, -0.33)
        cyl((px, 1.35, pz), 0.035, 1.1, M["wood"], seg=10, name="chair-back-post")
    bx, bz = pts(0, -0.33)
    box((bx, 1.75, bz), (0.72, 0.16, 0.05), M["wood"], rot=(0, turn, 0), bevel=0.015, name="chair-rail")
    grid((bx, 1.4, bz - 0.05), 0.8, 0.8, M["fabric"], cuts=(16, 16), rot=(math.pi / 2, turn, 0), name="jacket", height=lambda u, v: 0.05 * math.sin(u * 14) * (0.5 - v))


def books(at, n, along="x"):
    x, y, z = at
    for i in range(n):
        th = 0.05 + 0.03 * rnd(f"bk{x}{i}")
        h = 0.32 + 0.12 * rnd(f"bh{x}{i}")
        lean = 0.12 if i == n - 1 else 0
        box((x + th / 2, y + h / 2, z), (th, h, 0.26), M["book"][int(rnd(f"bc{x}{i}") * 6)], rot=(0, 0, lean), bevel=0.006, name="book")
        x += th + 0.004


def wall_dressing():
    # the poster above the bed, the cork board by the desk with notes pinned to it, a pennant
    box((-0.75, 2.85, BACK + 0.01), (0.75, 1.05, 0.01), M["poster"], bevel=0, name="poster")
    box((-0.1, 2.45, BACK + 0.025), (0.62, 0.48, 0.03), M["cork"], bevel=0.008, name="cork")
    box((-0.1, 2.45, BACK + 0.02), (0.68, 0.54, 0.02), M["wood"], bevel=0.008, name="cork-frame")
    for i in range(5):
        dx, dy = (rnd(f"nx{i}") - 0.5) * 0.42, (rnd(f"ny{i}") - 0.5) * 0.3
        box((-0.1 + dx, 2.45 + dy, BACK + 0.045), (0.14, 0.12, 0.003), M["paper"], rot=(0, 0, (rnd(f"nr{i}") - 0.5) * 0.4), bevel=0, name="note")
        ball((-0.1 + dx, 2.5 + dy, BACK + 0.05), (0.012, 0.012, 0.012), M["red"], name="pin")
    # a bookcase on the left wall by the front, a stack of comics on the floor, sneakers, a schoolbag
    bx = LEFT + 0.25
    box((bx, 1.6, 0.9), (0.45, 3.2, 1.3), M["darkwood"], bevel=0.02, name="bookcase")
    for k in range(4):
        y = 0.35 + k * 0.75
        box((bx + 0.02, y, 0.9), (0.42, 0.04, 1.22), M["wood"], bevel=0.005, name="bookcase-shelf")
    for i in range(6):
        box((-0.55, 0.02 + i * 0.022, -0.35), (0.32, 0.02, 0.45), M["book"][i % 6], rot=(0, rnd(f"cm{i}") * 0.4 - 0.2, 0), bevel=0.003, name="comic")
    for dx in (0, 0.22):
        box((-2.75 + dx, 0.07, -0.55 - dx * 0.4), (0.16, 0.14, 0.42), M["shoe"], rot=(0, 0.3 + dx, 0), bevel=0.06, name="sneaker")
        box((-2.75 + dx, 0.012, -0.55 - dx * 0.4), (0.17, 0.025, 0.44), M["rubber"], rot=(0, 0.3 + dx, 0), bevel=0.01, name="sole")
    box((-0.25, 0.32, 0.25), (0.5, 0.62, 0.26), M["fabric"], rot=(0, -0.4, 0.06), bevel=0.1, name="schoolbag")


# ------------------------------------------------------------------ outside: Forest Hills across the street
def outside():
    gy = -4.8  # the street is a storey and a half below the window
    road = mat("asphalt", "#3A3A3E", rough=0.85, noise=0.2, scale=2)
    walk = mat("sidewalk", "#A9A49A", rough=0.9, noise=0.15, scale=4)
    grass = mat("grass", "#4F7A3A", rough=0.95, noise=0.3, scale=3, bump=0.3)
    grid((0, gy, -12), 120, 10, road, name="road")
    grid((0, gy + 0.05, -6), 120, 3, walk, name="walk-near")
    grid((0, gy + 0.05, -18.5), 120, 3, walk, name="walk-far")
    grid((0, gy + 0.02, -21.5), 120, 4, grass, name="lawns")
    # the row across the street: brick houses with porches and gabled roofs, each a little different
    for i, x in enumerate(range(-30, 31, 9)):
        brick = ("#8C4A36", "#9A5B3E", "#7A4030", "#A0664A")[i % 4]
        tex, em = facade(brick=brick, night=NIGHT)
        if NIGHT:
            tex[..., :3] += np.dstack([em] * 3) * 0.0
        img = kit.image(f"facade{i}", tex)
        m = mat(f"facade{i}", brick, rough=0.85, tex=img, tex_scale=0.115, emit="#FFB860" if NIGHT else None, emit_k=0.0)
        if NIGHT:
            # the lit windows glow: an emission mask from the same image
            emi = kit.image(f"facade-em{i}", np.dstack([em, em, em, np.ones_like(em)]))
            nt = m.node_tree
            t = nt.nodes.new("ShaderNodeTexImage")
            t.image = emi
            tryp = nt.nodes.new("ShaderNodeMapping")
            tryp.inputs["Scale"].default_value = (0.115, 0.115, 0.115)
            nt.links.new(nt.nodes["Texture Coordinate"].outputs["Object"], tryp.inputs["Vector"])
            nt.links.new(tryp.outputs["Vector"], t.inputs["Vector"])
            t.projection = "BOX"
            b = nt.nodes["Principled BSDF"]
            nt.links.new(t.outputs["Color"], b.inputs["Emission Strength"])
            b.inputs["Emission Color"].default_value = hexc("#FFB860")
        hz = -25
        hgt = 11 + 2 * rnd(f"hh{i}")
        box((x, gy + hgt / 2, hz), (8.2, hgt, 6), m, bevel=0.05, name="house")
        box((x, gy + hgt + 0.15, hz + 3.05), (8.6, 0.3, 0.3), M["trim"], bevel=0.04, name="cornice")
        # the gable roof
        roof = mat("roof", "#4A4440", rough=0.8, bump=0.3, scale=8)
        for s in (-1, 1):
            box((x + s * 2.1, gy + hgt + 1.3, hz), (4.6, 0.2, 6.6), roof, rot=(0, 0, s * -0.5), bevel=0.03, name="roof")
        # porch: a roof on posts, steps up to the door
        box((x, gy + 3.2, hz + 3.9), (5.2, 0.15, 1.9), M["trim"], bevel=0.03, name="porch-roof")
        for px in (-2.4, 2.4):
            cyl((x + px, gy + 1.6, hz + 4.7), 0.1, 3.2, M["trim"], seg=12, name="porch-post")
        for k in range(3):
            box((x, gy + 0.15 + k * 0.3, hz + 4.6 - k * 0.0 + (2 - k) * 0.35), (2.0, 0.3, 0.7), walk, bevel=0.02, name="step")
        # a front tree for every other house
        if i % 2 == 0:
            tree((x + 4.4, gy, -19.5), 5.5 + 2 * rnd(f"t{i}"), f"t{i}")
    # nearer: the tree outside our own window, a branch across the glass, the street lamp, phone wires, a parked car
    tree((-6.5, gy, -8.5), 9.5, "near")
    for i, x in enumerate((-14, 10)):
        cyl((x, gy + 3.2, -7.2), 0.09, 6.4, M["darkwood"], seg=10, name="lamp-post")
        box((x + 0.5, gy + 6.4, -7.2), (1.1, 0.08, 0.08), M["darkwood"], bevel=0.01, name="lamp-arm")
        ball((x + 1.0, gy + 6.25, -7.2), (0.25, 0.18, 0.25), kit.emissive(f"streetlamp{i}", "#FFB060", 25 if NIGHT else 0.5), name="lamp-head")
        if NIGHT:
            kit.light("SPOT", (x + 1.0, gy + 6.1, -7.2), "#FFB060", 2500, size=0.2, aim=(x + 1.0, gy, -8.5), spot=110, name="street-light")
    car((4.5, gy, -9.6), "#7C2B2B")
    car((-17, gy, -14.5), "#2F4F6F", turn=math.pi)


def tree(at, h, key):
    x, y, z = at
    bark = mat("bark", "#4A3A2C", rough=0.9, bump=0.6, scale=10)
    leaves = mat("leaves", "#4E7A35" if not NIGHT else "#2C4A2A", rough=0.8, bump=0.6, scale=4, noise=0.35)
    cyl((x, y + h * 0.3, z), 0.25, h * 0.6, bark, r2=0.18, seg=12, name="trunk")
    for k in range(7):
        a = rnd(key + str(k)) * 6.28
        r = 1.2 + rnd(key + "r" + str(k)) * 1.3
        ball((x + math.cos(a) * r * 0.8, y + h * (0.62 + 0.25 * rnd(key + "y" + str(k))), z + math.sin(a) * r * 0.6), (2.0, 1.6, 2.0), leaves, sub=3, name="canopy")


def car(at, color, turn=0.0):
    x, y, z = at
    paint = mat(f"paint{color}", color, rough=0.25, coat=1.0)
    box((x, y + 0.75, z), (4.6, 0.7, 1.8), paint, rot=(0, turn, 0), bevel=0.2, name="car-body")
    box((x - 0.2, y + 1.35, z), (2.4, 0.55, 1.6), M["pane"], rot=(0, turn, 0), bevel=0.15, name="car-cabin")
    for dx in (-1.5, 1.5):
        for dz in (-0.85, 0.85):
            cyl((x + dx, y + 0.35, z + dz), 0.35, 0.25, M["rubber"], rot=(math.pi / 2, 0, 0), seg=20, name="wheel")


# ------------------------------------------------------------------ light
def lights():
    if not NIGHT:
        # early morning: low sun behind the house across the street, through the windows, onto the bed and the floor
        kit.hdri_sky("kloofendal_48d_partly_cloudy_puresky", cam_k=1.1, light_k=0.5, sat=1.3, sun_dir=(0.35, -0.42, 1)) or kit.sky("#F6D9B0", "#C9D9EA", "#6E9CCF", strength=1.2, sun_dir=(0.25, 0.32, 1), sun_col="#FFE2B0", glow=1.5, clouds=0.45, cloud_lit="#FFFFFF", cloud_dark="#B8C8DA")
        kit.sun((0.35, -0.42, 1), "#FFE0B0", 3.2, angle=1.2)
        for (x0, x1, y0, y1) in WIN:  # the window glow that fills the room (a portal of sky light)
            kit.light("AREA", (0.5 * (x0 + x1), 0.5 * (y0 + y1), BACK - 0.05), "#DCE8F4", 70, size=(x1 - x0, y1 - y0), aim=(0.5 * (x0 + x1), 0.5 * (y0 + y1), 0), name="window-fill")
        kit.light("AREA", (0, 3.6, 4.2), "#FFEBD6", 50, size=(5, 2), aim=(-1, 1.6, -2), name="bounce")  # the light coming back off the white door and ceiling
        kit.haze((0, 2.1, 0.3), (8, 4.3, 9), "#FFF3E0", 0.007, anis=0.6, name="room-air")
    else:
        # the night before: the desk lamp is the only light in the room; moonlight and the street lamps through the glass
        kit.hdri_sky("kloppenheim_02_puresky", cam_k=1.4, light_k=0.4, sat=1.4, tint="#7088FF") or kit.sky("#2A3350", "#1A2238", "#0B1020", strength=0.5, clouds=0.4, cloud_lit="#4A5478", cloud_dark="#141A2C")
        kit.sun((-0.3, -0.6, 1), "#8FA6D8", 0.35, angle=0.6)
        kit.light("SPOT", (2.27, DESK_Y + 0.6, -3.77), "#FFC98A", 320, size=0.05, aim=(1.5, DESK_Y, -3.3), spot=120, name="desk-lamp")
        kit.light("POINT", (2.27, DESK_Y + 0.62, -3.77), "#FFC98A", 25, size=0.1, name="lamp-spill")
        for (x0, x1, y0, y1) in WIN:
            kit.light("AREA", (0.5 * (x0 + x1), 0.5 * (y0 + y1), BACK - 0.05), "#6C7EB8", 45, size=(x1 - x0, y1 - y0), aim=(0.5 * (x0 + x1), 0.5 * (y0 + y1), 0), name="window-night")
        kit.light("AREA", (0, 3.8, 3.5), "#3A4870", 70, size=(6, 3), aim=(0, 1.5, -2), name="night-fill")
        kit.haze((0, 2.1, 0.3), (8, 4.3, 9), "#FFE6CC", 0.01, anis=0.4, name="room-air")


# ------------------------------------------------------------------ the flask: empty in the morning, full and in his hand at night
def flask():
    prof = [(0.0, 0.0), (0.15, 0.0), (0.165, 0.015), (0.165, 0.035), (0.06, 0.27), (0.045, 0.3), (0.045, 0.4), (0.055, 0.41), (0.05, 0.42)]
    f = lathe(FLASK, prof, M["glass"], name="flask")
    if NIGHT:
        liq = lathe((0, 0, 0), [(0.0, 0.01), (0.15, 0.01), (0.155, 0.025), (0.1, 0.14), (0.0, 0.14)], M["liquid"], name="formula", parent=f)
        liq.location = (0, 0, 0)
        kit.key_prop(f, "flask")
        glow = kit.light("POINT", (0, 0, 0), "#5BEA6E", 4, size=0.05, name="formula-glow")
        glow.parent = f
        glow.location = (0, 0, 0.08)
    else:
        lathe((0, 0, 0), [(0.0, 0.01), (0.12, 0.01), (0.0, 0.016)], M["liquid"], name="dregs", parent=f).location = (0, 0, 0)


shell()
bed()
desk()
wardrobe()
wall_dressing()
outside()
lights()
flask()
kit.camera_from_capture()
kit.card_shadows(lift=1.4, w=5, h=4)
kit.finish()
