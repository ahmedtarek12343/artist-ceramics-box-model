# Sculpting in code for the new look (the owner's premium guide, December 21, 2026: no tube people, no plastic).
# A form is a distance function f(x, y, z) built from soft blends of simple solids, the way clay is added and cut; it is
# meshed with OpenVDB (it ships inside Blender). Every vertex also gets what a painter would add by hand: "ao" (how deep in a crease it
# lies), "cav" (edge +, crease -) and "m" (a paint mask), which the materials in mats.py read.
# Space: metres, z up, the figure faces -Y, its left is +X.
import math
import bpy
import numpy as np
import openvdb as vdb

F32 = np.float32


def _rot(rx=0.0, ry=0.0, rz=0.0):
    """World -> local for a solid turned by these degrees (x, then y, then z)."""
    a, b, c = (math.radians(v) for v in (rx, ry, rz))
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return (Z @ Y @ X).T.astype(F32)


def _loc(c, rot):
    R = _rot(*rot) if rot else None

    def f(x, y, z):
        x, y, z = x - c[0], y - c[1], z - c[2]
        if R is None:
            return x, y, z
        return tuple(R[i, 0] * x + R[i, 1] * y + R[i, 2] * z for i in range(3))
    return f


def ell(c, r, rot=None):
    L = _loc(c, rot)
    r = [float(v) for v in ((r,) * 3 if isinstance(r, (int, float)) else r)]

    def f(x, y, z):
        x, y, z = L(x, y, z)
        k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
        k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return f


def cap(a, b, ra, rb=None, flat=1.0):
    """A round bar from a to b; flat < 1 squashes it front to back."""
    rb = ra if rb is None else rb
    d = [b[i] - a[i] for i in range(3)]
    dd = max(1e-9, d[0] ** 2 + (d[1] / flat) ** 2 + d[2] ** 2)

    def f(x, y, z):
        x, y, z = x - a[0], (y - a[1]) / flat, z - a[2]
        t = np.clip((x * d[0] + y * d[1] / flat + z * d[2]) / dd, 0, 1)
        return (np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1] / flat) ** 2 + (z - t * d[2]) ** 2) - (ra + (rb - ra) * t)) * (flat if flat < 1 else 1)
    return f


def chain(pts, rs, k=0.0, flat=1.0):
    rs = rs if isinstance(rs, (list, tuple)) else [rs] * len(pts)
    return add(k, *[cap(p, q, r, s, flat) for p, q, r, s in zip(pts, pts[1:], rs, rs[1:])])


def lock(p0, p1, p2, w, n=5):
    """A tapered lock of hair along a curve; skipped where the block of space being filled is nowhere near it."""
    q = [i / n for i in range(n + 1)]
    pts = [tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in zip(p0, p1, p2)) for t in q]
    f = chain(pts, [max(0.0012, w * (1 - t ** 2.4) * (0.75 + 0.5 * min(1, 3 * t) * 0.5)) for t in q])
    x0, x1 = min(p[0] for p in pts) - w - 0.03, max(p[0] for p in pts) + w + 0.03
    return lambda x, y, z: np.full(np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z)), 0.2, F32) if x.min() > x1 or x.max() < x0 else f(x, y, z)


def box(c, h, r=0.01, rot=None):
    L = _loc(c, rot)

    def f(x, y, z):
        q = [np.abs(v) - (s - r) for v, s in zip(L(x, y, z), h)]
        out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
        return out + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - r
    return f


def cyl(c, r, h, e=0.004, rot=None, sy=1.0):
    """A disc or a drum along z: radius r, half height h, its edge rounded by e; sy squashes it front to back."""
    L = _loc(c, rot)

    def f(x, y, z):
        x, y, z = L(x, y, z)
        a, b = (np.sqrt(x * x + (y / sy) ** 2) - r + e) * min(1, sy), np.abs(z) - h + e
        return np.minimum(np.maximum(a, b), 0) + np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) - e
    return f


def ring(c, R, r, sy=1.0, rot=None, sz=1.0):
    """A band round z: R out, r thick, sy squashes the loop front to back, sz makes the band taller."""
    L = _loc(c, rot)

    def f(x, y, z):
        x, y, z = L(x, y, z)
        return (np.sqrt(((np.sqrt(x * x + (y / sy) ** 2) - R) * min(1, sy)) ** 2 + (z / sz) ** 2) - r) * min(1, 1 / sz if sz > 1 else 1)
    return f


def half(n, d):
    """Everything on the far side of a plane: n . p < d is inside."""
    l = math.sqrt(sum(v * v for v in n))
    n, d = [v / l for v in n], d / l
    return lambda x, y, z: n[0] * x + n[1] * y + n[2] * z - d


def _smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def add(k, *fs):
    def f(x, y, z):
        d = fs[0](x, y, z)
        for g in fs[1:]:
            d = _smin(d, g(x, y, z), k)
        return d
    return f


def cut(k, a, *bs):
    def f(x, y, z):
        d = a(x, y, z)
        for b in bs:
            d = -_smin(-d, b(x, y, z), k)
        return d
    return f


def both(k, a, *bs):
    def f(x, y, z):
        d = a(x, y, z)
        for b in bs:
            d = -_smin(-d, -b(x, y, z), k)
        return d
    return f


def mir(f):
    return lambda x, y, z: f(np.abs(x), y, z)


def shell(f, t):
    return lambda x, y, z: np.abs(f(x, y, z)) - t


def grow(f, r):
    return lambda x, y, z: f(x, y, z) - r


def push(f, g):
    """Clay moved by g(x, y, z) metres: + is out."""
    return lambda x, y, z: f(x, y, z) - g(x, y, z)


def groove(f, along, w, d):
    """A line cut into f where `along` is zero: w wide, d deep."""
    return push(f, lambda x, y, z: -d * np.exp(-(along(x, y, z) / w) ** 2))


def bump(v, a, b):
    """0 below a, 1 above b, smooth between."""
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mesh(name, f, lo, hi, vox, m, mask=None, relax=1, deep=(0.012, 0.035, 0.09), link=None, keep=0.14):
    """The clay as a mesh object. mask(x, y, z) -> 0..1 paints the material's second colour.
    keep: the share of the faces that stays (the owner, December 21, 2026: "i want them lighter"); the paint is carried over."""
    n = [int(math.ceil((hi[i] - lo[i]) / vox)) + 1 for i in range(3)]
    ax = [np.arange(n[i], dtype=F32) * vox + lo[i] for i in range(3)]
    X, Y, Z = ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]
    D = np.empty(n, F32)
    for i in range(0, n[0], 24):  # (in slices: a big chest at once would not fit in the memory)
        s = slice(i, min(i + 24, n[0]))
        D[s] = np.broadcast_to(f(np.broadcast_to(X[s], (X[s].shape[0], n[1], n[2])), Y, Z), (X[s].shape[0], n[1], n[2]))
    edge = min(float(D[0].min()), float(D[-1].min()), float(D[:, 0].min()), float(D[:, -1].min()), float(D[:, :, 0].min()), float(D[:, :, -1].min()))
    if edge < 0:
        print(f"SCULPT {name}: cut off by its box ({edge:.3f})")
    D = np.clip(D, -3 * vox, 3 * vox)
    g = vdb.FloatGrid(3 * vox)
    g.copyFromArray(D.astype(np.float64) if False else D)
    pts, quads = g.convertToQuads(0.0)
    if not len(pts):
        raise RuntimeError(f"{name}: nothing there")
    P = np.asarray(pts, np.float64) * vox + np.array(lo)
    Q = np.asarray(quads, np.int64)
    a, b = P[Q[:, 1]] - P[Q[:, 0]], P[Q[:, 2]] - P[Q[:, 0]]
    N = np.cross(a, b)
    c = P[Q].mean(1)
    e = vox * 0.5
    nn = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    ev = lambda p: f(*(p[:, i].astype(F32) for i in range(3)))
    if np.mean(ev(c + nn * e) - ev(c - nn * e)) < 0:
        Q = Q[:, ::-1]
    E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    cnt = np.maximum(np.bincount(E.ravel(), minlength=len(P)), 1)[:, None]

    def near(V):
        S = np.zeros_like(V)
        np.add.at(S, E[:, 0], V[E[:, 1]])
        np.add.at(S, E[:, 1], V[E[:, 0]])
        return S / cnt
    for _ in range(relax):  # the voxel steps go, the form stays (out again what the first pass took in)
        P = P + 0.5 * (near(P) - P)
        P = P - 0.52 * (near(P) - P)
    h = vox * 0.5
    G = np.stack([ev(P + np.eye(3)[i] * h) - ev(P - np.eye(3)[i] * h) for i in range(3)], 1)
    G /= np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
    ao = np.ones(len(P))
    for d in deep:
        ao *= 0.35 + 0.65 * np.clip(ev(P + G * d) / d, 0, 1)
    lap = ((near(P) - P) * G).sum(1)[:, None] / vox
    for _ in range(3):
        lap = 0.4 * lap + 0.6 * near(lap)
    cav = np.clip(-lap[:, 0] * 14, -1, 1)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set("co", P.astype(F32).ravel())
    me.loops.add(Q.size)
    me.loops.foreach_set("vertex_index", Q.astype(np.int32).ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set("loop_start", np.arange(0, Q.size, 4, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(Q), bool))
    me.update(calc_edges=True)
    me.validate()
    for k, v in (("ao", ao), ("cav", cav), ("m", mask(*(P[:, i] for i in range(3))) if mask else np.zeros(len(P)))):
        me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.broadcast_to(v, (len(P),)).astype(F32))
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    (link or bpy.context.scene.collection).objects.link(o)
    if keep < 1 and len(Q) > 600:
        o.modifiers.new("light", "DECIMATE").ratio = keep
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me2
        bpy.data.meshes.remove(me)
        me2.name = name
        me2.polygons.foreach_set("use_smooth", np.ones(len(me2.polygons), bool))
        assert all(k in me2.attributes and len(me2.attributes[k].data) == len(me2.vertices) for k in ("ao", "cav", "m")), name
    return o


if __name__ == "__main__":  # one check: a ball comes out as a ball, right side out, with its paint on
    m = bpy.data.materials.new("t")
    o = mesh("t", ell((0.1, 0, 0), 0.2), (-0.15, -0.25, -0.25), (0.35, 0.25, 0.25), 0.01, m, mask=lambda x, y, z: z > 0)
    n0 = len(mesh("t0", ell((0.1, 0, 0), 0.2), (-0.15, -0.25, -0.25), (0.35, 0.25, 0.25), 0.01, m, keep=1).data.vertices)
    assert len(o.data.vertices) < 0.2 * n0, (len(o.data.vertices), n0)
    P = np.array([v.co for v in o.data.vertices])
    r = np.linalg.norm(P - [0.1, 0, 0], axis=1)
    assert abs(r.mean() - 0.2) < 0.004 and r.std() < 0.003, (r.mean(), r.std())
    assert o.data.polygons[0].normal.dot(o.data.polygons[0].center - __import__("mathutils").Vector((0.1, 0, 0))) > 0
    print("SCULPT OK", len(P), "vertices")
