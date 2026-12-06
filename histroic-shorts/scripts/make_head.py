#!/usr/bin/env python3
"""Pack the ICT-FaceKit head (MIT licence, USC Institute for Creative Technologies) for the 3D heroes.

  python3 scripts/make_head.py <folder with generic_neutral_mesh.obj, ex/*.obj, id/*.obj>

Writes public/models/head/head.bin (+ head.json): the split, triangulated head, its parts, and every
expression / identity shape as offsets from the neutral head. Lengths are centimetres, +y up, +z forward.
"""
import json
import os
import sys

import numpy as np

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "models", "head")
# material in the file -> our part (None: left out)
PART = {
    "M_Face": "face", "M_BackHead": "back", "M_GumsTongue": "gums", "M_Teeth": "teeth",
    "M_ScleraLeft": "white", "M_ScleraRight": "white", "M_IrisLeft": "iris", "M_IrisRight": "iris",
    "M_EyeLashes": "lash", "M_LacrimalFluid": None, "M_EyeBlend": None, "M_EyeOcclusion": None,
}
ORDER = ["face", "back", "socket", "eyesock", "gums", "teeth", "white", "iris", "lash"]


def read_v(path):
    out = []
    with open(path) as f:
        for line in f:
            if line.startswith("v "):
                p = line.split()
                out.append((float(p[1]), float(p[2]), float(p[3])))
    return np.array(out, dtype=np.float64)


def read_full(path):
    v, vt, faces, m = [], [], [], None
    with open(path) as f:
        for line in f:
            if line.startswith("v "):
                p = line.split()
                v.append((float(p[1]), float(p[2]), float(p[3])))
            elif line.startswith("vt "):
                p = line.split()
                vt.append((float(p[1]), float(p[2])))
            elif line.startswith("usemtl"):
                m = line.split()[1]
            elif line.startswith("f "):
                faces.append((m, [tuple(int(x) - 1 for x in c.split("/")[:2]) for c in line.split()[1:]]))
    return np.array(v), np.array(vt), faces


V, VT, FACES = read_full(os.path.join(SRC, "generic_neutral_mesh.obj"))
NV = len(V)

split = {}  # (v, vt) -> new index
orig, uv = [], []
tris = {k: [] for k in ORDER}


def corner(c):
    if c not in split:
        split[c] = len(orig)
        orig.append(c[0])
        u, v = VT[c[1]]
        uv.append((u - np.floor(u), v - np.floor(v)))
    return split[c]


for m, cs in FACES:
    part = PART[m]
    if part is None:
        continue
    if part == "back":
        # the mouth and eye sockets share the material: tell them apart by vertex number
        if cs[0][0] > 13293:
            part = "eyesock"
        elif cs[0][0] > 11247:
            part = "socket"
    idx = [corner(c) for c in cs]
    for k in range(1, len(idx) - 1):
        tris[part] += [idx[0], idx[k], idx[k + 1]]

orig = np.array(orig, dtype=np.uint32)
blob = bytearray()
meta = {"count": int(len(orig)), "verts": int(NV), "groups": [], "shapes": {}, "landmarks": {}}


def put(arr):
    while len(blob) % 4:
        blob.append(0)
    off = len(blob)
    blob.extend(arr.tobytes())
    return off


meta["position"] = put(V[orig].astype(np.float32))
meta["uv"] = put(np.array(uv, dtype=np.float32))
meta["orig"] = put(orig)
index = []
for k in ORDER:
    meta["groups"].append({"part": k, "start": len(index), "count": len(tris[k])})
    index += tris[k]
meta["index"] = put(np.array(index, dtype=np.uint32))
meta["indexCount"] = len(index)

for folder, dense in (("ex", False), ("id", True)):
    d = os.path.join(SRC, folder)
    if not os.path.isdir(d):
        continue
    for name in sorted(os.listdir(d)):
        if not name.endswith(".obj"):
            continue
        delta = read_v(os.path.join(d, name)) - V
        if dense:
            scale = float(np.abs(delta).max()) / 32767.0
            meta["shapes"][name[:-4]] = {"dense": put(np.round(delta / scale).astype(np.int16)), "scale": scale}
        else:
            ids = np.nonzero(np.abs(delta).max(axis=1) > 2e-4)[0].astype(np.uint32)
            meta["shapes"][name[:-4]] = {"n": int(len(ids)), "ids": put(ids), "delta": put(delta[ids].astype(np.float32))}



def hairline(theta):
    """Height (cm) of the hairline at an angle round the head: 0 = straight ahead, 180 = the back of the neck."""
    pts = [(0, 10.5), (10, 10.75), (28, 11.0), (42, 11.0), (54, 9.6), (63, 7.2), (70, 4.4), (75, 3.0), (79, 3.4), (84, 6.7), (104, 6.6), (112, 3.4), (124, -1.2), (140, -3.4), (180, -4.4)]
    return np.interp(theta, [a for a, _ in pts], [b for _, b in pts])


def scalp(P):
    """0..1 for points (n, 3) of the head: how far inside the hair they are."""
    theta = np.degrees(np.arctan2(np.abs(P[..., 0]), P[..., 2] - 0.5))
    k = np.clip((P[..., 1] - hairline(theta)) / 0.9, 0, 1)
    k = k * k * (3 - 2 * k)
    # never the ears (they stand out sideways from the skull)
    ear = (np.abs(P[..., 0]) > 8.0) & (P[..., 1] < 6.8) & (P[..., 2] < 4.6) & (P[..., 2] > -4.5)
    return np.where(ear, 0.0, k)


W = np.zeros(NV, dtype=np.float32)
W[:11248] = scalp(V[:11248])
meta["scalp"] = put(W)

# where the features are on the face texture (u, v), from the 68 landmark vertices
LM = [1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914, 2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075, 1147, 4269, 3360, 1507, 1542, 1537, 1528, 1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841, 5702, 5711, 5533, 6216, 6207, 6470, 5517, 59]
first = {}
for i, o in enumerate(orig):
    first.setdefault(int(o), i)
meta["landmarks"] = {"uv": [[round(float(x), 5) for x in uv[first[i]]] for i in LM], "xyz": [[round(float(x), 3) for x in V[i]] for i in LM]}

os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "head.bin"), "wb") as f:
    f.write(bytes(blob))
with open(os.path.join(OUT, "head.json"), "w") as f:
    json.dump(meta, f)
if "--tex" in sys.argv:
    import make_head_tex

    make_head_tex.bake(V, VT, FACES, PART, meta["landmarks"]["uv"], scalp, OUT)
print("vertices", len(orig), "triangles", len(index) // 3, "shapes", len(meta["shapes"]), "bytes", len(blob))
for g in meta["groups"]:
    print(" ", g)
