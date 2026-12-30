"""
PIKU: 4 Bespoke Hand-Painted 2.5D Crafted Creations Pack + Transparent Icons
1. PIKU_CRAFT_FRIENDSHIP_CHARM_V01.glb  (Woven Friendship Charm)
2. PIKU_CRAFT_APPLE_TART_V01.glb        (Spiced Apple Tart)
3. PIKU_CRAFT_FOREST_COCOA_V01.glb      (Spiced Forest Cocoa)
4. PIKU_CRAFT_STARLIGHT_ELIXIR_V01.glb  (Starlight Honey Elixir)
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import build_home_sanctuary_pack as home_lib
import piku_stylized_world_lib as sty

EXPORTS_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/exports"
ICONS_DIR = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/public/item-icons"
QC_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews/crafted_qc"
os.makedirs(EXPORTS_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)
os.makedirs(QC_DIR, exist_ok=True)


def make_craft_mats():
    return {
        "ribbon_rose": home_lib.make_mat_solid("CR_RibbonRose", (0.95, 0.36, 0.56), roughness=0.42),
        "ribbon_mint": home_lib.make_mat_solid("CR_RibbonMint", (0.45, 0.88, 0.76), roughness=0.42),
        "ribbon_gold": home_lib.make_mat_solid("CR_RibbonGold", (0.96, 0.78, 0.28), roughness=0.28, metallic=0.65),
        "pebble_glow": home_lib.make_mat_solid("CR_PebbleGlow", (0.26, 0.58, 0.90), roughness=0.22, emission=(0.18, 0.50, 0.88), emission_strength=0.28),
        "bead_pearl": home_lib.make_mat_solid("CR_BeadPearl", (0.96, 0.90, 0.78), roughness=0.24),
        "crust_gold": home_lib.make_mat_solid("CR_CrustGold", (0.76, 0.46, 0.16), roughness=0.62),
        "apple_crimson": home_lib.make_mat_solid("CR_AppleRed", (0.78, 0.14, 0.12), roughness=0.38),
        "apple_caramel": home_lib.make_mat_solid("CR_AppleCaramel", (0.86, 0.48, 0.12), roughness=0.28),
        "mint_leaf": home_lib.make_mat_solid("CR_MintLeaf", (0.18, 0.58, 0.24), roughness=0.52),
        "tin_ceramic": home_lib.make_mat_solid("CR_TinCeramic", (0.86, 0.80, 0.70), roughness=0.40),
        "mug_terracotta": home_lib.make_mat_solid("CR_MugClay", (0.60, 0.26, 0.14), roughness=0.60),
        "mug_moss": home_lib.make_mat_solid("CR_MugMoss", (0.24, 0.48, 0.24), roughness=0.56),
        "cocoa_rich": home_lib.make_mat_solid("CR_CocoaRich", (0.22, 0.10, 0.05), roughness=0.24),
        "cream_whip": home_lib.make_mat_solid("CR_CreamWhip", (0.96, 0.92, 0.84), roughness=0.45),
        "marshmallow": home_lib.make_mat_solid("CR_Marshmallow", (0.96, 0.84, 0.76), roughness=0.65),
        "cinnamon": home_lib.make_mat_solid("CR_Cinnamon", (0.44, 0.18, 0.07), roughness=0.72),
        "glass_star": home_lib.make_mat_solid("CR_GlassStar", (0.64, 0.84, 0.96), roughness=0.12, metallic=0.12),
        "elixir_honey": home_lib.make_mat_solid("CR_ElixirHoney", (0.90, 0.48, 0.08), roughness=0.18, emission=(0.86, 0.46, 0.08), emission_strength=0.30),
        "cork": home_lib.make_mat_solid("CR_Cork", (0.56, 0.36, 0.18), roughness=0.85),
        "shell_pink": home_lib.make_mat_solid("CR_ShellPink", (0.92, 0.46, 0.62), roughness=0.36),
    }


def add_sphere(name, radius, loc, mat, col, parent, scale=(1, 1, 1), rot=(0, 0, 0), segs=18):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=radius)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    obj.data.materials.append(mat)
    col.objects.link(obj)
    obj.parent = parent
    return obj


def add_torus(name, major_r, minor_r, loc, mat, col, parent, rot=(0, 0, 0), major_segs=24, minor_segs=10):
    bm = bmesh.new()
    for i in range(major_segs):
        a0 = (i / major_segs) * math.tau
        a1 = ((i + 1) / major_segs) * math.tau
        for j in range(minor_segs):
            b0 = (j / minor_segs) * math.tau
            b1 = ((j + 1) / minor_segs) * math.tau
            pts = []
            for a, b in [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]:
                r = major_r + minor_r * math.cos(b)
                pts.append(bm.verts.new((r * math.cos(a), r * math.sin(a), minor_r * math.sin(b))))
            bm.faces.new(pts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    col.objects.link(obj)
    obj.parent = parent
    return obj


def export_and_render(asset_id, icon_slug):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type in ("MESH", "EMPTY"):
            obj.select_set(True)
    out_path = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
        export_materials="EXPORT",
    )

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    world = scene.world or bpy.data.worlds.new("CraftWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (1.0, 0.98, 0.95, 1.0)
        bg.inputs[1].default_value = 0.85

    ld1 = bpy.data.lights.new("KeySun", type="SUN")
    ld1.energy = 1.85
    lo1 = bpy.data.objects.new("KeySun", ld1)
    lo1.rotation_euler = (math.radians(44), 0, math.radians(28))
    scene.collection.objects.link(lo1)

    ld2 = bpy.data.lights.new("FillPt", type="POINT")
    ld2.energy = 12.0
    lo2 = bpy.data.objects.new("FillPt", ld2)
    lo2.location = (-1.6, -1.8, 1.4)
    scene.collection.objects.link(lo2)

    bpy.context.view_layer.update()
    pts = []
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for c in obj.bound_box:
                pts.append(obj.matrix_world @ Vector(c))
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (mn + mx) * 0.5
    rad = max((mx - mn).length * 0.5, 0.25)

    cam_d = bpy.data.cameras.new("IconCam")
    cam_d.lens = 50.0
    cam = bpy.data.objects.new("IconCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = center + Vector((rad * 1.1, -rad * 2.55, rad * 0.95))
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()

    # Save crisp transparent icon PNG + solid QC preview
    icon_path = os.path.join(ICONS_DIR, f"{icon_slug}.png")
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)

    scene.render.film_transparent = False
    qc_path = os.path.join(QC_DIR, f"{asset_id}.png")
    scene.render.filepath = qc_path
    bpy.ops.render.render(write_still=True)

    kb = round(os.path.getsize(out_path) / 1024, 1)
    print(f"EXPORTED {asset_id}.glb ({kb} KB) + {icon_slug}.png", flush=True)
    return {"asset_id": asset_id, "kb": kb, "icon": icon_slug}


# ==================== 1. WOVEN FRIENDSHIP CHARM ====================
def build_friendship_charm():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_CRAFT_FRIENDSHIP_CHARM_V01", None)
    col.objects.link(root)
    m = make_craft_mats()

    # Curved brass display stand cradle so it rests naturally upright on the velvet pedestal!
    add_torus("Stand_BaseRing", 0.20, 0.022, (0, 0, 0.022), m["ribbon_gold"], col, root)
    sty.add_tapered_cyl("Stand_Stem", 0.022, 0.018, 0.56, (0, 0.14, 0.30), m["ribbon_gold"], col, root, segs=10, grad=False)
    add_torus("Stand_Hook", 0.07, 0.016, (0, 0.08, 0.56), m["ribbon_gold"], col, root, rot=(0, math.pi * 0.5, 0))

    # Braided pastel silk cord loop hanging from the brass hook
    add_torus("Cord_RoseLoop", 0.15, 0.024, (0, 0.0, 0.40), m["ribbon_rose"], col, root, rot=(math.pi * 0.5, 0, 0))
    add_torus("Cord_MintBraid", 0.152, 0.018, (0, 0.012, 0.40), m["ribbon_mint"], col, root, rot=(math.pi * 0.5, 0.14, 0))

    # Polished glowing Mosslight Pebble heart-pendant wrapped in golden wire!
    add_sphere("Glow_Pebble", 0.135, (0, -0.01, 0.24), m["pebble_glow"], col, root, scale=(1.05, 0.58, 1.12))
    add_torus("Gold_WireWrap1", 0.138, 0.014, (0, -0.01, 0.24), m["ribbon_gold"], col, root, rot=(math.pi * 0.5, 0.35, 0))
    add_torus("Gold_WireWrap2", 0.138, 0.014, (0, -0.01, 0.24), m["ribbon_gold"], col, root, rot=(math.pi * 0.5, -0.35, 0))

    # Sculpted silk ribbon bow crowning the pebble + pearl beads
    add_sphere("Bow_Knot", 0.042, (0, -0.05, 0.38), m["ribbon_rose"], col, root)
    add_sphere("Bow_LoopL", 0.072, (-0.082, -0.045, 0.40), m["ribbon_rose"], col, root, scale=(1.25, 0.45, 0.72), rot=(0, 0.25, 0))
    add_sphere("Bow_LoopR", 0.072, (0.082, -0.045, 0.40), m["ribbon_rose"], col, root, scale=(1.25, 0.45, 0.72), rot=(0, -0.25, 0))
    for bx, bz in [(-0.07, 0.47), (0.07, 0.47), (0.0, 0.10)]:
        add_sphere(f"PearlBead_{bx}_{bz}", 0.032, (bx, -0.02, bz), m["bead_pearl"], col, root)

    # Golden star charm & soft woven tassel dangling cleanly below
    sty.add_tapered_cyl("Tassel_Cap", 0.034, 0.022, 0.045, (0, -0.01, 0.085), m["ribbon_gold"], col, root, segs=10, grad=False)
    for ti in range(5):
        ang = (ti / 5) * math.tau
        sty.add_tapered_cyl(
            f"Tassel_Strand_{ti}", 0.016, 0.008, 0.075,
            (math.cos(ang) * 0.022, -0.01 + math.sin(ang) * 0.022, 0.042),
            m["ribbon_mint"] if ti % 2 == 0 else m["ribbon_rose"], col, root, segs=6, grad=False,
        )
    return export_and_render("PIKU_CRAFT_FRIENDSHIP_CHARM_V01", "crafted_friendship_charm")


# ==================== 2. SPICED APPLE TART ====================
def build_apple_tart():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_CRAFT_APPLE_TART_V01", None)
    col.objects.link(root)
    m = make_craft_mats()

    # Fluted ceramic baking dish + golden scalloped crust
    sty.add_tapered_cyl("Tart_Dish", 0.28, 0.32, 0.10, (0, 0, 0.05), m["tin_ceramic"], col, root, segs=24, grad=False)
    sty.add_tapered_cyl("Tart_CrustBase", 0.26, 0.28, 0.10, (0, 0, 0.085), m["crust_gold"], col, root, segs=24, grad=False)
    add_torus("Tart_CrustRim", 0.275, 0.038, (0, 0, 0.135), m["crust_gold"], col, root)

    # Caramelized apple rose spiral fanned across top
    sty.add_tapered_cyl("Tart_Glaze", 0.245, 0.245, 0.04, (0, 0, 0.13), m["apple_caramel"], col, root, segs=20, grad=False)
    for i in range(12):
        ang = (i / 12) * math.tau
        add_sphere(
            f"AppleSlice_Out_{i}", 0.068,
            (math.cos(ang) * 0.145, math.sin(ang) * 0.145, 0.165),
            m["apple_crimson"] if i % 2 == 0 else m["apple_caramel"],
            col, root, scale=(1.1, 0.32, 0.72), rot=(0.32, 0.0, ang + 0.5),
        )
    for i in range(6):
        ang = (i / 6) * math.tau + 0.3
        add_sphere(
            f"AppleSlice_In_{i}", 0.055,
            (math.cos(ang) * 0.06, math.sin(ang) * 0.06, 0.185),
            m["apple_crimson"], col, root, scale=(1.0, 0.32, 0.75), rot=(0.45, 0.0, ang + 0.5),
        )
    # Crisp double mint leaves crowning center
    add_sphere("Mint_1", 0.055, (0.045, -0.02, 0.225), m["mint_leaf"], col, root, scale=(1.4, 0.65, 0.22), rot=(0.2, -0.3, 0.4))
    add_sphere("Mint_2", 0.048, (-0.04, 0.03, 0.225), m["mint_leaf"], col, root, scale=(1.35, 0.6, 0.22), rot=(-0.2, 0.35, -0.5))
    return export_and_render("PIKU_CRAFT_APPLE_TART_V01", "crafted_apple_tart")


# ==================== 3. SPICED FOREST COCOA ====================
def build_forest_cocoa():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_CRAFT_FOREST_COCOA_V01", None)
    col.objects.link(root)
    m = make_craft_mats()

    # Hand-thrown woodland mug + mossy glaze band + curved handle
    sty.add_tapered_cyl("Mug_Body", 0.19, 0.21, 0.34, (0, 0, 0.17), m["mug_terracotta"], col, root, segs=22, grad=False)
    sty.add_tapered_cyl("Mug_MossBand", 0.214, 0.216, 0.08, (0, 0, 0.28), m["mug_moss"], col, root, segs=22, grad=False)
    add_torus("Mug_Handle", 0.105, 0.028, (0.21, 0, 0.18), m["mug_terracotta"], col, root, rot=(math.pi * 0.5, 0, 0))

    # Steaming velvety hot chocolate + whipped cream swirl + toasted marshmallows + cinnamon stick!
    sty.add_tapered_cyl("Cocoa_Surface", 0.185, 0.185, 0.03, (0, 0, 0.33), m["cocoa_rich"], col, root, segs=20, grad=False)
    add_sphere("Whip_Base", 0.125, (0, 0, 0.37), m["cream_whip"], col, root, scale=(1.1, 1.1, 0.55))
    add_sphere("Whip_Peak", 0.082, (0, 0, 0.43), m["cream_whip"], col, root, scale=(0.95, 0.95, 0.82))
    for mi, (mx, my, mz) in enumerate([(-0.085, -0.055, 0.365), (0.075, -0.065, 0.37), (-0.02, 0.095, 0.365)]):
        sty.add_tapered_cyl(f"Marshmallow_{mi}", 0.038, 0.038, 0.055, (mx, my, mz), m["marshmallow"], col, root, segs=12, rot=(0.25 * mi, 0.2, 0), grad=False)
    sty.add_tapered_cyl("Cinnamon_Stick", 0.022, 0.020, 0.26, (0.08, 0.05, 0.44), m["cinnamon"], col, root, segs=10, rot=(0.35, -0.45, 0.2), grad=False)
    return export_and_render("PIKU_CRAFT_FOREST_COCOA_V01", "crafted_forest_cocoa")


# ==================== 4. STARLIGHT HONEY ELIXIR ====================
def build_starlight_elixir():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_CRAFT_STARLIGHT_ELIXIR_V01", None)
    col.objects.link(root)
    m = make_craft_mats()

    # Faceted starlit apothecary flask with glowing golden honey elixir inside!
    sty.add_tapered_cyl("Flask_Foot", 0.14, 0.17, 0.05, (0, 0, 0.025), m["ribbon_gold"], col, root, segs=16, grad=False)
    add_sphere("Flask_Liquid", 0.195, (0, 0, 0.21), m["elixir_honey"], col, root, scale=(1.05, 0.72, 0.96), segs=14)
    add_torus("Flask_GoldBelt", 0.205, 0.018, (0, 0, 0.21), m["ribbon_gold"], col, root)
    sty.add_tapered_cyl("Flask_Neck", 0.068, 0.058, 0.14, (0, 0, 0.41), m["glass_star"], col, root, segs=14, grad=False)
    add_torus("Flask_Lip", 0.072, 0.018, (0, 0, 0.48), m["ribbon_gold"], col, root)
    sty.add_tapered_cyl("Flask_Cork", 0.052, 0.064, 0.095, (0, 0, 0.53), m["cork"], col, root, segs=12, grad=False)
    # Pearlescent seashell charm & star tag tied around neck!
    add_sphere("Neck_ShellCharm", 0.062, (0.09, -0.07, 0.36), m["shell_pink"], col, root, scale=(1.0, 0.45, 1.15), rot=(0.2, 0.35, -0.25))
    add_sphere("Elixir_Star1", 0.036, (-0.11, -0.13, 0.25), m["ribbon_gold"], col, root)
    add_sphere("Elixir_Star2", 0.026, (0.12, -0.12, 0.17), m["bead_pearl"], col, root)
    return export_and_render("PIKU_CRAFT_STARLIGHT_ELIXIR_V01", "crafted_starlight_elixir")


def run_all():
    return [
        build_friendship_charm(),
        build_apple_tart(),
        build_forest_cocoa(),
        build_starlight_elixir(),
    ]


if __name__ == "__main__":
    print(run_all(), flush=True)
