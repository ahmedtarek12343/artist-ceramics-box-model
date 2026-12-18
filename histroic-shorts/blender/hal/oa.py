# Oa: the plaza of the Central Power Battery (a lantern as tall as a tower), the Guardians' citadel behind it, a dark
# green-black sky full of stars. Palette: emerald light on pale stone, black-green metal. build() is called by the look
# test and by the shots. Positions are three.js axes (y up, +z toward the camera), metres, like every kit set.
import math
import bmesh, bpy
import kit
import cast3d

GLOW = "#52FF8C"
BAT = (0.0, 0.0, -9.0)  # where the battery stands


def _torus(at, R, r, m, name, n=28):
    """A ring standing upright, facing the camera (a bezel, a handle)."""
    return kit.lathe(at, [(R + r * math.cos(a), r * math.sin(a)) for a in (2 * math.pi * i / n for i in range(n + 1))], m, seg=48, name=name, rot=(math.pi / 2, 0, 0))


def _stars(n=260, R=180.0):
    bm = bmesh.new()
    for i in range(n):
        az, el = kit.rnd(f"st-a{i}") * 2 * math.pi, math.radians(6 + 80 * kit.rnd(f"st-e{i}") ** 1.3)
        p = (R * math.cos(el) * math.cos(az), R * math.cos(el) * math.sin(az), R * math.sin(el))
        from mathutils import Matrix
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.5 + 1.1 * kit.rnd(f"st-s{i}") ** 3, matrix=Matrix.Translation(p))
    o = kit.mesh_obj("stars", bm, kit.emissive("oa-star", "#E8FFF2", 9.0))
    o.visible_shadow = False
    return o


def _windows(name, base, glow, k, rows=1.6, cols=14):
    """Stone with lit windows in it: a grid round the shaft (object space, z up), some of them dark."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    g = cast3d._G(nt)
    N, L = g.N, g.L
    bs = N["Principled BSDF"]
    bs.inputs["Base Color"].default_value = kit.hexc(base)
    bs.inputs["Roughness"].default_value = 0.7
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    u = g.math("MULTIPLY", g.math("ARCTAN2", sep.outputs[0], sep.outputs[1]), cols / (2 * math.pi))
    v = g.math("MULTIPLY", sep.outputs[2], rows)
    cell = N.new("ShaderNodeCombineXYZ")
    L.new(g.math("FLOOR", u), cell.inputs[0])
    L.new(g.math("FLOOR", v), cell.inputs[1])
    wn = N.new("ShaderNodeTexWhiteNoise")
    wn.noise_dimensions = "2D"
    L.new(cell.outputs[0], wn.inputs["Vector"])
    fu = g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", u), 0.5))
    fv = g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", v), 0.5))
    win = g.math("MULTIPLY", g.math("SUBTRACT", 1.0, g.step(fu, 0.2, 0.02)), g.math("SUBTRACT", 1.0, g.step(fv, 0.3, 0.02)))
    win = g.math("MULTIPLY", win, g.step(wn.outputs["Value"], 0.68, 0.01))
    bs.inputs["Emission Color"].default_value = kit.hexc(glow)
    L.new(g.math("MULTIPLY", win, k), bs.inputs["Emission Strength"])
    return m


def _lens_mat():
    """The battery's window: green fire seen through glass. Deep at the rim, bright at the heart, slow tongues of it
    turning. Emission.Strength is how full it is (the shot keys it); the Tint node is its colour (the shot keys that)."""
    m = bpy.data.materials.new("oa-glow")
    m.use_nodes = True
    nt = m.node_tree
    g = cast3d._G(nt)
    N, L = g.N, g.L
    N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    x, z = sep.outputs[0], sep.outputs[2]
    r = g.math("DIVIDE", g.math("SQRT", g.math("ADD", g.math("MULTIPLY", x, x), g.math("MULTIPLY", z, z))), 1.75)  # 0 at the heart, 1 at the rim (a unit ball, scaled)
    nz = N.new("ShaderNodeTexNoise")
    nz.noise_dimensions = "4D"
    nz.inputs["Scale"].default_value = 2.6
    nz.inputs["Detail"].default_value = 3.0
    nz.inputs["Distortion"].default_value = 1.4
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    d = nz.inputs["W"].driver_add("default_value")
    d.driver.expression = "frame/55"
    core = g.math("SUBTRACT", 1.0, g.math("MULTIPLY", r, 0.95), clamp_=True)
    fire = g.math("ADD", g.math("MULTIPLY", core, core), g.math("MULTIPLY", g.math("SUBTRACT", nz.outputs["Fac"], 0.45), 0.9), clamp_=True)
    ramp = N.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = 0.0, (0.1, 0.1, 0.1, 1)
    cr.elements[1].position, cr.elements[1].color = 1.0, (1.9, 1.9, 1.9, 1)
    cr.elements.new(0.45).color = (0.6, 0.6, 0.6, 1)
    L.new(fire, ramp.inputs[0])
    tint = N.new("ShaderNodeRGB")
    tint.name = "Tint"
    tint.outputs[0].default_value = kit.hexc("#12C24E")
    mul = N.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs[0].default_value = 1.0
    L.new(ramp.outputs[0], mul.inputs[6])
    L.new(tint.outputs[0], mul.inputs[7])
    e = N.new("ShaderNodeEmission")
    e.inputs["Strength"].default_value = 1.25
    L.new(mul.outputs[2], e.inputs["Color"])
    L.new(e.outputs[0], N["Material Output"].inputs["Surface"])
    return m


def _tower(x, z, h, r, stone, glow, i):
    kit.cyl((x, 0.25, z), r * 1.5, 3.5, stone, seg=20, name=f"tower{i}-base", bevel=0.08)
    kit.cyl((x, 2.0 + h / 2, z), r, h, stone, seg=20, r2=r * 0.68, name=f"tower{i}")
    for t in (0.38, 0.66):  # lit galleries, set into the shaft
        kit.cyl((x, 2.0 + h * t, z), r * (1 - 0.32 * t) + 0.05, 0.28, glow, seg=20, name=f"tower{i}-band")
    for t in (0.3, 0.8):
        kit.cyl((x, 2.0 + h * t, z), r * (1 - 0.32 * t) + 0.35, 0.5, stone, seg=20, name=f"tower{i}-ring", bevel=0.06)
    kit.ball((x, 2.0 + h, z), (r * 0.82, r * 0.95, r * 0.82), stone, name=f"tower{i}-dome")
    kit.cyl((x, 2.0 + h + r * 1.6, z), 0.14, r * 2.2, stone, seg=8, r2=0.02, name=f"tower{i}-spire")
    for k in range(4):  # buttresses down the foot of it
        a = math.pi / 4 + k * math.pi / 2
        kit.box((x + r * 1.25 * math.sin(a), 2.0 + h * 0.12, z + r * 1.25 * math.cos(a)), (r * 0.3, h * 0.26, r * 0.9), stone, rot=(0, a, 0), bevel=0.05, name=f"tower{i}-fin")


def build(L=None):
    """L: numbers to try for the light (the look test hands them in)."""
    L = L or {}
    bx, _, bz = BAT
    stone = kit.mat("oa-stone", "#7C6C7A", rough=0.3, noise=0.22, bump=0.12, scale=1.2)  # dark and polished: the floor catches the window and the lamps
    stone_d = kit.mat("oa-stone-d", "#3A3048", rough=0.35, noise=0.2, bump=0.15, scale=1.5)
    far = kit.mat("oa-far", "#1A2430", rough=0.8, noise=0.25, scale=0.3)
    metal = kit.mat("oa-metal", "#1C1E30", rough=0.34, metal=0.7, noise=0.12, scale=2.0)  # near black: a machine with a window of fire in it, not a green wall behind green men
    metal_d = kit.mat("oa-metal-d", "#0C0C18", rough=0.36, metal=0.6)
    brass = kit.mat("oa-brass", "#C09A48", rough=0.32, metal=0.9, noise=0.1, scale=4.0)
    glow, glow_s = _lens_mat(), kit.emissive("oa-glow-s", "#FFAE42", 1.3)  # v7: the city's own light is warm amber against a blue night and plum stone; green is ONLY the ring's and the battery's
    lit = _windows("oa-lit", "#2A3040", "#FFB25A", 2.0)
    planet = kit.mat("oa-planet", "#3A6E78", rough=0.9, noise=0.4, scale=0.02)
    # the ground: far rock, then the plaza with rings set into it
    kit.cyl((0, -1.2, -20), 260, 0.4, far, seg=64, name="rock")
    kit.cyl((bx, -0.5, bz + 5), 36, 1.0, stone, seg=96, name="plaza", bevel=0.06)
    for r, m, h in ((6.6, glow_s, 0.03), (10.5, stone_d, 0.025), (12.2, stone_d, 0.025), (15.0, glow_s, 0.03), (21.0, stone_d, 0.025), (27.0, stone_d, 0.025)):
        kit.lathe((bx, 0, bz), [(r - 0.14, 0.0), (r - 0.14, h), (r + 0.14, h), (r + 0.14, 0.0)], m, seg=96, name="inlay")
    for k in range(24):  # spokes of darker stone out from the battery, short ones between the long
        a = 2 * math.pi * k / 24
        ln, mid = (13.0, 13.5) if k % 2 == 0 else (4.4, 12.8)
        kit.box((bx + mid * math.sin(a), 0.006, bz + mid * math.cos(a)), (0.24, 0.02, ln), stone_d, rot=(0, a, 0), bevel=0.004, name="spoke")
    # the battery: a lantern as tall as a tower, on two steps. Ribbed, banded, finned; a round window of green fire
    kit.cyl((bx, 0.25, bz), 5.2, 0.5, stone_d, seg=64, name="step1", bevel=0.05)
    kit.cyl((bx, 0.7, bz), 4.2, 0.42, stone_d, seg=64, name="step2", bevel=0.05)
    for r, y in ((5.215, 0.25), (4.215, 0.7)):  # a line of light in the riser of each step
        kit.lathe((bx, y, bz), [(r - 0.03, -0.05), (r, -0.05), (r, 0.05), (r - 0.03, 0.05)], glow_s, seg=96, name="inlay-riser")
    kit.lathe((bx, 0.9, bz), [(0.0, 0.0), (3.0, 0.0), (3.25, 0.25), (3.25, 0.9), (2.9, 1.05), (2.9, 1.35), (2.5, 1.6), (2.5, 5.9), (2.9, 6.15), (2.9, 6.45), (3.25, 6.6), (3.25, 7.3), (2.6, 7.7),
                                 (2.2, 8.0), (2.2, 8.3), (1.3, 8.7), (1.0, 9.1), (0.0, 9.1)], metal, seg=64, name="battery")
    for y in (0.55, 1.2, 2.0, 5.5, 6.95, 8.15):  # bands round the body
        r = 3.31 if y in (0.55, 6.95) else 2.96 if y == 1.2 else 2.26 if y == 8.15 else 2.56
        kit.cyl((bx, 0.9 + y, bz), r, 0.14, metal_d, seg=64, name="band")
    for k in range(7):  # fins down its sides and back (none across the window)
        a = math.radians(60 + 40 * k)
        sx_, cz_ = math.sin(a), math.cos(a)
        kit.box((bx + 2.75 * sx_, 0.9 + 3.75, bz + 2.75 * cz_), (0.34, 4.5, 0.8), metal_d, rot=(0, a, 0), bevel=0.06, name="fin")
        kit.box((bx + 2.62 * math.sin(a + 0.35), 0.9 + 3.75, bz + 2.62 * math.cos(a + 0.35)), (0.12, 3.9, 0.3), glow_s, rot=(0, a + 0.35, 0), bevel=0.02, name="slit")
    ly = 0.9 + 3.75
    kit.ball((bx, ly, bz + 2.3), (1.75, 1.75, 0.55), glow, name="lens")
    _torus((bx, ly, bz + 2.5), 1.86, 0.2, metal_d, "bezel")
    _torus((bx, ly, bz + 2.42), 2.16, 0.09, brass, "bezel2")
    for k in range(12):  # bolts round the window's frame
        a = 2 * math.pi * (k + 0.5) / 12
        kit.cyl((bx + 2.16 * math.sin(a), ly + 2.16 * math.cos(a), bz + 2.5), 0.085, 0.16, brass, rot=(math.pi / 2, 0, 0), seg=8, name="bolt", bevel=0.01)
    _torus((bx, 0.9 + 9.1 + 1.15, bz), 1.3, 0.2, metal_d, "handle")
    kit.light("POINT", (bx, ly, bz + 3.6), "#1FE070", 2600, size=1.7, name="battery-light")
    # markers round the battery: a ring of short obelisks with a light in the head of each
    for k in range(12):
        a = 2 * math.pi * (k + 0.5) / 12
        x, z = bx + 8.4 * math.sin(a), bz + 8.4 * math.cos(a)
        kit.box((x, 0.2, z), (0.9, 0.4, 0.9), stone_d, rot=(0, a, 0), bevel=0.04, name="ob-base")
        kit.box((x, 1.5, z), (0.5, 2.2, 0.5), stone, rot=(0, a, 0), bevel=0.05, name="ob")
        kit.box((x, 1.5, z), (0.2, 1.6, 0.52), stone_d, rot=(0, a, 0), bevel=0.02, name="ob-groove")
        kit.box((x, 2.72, z), (0.36, 0.24, 0.36), glow_s, rot=(0, a, 0), bevel=0.03, name="ob-lamp")
        kit.box((x, 2.92, z), (0.56, 0.16, 0.56), stone_d, rot=(0, a, 0), bevel=0.04, name="ob-cap")
        if abs(x - bx) < 8.5 and z > bz:
            kit.light("POINT", (x, 2.72, z), "#FFB060", 90, size=0.2, name="ob-light", shadow=False)
    # a colonnade round the plaza: tall columns, a lit ring under each capital, a beam from head to head
    NC, RC = 20, 19.0
    for k in range(NC):
        a = 2 * math.pi * (k + 0.5) / NC
        x, z = bx + RC * math.sin(a), bz + RC * math.cos(a)
        kit.box((x, 0.5, z), (2.2, 1.0, 2.2), stone_d, rot=(0, a, 0), bevel=0.08, name="col-base")
        kit.cyl((x, 1.2, z), 0.95, 0.4, stone, seg=20, name="col-foot", bevel=0.06)
        kit.cyl((x, 6.4, z), 0.72, 10.0, stone, seg=20, r2=0.58, name="col")
        kit.cyl((x, 10.9, z), 0.66, 0.3, glow_s, seg=20, name="col-light")
        kit.cyl((x, 11.5, z), 1.0, 0.9, stone_d, seg=20, r2=1.25, name="col-cap", bevel=0.05)
        a2 = a + math.pi / NC
        kit.box((bx + RC * math.cos(math.pi / NC) * math.sin(a2), 12.5, bz + RC * math.cos(math.pi / NC) * math.cos(a2)), (2 * RC * math.sin(math.pi / NC) + 1.2, 1.1, 1.7), stone_d, rot=(0, a2, 0), bevel=0.08, name="col-beam")
    # the citadel: towers behind and to the sides with lit windows, bridges between them, mountains beyond
    T = ((-16, -30, 30, 2.6), (-7, -40, 46, 3.2), (9, -42, 38, 3.0), (18, -31, 27, 2.4), (-27, -20, 21, 2.2), (28, -18, 23, 2.2), (1, -56, 60, 4.2), (-36, -44, 36, 3.0), (36, -46, 41, 3.0), (-48, -26, 26, 2.6), (50, -24, 30, 2.6),
         (-60, -6, 24, 2.6), (62, -4, 28, 2.8), (-44, 8, 18, 2.2), (46, 10, 20, 2.2))
    for i, (x, z, h, r) in enumerate(T):
        _tower(x, z, h, r, lit, glow_s, i)
    for i, j, t in ((0, 1, 0.5), (2, 3, 0.55), (1, 6, 0.6), (2, 6, 0.6), (7, 9, 0.5), (8, 10, 0.5)):  # bridges
        (xa, za, ha, _), (xb, zb, hb, _) = T[i], T[j]
        y = 2.0 + min(ha, hb) * t
        ln = math.hypot(xb - xa, zb - za)
        kit.box(((xa + xb) / 2, y, (za + zb) / 2), (0.9, 0.7, ln), stone_d, rot=(0, math.atan2(xb - xa, zb - za), 0), bevel=0.06, name=f"bridge{i}")
    for i, (x, z, h, r) in enumerate(((-70, -120, 34, 60), (20, -140, 46, 70), (95, -110, 30, 55), (-130, -80, 26, 50), (140, -70, 28, 50))):
        kit.cyl((x, -1.0 + h / 2, z), r, h, far, seg=10, r2=r * 0.12, name=f"peak{i}")
    # the sky: black-green space, stars, a ringed world low behind the citadel and a small moon
    kit.sky("#2A3C7C", "#0E1440", "#03040E", strength=0.45)
    _stars()
    kit.ball((-64, 52, -150), (26, 26, 26), planet, name="stars-planet")
    kit.lathe((-64, 52, -150), [(32, -0.2), (44, -0.2), (44, 0.2), (32, 0.2)], kit.mat("oa-ringdust", "#8AA8A0", rough=0.9), seg=64, name="stars-ring", rot=(math.radians(18), 0, math.radians(24)))
    kit.ball((58, 74, -160), (7, 7, 7), kit.mat("oa-moon", "#9AA6A8", rough=0.9, noise=0.4, scale=0.06), name="stars-moon")
    # the light, for depth: a pale warm key low from the side (a lit side and a dark side on every body, long shadows
    # over the floor), a little cold fill, the battery's own green from behind them, and air you can see it in
    kit.sun(L.get("key", (-0.85, -0.5, -0.2)), "#FFE8D0", L.get("keyk", 3.4), angle=1.5)
    kit.sun((0.7, -0.35, 0.3), "#5E7ED8", L.get("fill", 0.3), angle=6.0, shadow=False)  # fill: it casts no second shadow
    kit.light("SPOT", (-5.0, 6.5, -7.6), "#BFE0FF", L.get("rim", 2600), size=1.2, aim=(0.3, 1.1, -2.9), spot=60, name="plaza-rim", shadow=False)  # from behind them, high: an edge of light round every body, a sheen on the floor toward us
    for sx_ in (-1, 1):  # two lamps at its foot, so the battery stands out of the dark
        kit.light("SPOT", (bx + sx_ * 5.6, 0.6, bz + 4.6), "#9CE8C0", L.get("up", 900), size=0.8, aim=(bx + sx_ * 0.8, 7.0, bz), spot=70, name="battery-up", shadow=False)
    kit.haze((bx, 13, bz), (110, 28, 110), L.get("hazec", "#2A5A78"), L.get("haze", 0.006), anis=0.6)
