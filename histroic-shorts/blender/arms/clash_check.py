# Run the intersection check on a built set: which frames have bodies passing through bodies, and which parts.
#   blender -b out/arms/v5/shore/shore.blend -P blender/arms/clash_check.py -- 0-112,414-714 [step]
import os, sys, types
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE, os.path.join(HERE, "shots")]
from v4common import clash, HANDS_RE, BODY_RE

argv = sys.argv[sys.argv.index("--") + 1:]
step = int(argv[1]) if len(argv) > 1 else 1
frames = []
for r in argv[0].split(","):
    a, b = (r.split("-") + [r])[:2]
    frames += list(range(int(a), int(b) + 1, step))
chars = []
for ob in bpy.data.objects:
    if ob.type == "ARMATURE":
        parts = [o for o in bpy.data.objects if o.parent == ob and o.type == "MESH"]
        chars.append(types.SimpleNamespace(name=ob.name, rig=types.SimpleNamespace(ob=ob, parts=parts)))
for nm in ("formula-v4", "cure"):  # the flask in a hand: a body of its own for the check
    body = bpy.data.objects.get(nm)
    if body:
        parts = [o for o in bpy.data.objects if o.type == "MESH" and (o == body or o.parent == body)]
        chars.append(types.SimpleNamespace(name="flask", rig=types.SimpleNamespace(ob=body, parts=parts)))
selfs = [(ch, HANDS_RE, BODY_RE) for ch in chars]
selfs += [(ch, r"^(hair\d+[ab]|lock-?\d+[ab]|top\d+)$", r"^(collar|lining)$") for ch in chars if ch.name == "morbius"]
clash(chars, frames, selfs)
