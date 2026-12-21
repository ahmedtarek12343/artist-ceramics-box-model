# The great hall of the Drake Short, in Blender axes and metres: what the oldest account says is down there, a model of the
# whole land on its floor, its rivers and sea of mercury moving, pearls for stars in the roof, lamps burning.
# The corridor opens (at y = -2) onto a stone ledge at z = 0. At its edge (y = EDGE) the mercury runs past, a stride deep;
# across it stands an island of stone with the lacquered chest on a dais; behind that the land goes away along +y.
import math, random
import bpy, bmesh
from mathutils import Matrix, Vector, noise
import cast3d as C3
import kit
import street as ST
from tomb import T, prism, tube, bricks

LOW, MERC = -0.6, -0.62                      # the land's own zero; the level the mercury stands at
EDGE = 2.0                                   # where the ledge ends
HX, HY, HZ = 15.0, 44.0, 9.5                 # half the hall's width, how far back it goes, how high the roof is
ISLE = (-1.8, 1.8, 4.3, 7.2)                 # the island: x0, x1, y0, y1 (the mercury between it and the ledge: EDGE .. 4.3)
SHORE = 8.7                                  # where the land begins
CHEST = Vector((0.0, 5.95, 0.16))            # the middle of the chest's foot, on the dais
CW_, CD_, CH_ = 0.92, 0.56, 0.42             # the chest: wide, deep, high (without its lid)
HINGE = Vector((0.0, CD_ / 2, CH_))          # the lid turns here (in the chest's axes)


def river(y):
    """The great river's middle and half its width, y metres from the ledge's side of the land."""
    x = 2.6 * math.sin(y * 0.21 + 0.4) + 1.2 * math.sin(y * 0.47 + 1.0)
    return x, 0.85 + 0.3 * math.sin(y * 0.33 + 2.0)


def river2(y):
    return -7.0 + 2.2 * math.sin(y * 0.26 + 2.4) + 0.7 * math.sin(y * 0.61), 0.5


def ground(x, y):
    """The land's height over LOW: a shore and a sea in front, mountains between the rivers, higher at the back and sides."""
    p = Vector((x * 0.32, y * 0.32, 0.0))
    ridge = 1 - abs(noise.noise(p)) * 2.0
    h = 0.32 + 1.5 * max(0.0, ridge - 0.45) ** 1.35 * (0.55 + 0.05 * y) + 0.16 * noise.noise(p * 3.1) + 0.05 * noise.noise(p * 9.0)
    near = 1e9
    for fn in (river, river2):
        cx, w = fn(y)
        near = min(near, abs(x - cx) - w - 0.07 * noise.noise(Vector((y * 1.4, x, 4))))
    near = min(near, (y - SHORE - 0.7 * math.sin(x * 0.5) - 0.3 * noise.noise(Vector((x * 0.9, 0, 7)))))  # the sea, under the ledge
    k = max(0.0, min(1.0, near / 0.8))
    return h * (k * k * (3 - 2 * k)) + 0.1 * min(1.0, near / 0.1) if near > 0 else max(-0.4, near * 1.2)


def materials():
    mt = kit.mat
    M = dict(stone=mt("hl-stone", "#4A5660", rough=0.75, noise=0.3, bump=0.35, scale=1.8), pave=mt("hl-pave", "#55626C", rough=0.6, noise=0.35, bump=0.3, scale=2.4), dark=mt("hl-dark", "#27323C", rough=0.9, noise=0.3, bump=0.4, scale=1.2),
             lacquer=mt("hl-column", "#7A2A22", rough=0.35, noise=0.2, scale=2.0), bronze=mt("hl-bronze", "#7FA88C", rough=0.4, metal=0.5, noise=0.35, scale=7.0), gold=mt("hl-gold", "#E2AC48", rough=0.28, metal=0.8, noise=0.15, scale=8.0),
             earth=mt("tb-earth-a", "#6E5A48", rough=0.97, noise=0.55, bump=1.2, scale=1.6), land=ST.painted("hl-land", rough=0.8), jade=mt("hl-jade", "#6FAF92", rough=0.3, noise=0.2, scale=5.0), silk=mt("hl-silk", "#B8893A", rough=0.55, noise=0.3, bump=0.3, scale=9.0),
             pearl=kit.emissive("hl-pearl", "#DCE8F4", 2.2), flame=kit.emissive("hl-flame", "#FFB45A", 14.0))
    M["merc"] = mercury()
    return M


def mercury(name="hl-mercury", along="y"):
    """Liquid metal: a mirror whose skin slides along (its ripples travel), with slow bright and dark bands so that it reads
    as silver in the dark, where a plain mirror has nothing to show."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = 1.0, 0.12
    b.inputs["Base Color"].default_value = kit.hexc("#DCE2EA")
    g = N.new("ShaderNodeNewGeometry")
    mp = N.new("ShaderNodeMapping")
    L.new(g.outputs["Position"], mp.inputs["Vector"])
    mp.inputs["Scale"].default_value = (1.0, 0.42, 1.0) if along == "y" else (0.42, 1.0, 1.0)  # long along the way it runs
    for f in (0, 1728):
        mp.inputs["Location"].default_value = (0.0, f * 0.017, 0.0) if along == "y" else (f * 0.03, 0.0, 0.0)
        mp.inputs["Location"].keyframe_insert("default_value", index=1 if along == "y" else 0, frame=f)
    ac = m.node_tree.animation_data.action
    for fc in (ac.fcurves if hasattr(ac, "fcurves") else [c for la in ac.layers for st in la.strips for cb in st.channelbags for c in cb.fcurves]):
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"
    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value, ns.inputs["Detail"].default_value, ns.inputs["Distortion"].default_value = 1.5, 2.0, 1.1
    L.new(mp.outputs[0], ns.inputs["Vector"])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = 0.35, 0.25
    L.new(ns.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])
    r = N.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = 0.38, kit.hexc("#28323E")
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = 0.62, kit.hexc("#C6D2E2")
    r.color_ramp.elements.new(0.5).color = kit.hexc("#5C6C80")
    L.new(ns.outputs[0], r.inputs["Fac"]); L.new(r.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.45
    return m


def land(M):
    bm = bmesh.new()
    col = bm.verts.layers.float_color.new("Col")
    nx, ny = 230, 300
    V = []
    for j in range(ny + 1):
        y = EDGE - 0.4 + (HY - EDGE) * (j / ny) ** 1.25
        row = []
        for i in range(nx + 1):
            x = HX * 2 * (i / nx - 0.5)
            h = ground(x, y)
            v = bm.verts.new((x, y, LOW + h))
            n1 = noise.noise(Vector((x, y, 9)) * 1.3)
            c = ST.mixc("#5C6450", "#3F6257", 0.5 + n1)                                           # painted lowland, green gone dark
            c = ST.mixc(c, ST.mixc("#8A7A62", "#B4A586", 0.5 + n1), (h - 0.42) / 0.3)             # bare painted stone on the hills
            v[col] = ST.mixc(c, "#D8D2BE", (h - 1.25 + 0.2 * n1) / 0.25)
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ST.obj("ground-land", bm, M["land"], smooth=True)
    ST.bx(0, HY / 2, MERC - 0.01, 2 * HX, HY, 0.02, M["merc"], bevel=0, name="ground-mercury")
    ST.bx(0, (EDGE + SHORE) / 2 - 0.6, MERC + 0.012, 2 * HX, SHORE - EDGE + 0.8, 0.02, mercury("hl-mercury-x", "x"), bevel=0, name="ground-mercury-near")  # the river in front of him runs across
    # its cities: little walled towns with bronze roofs, by the rivers
    g = random.Random("towns")
    for k, y in enumerate((11.5, 14.2, 17.6, 21.0, 25.5, 30.0)):
        cx, w = river(y)
        side = 1 if k % 2 else -1
        x = cx + side * (w + 1.15)
        z = LOW + 0.16
        ST.bx(x, y, z + 0.02, 1.35, 1.1, 0.3, M["stone"], bevel=0.02, name="town-wall")
        for q in range(6):
            tx, ty, s = x + (q % 3 - 1) * 0.38, y + (q // 3 - 0.5) * 0.46, 0.2 + 0.07 * g.random()
            hh = 0.24 + 0.16 * g.random() + (0.22 if q == 1 else 0)
            ST.bx(tx, ty, z + 0.17 + hh / 2, s * 1.2, s, hh, M["lacquer"], bevel=0.008, name="town-hall")
            kit.cyl(T(tx, ty, z + 0.17 + hh + 0.06), s * 1.05, 0.14, M["bronze"], rot=(0, math.pi / 4, 0), seg=4, r2=s * 0.18, name="town-roof")


def shell(M):
    """The hall round it: walls, red lacquered columns with bronze collars, beams, pearls for stars."""
    ST.bx(0, HY + 0.5, 2, 2 * HX + 2, 1, 16, M["dark"], bevel=0, name="wall-far")
    for sx in (-1, 1):
        ST.bx(sx * (HX + 0.5), HY / 2, 2, 1, HY + 6, 16, M["dark"], bevel=0, name="wall-side")
        for y in range(0, 44, 6):
            x = sx * 11.2
            kit.cyl(T(x, y, LOW + 6), 0.55, 12.2, M["lacquer"], seg=28, name="column")
            for z, r in ((LOW + 0.5, 0.68), (LOW + 3.4, 0.6), (HZ - 0.8, 0.66)):
                kit.cyl(T(x, y, z), r, 0.34, M["bronze"], seg=28, bevel=0.03, name="column-collar")
    ST.bx(0, HY / 2 - 2, HZ + 0.3, 2 * HX + 2, HY + 8, 0.6, M["dark"], bevel=0, name="roof-hall")
    for y in range(3, 44, 6):
        ST.bx(0, y, HZ - 0.3, 2 * HX, 0.7, 0.7, M["lacquer"], bevel=0.04, name="roof-beam")
    g, bm = random.Random("pearls"), bmesh.new()
    for _ in range(420):
        x, y = (g.random() - 0.5) * 2 * HX, 1.5 + (HY - 2) * g.random()
        if abs((y - 3) % 6 - 0) < 0.5 or abs((y - 3) % 6 - 6) < 0.5:
            continue
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.03 + 0.05 * g.random() ** 2 + 0.0016 * y, matrix=Matrix.Translation((x, y, HZ - 0.03)))
    ST.obj("roof-pearls", bm, M["pearl"], smooth=True)
    # the far end: steps up to a dark doorway with a lamp each side of it
    for k in range(5):
        ST.bx(0, HY - 1.2 + 0.25 * k, LOW + 0.3 + 0.5 * k, 9 - 1.2 * k, 5 - 0.8 * k, 0.5, M["pave"], bevel=0.03, name="far-step")
    ST.bx(0, HY - 0.05, LOW + 4.3, 3.4, 0.3, 3.8, M["lacquer"], bevel=0.05, name="far-door")
    ST.bx(0, HY - 0.25, LOW + 4.1, 2.5, 0.3, 3.4, M["dark"], bevel=0.02, name="far-door-in")


def lamp(M, x, y, z, k=1.0, watts=30, name="lamp"):
    """A bronze lamp on a tall foot, its flame burning."""
    kit.lathe(T(x, y, z), [(0.0, 0.0), (0.17 * k, 0.0), (0.15 * k, 0.03), (0.035 * k, 0.07), (0.026 * k, 0.5 * k), (0.05 * k, 0.53 * k), (0.026 * k, 0.56 * k), (0.03 * k, 0.9 * k), (0.17 * k, 0.96 * k), (0.18 * k, 1.03 * k), (0.15 * k, 1.03 * k), (0.12 * k, 0.99 * k), (0.0, 0.99 * k)], M["bronze"], seg=28, name=name)
    f = kit.lathe(T(x, y, z + 1.0 * k), [(0.0, 0.0), (0.03 * k, 0.02 * k), (0.034 * k, 0.05 * k), (0.018 * k, 0.11 * k), (0.0, 0.17 * k)], M["flame"], seg=14, name=name + "-flame")
    kit.light("POINT", T(x, y - 0.0, z + 1.16 * k), "#FFB25E", watts, size=0.07, name=name + "-light", shadow=k == 1.0)
    return f


def ledge(M):
    """The stone ledge the corridor opens onto, and the wall behind it with the corridor's mouth."""
    ST.bx(3.0, (EDGE - 2.2) / 2, LOW / 2 - 0.02, 18.4, EDGE + 2.2, -LOW + 0.04, M["stone"], bevel=0, name="floor-ledge-body")
    bricks({"brick": M["pave"]}, -5.9, 12.1, -2.0, EDGE - 0.24)
    for x in range(-6, 12, 2):  # the kerb along its edge
        ST.bx(x + 1.0, EDGE - 0.1, -0.10, 1.97, 0.26, 0.24, M["pave"], bevel=0.025, name="floor-kerb")
    y = -2.3
    for a, b in ((-13, -1.35), (1.35, 16)):
        ST.bx((a + b) / 2, y, 4.2, b - a, 0.7, 9, M["dark"], bevel=0, name="wall-back")
    ST.bx(0, y, 6.4, 2.8, 0.7, 6.4, M["dark"], bevel=0, name="wall-back-over")
    for sx in (-1, 1):
        ST.bx(sx * 1.45, y + 0.3, 1.6, 0.34, 0.34, 3.2, M["lacquer"], bevel=0.03, name="door-post")
    ST.bx(0, y + 0.3, 3.35, 3.7, 0.4, 0.4, M["lacquer"], bevel=0.03, name="door-lintel")
    ST.bx(0, y - 4.0, 1.5, 2.6, 0.4, 3.4, M["earth"], bevel=0, name="wall-corridor-end")


def isle(M):
    """The island: a block of stone in the mercury, paved, a kerb round it."""
    x0, x1, y0, y1 = ISLE
    ST.bx((x0 + x1) / 2, (y0 + y1) / 2, LOW / 2 - 0.12, x1 - x0, y1 - y0, -LOW + 0.16, M["stone"], bevel=0.02, name="floor-isle-body")
    bricks({"brick": M["pave"]}, x0 + 0.24, x1 - 0.24, y0 + 0.24, y1 - 0.24)
    for y in (y0 + 0.13, y1 - 0.13):
        for x in (x0 + 0.9, x0 + 2.7):
            ST.bx(x, y, -0.10, 1.77, 0.26, 0.24, M["pave"], bevel=0.025, name="floor-kerb")
    for x in (x0 + 0.13, x1 - 0.13):
        ST.bx(x, (y0 + y1) / 2, -0.10, 0.26, y1 - y0 - 0.56, 0.24, M["pave"], bevel=0.025, name="floor-kerb")


def coins(name, spots, mat, r=0.03, seed="coins", parent=None):
    """Gold coins lying every way at these spots."""
    g, bm = random.Random(seed), bmesh.new()
    for p in spots:
        R = Matrix.Rotation(6.28 * g.random(), 4, "Z") @ Matrix.Rotation(0.9 * (g.random() - 0.5), 4, "X")
        bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=r * (0.85 + 0.4 * g.random()), radius2=r, depth=0.010, matrix=Matrix.Translation(p) @ R)
    o = ST.obj(name, bm, mat)
    o.parent = parent
    return o


def treasure(M):
    """What he came for, round the chest: coins spilled over the dais and the paving on the far side of it, gold jars, a bronze pot."""
    g = random.Random("treasure")
    x, y = CHEST.x, CHEST.y
    heap = lambda cx, cy, w, h, n: [Vector((cx + w * a * math.cos(t), cy + 0.8 * w * a * math.sin(t), 0.012 + h * (1 - a) * g.random() ** 0.4)) for a, t in ((g.random() ** 0.6, 6.28 * g.random()) for _ in range(n))]
    coins("floor-gold", heap(x + 1.12, y - 0.32, 0.42, 0.26, 260) + heap(x + 0.62, y + 0.86, 0.45, 0.22, 200) + [v + Vector((0, 0, 0.16)) for v in heap(x + 0.56, y - 0.40, 0.10, 0.05, 26)], M["gold"], seed="floor")
    jar = [(0, 0), (0.09, 0.0), (0.10, 0.02), (0.17, 0.16), (0.18, 0.26), (0.13, 0.38), (0.075, 0.43), (0.08, 0.50), (0.10, 0.53), (0.085, 0.53), (0.06, 0.48), (0, 0.44)]
    for jx, jy, k, m in ((x + 1.18, y + 0.32, 1.25, "gold"), (x + 0.30, y + 0.98, 1.0, "bronze"), (x - 0.42, y + 1.0, 1.3, "gold")):
        kit.lathe(T(jx, jy, 0), [(a * k, b * k) for a, b in jar], M[m], seg=32, name="jar")


def chest(M):
    """The dais and the lacquered chest on it: black outside with red bands and gold, red inside. Its lid's skin is made of
    flakes (shot_hall.py curls them up). Returns the empties: root, lid."""
    cx, cy, cz = CHEST
    ST.bx(cx, cy, 0.08, 1.36, 1.0, 0.16, M["pave"], bevel=0.02, name="floor-dais")
    e = bpy.data.objects.new("chest", None)
    kit._link(e, None)
    e.location = CHEST
    black, red = kit.mat("hl-lac-black", "#1C1A20", rough=0.22), kit.mat("hl-lac-red", "#A8261E", rough=0.25)
    b = lambda x, y, z, w, d, h, m, p=e, bevel=0.012, nm="chest": kit.box((x, z, -y), (w, h, d), m, parent=p, bevel=bevel, name=nm)
    for x in (-1, 1):  # four walls and a floor, open at the top
        b(x * (CW_ / 2 - 0.02), 0, CH_ / 2, 0.04, CD_, CH_, black)
        b(0, x * (CD_ / 2 - 0.02), CH_ / 2, CW_, 0.04, CH_, black)
        b(x * (CW_ / 2 - 0.045), 0, CH_ / 2, 0.012, CD_ - 0.08, CH_ - 0.04, red, bevel=0.0)
        b(0, x * (CD_ / 2 - 0.045), CH_ / 2, CW_ - 0.08, 0.012, CH_ - 0.04, red, bevel=0.0)
        for y in (-1, 1):
            b(x * (CW_ / 2 - 0.03), y * (CD_ / 2 - 0.03), 0.05, 0.09, 0.09, 0.12, M["gold"])
    b(0, 0, 0.03, CW_ - 0.04, CD_ - 0.04, 0.04, red)
    for z in (0.1, 0.33):
        b(0, -CD_ / 2 - 0.002, z, CW_ + 0.004, 0.01, 0.035, red, bevel=0.003)
    b(0, -CD_ / 2 - 0.006, 0.215, 0.13, 0.02, 0.15, M["gold"], bevel=0.02)
    for x in (-0.29, 0.29):
        kit.cyl(T(x, -CD_ / 2 - 0.004, 0.215), 0.062, 0.012, M["gold"], rot=(math.pi / 2, 0, 0), parent=e, seg=28, name="chest-disc", bevel=0.003)
    # what is in it: rolls of silk, a jade ring, a gold cup
    g = random.Random("silk")
    for k in range(6):
        x, z = -0.27 + 0.13 * k, 0.13 + 0.05 * (k % 2)
        kit.cyl(T(x, 0.02 * (k % 3 - 1), z + 0.09), 0.052, 0.36, M["silk"] if k % 3 else red, rot=(math.pi / 2, 0, 0), parent=e, seg=18, name="chest-silk", bevel=0.01)
    kit.lathe(T(0.3, -0.06, 0.2), [(0, 0), (0.05, 0.0), (0.02, 0.03), (0.02, 0.07), (0.06, 0.12), (0.062, 0.2), (0.055, 0.2), (0.05, 0.13), (0, 0.1)], M["gold"], seg=24, parent=e, name="chest-cup")
    coins("chest-gold", [Vector((0.80 * (g.random() - 0.5), 0.42 * (g.random() - 0.5), 0.29 + 0.09 * g.random())) for _ in range(190)], M["gold"], r=0.026, parent=e)
    lid = bpy.data.objects.new("chest-lid", None)
    kit._link(lid, e)
    lid.location = HINGE
    b(0, -CD_ / 2, 0.035, CW_ + 0.03, CD_ + 0.03, 0.07, black, p=lid, bevel=0.016, nm="lid")
    return dict(root=e, lid=lid, red=red, black=black)


def flakes(M, lid):
    """The skin of lacquer on the lid's inside: a red panel with gold clouds, broken along a crackle into flakes that lie
    flush until they are curled. Returns [(object, its middle in the lid's axes, r)]."""
    out = []
    nx, ny = 9, 6
    g = random.Random("crackle")
    W, D = CW_ - 0.05, CD_ - 0.05
    px = [[(-W / 2 + W * i / nx + (0.0 if i in (0, nx) else 0.034 * (g.random() - 0.5)), -CD_ / 2 - D / 2 + D * j / ny + (0.0 if j in (0, ny) else 0.034 * (g.random() - 0.5))) for i in range(nx + 1)] for j in range(ny + 1)]
    lac = bpy.data.materials.new("hl-flake")
    lac.use_nodes = True
    N, L = lac.node_tree.nodes, lac.node_tree.links
    bs = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    at = N.new("ShaderNodeAttribute"); at.attribute_name = "Col"
    L.new(at.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.42

    def paint(x, y):
        """The panel's picture: a gold border, and gold cloud scrolls on red."""
        u, v = x, y + CD_ / 2
        if abs(abs(u) - (W / 2 - 0.035)) < 0.007 or abs(abs(v) - (D / 2 - 0.035)) < 0.007:
            return "#E2AC48"
        for cx, cy, s in ((-0.25, 0.05, 1), (0.02, -0.07, -1), (0.27, 0.06, 1), (0.0, 0.13, 1), (-0.14, -0.14, -1), (0.2, -0.13, -1)):
            dx, dy = (u - cx) * s, v - cy
            r, a = math.hypot(dx, dy), math.atan2(dy, dx)
            if r < 0.085 and abs((r - 0.013 * (a + math.pi)) % 0.0817 - 0.012) < 0.0085:
                return "#E2AC48"
        return "#B02A20"
    for j in range(ny):
        for i in range(nx):
            c = [Vector((*px[j + b][i + a], 0)) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
            mid = sum(c, Vector()) / 4
            c = [mid + (q - mid) * 0.985 for q in c]
            bm = bmesh.new()
            col = bm.verts.layers.float_color.new("Col")
            n = 26
            V = []
            for q in range(n + 1):
                row = []
                for p in range(n + 1):
                    a, b = p / n, q / n
                    w = (c[0] * (1 - a) + c[1] * a) * (1 - b) + (c[3] * (1 - a) + c[2] * a) * b
                    v = bm.verts.new(w - mid)
                    v[col] = kit.hexc(paint(w.x, w.y))
                    row.append(v)
                V.append(row)
            for a, b in zip(V, V[1:]):
                for p in range(n):
                    bm.faces.new((a[p], b[p], b[p + 1], a[p + 1]))
            o = kit.mesh_obj(f"flake-{j}-{i}", bm, lac, parent=lid, smooth=True)
            o.location = (mid.x, mid.y, -0.003)
            o.shape_key_add(name="flat")
            sk = o.shape_key_add(name="curl")
            th, r0 = g.random() * 6.28, 0.022 + 0.012 * g.random()
            ax, sd = Vector((math.cos(th), math.sin(th), 0)), Vector((-math.sin(th), math.cos(th), 0))
            half = max(abs(v.co.dot(ax)) for v in o.data.vertices)
            for v, k in zip(o.data.vertices, sk.data):  # rolled round a line across it, its two ends up off the wood
                s = v.co.dot(ax)
                t = s / r0 * (0.55 + 0.45 * abs(s) / half)
                k.co = ax * (r0 * math.sin(t)) + sd * v.co.dot(sd) + Vector((0, 0, -r0 * (1 - math.cos(t)) - 0.002))
            sd_ = o.modifiers.new("thick", "SOLIDIFY")
            sd_.thickness, sd_.offset = 0.0016, 0
            out.append((o, Vector((mid.x, mid.y, 0)), math.hypot(mid.x, mid.y + CD_ / 2)))
    return out


def light():
    """Dark, cold and silver: light comes up off the mercury; warm lamps stand along the hall; the key is his flare."""
    kit.sky("#1A2836", "#101A26", "#080D14", strength=0.7)
    for y, x, e in ((9, 0, 260), (20, 0, 420), (33, 0, 500)):
        kit.light("AREA", T(x, y, HZ - 1.2), "#9FC0E0", e, size=(12, 7), aim=T(x, y, LOW), name="pearl-light", shadow=y == 9)
    kit.light("AREA", T(0.0, 3.2, LOW + 0.25), "#B8D2EE", 90, size=(7, 1.6), aim=T(0.0, 1.4, 2.0), name="mercury-up", shadow=False)  # off the sea, up onto the ledge
    kit.light("AREA", T(0, 15, 3.0), "#5C7CA8", 420, size=(16, 20), aim=T(0, 15.1, HZ), name="roof-glow", shadow=False)      # the beams, faintly: it is a roof, not a sky
    kit.light("AREA", T(0.5, 1.9, 0.5), "#8FB4D8", 170, size=(5, 0.5), aim=T(-0.6, -2.0, 2.0), name="wall-glow", shadow=False)  # the silver light on the wall behind him
    kit.light("POINT", T(-0.35, -2.05, 1.8), "#FFB48A", 42, size=0.5, name="flare-key", shadow=False)                          # his flare, thrown back at him off the wall
    kit.light("POINT", T(0.0, -4.6, 1.7), "#FF9A50", 90, size=0.3, name="corridor-glow", shadow=False)  # the way he came, warm behind him
    kit.haze(T(0, HY / 2 + 2, 3.4), (2 * HX, 13, HY - 4), "#7E98AE", 0.012, anis=0.2)


def build():
    M = materials()
    land(M); shell(M); ledge(M); isle(M)
    M["chest"] = chest(M); treasure(M)
    M["flakes"] = flakes(M, M["chest"]["lid"])
    M["lamps"] = [lamp(M, sx * 9.6, y, LOW, k=2.2, watts=260, name=f"lamp-hall{sx}{y}") for sx in (-1, 1) for y in (9, 21, 33)]
    M["lamps"] += [lamp(M, x, y, 0.0, watts=26, name=f"lamp-ledge{x}") for x, y in ((-1.32, 6.72), (1.32, 6.72))] + [lamp(M, sx * 2.6, HY - 2.2, LOW + 1.6, k=1.9, watts=200, name=f"lamp-far{sx}") for sx in (-1, 1)]
    light()
    return M


# ------------------------------------------------------------------ his shirt, over his nose
def shirt_mask(ch):
    """The front of his shirt, pulled up from the collar over his nose: a skin of cloth cast onto his neck and face, with
    folds. Its shape key "down" is the same cloth lying at the collar. Rides his head above and his chest below."""
    import cast_drake as D
    H = ch.H
    cast = D.caster(ch, ["torso", "neck", "head", "nose"])
    ax = ch.bone_pts("neck")[0].y
    zc, zt = ch.neck_z - 0.035 * H, ch.neck_z + 0.02 * H + 0.47 * (H - ch.neck_z - 0.02 * H)  # the collar; the bridge of his nose
    na, nz = 41, 13
    bm = bmesh.new()
    V, down = [], []
    for j in range(nz):
        t = j / (nz - 1)
        row = []
        for i in range(na):
            a = math.radians(-118 + 236 * i / (na - 1))       # round the front of him, from under one ear to the other
            top = zt - 0.05 * H * (abs(a) / math.radians(118)) ** 1.5  # lower at the sides
            z = zc + (top - zc) * t
            d = Vector((math.sin(a), -math.cos(a), 0))
            q = Vector((0, ax * (1 - t), z))
            h = cast(q + d * 0.5, -d)
            r = min((h[0] - q).dot(d) if h else 0.08, 0.128 + 0.02 * max(0.0, math.cos(a)))  # (at the shoulders it goes in under the shirt, it does not stand out over them)
            row.append([q, d, r, a, t])
        V.append(row)
    for i in range(na):  # taut from the nose down: under the widest point it falls straight, never cuts in more than a little
        m = 0.0
        for j in range(nz - 1, -1, -1):
            r = V[j][i][2]
            m = max(r, m - 0.0055)
            V[j][i][2] = m
    for _ in range(2):
        for j in range(nz):
            rs = [w[2] for w in V[j]]
            for i in range(1, na - 1):
                V[j][i][2] = max(rs[i], (rs[i - 1] + 2 * rs[i] + rs[i + 1]) / 4)
    grid = []
    for row in V:
        gr = []
        for q, d, r, a, t in row:
            fold = 0.0022 * math.sin(a * 9 + 5 * t) * math.sin(math.pi * t) ** 0.7 + 0.003 * math.sin(a * 4 - 9 * t) * (1 - t)
            gr.append(bm.verts.new(q + d * (r + 0.0075 + fold)))
            h = cast(Vector((0, ax, zc + 0.012 * H * t)) + d * 0.5, -d)
            down.append((h[0] + d * (0.004 + 0.006 * math.sin(math.pi * t))) if h else gr[-1].co.copy())
        grid.append(gr)
    for a, b in zip(grid, grid[1:]):
        for i in range(na - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.verts.ensure_lookup_table()
    o = C3._obj(ch.P("mask"), bm, C3.toon("dr-mask", D.SHIRT), sub=0, ink=0.006)
    o.shape_key_add(name="up")
    sk = o.shape_key_add(name="down")
    for k, v in zip(sk.data, down):
        k.co = v
    ch.rig.attach(o, "head")
    return o, sk
