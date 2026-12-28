"""
PIKU — Expanded Home 2.5D Hand-Painted Pack (Categories 07, 08 & 09)
100% matched to the approved PIKU hand-painted 2.5D storybook texture direction
using `piku_stylized_world_lib.py` painterly brushstroke PBR textures + vertex gradients + chunky beveled geometry!

Builds 10 assets (.blend + .glb + studio QC renders):
  FOODS (Cat 07):
    1. PIKU_FOOD_PANCAKE_STACK_V01  — Golden buttermilk pancake stack w/ butter pat, honey drip & berries
    2. PIKU_FOOD_RAMEN_BOWL_V01     — Hand-painted ceramic noodle soup bowl w/ broth, egg & chopsticks
    3. PIKU_FOOD_BERRY_PIE_V01      — Lattice-crust meadow berry pie in scalloped ceramic dish
  TOYS (Cat 08):
    4. PIKU_TOY_PLUSH_TEDDY_V01     — Stitched hand-painted plush teddy bear w/ pastel bowtie
    5. PIKU_TOY_BUBBLE_WAND_V01     — Golden star bubble wand & iridescent soap bottle stand
    6. PIKU_TOY_WOODEN_DRUM_V01     — Striped painted storybook wooden drum & mallets
  FURNITURE (Cat 09):
    7. PIKU_FURN_COZY_ARMCHAIR_V01  — Chunky quilted storybook reading armchair w/ carved oak legs
    8. PIKU_FURN_BOOKSHELF_V01      — Carved oak storybook bookcase packed w/ tilted colorful books
    9. PIKU_FURN_WARDROBE_V01       — Chunky cottage wardrobe w/ brass handles & paw crest
   10. PIKU_FURN_WALL_CLOCK_V01     — Carved wooden pendulum cottage clock w/ painted dial
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as lib

EXPORT_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
BLEND_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "props")
PREVIEW_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "expanded_home")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_smooth(obj):
    if obj.type != "MESH":
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width=0.012, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def stylized_paint(name, kind, c0, c1, c2=None, roughness=0.68, metallic=0.0, emission=None, emission_strength=0.0):
    return lib.make_stylized_mat(
        name,
        kind,
        c0,
        c1,
        c2,
        roughness=roughness,
        metallic=metallic,
        emission=emission,
        emission_strength=emission_strength,
    )


def finish_mesh(obj, mat, uv_scale=1.6, bot=(0.76, 0.72, 0.78), top=(1.08, 1.05, 0.98)):
    make_smooth(obj)
    lib.auto_uv_box(obj, uv_scale)
    lib.apply_vertex_gradient(obj, bot, top)
    obj.data.materials.append(mat)
    return obj


def add_box(name, size, loc, mat, bev=0.014, rot=(0, 0, 0), uv_scale=1.4):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bev > 0:
        add_bevel(o, bev, 2)
    return finish_mesh(o, mat, uv_scale)


def export_asset(asset_id, cam_loc, target, bg_rgb=(0.98, 0.95, 0.90)):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{asset_id}.blend"))
    glb_path = os.path.join(EXPORT_DIR, f"{asset_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=False,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        export_apply=True,
    )

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.14

    world = bpy.data.worlds.new("W")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*bg_rgb, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    lights = []
    for nm, loc, rot, en, col in (
        ("Key", (2.0, -2.0, 2.4), (math.radians(48), 0, math.radians(42)), 145, (1.0, 0.95, 0.88)),
        ("Fill", (-2.0, -1.2, 1.5), (math.radians(60), 0, math.radians(-50)), 58, (0.88, 0.93, 1.0)),
        ("Rim", (0.0, 2.3, 1.9), (math.radians(-50), 0, 0), 72, (1.0, 0.90, 0.72)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.color = col
        ld.size = 2.0
        lo = bpy.data.objects.new(nm, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot
        lights.append(lo)

    cd = bpy.data.cameras.new("C")
    cd.lens = 48
    co = bpy.data.objects.new("C", cd)
    bpy.context.collection.objects.link(co)
    co.location = Vector(cam_loc)
    co.rotation_euler = (Vector(target) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co

    out_png = os.path.join(PREVIEW_DIR, f"{asset_id.lower()}.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"[OK] {asset_id} -> {out_png}")


# =========================================================================
# 1. PANCAKE STACK (Cat 07)
# =========================================================================
def build_pancake_stack():
    clear_scene()
    mat_plate = stylized_paint("PcPlate", "painted_stucco", (0.86, 0.90, 0.94), (0.96, 0.98, 1.0), (1.0, 1.0, 1.0), roughness=0.30)
    mat_cake = stylized_paint("PcCake", "painted_sand", (0.76, 0.46, 0.18), (0.92, 0.66, 0.30), (0.98, 0.82, 0.46), roughness=0.72)
    mat_syrup = stylized_paint("PcSyrup", "painted_wood", (0.58, 0.24, 0.04), (0.86, 0.44, 0.08), (0.98, 0.68, 0.18), roughness=0.18)
    mat_butter = stylized_paint("PcButter", "painted_stucco", (0.96, 0.82, 0.32), (1.0, 0.92, 0.50), (1.0, 0.96, 0.72), roughness=0.32)
    mat_berry = stylized_paint("PcBerry", "painted_stucco", (0.68, 0.10, 0.20), (0.94, 0.20, 0.32), (1.0, 0.42, 0.48), roughness=0.22)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.125, depth=0.018, location=(0, 0, 0.009))
    pl = bpy.context.active_object
    add_bevel(pl, 0.006, 2)
    finish_mesh(pl, mat_plate, 3.0)

    for i in range(3):
        bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.095 - i * 0.003, depth=0.026, location=(0.004 * (i - 1), 0, 0.032 + i * 0.027))
        pk = bpy.context.active_object
        add_bevel(pk, 0.009, 2)
        finish_mesh(pk, mat_cake, 3.5)

    # Glossy maple honey glaze cap + drips
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.082, location=(0, 0, 0.100))
    sy = bpy.context.active_object
    sy.scale = (1.0, 1.0, 0.18)
    bpy.ops.object.transform_apply(scale=True)
    finish_mesh(sy, mat_syrup, 3.0)
    for di in range(6):
        a = di * (2 * math.pi / 6) + 0.3
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.014, location=(math.cos(a) * 0.088, math.sin(a) * 0.088, 0.080 - (di % 2) * 0.018))
        dr = bpy.context.active_object
        dr.scale = (0.75, 0.75, 1.6)
        bpy.ops.object.transform_apply(scale=True)
        finish_mesh(dr, mat_syrup, 3.0)

    # Melting pat of butter + 2 fresh strawberries
    add_box("ButterPat", (0.044, 0.044, 0.018), (0, 0, 0.118), mat_butter, 0.005, rot=(0, 0, 0.35), uv_scale=4.0)
    for bx, by in ((0.042, -0.028), (-0.038, 0.025)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.020, location=(bx, by, 0.118))
        br = bpy.context.active_object
        finish_mesh(br, mat_berry, 4.0)

    export_asset("PIKU_FOOD_PANCAKE_STACK_V01", (0.36, -0.44, 0.30), (0, 0, 0.06))


# =========================================================================
# 2. HAND-PAINTED RAMEN / SOUP BOWL (Cat 07)
# =========================================================================
def build_ramen_bowl():
    clear_scene()
    mat_bowl = stylized_paint("RmBowl", "painted_terracotta", (0.68, 0.22, 0.16), (0.88, 0.36, 0.24), (0.98, 0.58, 0.38), roughness=0.34)
    mat_broth = stylized_paint("RmBroth", "painted_sand", (0.86, 0.56, 0.14), (0.98, 0.74, 0.26), (1.0, 0.88, 0.44), roughness=0.18)
    mat_noodle = stylized_paint("RmNoodle", "painted_thatch", (0.88, 0.74, 0.38), (0.98, 0.88, 0.56), (1.0, 0.95, 0.72), roughness=0.60)
    mat_eggw = stylized_paint("RmEggW", "painted_stucco", (0.92, 0.92, 0.90), (0.99, 0.99, 0.97), roughness=0.35)
    mat_yolk = stylized_paint("RmYolk", "painted_sand", (0.94, 0.52, 0.08), (1.0, 0.72, 0.14), roughness=0.28)
    mat_green = stylized_paint("RmGreen", "painted_foliage", (0.14, 0.52, 0.18), (0.32, 0.76, 0.24), roughness=0.52)
    mat_wood = stylized_paint("RmSticks", "painted_wood", (0.48, 0.28, 0.14), (0.72, 0.46, 0.24), roughness=0.58)

    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.068, radius2=0.118, depth=0.105, location=(0, 0, 0.055))
    bw = bpy.context.active_object
    add_bevel(bw, 0.010, 2)
    finish_mesh(bw, mat_bowl, 2.8)

    # Golden broth disc
    bpy.ops.mesh.primitive_cylinder_add(vertices=26, radius=0.106, depth=0.012, location=(0, 0, 0.104))
    finish_mesh(bpy.context.active_object, mat_broth, 3.0)

    # Curly noodle mound
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.068, location=(-0.015, 0.01, 0.108))
    nd = bpy.context.active_object
    nd.scale = (1.1, 0.9, 0.38)
    bpy.ops.object.transform_apply(scale=True)
    finish_mesh(nd, mat_noodle, 5.0)

    # Half soft-boiled egg + bright yolk
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.032, location=(0.042, -0.022, 0.118))
    ew = bpy.context.active_object
    ew.scale = (1.15, 0.85, 0.35)
    bpy.ops.object.transform_apply(scale=True)
    finish_mesh(ew, mat_eggw, 4.0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.018, location=(0.042, -0.022, 0.126))
    yk = bpy.context.active_object
    yk.scale = (1.0, 1.0, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    finish_mesh(yk, mat_yolk, 4.0)

    # Green onion garnish rings
    for gx, gy in ((-0.042, -0.032), (-0.010, -0.048), (0.012, 0.042)):
        bpy.ops.mesh.primitive_torus_add(major_segments=14, minor_segments=8, major_radius=0.012, minor_radius=0.004, location=(gx, gy, 0.118))
        finish_mesh(bpy.context.active_object, mat_green, 5.0)

    # Pair of cozy wooden chopsticks resting across rim
    for dy, rz in ((-0.012, 0.18), (0.014, 0.25)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.005, depth=0.26, location=(0.01, 0.055 + dy, 0.122), rotation=(0, math.pi * 0.5, rz))
        finish_mesh(bpy.context.active_object, mat_wood, 3.0)

    export_asset("PIKU_FOOD_RAMEN_BOWL_V01", (0.38, -0.46, 0.34), (0, 0, 0.07))


# =========================================================================
# 3. LATTICE BERRY PIE (Cat 07)
# =========================================================================
def build_berry_pie():
    clear_scene()
    mat_dish = stylized_paint("PieDish", "painted_stucco", (0.34, 0.66, 0.72), (0.54, 0.84, 0.86), (0.86, 0.96, 0.96), roughness=0.28)
    mat_crust = stylized_paint("PieCrust", "painted_sand", (0.74, 0.48, 0.20), (0.90, 0.68, 0.34), (0.98, 0.84, 0.52), roughness=0.72)
    mat_fill = stylized_paint("PieFill", "painted_stucco", (0.42, 0.08, 0.26), (0.68, 0.14, 0.38), (0.88, 0.26, 0.50), roughness=0.24)

    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.082, radius2=0.116, depth=0.052, location=(0, 0, 0.026))
    d = bpy.context.active_object
    add_bevel(d, 0.006, 2)
    finish_mesh(d, mat_dish, 3.0)

    # Berry filling dome
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.098, location=(0, 0, 0.048))
    fl = bpy.context.active_object
    fl.scale = (1.0, 1.0, 0.28)
    bpy.ops.object.transform_apply(scale=True)
    finish_mesh(fl, mat_fill, 4.0)

    # Fluted golden crust ring
    bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=12, major_radius=0.104, minor_radius=0.017, location=(0, 0, 0.058))
    cr = bpy.context.active_object
    for v in cr.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        v.co.z += 0.005 * math.sin(a * 16)
    cr.data.update()
    finish_mesh(cr, mat_crust, 3.5)

    # Lattice pastry strips across top
    for off in (-0.048, 0.0, 0.048):
        add_box(f"LatA_{off}", (0.175, 0.020, 0.012), (0, off, 0.068), mat_crust, 0.004, uv_scale=4.0)
        add_box(f"LatB_{off}", (0.020, 0.175, 0.012), (off, 0, 0.072), mat_crust, 0.004, uv_scale=4.0)

    export_asset("PIKU_FOOD_BERRY_PIE_V01", (0.36, -0.44, 0.32), (0, 0, 0.045))


# =========================================================================
# 4. STITCHED PLUSH TEDDY BEAR TOY (Cat 08)
# =========================================================================
def build_plush_teddy():
    clear_scene()
    mat_fur = stylized_paint("TedFur", "painted_sand", (0.58, 0.34, 0.17), (0.78, 0.52, 0.28), (0.90, 0.68, 0.42), roughness=0.88)
    mat_muzzle = stylized_paint("TedMuz", "painted_stucco", (0.86, 0.74, 0.56), (0.96, 0.88, 0.72), roughness=0.84)
    mat_bow = stylized_paint("TedBow", "painted_terracotta", (0.78, 0.20, 0.26), (0.96, 0.36, 0.42), roughness=0.62)
    mat_eye = stylized_paint("TedEye", "painted_chalkboard", (0.08, 0.07, 0.09), (0.16, 0.15, 0.18), roughness=0.18)

    def add_puff(nm, r, loc, sc, mat, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=r, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = nm
        o.scale = sc
        bpy.ops.object.transform_apply(scale=True)
        return finish_mesh(o, mat, 3.0)

    add_puff("Body", 0.115, (0, 0, 0.12), (1.0, 0.88, 1.08), mat_fur)
    add_puff("BellyPatch", 0.072, (0, -0.072, 0.115), (0.95, 0.45, 1.05), mat_muzzle)
    add_puff("Head", 0.105, (0, -0.008, 0.285), (1.06, 0.98, 0.96), mat_fur)
    add_puff("Muzzle", 0.046, (0, -0.094, 0.268), (1.12, 0.72, 0.82), mat_muzzle)
    add_puff("Nose", 0.016, (0, -0.125, 0.282), (1.2, 0.8, 0.8), mat_eye)

    for s in (-1, 1):
        add_puff(f"Ear_{s}", 0.042, (s * 0.082, 0.0, 0.368), (1.0, 0.55, 1.0), mat_fur)
        add_puff(f"Eye_{s}", 0.015, (s * 0.042, -0.092, 0.305), (1, 1, 1), mat_eye)
        add_puff(f"Arm_{s}", 0.046, (s * 0.122, -0.018, 0.165), (0.85, 0.85, 1.35), mat_fur, rot=(0.35, s * 0.42, 0))
        add_puff(f"Leg_{s}", 0.052, (s * 0.072, -0.075, 0.048), (0.95, 1.35, 0.82), mat_fur)
        add_puff(f"PawPad_{s}", 0.030, (s * 0.072, -0.135, 0.048), (0.9, 0.35, 0.95), mat_muzzle)
        add_puff(f"BowWing_{s}", 0.032, (s * 0.034, -0.090, 0.205), (1.15, 0.45, 0.78), mat_bow, rot=(0, 0, s * 0.22))
    add_puff("BowKnot", 0.016, (0, -0.096, 0.205), (1, 0.7, 1), mat_bow)

    export_asset("PIKU_TOY_PLUSH_TEDDY_V01", (0.50, -0.68, 0.36), (0, 0, 0.19))


# =========================================================================
# 5. GOLDEN STAR BUBBLE WAND & BOTTLE STAND (Cat 08)
# =========================================================================
def build_bubble_wand():
    clear_scene()
    mat_bottle = stylized_paint("BubBot", "painted_water", (0.24, 0.72, 0.96), (0.56, 0.88, 1.0), (0.92, 0.98, 1.0), roughness=0.16)
    mat_gold = stylized_paint("BubGold", "painted_sand", (0.84, 0.58, 0.14), (0.98, 0.80, 0.24), (1.0, 0.92, 0.52), roughness=0.24, metallic=0.65)
    mat_cap = stylized_paint("BubCap", "painted_terracotta", (0.86, 0.30, 0.54), (0.98, 0.52, 0.74), roughness=0.45)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.068, depth=0.135, location=(0, 0, 0.068))
    bt = bpy.context.active_object
    add_bevel(bt, 0.016, 2)
    finish_mesh(bt, mat_bottle, 2.8)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.056, depth=0.036, location=(0, 0, 0.148))
    cp = bpy.context.active_object
    add_bevel(cp, 0.008, 2)
    finish_mesh(cp, mat_cap, 3.0)

    # Wand stem leaning cheerfully out of bottle
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.010, depth=0.22, location=(0.025, 0, 0.245), rotation=(0, 0.18, 0))
    finish_mesh(bpy.context.active_object, mat_gold, 3.0)

    # Golden ring bubble loop on top
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28, minor_segments=12, major_radius=0.052, minor_radius=0.010, location=(0.052, 0, 0.395), rotation=(math.pi * 0.5, 0.18, 0)
    )
    finish_mesh(bpy.context.active_object, mat_gold, 3.0)

    # Floating little glossy soap bubble right above loop!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.036, location=(0.095, -0.02, 0.455))
    finish_mesh(bpy.context.active_object, mat_bottle, 3.0)

    export_asset("PIKU_TOY_BUBBLE_WAND_V01", (0.55, -0.72, 0.36), (0.02, 0, 0.22))


# =========================================================================
# 6. HAND-PAINTED STORYBOOK WOODEN DRUM (Cat 08)
# =========================================================================
def build_wooden_drum():
    clear_scene()
    mat_body = stylized_paint("DrumBody", "painted_awning", (0.88, 0.26, 0.24), (0.98, 0.92, 0.80), roughness=0.58)
    mat_head = stylized_paint("DrumHead", "painted_stucco", (0.90, 0.82, 0.66), (0.99, 0.94, 0.82), roughness=0.72)
    mat_rim = stylized_paint("DrumRim", "painted_wood", (0.48, 0.26, 0.12), (0.74, 0.46, 0.22), roughness=0.62)
    mat_gold = stylized_paint("DrumGold", "painted_sand", (0.86, 0.62, 0.16), (1.0, 0.82, 0.28), roughness=0.26, metallic=0.65)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.145, depth=0.175, location=(0, 0, 0.095))
    finish_mesh(bpy.context.active_object, mat_body, 2.2)

    for rz in (0.018, 0.182):
        bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=12, major_radius=0.150, minor_radius=0.016, location=(0, 0, rz))
        finish_mesh(bpy.context.active_object, mat_rim, 2.5)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.142, depth=0.012, location=(0, 0, 0.186))
    finish_mesh(bpy.context.active_object, mat_head, 2.6)

    # Brass tension lugs around the side
    for i in range(6):
        a = i * (2 * math.pi / 6)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.016, location=(math.cos(a) * 0.155, math.sin(a) * 0.155, 0.095))
        finish_mesh(bpy.context.active_object, mat_gold, 4.0)

    # Pair of cute wooden mallets resting on drumhead
    for s in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.008, depth=0.22, location=(s * 0.035, 0.0, 0.205), rotation=(0, math.pi * 0.5, s * 0.42))
        finish_mesh(bpy.context.active_object, mat_rim, 3.0)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.022, location=(s * 0.035 - s * 0.095 * math.cos(0.42), -0.095 * math.sin(0.42), 0.208))
        finish_mesh(bpy.context.active_object, mat_gold, 4.0)

    export_asset("PIKU_TOY_WOODEN_DRUM_V01", (0.50, -0.62, 0.42), (0, 0, 0.11))


# =========================================================================
# 7. COZY STORYBOOK READING ARMCHAIR (Cat 09)
# =========================================================================
def build_cozy_armchair():
    clear_scene()
    mat_wood = stylized_paint("ChWood", "painted_wood", (0.44, 0.24, 0.12), (0.68, 0.42, 0.20), (0.82, 0.58, 0.30), roughness=0.68)
    mat_fabric = stylized_paint("ChFab", "painted_stucco", (0.20, 0.54, 0.56), (0.34, 0.72, 0.74), (0.54, 0.86, 0.86), roughness=0.84)
    mat_pillow = stylized_paint("ChPil", "painted_stucco", (0.86, 0.46, 0.34), (0.98, 0.66, 0.48), (1.0, 0.82, 0.64), roughness=0.84)

    # 4 carved oak stubby legs
    for sx in (-0.28, 0.28):
        for sy in (-0.24, 0.24):
            bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=0.032, radius2=0.048, depth=0.14, location=(sx, sy, 0.07))
            finish_mesh(bpy.context.active_object, mat_wood, 2.0)

    # Chunky wooden base apron + plush seat cushion (top at z = 0.34)
    add_box("ChairApron", (0.72, 0.64, 0.08), (0, 0, 0.16), mat_wood, 0.018)
    add_box("ChairSeat", (0.62, 0.58, 0.18), (0, -0.02, 0.27), mat_fabric, 0.055)
    # Plush curved backrest + chunky rolled armrests
    add_box("ChairBack", (0.68, 0.18, 0.52), (0, 0.26, 0.54), mat_fabric, 0.065)
    for sx in (-0.34, 0.34):
        add_box(f"ChairArm_{sx}", (0.16, 0.62, 0.28), (sx, 0.0, 0.38), mat_fabric, 0.055)
    # Cozy warm coral accent cushion
    add_box("ThrowPillow", (0.30, 0.12, 0.26), (0.04, 0.13, 0.46), mat_pillow, 0.045, rot=(-0.22, 0, 0.18))

    export_asset("PIKU_FURN_COZY_ARMCHAIR_V01", (1.25, -1.55, 0.92), (0, 0, 0.38))


# =========================================================================
# 8. CARVED OAK STORYBOOK BOOKSHELF (Cat 09)
# =========================================================================
def build_bookshelf():
    clear_scene()
    mat_wood = stylized_paint("BkWood", "painted_wood", (0.46, 0.26, 0.13), (0.68, 0.42, 0.21), (0.84, 0.59, 0.31), roughness=0.70)
    mat_dark = stylized_paint("BkDark", "painted_wood", (0.30, 0.16, 0.08), (0.46, 0.26, 0.13), roughness=0.74)
    mat_back = stylized_paint("BkBack", "painted_stucco", (0.86, 0.78, 0.64), (0.96, 0.90, 0.78), roughness=0.82)
    book_mats = [
        stylized_paint("BkRed", "painted_stucco", (0.72, 0.20, 0.18), (0.92, 0.36, 0.30), roughness=0.64),
        stylized_paint("BkTeal", "painted_stucco", (0.16, 0.48, 0.56), (0.28, 0.70, 0.76), roughness=0.64),
        stylized_paint("BkGold", "painted_sand", (0.82, 0.58, 0.16), (0.98, 0.78, 0.30), roughness=0.64),
        stylized_paint("BkGreen", "painted_stucco", (0.20, 0.54, 0.28), (0.36, 0.74, 0.40), roughness=0.64),
        stylized_paint("BkPurp", "painted_stucco", (0.42, 0.26, 0.68), (0.62, 0.44, 0.88), roughness=0.64),
    ]

    add_box("BkBase", (0.84, 0.32, 0.08), (0, 0, 0.04), mat_dark, 0.014)
    add_box("BkBackPanel", (0.76, 0.03, 1.02), (0, 0.13, 0.56), mat_back, 0.006)
    for sx in (-0.38, 0.38):
        add_box(f"BkSide_{sx}", (0.06, 0.30, 1.04), (sx, 0, 0.56), mat_wood, 0.012)
    for sz in (0.38, 0.72):
        add_box(f"BkBoard_{sz}", (0.76, 0.29, 0.04), (0, -0.005, sz), mat_wood, 0.008)
    add_box("BkCrown", (0.88, 0.34, 0.06), (0, -0.005, 1.09), mat_dark, 0.014)

    # Row of colorful chunky storybook volumes on each shelf!
    for row_idx, row_z in enumerate((0.18, 0.50, 0.84)):
        x = -0.30
        for bi in range(8):
            w = 0.052 + ((bi + row_idx) % 3) * 0.012
            h = 0.19 + ((bi * 2 + row_idx) % 3) * 0.035
            tilt = 0.18 if (bi == 7 and row_idx == 1) else 0.0
            add_box(f"Book_{row_idx}_{bi}", (w, 0.20, h), (x + w * 0.5, -0.01, row_z + h * 0.5 - 0.10), book_mats[(bi + row_idx) % 5], 0.008, rot=(0, tilt, 0), uv_scale=3.0)
            x += w + 0.012
            if x > 0.26:
                break

    export_asset("PIKU_FURN_BOOKSHELF_V01", (1.20, -1.75, 0.88), (0, 0, 0.56))


# =========================================================================
# 9. CHUNKY COTTAGE WARDROBE (Cat 09)
# =========================================================================
def build_wardrobe():
    clear_scene()
    mat_wood = stylized_paint("WdWood", "painted_wood", (0.48, 0.28, 0.15), (0.72, 0.46, 0.24), (0.86, 0.62, 0.34), roughness=0.68)
    mat_panel = stylized_paint("WdPanel", "painted_stucco", (0.88, 0.80, 0.68), (0.98, 0.92, 0.82), roughness=0.74)
    mat_dark = stylized_paint("WdDark", "painted_wood", (0.32, 0.17, 0.09), (0.48, 0.27, 0.14), roughness=0.72)
    mat_brass = stylized_paint("WdBrass", "painted_sand", (0.86, 0.62, 0.16), (1.0, 0.82, 0.28), roughness=0.24, metallic=0.78)

    add_box("WdBody", (0.84, 0.44, 1.12), (0, 0, 0.62), mat_wood, 0.020)
    add_box("WdBase", (0.90, 0.48, 0.09), (0, 0, 0.055), mat_dark, 0.016)
    add_box("WdCrown", (0.92, 0.50, 0.075), (0, 0, 1.20), mat_dark, 0.018)

    # 2 framed recessed cottage doors + brass knobs + bottom drawer
    for s in (-1, 1):
        add_box(f"WdDoor_{s}", (0.36, 0.035, 0.78), (s * 0.195, -0.225, 0.74), mat_panel, 0.010)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.024, location=(s * 0.048, -0.258, 0.72))
        finish_mesh(bpy.context.active_object, mat_brass, 4.0)
    add_box("WdDrawer", (0.74, 0.035, 0.20), (0, -0.225, 0.22), mat_panel, 0.010)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.020, location=(s * 0.18, -0.254, 0.22))
        finish_mesh(bpy.context.active_object, mat_brass, 4.0)

    export_asset("PIKU_FURN_WARDROBE_V01", (1.28, -1.85, 0.92), (0, 0, 0.62))


# =========================================================================
# 10. CARVED COTTAGE WALL CLOCK (Cat 09)
# =========================================================================
def build_wall_clock():
    clear_scene()
    mat_wood = stylized_paint("ClkWood", "painted_wood", (0.44, 0.24, 0.12), (0.68, 0.42, 0.20), roughness=0.66)
    mat_face = stylized_paint("ClkFace", "painted_stucco", (0.92, 0.86, 0.74), (0.99, 0.96, 0.88), roughness=0.58)
    mat_brass = stylized_paint("ClkBrass", "painted_sand", (0.86, 0.62, 0.16), (1.0, 0.82, 0.28), roughness=0.22, metallic=0.80)
    mat_hand = stylized_paint("ClkHand", "painted_chalkboard", (0.14, 0.13, 0.16), (0.24, 0.22, 0.26), roughness=0.45)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.20, depth=0.065, location=(0, 0, 0), rotation=(math.pi * 0.5, 0, 0))
    fr = bpy.context.active_object
    add_bevel(fr, 0.012, 2)
    finish_mesh(fr, mat_wood, 2.2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.165, depth=0.016, location=(0, -0.032, 0), rotation=(math.pi * 0.5, 0, 0))
    finish_mesh(bpy.context.active_object, mat_face, 2.5)

    bpy.ops.mesh.primitive_torus_add(major_segments=32, minor_segments=12, major_radius=0.172, minor_radius=0.012, location=(0, -0.036, 0), rotation=(math.pi * 0.5, 0, 0))
    finish_mesh(bpy.context.active_object, mat_brass, 3.0)

    # Hour dots + clock hands (10:10 happy smile!)
    for i in range(12):
        a = i * (2 * math.pi / 12)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.010 if i % 3 == 0 else 0.006, location=(math.cos(a) * 0.132, -0.044, math.sin(a) * 0.132))
        finish_mesh(bpy.context.active_object, mat_brass, 4.0)
    add_box("HourHand", (0.014, 0.008, 0.085), (-0.026, -0.046, 0.024), mat_hand, 0.002, rot=(0, -0.88, 0))
    add_box("MinHand", (0.012, 0.008, 0.115), (0.034, -0.049, 0.036), mat_hand, 0.002, rot=(0, 0.72, 0))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.014, location=(0, -0.050, 0))
    finish_mesh(bpy.context.active_object, mat_brass, 4.0)

    # Cute hanging brass pendulum underneath
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.007, depth=0.18, location=(0, -0.012, -0.24))
    finish_mesh(bpy.context.active_object, mat_brass, 3.0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.042, depth=0.016, location=(0, -0.012, -0.34), rotation=(math.pi * 0.5, 0, 0))
    finish_mesh(bpy.context.active_object, mat_brass, 3.0)

    export_asset("PIKU_FURN_WALL_CLOCK_V01", (0.45, -0.95, 0.08), (0, 0, -0.08))


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--polish3" in argv:
        build_cozy_armchair()
        build_bookshelf()
        build_wall_clock()
    else:
        build_pancake_stack()
        build_ramen_bowl()
        build_berry_pie()
        build_plush_teddy()
        build_bubble_wand()
        build_wooden_drum()
        build_cozy_armchair()
        build_bookshelf()
        build_wardrobe()
        build_wall_clock()
    print("[ALL DONE] Hand-painted 2.5D Home expansion props built & rendered!")
