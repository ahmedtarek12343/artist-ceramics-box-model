"""A bare man with a skeleton, out of MPFB (MakeHuman for Blender; what it makes is CC0), kept as assets/hero/body.blend so that nothing else needs the add-on.
   BLENDER_USER_EXTENSIONS=C:/heroic-studio/blender_ext blender -b --factory-startup -P blender/hero/body.py -- assets/hero/body.blend"""
import bpy, sys, addon_utils
OUT = sys.argv[sys.argv.index("--") + 1]
addon_utils.enable("bl_ext.blender_org.mpfb", default_set=True)
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
d = TargetService.get_default_macro_info_dict(); print(d)
d.update(gender=1.0, age=0.5, muscle=0.86, weight=0.40, proportions=0.95, height=0.56)
# detailed_helpers: the joint markers the skeleton is fitted to
b = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=d)
TargetService.bake_targets(b)
HumanService.add_builtin_rig(b, "mixamo", import_weights=True)
rig = b.parent or next(o for o in bpy.data.objects if o.type == "ARMATURE")
print("body", len(b.data.vertices), tuple(b.dimensions), [m.type for m in b.modifiers], "groups", len(b.vertex_groups)); print("bones", [x.name for x in rig.data.bones]); print("uv", [u.name for u in b.data.uv_layers])
print("other groups", [g.name for g in b.vertex_groups if g.name not in rig.data.bones][:60])
b.name, rig.name = "body", "rig"
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
