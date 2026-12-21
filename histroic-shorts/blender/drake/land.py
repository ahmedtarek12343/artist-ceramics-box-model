# Outdoors in the Drake Short, in Blender axes and metres.
#   day    1974, dry yellow earth and a hot pale sky: the well (a shaft with a clay face in its wall, off at x = -60), the
#          pit with the army standing in its corridors, the fields, and the emperor's mound far behind them.
#   mound  the top of that mound at night: turned soil in the grass, a probe pushed into it, a meter with a dial.
import math, random
import bpy, bmesh
from mathutils import Matrix, Vector, noise
import kit
import street as ST
from tomb import T, prism, tube

GZ = 2.6                                     # the fields, over the floor of the pit
PIT = (-8.4, 8.4, -4.2, 15.2)                # x0, x1, y0, y1
WELL, WR, WTOP = Vector((-60.0, 0.0, 0.0)), 0.95, 5.0  # the shaft: its middle, how wide, where the ground is up there
FACE_Y = 0.93                                # how deep in the wall the soldier stands (his face comes out of it)
MOUND, MB, MT, MH = Vector((0.0, 330.0, GZ)), 78.0, 20.0, 58.0  # the middle of its foot, half as wide below and above, high
HOLE = Vector((-1.45, 250.6, 4.05))              # the hole he dug, in that earth
CUT_Y = 250.6                                # the bare earth at its foot, facing us


def materials():
    mt = kit.mat
    return dict(earth=mt("tb-earth-a", "#6E5A48", rough=0.97, noise=0.55, bump=1.2, scale=1.6),  # the tomb's own wall: the film melts from one into the other
                loess=mt("ld-loess", "#B98F58", rough=0.97, noise=0.45, bump=0.9, scale=1.4), dig=mt("ld-dig", "#9A7446", rough=0.97, noise=0.5, bump=1.2, scale=1.8),
                floor=mt("ld-floor", "#A98A62", rough=0.95, noise=0.4, bump=0.5, scale=2.2), clod=mt("ld-clod", "#8A653C", rough=0.97, noise=0.4, bump=0.9, scale=3.0),
                wood=mt("ld-wood", "#A87B4A", rough=0.75, noise=0.3, bump=0.3, scale=4.0), steel=mt("ld-steel", "#8E9298", rough=0.38, metal=0.85, noise=0.3, scale=5.0),
                basket=mt("ld-basket", "#C99A55", rough=0.9, noise=0.4, bump=0.8, scale=14.0), field=ST.painted("ld-field"), leaf=mt("ld-leaf", "#4E6B35", rough=0.95, noise=0.4, scale=2.0))


# ------------------------------------------------------------------ the well
def well(M):
    """The shaft from inside: rough spade-cut earth, a bank of it over the soldier's chest and round his head."""
    bm, na, nz = bmesh.new(), 96, 84
    V = []
    for j in range(nz + 1):
        z = -0.5 + (WTOP + 0.5) * j / nz
        row = []
        for i in range(na):
            th = 2 * math.pi * i / na
            d = math.atan2(math.sin(th - math.pi / 2), math.cos(th - math.pi / 2))  # from where he stands, round the wall
            r = WR + 0.07 * noise.noise(Vector((math.cos(th) * 2.2, math.sin(th) * 2.2, z * 2.0))) + 0.03 * noise.noise(Vector((math.cos(th) * 7, math.sin(th) * 7, z * 6)))
            near = math.exp(-(d / 0.42) ** 2)
            r -= 0.3 * near * max(0.0, min(1.0, (1.5 - z) / 0.22))                    # the bank over his chest
            r -= 0.05 * math.exp(-(d / 0.5) ** 2) * math.exp(-((z - 1.95) / 0.22) ** 2)  # and a brow of earth over him
            row.append(bm.verts.new(WELL + Vector((r * math.cos(th), r * math.sin(th), z))))
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(na):
            bm.faces.new((a[i], b[i], b[(i + 1) % na], a[(i + 1) % na]))
    o = ST.obj("ground-shaft", bm, M["dig"], smooth=True)
    bm = bmesh.new()  # the ground up there, a ring round the hole
    A = [bm.verts.new(WELL + Vector((WR * 1.02 * math.cos(t), WR * 1.02 * math.sin(t), WTOP))) for t in (2 * math.pi * i / 48 for i in range(48))]
    B_ = [bm.verts.new(WELL + Vector((14 * math.cos(t), 14 * math.sin(t), WTOP - 0.3))) for t in (2 * math.pi * i / 48 for i in range(48))]
    for i in range(48):
        bm.faces.new((A[i], A[(i + 1) % 48], B_[(i + 1) % 48], B_[i]))
    ST.obj("ground-welltop", bm, M["loess"])
    kit.light("SPOT", T(WELL.x - 0.25, WELL.y - 0.55, 7.0), "#FFE9C4", 2600, size=0.25, aim=T(WELL.x, WELL.y + 0.7, 1.7), spot=34, name="well-sun")
    kit.light("POINT", T(WELL.x + 0.3, WELL.y - 0.6, 2.4), "#CFE0F2", 9, size=0.5, name="well-sky", shadow=False)
    return o


def spade(M):
    """A steel blade with a worn edge on a long wooden shaft. Its origin is the middle of the edge."""
    e = bpy.data.objects.new("spade", None)
    kit._link(e, None)
    bm = bmesh.new()
    R = []
    for z, w in ((0.0, 0.06), (0.03, 0.095), (0.16, 0.105), (0.29, 0.1), (0.3, 0.03)):
        R.append([bm.verts.new((x * w, 0.03 * x * x - 0.02 * math.sin(z * 9), z)) for x in (-1, -0.6, -0.2, 0.2, 0.6, 1)])
    for a, b in zip(R, R[1:]):
        for i in range(5):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = kit.mesh_obj("spade-blade", bm, M["steel"], parent=e, smooth=True)
    sd = o.modifiers.new("thick", "SOLIDIFY")
    sd.thickness = 0.007
    tube("spade-socket", [(0, 0, 0.2, 0.017), (0, 0, 0.29, 0.024), (0, 0, 0.42, 0.024)], M["steel"], e)
    tube("spade-shaft", [(0, 0, 0.4, 0.02), (0, 0.004, 1.1, 0.021), (0, 0, 2.2, 0.02)], M["wood"], e)
    return e


# ------------------------------------------------------------------ the pit
def pit(M):
    """Three corridors of the pit between low banks of earth worn round at the top, open to the sky; the fields' edge round it."""
    import tomb
    x0, x1, y0, y1 = PIT
    ST.bx(0, (y0 + y1) / 2, -0.06, x1 - x0, y1 - y0, 0.12, M["floor"], bevel=0, name="floor-pit")
    for x in (-4.8, 0.0, 4.8):
        tomb.bricks({"brick": kit.mat("ld-brick", "#9C8A70", rough=0.9, noise=0.4, bump=0.4, scale=2.6)}, x - 1.5, x + 1.5, y0 + 0.6, y1)
    for k, x in enumerate((-7.2, -2.4, 2.4, 7.2)):  # a bank: a ridge of earth, its top uneven
        bm, rows = bmesh.new(), []
        for j in range(61):
            y = y0 + 1.6 + (y1 - y0 - 1.6) * j / 60
            h = 1.45 + 0.22 * noise.noise(Vector((k * 7.0, y * 0.45, 0))) + 0.08 * noise.noise(Vector((k * 3.0, y * 1.9, 1)))
            if j == 0:
                h *= 0.55
            rows.append([bm.verts.new((x + sx * w + 0.05 * noise.noise(Vector((x + sx, y * 1.3, z))), y, z * h)) for sx, w, z in ((-1, 0.92, 0), (-1, 0.88, 0.55), (-1, 0.74, 0.92), (-1, 0.3, 1.0), (1, 0.3, 1.02), (1, 0.74, 0.9), (1, 0.88, 0.5), (1, 0.92, 0))])
        for a, b in zip(rows, rows[1:]):
            for i in range(7):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1])
        ST.obj(f"bank-{k}", bm, M["loess"], smooth=True)
    # the ground it was dug into
    for cx, cy, w, d, nm in ((x0 - 30, 6, 60, 60, "l"), (x1 + 30, 6, 60, 60, "r"), (0, y1 + 10, x1 - x0, 20, "b"), (0, y0 - 14, x1 - x0, 28, "f")):
        ST.bx(cx, cy, GZ / 2 - 0.5, w, d, GZ + 1.0, M["loess"], bevel=0.06, name=f"ground-rim-{nm}")
    ST.stones("ground-spoil", 260, lambda i, R: Vector((x1 + 1.2 + 3.5 * R("x"), y0 + 20 * R("y"), GZ + 0.1 + 0.9 * R("z") * (1 - R("x")))), (0.1, 0.5), M["clod"], seed="spoil")
    ST.stones("floor-crumbs", 240, lambda i, R: Vector((x0 + (x1 - x0) * R("x"), y0 + 0.4 + 3.4 * R("y"), 0.03)), (0.03, 0.14), M["clod"], seed="crumbs")
    for k, (x, y, r) in enumerate(((2.15, -2.5, 0.27), (2.75, -2.1, 0.24), (-2.3, -2.2, 0.26))):  # baskets of earth
        kit.lathe(T(x, y, 0.0), [(r * 0.7, 0.0), (r * 0.98, 0.14), (r, 0.3), (r * 0.93, 0.31), (r * 0.9, 0.2), (0.01, 0.2)], M["basket"], seg=28, name=f"basket-{k}")
        ST.stones(f"basket-earth-{k}", 26, lambda i, R, x=x, y=y, r=r: Vector((x + r * 0.7 * (R("x") * 2 - 1) * 0.8, y + r * 0.7 * (R("y") * 2 - 1) * 0.8, 0.24 + 0.08 * R("z"))), (0.06, 0.16), M["clod"], seed=f"bk{k}")
    for sx in (-1, 1):  # a ladder up the side
        tube(f"ladder-rail{sx}", [(-6.1 + 0.2 * sx, 15.0, 0.0, 0.03), (-6.1 + 0.2 * sx, 15.35, 3.7, 0.028)], M["wood"])
    for k in range(9):
        z = 0.3 + 0.38 * k
        tube(f"ladder-rung{k}", [(-6.32, 15.0 + 0.0946 * z, z, 0.018), (-5.88, 15.0 + 0.0946 * z, z, 0.018)], M["wood"])


def fields(M):
    """The plain: strips of crops, paler and bluer as they go, a line of poplars, and the mound."""
    bm = bmesh.new()
    col = bm.verts.layers.float_color.new("Col")
    nx, ny = 90, 150
    V = []
    for j in range(ny + 1):
        y = 24 + 640 * (j / ny) ** 1.9
        far = min(1.0, (y - 24) / 420)
        row = []
        for i in range(nx + 1):
            x = (i / nx - 0.5) * (70 + 1.5 * y)
            v = bm.verts.new((x, y, GZ - 0.02 + 0.25 * noise.noise(Vector((x * 0.03, y * 0.03, 0)))))
            strip = math.floor(y / (9 + 0.06 * y) + 2 * noise.noise(Vector((x * 0.004, 0, 3))))
            g = random.Random(f"strip{strip}/{math.floor(x / (30 + 0.2 * y))}").random()
            c = ST.mixc(ST.mixc("#8F9A4C", "#C9A65C", g), ST.mixc("#5F7A3A", "#B59A5E", 1 - g), 0.5 + 0.5 * math.sin(strip * 2.4))
            v[col] = ST.mixc(c, "#A9B79C", 0.75 * far)
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ST.obj("ground-fields", bm, M["field"], smooth=True)
    g = random.Random("trees")
    pts = [(-52 + 7.4 * k + 3 * g.random(), 118 + 6 * g.random(), 5.5 + 3.0 * g.random()) for k in range(15)]
    bm = bmesh.new()
    for x, y, h in pts:  # poplars: tall and thin
        for q in bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0, matrix=Matrix.Translation((x, y, GZ + h * 0.55)) @ Matrix.Diagonal((h * 0.16, h * 0.16, h * 0.52, 1)))["verts"]:
            q.co += 0.35 * noise.noise(q.co * 1.1) * Vector((q.co.x - x, q.co.y - y, 0)).normalized()
    ST.obj("tree-poplars", bm, M["leaf"], smooth=True)


def in_mound(u, v):
    """The mound's surface over its foot (u, v from -1 to 1): a square hill, its flanks straight, its top flat, the corners worn."""
    r = max(abs(u), abs(v)) * 0.82 + 0.18 * math.hypot(u, v)
    t = max(0.0, min(1.0, (1 - r) / (1 - MT / MB)))
    return Vector((MOUND.x + u * MB, MOUND.y + v * MB, MOUND.z + MH * (t * t * (3 - 2 * t) * 0.35 + t * 0.65)))


def mound(M):
    bm, n = bmesh.new(), 130
    col = bm.verts.layers.float_color.new("Col")
    V = []
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            u, w = 2.1 * (i / n - 0.5), 2.1 * (j / n - 0.5)
            p = in_mound(u, w)
            p.z += 1.6 * noise.noise(p * 0.05) + 0.5 * noise.noise(p * 0.2)
            v = bm.verts.new(p)
            k = noise.noise(p * 0.06)
            v[col] = ST.mixc(ST.mixc("#7F8A45", "#A98F55", 0.5 + 0.9 * k), "#9FAE94", 0.2)
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ST.obj("ground-mound", bm, M["field"], smooth=True)
    g = random.Random("mtrees")
    bm = bmesh.new()
    for _ in range(430):  # low trees all over it
        u, w = 1.9 * (g.random() - 0.5), 1.9 * (g.random() - 0.5)
        if w > 0.3:
            continue
        p, r = in_mound(u, w), 1.0 + 1.1 * g.random()
        for q in bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(p + Vector((0, 0, r * 0.7))))["verts"]:
            q.co += 0.4 * noise.noise(q.co * 0.9) * (q.co - p).normalized()
    ST.obj("tree-mound", bm, kit.mat("ld-tree", "#4F6A3C", rough=0.95, noise=0.4, scale=0.4), smooth=True)
    ST.bx(MOUND.x, CUT_Y + 3, GZ + 1.5, 30, 6, 3.4, M["earth"], bevel=0.3, name="ground-cut")  # the bare earth at its foot
    # tonight there is a hole dug in it, and a red flare burning somewhere down inside: that is where he went
    at = Vector((HOLE.x, HOLE.y, HOLE.z))
    glow = bpy.data.materials.new("ld-hole")  # bright deep in the middle, gone at the edge
    glow.use_nodes = True
    N, L = glow.node_tree.nodes, glow.node_tree.links
    N.clear()
    tc, le, cr, em, out = (N.new(f"ShaderNode{k}") for k in ("TexCoord", "VectorMath", "ValToRGB", "Emission", "OutputMaterial"))
    le.operation = "LENGTH"
    L.new(tc.outputs["Object"], le.inputs[0]); L.new(le.outputs["Value"], cr.inputs["Fac"]); L.new(cr.outputs[0], em.inputs["Color"]); L.new(em.outputs[0], out.inputs["Surface"])
    M["glow"] = em.inputs["Strength"]
    e = cr.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.0, kit.hexc("#FFB070"), 0.33, kit.hexc("#140605")
    for q, col in ((0.06, "#F0642A"), (0.17, "#7A2210")):
        e.new(q).color = kit.hexc(col)
    kit.cyl(T(at.x, at.y - 0.02, at.z), 0.35, 0.05, glow, rot=(math.pi / 2, 0, 0), name="ground-hole", seg=26)
    kit.cyl(T(at.x + 0.1, at.y - 0.45, at.z - 0.33), 0.012, 0.9, M["hemp"] if "hemp" in M else kit.mat("ld-hemp", "#8C6A40", rough=0.9), rot=(math.pi / 2 - 0.25, 0, 0), name="ground-hole-rope", seg=8)  # his rope, over the edge and down
    ST.stones("ground-hole-rim", 70, lambda i, R: at + Vector((0.36 * math.cos(6.2832 * i / 70) * (0.95 + 0.2 * R("r")), -0.06, 0.36 * math.sin(6.2832 * i / 70) * (0.95 + 0.2 * R("s")))), (0.05, 0.12), M["clod"], seed="hole")
    M["hole"] = kit.light("POINT", T(at.x, at.y - 0.3, at.z - 0.05), "#FF6A2C", 0.0, size=0.2, name="hole-light", shadow=False)


# ------------------------------------------------------------------ skies
def night_over():
    """Put a night behind the sky, in every layer of it (kit.sky has a second one that holds the clouds): returns the
    socket that says how much night (0 day, 1 night), to be keyed."""
    nt = bpy.context.scene.world.node_tree
    N, L = nt.nodes, nt.links
    much = N.new("ShaderNodeValue")
    tc = next(n for n in N if n.type == "TEX_COORD")
    sep = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = kit.hexc("#2C3A60"), kit.hexc("#0A0F20")
    ramp.color_ramp.elements[1].position = 0.45
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    for bg in [n for n in N if n.type == "BACKGROUND"]:
        src = bg.inputs["Color"].links[0].from_socket
        mx = N.new("ShaderNodeMix"); mx.data_type = "RGBA"
        L.new(much.outputs[0], mx.inputs["Factor"])
        L.new(src, mx.inputs["A"]); L.new(ramp.outputs["Color"], mx.inputs["B"]); L.new(mx.outputs["Result"], bg.inputs["Color"])
    return much.outputs[0]


def heaven(name, dist=900.0):
    """The moon and the stars over the mound, as things of light far off (one empty holds them)."""
    e = bpy.data.objects.new(name, None)
    kit._link(e, None)
    kit.ball(T(-95, dist, 330), (26, 26, 26), kit.emissive("ld-moon", "#DCE4F6", 1.5), parent=e, name="moon")
    g, bm = random.Random("stars"), bmesh.new()
    for _ in range(150):
        a, h = (g.random() - 0.5) * 1.5, 0.1 + 0.8 * g.random()
        p = Vector((math.sin(a) * math.cos(h), math.cos(a) * math.cos(h), math.sin(h))) * dist
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0 + 1.1 * g.random() ** 3, matrix=Matrix.Translation(p))
    kit.mesh_obj("stars", bm, kit.emissive("ld-stars", "#C8D4F2", 1.6), parent=e)
    return e


def build_day():
    M = materials()
    well(M); pit(M); fields(M); mound(M)
    kit.sky("#E8D9B4", "#A9C6D8", "#5E94C4", strength=0.75, clouds=0.5, cloud_lit="#FFF6E2", cloud_dark="#B9C4CE")  # (the camera whips up through it: it needs something in it)
    M["sun"] = kit.sun((0.5, -0.62, -0.6), "#FFE3B0", 3.4, angle=1.0)
    M["moonlight"] = kit.sun((0.4, -0.7, -0.5), "#8FA8E0", 0.0, angle=1.0)
    M["night"], M["heaven"] = night_over(), heaven("heaven")
    return M


# ------------------------------------------------------------------ the top of the mound, at night
def dial(M, e):
    """The meter: a case with a big round dial lit from inside, a scale of ticks, its last third red, one needle. No words."""
    case = kit.mat("ld-case", "#C9892F", rough=0.5, noise=0.15, scale=4.0)
    dark = kit.mat("ld-dark", "#23262C", rough=0.5)
    kit.box(T(0, 0.09, 0.15), (0.36, 0.3, 0.18), case, parent=e, bevel=0.025, name="meter-case")
    kit.cyl(T(0, -0.006, 0.165), 0.118, 0.03, dark, rot=(math.pi / 2, 0, 0), parent=e, seg=48, name="meter-rim", bevel=0.006)
    kit.cyl(T(0, -0.022, 0.165), 0.104, 0.01, kit.emissive("ld-dialface", "#F2E3BC", 0.85), rot=(math.pi / 2, 0, 0), parent=e, seg=48, name="meter-face")
    at = lambda a, r: Vector((-math.cos(a) * r, -0.029, 0.14 + math.sin(a) * r))  # a from 0 (left, nothing) to pi (right, all of it)
    red, ink = kit.emissive("ld-red", "#D2301E", 0.9), kit.mat("ld-tick", "#1B1C20", rough=0.6)
    for k in range(9):
        a = math.radians(20 + 140 * k / 8)
        tube(f"meter-tick{k}", [(*at(a, 0.074), 0.0024), (*at(a, 0.09), 0.0024)], ink, e, seg=6)
    arc = [(*at(math.radians(113 + 47 * i / 10), 0.082), 0.0052) for i in range(11)]
    tube("meter-red", arc, red, e, seg=6)
    nd = bpy.data.objects.new("meter-needle", None)
    kit._link(nd, e)
    nd.location = (0, -0.034, 0.14)
    tube("meter-hand", [(0.012, 0, 0, 0.004), (-0.02, 0, 0, 0.0036), (-0.084, 0, 0, 0.0014)], red, nd, seg=6)  # points left at rest
    kit.cyl(T(0, -0.036, 0.14), 0.011, 0.012, dark, rot=(math.pi / 2, 0, 0), parent=e, seg=20, name="meter-hub")
    tube("meter-grip", [(-0.1, 0.09, 0.24, 0.011), (-0.09, 0.09, 0.29, 0.012), (0.09, 0.09, 0.29, 0.012), (0.1, 0.09, 0.24, 0.011)], dark, e)
    return nd


HOLE_M, HR = Vector((-0.55, 4.5)), 0.55       # where he dug his way in, on the top of the mound; and the ground beside it that will go too
CAVE, CR = Vector((-0.42, 3.72)), 0.52
SLABS = [((0.02, 1.66), 0.52, 0.52), ((-0.03, 1.02), 0.6, 0.5), ((0.04, 2.40), 0.58, 0.54), ((-0.62, 1.74), 0.5, 0.56), ((0.70, 2.02), 0.52, 0.6)]  # old paving in the grass; the first gives under his boot, where the tomb's own stone does


def turf(x, y):
    """The colour of the ground there: grass, or turned earth by the probe and round his hole."""
    d = min(math.hypot(x, y - 0.1), math.hypot(x - HOLE_M.x, y - HOLE_M.y) - 0.15) + 0.18 * noise.noise(Vector((x * 2.5, y * 2.5, 5)))
    return ST.mixc(ST.mixc("#5C4632", "#7A5E42", 0.5 + noise.noise(Vector((x * 6, y * 6, 0)))), ST.mixc("#4E6A3A", "#6E7E44", 0.5 + noise.noise(Vector((x, y, 0)))), (d - 0.75) / 0.12)


def build_mound():
    """The top, looked at from close by: grass, a patch of turned soil, the probe in it with its lead to the meter; the hole
    he went in by, and the old paving in front of it."""
    M = materials()
    bm, n = bmesh.new(), 120
    col = bm.verts.layers.float_color.new("Col")
    V = []
    level = lambda x, y: min(1.0, max(0.0, (math.hypot(x / 1.5, (y - 2.3) / 2.6) - 0.75) / 0.35))  # flat where he lands and stands
    hz = lambda x, y: -0.012 * 0 if level(x, y) == 0 else level(x, y) * hz0(x, y)
    hz0 = lambda x, y: -0.012 * (x * x + y * y) * (1 if math.hypot(x, y) < 9 else 1.6) + 0.05 * noise.noise(Vector((x * 0.7, y * 0.7, 0))) + 0.025 * noise.noise(Vector((x * 3, y * 3, 0)))
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            x, y = 30 * (i / n - 0.5) * abs(2 * i / n - 1) ** 0.7, 30 * (j / n - 0.5) * abs(2 * j / n - 1) ** 0.7
            v = bm.verts.new((x, y, hz(x, y) + (0.05 * noise.noise(Vector((x * 9, y * 9, 2))) if math.hypot(x, y - 0.1) < 0.8 else 0)))
            v[col] = turf(x, y)
            row.append(v)
        V.append(row)
    for a, b in zip(V, V[1:]):
        for i in range(n):
            m = Vector((a[i].co.x + b[i + 1].co.x, a[i].co.y + b[i + 1].co.y)) / 2
            if (m - HOLE_M).length > HR - 0.08 and (m - CAVE).length > CR - 0.08:
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ST.obj("ground-top", bm, M["field"], smooth=True)
    for k, (c_, r_) in enumerate(((HOLE_M, HR + 0.1), (CAVE, CR + 0.1))):  # the earth down inside
        kit.lathe(T(c_.x, c_.y, 0), [(r_, -0.02), (r_ * 1.02, -0.5), (r_ * 0.98, -1.2), (r_ * 1.05, -2.2), (r_, -3.6), (0.0, -3.6)], M["earth"], seg=36, name=f"ground-shaft{k}")
    bm = bmesh.new()  # the turf over the cave-in, until it goes
    col = bm.verts.layers.float_color.new("Col")
    hub, rows = bm.verts.new((0, 0, 0.012)), []
    for j in range(1, 7):
        rows.append([bm.verts.new(((CR + 0.12) * j / 6 * math.cos(t), (CR + 0.12) * j / 6 * math.sin(t), 0.012 - 0.03 * (j / 6) ** 4)) for t in (2 * math.pi * i / 28 for i in range(28))])
    rows.append([bm.verts.new((v.co.x * 0.86, v.co.y * 0.86, -0.22)) for v in rows[-1]])
    for v in bm.verts:
        v[col] = turf(CAVE.x + v.co.x, CAVE.y + v.co.y) if v.co.z > -0.1 else kit.hexc("#5C4632")
    for i in range(28):
        bm.faces.new((hub, rows[0][i], rows[0][(i + 1) % 28]))
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[i], b[i], b[(i + 1) % 28], a[(i + 1) % 28]))
    M["turf"] = ST.obj("ground-turf", bm, M["field"], smooth=True)
    M["turf"].location = (CAVE.x, CAVE.y, 0)
    ST.stones("ground-rim", 60, lambda i, R: Vector((HOLE_M.x + (HR + 0.08 + 0.3 * R("r")) * math.cos(6.283 * i / 60), HOLE_M.y + (HR + 0.08 + 0.3 * R("r")) * math.sin(6.283 * i / 60), 0.03)) if 6.283 * i / 60 < 3.6 or 6.283 * i / 60 > 5.5 else None, (0.05, 0.2), M["clod"], seed="rim")
    slab = kit.mat("tb-plate", "#A39A86", rough=0.85, noise=0.25, bump=0.3, scale=2.5)  # (the tomb's own stone)
    for k, ((x, y), w, d) in enumerate(SLABS):
        o = ST.bx(x, y, -0.035, w, d, 0.09, slab, yaw=0.0 if k == 0 else 0.12 * (-1) ** k, bevel=0.018, name="plate" if k == 0 else "floor-slab")
        if k == 0:
            M["plate"] = o
    ST.stones("ground-turned", 90, lambda i, R: Vector((1.3 * (R("x") - 0.5), 0.1 + 1.2 * (R("y") - 0.5), 0.01)) if math.hypot(R("x") - 0.5, R("y") - 0.5) < 0.5 else None, (0.03, 0.11), kit.mat("ld-soil", "#6E533A", rough=0.97, noise=0.4, bump=0.8, scale=5), seed="turned")
    g, bm = random.Random("grass"), bmesh.new()
    for _ in range(2600):  # blades, wide enough to be blades
        a, d = 6.28 * g.random(), 0.85 + 7.5 * g.random() ** 1.6
        x, y = math.cos(a) * d, 0.1 + math.sin(a) * d
        if any(abs(x - sx) < w / 2 + 0.1 and abs(y - sy) < dd / 2 + 0.1 for (sx, sy), w, dd in SLABS) or min((Vector((x, y)) - HOLE_M).length - HR, (Vector((x, y)) - CAVE).length - CR) < 0.22 or (abs(x) < 0.5 and 0.8 < y < 3.3):
            continue
        h, w, t, z = 0.1 + 0.16 * g.random(), 0.011 + 0.004 * d * 0.4, 6.28 * g.random(), hz(x, y)
        q, lean = Vector((math.cos(t), math.sin(t), 0)), Vector((0.08 * (g.random() - 0.3), 0.08 * (g.random() - 0.5), 0))
        A = [bm.verts.new(Vector((x, y, z)) + v) for v in (-q * w, q * w, q * w * 0.7 + lean * 0.5 + Vector((0, 0, h * 0.6)), -q * w * 0.7 + lean * 0.5 + Vector((0, 0, h * 0.6)))]
        tip = bm.verts.new(Vector((x, y, z)) + lean * 1.4 + Vector((0, 0, h)))
        bm.faces.new(A); bm.faces.new((A[3], A[2], tip))
    ST.obj("grass-top", bm, kit.mat("ld-grass", "#5F8040", rough=0.9))
    # the probe and its lead
    pr = M["probe"] = bpy.data.objects.new("probe", None)
    kit._link(pr, None)
    tube("probe-rod", [(-0.2, 0.12, -0.05, 0.002), (-0.2, 0.12, 0.0, 0.016), (-0.2, 0.12, 1.9, 0.016)], M["steel"], pr)
    for z in (0.62, 0.74, 0.86):
        tube("probe-band", [(-0.2, 0.12, z, 0.024), (-0.2, 0.12, z + 0.05, 0.024)], kit.mat("ld-grip", "#B8322A", rough=0.6), pr)
    tube("probe-lead", [(-0.2, 0.1, 0.25, 0.008), (-0.12, 0.02, 0.12, 0.008), (-0.02, 0.02, 0.05, 0.008), (0.1, 0.12, 0.05, 0.008), (0.2, 0.3, 0.1, 0.008)], kit.mat("ld-dark2", "#2B2E36", rough=0.6))
    e = bpy.data.objects.new("meter", None)
    kit._link(e, None)
    e.location, e.rotation_euler = (0.24, 0.08, 0.015), (math.radians(-14), 0, math.radians(-12))
    M["needle"], M["meter"] = dial(M, e), e
    kit.light("POINT", T(0.2, -0.18, 0.3), "#FFD9A0", 2.2, size=0.08, name="meter-glow", shadow=False)
    # the plain far below, a few lights in it
    bm = bmesh.new()
    ring = [bm.verts.new((math.cos(t) * 900, math.sin(t) * 900, -46)) for t in (2 * math.pi * i / 40 for i in range(40))]
    bm.faces.new(ring)
    ST.obj("ground-plain", bm, kit.mat("ld-plain", "#2E3B3A", rough=1.0))
    g, bm = random.Random("lamps"), bmesh.new()
    for _ in range(70):
        a, d = (g.random() - 0.5) * 1.6, 240 + 560 * g.random()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.7 + 0.0016 * d, matrix=Matrix.Translation((math.sin(a) * d, math.cos(a) * d, -44)))
    ST.obj("far-lamps", bm, kit.emissive("ld-lamps", "#FFC27A", 1.6))
    kit.sky("#33456E", "#18223F", "#0A0F20", strength=0.9)
    kit.sun((0.55, -0.6, -0.35), "#9DB4EC", 2.6, angle=1.0)
    heaven("heaven").location.z = -60
    return M
