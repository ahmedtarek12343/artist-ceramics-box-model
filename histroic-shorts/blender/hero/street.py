"""The last street of the city and the first lawns behind it, for the 3D hero. He travels along -Y: the towers stand from y = 70 to y = 0, then there is nothing higher than a roof."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector
rng = np.random.default_rng(11)
def lin(h): h = h.lstrip("#"); return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)
MT = {}
def mat(name, c, ro=0.7, em=0.0, metal=0.0, noise=0.0, scale=3.0):
    if name in MT: return MT[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = lin(c); b.inputs["Roughness"].default_value = ro; b.inputs["Metallic"].default_value = metal
    if em: b.inputs["Emission Color"].default_value = lin(c); b.inputs["Emission Strength"].default_value = em
    if noise:  # no wall is one flat colour: big soft stains
        g, n, k = t.nodes.new("ShaderNodeNewGeometry"), t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeHueSaturation"); n.inputs["Scale"].default_value = scale; t.links.new(g.outputs["Position"], n.inputs["Vector"]); r = t.nodes.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = 1 - noise; r.inputs["To Max"].default_value = 1 + noise; t.links.new(n.outputs[0], r.inputs["Value"]); k.inputs["Color"].default_value = lin(c); t.links.new(r.outputs[0], k.inputs["Value"]); t.links.new(k.outputs[0], b.inputs["Base Color"])
    MT[name] = m; return m
CUBE = np.array([(x, y, z) for z in (-.5, .5) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]); QUAD = np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
class Boxes:  # many boxes in one mesh, each with its material
    def __init__(s, name): s.name, s.c, s.d, s.m, s.mats = name, [], [], [], []
    def add(s, c, d, m):
        if m not in s.mats: s.mats.append(m)
        s.c.append(c); s.d.append(d); s.m.append(s.mats.index(m))
    def done(s, bevel=0.0):
        n = len(s.c); V = (CUBE[None] * np.array(s.d, float)[:, None] + np.array(s.c, float)[:, None]).reshape(-1, 3); F = (QUAD[None] + 8 * np.arange(n)[:, None, None]).reshape(-1, 4); me = bpy.data.meshes.new(s.name); me.from_pydata(V.tolist(), [], F.tolist())
        for m in s.mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", np.repeat(s.m, 6).astype(np.int32)); o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o)
        if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
        return o
def tower(side, y0, y1, h, x0, wall, trim, style):  # a house front along the street: real windows with frames, sills, piers, a cornice, things on its roof
    B = Boxes("tower"); w, t_ = mat("w" + wall, wall, 0.85, noise=0.16, scale=0.35), mat("t" + trim, trim, 0.7); gl, gd, lit = mat("glass", "#35618C", 0.06, metal=0.55), mat("glass2", "#1E3550", 0.08, metal=0.5), mat("lit", "#FFD88A", 0.4, 0.55); dep = 14.0; cx, cy = side * (x0 + dep / 2), (y0 + y1) / 2; B.add((cx, cy, h / 2), (dep, y1 - y0, h), w); fh = 3.5; X = side * x0; s = -side
    nf = int((h - 5.2) // fh); ny = max(2, int((y1 - y0) // 2.6)); py = (y1 - y0) / ny; nx = 4; px = dep / nx
    B.add((X + s * 0.18, cy, 4.9), (0.36, y1 - y0 + 0.3, 0.45), t_); B.add((X + s * 0.22, cy, h + 0.1), (0.9, y1 - y0 + 0.7, 0.55), t_); B.add((X + s * 0.10, cy, h - 0.55), (0.5, y1 - y0 + 0.35, 0.3), t_)
    for k in range(ny):  # the shops down on the street
        yy = y0 + (k + .5) * py; B.add((X + s * 0.02, yy, 2.1), (0.12, py * 0.78, 3.2), gl if k % 2 else gd); B.add((X + s * 0.75, yy, 3.95), (1.5, py * 0.9, 0.12), mat("aw%d" % (k % 3), ("#F2EFE6", "#2F7F6B", "#E0A03A")[k % 3], 0.8))
    for f in range(nf):
        z = 5.2 + (f + .5) * fh
        def win(c, along, d_):  # along: the axis the wall runs on
            big = 0.72 if style else 0.56; W, H = (py if along == 1 else px) * big, fh * (0.66 if style else 0.60); out = np.array(d_, float); g = lit if rng.random() < 0.07 else gl if rng.random() < 0.7 else gd
            dim = lambda a, b, hh: (b, a, hh) if along == 1 else (a, b, hh); at = lambda o_, l_, v_: tuple(np.array(c) + out * o_ + (np.array((0, l_, v_)) if along == 1 else np.array((l_, 0, v_))))
            B.add(at(0.02, 0, 0), dim(W, 0.06, H), g); B.add(at(0.09, 0, -H / 2 - 0.08), dim(W + 0.3, 0.34, 0.16), t_); B.add(at(0.07, 0, H / 2 + 0.09), dim(W + 0.24, 0.22, 0.2), t_)
            for q in (-1, 1): B.add(at(0.05, q * (W / 2 + 0.05), 0), dim(0.12, 0.16, H), t_)
            B.add(at(0.045, 0, 0), dim(0.07, 0.1, H), t_); B.add(at(0.045, 0, H * 0.14), dim(W, 0.1, 0.07), t_)
            if not style and rng.random() < 0.10: B.add(at(0.35, 0, -H / 2 + 0.28), dim(0.75, 0.6, 0.5), mat("ac", "#B9BDC2", 0.5))
        for k in range(ny): win((X, y0 + (k + .5) * py, z), 1, (s, 0, 0))
        for k in range(nx): win((X + side * (k + .5) * px, y0, z), 0, (0, -1, 0))  # its end, seen when he looks back
        if style: B.add((X + s * 0.06, cy, z + fh / 2), (0.2, y1 - y0 + 0.1, 0.22), t_)
    for k in range(ny + 1):
        if style or k in (0, ny): B.add((X + s * 0.10, np.clip(y0 + k * py, y0 + 0.2, y1 - 0.2), h / 2 + 2.4), (0.28, 0.4, h - 4.8), t_)
    for _ in range(3): a = rng.uniform(1.0, 2.6); B.add((X + side * rng.uniform(2.5, 10), rng.uniform(y0 + 2, y1 - 2), h + a / 2), (a * 1.4, a, a), mat("roofbox", "#8C8F95", 0.6))
    B.done(0.012); return
def house(x, y, wall, roof, turn):  # low, one floor: the reason he has a problem
    B = Boxes("house"); w, t_ = mat("h" + wall, wall, 0.85), mat("white", "#FBF8F0", 0.6); B.add((x, y, 1.5), (9, 7, 3.0), w)
    for sx in (-1, 1):
        for k in (-2.9, 0.1, 2.9): B.add((x + sx * 4.5, y + k * 0.8, 1.6), (0.1, 1.4, 1.3), mat("glass", "", 0)); [B.add((x + sx * 4.52, y + k * 0.8 + a, 1.6 + b), (0.14, c, d), t_) for a, b, c, d in ((0, .72, 1.6, .14), (0, -.72, 1.6, .14), (.75, 0, .12, 1.5), (-.75, 0, .12, 1.5), (0, 0, .08, 1.4))]
    for sy in (-1, 1):
        for k in (-3.0, 3.0): B.add((x + k, y + sy * 3.5, 1.6), (1.6, 0.1, 1.3), mat("glass", "", 0)); B.add((x + k, y + sy * 3.52, 2.33), (1.9, .14, .14), t_); B.add((x + k, y + sy * 3.52, .88), (1.9, .2, .14), t_)
        B.add((x, y + sy * 3.5, 1.15), (1.1, 0.14, 2.2), mat("door" + roof, "#2C8C8A", 0.5))
    B.add((x + 2.4, y + 1, 4.6), (0.7, 0.7, 2.0), mat("chim", "#B5654A", 0.9)); B.done(0.02); bm = bmesh.new()
    vs = [bm.verts.new((x + a, y + b, c)) for a, b, c in ((-5, -4, 2.95), (5, -4, 2.95), (5, 4, 2.95), (-5, 4, 2.95), (-3, 0, 5.0), (3, 0, 5.0))]
    for f in ((0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)): bm.faces.new([vs[i] for i in f])
    me = bpy.data.meshes.new("roof"); bm.to_mesh(me); bm.free(); me.materials.append(mat("r" + roof, roof, 0.85, noise=0.12, scale=2)); o = bpy.data.objects.new("roof", me); bpy.context.scene.collection.objects.link(o); b = o.modifiers.new("b", "BEVEL"); b.width = 0.06; b.segments = 2
def ball(name, c, r, m, seed=0, sub=4, rough=0.22):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); q = np.random.default_rng(seed); dirs = q.normal(size=(26, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    for v in bm.verts: d = np.array(v.co) / r; k = 1 - rough + rough * max(0, (dirs @ d).max()) ** 6 * 1.9; v.co = v.co * k + Vector(c)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); me.shade_smooth(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def tree(x, y, h, i):
    B = Boxes("trunk"); B.add((x, y, h * 0.3), (0.22, 0.22, h * 0.6), mat("bark", "#7A5337", 0.9)); B.done(0.05); g = mat("leaf%d" % (i % 3), ("#4E9A3C", "#6DB53A", "#3F8A45")[i % 3], 0.85, noise=0.2, scale=1.5)
    for k, (a, b, c, r) in enumerate(((0, 0, 0.75, 0.30), (0.20, 0.08, 0.60, 0.22), (-0.19, -0.05, 0.62, 0.23), (0.02, -0.2, 0.58, 0.2))): ball("leaf", (x + a * h, y + b * h, c * h), r * h, g, i * 7 + k, 3)
def car(x, y, c, way):
    B = Boxes("car"); m = mat("car" + c, c, 0.25, metal=0.1); B.add((x, y, 0.62), (1.8, 4.2, 0.62), m); B.add((x, y + 0.2 * way, 1.18), (1.55, 2.2, 0.55), mat("glass2", "", 0)); B.add((x, y + 0.2 * way, 1.5), (1.45, 1.9, 0.12), m)
    for a in (-.85, .85):
        for b in (-1.3, 1.3): B.add((x + a, y + b, 0.33), (0.25, 0.66, 0.66), mat("tyre", "#1E1F24", 0.9))
    for a in (-.6, .6): B.add((x + a, y - 2.1, 0.7), (0.4, 0.06, 0.18), mat("lampw", "#FFF3CF", 0.3, 0.8)); B.add((x + a, y + 2.1, 0.7), (0.4, 0.06, 0.18), mat("lampr", "#D8302A", 0.3, 0.5))
    B.done(0.10)
def build():
    sc = bpy.context.scene; walls = [("#CDB88E", "#F3EBD8", 0), ("#E2D6BC", "#FAF5E8", 1), ("#7F95A5", "#DCE6E8", 0), ("#5F7F8C", "#DCE6E8", 1), ("#B9AE9C", "#F2ECE0", 0), ("#A9A39A", "#EFEAE0", 1)]   # no red and no strong blue on a wall: those are his
    for side, rows in ((1, ((0, 12, 31), (12.4, 26, 42), (26.4, 37, 29), (37.4, 52, 47), (52.4, 72, 36), (72.4, 88, 33), (88.4, 104, 46), (104.4, 122, 30), (122.4, 150, 40))), (-1, ((0, 14, 38), (14.4, 25, 27), (25.4, 41, 45), (41.4, 53, 33), (53.4, 72, 41), (72.4, 90, 44), (90.4, 103, 31), (103.4, 124, 38), (124.4, 150, 28)))):
        for i, (a, b, h) in enumerate(rows): c = walls[(i * 2 + (side < 0) * 3 + (i > 2)) % 6]; tower(side, a, b, h, 8.0, *c)
    G = Boxes("ground"); asp, pav, lawn, wh = mat("asphalt", "#565B66", 0.9, noise=0.12, scale=0.8), mat("pave", "#C2BCB0", 0.85, noise=0.08, scale=1.2), mat("lawn", "#5FA33A", 0.95, noise=0.18, scale=0.25), mat("paint", "#EFEDE4", 0.7)
    G.add((0, -95, -0.1), (11, 500, 0.2), asp); [G.add((s * 6.75, -95, 0.0), (2.5, 500, 0.24), pav) for s in (-1, 1)]; [G.add((s * 68, -172, -0.06), (120, 342, 0.2), lawn) for s in (-1, 1)]; [G.add((s * 60, 77, -0.1), (104, 156, 0.2), asp) for s in (-1, 1)]
    G.add((0, 0, -0.4), (5000, 5000, 0.2), mat("farland", "#9DBF8E", 1.0)); far = mat("far", "#8FA8C8", 0.95)  # the land to the horizon, and the rest of the town as pale blocks in the haze
    for k in range(40): a, b = (rng.uniform(-150, 150), rng.uniform(175, 300)) if k < 18 else (rng.choice((-1, 1)) * rng.uniform(34, 150), rng.uniform(12, 170)); h = rng.uniform(26, 95 if k < 18 else 62); G.add((a, b, h / 2), (rng.uniform(14, 26), rng.uniform(14, 26), h), far)
    for k in range(135): G.add((0, 150 - k * 3.6, 0.005), (0.18, 1.8, 0.02), wh)
    for k in range(8): G.add((-4.2 + k * 1.2, -2.6, 0.006), (0.6, 3.0, 0.02), wh)
    G.done(); F = Boxes("fence"); hw = [("#F6D27A", "#C9523A"), ("#9CC7E8", "#5B6B85"), ("#F2A98A", "#8C4A3B"), ("#CFE3B4", "#B5654A"), ("#F4EBD8", "#4C7A8C")]; n = 0
    for row, y in enumerate(np.arange(-16, -335, -15.5)):
        for s in (-1, 1):
            for col, x in enumerate((17, 34, 52, 72)): house(s * x, y + rng.uniform(-1, 1), *hw[(row * 2 + col + (s > 0)) % 5], 0)if col < 2 or row % 2 == 0 else tree(s * x, y, rng.uniform(4, 6), n)
            tree(s * (9.6 + rng.uniform(0, 1)), y + 7.6, rng.uniform(3.6, 5.2), n); n += 1; tree(s * (25.5), y + rng.uniform(-3, 3), rng.uniform(4, 6.5), n + 50)
            if row < 5:
                for k in range(26): F.add((s * 9.0, y - 5 + k * 0.4, 0.55), (0.06, 0.2, 0.9), wh)
                for z in (0.35, 0.75): F.add((s * 9.05, y, z), (0.05, 10.4, 0.1), wh)
    F.done(0.01)
    for x, y, c, w in ((-2.7, 30, "#E8B93A", -1), (2.7, 18, "#D8D9DC", 1), (-2.7, 8, "#3C73B8", -1), (2.7, 44, "#C23B30", 1), (-2.7, 52, "#3A3F48", -1), (2.7, -24, "#E07B39", 1), (-2.7, -46, "#7FB2C9", -1)): car(x, y, c, w)
    w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes["Background"]; tc, sx, rp = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeSeparateXYZ"), t.nodes.new("ShaderNodeValToRGB"); t.links.new(tc.outputs["Generated"], sx.inputs[0]); t.links.new(sx.outputs[2], rp.inputs[0]); t.links.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.85
    e = rp.color_ramp.elements; e[0].position, e[0].color, e[1].position, e[1].color = 0.0, lin("#FFE3C2"), 0.55, lin("#3F86D0"); m = e.new(0.14); m.color = lin("#A9D3F0")
    for i, (x, y, z, r) in enumerate(((-60, -190, 62, 20), (-32, -200, 54, 14), (75, -210, 78, 24), (100, -190, 66, 15), (10, -230, 105, 16), (40, 190, 90, 20))):  # a few fat clouds
        for k in range(5): o = ball("cloud", (x + (k - 2) * r * 0.75, y + rng.uniform(-4, 4), z + rng.uniform(-.1, .25) * r), r * (0.9 - 0.2 * abs(k - 2)), mat("cloud", "#FFFFFF", 1.0, 0.45), i * 9 + k, 4, 0.18); o.visible_shadow = False
    s = bpy.data.lights.new("sun", "SUN"); s.energy = 4.6; s.angle = 0.02; s.color = (1.0, 0.86, 0.68); so = bpy.data.objects.new("sun", s); so.rotation_euler = (math.radians(52), 0, math.radians(-38)); sc.collection.objects.link(so); return so
