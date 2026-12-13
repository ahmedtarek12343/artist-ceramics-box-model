# Connors' home lab in the beach house, at night: where Morbius comes in through the window, the Lizard gets loose,
# and the cure is made.   blender -b -P blender/arms/lab.py -- <shot> <capture.json> <mattes dir> <out dir> [low|...] [f0 f1]
# Looks: "night" (moonlight through the open window, the hanging lamp) and "lamp" (the cure: the lamp brighter, warm).
import json, math, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import kit
from kit import box, cyl, ball, lathe, grid, mat, hexc, rnd

HERE = os.path.dirname(os.path.abspath(__file__))
LAY = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "arms.layout.json")))["lab"]
S = kit.args()
LAMP = S["look"] == "lamp"
kit.setup(samples=24)
BACK, LEFT, RIGHT, FRONT, CEIL = LAY["back"], -4.6, 4.6, 5.0, 4.4
WX, WY = LAY["window"][0], LAY["window"][1]
WW, WH = 2.2, 2.4  # the window opening
BENCH_Y = 1.4


def checker(w=512, h=512):
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    k = (np.floor(x * 8) + np.floor(y * 8)) % 2
    c = np.where(k[..., None] > 0, kit.lin("#E8E2D2"), kit.lin("#2A2E34"))
    wear = 0.9 + 0.1 * np.sin(x * 40 + y * 33) * np.cos(y * 27)
    return np.dstack([c * wear[..., None], np.ones((h, w))])


def panels(w=512, h=512):
    """Dark varnished wainscot: tall panels in raised frames."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    u, v = (x * 4) % 1, (y * 2) % 1
    frame = (u < 0.1) | (u > 0.9) | (v < 0.08) | (v > 0.92)
    bevel = ((u < 0.14) | (u > 0.86) | (v < 0.12) | (v > 0.88)) & ~frame
    grain = 0.9 + 0.1 * np.sin(y * 120 + np.sin(x * 30) * 4)
    c = kit.lin("#5A3A24") * grain[..., None]
    c[frame] *= 0.8
    c[bevel] *= 1.25
    return np.dstack([c, np.ones((h, w))])


M = dict(
    floor=mat("tile", "#E8E2D2", rough=0.35, tex=kit.image("checker", checker()), tex_scale=0.3, coat=0.3),
    panel=mat("panel", "#5A3A24", rough=0.45, tex=kit.image("panels", panels()), tex_scale=0.42, coat=0.2),
    plaster=mat("plaster", "#C8C2B0", rough=0.9, bump=0.15, scale=20, noise=0.1),
    beam=mat("beam", "#3E2818", rough=0.7, noise=0.25, scale=5, bump=0.1),
    trim=mat("trim", "#EFE9DA", rough=0.45),
    bench=mat("bench", "#1E1E22", rough=0.35, coat=0.4),
    benchwood=mat("benchwood", "#6B4429", rough=0.5, noise=0.25, scale=6),
    glass=mat("glass", "#DDE8EE", rough=0.06),
    steel=mat("steel", "#9AA0A6", rough=0.35, metal=1.0),
    brass=mat("brass", "#C59A4A", rough=0.3, metal=1.0),
    black=mat("black", "#1A1A1E", rough=0.5),
    paper=mat("paper", "#F3EFE3", rough=0.95),
    sea=mat("sea", "#0E2232", rough=0.05, bump=0.4, scale=1.5, coat=0.7),
    book=[mat(f"book{i}", c, rough=0.7) for i, c in enumerate(("#6E2A2A", "#2F4F6F", "#3F6B3A", "#B8923A", "#4A3A5E", "#2E2E2E"))],
)
# Poly Haven (CC0) surfaces in our colours, when the render asks for them (--ph)
M["panel"] = kit.ph("ph-panel", "dark_paneled_wood", "#5A3A24", contrast=0.8, size=1.6, rough=0.45, coat=0.2) or M["panel"]
M["plaster"] = kit.ph("ph-plaster", "beige_wall_001", "#C8C2B0", contrast=0.5, size=2.5, rough=0.9) or M["plaster"]
_g = M["glass"]
_g.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.22
kit.tryset(_g, "surface_render_method", "BLENDED")
kit.tryset(_g, "use_transparent_shadow", True)
LIQ = lambda name, c, k=0.4: mat(name, c, rough=0.08, emit=c, emit_k=k)


def shell():
    grid((0, 0, (BACK + FRONT) / 2), RIGHT - LEFT, FRONT - BACK, M["floor"], name="floor")
    T = 0.3
    # the back wall, with the window opening cut out of it
    x0, x1, y0, y1 = WX - WW / 2, WX + WW / 2, WY - WH / 2, WY + WH / 2
    for (a, b) in ((LEFT, x0), (x1, RIGHT)):
        box(((a + b) / 2, CEIL / 2, BACK - T / 2), (b - a, CEIL, T), M["plaster"], bevel=0, name="wall-back")
    box((WX, y0 / 2, BACK - T / 2), (WW, y0, T), M["plaster"], bevel=0, name="wall-under")
    box((WX, (y1 + CEIL) / 2, BACK - T / 2), (WW, CEIL - y1, T), M["plaster"], bevel=0, name="wall-over")
    box((LEFT - T / 2, CEIL / 2, (BACK + FRONT) / 2), (T, CEIL, FRONT - BACK), M["plaster"], bevel=0, name="wall-left")
    box((RIGHT + T / 2, CEIL / 2, (BACK + FRONT) / 2), (T, CEIL, FRONT - BACK), M["plaster"], bevel=0, name="wall-right")
    box((0, CEIL / 2, FRONT + T / 2), (RIGHT - LEFT, CEIL, T), M["plaster"], bevel=0, name="wall-front")
    box((0, CEIL + 0.1, (BACK + FRONT) / 2), (RIGHT - LEFT + 0.6, 0.2, FRONT - BACK + 0.6), M["plaster"], bevel=0, name="ceiling")
    # dark panelled wainscot to chair height on the back and side walls, a rail on top
    for (x, z, w, d) in ((0, BACK + 0.03, RIGHT - LEFT, 0.06), (LEFT + 0.03, (BACK + FRONT) / 2, 0.06, FRONT - BACK), (RIGHT - 0.03, (BACK + FRONT) / 2, 0.06, FRONT - BACK)):
        if w > 1:
            for (a, b) in ((LEFT, x0), (x1, RIGHT)):
                box(((a + b) / 2, 0.8, z), (b - a, 1.6, d), M["panel"], bevel=0.005, name="wainscot")
            box((WX, y0 / 2, z), (WW, y0, d), M["panel"], bevel=0.005, name="wainscot-under")
        else:
            box((x, 0.8, z), (w, 1.6, d), M["panel"], bevel=0.005, name="wainscot")
        box((x, 1.62, z), (w + 0.02, 0.06, d + 0.06), M["beam"], bevel=0.01, name="rail")
    # ceiling beams
    for z in np.arange(BACK + 0.6, FRONT, 1.6):
        box((0, CEIL - 0.15, z), (RIGHT - LEFT, 0.3, 0.24), M["beam"], bevel=0.02, name="beam")
    # the window: a deep frame, two casements swung open into the room (he comes in through here), curtains blowing in
    box((WX, y0 - 0.04, BACK + 0.08), (WW + 0.4, 0.08, 0.36), M["trim"], bevel=0.015, name="sill")
    for x in (x0 - 0.06, x1 + 0.06):
        box((x, WY, BACK + 0.0), (0.14, WH + 0.1, 0.32), M["trim"], bevel=0.015, name="jamb")
    box((WX, y1 + 0.06, BACK), (WW + 0.26, 0.14, 0.32), M["trim"], bevel=0.015, name="head")
    for sd in (-1, 1):
        hx = x0 if sd < 0 else x1
        ang = sd * 1.25
        cx, cz = hx - sd * math.cos(ang) * WW / 4, BACK + math.sin(abs(ang)) * WW / 4
        cas = box((cx, WY, cz), (WW / 2, WH - 0.05, 0.06), M["trim"], rot=(0, -ang, 0), bevel=0.01, name="casement")
        g = box((cx, WY, cz + 0.005), (WW / 2 - 0.16, WH - 0.2, 0.01), mat("pane", "#9AB8C8", rough=0.02, trans=0.9), rot=(0, -ang, 0), bevel=0, name="pane")
        g.visible_shadow = False
        k = rnd(f"cur{sd}")
        grid((hx - sd * 0.35, WY + 0.2, BACK + 0.12), 0.45, WH + 0.3, mat("curtain", "#E8DCC4", rough=0.95, bump=0.15, scale=30, emit="#E8DCC4", emit_k=0.05), cuts=(16, 20), rot=(math.pi / 2, 0, 0), name="curtain",
             height=lambda u, v, k=k: 0.05 * math.sin(u * 30 + k * 6) + 0.12 * max(0.0, -v))
    # outside: the dune falling away, the sea, a big low moon and its path on the water
    grid((WX, -1.5, -40), 300, 70, M["sea"], name="sea")
    grid((WX, -0.6, -8), 60, 8, mat("dune", "#6E6A5E", rough=0.95, bump=0.4, scale=3), cuts=(30, 4), name="dune", height=lambda u, v: 0.3 * math.sin(u * 0.4))
    ball((WX + 6, 9, -90), (3.2, 3.2, 3.2), kit.emissive("moon", "#F2EEDC", 6), name="moon")
    grid((WX + 4.2, -1.48, -45), 3, 60, kit.emissive("moonpath", "#C8D4E8", 0.8), cuts=(1, 1), name="moonpath")


def bench():
    x0, x1, z0, z1 = LEFT + 0.1, -0.7, BACK + 0.15, BACK + 1.05
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    box((cx, BENCH_Y - 0.04, cz), (x1 - x0, 0.08, z1 - z0), M["bench"], bevel=0.015, name="bench-top")
    box((cx, (BENCH_Y - 0.08) / 2, cz), (x1 - x0 - 0.1, BENCH_Y - 0.08, z1 - z0 - 0.1), M["benchwood"], bevel=0.015, name="bench-body")
    for k in range(int((x1 - x0) / 0.8)):
        x = x0 + 0.45 + k * 0.8
        box((x, 0.8, z1 - 0.03), (0.68, 0.55, 0.03), M["benchwood"], bevel=0.01, name="drawer")
        cyl((x, 0.95, z1 + 0.0), 0.02, 0.05, M["brass"], rot=(math.pi / 2, 0, 0), seg=10, name="pull")
    # glassware: a big round-bottom flask on a stand, beakers, a rack of tubes, a microscope, a burner, notes
    lathe((x0 + 0.6, BENCH_Y + 0.25, cz - 0.1), [(0.0, -0.2), (0.16, -0.17), (0.22, 0.0), (0.16, 0.17), (0.05, 0.22), (0.05, 0.45)], M["glass"], name="rb-flask")
    lathe((x0 + 0.6, BENCH_Y + 0.25, cz - 0.1), [(0.0, -0.18), (0.18, -0.1), (0.2, -0.02), (0.0, -0.02)], LIQ("blue", "#3A8AE0", 0.5), name="rb-liquid")
    cyl((x0 + 0.6, BENCH_Y + 0.02, cz - 0.1), 0.18, 0.04, M["steel"], seg=20, name="ring-base")
    for k, (c, h) in enumerate((("#57E06A", 0.14), ("#E0C857", 0.08), ("#B85AE0", 0.18))):
        x = x0 + 1.3 + k * 0.32
        lathe((x, BENCH_Y, cz + 0.05), [(0.0, 0.0), (0.1, 0.0), (0.11, 0.01), (0.11, 0.26), (0.125, 0.275)], M["glass"], name="beaker")
        cyl((x, BENCH_Y + h / 2 + 0.01, cz + 0.05), 0.095, h, LIQ(f"bk{k}", c, 0.5), seg=20, name="beaker-liquid")
    tx, tz = LAY["tube"][0], LAY["tube"][2]
    box((tx, BENCH_Y + 0.15, tz), (0.5, 0.03, 0.14), M["benchwood"], bevel=0.005, name="rack-top")
    box((tx, BENCH_Y + 0.02, tz), (0.5, 0.03, 0.14), M["benchwood"], bevel=0.005, name="rack-base")
    for k in range(4):
        x = tx - 0.2 + k * 0.11
        if k == 1:
            continue  # the empty slot: the blood sample's place
        cyl((x, BENCH_Y + 0.17, tz), 0.03, 0.3, M["glass"], seg=14, name="tube")
        cyl((x, BENCH_Y + 0.1, tz), 0.025, 0.12, LIQ(f"tl{k}", ("#57E06A", "#E0C857", "#3A8AE0", "#B85AE0")[k], 0.4), seg=14, name="tube-liquid")
    mx = x0 + 2.6
    box((mx, BENCH_Y + 0.03, cz), (0.3, 0.06, 0.36), M["black"], bevel=0.02, name="scope-base")
    box((mx, BENCH_Y + 0.3, cz - 0.12), (0.1, 0.5, 0.1), M["black"], rot=(0.2, 0, 0), bevel=0.02, name="scope-arm")
    cyl((mx, BENCH_Y + 0.5, cz - 0.02), 0.05, 0.34, M["steel"], rot=(-0.4, 0, 0), seg=16, name="scope-tube")
    box((mx, BENCH_Y + 0.14, cz), (0.24, 0.02, 0.22), M["black"], bevel=0.005, name="stage")
    cyl((x0 + 3.0, BENCH_Y + 0.15, cz + 0.2), 0.025, 0.28, M["steel"], seg=12, name="burner")
    for k in range(3):
        box((x0 + 1.9 + k * 0.08, BENCH_Y + 0.004, cz + 0.32), (0.3, 0.004, 0.4), M["paper"], rot=(0, (rnd(f"p{k}") - 0.5) * 0.6, 0), bevel=0, name="notes")
    # shelves over the bench: jars of specimens, books, a skull of a crocodile
    for y in (2.55, 3.35):
        box((cx, y, BACK + 0.2), (x1 - x0, 0.05, 0.36), M["benchwood"], bevel=0.01, name="shelf")
        for k in range(9):
            x = x0 + 0.25 + k * 0.38
            if rnd(f"j{y}{k}") < 0.55:
                hgt = 0.22 + 0.12 * rnd(f"jh{y}{k}")
                cyl((x, y + 0.025 + hgt / 2, BACK + 0.2), 0.09, hgt, M["glass"], seg=16, name="jar")
                cyl((x, y + 0.025 + hgt * 0.4, BACK + 0.2), 0.08, hgt * 0.75, LIQ(f"jl{y}{k}", ("#C8D870", "#E0C090", "#90C8A0")[k % 3], 0.15), seg=16, name="jar-liquid")
                cyl((x, y + 0.03 + hgt, BACK + 0.2), 0.095, 0.03, M["brass"], seg=16, name="lid")
            else:
                for b in range(4):
                    hb = 0.26 + 0.1 * rnd(f"b{y}{k}{b}")
                    box((x - 0.12 + b * 0.07, y + 0.025 + hb / 2, BACK + 0.2), (0.06, hb, 0.22), M["book"][int(rnd(f"bc{y}{k}{b}") * 6)], bevel=0.005, name="book")
    # the hanging lamp over the bench: green enamel shade on a chain
    lx = cx + 0.6
    cyl((lx, CEIL - 0.6, cz), 0.01, 1.2, M["steel"], seg=6, name="chain")
    lathe((lx, CEIL - 1.2, cz), [(0.03, 0.0), (0.06, -0.03), (0.32, -0.25), (0.34, -0.28)], mat("shade", "#2E5A3A", rough=0.35, metal=0.3), name="shade")
    b = ball((lx, CEIL - 1.38, cz), (0.06, 0.06, 0.06), kit.emissive("bulb", "#FFDDAA", 60), name="bulb")
    b.visible_shadow = False
    return lx, cz


def room_dressing():
    # Connors' reptile tank on a stand by the window: rocks, a branch, a heat lamp, an iguana on the branch
    tx, tz = WX + 2.0, BACK + 0.6
    box((tx, 0.55, tz), (1.4, 1.1, 0.7), M["benchwood"], bevel=0.02, name="tank-stand")
    box((tx, 1.45, tz), (1.3, 0.7, 0.6), M["glass"], bevel=0.01, name="tank")
    box((tx, 1.13, tz), (1.24, 0.06, 0.54), mat("gravel", "#8A7A5A", rough=1, bump=0.8, scale=40), bevel=0, name="gravel")
    cyl((tx - 0.1, 1.4, tz), 0.04, 1.0, M["beam"], rot=(0, 0, 1.2), seg=8, name="branch")
    liz = mat("iguana", "#4E9A3A", rough=0.6, bump=0.4, scale=30)
    ball((tx, 1.5, tz), (0.22, 0.06, 0.07), liz, name="iguana")
    ball((tx + 0.24, 1.53, tz), (0.07, 0.05, 0.05), liz, name="iguana-head")
    cyl((tx - 0.36, 1.46, tz), 0.025, 0.36, liz, r2=0.005, rot=(0, 0, 1.4), seg=8, name="iguana-tail")
    ball((tx, 1.85, tz), (0.08, 0.08, 0.08), kit.emissive("heat", "#FF6A3A", 8), name="heat-lamp")
    # a tall bookcase on the right wall, a coat stand with a spare lab coat, a stool, a blackboard with formulas
    bx = RIGHT - 0.25
    box((bx, 1.9, -0.6), (0.45, 3.8, 2.2), M["benchwood"], bevel=0.02, name="bookcase")
    for k in range(5):
        y = 0.3 + k * 0.75
        box((bx, y, -0.6), (0.42, 0.04, 2.1), M["beam"], bevel=0.005, name="bc-shelf")
        for b in range(12):
            hb = 0.42 + 0.18 * rnd(f"rb{k}{b}")
            box((bx, y + 0.02 + hb / 2, -1.55 + b * 0.16), (0.26, hb, 0.12), M["book"][int(rnd(f"rbc{k}{b}") * 6)], rot=(0.06 if b == 11 else 0, 0, 0), bevel=0.005, name="book")
    cyl((LEFT + 0.6, 1.4, 1.8), 0.03, 2.8, M["beam"], seg=8, name="coat-stand")
    grid((LEFT + 0.6, 1.6, 1.86), 0.7, 1.6, M["trim"], cuts=(10, 14), rot=(math.pi / 2, 0, 0), name="spare-coat", height=lambda u, v: 0.06 * math.sin(u * 12) * (0.5 - v))
    cyl((0.9, 0.5, -2.2), 0.24, 0.06, M["benchwood"], seg=20, name="stool-seat")
    for k in range(3):
        a = k * 2.09
        cyl((0.9 + 0.16 * math.cos(a), 0.25, -2.2 + 0.16 * math.sin(a)), 0.025, 0.5, M["steel"], seg=8, name="stool-leg")
    box((LEFT + 0.02, 2.6, -1.6), (0.04, 1.3, 2.0), mat("blackboard", "#2A3A32", rough=0.9, noise=0.2, scale=8), bevel=0, name="blackboard")
    for k in range(6):
        box((LEFT + 0.05, 3.0 - k * 0.17, -1.6 + (rnd(f"bb{k}") - 0.5) * 0.4), (0.005, 0.03, 0.8 + 0.6 * rnd(f"bw{k}")), M["paper"], bevel=0, name="chalk")
    # an overturned chair and a broken beaker by the window (he came in fast)
    box((WX - 0.8, 0.2, BACK + 1.4), (0.5, 0.06, 0.5), M["benchwood"], rot=(1.2, 0.4, 0), bevel=0.01, name="chair-down")


def tube():
    """The blood sample: a stoppered tube of dark red (no gore), in Connors' hand in the cure shot."""
    t = cyl(LAY["tube"], 0.035, 0.32, M["glass"], seg=16, name="sample")
    lq = cyl((0, 0, 0), 0.03, 0.2, mat("blood", "#7A0E18", rough=0.1, emit="#A01020", emit_k=0.3), seg=16, name="sample-liquid", parent=t)
    lq.location = (0, 0, -0.05)
    st = cyl((0, 0, 0), 0.04, 0.06, mat("stopper", "#B85A3A", rough=0.8), seg=16, name="stopper", parent=t)
    st.location = (0, 0, 0.18)
    if any("tube" in p for p in S["props"].values()):
        kit.key_prop(t, "tube")
    else:
        t.location.z += 0.17


def lights(lx, lz):
    kit.hdri_sky("kloppenheim_02_puresky", cam_k=1.3, light_k=0.35, sat=1.4, tint="#7088FF") or kit.sky("#1A2440", "#101830", "#060A14", strength=0.6, clouds=0.45, cloud_lit="#5A6A90", cloud_dark="#141C30")
    kit.sun((-0.15, -0.35, 1), "#9FB4E8", 0.9 if not LAMP else 0.5, angle=0.8)  # the moon through the window
    kit.light("SPOT", (lx, CEIL - 1.35, lz), "#FFD9A0", 900 if LAMP else 550, size=0.1, aim=(lx, 0, lz + 0.4), spot=100, name="lamp")
    kit.light("POINT", (lx, CEIL - 1.3, lz), "#FFD9A0", 60 if LAMP else 35, size=0.2, name="lamp-spill")
    kit.light("AREA", (WX, WY, BACK - 0.1), "#7A90C8", 160, size=(WW, WH), aim=(WX, WY, 0), name="window-moon")
    kit.light("AREA", (0, 3.6, 4.2), "#3A4A78", 140, size=(7, 2.5), aim=(0, 1.4, -2), name="night-fill")
    kit.haze((0, 2.2, 0.5), (9, 4.4, 9), "#C8D4F0", 0.012, anis=0.55, name="room-air")


shell()
lx, lz = bench()
room_dressing()
tube()
lights(lx, lz)
kit.camera_from_capture()
kit.card_shadows(lift=1.4, w=6, h=5)
kit.finish()
