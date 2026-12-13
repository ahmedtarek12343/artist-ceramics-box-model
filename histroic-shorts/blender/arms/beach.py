# Curt Connors' beach house on Long Island (Southampton), for the six-arms Short: dusk (he arrives) and dawn (two arms).
#   blender -b -P blender/arms/beach.py -- <shot> <capture.json> <mattes dir> <out dir> [low|preview|final] [f0 f1] [--norender]
# The house faces the land (+z); the sea is behind it, so the evening sky over the water fills the frame past the roof.
import json, math, os, sys
import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import kit
from kit import box, cyl, ball, lathe, grid, mat, hexc, rnd

HERE = os.path.dirname(os.path.abspath(__file__))
LAY = json.load(open(os.path.join(HERE, "..", "..", "src", "data", "arms.layout.json")))["beach"]
S = kit.args()
DAWN = S["look"] == "dawn"
kit.setup(samples=24)
DECK = LAY["deckY"]
W0, W1, D = -6.5, 6.5, -9.0  # house width (x) and depth (z, back wall)
H1 = DECK + 3.9  # first floor ceiling
H2 = H1 + 3.4  # eaves


# ------------------------------------------------------------------ textures
def shingles(w=512, h=512):
    """Cedar shingles gone silver-grey in the salt air: staggered courses, each shingle a slightly different tone."""
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    row = np.floor(y * 14)
    col = np.floor(x * 26 + 0.5 * (row % 2) + 0.3 * np.sin(row * 7.1))
    tone = 0.78 + 0.3 * ((np.sin(col * 12.9 + row * 78.2) * 43758.5) % 1)
    gap = ((x * 26 + 0.5 * (row % 2) + 0.3 * np.sin(row * 7.1)) % 1) < 0.06
    butt = ((y * 14) % 1) > 0.88
    c = kit.lin("#8E867A") * tone[..., None]
    c[gap] *= 0.45
    c[butt] *= 0.6
    return np.dstack([c, np.ones((h, w))])


def boards(w=512, h=512, base="#B8A58A"):
    y, x = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    col = np.floor(x * 10)
    tone = 0.85 + 0.22 * ((np.sin(col * 31.7) * 43758.5) % 1)
    grain = 0.94 + 0.06 * np.sin(y * 90 + np.sin(x * 50 + col) * 3)
    seam = ((x * 10) % 1) < 0.05
    c = kit.lin(base) * (tone * grain)[..., None]
    c[seam] *= 0.4
    return np.dstack([c, np.ones((h, w))])


M = dict(
    shingle=mat("shingle", "#8E867A", rough=0.9, tex=kit.image("shingles", shingles()), tex_scale=0.35, bump=0.3, scale=30),
    roof=mat("roof", "#4A4A4E", rough=0.85, tex=kit.image("roofsh", shingles()), tex_scale=0.4, bump=0.3, scale=30),
    trim=mat("trim", "#F2EEE4", rough=0.45),
    deck=mat("deck", "#B8A58A", rough=0.75, tex=kit.image("deckb", boards()), tex_scale=0.5, bump=0.15, scale=20),
    sand=mat("sand", "#E2CFA4", rough=0.95, noise=0.18, scale=3, bump=0.25),
    wetsand=mat("wetsand", "#A8946E", rough=0.3, noise=0.2, scale=2),
    grass=mat("dunegrass", "#9AA85A", rough=0.9, noise=0.3, scale=5),
    sea=mat("sea", "#1E4A5A", rough=0.06, bump=0.35, scale=1.2, coat=0.6),
    wood=mat("wood", "#6E5238", rough=0.6, noise=0.2, scale=6),
    door=mat("door", "#2F5A6E", rough=0.4),
    brass=mat("brass", "#C59A4A", rough=0.3, metal=1.0),
    hull=mat("hull", "#E8E2D2", rough=0.5),
    hullin=mat("hullin", "#3F6E8E", rough=0.6),
    rope=mat("rope", "#C8B488", rough=0.95),
    glass=mat("glass-dark", "#202830", rough=0.05, metal=0.2),
)
# Poly Haven (CC0) surfaces in our colours, when the render asks for them (--ph)
M["shingle"] = kit.ph("ph-siding", "weathered_plank_siding", "#9A9286", contrast=0.75, size=2.2, rough=0.85, grime=0.25) or M["shingle"]
M["deck"] = kit.ph("ph-deck", "brown_planks_05", "#B8A58A", contrast=0.7, size=1.8, rough=0.7) or M["deck"]
M["sand"] = kit.ph("ph-sand", "coast_sand_01", "#E2CFA4", contrast=0.6, size=3.0, rough=0.95, nmap=1.0) or M["sand"]
WARM = kit.emissive("window-glow", "#FFC27A", 6 if not DAWN else 1.2)


# ------------------------------------------------------------------ the house
def house():
    cz = D / 2
    # walls: shingled, on a low foundation; the front wall has the door and windows cut by framing pieces
    box((0, DECK / 2, cz), (W1 - W0, DECK, -D), mat("found", "#8A8478", rough=0.9, noise=0.2, scale=4), bevel=0.02, name="foundation")
    box((0, (DECK + H2) / 2, cz - 0.1), (W1 - W0, H2 - DECK, -D - 0.2), M["shingle"], bevel=0.02, name="walls")
    # corner boards and a belt between the floors
    for x in (W0 + 0.08, W1 - 0.08):
        box((x, (DECK + H2) / 2, 0.02), (0.22, H2 - DECK, 0.06), M["trim"], bevel=0.01, name="cornerboard")
    box((0, H1 + 0.1, 0.03), (W1 - W0 + 0.1, 0.2, 0.08), M["trim"], bevel=0.01, name="belt")
    # the door with a lit fanlight; the lit hall behind it
    box((0, DECK + 1.7, 0.02), (1.5, 3.4, 0.06), M["door"], bevel=0.02, name="door")
    for y in (DECK + 0.9, DECK + 2.3):
        box((0, y, 0.06), (1.1, 1.0, 0.02), M["door"], bevel=0.03, name="door-panel")
    ball((0.55, DECK + 1.65, 0.1), (0.05, 0.05, 0.05), M["brass"], name="knob")
    for x in (-0.85, 0.85):
        box((x, DECK + 1.8, 0.05), (0.2, 3.7, 0.1), M["trim"], bevel=0.015, name="door-casing")
    box((0, DECK + 3.7, 0.05), (1.9, 0.22, 0.12), M["trim"], bevel=0.015, name="door-head")
    # windows: the downstairs ones lit warm behind white sashes, shutters either side
    for (x, y, w, h) in ((-3.8, DECK + 1.9, 1.6, 2.0), (3.8, DECK + 1.9, 1.6, 2.0), (-3.6, H1 + 1.6, 1.3, 1.7), (0, H1 + 1.6, 1.3, 1.7), (3.6, H1 + 1.6, 1.3, 1.7)):
        lit = y < H1 or rnd(f"w{x}") > 0.4
        box((x, y, 0.01), (w, h, 0.02), WARM if lit else M["glass"], bevel=0, name="window-glass")
        for yy in (y - h / 2, y + h / 2, y):
            box((x, yy, 0.05), (w + 0.1, 0.08, 0.06), M["trim"], bevel=0.008, name="sash-h")
        for xx in (x - w / 2, x + w / 2, x):
            box((xx, y, 0.05), (0.08, h + 0.1, 0.06), M["trim"], bevel=0.008, name="sash-v")
        box((x, y - h / 2 - 0.08, 0.1), (w + 0.3, 0.07, 0.2), M["trim"], bevel=0.01, name="sill")
        for sd in (-1, 1):
            sh = box((x + sd * (w / 2 + 0.38), y, 0.06), (0.6, h + 0.1, 0.05), M["door"], bevel=0.01, name="shutter")
            for k in range(6):
                box((x + sd * (w / 2 + 0.38), y - h / 2 + 0.2 + k * (h - 0.3) / 5, 0.09), (0.5, 0.04, 0.02), M["door"], bevel=0, name="louver")
    # the roof: a big gable down to the eaves, two dormers, a brick chimney
    rh = 3.6
    for sd in (-1, 1):
        slope = math.atan2(rh, (-D) / 2)
        box((0, H2 + rh / 2, cz + sd * (-D) / 4), (W1 - W0 + 0.8, 0.22, math.hypot(rh, -D / 2) + 0.6), M["roof"], rot=(sd * slope, 0, 0), bevel=0.02, name="roof")
    for x in (-3.2, 3.2):
        box((x, H2 + 0.9, -1.2), (1.8, 1.6, 1.6), M["shingle"], bevel=0.02, name="dormer")
        box((x, H2 + 0.9, -0.39), (1.0, 1.0, 0.04), WARM, bevel=0, name="dormer-glass")
        for sd in (-1, 1):
            box((x + sd * 0.5, H2 + 1.9, -1.2), (1.2, 0.12, 1.9), M["roof"], rot=(0, 0, sd * -0.7), bevel=0.01, name="dormer-roof")
    # the gable ends: shingled triangles under the roof, a round vent in each
    for x in (W0, W1):
        gable(x, cz, -D / 2, H2, rh)
        cyl((x + (0.06 if x > 0 else -0.06), H2 + rh * 0.45, cz), 0.32, 0.08, M["trim"], rot=(0, 0, math.pi / 2), seg=20, name="vent")
    box((4.6, H2 + rh, -5.5), (0.9, 3.4, 0.9), mat("brick", "#7A3E30", rough=0.85, bump=0.3, scale=20, noise=0.2), bevel=0.02, name="chimney")
    box((4.6, H2 + rh + 1.75, -5.5), (1.05, 0.15, 1.05), M["trim"], bevel=0.01, name="chimney-cap")


def gable(x, cz, half, y0, h):
    """A triangular wall at the house end (x), base from cz-half to cz+half at height y0, apex h above."""
    import bpy
    t = 0.2
    v = [(x - t, cz - half, y0), (x - t, cz + half, y0), (x - t, cz, y0 + h), (x + t, cz - half, y0), (x + t, cz + half, y0), (x + t, cz, y0 + h)]
    v = [kit.B(p) for p in ((a, b, c) for a, c, b in [(p[0], p[1], p[2]) for p in v])]
    me = bpy.data.meshes.new("gable")
    me.from_pydata([tuple(p) for p in v], [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
    me.update()
    o = bpy.data.objects.new("gable", me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(M["shingle"])
    return o


def deck():
    z0, z1 = 0.0, 3.2
    grid((0, DECK, (z0 + z1) / 2), W1 - W0 + 1.0, z1 - z0, M["deck"], name="deck")
    # the frame stops 1 cm under the boards: level with them, the two surfaces fought and the floor flickered
    box((0, DECK - 0.13, (z0 + z1) / 2), (W1 - W0 + 1.0, 0.24, z1 - z0), M["wood"], bevel=0.02, name="deck-frame")
    for x in np.arange(W0 - 0.4, W1 + 0.6, 2.2):
        box((x, DECK / 2, z1 - 0.1), (0.25, DECK, 0.25), M["wood"], bevel=0.02, name="pier")
    # the railing round the deck, with a gap for the steps on the right
    gap = (4.2, 5.6)
    for x in np.arange(W0 - 0.4, W1 + 0.5, 0.32):
        if gap[0] < x < gap[1]:
            continue
        box((x, DECK + 0.55, z1 - 0.06), (0.06, 1.1, 0.06), M["trim"], bevel=0.008, name="baluster")
    for (a, b) in ((W0 - 0.5, gap[0]), (gap[1], W1 + 0.5)):
        box(((a + b) / 2, DECK + 1.12, z1 - 0.06), (b - a, 0.08, 0.16), M["trim"], bevel=0.01, name="handrail")
    for k in range(6):
        box(((gap[0] + gap[1]) / 2, DECK - 0.27 * (k + 1) + 0.13, z1 + 0.25 + k * 0.42), (gap[1] - gap[0], 0.08, 0.45), M["deck"], bevel=0.01, name="step")
    # the porch roof on turned posts (his web line hooks its corner), a hanging lantern by the door
    for x in (-3.0, 0.0 + 1.6, 3.6):
        cyl((x, DECK + 1.75, z1 - 0.3), 0.11, 3.5, M["trim"], seg=14, name="porch-post")
    box((0, DECK + 3.55, (z0 + z1) / 2 - 0.1), (8.4, 0.2, z1 + 0.4), M["trim"], rot=(-0.08, 0, 0), bevel=0.02, name="porch-roof")
    # the porch ceiling: pale blue beadboard (the old coastal habit), so the ceiling reads as boards, not a slab of glow
    box((0, DECK + 3.44, (z0 + z1) / 2 - 0.1), (8.3, 0.03, z1 + 0.3), mat("ceiling", "#6F93A6", rough=0.85, tex=kit.image("deckb", boards()), tex_scale=0.5, bump=0.1, scale=20), rot=(-0.08, 0, 0), bevel=0.005, name="porch-ceiling")
    lx = -1.05
    box((lx, DECK + 2.9, 0.12), (0.06, 0.3, 0.06), M["brass"], name="lantern-arm")
    lan = box((lx, DECK + 2.55, 0.2), (0.24, 0.38, 0.24), kit.emissive("lantern", "#FFB866", 14 if not DAWN else 2), bevel=0.03, name="lantern")
    lan.visible_shadow = False
    # on the deck: two Adirondack chairs, a doormat, a potted hydrangea
    for x, turn in ((-4.4, 0.3), (-2.6, -0.2)):
        adirondack((x, DECK, 1.7), turn)
    box((0, DECK + 0.01, 0.6), (1.2, 0.02, 0.7), mat("mat", "#6E5A3A", rough=1, bump=0.6, scale=60), bevel=0, name="doormat")
    cyl((1.6, DECK + 0.3, 0.55), 0.3, 0.6, mat("pot", "#B06A4A", rough=0.8), r2=0.24, seg=20, name="pot")
    for k in range(6):
        a = k * 1.05
        ball((1.6 + 0.2 * math.cos(a), DECK + 0.8 + 0.1 * rnd(f"h{k}"), 0.55 + 0.2 * math.sin(a)), (0.22, 0.2, 0.22), mat("hydrangea", "#7A8ED8", rough=0.9, bump=0.8, scale=40), name="bloom")


def adirondack(at, turn):
    x, y, z = at
    for k in range(5):
        box((x - 0.3 + k * 0.15, y + 0.75, z - 0.35), (0.12, 1.1, 0.04), M["hull"], rot=(-0.35, turn, 0), bevel=0.01, name="chair-back")
    box((x, y + 0.42, z), (0.75, 0.06, 0.7), M["hull"], rot=(0.15, turn, 0), bevel=0.01, name="chair-seat")
    for sd in (-1, 1):
        box((x + sd * 0.45, y + 0.62, z + 0.05), (0.14, 0.04, 0.9), M["hull"], rot=(0, turn, 0), bevel=0.01, name="chair-arm")
        box((x + sd * 0.42, y + 0.3, z + 0.35), (0.07, 0.6, 0.07), M["hull"], bevel=0.01, name="chair-leg")


def dunes():
    # sand all round, rising into dunes beside the house; dune grass in clumps; a snow fence; a path to the steps
    def hgt(u, v):
        return 0.6 * math.sin(u * 0.25 + 1.3) * math.cos(v * 0.18) + 0.9 * math.exp(-((u - 13) ** 2) / 30 - ((v + 4) ** 2) / 60) + 1.1 * math.exp(-((u + 14) ** 2) / 40 - ((v + 2) ** 2) / 50)
    grid((0, -0.15, 6), 80, 40, M["sand"], cuts=(120, 60), name="dunes", height=hgt)
    grid((5, 0.02, 9), 1.6, 12, mat("path", "#C8B488", rough=0.9, bump=0.4, scale=8), cuts=(2, 8), rot=(0, 0.15, 0), name="path")
    leaf = M["grass"]
    for k in range(260):
        u = (rnd(f"gx{k}") - 0.5) * 60
        v = 2 + rnd(f"gz{k}") * 20
        if abs(u - 5) < 1.2 or (abs(u) < 8 and v < 4.5):
            continue
        hh = 0.6 + 0.9 * rnd(f"gh{k}")
        cyl((u, hgt(u, v - 6) - 0.15 + hh / 2, v), 0.12, hh, leaf, r2=0.01, seg=5, rot=((rnd(f"gt{k}") - 0.5) * 0.4, 0, (rnd(f"gr{k}") - 0.5) * 0.5), name="grass")
    for k in range(26):
        x = -16 + k * 0.45
        box((x, 0.55 + 0.25 * math.sin(k), 7.5 + 0.12 * math.sin(k * 0.7)), (0.08, 1.2, 0.03), mat("fence", "#A8885A", rough=0.9, noise=0.3, scale=6), rot=(0, 0, (rnd(f"f{k}") - 0.5) * 0.12), bevel=0, name="fence-slat")
    # a rowboat pulled up on the sand, an oar against it, a coil of rope
    bx, bz = -9.5, 9.5
    lathe((bx, 0.1, bz), [(0.0, 0.0), (0.5, 0.05), (0.75, 0.3), (0.8, 0.5)], M["hull"], seg=24, name="hull", rot=(math.pi / 2, 0.3, 0)).scale = (1.0, 2.4, 0.9)
    box((bx + 0.9, 0.5, bz + 0.6), (0.08, 1.8, 0.05), M["wood"], rot=(0, 0, 0.5), bevel=0.01, name="oar")
    cyl((bx + 1.3, 0.05, bz - 0.8), 0.35, 0.1, M["rope"], seg=20, name="rope")


def sea():
    grid((0, -0.3, -60), 400, 100, M["sea"], name="sea")
    grid((0, -0.22, -16), 120, 10, M["wetsand"], name="shore")
    for k in range(5):  # lines of surf
        box((0, -0.24, -19 - k * 3.5), (120, 0.04, 0.35), mat(f"foam{k}", "#EEF2F0", rough=0.6), bevel=0, name="surf")
    # a lighthouse far down the shore
    cyl((-55, 7, -48), 1.4, 16, mat("lh", "#F0ECE2", rough=0.6), r2=1.0, seg=20, name="lighthouse")
    for k in range(3):
        cyl((-55, 2 + k * 5, -48), 1.42, 1.2, mat("lhred", "#A8302A", rough=0.6), seg=20, name="lh-band")
    ball((-55, 15.6, -48), (0.8, 0.8, 0.8), kit.emissive("lh-lamp", "#FFF0C0", 30 if not DAWN else 4), name="lh-lamp")


def lights():
    if not DAWN:
        # dusk: the sun down over the water behind the house; its last light rims the roofline; lamps on inside
        kit.sky("#FF7A2A", "#D2506E", "#24205E", strength=0.8, sun_dir=(-0.7, 0.06, -1), sun_col="#FFB070", glow=3.0, clouds=0.75, cloud_lit="#FFB060", cloud_dark="#5A2E5A")
        kit.sun((0.7, -0.12, 1), "#FF8A4A", 2.2, angle=2.0)
        kit.light("AREA", (0, DECK + 2.95, 1.6), "#FFB866", 260, size=(6, 2.2), aim=(0, DECK, 1.6), name="porch-light")  # clear of the sloping roof
        kit.light("AREA", (0, 9, 18), "#7A6AA8", 450, size=(30, 10), aim=(0, 3, 0), name="sky-fill")
        kit.light("POINT", (0, DECK + 2.2, -1.2), "#FFC27A", 300, size=0.3, name="hall-light")
    else:
        # dawn: the sun just up over the sea, gold on the shingles' edges, a pale clean sky
        kit.sky("#FFE2B0", "#BFD8EC", "#5E8EC8", strength=1.2, sun_dir=(0.75, 0.08, -1), sun_col="#FFE6B0", glow=2.5, clouds=0.4, cloud_lit="#FFF4E0", cloud_dark="#B8C4D8")
        kit.sun((-0.6, -0.2, 1), "#FFD8A0", 3.0, angle=1.5)
        kit.light("AREA", (0, 9, 18), "#CFE0F4", 700, size=(30, 10), aim=(0, 3, 0), name="sky-fill")
    kit.haze((0, 6, -45), (160, 14, 50), "#FFD8C0" if not DAWN else "#FFF2E0", 0.0008, anis=0.5, name="sea-air")


house()
deck()
dunes()
sea()
lights()
kit.camera_from_capture()
kit.card_shadows(lift=1.4, w=6, h=5)
kit.finish()
