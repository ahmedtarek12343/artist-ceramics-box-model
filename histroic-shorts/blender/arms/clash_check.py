# Run the checks on a built set, every frame: bodies passing through bodies, bodies passing through the SET (benches,
# walls, posts: the owner saw the Lizard inside the lab's props in v6, which the old check never looked at), and
# teleports: a body that jumps between two frames faster than its neighbours' speed explains.
#   blender -b out/arms/v5/shore/shore.blend -P blender/arms/clash_check.py -- 0-112,414-714 [step] [shot=<a..g>]
# shot=: the frames are the new recording's; each is checked at the v7 moment shown there (scripts/arms_warp.py)
import os, re, sys, types
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "lib"), HERE, os.path.join(HERE, "shots")]
from v4common import clash, HANDS_RE, BODY_RE, _bvh, _parts, _ink, _tree

argv = sys.argv[sys.argv.index("--") + 1:]
step = int(argv[1]) if len(argv) > 1 else 1
frames = []
for r in argv[0].split(","):
    a, b = (r.split("-") + [r])[:2]
    frames += list(range(int(a), int(b) + 1, step))
nums = frames[:]
for o in argv:
    if o.startswith("shot="):
        sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts"))
        from arms_warp import warp
        frames = [warp(f, o[5:]) for f in frames]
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


# ------------------------------------------------------------------ against the set
SOFT = re.compile(r"^(sand|wetsand|floor|sea|foam|dune|moon|moonpath|sky|haze|grass|rug|deck|boards?|ground|porch-floor|web|splash|drop|splat|liq|glow|curtain|plaza|inlay|spoke|rock|stars|bowl|road|scorch|dash|kerb|line|air-|dust|drop-|cloud|held-|far-|zap|wire)")  # the last ones: the Hal Jordan sets' ground
own = {o.name for ch in chars for o in ch.rig.parts} | {ch.rig.ob.name for ch in chars}
loose = re.compile(r"^(formula|cure|dropper|vial|beaker-held)")
rig_names = tuple(ch.name + "-" for ch in chars)
hard = [o for o in bpy.data.objects if o.type == "MESH" and o.name not in own and not o.name.startswith(rig_names) and not SOFT.match(o.name) and not loose.match(o.name)
        and (o.parent is None or o.parent.name not in own)]
sc = bpy.context.scene
bodies = [ch for ch in chars if ch.name != "flask"]
_ink(bodies, False)
sc.frame_set(int(frames[0]))
dg = bpy.context.evaluated_depsgraph_get()
def moves(o):  # it, or what it hangs on, is animated: measured on every frame (a lid that opens, a prop that falls)
    return bool(o and (o.animation_data and o.animation_data.action or o.constraints or moves(o.parent)))


still, moving = [o for o in hard if not moves(o)], [o for o in hard if moves(o)]
ST, so = _bvh(still, dg)
print(f"SETCLASH set: {len(still)} still, {len(moving)} moving")
bad, prev, vel = 0, {}, {}
for n, f in zip(nums, frames):  # n: the frame's own number
    sc.frame_set(int(f // 1), subframe=f % 1)
    dg = bpy.context.evaluated_depsgraph_get()
    live = [ch for ch in bodies if ch.rig.ob.matrix_world.to_scale().x > 0.01]
    MT, mo = _bvh([o for o in moving if not o.hide_render], dg) if moving else (None, [])
    for ch in live:
        T, oa = _tree(ch, dg)
        what = {}
        for tree, names in ((ST, so), (MT, mo)):
            for a, b in T.overlap(tree) if tree else ():
                k = (oa[a], names[b])
                what[k] = what.get(k, 0) + 1
        if what:
            bad += 1
            print(f"SETCLASH {n}: " + "  ".join(f"{a}/{b}:{n}" for (a, b), n in sorted(what.items(), key=lambda t: -t[1])[:4]))
    if step == 1:
        for ch in live:  # teleports: the chest's step against the steps before and after it
            p = ch.rig.ob.matrix_world @ ch.rig.ob.pose.bones["chest"].head
            if ch.name in prev and prev[ch.name][0] == n - 1:
                v = (p - prev[ch.name][1]).length / ch.rig.ob.matrix_world.to_scale().x
                vel.setdefault(ch.name, {})[n] = v
            prev[ch.name] = (n, p)
print(f"SETCLASH total: {bad} character-frames of {len(frames)}")
jumps = 0
for nm, V in vel.items():
    for f, v in V.items():
        near = [V[g] for g in (f - 2, f - 1, f + 1, f + 2) if g in V]
        if near and v > 0.16 and v > 2.2 * max(near):
            jumps += 1
            print(f"TELEPORT {nm} {f}: {v:.2f} m in one frame (neighbours at most {max(near):.2f})")
    top = max(V, key=V.get)
    print(f"SPEED {nm}: fastest {V[top]:.2f} m a frame at {top}")
print("TELEPORT total:", jumps)
