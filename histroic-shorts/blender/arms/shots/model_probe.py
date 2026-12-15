import os, sys
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "lib"), os.path.join(HERE, ".."), HERE]
import cast_arms as A
mb = A.Morbius()
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
def pts(names):
    out = []
    for o in mb.rig.parts:
        nm = o.name[len(mb.name) + 1:]
        if o.type == "MESH" and nm in names or (o.type == "MESH" and any(nm.startswith(p) for p in names if p.endswith("*") and nm.startswith(p[:-1]))):
            eo = o.evaluated_get(dg); me = eo.to_mesh()
            out += [eo.matrix_world @ v.co for v in me.vertices]
            eo.to_mesh_clear()
    return out
head = pts(["head", "hair"]); strands = pts(["hair*", "lock*", "top*"]); lin = pts(["lining"])
print("PROBE head_z0", round(mb.head_z0, 3), "head_r", round(mb.head_r, 3), "neck_z", round(mb.neck_z, 3), "H", mb.H)
for z in [1.40 + 0.03 * i for i in range(12)]:
    def ext(P):
        s = [p for p in P if abs(p.z - z) < 0.015]
        if not s: return None
        return (round(max(abs(p.x) for p in s), 3), round(min(p.y for p in s), 3), round(max(p.y for p in s), 3))
    print("PROBE z", round(z, 2), "head+cap", ext(head), "strands", ext(strands), "lining(x,ymin,ymax)", ext(lin),
          "lining back min y", round(min((p.y for p in lin if abs(p.z - z) < 0.015 and abs(p.x) < 0.03), default=0), 3))
