"""
Render crisp 256x256 transparent-background 3D studio icons of every inspectable PIKU world prop
so the floating left-side cloud-shaped thought bubble displays an authentic rendered image
of whatever the player inspects!
Output: apps/web/public/inspect-icons/<iconKey>.png
"""
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import piku_stylized_world_lib as sty

OUT_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/inspect-icons"
os.makedirs(OUT_DIR, exist_ok=True)


def setup_icon_studio():
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16

    world = scene.world or bpy.data.worlds.new("IconWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (1.0, 0.98, 0.94, 1.0)
        bg.inputs[1].default_value = 0.85

    cam_d = bpy.data.cameras.new("IconCam")
    cam_d.lens = 42.0
    cam = bpy.data.objects.new("IconCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam

    for nm, etype, eng, loc, rot, col_rgb in (
        ("KeyL", "SUN", 3.4, (4, -5, 6), (math.radians(48), 0, math.radians(32)), (1.0, 0.97, 0.92)),
        ("FillL", "SUN", 1.5, (-4, -3, 3), (math.radians(65), 0, math.radians(-50)), (0.85, 0.92, 1.0)),
        ("RimL", "SUN", 1.4, (0, 5, 4), (math.radians(55), 0, math.radians(180)), (1.0, 0.92, 0.80)),
    ):
        ld = bpy.data.lights.new(nm, type=etype)
        ld.energy = eng
        ld.color = col_rgb
        lo = bpy.data.objects.new(nm, ld)
        lo.location = loc
        lo.rotation_euler = rot
        scene.collection.objects.link(lo)
    return cam


def frame_and_render(cam, root, out_path, yaw_deg=26.0, elev_deg=20.0):
    bpy.context.view_layer.update()
    pts = []
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                pts.append(obj.matrix_world @ Vector(corner))
    if not pts:
        return
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (mn + mx) * 0.5
    size = mx - mn
    radius = max(size.length * 0.5, 0.35)

    dist = radius * 2.45
    yr = math.radians(yaw_deg)
    er = math.radians(elev_deg)
    cam_loc = center + Vector((
        math.sin(yr) * math.cos(er) * dist,
        -math.cos(yr) * math.cos(er) * dist,
        math.sin(er) * dist,
    ))
    cam.location = cam_loc
    cam.rotation_euler = (center - cam_loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def render_all_icons():
    specs = [
        ("mushroom",       lambda p, c, r: sty.build_giant_mushroom("Ic", (0, 0, 0), p, c, r, scale=1.0, with_baby=True), 22, 18),
        ("oak",            lambda p, c, r: sty.build_hero_lantern_oak("Ic", (0, 0, 0), p, c, r, scale=1.0, with_lanterns=True, with_plaques=True), 20, 14),
        ("palm",           lambda p, c, r: sty.build_stylized_palm("Ic", (0, 0, 0), p, c, r, scale=1.0), 25, 16),
        ("locked_house",   lambda p, c, r: sty.build_paw_cottage("Ic", (0, 0, 0), p, c, r, scale=1.0, roof_key="roof_coral"), 24, 18),
        ("coffee_stand",   lambda p, c, r: sty.build_coffee_stall("Ic", (0, 0, 0), p, c, r, scale=1.0, awning_key="awning_red"), 22, 16),
        ("popsicle_stand", lambda p, c, r: sty.build_popsicle_stand("Ic", (0, 0, 0), p, c, r, scale=1.0), 22, 16),
        ("arcade_cabinet", lambda p, c, r: sty.build_arcade_cabinet("Ic", (0, 0, 0), p, c, r, cab_key="arcade_cab_red", scale=1.0), 28, 16),
        ("claw_machine",   lambda p, c, r: sty.build_claw_machine("Ic", (0, 0, 0), p, c, r, scale=1.0), 28, 16),
        ("prize_stage",    lambda p, c, r: sty.build_arcade_prize_stage("Ic", (0, 0, 0), p, c, r, scale=1.0), 20, 16),
        ("fountain",       lambda p, c, r: sty.build_stone_fountain("Ic", (0, 0, 0), p, c, r, scale=1.0), 24, 24),
        ("slide",          lambda p, c, r: sty.build_wooden_slide("Ic", (0, 0, 0), p, c, r, scale=1.0), 34, 20),
        ("swing_set",      lambda p, c, r: sty.build_swing_set("Ic", (0, 0, 0), p, c, r, scale=1.0), 24, 16),
        ("sandcastle",     lambda p, c, r: sty.build_sandcastle("Ic", (0, 0, 0), p, c, r, scale=1.0), 28, 24),
        ("fruit_stall",    lambda p, c, r: sty.build_artisan_stall("Ic", (0, 0, 0), p, c, r, awning_key="awning_red", goods="fruit"), 24, 18),
        ("flower_stall",   lambda p, c, r: sty.build_artisan_stall("Ic", (0, 0, 0), p, c, r, awning_key="awning_teal", goods="flowers"), 24, 18),
        ("bakery_stall",   lambda p, c, r: sty.build_artisan_stall("Ic", (0, 0, 0), p, c, r, awning_key="awning_red", goods="bakery"), 24, 18),
        ("trinket_stall",  lambda p, c, r: sty.build_artisan_stall("Ic", (0, 0, 0), p, c, r, awning_key="awning_teal", goods="trinkets"), 24, 18),
        ("watchtower",     lambda p, c, r: sty.build_watchtower("Ic", (0, 0, 0), p, c, r, scale=1.0), 28, 14),
        ("signpost",       lambda p, c, r: sty.build_arrow_signpost("Ic", (0, 0, 0), p, c, r), 22, 12),
        ("cozy_chair",     lambda p, c, r: sty.build_cozy_chair("Ic", (0, 0, 0), p, c, r, cushion_key="arcade_cab_red"), 32, 22),
        ("bench",          lambda p, c, r: sty.build_park_bench("Ic", (0, 0, 0), p, c, r), 30, 22),
        ("picnic_table",   lambda p, c, r: sty.build_picnic_table("Ic", (0, 0, 0), p, c, r), 34, 26),
        ("round_table",    lambda p, c, r: sty.build_round_tavern_table("Ic", (0, 0, 0), p, c, r), 24, 28),
        ("lounger",        lambda p, c, r: sty.build_beach_lounger_set("Ic", (0, 0, 0), p, c, r), 32, 20),
    ]

    for key, builder, yaw_d, elev_d in specs:
        home_lib.clear_scene()
        cam = setup_icon_studio()
        col, root = home_lib.create_asset_root(f"ICON_{key}")
        pal = sty.make_palette()
        builder(pal, col, root)
        out_path = os.path.join(OUT_DIR, f"{key}.png")
        frame_and_render(cam, root, out_path, yaw_deg=yaw_d, elev_deg=elev_d)
        print(f"RENDERED INSPECT ICON: {key}.png")
    print(f"ALL {len(specs)} INSPECT CLOUD-BUBBLE ICONS READY!")


if __name__ == "__main__":
    render_all_icons()
