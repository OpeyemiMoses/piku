"""
Render crisp 256x256 transparent-background 3D HEAD-ONLY portraits
for all 12 PIKU companion species for circular chat avatars and profile badges.
Output: apps/web/public/pet-avatars/<speciesSlug>.png
"""
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import render_inspect_icons as ic_lib

MODELS_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/models"
OUT_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/pet-avatars"
os.makedirs(OUT_DIR, exist_ok=True)

# (slug, glb_name, z_ratio dead-center on eyes/face, radius_ratio tight around head + ears)
SPECIES_MODELS = [
    ("easter_bunny", "PIKU_COMP_EASTER_BUNNY_V01.glb", 0.79, 0.25),
    ("mythical_unicorn", "PIKU_COMP_MYTHICAL_UNICORN_V01.glb", 0.82, 0.23),
    ("dragon_lava", "PIKU_COMP_DRAGON_LAVA_V01.glb", 0.84, 0.22),
    ("diamond_fox", "PIKU_COMP_DIAMOND_FOX_V01.glb", 0.83, 0.23),
    ("galaxy_cat", "PIKU_COMP_GALAXY_CAT_V01.glb", 0.85, 0.21),
    ("cloud_pup", "PIKU_COMP_CLOUD_PUP_V01.glb", 0.84, 0.22),
    ("elf_fawn", "PIKU_COMP_ELF_FAWN_V01.glb", 0.82, 0.23),
    ("yeti_snow", "PIKU_COMP_YETI_SNOW_V01.glb", 0.85, 0.21),
    ("moss_bear", "PIKU_COMP_MOSS_BEAR_V01.glb", 0.85, 0.21),
    ("ocean_otter", "PIKU_COMP_OCEAN_OTTER_V01.glb", 0.85, 0.21),
    ("honey_panda", "PIKU_COMP_HONEY_PANDA_V01.glb", 0.85, 0.21),
    ("ancient_griffin", "PIKU_COMP_ANCIENT_GRIFFIN_V01.glb", 0.84, 0.22),
]


def frame_head_portrait_and_render(cam, out_path, z_ratio=0.84, radius_ratio=0.22, yaw_deg=4.0, elev_deg=1.0):
    bpy.context.view_layer.update()
    pts = []
    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        low = obj.name.lower()
        if "eyelid" in low or "_lid_" in low:
            obj.hide_render = True
            obj.hide_viewport = True
            continue
        for corner in obj.bound_box:
            pts.append(obj.matrix_world @ Vector(corner))
    if not pts:
        return
    min_x = min(p.x for p in pts)
    max_x = max(p.x for p in pts)
    min_y = min(p.y for p in pts)
    max_y = max(p.y for p in pts)
    min_z = min(p.z for p in pts)
    max_z = max(p.z for p in pts)

    height = max(0.2, max_z - min_z)

    # Center dead on the face/eyes so ONLY the head fills the circular avatar!
    target = Vector((
        (min_x + max_x) * 0.5,
        (min_y + max_y) * 0.5,
        min_z + height * z_ratio,
    ))
    cam.data.lens = 78.0
    frame_radius = height * radius_ratio
    dist = frame_radius * 2.95

    yr = math.radians(yaw_deg)
    er = math.radians(elev_deg)
    cam_loc = target + Vector((
        math.sin(yr) * math.cos(er) * dist,
        -math.cos(yr) * math.cos(er) * dist,
        math.sin(er) * dist,
    ))
    cam.location = cam_loc
    cam.rotation_euler = (target - cam_loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    for slug, glb_name, z_ratio, radius_ratio in SPECIES_MODELS:
        glb_path = os.path.join(MODELS_DIR, glb_name)
        if not os.path.exists(glb_path):
            print("MISSING:", glb_path)
            continue
        home_lib.clear_scene()
        cam = ic_lib.setup_icon_studio()
        bpy.ops.import_scene.gltf(filepath=glb_path)
        out_path = os.path.join(OUT_DIR, f"{slug}.png")
        frame_head_portrait_and_render(cam, out_path, z_ratio=z_ratio, radius_ratio=radius_ratio)
        print(f"RENDERED HEAD AVATAR: {slug}.png")
    print(f"ALL {len(SPECIES_MODELS)} HEAD-ONLY PET AVATARS READY!")


if __name__ == "__main__":
    main()
