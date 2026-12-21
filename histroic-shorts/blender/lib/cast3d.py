# The 3D cast (December 2026, the owner: "make the characters 3d with blender, maintain their simple look ... more
# actions, walking"). Simple toon characters: flat colour in a few bands, an ink outline, drawn faces on round heads.
# Each is rigged: IK legs with planted feet, every arm joint, fingers that curl, fan, point and grip, a jaw where there
# is a mouth to open. Shots pose them from Python frame by frame (baked keys), so easing, anticipation, overshoot and
# follow-through are ours and every frame is deterministic.
#
# Space: Blender, z up, a character faces -Y in its own frame (toward a camera that stands at -Y). Character left = +X.
import bpy, bmesh, math
from mathutils.bvhtree import BVHTree
from mathutils import Matrix, Quaternion, Vector
import kit
from kit import hexc

INK = "#141018"
XW = Vector((1, 0, 0))


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


# ------------------------------------------------------------------ materials
_MATS = {}


def _ink():
    m = bpy.data.materials.get("c3d-ink")
    if m is None:
        m = bpy.data.materials.new("c3d-ink")
        m.use_nodes = True
        N = m.node_tree.nodes
        N.remove(N["Principled BSDF"])
        e = N.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = hexc(INK)
        m.node_tree.links.new(e.outputs[0], N["Material Output"].inputs["Surface"])
        m.use_backface_culling = True
    return m


def flat(color, name=None):
    """An unlit colour for drawn face parts (eyes, brows, mouths): exactly the colour, whatever the light."""
    key = ("flat", color)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new(name or f"c3d-flat-{color}")
    m.use_nodes = True
    N = m.node_tree.nodes
    N.remove(N["Principled BSDF"])
    e = N.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = hexc(color)
    m.node_tree.links.new(e.outputs[0], N["Material Output"].inputs["Surface"])
    _MATS[key] = m
    return m


class _G:
    """A tiny node-graph helper."""

    def __init__(self, nt):
        self.nt, self.N, self.L = nt, nt.nodes, nt.links

    def math(self, op, a, b=None, clamp_=False):
        n = self.N.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp_
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                self.L.new(v, n.inputs[i])
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.N.new("ShaderNodeMix")
        n.data_type = "RGBA"
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, tuple):
                sock.default_value = v
            else:
                self.L.new(v, sock)
        return n.outputs[2]

    def step(self, x, edge, soft=0.004):
        # smooth 0..1 above edge
        return self.math("MULTIPLY", self.math("SUBTRACT", x, edge - soft), 1.0 / (2 * soft), clamp_=True)


SHEEN = None  # (strength, roughness, the part names it is on): a soft band of highlight where a light glances off a suit, so it looks made of something
RAMP = None  # [(position 0..1, (r, g, b)), ...]: a film's own light-to-shade ramp in place of the banded one below
RIM = None  # (colour, the world direction its light comes from, strength): a lit edge on every toon body in the scene


def toon(name, base, shade=None, side=None, below=None, above=None, front=None, web=None, band=None, coat=None, beard=None):
    """A toon colour: the light (with its shadows) read as a few flat bands, tinted a little by the light's colour.
    side=(colour, k): another colour where the surface faces sideways (Spider-Man's blue panels).
    below=(colour, z) / above=(colour, z): another colour under / over a height in the part's rest space (boots, gloves).
    front=(colour, z0, slope, z1): a V on the front from z0 up to z1 (Morbius' bare chest), slope = rise per unit x.
    web=(cx, cz, spokes, step, colour): ink web lines round a centre seen from the front (Spider-Man).
    band=(colour, z0, z1): a stripe between two heights (a belt).
    beard=(colour, z0, slope, lip_w, lip0, lip1): stubble on a head below a line rising toward the ears (z0 + |x| slope),
    on the front and sides only, and on a patch over the upper lip (|x| < lip_w, lip0 < z < lip1)."""
    key = (name, base, shade, side, below, above, front, web, band, coat, beard, RIM, SHEEN, str(RAMP))
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new("c3d-" + name)
    m.use_nodes = True
    nt = m.node_tree
    g = _G(nt)
    N, L = g.N, g.L
    N.remove(N["Principled BSDF"])
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs[0])
    nrm = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Normal"], nrm.inputs[0])
    x, y, z = sep.outputs[0], sep.outputs[1], sep.outputs[2]
    col = hexc(base)
    colS = None
    if side:
        f = g.step(g.math("ABSOLUTE", nrm.outputs[0]), side[1], 0.03)
        colS = g.mix(f, col, hexc(side[0]))
    cur = colS if colS is not None else col
    if web:
        cx, cz, spokes, stepz, wc = web
        dx = g.math("SUBTRACT", x, cx)
        dz = g.math("SUBTRACT", z, cz)
        ang = g.math("ARCTAN2", dx, dz)
        # spokes: thin where frac(angle * n / 2pi) is near 0
        a = g.math("FRACT", g.math("MULTIPLY", ang, spokes / (2 * math.pi)))
        a = g.math("ABSOLUTE", g.math("SUBTRACT", a, 0.5))
        spoke = g.step(a, 0.46, 0.012)
        r = g.math("SQRT", g.math("ADD", g.math("MULTIPLY", dx, dx), g.math("MULTIPLY", dz, dz)))
        rr = g.math("FRACT", g.math("DIVIDE", r, stepz))
        rr = g.math("ABSOLUTE", g.math("SUBTRACT", rr, 0.5))
        ring = g.step(rr, 0.44, 0.02)
        lines = g.math("MAXIMUM", spoke, ring)
        if colS is not None:  # web only on the red, not the side panels
            lines = g.math("MULTIPLY", lines, g.math("SUBTRACT", 1.0, g.step(g.math("ABSOLUTE", nrm.outputs[0]), side[1], 0.03)))
        cur = g.mix(lines, cur, hexc(wc))
    if band:
        f = g.math("MULTIPLY", g.step(z, band[1], 0.004), g.math("SUBTRACT", 1.0, g.step(z, band[2], 0.004)))
        cur = g.mix(f, cur, hexc(band[0]))
    if below:
        f = g.math("SUBTRACT", 1.0, g.step(z, below[1], 0.006))
        cur = g.mix(f, cur, hexc(below[0]))
    if above:
        f = g.step(z, above[1], 0.006)
        cur = g.mix(f, cur, hexc(above[0]))
    if coat:
        # coat=(colour, k, z_top): the colour wherever the surface does not face the front, below z_top
        f = g.step(nrm.outputs[1], -coat[1], 0.05)
        if len(coat) > 2:
            f = g.math("MULTIPLY", f, g.math("SUBTRACT", 1.0, g.step(z, coat[2], 0.01)))
        cur = g.mix(f, cur, hexc(coat[0]))
    if front:
        fc, z0, slope, z1 = front
        v = g.math("SUBTRACT", g.math("SUBTRACT", z, z0), g.math("MULTIPLY", g.math("ABSOLUTE", x), slope))
        f = g.math("MULTIPLY", g.step(v, 0.0, 0.006), g.math("SUBTRACT", 1.0, g.step(z, z1, 0.006)))
        f = g.math("MULTIPLY", f, g.step(g.math("MULTIPLY", nrm.outputs[1], -1.0), 0.15, 0.05))
        cur = g.mix(f, cur, hexc(fc))
    if beard:
        bc, z0, sl, lw, l0, l1 = beard
        ax = g.math("ABSOLUTE", x)
        f = g.step(g.math("SUBTRACT", g.math("ADD", z0, g.math("MULTIPLY", ax, sl)), z), 0.0, 0.008)
        f = g.math("MULTIPLY", f, g.math("SUBTRACT", 1.0, g.step(nrm.outputs[1], 0.25, 0.08)))
        lip = g.math("MULTIPLY", g.step(g.math("SUBTRACT", lw, ax), 0.0, 0.003), g.math("MULTIPLY", g.step(z, l0, 0.003), g.math("SUBTRACT", 1.0, g.step(z, l1, 0.003))))
        cur = g.mix(g.math("MAXIMUM", f, lip), cur, hexc(bc))  # the jaw, and a patch over the upper lip
    # light -> bands
    d = N.new("ShaderNodeBsdfDiffuse")
    d.inputs["Color"].default_value = (1, 1, 1, 1)
    s2r = N.new("ShaderNodeShaderToRGB")
    L.new(d.outputs[0], s2r.inputs[0])
    bw = N.new("ShaderNodeRGBToBW")
    L.new(s2r.outputs["Color"], bw.inputs[0])
    lum = bw.outputs[0]
    tone = g.math("DIVIDE", lum, g.math("ADD", lum, 0.3))  # 0..1 whatever the light's strength
    ramp = N.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    cr.elements[0].position, cr.elements[0].color = 0.0, (0.42, 0.42, 0.46, 1)
    cr.elements[1].position, cr.elements[1].color = 0.3, (0.6, 0.6, 0.64, 1)
    for p, v in ((0.36, 0.92), (0.72, 1.0), (0.8, 1.14)):
        e = cr.elements.new(p)
        e.color = (v, v, v, 1)
    if RAMP:
        while len(cr.elements) > len(RAMP):
            cr.elements.remove(cr.elements[-1])
        for e, (p, v) in zip(cr.elements, RAMP):
            e.position, e.color = p, (*v, 1)
    L.new(tone, ramp.inputs[0])
    # the light's hue, half strength, so a dusk key warms him without changing his colours
    hue = N.new("ShaderNodeVectorMath")
    hue.operation = "DIVIDE"
    L.new(s2r.outputs["Color"], hue.inputs[0])
    cmb = N.new("ShaderNodeCombineXYZ")
    mx = g.math("MAXIMUM", lum, 0.001)
    for i in range(3):
        L.new(mx, cmb.inputs[i])
    L.new(cmb.outputs[0], hue.inputs[1])
    tint = g.mix(0.25, (1, 1, 1, 1), hue.outputs[0])
    shaded = N.new("ShaderNodeMix")
    shaded.data_type = "RGBA"
    shaded.blend_type = "MULTIPLY"
    shaded.inputs[0].default_value = 1.0
    if isinstance(cur, tuple):
        shaded.inputs[6].default_value = cur
    else:
        L.new(cur, shaded.inputs[6])
    L.new(ramp.outputs[0], shaded.inputs[7])
    tinted = N.new("ShaderNodeMix")
    tinted.data_type = "RGBA"
    tinted.blend_type = "MULTIPLY"
    tinted.inputs[0].default_value = 1.0
    L.new(shaded.outputs[2], tinted.inputs[6])
    L.new(tint, tinted.inputs[7])
    out = tinted.outputs[2]
    if RIM:  # an edge of light where the surface turns away from us and toward the light behind it
        lw = N.new("ShaderNodeLayerWeight")
        lw.inputs["Blend"].default_value = 0.5
        geo = N.new("ShaderNodeNewGeometry")
        dn = N.new("ShaderNodeVectorMath")
        dn.operation = "DOT_PRODUCT"
        L.new(geo.outputs["Normal"], dn.inputs[0])
        dn.inputs[1].default_value = Vector(RIM[1]).normalized()
        r = g.math("MULTIPLY", g.step(lw.outputs["Facing"], 0.6, 0.05), g.step(dn.outputs["Value"], 0.1, 0.12))
        add = N.new("ShaderNodeMix")
        add.data_type, add.blend_type = "RGBA", "ADD"
        L.new(g.math("MULTIPLY", r, RIM[2]), add.inputs[0])
        L.new(out, add.inputs[6])
        add.inputs[7].default_value = hexc(RIM[0])
        out = add.outputs[2]
    if SHEEN and name.rsplit("-", 1)[-1] in SHEEN[2]:
        gl = N.new("ShaderNodeBsdfGlossy")
        gl.inputs["Color"].default_value, gl.inputs["Roughness"].default_value = (1, 1, 1, 1), SHEEN[1]
        g2 = N.new("ShaderNodeShaderToRGB")
        L.new(gl.outputs[0], g2.inputs[0])
        b2 = N.new("ShaderNodeRGBToBW")
        L.new(g2.outputs["Color"], b2.inputs[0])
        hi = N.new("ShaderNodeMix")
        hi.data_type, hi.blend_type = "RGBA", "ADD"
        L.new(g.math("MULTIPLY", g.step(b2.outputs[0], 0.55, 0.25), SHEEN[0]), hi.inputs[0])
        L.new(out, hi.inputs[6])
        hi.inputs[7].default_value = (1, 1, 1, 1)  # (plain white: the light's own colour is as bright as the lamp, and a ring's flare burned the chest out)
        out = hi.outputs[2]
    em = N.new("ShaderNodeEmission")
    L.new(out, em.inputs["Color"])
    L.new(em.outputs[0], N["Material Output"].inputs["Surface"])
    _MATS[key] = m
    return m


# ------------------------------------------------------------------ geometry
def _obj(name, bm, m, sub=1, smooth=True, ink=0.011):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    kit._link(o, None)
    if sub:
        sd = o.modifiers.new("sub", "SUBSURF")
        sd.levels = sd.render_levels = sub
    if ink:
        me.materials.append(_ink())
        md = o.modifiers.new("ink", "SOLIDIFY")
        md.thickness = ink
        md.offset = 1.0
        md.use_flip_normals = True
        md.use_rim = False
        md.material_offset = 1
        md.material_offset_rim = 1
    return o


def loft(name, rings, m, sub=1, ink=0.011, caps=True):
    """Rings of points (same count each) joined into a skin, closed at both ends."""
    bm = bmesh.new()
    R = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for a, b in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if caps == "band":  # each ring is a thin band (outer points, then inner ones back): close its two ends only,
        h = n // 2       # never a lid over the hollow (Morbius' collar had one and his head went through it)
        for rr, flip in ((R[0], True), (R[-1], False)):
            for i in range(h - 1):
                q = (rr[i], rr[i + 1], rr[n - 2 - i], rr[n - 1 - i])
                bm.faces.new(q[::-1] if flip else q)
    elif caps:
        for rr, flip in ((R[0], True), (R[-1], False)):
            c = bm.verts.new(sum((v.co for v in rr), Vector()) / n)
            for i in range(n):
                bm.faces.new((rr[(i + 1) % n], rr[i], c) if flip else (rr[i], rr[(i + 1) % n], c))
    return _obj(name, bm, m, sub=sub, ink=ink)


def _frame(w):
    w = w.normalized()
    u = w.orthogonal().normalized()
    return w, u, w.cross(u)


def limb(name, a, b, r0, r1, m, belly=0.0, n=12, squash=1.0, ink=0.01, sub=1):
    """A rounded tube from a to b (radius r0 to r1), a muscle bulge, both ends domed: no gaps at the joints."""
    a, b = Vector(a), Vector(b)
    w, u, v = _frame(b - a)
    if abs(w.z) > 0.7:  # keep the flat side (squash) facing front for upright limbs
        u = XW.copy()
        v = w.cross(u).normalized()
        u = v.cross(w).normalized()
    Lh = (b - a).length
    rings = []

    def ring(c, r):
        return [c + u * (r * math.cos(t)) + v * (r * squash * math.sin(t)) for t in (2 * math.pi * i / n for i in range(n))]

    for ph in (70, 45, 20):
        p = math.radians(ph)
        rings.append(ring(a - w * (r0 * math.sin(p)), r0 * math.cos(p)))
    for k in range(6):
        t = k / 5
        rings.append(ring(a + (b - a) * t, lerp(r0, r1, t) + belly * math.sin(math.pi * min(1, t * 1.2)) ** 1.5))
    for ph in (20, 45, 70):
        p = math.radians(ph)
        rings.append(ring(b + w * (r1 * math.sin(p)), r1 * math.cos(p)))
    return loft(name, rings, m, sub=sub, ink=ink)


def blob(name, secs, m, n=16, sub=2, ink=0.012):
    """A body of stacked horizontal ellipses: secs = [(z, rx, ry, y_offset), ...] bottom to top, domed ends."""
    rings = []
    for z, rx, ry, yo in secs:
        rings.append([Vector((rx * math.cos(t), yo + ry * math.sin(t), z)) for t in (2 * math.pi * i / n for i in range(n))])
    return loft(name, rings, m, sub=sub, ink=ink)


def offset2d(pts, w):
    """Grow a closed 2D polygon outward by w (for a drawn shape's ink rim)."""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    sgn = 1 if area > 0 else -1
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1 = (p1 - p0).normalized()
        e2 = (p2 - p1).normalized()
        n1 = Vector((e1.y, -e1.x)) * sgn
        n2 = Vector((e2.y, -e2.x)) * sgn
        nm = (n1 + n2)
        nm = nm.normalized() if nm.length > 1e-6 else n1
        k = 1 / max(0.35, nm.dot(n1))
        q = p1 + nm * w * k
        out.append((q.x, q.y))
    return out


def stroke2d(pts, w0, w1=None):
    """A thick open line as a polygon (brows, mouth lines), tapering from w0 to w1."""
    w1 = w0 if w1 is None else w1
    P = [Vector(p) for p in pts]
    L, R = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        nrm = Vector((-d.y, d.x))
        w = lerp(w0, w1, i / max(1, len(P) - 1)) / 2
        L.append(p + nrm * w)
        R.append(p - nrm * w)
    return [(q.x, q.y) for q in L + R[::-1]]


def ellipse2d(cx, cy, rx, ry, n=20, rot=0.0):
    c, s = math.cos(rot), math.sin(rot)
    return [(cx + rx * math.cos(t) * c - ry * math.sin(t) * s, cy + rx * math.cos(t) * s + ry * math.sin(t) * c) for t in (2 * math.pi * i / n for i in range(n))]


_SURF = {}


def _surface(target):
    """A ray-cast tree of a part as it stands now (with its modifiers), and the world-to-part matrix."""
    if target.name not in _SURF:
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        _SURF[target.name] = (BVHTree.FromObject(target, dg), target.matrix_world.inverted())
    return _SURF[target.name]


def decal(name, pts, color, target, at, scale, off, parent, rim=0.0, rim_color=INK, sub=2):
    """A drawn shape laid on a surface: a flat polygon in the face plane (x right, y up, `scale` units each), held on
    `target` by a shrinkwrap `off` above it; a rim draws its ink outline underneath."""
    objs = []
    for k, (P, col, o2) in enumerate(((offset2d(pts, rim), rim_color, off * 0.5), (pts, color, off)) if rim > 0 else ((pts, color, off),)):
        bm = bmesh.new()
        vs = [bm.verts.new((at[0] + x * scale, at[1], at[2] + y * scale)) for x, y in P]
        bm.faces.new(vs)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        if sub:
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
        # cut away whatever would miss the surface (past the edge of the part): left alone it hangs in the air where
        # it was drawn, a floating black bar seen from the side
        tree, tinv = _surface(target)
        miss = [v for v in bm.verts if not any(tree.ray_cast(tinv @ v.co, tinv.to_3x3() @ Vector((0, d, 0))) [0] for d in (1, -1))]
        if miss:
            bmesh.ops.delete(bm, geom=miss, context="VERTS")
        me = bpy.data.meshes.new(f"{name}{k}")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(flat(col))
        o = bpy.data.objects.new(f"{name}{k}", me)
        kit._link(o, None)
        sw = o.modifiers.new("wrap", "SHRINKWRAP")
        sw.target = target
        sw.wrap_method = "PROJECT"
        sw.use_project_y = True
        sw.use_negative_direction = True
        sw.use_positive_direction = True
        sw.offset = o2
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
        for a in ("visible_shadow",):
            kit.tryset(o, a, False)
        objs.append(o)
    return objs


# ------------------------------------------------------------------ the rig
class Rig:
    def __init__(self, name):
        self.name = name
        ad = bpy.data.armatures.new(name)
        self.ob = bpy.data.objects.new(name, ad)
        kit._link(self.ob, None)
        self.bones = {}  # name -> (head, tail, parent)
        self.parts = []

    def bone(self, n, head, tail, parent=None):
        self.bones[n] = (Vector(head), Vector(tail), parent)
        return n

    def build(self):
        ob = self.ob
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        eb = ob.data.edit_bones
        for n, (h, t, p) in self.bones.items():
            b = eb.new(n)
            b.head, b.tail = h, t
            d = (t - h).normalized()
            b.align_roll(XW.cross(d) if abs(d.x) < 0.9 else Vector((0, 0, 1)))
            b.use_deform = n.startswith(("hips", "skirt"))  # only skinned cloth bends; every other part rides a bone
        for n, (h, t, p) in self.bones.items():
            if p:
                eb[n].parent = eb[p]
                eb[n].use_connect = False
        bpy.ops.object.mode_set(mode="OBJECT")
        for pb in ob.pose.bones:
            pb.rotation_mode = "XYZ"

    def attach(self, o, bone):
        """Parent a part (built in rest space) to a bone without moving it."""
        b = self.ob.data.bones[bone]
        mw = o.matrix_basis.copy() if o.parent is None else o.matrix_world.copy()
        o.parent = self.ob
        o.parent_type = "BONE"
        o.parent_bone = bone
        o.matrix_parent_inverse = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
        o.matrix_basis = mw
        self.parts.append(o)
        return o

    def skin(self, o, z_top, z_hem, hw):
        """Bend a coat skirt (built in rest space, unparented) with the hips and the two skirt bones: the waist rides
        the hips, each side of the hem swings with its own thigh, the back splits between them, so legs never pass
        through the cloth."""
        g = {n: o.vertex_groups.new(name=n) for n in ("hips", "skirt.L", "skirt.R")}
        for v in o.data.vertices:
            t = clamp((z_top - v.co.z) / (z_top - z_hem)) ** 1.1
            side = clamp(0.5 + v.co.x / (2.4 * hw))  # +X is the character's left
            g["hips"].add([v.index], 1 - t, "REPLACE")
            g["skirt.L"].add([v.index], t * side, "REPLACE")
            g["skirt.R"].add([v.index], t * (1 - side), "REPLACE")
        m = o.modifiers.new("rig", "ARMATURE")
        m.object = self.ob
        o.modifiers.move(len(o.modifiers) - 1, 0)  # bend first, then smooth and ink
        o.parent = self.ob
        self.parts.append(o)
        return o

    def empty(self, name, at, bone):
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.02
        kit._link(e, None)
        e.location = at
        bpy.context.view_layer.update()
        return self.attach(e, bone)


# ------------------------------------------------------------------ a body
SKIN_INK = 0.008


class Char:
    """A rigged toon body. spec: H (height), head (dict), colours, proportions; built by build_* functions below."""

    def __init__(self, name, spec):
        self.name, self.spec = name, spec
        self.rig = Rig(name)
        self.face = {}  # feature -> empty
        self.mouths = {}  # shape -> [objects]
        self.extra_arms = spec.get("extra_arms", 0)
        self._skeleton()
        self.rig.build()
        self._ik()

    # proportions --------------------------------------------------
    def _skeleton(self):
        s, R = self.spec, self.rig
        H = s["H"]
        self.H = H
        hs = s.get("head_h", 0.19) * H  # head height: big, cartoon
        self.hip_z = hip = s.get("hip", 0.46) * H
        self.knee_z = knee = hip * 0.52
        self.ankle_z = ank = 0.045 * H
        self.neck_z = neck = H - hs - 0.03 * H
        self.chest_z = chest = lerp(hip, neck, 0.62)
        self.sw = sw = s.get("shoulders", 0.27) * H / 2
        self.hw = hw = s.get("hips", 0.105) * H / 2
        ua, fa = s.get("upperarm", 0.17) * H, s.get("forearm", 0.15) * H
        self.hand_len = hl = 0.06 * H * s.get("hand_k", 1.3)
        sh_z = neck - 0.035 * H
        self.sh_z = sh_z
        R.bone("root", (0, 0, 0), (0, 0, 0.25))
        R.bone("hips", (0, 0, hip), (0, 0, hip + 0.1 * H), "root")
        R.bone("spine", (0, 0, hip + 0.1 * H), (0, 0, chest), "hips")
        R.bone("chest", (0, 0, chest), (0, 0, neck), "spine")
        R.bone("neck", (0, 0, neck), (0, 0, neck + 0.03 * H), "chest")
        R.bone("head", (0, 0, neck + 0.03 * H), (0, 0, H), "neck")
        if s.get("jaw"):
            jz = neck + 0.03 * H + hs * 0.3
            R.bone("jaw", (0, -0.02 * H, jz), (0, -s["jaw"] * H, jz - 0.03 * H), "head")
        arms = [("", sh_z, 1.0)]
        for k in range(self.extra_arms):
            arms.append((str(k + 2), sh_z - (k + 1) * 0.07 * H, 0.86 - 0.06 * k))
        self.arm_sets = []
        for tag, z, k in arms:
            for side, sx in (("L", 1), ("R", -1)):
                if s.get("no_arm_R") and side == "R" and tag == "":
                    continue
                shp = Vector((sx * sw * (1.0 if tag == "" else 0.86), 0, z))
                if tag == "":
                    R.bone(f"shoulder.{side}", (sx * 0.03 * H, 0, z), shp, "chest")
                    par = f"shoulder.{side}"
                else:
                    par = "chest"
                el = shp + Vector((sx * 0.01 * H, 0, -ua * k))
                wr = el + Vector((0, 0, -fa * k))
                R.bone(f"upperarm{tag}.{side}", shp, el, par)
                R.bone(f"forearm{tag}.{side}", el, wr, f"upperarm{tag}.{side}")
                hd = wr + Vector((0, 0, -hl * 0.55 * k))
                R.bone(f"hand{tag}.{side}", wr, hd, f"forearm{tag}.{side}")
                # fingers: index at the front (-Y), thumb in front of the palm
                fl = hl * 0.5 * k
                for i, yo in enumerate((-0.38, -0.13, 0.12, 0.36)):
                    base = hd + Vector((0, yo * hl * 0.55 * k, 0))
                    ln = fl * (1.0, 1.08, 1.0, 0.82)[i]
                    m1 = base + Vector((0, 0, -ln * 0.55))
                    R.bone(f"f{i}a{tag}.{side}", base, m1, f"hand{tag}.{side}")
                    R.bone(f"f{i}b{tag}.{side}", m1, m1 + Vector((0, 0, -ln * 0.5)), f"f{i}a{tag}.{side}")
                tb = wr + Vector((-sx * 0.004 * H, -hl * 0.3 * k, -hl * 0.22 * k))
                tm = tb + Vector((0, -hl * 0.14 * k, -hl * 0.26 * k))
                R.bone(f"ta{tag}.{side}", tb, tm, f"hand{tag}.{side}")
                R.bone(f"tb{tag}.{side}", tm, tm + Vector((0, -hl * 0.08 * k, -hl * 0.2 * k)), f"ta{tag}.{side}")
                self.arm_sets.append((tag, side))
        for side, sx in (("L", 1), ("R", -1)):
            hp = Vector((sx * hw, 0, hip - 0.02 * H))
            kn = Vector((sx * hw, -0.004 * H, knee))
            an = Vector((sx * hw, 0, ank))
            R.bone(f"thigh.{side}", hp, kn, "hips")
            R.bone(f"shin.{side}", kn, an, f"thigh.{side}")
            R.bone(f"foot_ik.{side}", an, an + Vector((0, -0.07 * H, -ank * 0.6)))  # no parent: planted in world
            R.bone(f"pole.{side}", (sx * hw, -0.5 * H, knee), (sx * hw, -0.5 * H, knee + 0.05), "root")
        if s.get("skirt"):
            for side, sx in (("L", 1), ("R", -1)):
                R.bone(f"skirt.{side}", (sx * hw * 0.6, 0, hip + 0.02 * H), (sx * hw * 0.6, 0, knee), "hips")
        if s.get("tail"):
            n, L0 = 6, s["tail"] * H
            p = Vector((0, 0.06 * H, hip - 0.02 * H))
            for i in range(n):
                q = p + Vector((0, L0 / n * 0.8, -L0 / n * (0.55 if i < 2 else 0.12)))
                R.bone(f"tail{i}", p, q, "hips" if i == 0 else f"tail{i - 1}")
                p = q

    def _ik(self):
        ob = self.rig.ob
        for side in ("L", "R"):
            c = ob.pose.bones[f"shin.{side}"].constraints.new("IK")
            c.target, c.subtarget = ob, f"foot_ik.{side}"
            c.pole_target, c.pole_subtarget = ob, f"pole.{side}"
            c.pole_angle = math.radians(-90)
            c.chain_count = 2
            c.use_tail = True
        if self.spec.get("skirt"):
            for side in ("L", "R"):
                c = ob.pose.bones[f"skirt.{side}"].constraints.new("COPY_ROTATION")
                c.target, c.subtarget = ob, f"thigh.{side}"
                c.target_space = c.owner_space = "LOCAL"
                c.influence = 0.8

    # parts ---------------------------------------------------------
    def P(self, name):
        return f"{self.name}-{name}"

    def bone_pts(self, b):
        h, t, _ = self.rig.bones[b]
        return h, t

    def body(self, M):
        """Torso, pelvis, neck, arms, legs, feet, hands from the spec. M: dict of materials by part."""
        s, R = self.spec, self.rig
        H = self.H
        k = s.get("build", 1.0)
        chest_rx = s.get("chest_w", 0.125) * H * k
        waist_rx = s.get("waist_w", 0.085) * H * k
        hip_z, neck_z = self.hip_z, self.neck_z
        depth = s.get("depth", 0.62)
        torso = blob(self.P("torso"), [
            (hip_z + 0.07 * H, waist_rx * 1.02, waist_rx * depth * 1.3, 0.0),
            (lerp(hip_z, neck_z, 0.32), waist_rx, waist_rx * depth * 1.25, -0.004 * H),
            (lerp(hip_z, neck_z, 0.62), chest_rx * 0.94, chest_rx * depth, -0.012 * H * s.get("chest_out", 1)),
            (lerp(hip_z, neck_z, 0.84), chest_rx, chest_rx * depth * 0.95, -0.008 * H),
            (neck_z - 0.005 * H, chest_rx * 0.78, chest_rx * depth * 0.7, 0.0),
            (neck_z + 0.012 * H, chest_rx * 0.3, chest_rx * 0.28, 0.0),
        ], M["torso"])
        R.attach(torso, "chest" if s.get("torso_on_chest") else "spine")
        pel = blob(self.P("pelvis"), [
            (hip_z - 0.075 * H, self.hw * 0.6, self.hw * 0.55, 0.0),
            (hip_z - 0.03 * H, self.hw * 1.55, self.hw * 1.05, 0.0),
            (hip_z + 0.04 * H, waist_rx * 1.05, waist_rx * depth * 1.3, 0.0),
            (hip_z + 0.09 * H, waist_rx * 0.98, waist_rx * depth * 1.25, 0.0),
        ], M["pelvis"])
        R.attach(pel, "hips")
        nk = limb(self.P("neck"), (0, 0, neck_z - 0.02 * H), (0, 0, neck_z + 0.05 * H), 0.034 * H * s.get("neck_k", 1), 0.032 * H * s.get("neck_k", 1), M["neck"], ink=SKIN_INK)
        R.attach(nk, "neck")
        # legs
        for side in ("L", "R"):
            h, kn = self.bone_pts(f"thigh.{side}")
            _, an = self.bone_pts(f"shin.{side}")
            R.attach(limb(self.P(f"thigh.{side}"), h, kn, s.get("thigh_r", 0.042) * H * k, s.get("knee_r", 0.03) * H * k, M["thigh"], belly=0.006 * H * k), f"thigh.{side}")
            R.attach(limb(self.P(f"shin.{side}"), kn, an, s.get("knee_r", 0.03) * H * k, s.get("ankle_r", 0.021) * H * k, M["shin"], belly=0.006 * H * k), f"shin.{side}")
            fh, ft = self.bone_pts(f"foot_ik.{side}")
            fl = 0.13 * H * s.get("foot_k", 1.0)
            ft = Vector((fh.x, -fl * 0.78, 0.022 * H))
            foot = limb(self.P(f"foot.{side}"), Vector((fh.x, 0.025 * H, 0.03 * H)), ft, 0.028 * H * s.get("foot_r", 1.0), 0.024 * H * s.get("foot_r", 1.0), M["foot"], squash=0.65, ink=0.009)
            R.attach(foot, f"foot_ik.{side}")
        # arms and hands
        for tag, side in self.arm_sets:
            sh, el = self.bone_pts(f"upperarm{tag}.{side}")
            _, wr = self.bone_pts(f"forearm{tag}.{side}")
            kk = k * (1.0 if tag == "" else 0.92)
            R.attach(limb(self.P(f"ua{tag}.{side}"), sh, el, s.get("arm_r", 0.032) * H * kk, s.get("elbow_r", 0.024) * H * kk, M["upperarm"], belly=0.007 * H * kk), f"upperarm{tag}.{side}")
            R.attach(limb(self.P(f"fa{tag}.{side}"), el, wr, s.get("elbow_r", 0.024) * H * kk, s.get("wrist_r", 0.018) * H * kk, M["forearm"], belly=0.005 * H * kk), f"forearm{tag}.{side}")
            self.hand(tag, side, M["hand"], s.get("claws"))

    def hand(self, tag, side, m, claws=None):
        R, H = self.rig, self.H
        wr, hd = self.bone_pts(f"hand{tag}.{side}")
        k = 1.0 if tag == "" else 0.92
        pw = 0.026 * H * self.spec.get("hand_k", 1.3) * k
        palm = blob(self.P(f"palm{tag}.{side}"), [
            (wr.z + 0.004 * H, pw * 0.45, pw * 0.62, 0.0),
            (lerp(wr.z, hd.z, 0.5), pw * 0.5, pw * 0.95, 0.0),
            (hd.z + 0.004 * H, pw * 0.42, pw * 0.85, 0.0),
        ], m, n=12, sub=1, ink=0.006)
        palm.location = (wr.x, wr.y, 0)
        R.attach(palm, f"hand{tag}.{side}")
        fr = 0.0105 * H * self.spec.get("hand_k", 1.3) * k
        for i in range(4):
            for seg, r0, r1 in (("a", 1.0, 0.92), ("b", 0.92, 0.8)):
                a, b = self.bone_pts(f"f{i}{seg}{tag}.{side}")
                R.attach(limb(self.P(f"f{i}{seg}{tag}.{side}"), a, b, fr * r0, fr * r1, m, n=8, ink=0.005, sub=1), f"f{i}{seg}{tag}.{side}")
            if claws:
                a, b = self.bone_pts(f"f{i}b{tag}.{side}")
                R.attach(limb(self.P(f"claw{i}{tag}.{side}"), b, b + (b - a).normalized() * fr * 1.6, fr * 0.5, fr * 0.1, flat(claws), n=6, ink=0.003, sub=0), f"f{i}b{tag}.{side}")
        for seg, r0, r1 in (("a", 1.15, 1.0), ("b", 1.0, 0.85)):
            a, b = self.bone_pts(f"t{seg}{tag}.{side}")
            R.attach(limb(self.P(f"t{seg}{tag}.{side}"), a, b, fr * r0, fr * r1, m, n=8, ink=0.005, sub=1), f"t{seg}{tag}.{side}")

    # the head ------------------------------------------------------
    def head(self, m, secs=None, n=18):
        """An egg-shaped head on the head bone; returns it (the target the face is drawn on)."""
        H = self.H
        z0 = self.neck_z + 0.02 * H
        hh = H - z0
        hr = self.spec.get("head_w", 0.105) * H
        secs = secs or [(0.0, 0.55, 0.6, -0.08), (0.12, 0.8, 0.85, -0.06), (0.35, 0.97, 1.0, -0.02), (0.62, 1.0, 1.02, 0.0), (0.85, 0.88, 0.9, 0.02), (1.0, 0.45, 0.48, 0.02)]
        hd = blob(self.P("head"), [(z0 + hh * t, hr * a, hr * b, hr * yo) for t, a, b, yo in secs], m, n=n, sub=2, ink=0.012)
        self.rig.attach(hd, "head")
        self.head_obj = hd
        self.head_z0, self.head_h, self.head_r = z0, hh, hr
        return hd

    def feature(self, name, at):
        """An empty on the head that a face part hangs from (moved, turned and scaled to act)."""
        e = self.rig.empty(self.P("fx-" + name), Vector(at), "head")
        self.face[name] = e
        return e

    def fpt(self, u, v):
        """Face point: u across (-1..1 of the head's half width), v up (0 chin .. 1 crown), on the front."""
        return Vector((u * self.head_r, -self.head_r * 1.2, self.head_z0 + v * self.head_h))

    def draw(self, name, feat, pts, color, scale, off=0.004, rim=0.0):
        e = self.face[feat]
        bpy.context.view_layer.update()
        objs = decal(self.P(name), pts, color, self.head_obj, e.matrix_world.translation, scale, off, e, rim=rim)
        return objs


# ------------------------------------------------------------------ posing (baked every frame)
def ease(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def back(t, s=1.4):
    """Ease out with an overshoot (settles past the pose and back)."""
    t = clamp(t) - 1
    return 1 + t * t * ((s + 1) * t + s)


_BADKEYS = set()
ARM_EASE = None  # a film may set this: how armkeys() eases (the default, back, starts at full speed: a move of five frames is over in two)


def keyed(keys, f, fn=ease, lag=0):
    """keys: [(frame, value or tuple)], sorted. Eased between keys (fn), held outside."""
    f = f - lag
    if any(a[0] > b[0] for a, b in zip(keys, keys[1:])) and id(keys) not in _BADKEYS:  # out of order: the value jumps on one frame
        _BADKEYS.add(id(keys))
        print("KEYS OUT OF ORDER", [k[0] for k in keys])
    if f <= keys[0][0]:
        return keys[0][1]
    for (f0, a), (f1, b) in zip(keys, keys[1:]):
        if f <= f1:
            t = fn((f - f0) / max(1e-6, f1 - f0))
            if isinstance(a, (tuple, list)):
                return tuple(lerp(x, y, t) for x, y in zip(a, b))
            return lerp(a, b, t)
    return keys[-1][1]


def arm(side, fwd=0.0, out=8.0, twist=0.0, elbow=10.0, wrist=0.0, wrist_side=0.0, tag=""):
    """An arm in plain words (degrees): swing forward, out to the side, twist, elbow bend, wrist bend."""
    sx = 1 if side == "L" else -1
    return {
        f"upperarm{tag}.{side}": (-fwd, sx * twist, -sx * out),
        f"forearm{tag}.{side}": (-elbow, 0.0, 0.0),
        f"hand{tag}.{side}": (-wrist, 0.0, -sx * wrist_side),
    }


def fingers(side, c=0.35, s=0.15, p=0.0, t=0.4, tag=""):
    """Curl (0 straight .. 1 fist), spread, point (index stays straight), thumb out."""
    sx = 1 if side == "L" else -1
    d = {}
    for i in range(4):
        ci = c * (1 - p) if i == 0 else c
        fan = s * (-14, -4, 6, 16)[i]
        d[f"f{i}a{tag}.{side}"] = (fan, 0.0, sx * 75 * ci)
        d[f"f{i}b{tag}.{side}"] = (0.0, 0.0, sx * 95 * ci)
    d[f"ta{tag}.{side}"] = (lerp(-10, -40, t) + 25 * c, 0.0, sx * lerp(20, -25, t) * (1 - 0.3 * c) + sx * 30 * c * (1 - t))
    d[f"tb{tag}.{side}"] = (0.0, 0.0, sx * 40 * c)
    return d


HANDS = {
    "relax": dict(c=0.35, s=0.12, p=0, t=0.35),
    "open": dict(c=0.0, s=1.0, p=0, t=0.9),
    "fist": dict(c=1.0, s=0.0, p=0, t=0.0),
    "point": dict(c=1.0, s=0.0, p=1.0, t=0.2),
    "grip": dict(c=0.72, s=0.0, p=0, t=0.15),
    "claw": dict(c=0.55, s=0.9, p=0, t=0.6),
}


class Animator:
    """Collects channels per frame and writes keys. A shot fills `pose(f)` -> dict of bone: (x, y, z) degrees plus
    'root': (x, y, yaw) and 'hip_z' / 'feet' from walk() (a foot: x, y, z, yaw[, pitch]), 'face': {...}."""

    def __init__(self, ch):
        self.ch = ch

    def bake(self, f0, f1, pose_fn, face_fn=None):
        ob = self.ch.rig.ob
        pbs = ob.pose.bones
        rest = {b.name: b.matrix_local.copy() for b in ob.data.bones}
        for f in range(f0, f1 + 1):
            P = pose_fn(f)
            for pb in pbs:
                if pb.name.startswith(("foot_ik", "root", "pole", "skirt")):
                    continue
                if pb.name in P:
                    v = P[pb.name]
                    pb.rotation_euler = tuple(math.radians(a) for a in v)
                    pb.keyframe_insert("rotation_euler", frame=f)
                elif not pb.name.startswith(("foot_ik", "root", "pole", "skirt")):
                    pb.rotation_euler = (0, 0, 0)
                    pb.keyframe_insert("rotation_euler", frame=f)
            # world placements for root and feet (top-level bones): rest frame -> pose channels
            for name, v in (("root", P.get("root", (0, 0, 0, 0))),) + tuple((f"foot_ik.{s}", P["feet"][s]) for s in ("L", "R") if "feet" in P):
                x, y, z, yaw = v[:4]
                pitch = v[4] if len(v) > 4 else 0.0  # a foot's toes down (kneeling, toes tucked under)
                pb = pbs[name]
                R0 = rest[name].to_3x3()
                h0 = rest[name].translation
                q = Quaternion((0, 0, 1), math.radians(yaw)) @ Quaternion((1, 0, 0), math.radians(pitch))
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = (R0.to_quaternion().inverted() @ q @ R0.to_quaternion())
                pb.location = R0.inverted() @ (Vector((x, y, z)) - h0) if name != "root" else R0.inverted() @ Vector((x, y, z))
                pb.keyframe_insert("rotation_quaternion", frame=f)
                pb.keyframe_insert("location", frame=f)
            hb = pbs["hips"]
            hz = P.get("hip_z", 0.0)
            hx = P.get("hip_x", 0.0)
            hb.location = rest["hips"].to_3x3().inverted() @ Vector((hx, 0, hz))
            hb.keyframe_insert("location", frame=f)
            if face_fn:
                face_fn(f)


def foot_rest(ch, side, at=(0, 0), yaw=0.0, lift=0.0, fwd=0.0):
    """Where a planted foot's ankle sits for a body standing at `at` facing yaw (degrees)."""
    sx = 1 if side == "L" else -1
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    lx, ly = sx * ch.hw * 1.05, -fwd
    return (at[0] + lx * c - ly * s, at[1] + lx * s + ly * c, ch.ankle_z + lift, yaw)


def walk(ch, path, f, step_frames=14, stride=None, lift=0.05, bob=0.022, sneak=False):
    """A walk along a path [(frame, (x, y)), ...] in the character's own ground space. Feet are planted (no slide):
    each foot swings while the other bears weight, landing ahead of the body; the hips dip at contact, rise at passing;
    arms swing against the legs; the chest turns against the hips. Returns a partial pose for frame f."""
    H = ch.H
    stride = stride or 0.36 * H
    # body position and heading by arc length, eased at both ends
    (fa, pa), (fb, pb) = path[0], path[-1]
    pts = [Vector((p[0], p[1], 0)) for _, p in path]
    segs = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    D = sum(segs) or 1e-6

    def at_s(sv):
        sv = clamp(sv, 0, D)
        acc = 0
        for i, l in enumerate(segs):
            if acc + l >= sv or i == len(segs) - 1:
                t = (sv - acc) / max(1e-6, l)
                p = pts[i].lerp(pts[i + 1], t)
                d = (pts[i + 1] - pts[i]).normalized()
                return p, math.degrees(math.atan2(d.x, -d.y))
            acc += l
        return pts[-1], 0.0

    _at = at_s

    def at_s(sv):
        # heading smoothed over half a metre either side, so corners are walked round, not snapped
        p, _ = _at(sv)
        cx = cy = 0.0
        for d in (-0.5, -0.25, 0.0, 0.25, 0.5):
            y = math.radians(_at(sv + d)[1])
            cx += math.cos(y)
            cy += math.sin(y)
        return p, math.degrees(math.atan2(cy, cx))

    T = fb - fa
    nsteps = max(2, round(D / stride))
    step_frames = T / nsteps

    def s_of(F):
        # constant speed with a short acceleration at each end
        t = clamp((F - fa) / max(1, T))
        e = 0.12
        if t < e:
            u = t * t / (2 * e)
        elif t > 1 - e:
            v = t - (1 - e)
            u = e / 2 + (1 - 2 * e) + v - v * v / (2 * e)
        else:
            u = e / 2 + (t - e)
        return D * u / (1 - e)

    p, yaw = at_s(s_of(f))
    out = {"root": (p.x, p.y, 0, yaw)}
    phase = clamp((f - fa) / step_frames, 0, nsteps)
    k = int(min(phase, nsteps - 1e-6))
    u = phase - k  # 0..1 within step k
    moving = fa <= f <= fb
    feet = {}
    for side, parity in (("L", 0), ("R", 1)):
        # footprints: this foot lands at the end of each step it swings in
        def plant(j):
            sj = s_of(fa + (j + 1) * step_frames) + stride * 0.25 if j < nsteps - 1 else D
            pj, yj = at_s(sj)
            return foot_rest(ch, side, (pj.x, pj.y), yj)

        swings = [j for j in range(nsteps) if j % 2 == parity]
        if not moving:
            pj, yj = at_s(0 if f < fa else D)
            feet[side] = foot_rest(ch, side, (pj.x, pj.y), yj)
            continue
        if k % 2 == parity:  # swinging in this step
            prev = [j for j in swings if j < k]
            p0 = plant(prev[-1]) if prev else foot_rest(ch, side, (pts[0].x, pts[0].y), at_s(0)[1])
            p1 = plant(k)
            e = ease(u)
            feet[side] = (lerp(p0[0], p1[0], e), lerp(p0[1], p1[1], e), ch.ankle_z + lift * H * math.sin(math.pi * u) ** 0.8 * (1.6 if sneak else 1.0), lerp(p0[3], p1[3], e))
        else:
            prev = [j for j in swings if j < k]
            feet[side] = plant(prev[-1]) if prev else foot_rest(ch, side, (pts[0].x, pts[0].y), at_s(0)[1])
    out["feet"] = feet
    # hips bob and sway
    if moving:
        out["hip_z"] = -bob * H * 0.5 * (1 + math.cos(2 * math.pi * u)) - (0.03 * H if sneak else 0)
        sw = (1 if k % 2 == 0 else -1)
        out["hip_x"] = 0.008 * H * sw * math.sin(math.pi * u)
        lead = math.sin(math.pi * (phase))  # +: left leg forward
        out["swing"] = lead
    else:
        out["hip_z"], out["swing"] = 0.0, 0.0
    return out


def walk_body(w, arms=True, amp=22.0, lean=6.0, tag_sets=("",)):
    """The upper body over a walk(): arms swing against the legs, the chest turns against the hips, a forward lean."""
    sw = w.get("swing", 0.0)
    d = {"spine": (lean, -4 * sw, 0.0), "chest": (lean * 0.4, -6 * sw, 0.0), "hips": (0.0, 7 * sw, 0.0)}
    if arms:
        for tag in tag_sets:
            d.update(arm("L", fwd=-amp * sw, out=8, elbow=14 + 8 * max(0, -sw), tag=tag))
            d.update(arm("R", fwd=amp * sw, out=8, elbow=14 + 8 * max(0, sw), tag=tag))
    return d


def stand(ch, at=(0.0, 0.0), yaw=0.0, wide=1.0, step=0.0):
    """Root and planted feet for a body standing at `at` (its own ground space), facing yaw degrees; wide spreads the
    feet, step puts the left foot forward (-) or back (+) in metres."""
    fl = foot_rest(ch, "L", at, yaw, fwd=step)
    fr = foot_rest(ch, "R", at, yaw, fwd=-step * 0.3)
    k = wide - 1.0
    c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    dx, dy = ch.hw * k * c, ch.hw * k * s_
    return {"root": (at[0], at[1], 0.0, yaw), "feet": {"L": (fl[0] + dx, fl[1] + dy, fl[2], yaw - 8), "R": (fr[0] - dx, fr[1] - dy, fr[2], yaw + 8)}}


def turn(ch, at, yaw0, yaw1, f0, f1, f):
    """Turn on the spot with two small steps (the foot on the turning side first), the hips dipping a little."""
    t = clamp((f - f0) / max(1, f1 - f0))
    yaw = lerp(yaw0, yaw1, ease(t))
    first = "L" if yaw1 > yaw0 else "R"
    other = "R" if first == "L" else "L"

    def foot(side, a, b):
        u = clamp((t - a) / (b - a))
        p0, p1 = foot_rest(ch, side, at, yaw0), foot_rest(ch, side, at, yaw1)
        e = ease(u)
        return (lerp(p0[0], p1[0], e), lerp(p0[1], p1[1], e), ch.ankle_z + 0.035 * ch.H * math.sin(math.pi * u), lerp(p0[3], p1[3], e))

    return {"root": (at[0], at[1], 0.0, yaw), "feet": {first: foot(first, 0.0, 0.55), other: foot(other, 0.4, 1.0)}, "hip_z": -0.012 * ch.H * math.sin(math.pi * t)}


def blinks(f, seed=0, every=(60, 110)):
    """A blink (4 frames) every couple of seconds, at seeded times."""
    t, k = 8 + seed % 23, 0
    while t <= f + 4:
        if 0 <= f - t < 4:
            return (0.5, 1.0, 1.0, 0.5)[f - t]
        k += 1
        t += every[0] + int((kit.rnd(f"blink{seed}-{k}")) * (every[1] - every[0]))
    return 0.0


def armkeys(keys, f, side, tag="", fn=None):
    """Arm keys [(frame, (fwd, out, twist, elbow, wrist))] eased with overshoot; the forearm and hand lag behind."""
    fn = fn or ARM_EASE or back
    a = keyed(keys, f, fn)
    b = keyed(keys, f, fn, lag=2)
    c = keyed(keys, f, fn, lag=3)
    d = arm(side, a[0], a[1], a[2], b[3], c[4], tag=tag)
    return d
