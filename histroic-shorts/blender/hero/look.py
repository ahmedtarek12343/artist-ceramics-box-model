"""Look at a hero in an empty studio:  blender -b --factory-startup assets/hero/spidey.blend -P blender/hero/look.py -- <out.png> [view front|q|back|face|hand] [percent] [mood]"""
import bpy, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index("--") + 1:]; OUT, V, PC, MOOD = (A + ["q", "50", ""][len(A) - 1:])[:4]
sc = bpy.context.scene; T = {"front": ((0, -5.2, 1.15), (0, 0, 0.92), 78), "q": ((-2.9, -4.3, 1.35), (0, 0, 0.92), 82), "back": ((2.2, 4.7, 1.3), (0, 0, 0.92), 82), "face": ((-0.55, -1.75, 1.72), (0, -0.02, 1.63), 70), "chest": ((0.35, -2.2, 1.5), (0, 0, 1.35), 62), "hand": ((1.1, -1.3, 1.2), (0.52, 0, 1.02), 70)}[V]
c = bpy.data.objects.new("cam", bpy.data.cameras.new("c")); sc.collection.objects.link(c); c.location = T[0]; c.rotation_euler = (Vector(T[1]) - c.location).to_track_quat("-Z", "Y").to_euler(); c.data.lens = T[2]; sc.camera = c
bpy.ops.mesh.primitive_plane_add(size=40); fl = bpy.context.object; m = bpy.data.materials.new("f"); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs[0].default_value = (0.32, 0.55, 0.72, 1); fl.data.materials.append(m)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.36, 0.60, 0.80, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
for n, e, s, p, col in (("key", 420, 1.6, (-2.6, -3.2, 3.8), (1, 0.95, 0.88)), ("rim", 520, 1.2, (2.6, 2.8, 3.0), (0.75, 0.88, 1)), ("fill", 90, 3, (3.2, -3, 1.4), (0.85, 0.92, 1))):
    l = bpy.data.lights.new(n, "AREA"); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new(n, l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.1)) - o.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
for o in bpy.data.objects:
    if MOOD and o.type == "MESH" and o.data.shape_keys and MOOD in o.data.shape_keys.key_blocks: o.data.shape_keys.key_blocks[MOOD].value = 1
r = sc.render; r.engine = "BLENDER_EEVEE"; r.resolution_x, r.resolution_y, r.resolution_percentage = 1080, 1920, int(PC); sc.eevee.taa_render_samples = 32; sc.eevee.use_raytracing = True; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - High Contrast"
r.filepath = OUT; bpy.ops.render.render(write_still=True)
