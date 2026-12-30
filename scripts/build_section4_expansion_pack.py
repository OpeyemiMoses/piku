"""
PIKU: Section 4 Expansion Pack (12 Hand-Painted Stylized 2.5D GLBs)
1. 5 New Explore Worlds (Cat 10):
   - PIKU_WORLD_HOTSPRINGS_V01.glb      (Frostpeak Hot Springs)
   - PIKU_WORLD_CRYSTAL_CAVE_V01.glb    (Crystal Lantern Cave)
   - PIKU_WORLD_FLOATING_RUINS_V01.glb  (Skyward Floating Ruins)
   - PIKU_WORLD_BAKERY_V01.glb          (Golden Crumb Bakery)
   - PIKU_WORLD_OBSERVATORY_V01.glb     (Starlight Observatory & Museum)
2. 5 Seasonal Festival Overlay Props (Cat 16):
   - PIKU_SEASON_SPRING_EASTER_V01.glb
   - PIKU_SEASON_SUMMER_V01.glb
   - PIKU_SEASON_AUTUMN_V01.glb
   - PIKU_SEASON_WINTER_V01.glb
   - PIKU_SEASON_VALENTINE_V01.glb
3. 2 Home Expansion Assets (Cat 18 & 19):
   - PIKU_HOME_YARD_V01.glb             (Outdoor Sanctuary Garden Yard)
   - PIKU_FURN_DISPLAY_PEDESTAL_V01.glb (Carved Oak & Brass Display Pedestal)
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
QC_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/previews/section4_qc"
os.makedirs(EXPORTS_DIR, exist_ok=True)
os.makedirs(QC_DIR, exist_ok=True)


def make_extra_mats():
    return {
        "snow_soft": home_lib.make_mat_solid("S4_SnowSoft", (0.93, 0.96, 1.00), roughness=0.88),
        "cave_floor": sty.make_stylized_mat("S4_CaveFloor", "painted_stone", (0.22, 0.22, 0.36), (0.34, 0.34, 0.52), (0.48, 0.48, 0.66), roughness=0.84, use_vcol=False),
        "crystal_purple": home_lib.make_mat_solid("S4_CrystalPurp", (0.68, 0.32, 0.98), roughness=0.14, metallic=0.1, emission=(0.60, 0.26, 0.96), emission_strength=1.4),
        "crystal_cyan": home_lib.make_mat_solid("S4_CrystalCyan", (0.22, 0.88, 0.96), roughness=0.14, metallic=0.1, emission=(0.18, 0.84, 0.96), emission_strength=1.3),
        "sandstone_sky": sty.make_stylized_mat("S4_SkyStone", "painted_stone", (0.76, 0.68, 0.56), (0.88, 0.82, 0.68), (0.96, 0.92, 0.82), roughness=0.76, use_vcol=False),
        "brick_warm": sty.make_stylized_mat("S4_BrickWarm", "painted_terracotta", (0.58, 0.26, 0.18), (0.74, 0.38, 0.24), (0.88, 0.54, 0.34), roughness=0.76),
        "slate_navy": sty.make_stylized_mat("S4_SlateNavy", "painted_stone", (0.24, 0.30, 0.48), (0.38, 0.44, 0.64), (0.54, 0.60, 0.78), roughness=0.72, use_vcol=False),
        "velvet_crimson": home_lib.make_mat_solid("S4_VelvetRed", (0.62, 0.14, 0.22), roughness=0.84),
        "velvet_royal": home_lib.make_mat_solid("S4_VelvetRoyal", (0.24, 0.18, 0.54), roughness=0.82),
        "pumpkin_orange": home_lib.make_mat_solid("S4_Pumpkin", (0.94, 0.44, 0.12), roughness=0.58),
        "maple_red": home_lib.make_mat_solid("S4_MapleRed", (0.84, 0.24, 0.16), roughness=0.74),
        "rose_pink": home_lib.make_mat_solid("S4_RosePink", (0.96, 0.36, 0.54), roughness=0.58),
        "pastel_mint": home_lib.make_mat_solid("S4_PastelMint", (0.58, 0.90, 0.78), roughness=0.56),
        "pastel_lav": home_lib.make_mat_solid("S4_PastelLav", (0.78, 0.64, 0.98), roughness=0.56),
        "glass_display": home_lib.make_mat_solid("S4_Glass", (0.82, 0.94, 1.0), roughness=0.08, metallic=0.12),
        "grass_yard": sty.make_stylized_mat("S4_GrassYard", "painted_foliage", (0.28, 0.62, 0.22), (0.46, 0.80, 0.30), (0.68, 0.90, 0.38), roughness=0.84, use_vcol=False),
    }


def add_walkable_disc(name, radius, mat, col, parent, z=0.0, thickness=0.22, segs=40):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=thickness)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = (0, 0, z - thickness * 0.5)
    obj.data.materials.append(mat)
    sty.auto_uv_box(obj, scale=0.16)
    sty.apply_vertex_gradient(obj, (0.92, 0.92, 0.92), (1.02, 1.02, 1.02))
    col.objects.link(obj)
    obj.parent = parent
    return obj


def add_crystal_cluster(name, loc, mat, col, parent, scale=1.0, rot_z=0.0):
    root = bpy.data.objects.new(name, None)
    root.location = loc
    root.rotation_euler = (0, 0, rot_z)
    root.scale = (scale, scale, scale)
    col.objects.link(root)
    root.parent = parent
    specs = [
        (0.0, 0.0, 0.9, 0.28, 0.04, 1.8, (0.04, -0.05, 0)),
        (0.32, 0.14, 0.65, 0.20, 0.03, 1.3, (0.18, 0.26, 0.5)),
        (-0.30, -0.18, 0.55, 0.18, 0.03, 1.1, (-0.22, -0.24, -0.4)),
        (0.12, -0.34, 0.45, 0.15, 0.02, 0.9, (-0.28, 0.16, 0.2)),
    ]
    for i, (x, y, z, r1, r2, h, r) in enumerate(specs):
        sty.add_tapered_cyl(f"{name}_Spire_{i}", r1, r2, h, (x, y, z), mat, col, root, segs=6, rot=r, grad=False)
    return root


def export_glb(asset_id, root, render_qc_view=False):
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
        export_image_quality=85,
        export_materials="EXPORT",
    )
    if render_qc_view:
        render_quick_qc(asset_id)
    size_mb = round(os.path.getsize(out_path) / (1024 * 1024), 2)
    print(f"EXPORTED {asset_id}.glb ({size_mb} MB)", flush=True)
    return {"asset_id": asset_id, "mb": size_mb}


def render_quick_qc(asset_id):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 420
    scene.render.film_transparent = False
    world = scene.world or bpy.data.worlds.new("S4World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.76, 0.88, 0.98, 1.0)
        bg.inputs[1].default_value = 0.9

    ld = bpy.data.lights.new("QCSun", type="SUN")
    ld.energy = 3.2
    lo = bpy.data.objects.new("QCSun", ld)
    lo.rotation_euler = (math.radians(48), 0, math.radians(32))
    scene.collection.objects.link(lo)

    bpy.context.view_layer.update()
    pts = []
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for c in obj.bound_box:
                pts.append(obj.matrix_world @ Vector(c))
    if not pts:
        return
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (mn + mx) * 0.5
    rad = min(max((mx - mn).length * 0.5, 1.2), 24.0)
    cam_d = bpy.data.cameras.new("QCCam")
    cam_d.lens = 35.0
    cam = bpy.data.objects.new("QCCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = center + Vector((rad * 0.85, -rad * 1.45, rad * 0.72))
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(QC_DIR, f"{asset_id}.png")
    bpy.ops.render.render(write_still=True)


# ==================== 1. FROSTPEAK HOT SPRINGS ====================
def build_hotsprings():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_HOTSPRINGS_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    ex = make_extra_mats()

    add_walkable_disc("HotSprings_Ground", 42.0, ex["snow_soft"], col, root, z=0.0)
    # Central stone-rimmed steaming thermal spring pool
    sty.add_tapered_cyl("HotSprings_Water_Main", 5.8, 5.8, 0.14, (0, -7.5, 0.08), pal["water_crystal"], col, root, segs=32, grad=False)
    for i in range(16):
        ang = i * (2 * math.pi / 16)
        bx, by = math.cos(ang) * 6.0, -7.5 + math.sin(ang) * 6.0
        sty.build_stylized_boulder(f"PoolRock_{i}", (bx, by, 0.0), pal, col, root, scale=(1.15, 0.95, 0.65), rot_z=ang, mossy=False)

    # Secondary side hot pool (east)
    sty.add_tapered_cyl("HotSprings_Water_East", 3.6, 3.6, 0.14, (13.5, 4.0, 0.08), pal["water_crystal"], col, root, segs=24, grad=False)
    for i in range(10):
        ang = i * (2 * math.pi / 10)
        sty.build_stylized_boulder(f"EastRock_{i}", (13.5 + math.cos(ang) * 3.8, 4.0 + math.sin(ang) * 3.8, 0.0), pal, col, root, scale=(0.95, 0.85, 0.55), rot_z=ang, mossy=False)

    # Cedar Bathhouse Pavilion (north-west)
    sty.build_paw_cottage("Bathhouse_Pavilion", (-11.0, 10.5, 0.0), pal, col, root, rot_z=0.32, scale=1.25, roof_key="roof_teal")
    # Walkable cedar soak deck beside main pool
    sty.add_bevel_box("Soak_Deck_Walkable", (7.5, 3.4, 0.22), (0, -0.5, 0.11), pal["wood_warm"], col, root, bevel=0.04)
    sty.build_park_bench("Soak_Bench_1", (-5.5, 2.5, 0.0), pal, col, root, rot_z=0.25)
    sty.build_park_bench("Soak_Bench_2", (6.5, -2.0, 0.0), pal, col, root, rot_z=-0.5)
    sty.build_artisan_stall("Tea_Towel_Stall", (11.0, 12.0, 0.0), pal, col, root, rot_z=-0.55, scale=1.15, awning_key="awning_teal", goods="bakery")
    sty.build_waterfall_backdrop("Thermal_Waterfall", (0, -21.0, 0.0), pal, col, root, scale=1.55)
    sty.build_stepping_stones("SpringPath", [(0, 6, 0.7, 0.55, 0.1), (0, 3, 0.65, 0.5, -0.2), (-3, 5, 0.7, 0.5, 0.3), (-7, 7, 0.75, 0.55, 0.1), (4, 6, 0.65, 0.5, -0.15), (8, 8, 0.7, 0.55, 0.25)], pal, col, root)

    # Perimeter snow-dusted pines & lanterns
    for i in range(14):
        ang = i * (2 * math.pi / 14)
        r = 25.5 + (i % 3) * 3.5
        sty.build_stylized_pine(f"FrostPine_{i}", (math.cos(ang) * r, math.sin(ang) * r, 0.0), pal, col, root, scale=1.15 + (i % 3) * 0.22, rot_z=ang)
    for lx, ly in [(-7.5, -5.5), (7.5, -5.5), (-4.0, 6.0), (5.0, 8.0), (10.0, 1.0)]:
        sty.build_lantern_post(f"HotLantern_{lx}_{ly}", (lx, ly, 0.0), pal, col, root)
    return export_glb("PIKU_WORLD_HOTSPRINGS_V01", root, render_qc_view=True)


# ==================== 2. CRYSTAL LANTERN CAVE ====================
def build_crystal_cave():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_CRYSTAL_CAVE_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    ex = make_extra_mats()

    add_walkable_disc("Cave_Ground", 42.0, ex["cave_floor"], col, root, z=0.0)
    # Glowing underground river & walkable arched bridge
    sty.add_bevel_box("Cave_Water_River", (68.0, 5.4, 0.10), (0, -8.5, 0.05), pal["water_crystal"], col, root, bevel=0.01, grad=False)
    sty.build_arched_bridge("Cave_Bridge_Walkable", (0, -8.5, 0.0), pal, col, root, rot_z=math.pi * 0.5, scale=1.22)

    # Hero glowing amethyst & cyan crystal clusters
    crystals = [
        (-9.5, 9.0, ex["crystal_purple"], 2.2),
        (10.5, 8.5, ex["crystal_cyan"], 2.0),
        (-14.0, -3.0, ex["crystal_cyan"], 1.8),
        (14.5, -2.5, ex["crystal_purple"], 2.1),
        (0.0, 15.5, ex["crystal_purple"], 2.6),
        (-6.0, -15.5, ex["crystal_cyan"], 1.9),
        (8.5, -15.0, ex["crystal_purple"], 1.8),
    ]
    for i, (cx, cy, mat, sc) in enumerate(crystals):
        add_crystal_cluster(f"HeroCrystal_{i}", (cx, cy, 0.0), mat, col, root, scale=sc, rot_z=i * 0.8)

    # Cozy cavern camp benches, gemstone stall & glowing mushrooms
    sty.build_artisan_stall("Geode_Stall", (-10.0, 1.5, 0.0), pal, col, root, rot_z=0.55, scale=1.1, awning_key="awning_amber", goods="trinkets")
    sty.build_park_bench("Cave_Bench_1", (6.5, 4.5, 0.0), pal, col, root, rot_z=-0.35)
    sty.build_picnic_table("Cave_Rest_Table", (9.0, -1.5, 0.0), pal, col, root, rot_z=0.2)
    for mx, my, sc in [(-5.5, 7.0, 1.2), (6.0, 9.5, 1.05), (-12.5, -12.0, 1.3), (12.0, -12.5, 1.15)]:
        sty.build_giant_mushroom(f"CaveMush_{mx}", (mx, my, 0.0), pal, col, root, scale=sc)
    for lx, ly in [(-4.0, 2.0), (4.5, 2.0), (-4.0, -4.5), (4.5, -4.5), (0.0, 10.0)]:
        sty.build_lantern_post(f"CaveLantern_{lx}_{ly}", (lx, ly, 0.0), pal, col, root)

    # Cavern boulder ring wall
    for i in range(18):
        ang = i * (2 * math.pi / 18)
        r = 28.5 + (i % 2) * 3.0
        sty.build_stylized_boulder(f"CavernWall_{i}", (math.cos(ang) * r, math.sin(ang) * r, 0.0), pal, col, root, scale=(3.4, 2.8, 3.8 + (i % 3)), rot_z=ang, mossy=False)
    return export_glb("PIKU_WORLD_CRYSTAL_CAVE_V01", root, render_qc_view=True)


# ==================== 3. SKYWARD FLOATING RUINS ====================
def build_floating_ruins():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_FLOATING_RUINS_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    ex = make_extra_mats()

    add_walkable_disc("Ruins_Ground_Terrace", 40.0, ex["sandstone_sky"], col, root, z=0.0, thickness=0.6)
    # Central glowing Ancient Rune Sundial Plaza
    sty.add_tapered_cyl("Sundial_Base", 3.6, 3.3, 0.28, (0, 0, 0.14), pal["stone_masonry"], col, root, segs=24)
    sty.add_tapered_cyl("Sundial_Ring", 2.9, 2.9, 0.08, (0, 0, 0.30), pal["brass_warm"], col, root, segs=24, grad=False)
    sty.add_tapered_cyl("Sundial_Obelisk", 0.42, 0.14, 2.8, (0, 0, 1.65), ex["crystal_cyan"], col, root, segs=6, grad=False)

    # Ring of mossy sky-temple columns + arched lintels
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        cx, cy = math.cos(ang) * 11.5, math.sin(ang) * 11.5
        col_h = 4.6 if i % 2 == 0 else 3.2
        sty.add_tapered_cyl(f"SkyCol_{i}", 0.56, 0.48, col_h, (cx, cy, col_h * 0.5), ex["sandstone_sky"], col, root, segs=12)
        sty.add_bevel_box(f"SkyCap_{i}", (1.35, 1.35, 0.32), (cx, cy, col_h + 0.16), pal["stone_warm"], col, root)
        sty.build_lush_bush(f"ColBush_{i}", (cx * 1.12, cy * 1.12, 0.0), pal, col, root, scale=1.0)

    # Grand Sky Archways & Gazebo
    sty.build_star_archway("North_Sky_Arch", (0, 15.0, 0.0), pal, col, root, scale=1.45)
    sty.build_mossy_cliff_gazebo("East_Sky_Gazebo", (15.5, 4.0, 0.0), pal, col, root, rot_z=-0.6, scale=1.15)
    sty.build_park_bench("Ruins_Bench_1", (-8.0, 6.0, 0.0), pal, col, root, rot_z=0.6)
    sty.build_park_bench("Ruins_Bench_2", (8.0, -6.5, 0.0), pal, col, root, rot_z=-2.2)
    sty.build_hero_lantern_oak("Sky_Ancient_Oak", (-14.5, -8.5, 0.0), pal, col, root, scale=1.2)

    # Fluffy cloud ring encircling the floating island
    for i in range(16):
        ang = i * (2 * math.pi / 16)
        r = 29.0 + (i % 2) * 3.5
        sty.build_fluffy_cloud(f"RimCloud_{i}", (math.cos(ang) * r, math.sin(ang) * r, -1.2 + (i % 3) * 1.1), pal, col, root, scale=2.2)
    return export_glb("PIKU_WORLD_FLOATING_RUINS_V01", root, render_qc_view=True)


# ==================== 4. GOLDEN CRUMB BAKERY ====================
def build_bakery():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_BAKERY_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    ex = make_extra_mats()

    add_walkable_disc("Bakery_Ground_Plaza", 40.0, pal["stone_warm"], col, root, z=0.0)
    # Grand Golden Crumb Bakery Hall (north hero building)
    sty.build_paw_cottage("GoldenCrumb_Hall", (0, 12.0, 0.0), pal, col, root, rot_z=0.0, scale=1.55, roof_key="roof_coral")
    # Brick Hearth Oven + Chimney right beside the hall
    sty.add_bevel_box("Brick_Oven_Body", (3.2, 2.4, 2.4), (-8.5, 9.5, 1.2), ex["brick_warm"], col, root, bevel=0.08)
    sty.add_bevel_box("Brick_Oven_Fire", (1.2, 0.3, 0.9), (-8.5, 8.2, 0.95), pal["lantern_glow"], col, root, bevel=0.03, grad=False)
    sty.add_tapered_cyl("Brick_Oven_Chimney", 0.52, 0.42, 3.2, (-8.5, 9.8, 3.8), ex["brick_warm"], col, root, segs=10)

    # Pastry Counter & Espresso Bar stalls
    sty.build_artisan_stall("Pastry_Display_Counter", (9.5, 8.5, 0.0), pal, col, root, rot_z=-0.45, scale=1.25, awning_key="awning_amber", goods="bakery")
    sty.build_coffee_stall("Bakery_Latte_Bar", (-12.5, -2.0, 0.0), pal, col, root, rot_z=0.65, scale=1.1, awning_key="awning_red")
    sty.build_artisan_stall("Jam_Honey_Stall", (13.0, -3.5, 0.0), pal, col, root, rot_z=-0.8, scale=1.1, awning_key="awning_teal", goods="fruit")

    # Cozy Patisserie Tables & Benches
    for tx, ty in [(-5.5, 1.5), (5.5, 1.5), (-5.5, -6.5), (5.5, -6.5)]:
        sty.build_round_tavern_table(f"BakeryTable_{tx}_{ty}", (tx, ty, 0.0), pal, col, root, scale=1.05)
    sty.build_stone_fountain("Patisserie_Fountain", (0, -13.0, 0.0), pal, col, root, scale=1.1)

    for i in range(12):
        ang = i * (2 * math.pi / 12)
        r = 25.0
        sty.build_lush_bush(f"PatioPlanter_{i}", (math.cos(ang) * r, math.sin(ang) * r, 0.0), pal, col, root, scale=1.35)
        if i % 2 == 0:
            sty.build_lantern_post(f"BakeryLamp_{i}", (math.cos(ang) * 19.0, math.sin(ang) * 19.0, 0.0), pal, col, root)
    return export_glb("PIKU_WORLD_BAKERY_V01", root, render_qc_view=False)


# ==================== 5. STARLIGHT OBSERVATORY & MUSEUM ====================
def build_observatory():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_OBSERVATORY_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    ex = make_extra_mats()

    add_walkable_disc("Observatory_Ground_Plaza", 40.0, ex["slate_navy"], col, root, z=0.0)
    # Grand Domed Observatory Tower (north)
    sty.add_tapered_cyl("Obs_Tower_Base", 4.6, 4.3, 4.4, (0, 14.0, 2.2), pal["stucco_cream"], col, root, segs=24)
    sty.add_tapered_cyl("Obs_Dome_Trim", 4.5, 4.5, 0.35, (0, 14.0, 4.5), pal["brass_warm"], col, root, segs=24, grad=False)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=4.35)
    for v in list(bm.verts):
        if v.co.z < 0:
            v.co.z = 0
    me = bpy.data.meshes.new("Obs_Dome")
    bm.to_mesh(me)
    bm.free()
    dome = bpy.data.objects.new("Obs_Dome", me)
    dome.location = (0, 14.0, 4.55)
    dome.data.materials.append(pal["roof_teal"])
    sty.auto_uv_box(dome, scale=0.4)
    sty.apply_vertex_gradient(dome, (0.78, 0.82, 0.88), (1.08, 1.08, 1.02))
    col.objects.link(dome)
    dome.parent = root
    # Giant protruding brass refractor telescope tube
    sty.add_tapered_cyl("Obs_Main_Telescope", 0.65, 0.42, 4.8, (0, 10.5, 6.8), pal["brass_warm"], col, root, segs=16, rot=(math.radians(52), 0, 0), grad=False)

    # Central Brass Celestial Orrery Monument
    sty.add_tapered_cyl("Orrery_Plinth", 2.2, 1.9, 0.9, (0, 0, 0.45), pal["stone_masonry"], col, root, segs=18)
    sty.add_tapered_cyl("Orrery_Spindle", 0.14, 0.12, 2.6, (0, 0, 2.0), pal["brass_warm"], col, root, segs=12, grad=False)
    sty.add_tapered_cyl("Orrery_Sun", 0.52, 0.52, 0.52, (0, 0, 3.25), pal["lantern_glow"], col, root, segs=16, grad=False)
    for i, (rad, h, mat) in enumerate([(1.3, 2.8, pal["neon_cyan"]), (1.9, 3.4, ex["crystal_purple"]), (2.4, 2.5, pal["neon_gold"])]):
        ang = i * 2.1
        sty.add_tapered_cyl(f"Orrery_Planet_{i}", 0.28, 0.28, 0.28, (math.cos(ang) * rad, math.sin(ang) * rad, h), mat, col, root, segs=12, grad=False)

    # Museum Fossil & Crystal Display Cases (west & east wings)
    for side, sx in [("West", -11.5), ("East", 11.5)]:
        sty.add_bevel_box(f"Museum_Case_Base_{side}", (3.2, 1.6, 1.0), (sx, 3.5, 0.5), pal["wood_dark"], col, root)
        sty.add_bevel_box(f"Museum_Case_Glass_{side}", (2.9, 1.35, 1.4), (sx, 3.5, 1.7), ex["glass_display"], col, root, grad=False)
        add_crystal_cluster(f"Museum_Exhibit_{side}", (sx, 3.5, 1.0), ex["crystal_purple"] if sx < 0 else ex["crystal_cyan"], col, root, scale=0.68)
        sty.build_park_bench(f"Museum_Bench_{side}", (sx, -3.5, 0.0), pal, col, root, rot_z=0.0)

    # Viewing deck telescope (south)
    sty.add_tapered_cyl("Deck_Scope_Stand", 0.22, 0.14, 1.3, (0, -11.5, 0.65), pal["iron_dark"], col, root, segs=10, grad=False)
    sty.add_tapered_cyl("Deck_Scope_Tube", 0.24, 0.14, 1.6, (0, -11.5, 1.55), pal["brass_warm"], col, root, segs=12, rot=(math.radians(64), 0, 0), grad=False)

    for i in range(10):
        ang = i * (2 * math.pi / 10)
        sty.build_lantern_post(f"ObsLantern_{i}", (math.cos(ang) * 18.0, math.sin(ang) * 18.0, 0.0), pal, col, root)
    return export_glb("PIKU_WORLD_OBSERVATORY_V01", root, render_qc_view=True)


# ==================== 6. 5 SEASONAL FESTIVAL OVERLAY PROPS ====================
def build_seasonal_props():
    out = []
    # Spring / Easter: Blossom Arch & Painted Egg Basket
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_SEASON_SPRING_EASTER_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()
    sty.add_tapered_cyl("Spring_Post_L", 0.14, 0.12, 2.5, (-1.35, 0, 1.25), pal["wood_honey"], col, root)
    sty.add_tapered_cyl("Spring_Post_R", 0.14, 0.12, 2.5, (1.35, 0, 1.25), pal["wood_honey"], col, root)
    sty.add_bevel_box("Spring_Arch_Top", (3.2, 0.26, 0.26), (0, 0, 2.55), pal["wood_honey"], col, root)
    for i, (bx, bz, m) in enumerate([(-1.2, 2.6, pal["flower_pink"]), (-0.5, 2.8, ex["pastel_mint"]), (0.1, 2.85, pal["flower_gold"]), (0.7, 2.78, ex["pastel_lav"]), (1.25, 2.58, pal["flower_pink"])]):
        sty.add_tapered_cyl(f"Blossom_{i}", 0.34, 0.28, 0.32, (bx, 0, bz), m, col, root, segs=10, grad=False)
    # Painted Egg Basket beside right post
    sty.add_tapered_cyl("Egg_Basket", 0.38, 0.48, 0.42, (1.95, 0.2, 0.21), pal["roof_thatch"], col, root, segs=12)
    for i, (ox, oy, m) in enumerate([(-0.14, 0.06, ex["pastel_mint"]), (0.14, 0.05, pal["flower_pink"]), (0.0, -0.12, ex["pastel_lav"])]):
        sty.add_tapered_cyl(f"FestEgg_{i}", 0.13, 0.08, 0.26, (1.95 + ox, 0.2 + oy, 0.48), m, col, root, segs=10, grad=False)
    out.append(export_glb("PIKU_SEASON_SPRING_EASTER_V01", root, render_qc_view=False))

    # Summer: Tropical Tiki Surfboard & Sun Umbrella
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_SEASON_SUMMER_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()
    sty.add_tapered_cyl("Umbrella_Pole", 0.07, 0.06, 2.6, (0, 0, 1.3), pal["wood_honey"], col, root)
    sty.add_tapered_cyl("Umbrella_Canopy", 1.75, 0.15, 0.65, (0, 0, 2.55), pal["awning_amber"], col, root, segs=12, grad=False)
    sty.add_bevel_box("Surfboard", (0.58, 0.10, 2.15), (1.45, 0.1, 1.05), pal["awning_teal"], col, root, rot=(0, math.radians(-10), math.radians(15)), bevel=0.04, grad=False)
    sty.add_bevel_box("Cooler_Box", (0.72, 0.48, 0.46), (-0.95, 0.25, 0.23), pal["flag_red"], col, root)
    out.append(export_glb("PIKU_SEASON_SUMMER_V01", root, render_qc_view=False))

    # Autumn: Glowing Pumpkin Lantern Stack & Maple Harvest Arch
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_SEASON_AUTUMN_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()
    for i, (px, py, pz, r) in enumerate([(0, 0, 0.42, 0.52), (0, 0, 1.05, 0.38), (-0.85, 0.2, 0.34, 0.40), (0.85, 0.15, 0.36, 0.42)]):
        sty.add_tapered_cyl(f"Pumpkin_{i}", r, r * 0.92, r * 1.35, (px, py, pz), ex["pumpkin_orange"], col, root, segs=12, grad=False)
        sty.add_tapered_cyl(f"PumpkinStem_{i}", 0.06, 0.03, 0.22, (px, py, pz + r * 0.78), pal["wood_dark"], col, root, segs=6)
    sty.add_bevel_box("HayBale", (1.6, 0.85, 0.62), (0, -0.75, 0.31), pal["roof_thatch"], col, root)
    sty.add_tapered_cyl("Autumn_Glow", 0.22, 0.22, 0.22, (0, 0.35, 0.42), pal["lantern_glow"], col, root, segs=10, grad=False)
    out.append(export_glb("PIKU_SEASON_AUTUMN_V01", root, render_qc_view=False))

    # Winter: Snow-Dusted Evergreen Festival Tree & Gift Sled
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_SEASON_WINTER_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()
    sty.build_stylized_pine("Fest_Winter_Tree", (0, 0, 0), pal, col, root, scale=1.35)
    sty.add_tapered_cyl("Tree_Star_Top", 0.26, 0.06, 0.36, (0, 0, 4.45), pal["lantern_glow"], col, root, segs=5, grad=False)
    for i, (ox, oy, oz, m) in enumerate([(0.65, -0.35, 1.35, pal["flag_red"]), (-0.55, -0.45, 2.05, pal["neon_gold"]), (0.42, 0.38, 2.65, pal["neon_cyan"]), (-0.65, 0.25, 1.45, pal["flower_pink"])]):
        sty.add_tapered_cyl(f"Ornament_{i}", 0.14, 0.14, 0.14, (ox, oy, oz), m, col, root, segs=8, grad=False)
    sty.add_bevel_box("GiftBox_1", (0.52, 0.52, 0.46), (1.15, -0.55, 0.23), pal["flag_red"], col, root)
    sty.add_bevel_box("GiftBox_2", (0.44, 0.44, 0.38), (-1.05, -0.65, 0.19), pal["awning_teal"], col, root)
    out.append(export_glb("PIKU_SEASON_WINTER_V01", root, render_qc_view=False))

    # Valentine: Rose Heart Gazebo & Ribbon Lanterns
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_SEASON_VALENTINE_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()
    sty.add_tapered_cyl("Val_Post_L", 0.12, 0.10, 2.4, (-1.2, 0, 1.2), pal["stucco_cream"], col, root)
    sty.add_tapered_cyl("Val_Post_R", 0.12, 0.10, 2.4, (1.2, 0, 1.2), pal["stucco_cream"], col, root)
    sty.add_bevel_box("Val_Beam", (2.8, 0.22, 0.22), (0, 0, 2.45), pal["stucco_cream"], col, root)
    # Sculpted Heart Emblem crowning the arch
    sty.add_tapered_cyl("Heart_Lobe_L", 0.36, 0.36, 0.24, (-0.26, 0, 2.88), ex["rose_pink"], col, root, segs=12, rot=(math.pi * 0.5, 0, 0), grad=False)
    sty.add_tapered_cyl("Heart_Lobe_R", 0.36, 0.36, 0.24, (0.26, 0, 2.88), ex["rose_pink"], col, root, segs=12, rot=(math.pi * 0.5, 0, 0), grad=False)
    sty.add_bevel_box("Heart_Tip", (0.56, 0.22, 0.56), (0, 0, 2.60), ex["rose_pink"], col, root, rot=(0, math.radians(45), 0), grad=False)
    sty.build_park_bench("Val_Bench", (0, -0.25, 0.0), pal, col, root, scale=0.88)
    out.append(export_glb("PIKU_SEASON_VALENTINE_V01", root, render_qc_view=False))
    return out


# ==================== 7. OUTDOOR SANCTUARY GARDEN YARD ====================
def build_home_yard():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_HOME_YARD_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()

    # Lush enclosed garden lawn & wooden patio deck (matches Home room scale ~10x9m!)
    add_walkable_disc("Yard_Ground_Lawn", 9.6, ex["grass_yard"], col, root, z=0.0, thickness=0.20)
    sty.add_bevel_box("Yard_Wood_Deck_Walkable", (4.2, 3.0, 0.14), (0, -2.5, 0.07), pal["wood_warm"], col, root, bevel=0.03)

    # Cozy white/honey picket fence semicircle around back & sides
    for i in range(9):
        ang = math.radians(-150 + i * 37.5)
        fx, fy = math.cos(ang) * 7.4, math.sin(ang) * 7.4
        sty.build_split_fence(f"YardFence_{i}", (fx, fy, 0.0), pal, col, root, rot_z=ang + math.pi * 0.5, panels=2)

    # Garden koi pond (right) + stepping stones + hero shade oak + flowerbeds + swing bench
    sty.add_tapered_cyl("Yard_KoiPond_Water", 1.85, 1.85, 0.10, (3.6, 1.8, 0.05), pal["water_crystal"], col, root, segs=22, grad=False)
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        sty.build_stylized_boulder(f"PondStone_{i}", (3.6 + math.cos(ang) * 1.95, 1.8 + math.sin(ang) * 1.95, 0.0), pal, col, root, scale=(0.45, 0.38, 0.28), rot_z=ang)
    sty.build_hero_lantern_oak("Yard_Shade_Oak", (-4.8, 3.4, 0.0), pal, col, root, scale=0.82, with_lanterns=True, with_plaques=False)
    sty.build_park_bench("Yard_Garden_Bench", (0.0, 4.4, 0.0), pal, col, root, rot_z=0.0, scale=0.95)
    sty.build_stepping_stones("YardSteps", [(0, -0.5, 0.55, 0.42, 0.1), (0.3, 1.1, 0.5, 0.4, -0.2), (-0.4, 2.5, 0.55, 0.42, 0.2), (1.4, 1.5, 0.5, 0.38, -0.15)], pal, col, root)
    for bx, by in [(-3.6, -2.0), (4.4, -2.2), (-2.8, 4.2), (2.8, 4.4)]:
        sty.build_lush_bush(f"YardBush_{bx}_{by}", (bx, by, 0.0), pal, col, root, scale=0.88, with_flowers=True)
    sty.build_lantern_post("YardLantern_L", (-2.6, 2.2, 0.0), pal, col, root)
    sty.build_lantern_post("YardLantern_R", (2.6, -1.8, 0.0), pal, col, root)
    return export_glb("PIKU_HOME_YARD_V01", root, render_qc_view=True)


# ==================== 8. MUSEUM DISPLAY PEDESTAL ====================
def build_display_pedestal():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_FURN_DISPLAY_PEDESTAL_V01", None)
    col.objects.link(root)
    pal, ex = sty.make_palette(), make_extra_mats()

    # Stepped carved oak base + fluted column + brass trim + plush crimson velvet top cushion
    sty.add_tapered_cyl("Ped_Plinth_Bot", 0.42, 0.36, 0.14, (0, 0, 0.07), pal["wood_dark"], col, root, segs=12)
    sty.add_tapered_cyl("Ped_Column", 0.24, 0.22, 0.64, (0, 0, 0.46), pal["wood_warm"], col, root, segs=12)
    sty.add_tapered_cyl("Ped_Brass_Ring", 0.27, 0.27, 0.05, (0, 0, 0.78), pal["brass_warm"], col, root, segs=16, grad=False)
    sty.add_tapered_cyl("Ped_Top_Plate", 0.36, 0.40, 0.10, (0, 0, 0.85), pal["wood_dark"], col, root, segs=12)
    sty.add_tapered_cyl("Ped_Velvet_Cushion", 0.32, 0.28, 0.09, (0, 0, 0.94), ex["velvet_crimson"], col, root, segs=16, grad=False)
    return export_glb("PIKU_FURN_DISPLAY_PEDESTAL_V01", root, render_qc_view=True)


def run_all():
    results = []
    results.append(build_hotsprings())
    results.append(build_crystal_cave())
    results.append(build_floating_ruins())
    results.append(build_bakery())
    results.append(build_observatory())
    results.extend(build_seasonal_props())
    results.append(build_home_yard())
    results.append(build_display_pedestal())
    return results


if __name__ == "__main__":
    print(run_all(), flush=True)
