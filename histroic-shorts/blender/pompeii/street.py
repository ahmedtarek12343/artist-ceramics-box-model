# A street in Pompeii on the afternoon of the eruption: basalt paving with its stepping stones, raised pavements, plaster
# houses and shops under tiled roofs that are loading up with pumice, the town gate, Vesuvius and its column behind.
# Blender axes (x, y, up), metres. The road runs along +Y to the mountain; house fronts stand at x = -WALL and +WALL.
# Colours: sun ochre, chalk white, sea blue and dark basalt. Red is the Flash's: it is kept OFF the set.
import math, random
import bpy, bmesh
from mathutils import Matrix, Vector, noise
import kit

ROAD, WALL, Y0, Y1 = 2.3, 3.9, -9.0, 34.0   # half the roadway, the house fronts, the two ends of the street
KERB = 0.26                                  # how high the pavements stand over the road
GATE_Y = 36.5
SKY = "C:/YT channels/Stiix/rick-match/assets/dl_hdri/kloofendal_48d_partly_cloudy_puresky_4k.hdr"  # (Poly Haven, CC0, already on the owner's disk)
BREAK = None                                 # the number of the house whose roof comes down (built in pieces)
HOUSES = []                                  # (side, y0, y1, eaves height): what a shot needs to bring a roof down


def bx(x, y, z, w, d, h, m, yaw=0.0, tilt=0.0, roll=0.0, bevel=0.02, name="st", parent=None):
    """A box by its middle: w across (x), d along the street (y), h up."""
    return kit.box((x, z, -y), (w, h, d), m, rot=(tilt, yaw, roll), bevel=bevel, name=name, parent=parent)


def painted(name, rough=0.95):
    """A material whose colour is painted on the mesh's own points (for the far things: rock, vines, ash)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "Col"
    b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    L.new(at.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    return m


def mixc(a, b, t):
    t = max(0.0, min(1.0, t))
    return [x + (y - x) * t for x, y in zip(kit.hexc(a) if isinstance(a, str) else a, kit.hexc(b) if isinstance(b, str) else b)]


def obj(name, bm, m, smooth=False):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    kit._link(o, None)
    return o


def paving(M):
    """The road: big dark stones fitted together, each its own height, the seams between them deep."""
    bm = bmesh.new()
    R = kit.rnd
    rows, cols = int((Y1 + 14 - Y0) / 0.62), 7

    def pt(i, j):
        x = -ROAD + 2 * ROAD * i / cols
        if 0 < i < cols:
            x += 0.5 * (R(f"px{i},{j}") - 0.5) + (0.18 if j % 2 else -0.18)
        return Vector((x, Y0 - 6 + 0.62 * j + 0.42 * (R(f"py{i},{j}") - 0.5), 0))

    for j in range(rows + 7):
        for i in range(cols):
            c = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]
            mid = sum(c, Vector()) / 4
            z = 0.02 + 0.035 * R(f"pz{i},{j}") - 0.03 * (abs(abs(mid.x) - 0.75) < 0.3)  # worn low where the carts run
            ring = lambda k, zz: [bm.verts.new(mid + (p - mid) * k + Vector((0, 0, zz))) for p in c]
            a, b, t = ring(0.965, -0.12), ring(0.95, z - 0.03), ring(0.86, z)
            bm.faces.new(t)
            for lo, hi in ((a, b), (b, t)):
                for k in range(4):
                    bm.faces.new((lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]))
    obj("ground-paving", bm, M["basalt"])
    bx(0, (Y0 + Y1) / 2, -0.12, 2 * ROAD + 0.2, Y1 - Y0 + 30, 0.1, M["seam"], bevel=0, name="ground-bed")


def stones(name, n, spot, size, m, seed="s", squash=0.75):
    """Loose pumice: n rough lumps in one mesh. spot(i, R) -> where (or None), size (smallest, biggest)."""
    bm = bmesh.new()
    for i in range(n):
        rs = {}
        g = random.Random(f"{seed}/{i}")  # (kit.rnd gives near numbers for near names: the stones stood in rows)
        R = lambda k: rs.setdefault(k, g.random())
        p = spot(i, R)
        if p is None:
            continue
        s = size[0] + (size[1] - size[0]) * R("s") ** 2.2
        mt = Matrix.Translation(p) @ Matrix.Rotation(R("a") * 6.28, 4, "Z") @ Matrix.Rotation(R("b") * 1.2, 4, "X") @ Matrix.Diagonal((s, s * (0.7 + 0.4 * R("w")), s * squash, 1))
        for k, q in enumerate(bmesh.ops.create_icosphere(bm, subdivisions=2 if s > 0.11 else 1, radius=0.5, matrix=mt)["verts"]):
            q.co += (q.co - p) * 0.35 * (R(f"v{k}") - 0.5)
    return obj(name, bm, m)


PIECES = []   # the roof a shot brings down: (the slab of tiles, the pumice on it, where they lie, how far up 0 eaves .. 1 ridge, front?)
RAFTERS = []  # and the beams under it: (the beam, where it lies)
DEPTH, SLOPE, OVER = 6.0, 0.42, 0.55  # a house from front to back, how steep its roof is, how far it hangs over the pavement


def lerp_(a, b, t):
    return a + (b - a) * t


def slope_at(sx, z, front, t, lift=0.0):
    """A point of a roof, across the street: front slope t 0 the eaves .. 1 the ridge, back slope the same from behind."""
    run = DEPTH / 2 + (OVER if front else 0.35)
    ridge = WALL + DEPTH / 2
    x = ridge + (1 if not front else -1) * run * (1 - t)
    return sx * x, z + 0.12 + SLOPE * (DEPTH / 2 - run * (1 - t)) + lift


def tiled(name, sx, z, front, ya, yb, ta, tb, M, mid=Vector()):
    """Roof tiles from ya to yb along the street and ta to tb up the slope: flat ones, and round ones over every joint."""
    bm = bmesh.new()
    s = sx * (1 if front else -1)
    ang = math.atan(SLOPE)
    up = lambda t, y, dz=0.0: Vector((slope_at(sx, z, front, t)[0], y, slope_at(sx, z, front, t)[1] + dz)) - mid
    V = [bm.verts.new(up(t, y, dz)) for dz in (-0.1, 0.0) for t, y in ((ta, ya), (ta, yb), (tb, yb), (tb, ya))]
    for q in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([V[k] for k in q])
    n, m = max(2, round((yb - ya) / 0.36)), max(1, round((tb - ta) * 6))
    prof = [(math.cos(a), math.sin(a)) for a in (0.0, 0.7, 1.57, 2.44, 3.14)]
    for k in range(n + 1 if tb - ta > 0.9 else n):
        yc = ya + (yb - ya) * (k if tb - ta > 0.9 else k + 0.5) / n
        for q in range(m):
            rings = []
            for t, rr in ((ta + (tb - ta) * q / m, 0.095), (min(tb, ta + (tb - ta) * (q + 1.08) / m), 0.076)):
                c = up(t, yc)
                rings.append([bm.verts.new(c + Vector((-s * rz * rr * math.sin(ang), ry * rr, rz * rr + 0.01))) for ry, rz in prof])
            for j in range(4):
                bm.faces.new((rings[0][j], rings[0][j + 1], rings[1][j + 1], rings[1][j]))
            bm.faces.new(rings[0])
    return obj(name, bm, M["tile"])


def blanket(name, i, sx, z, front, y0, y1, ya, yb, ta, tb, load, M, mid=Vector(), gx=20, per=4.5):
    """The pumice lying on it: lumpy, thickest in the middle of the roof, thin at its edges."""
    bm = bmesh.new()
    gy = max(5, int((yb - ya) * per))
    V = []
    for u in range(gx + 1):
        row = []
        for w in range(gy + 1):
            t, yy = ta + (tb - ta) * u / gx, ya + (yb - ya) * w / gy
            v = (yy - y0) / (y1 - y0)
            e = min(1.0, 5 * (t + 0.04), 4.0 * min(v + 0.03, 1.03 - v))
            lump = 0.55 + 0.35 * noise.noise(Vector((t * 5 + i * 7, yy * 0.9, 0))) + 0.22 * noise.noise(Vector((t * 17, yy * 3.1, i)))
            x, zz = slope_at(sx, z, front, t, load * e * lump + 0.03)
            row.append(bm.verts.new(Vector((x, yy, zz)) - mid))
        V.append(row)
    for u in range(gx):
        for w in range(gy):
            bm.faces.new((V[u][w], V[u + 1][w], V[u + 1][w + 1], V[u][w + 1]))
    return obj(name, bm, M["pumice"], smooth=True)


def gable(name, sx, y0, y1, z, m):
    """The wall goes on up under the roof to the ridge, as thick as y0 to y1."""
    bm = bmesh.new()
    P = [(WALL, z - 0.02), (WALL + DEPTH, z - 0.02), (WALL + DEPTH, z + 0.06), (WALL + DEPTH / 2, z + 0.06 + SLOPE * DEPTH / 2), (WALL, z + 0.06)]
    A, B = [bm.verts.new((sx * x, y0, zz)) for x, zz in P], [bm.verts.new((sx * x, y1, zz)) for x, zz in P]
    bm.faces.new(A); bm.faces.new(B[::-1])
    for k in range(5):
        bm.faces.new((A[k], B[k], B[(k + 1) % 5], A[(k + 1) % 5]))
    return obj(name, bm, m)


def roof(i, sx, y0, y1, z, M, wall, load=0.32, broken=False):
    """A whole tiled roof: a slope to the street, one to the back, a ridge with its own tiles between them, the gable walls
    up to it at both ends, rafters and a board under the eaves. The pumice on it is its own objects ("load{i}",
    "loadstones{i}"). broken: in slabs and beams that hang together until a shot lets them go."""
    if broken:
        PIECES.clear(); RAFTERS.clear()
        for g, yy in enumerate((y0 + 0.02, y1 - 0.3)):
            gable(f"gable{i}-{g}", sx, yy, yy + 0.28, z, wall)
        ny = 7
        for front, nt in ((True, 4), (False, 3)):
            for a in range(nt):
                for c in range(ny):
                    ta, tb, ya, yb = a / nt, (a + 1) / nt, lerp_(y0, y1, c / ny), lerp_(y0, y1, (c + 1) / ny)
                    x, zz = slope_at(sx, z, front, (ta + tb) / 2)
                    mid = Vector((x, (ya + yb) / 2, zz))
                    o = tiled(f"fall-roof{int(front)}{a}-{c}", sx, z, front, ya, yb, ta, tb, M, mid)
                    ld = blanket(f"fall-load{int(front)}{a}-{c}", i, sx, z, front, y0, y1, ya, yb, ta, tb, load, M, mid, gx=5, per=7)
                    o.location = ld.location = mid
                    PIECES.append((o, ld, mid.copy(), ta, front))
        for k in range(7):  # rafters, from the eaves to the ridge
            y = lerp_(y0 + 0.35, y1 - 0.35, k / 6)
            (xa, za), (xb, zb) = slope_at(sx, z, True, 0.02), slope_at(sx, z, True, 1.0)
            p = Vector(((xa + xb) / 2, y, (za + zb) / 2 - 0.2))
            o = kit.box((0, 0, 0), (math.hypot(xb - xa, zb - za), 0.2, 0.17), M["wood"], rot=(0, 0, 0), bevel=0.02, name=f"fall-rafter{k}")
            o.rotation_euler = (0, -sx * math.atan(SLOPE), 0)
            o.location = p
            RAFTERS.append((o, p.copy(), tuple(o.rotation_euler)))
        return
    for front in (True, False):
        nm = "" if front else "b"
        tiled(f"roof{i}{nm}", sx, z, front, y0, y1, 0.0, 1.0, M)
        blanket(f"load{i}{nm}", i, sx, z, front, y0, y1, y0, y1, 0.0, 1.0, load, M, gx=22 if front else 10)
    gable(f"gable{i}", sx, y0 + 0.02, y1 - 0.02, z, wall)
    xr, zr = slope_at(sx, z, True, 1.0)
    n = int((y1 - y0) / 0.46)
    for k in range(n):  # the ridge's own tiles
        kit.cyl((xr, zr + 0.02, -(y0 + (y1 - y0) * (k + 0.5) / n)), 0.15, (y1 - y0) / n * 1.06, M["tile"], rot=(math.pi / 2, 0, 0), seg=12, r2=0.125, name=f"roof{i}r")

    def spot(k, R):
        x, zz = slope_at(sx, z, R("f") < 0.75, R("t") ** 1.2, load * 0.6)
        return Vector((x, y0 + 0.15 + (y1 - y0 - 0.3) * R("y"), zz))
    stones(f"loadstones{i}", int(30 * (y1 - y0)), spot, (0.06, 0.32), M["pumice"], seed=f"rl{i}")
    xe, ze = slope_at(sx, z, True, 0.0)
    bx(xe + sx * 0.05, (y0 + y1) / 2, ze - 0.16, 0.06, y1 - y0, 0.2, M["wood"], bevel=0.01, name="eaves")
    for k in range(6):  # the rafters under the eaves
        bx(sx * (WALL - 0.22), y0 + (y1 - y0) * (k + 0.5) / 6, z + 0.12 - 0.16 - SLOPE * 0.2, 0.75, 0.12, 0.14, M["wood"], roll=sx * math.atan(SLOPE), bevel=0.015, name="beam")


AMPHORA = [(0.0, 0.0), (0.05, 0.02), (0.14, 0.22), (0.2, 0.5), (0.2, 0.66), (0.1, 0.8), (0.06, 0.95), (0.085, 1.0), (0.06, 1.0)]


def house(i, sx, y0, y1, h, wall, dado, kind, M, load=0.32):
    """One front: plaster with a painted band at the bottom, a door or a shop, small high windows, its roof."""
    yc, w = (y0 + y1) / 2, y1 - y0
    xw = sx * (WALL + 3.0)
    f = lambda y, z, d, hh, m, t=0.06, name="front": bx(sx * (WALL - t / 2 + 0.01), y, z, t, d, hh, m, bevel=0.012, name=name)  # a thing on the front
    off = (i % 3 - 1) * w * 0.2
    op0, op1 = (yc - 1.35, yc + 1.35) if kind == "shop" else (yc - 0.62 + off, yc + 0.62 + off)
    om = (op0 + op1) / 2
    oh = 2.45 if kind == "shop" else 2.35
    for a, b, z0, z1 in ((y0, op0, 0, h), (op1, y1, 0, h), (op0, op1, KERB + oh, h)):  # the wall round its opening
        bx(xw, (a + b) / 2, (z0 + z1) / 2, 6.0, b - a, z1 - z0, wall, bevel=0.02, name="wall")
    bx(sx * (WALL + 3.1), om, KERB + oh / 2, 4.6, op1 - op0 + 0.1, oh, M["dark"], bevel=0, name="inside")
    for a, b in ((y0, op0), (op1, y1)):
        f((a + b) / 2, KERB + 0.55, b - a, 1.1, dado)
        f((a + b) / 2, KERB + 1.13, b - a, 0.07, M["chalk"], 0.08)
    if kind == "shop":  # a food counter with its jars sunk in, an awning over it
        bx(sx * (WALL + 0.32), yc - 0.45, KERB + 0.48, 0.62, 1.7, 0.96, M["counter"], bevel=0.04, name="counter")
        bx(sx * (WALL + 0.32), yc - 0.45, KERB + 0.99, 0.74, 1.82, 0.08, M["marble"], bevel=0.02, name="counter-top")
        for k in range(3):
            kit.lathe((sx * (WALL + 0.32), KERB + 1.02, -(yc - 1.0 + 0.55 * k)), [(0.19, 0.0), (0.21, 0.06), (0.15, 0.07), (0.13, -0.05), (0.0, -0.06)], M["clay"], seg=24, name="jar")
        aw = M["cloth"][i % len(M["cloth"])]
        for k in range(8):  # striped cloth, sagging
            u = (k + 0.5) / 8
            bx(sx * (WALL - 0.62), yc - 1.5 + 3.0 * u, KERB + 2.5 - 0.05 * math.sin(math.pi * u), 1.35, 0.379, 0.03, aw if k % 2 else M["chalk"], roll=sx * 0.2, bevel=0.005, name="awning")
        for s in (-1.48, 1.48):
            kit.cyl((sx * (WALL - 1.22), KERB + 1.18, -(yc + s)), 0.035, 2.36, M["wood"], seg=8, name="awning-pole")
    else:  # a double door in its frame
        for s in (-1, 1):
            bx(sx * (WALL + 0.12), om + s * 0.31, KERB + 1.12, 0.07, 0.58, 2.2, M["door"], bevel=0.02, name="door")
            for k in range(3):
                bx(sx * (WALL + 0.07), om + s * 0.31, KERB + 0.45 + 0.68 * k, 0.04, 0.4, 0.5, M["wood"], bevel=0.02, name="door-panel")
            f(om + s * 0.72, KERB + 1.2, 0.2, 2.4, M["stone"], 0.14, "door-frame")
        f(om, KERB + 2.48, 1.8, 0.2, M["stone"], 0.18, "lintel")
    nw = 2 if w > 5 else 1
    for k in range(nw):  # small windows up high with bars
        yy, zz = y0 + w * (k + 0.5) / nw, h - 0.85
        f(yy, zz, 0.62, 0.72, M["dark"], 0.03, "window")
        for s in (-1, 1):
            f(yy + s * 0.36, zz, 0.1, 0.86, M["stone"], 0.1, "window-frame")
            f(yy, zz + s * 0.4, 0.86, 0.1, M["stone"], 0.12, "window-frame")
        for s in (-0.15, 0.0, 0.15):
            f(yy + s, zz, 0.035, 0.7, M["wood"], 0.07, "window-bar")
    if kind == "balcony":  # an upper floor with a wooden balcony over the pavement
        bx(sx * (WALL - 0.5), yc, 2.95, 1.05, w * 0.7, 0.14, M["wood"], bevel=0.02, name="balcony")
        for k in range(int(w * 0.7 / 0.28)):
            bx(sx * (WALL - 0.98), yc - w * 0.35 + 0.14 + 0.28 * k, 3.4, 0.05, 0.06, 0.8, M["wood"], bevel=0.01, name="balcony-post")
        bx(sx * (WALL - 0.98), yc, 3.84, 0.1, w * 0.7, 0.08, M["wood"], bevel=0.02, name="balcony-rail")
    roof(i, sx, y0 + 0.02, y1 - 0.02, h, M, wall, load=load, broken=i == BREAK)
    if i == BREAK:
        bx(sx * (WALL + 3.0), yc, h + 0.01, 5.4, w - 0.6, 0.04, M["dark"], bevel=0, name="inside-top")  # what is under it: the dark of the room
    HOUSES.append((sx, y0, y1, h))


def vesuvius(top=118.0, dist=330.0):
    """The mountain as it was: one tall cone, vineyards low, bare rock high, its head gone into the column."""
    at = Vector((-18.0, dist, -6.0))
    bm = bmesh.new()
    nr, na = 60, 220
    V = []
    col = bm.verts.layers.float_color.new("Col")
    for r in range(nr + 1):
        t = r / nr
        rad, h = 9 + 265 * t ** 1.25, top * (1 - t) ** 1.55
        row = []
        for a in range(na):
            th = 2 * math.pi * a / na
            p = Vector((math.cos(th) * rad, math.sin(th) * rad, 0))
            gully = 0.5 + 0.5 * math.sin(th * 17 + 2.5 * noise.noise(Vector((math.cos(th) * 3, math.sin(th) * 3, t * 2))))
            v = bm.verts.new(at + p + Vector((0, 0, h * (1 - 0.16 * gully * (0.25 + t)) + 6.0 * noise.noise(p * 0.03) * min(1, 3 * t) + 2.2 * noise.noise(p * 0.11))))
            n1, n2 = noise.noise(p * 0.05), noise.noise(p * 0.16)
            rock = mixc("#453C38", "#8C7458", 0.5 + n2 - 0.5 * gully)                   # bare rock near the top, dark in the gullies
            green = mixc("#37482C", "#7E7C3A", 0.5 + 0.9 * n1 + 0.5 * n2)                # vineyards and fields lower down
            c = mixc(rock, green, (t - 0.34 + 0.22 * n1 + 0.1 * n2) / 0.12)
            v[col] = mixc(c, "#B8AC9C", (0.16 - t + 0.05 * n2) / 0.08)                   # fresh ash round the mouth
            row.append(v)
        V.append(row)
    for r in range(nr):
        for a in range(na):
            bm.faces.new((V[r][a], V[r + 1][a], V[r + 1][(a + 1) % na], V[r][(a + 1) % na]))
    obj("far-vesuvius", bm, painted("po-slope"), smooth=True)
    return at + Vector((0, 0, top * 0.97))


def puffs(name, blobs, seed, light="#8F827A", dark="#262228", m=None, fine=4):
    """Boiling ash: each (centre, radius) a lump covered in smaller lumps, all one mesh."""
    bm = bmesh.new()
    col = bm.verts.layers.float_color.new("Col")
    for i, (c, r) in enumerate(blobs):
        for q in bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=r, matrix=Matrix.Translation(c))["verts"]:
            n = (q.co - c).normalized()
            s = q.co * (1.6 / r) + Vector((seed * 3.7, i * 1.3, 0))
            # round lumps with sharp creases between them: a cauliflower
            d1, d2 = noise.voronoi(s)[0][0], noise.voronoi(s * 2.3)[0][0]
            q.co += n * r * (0.34 * (0.6 - d1) + 0.14 * (0.5 - d2))
            q[col] = mixc(light, dark, 1.0 * d1 + 0.6 * d2 - 0.12 - 0.3 * n.z)  # dark in the creases, dusty on top
    return obj(name, bm, m or bpy.data.materials.get("puff-ash") or painted("puff-ash"), smooth=True)


def column(foot, when="day"):
    """The eruption: a stem straight up out of the mountain, then a flat crown that spreads over the town (the "pine
    tree" in Pliny's letter)."""
    R = lambda k: kit.rnd("co" + k)
    b = []
    for i in range(30):
        t = i / 29
        rad = 13 + 17 * t ** 1.6 + 5 * math.exp(-t * 18)
        for k in range(2):
            a = math.pi * k + i * 1.13
            b.append((foot + Vector((math.cos(a) * rad * 0.55, math.sin(a) * rad * 0.55, -4 + 205 * t)), rad * (0.8 + 0.35 * R(f"s{i}{k}"))))
    for i in range(66):  # the crown, leaning toward us (the wind blew south-east, over Pompeii)
        a, d = R(f"a{i}") * 6.283, R(f"d{i}") ** 0.6
        b.append((foot + Vector((math.cos(a) * 190 * d, -60 + math.sin(a) * 205 * d, 205 + 26 * (1 - d) + 12 * R(f"z{i}"))), 28 + 24 * R(f"r{i}") * (1.2 - 0.5 * d)))
    if when == "night":
        return puffs("far-column", b, 1)
    m = painted("puff-dayash")  # by day and at dawn the sun goes into it: brown-grey, never black
    N, L = m.node_tree.nodes, m.node_tree.links
    q = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    L.new(next(n for n in N if n.type == "ATTRIBUTE").outputs["Color"], q.inputs["Emission Color"])
    q.inputs["Emission Strength"].default_value = 0.16
    return puffs("far-column", b, 1, light="#B4A496", dark="#58483F", m=m)


def materials():
    mt = kit.mat
    return dict(
        basalt=mt("po-basalt", "#A29A92", rough=0.6, noise=0.4, bump=0.5, scale=1.3), seam=mt("po-seam", "#4A443E", rough=0.95),
        kerb=mt("po-kerb", "#8E8778", rough=0.85, noise=0.35, bump=0.5, scale=1.4), path=mt("po-path", "#D0B68C", rough=0.92, noise=0.3, bump=0.4, scale=1.1),
        ochre=mt("po-ochre", "#EDA832", rough=0.9, noise=0.28, bump=0.25, scale=0.8), cream=mt("po-cream", "#F4E4BE", rough=0.9, noise=0.25, bump=0.25, scale=0.7),
        chalk=mt("po-chalk", "#EFE9DA", rough=0.9, noise=0.15, scale=1.2), sea=mt("po-sea", "#2C8CA0", rough=0.85, noise=0.3, bump=0.2, scale=0.9),
        umber=mt("po-umber", "#8A5230", rough=0.88, noise=0.3, bump=0.2, scale=1.0), slate=mt("po-slate", "#3A5484", rough=0.85, noise=0.25, scale=1.0),
        tile=mt("po-tile", "#D27A44", rough=0.85, noise=0.4, bump=0.3, scale=1.6), pumice=mt("po-pumice", "#DAD4C8", rough=0.95, noise=0.35, bump=0.8, scale=5.0),
        wood=mt("po-wood", "#5E4028", rough=0.8, noise=0.35, bump=0.3, scale=3.0), door=mt("po-door", "#1F7A86", rough=0.7, noise=0.25, bump=0.2, scale=2.0),
        stone=mt("po-stone", "#BDB39C", rough=0.85, noise=0.25, bump=0.3, scale=2.0), dark=mt("po-dark", "#15110F", rough=0.9),
        counter=mt("po-counter", "#C98B3C", rough=0.8, noise=0.3, scale=2.0), marble=mt("po-marble", "#E8E4DA", rough=0.35, noise=0.2, scale=2.5),
        clay=mt("po-clay", "#A8623C", rough=0.75, noise=0.25, bump=0.15, scale=4.0), field=mt("po-field", "#7FA04A", rough=0.95, noise=0.4, bump=0.3, scale=0.06),
        cloth=[mt("po-cloth-a", "#2F7F93", rough=0.95), mt("po-cloth-b", "#C88A2C", rough=0.95), mt("po-cloth-c", "#4C5C86", rough=0.95)])


PLAN = [  # side, then each house: length along the street, eaves height, wall, dado, what it is, pumice on it
    (-1, [(6.2, 4.4, "cream", "slate", "door", 0.30), (5.4, 3.7, "ochre", "umber", "shop", 0.40), (6.6, 5.3, "cream", "sea", "balcony", 0.34), (5.2, 4.0, "ochre", "slate", "door", 0.42),
          (6.0, 4.8, "cream", "umber", "shop", 0.36), (6.4, 4.2, "ochre", "sea", "door", 0.4), (6.0, 5.0, "cream", "slate", "door", 0.36)]),
    (1, [(5.6, 3.9, "ochre", "sea", "shop", 0.38), (6.4, 5.0, "cream", "umber", "door", 0.34), (5.6, 4.1, "ochre", "slate", "door", 0.44), (6.8, 5.4, "cream", "sea", "balcony", 0.32),
         (5.2, 3.8, "ochre", "umber", "shop", 0.42), (6.2, 4.9, "cream", "slate", "door", 0.36), (6.0, 4.3, "ochre", "sea", "door", 0.4)])]


def build(when="day", brk=None):
    global BREAK
    BREAK = brk
    M = materials()
    HOUSES.clear()
    paving(M)
    for sx in (-1, 1):  # the pavements and their kerb stones
        bx(sx * ((ROAD + WALL) / 2 + 0.1), (Y0 + Y1) / 2, KERB / 2 - 0.06, WALL - ROAD - 0.1, Y1 - Y0 + 6, KERB + 0.1, M["path"], name="ground-path")
        y, k = Y0 - 3, 0
        while y < Y1 + 3:
            L = 0.8 + 0.7 * kit.rnd(f"kb{sx}{k}")
            bx(sx * (ROAD + 0.14), y + L / 2, KERB / 2, 0.3, L - 0.03, KERB + 0.06 + 0.04 * kit.rnd(f"kh{sx}{k}"), M["kerb"], bevel=0.04, name="ground-kerb")
            y, k = y + L, k + 1
    for sy in (-5.0, 31.5):  # the stepping stones people crossed on, gaps left for cart wheels
        for x in (-1.45, 0.0, 1.45):
            bx(x, sy, 0.13, 0.72, 0.44, 0.3, M["kerb"], yaw=0.1 * x, bevel=0.1, name="ground-step")
    n = 0
    for sx, row in PLAN:
        y = Y0
        for L, h, wall, dado, kind, load in row:
            house(n, sx, y, y + L, h, M[wall], M[dado], kind, M, load)
            y, n = y + L + 0.06, n + 1
    # the gate at the end: two doors for people, a tall arch for carts
    for x, w in ((-3.4, 1.6), (3.4, 1.6), (-1.75, 0.7), (1.75, 0.7)):
        bx(x, GATE_Y, 2.4, w, 2.4, 4.8, M["stone"], bevel=0.05, name="gate")
    bx(0, GATE_Y, 5.2, 8.6, 2.4, 1.0, M["stone"], bevel=0.05, name="gate-top")
    bx(0, GATE_Y, 5.8, 9.0, 2.7, 0.24, M["kerb"], bevel=0.04, name="gate-cornice")
    for k in range(9):
        a = math.pi * (k + 0.5) / 9
        bx(1.5 * math.cos(a), GATE_Y, 3.5 + 1.25 * math.sin(a), 0.5, 2.46, 0.34, M["kerb"], roll=a - math.pi / 2, bevel=0.03, name="gate-arch")
    for s in (-1, 1):
        bx(s * 14, GATE_Y, 2.3, 19, 1.6, 4.6, M["stone"], bevel=0.05, name="town-wall")
    bx(0, 190, -0.5, 900, 310, 0.6, M["field"], bevel=0, name="ground-field")
    # the life of the street: a fountain, jars, a cart left standing
    bx(2.75, 8.6, 0.62, 1.0, 1.5, 0.72, M["kerb"], bevel=0.06, name="fountain")
    bx(2.75, 8.6, 0.96, 0.74, 1.22, 0.08, M["sea"], bevel=0.0, name="fountain-water")
    bx(3.2, 8.6, 1.15, 0.3, 0.5, 1.1, M["stone"], bevel=0.05, name="fountain-post")
    for x, y, ln in ((-3.5, 2.0, 0.12), (-3.45, 2.5, 0.16), (-3.55, 1.55, 0.1), (3.5, -4.0, -0.12), (3.52, -4.5, -0.15), (-3.5, 14.0, 0.14), (3.5, 19.5, -0.14)):
        kit.lathe((x, KERB, -y), AMPHORA, M["clay"], seg=20, name="amphora", rot=(0, 0, ln))
    cx, cy = 1.4, 11.6
    bx(cx, cy, 0.95, 1.35, 2.3, 0.12, M["wood"], bevel=0.02, name="cart")
    for s in (-1, 1):
        bx(cx + s * 0.66, cy, 1.2, 0.07, 2.3, 0.42, M["wood"], bevel=0.02, name="cart-side")
        kit.cyl((cx + s * 0.8, 0.62, -cy), 0.6, 0.1, M["wood"], rot=(0, 0, math.pi / 2), seg=22, name="cart-wheel", bevel=0.02)

    def lie(k, R):  # what has come down so far: drifts against the kerbs, stones all over the road
        x = (1 if R("x") > 0.5 else -1) * (ROAD - 0.05 - 0.5 * R("u") ** 2) if R("k") < 0.6 else (R("x") - 0.5) * 2 * (WALL - 0.15)
        return Vector((x, Y0 + (Y1 - Y0) * R("y"), (KERB if abs(x) > ROAD else 0.03) + 0.03))
    stones("ground-pumice", 2600, lie, (0.03, 0.16), M["pumice"], seed="lie")
    foot = vesuvius()
    column(foot, when)
    if when == "night":  # embers in the mouth of the mountain light the foot of the column
        for dx, dz, e in ((-26, 8, 5.0e5), (24, 26, 3.2e5)):
            kit.light("POINT", (foot.x + dx, foot.z + dz, -(foot.y - 42)), "#FF8A3C", e, size=12, name="ember-light", shadow=False)
    sky_light(when)
    return M


def sky_light(when):
    if when == "day":  # about two in the afternoon: blue sky still, on the side the wind does not blow the ash to
        sd = (0.5, 0.86, 0.5)  # three.js axes: from the right, behind the camera
        if not kit.hdri_sky(None, cam_k=1.0, light_k=0.75, sat=1.35, tint="#BFD8FF", sun_dir=sd, drift=0.6, path=SKY):
            kit.sky("#BFE0F4", "#6FB0E4", "#2468B8", strength=1.0, sun_dir=sd, sun_col="#FFF0CC", glow=0.2)
        kit.sun(tuple(-v for v in sd), "#FFE6B8", 7.5, angle=1.6)
        kit.sun((0.7, -0.3, 0.6), "#9CB8F0", 1.5, angle=30.0, shadow=False)
    elif when == "dawn":
        sd = (0.75, 0.12, -0.66)
        kit.sky("#FFB070", "#B08AA0", "#3E5078", strength=1.0, sun_dir=sd, sun_col="#FFC890", glow=0.5)
        kit.sun(tuple(-v for v in (0.9, 0.35, 0.1)), "#FFB078", 4.2, angle=2.0)
        kit.sun((0.5, -0.5, -0.7), "#7C86C0", 1.6, angle=8.0, shadow=False)
        kit.haze((0, 40, -190), (700, 100, 330), "#C89A88", 0.0008, anis=0.4)
    else:  # before dawn: moonlight, lamps in the hands of the people
        sd = (-0.5, 0.55, -0.6)
        kit.sky("#6A6288", "#3C4670", "#1A2038", strength=1.5, sun_dir=sd, sun_col="#8FA8E0", glow=0.1)
        kit.sun(tuple(-v for v in sd), "#9AB0F0", 3.2, angle=2.5)
        kit.haze((0, 40, -190), (700, 100, 330), "#4A4660", 0.001, anis=0.4)
        flame = kit.emissive("po-flame", "#FFC060", 9.0)
        for sx, y in ((-1, -1.2), (1, 2.4), (-1, 6.0), (1, 11.5), (-1, 15.5), (1, 22.0), (-1, 27.0)):  # oil lamps on brackets by the doors
            x = sx * (WALL - 0.42)
            bx(sx * (WALL - 0.2), y, 2.36, 0.44, 0.05, 0.05, bpy.data.materials["po-wood"], bevel=0.01, name="lamp-arm")
            kit.lathe((x, 2.1, -y), [(0.0, 0.0), (0.09, 0.01), (0.13, 0.06), (0.1, 0.11), (0.0, 0.12)], bpy.data.materials["po-clay"], seg=20, name="lamp")
            kit.lathe((x, 2.21, -y), [(0.0, 0.0), (0.035, 0.03), (0.028, 0.08), (0.0, 0.15)], flame, seg=12, name="lamp-flame")
            kit.light("POINT", (x - sx * 0.1, 2.32, -y), "#FF9C48", 170, size=0.12, name="lamp-light")
