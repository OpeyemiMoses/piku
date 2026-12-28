import bpy, os, math
from mathutils import Vector
import sys
sys.path.insert(0, "/Users/user/.gemini/antigravity/scratch/piku/scripts")
import piku_wearable_fit_lib as lib

OUT_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews/headwear/universal_test"
os.makedirs(OUT_DIR, exist_ok=True)


def render_zero_offset_fit(label, comp_id, hat_id):
    """Mount hat_id at STRICT (0,0,0) / rot(0,0,0) / scale(1,1,1) on comp_id's socket_head!"""
    lib.clear_scene()
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(lib.EXPORTS_DIR, f"{comp_id}.glb"))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    sock = next(o for o in bpy.data.objects if o.name.startswith("socket_head"))

    prev_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(lib.EXPORTS_DIR, f"{hat_id}.glb"))
    hat_obj = max((o for o in bpy.data.objects if o not in prev_objs and o.type == "MESH"), key=lambda o: len(o.data.vertices))

    # STRICT UNIVERSAL MOUNT: zero per-hat or per-animal hacks!
    hat_obj.parent = sock
    hat_obj.matrix_parent_inverse = Matrix.Identity(4)
    hat_obj.location = (0.0, 0.0, 0.0)
    hat_obj.rotation_euler = (0.0, 0.0, 0.0)
    hat_obj.scale = (1.0, 1.0, 1.0)
    arm.hide_render = True
    bpy.context.view_layer.update()

    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    scene.view_settings.view_transform = "Standard"
    if not scene.world:
        scene.world = bpy.data.worlds.new("W")
    scene.world.use_nodes = True
    wn = scene.world.node_tree.nodes
    wn.clear()
    bg = wn.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.96, 0.91, 0.82, 1.0)
    bg.inputs["Strength"].default_value = 0.78
    wo = wn.new("ShaderNodeOutputWorld")
    scene.world.node_tree.links.new(bg.outputs["Background"], wo.inputs["Surface"])

    for n, loc, e, s, col_c in [
        ("K", (1.4, -1.8, 1.9), 58.0, 1.6, (1, 0.98, 0.95)),
        ("F", (-1.6, -1.2, 1.2), 28.0, 2.0, (0.92, 0.96, 1.0)),
        ("R", (0.0, 1.8, 1.5), 34.0, 1.6, (1.0, 0.95, 0.88)),
    ]:
        ld = bpy.data.lights.new(n, "AREA")
        ld.energy = e
        ld.size = s
        ld.color = col_c
        lo = bpy.data.objects.new(n, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.58)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    cam_d = bpy.data.cameras.new("C")
    cam_d.lens = 50
    cam = bpy.data.objects.new("C", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cloc = Vector((-0.45, -2.25, 0.68))
    cam.location = cloc
    cam.rotation_euler = (Vector((0, 0, 0.58)) - cloc).to_track_quat("-Z", "Y").to_euler()

    out_p = os.path.join(OUT_DIR, f"{label}.png")
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    return out_p


TESTS = [
    ("bunny_explorer", "PIKU_COMP_EASTER_BUNNY_V01", "PIKU_HEAD_EXPLORER_HAT_V01"),
    ("bunny_cap",      "PIKU_COMP_EASTER_BUNNY_V01", "PIKU_HEAD_BASEBALL_CAP_V01"),
    ("bunny_flowers",  "PIKU_COMP_EASTER_BUNNY_V01", "PIKU_HEAD_FLOWER_CROWN_V01"),
    ("cat_explorer",   "PIKU_COMP_GALAXY_CAT_V01",   "PIKU_HEAD_EXPLORER_HAT_V01"),
    ("fox_explorer",   "PIKU_COMP_DIAMOND_FOX_V01",  "PIKU_HEAD_EXPLORER_HAT_V01"),
    ("bear_explorer",  "PIKU_COMP_MOSS_BEAR_V01",    "PIKU_HEAD_EXPLORER_HAT_V01"),
]

renders = {}
for lbl, cid, hid in TESTS:
    renders[lbl] = render_zero_offset_fit(lbl, cid, hid)
result = renders
