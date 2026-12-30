"""
PIKU: Rebuild PIKU_HOME_YARD_V01.glb (authentic lush storybook garden)
and PIKU_WORLD_BAKERY_V01.glb (authentic cozy indoor Golden Crumb Bakery interior).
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
import build_section4_expansion_pack as s4

EXPORTS_DIR = s4.EXPORTS_DIR
QC_DIR = s4.QC_DIR


def make_bakery_yard_mats():
    return {
        "tile_cream": home_lib.make_mat_solid("BY_TileCream", (0.96, 0.91, 0.82), roughness=0.52),
        "tile_butter": home_lib.make_mat_solid("BY_TileButter", (0.87, 0.72, 0.54), roughness=0.54),
        "wall_warm": home_lib.make_mat_solid("BY_WallWarm", (0.97, 0.92, 0.83), roughness=0.78),
        "wainscot_oak": sty.make_stylized_mat("BY_WainscotOak", "painted_wood", (0.48, 0.30, 0.16), (0.62, 0.42, 0.24), (0.74, 0.54, 0.34), roughness=0.68, use_vcol=False),
        "beam_walnut": home_lib.make_mat_solid("BY_BeamWalnut", (0.36, 0.21, 0.11), roughness=0.66),
        "marble_cream": home_lib.make_mat_solid("BY_MarbleCream", (0.96, 0.93, 0.87), roughness=0.35),
        "stone_mantel": home_lib.make_mat_solid("BY_StoneMantel", (0.72, 0.66, 0.58), roughness=0.72),
        "coral_roof": home_lib.make_mat_solid("BY_CoralRoof", (0.86, 0.36, 0.26), roughness=0.64),
        "brick_oven": sty.make_stylized_mat("BY_BrickOven", "painted_terracotta", (0.58, 0.24, 0.16), (0.74, 0.36, 0.22), (0.86, 0.48, 0.30), roughness=0.76, use_vcol=False),
        "glass_clear": home_lib.make_mat_solid("BY_GlassClear", (0.86, 0.95, 1.0), roughness=0.06, metallic=0.08),
        "window_sky": home_lib.make_mat_solid("BY_WindowSky", (0.72, 0.90, 1.0), roughness=0.2, emission=(0.76, 0.92, 1.0), emission_strength=0.95),
        "bread_gold": home_lib.make_mat_solid("BY_BreadGold", (0.82, 0.55, 0.24), roughness=0.62),
        "frosting_pink": home_lib.make_mat_solid("BY_FrostPink", (0.97, 0.62, 0.74), roughness=0.45),
        "frosting_cream": home_lib.make_mat_solid("BY_FrostCream", (0.99, 0.96, 0.88), roughness=0.42),
        "berry_jam": home_lib.make_mat_solid("BY_BerryJam", (0.76, 0.16, 0.30), roughness=0.35),
        "chalkboard": home_lib.make_mat_solid("BY_Chalkboard", (0.14, 0.22, 0.19), roughness=0.88),
        "flour_sack": home_lib.make_mat_solid("BY_FlourSack", (0.93, 0.88, 0.78), roughness=0.86),
        "soil_rich": home_lib.make_mat_solid("BY_SoilRich", (0.34, 0.22, 0.14), roughness=0.92),
        "picket_cream": home_lib.make_mat_solid("BY_PicketCream", (0.96, 0.93, 0.86), roughness=0.62),
        "terracotta": home_lib.make_mat_solid("BY_Terracotta", (0.78, 0.40, 0.24), roughness=0.72),
        "lily_green": home_lib.make_mat_solid("BY_LilyGreen", (0.28, 0.68, 0.32), roughness=0.58),
        "sunflower_y": home_lib.make_mat_solid("BY_Sunflower", (0.98, 0.80, 0.18), roughness=0.56),
        "lavender_p": home_lib.make_mat_solid("BY_Lavender", (0.64, 0.46, 0.92), roughness=0.64),
        "tulip_red": home_lib.make_mat_solid("BY_TulipRed", (0.94, 0.30, 0.40), roughness=0.54),
        "grass_lush": sty.make_stylized_mat("BY_GrassLush", "painted_foliage", (0.26, 0.62, 0.20), (0.44, 0.78, 0.28), (0.64, 0.88, 0.36), roughness=0.84, use_vcol=False),
    }


def add_picket_segment(name, p1, p2, mat, col, parent):
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    length = math.hypot(dx, dy)
    ang = math.atan2(dy, dx)
    mx, my = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
    seg = bpy.data.objects.new(name, None)
    seg.location = (mx, my, 0.0)
    seg.rotation_euler = (0, 0, ang)
    col.objects.link(seg)
    seg.parent = parent
    # Horizontal rails
    sty.add_bevel_box(f"{name}_RailBot", (length, 0.08, 0.09), (0, 0, 0.30), mat, col, seg, grad=False)
    sty.add_bevel_box(f"{name}_RailTop", (length, 0.08, 0.09), (0, 0, 0.78), mat, col, seg, grad=False)
    # Corner posts + pointed pickets
    n_pickets = max(4, int(length / 0.26))
    for i in range(n_pickets + 1):
        u = (i / n_pickets) - 0.5
        px = u * length
        is_post = i == 0 or i == n_pickets
        h = 1.08 if is_post else 0.96
        w = 0.14 if is_post else 0.11
        sty.add_bevel_box(f"{name}_P_{i}", (w, 0.07 if not is_post else 0.14, h), (px, 0, h * 0.5), mat, col, seg, bevel=0.015, grad=False)


def add_raised_flower_bed(name, loc, size_xy, pal, bm_mats, col, parent, flower_mat):
    root = bpy.data.objects.new(name, None)
    root.location = loc
    col.objects.link(root)
    root.parent = parent
    sx, sy = size_xy
    # Timber frame & rich soil
    sty.add_bevel_box(f"{name}_Frame", (sx, sy, 0.40), (0, 0, 0.20), pal["wood_warm"], col, root, bevel=0.03)
    sty.add_bevel_box(f"{name}_Soil", (sx - 0.22, sy - 0.22, 0.34), (0, 0, 0.24), bm_mats["soil_rich"], col, root, bevel=0.02, grad=False)
    # Leafy garden plants & bright blooms
    nx = max(2, int(sx / 0.55))
    ny = max(2, int(sy / 0.55))
    for ix in range(nx):
        for iy in range(ny):
            px = -sx * 0.34 + (ix / max(1, nx - 1)) * sx * 0.68
            py = -sy * 0.32 + (iy / max(1, ny - 1)) * sy * 0.64
            sty.add_tapered_cyl(f"{name}_Leaf_{ix}_{iy}", 0.16, 0.12, 0.26, (px, py, 0.50), bm_mats["lily_green"], col, root, segs=8, grad=False)
            sty.add_tapered_cyl(f"{name}_Bloom_{ix}_{iy}", 0.13, 0.11, 0.14, (px, py, 0.68 + ((ix + iy) % 2) * 0.06), flower_mat, col, root, segs=8, grad=False)


# ==================== 1. AUTHENTIC LUSH STORYBOOK GARDEN YARD ====================
def rebuild_home_yard():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_HOME_YARD_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    bm_mats = make_bakery_yard_mats()

    # Lush lawn ground disc (radius 11m, walkable interior inside picket fence radius ~7.2m)
    s4.add_walkable_disc("Yard_Ground_Lawn", 11.2, bm_mats["grass_lush"], col, root, z=0.0, thickness=0.22, segs=48)

    # Complete cozy cream picket fence enclosure around back & sides (10-sided horseshoe open slightly toward front camera!)
    fence_pts = [
        (-7.4, -5.2), (-7.8, -1.5), (-7.6, 2.5), (-5.8, 6.2), (-2.0, 7.6),
        (2.0, 7.6), (5.8, 6.2), (7.6, 2.5), (7.8, -1.5), (7.4, -5.2),
    ]
    for i in range(len(fence_pts) - 1):
        # Leave central north archway gap between (-2.0, 7.6) and (2.0, 7.6)
        if i == 4:
            continue
        add_picket_segment(f"YardPicket_{i}", fence_pts[i], fence_pts[i + 1], bm_mats["picket_cream"], col, root)

    # Rose-draped Wooden Garden Trellis Archway at north center (Blender (0, 7.5) -> Three (0, -7.5))
    sty.add_tapered_cyl("Arch_Post_L", 0.14, 0.13, 2.8, (-1.85, 7.5, 1.4), bm_mats["picket_cream"], col, root, grad=False)
    sty.add_tapered_cyl("Arch_Post_R", 0.14, 0.13, 2.8, (1.85, 7.5, 1.4), bm_mats["picket_cream"], col, root, grad=False)
    sty.add_bevel_box("Arch_TopBeam", (4.1, 0.36, 0.24), (0.0, 7.5, 2.86), bm_mats["picket_cream"], col, root, grad=False)
    for idx, (ax, az, m) in enumerate([
        (-1.6, 2.95, bm_mats["tulip_red"]), (-0.85, 3.05, bm_mats["sunflower_y"]),
        (0.0, 3.08, bm_mats["lavender_p"]), (0.85, 3.05, bm_mats["tulip_red"]),
        (1.6, 2.95, bm_mats["sunflower_y"]),
    ]):
        sty.add_tapered_cyl(f"ArchLeaf_{idx}", 0.42, 0.36, 0.34, (ax, 7.5, az - 0.10), bm_mats["lily_green"], col, root, segs=10, grad=False)
        sty.add_tapered_cyl(f"ArchRose_{idx}", 0.22, 0.18, 0.20, (ax, 7.35, az + 0.08), m, col, root, segs=8, grad=False)

    # Winding Flagstone Garden Stepping Path from center toward bench, flower beds, and patio
    sty.build_stepping_stones(
        "YardGardenPath",
        [
            (0.0, -3.4, 0.62, 0.48, 0.1),
            (-0.2, -1.9, 0.58, 0.45, -0.15),
            (0.1, -0.4, 0.64, 0.48, 0.08),
            (0.0, 1.2, 0.58, 0.44, -0.12),
            (-0.1, 2.7, 0.62, 0.46, 0.15),
            (0.0, 4.1, 0.60, 0.45, -0.05),
            (-1.8, 0.6, 0.52, 0.40, 0.25),
            (2.0, -1.4, 0.52, 0.40, -0.22),
        ],
        pal, col, root,
    )

    # Raised Timber Flower & Herb Beds (West side: Blender (-4.4, 1.8) & (-4.4, -2.0) -> Three (-4.4, -1.8) & (-4.4, 2.0))
    add_raised_flower_bed("FlowerBed_Tulips", (-4.4, 1.8, 0.0), (2.2, 1.45), pal, bm_mats, col, root, bm_mats["tulip_red"])
    add_raised_flower_bed("FlowerBed_Sunflowers", (-4.4, -2.0, 0.0), (2.2, 1.45), pal, bm_mats, col, root, bm_mats["sunflower_y"])
    # Cute Terracotta Pots & Brass Watering Can beside flower bed
    sty.add_tapered_cyl("GardenPot_1", 0.20, 0.28, 0.34, (-3.0, -0.1, 0.17), bm_mats["terracotta"], col, root, segs=12, grad=False)
    sty.add_tapered_cyl("GardenPot_Bloom", 0.22, 0.18, 0.20, (-3.0, -0.1, 0.42), bm_mats["lavender_p"], col, root, segs=10, grad=False)
    sty.add_tapered_cyl("WateringCan_Body", 0.16, 0.14, 0.24, (-3.2, -0.75, 0.12), pal["brass_warm"], col, root, segs=10, grad=False)
    sty.add_tapered_cyl("WateringCan_Spout", 0.035, 0.05, 0.28, (-3.02, -0.75, 0.18), pal["brass_warm"], col, root, segs=8, rot=(0, math.radians(58), 0), grad=False)

    # Stone-rimmed Garden Koi & Lily Pond (East-North corner: Blender (4.2, 2.8) -> Three (4.2, -2.8), radius 1.95m)
    sty.add_tapered_cyl("Yard_KoiPond_Water", 1.95, 1.95, 0.10, (4.2, 2.8, 0.05), pal["water_crystal"], col, root, segs=28, grad=False)
    for i in range(12):
        ang = i * (2 * math.pi / 12)
        sty.build_stylized_boulder(
            f"PondStone_{i}",
            (4.2 + math.cos(ang) * 2.05, 2.8 + math.sin(ang) * 2.05, 0.0),
            pal, col, root, scale=(0.48, 0.40, 0.30), rot_z=ang, mossy=True,
        )
    # Floating lily pads & lotus blossoms on pond surface
    for lx, ly, lr in [(3.7, 3.2, 0.34), (4.7, 2.4, 0.30), (4.1, 2.1, 0.26)]:
        sty.add_tapered_cyl(f"LilyPad_{lx}_{ly}", lr, lr, 0.03, (lx, ly, 0.11), bm_mats["lily_green"], col, root, segs=14, grad=False)
    sty.add_tapered_cyl("PondLotus", 0.14, 0.06, 0.12, (3.7, 3.2, 0.18), bm_mats["tulip_red"], col, root, segs=10, grad=False)

    # Cozy Garden Bench (North: Blender (0.0, 5.4) -> Three (0.0, -5.4))
    sty.build_park_bench("Yard_Garden_Bench", (0.0, 5.4, 0.0), pal, col, root, rot_z=0.0, scale=1.0)

    # Sunny Garden Patio Table + Umbrella (East-South: Blender (4.2, -2.5) -> Three (4.2, 2.5))
    sty.build_round_tavern_table("Yard_Patio_Table", (4.2, -2.5, 0.0), pal, col, root, scale=0.82)
    sty.add_tapered_cyl("Yard_Umbrella_Pole", 0.055, 0.05, 2.5, (4.2, -2.5, 1.25), pal["wood_honey"], col, root)
    sty.add_tapered_cyl("Yard_Umbrella_Top", 1.55, 0.14, 0.56, (4.2, -2.5, 2.45), pal["awning_teal"], col, root, segs=12, grad=False)

    # Hero Garden Shade Tree (North-West: Blender (-5.0, 4.8) -> Three (-5.0, -4.8))
    sty.build_hero_lantern_oak("Yard_Shade_Oak", (-5.0, 4.8, 0.0), pal, col, root, scale=0.78, with_lanterns=True, with_plaques=False)

    # Wooden Birdhouse Post (North-East: Blender (4.8, 5.6) -> Three (4.8, -5.6))
    sty.add_tapered_cyl("Birdhouse_Post", 0.07, 0.06, 1.75, (4.8, 5.6, 0.875), pal["wood_warm"], col, root)
    sty.add_bevel_box("Birdhouse_Body", (0.42, 0.36, 0.44), (4.8, 5.6, 1.92), bm_mats["picket_cream"], col, root, grad=False)
    sty.add_bevel_box("Birdhouse_Roof", (0.56, 0.48, 0.16), (4.8, 5.6, 2.20), bm_mats["coral_roof"], col, root, grad=False)

    # Blooming Perimeter Garden Bushes & Lanterns
    for bx, by in [(-6.4, 0.2), (-6.2, -4.0), (6.4, 0.0), (6.2, -4.2), (-3.2, 6.2), (3.0, 6.2)]:
        sty.build_lush_bush(f"YardHedge_{bx}_{by}", (bx, by, 0.0), pal, col, root, scale=0.95, with_flowers=True)
    sty.build_lantern_post("YardLantern_W", (-2.2, 4.8, 0.0), pal, col, root)
    sty.build_lantern_post("YardLantern_E", (2.2, 4.8, 0.0), pal, col, root)

    return s4.export_glb("PIKU_HOME_YARD_V01", root, render_qc_view=True)


# ==================== 2. AUTHENTIC INDOOR GOLDEN CRUMB BAKERY ====================
def rebuild_bakery_interior():
    home_lib.clear_scene()
    col = bpy.context.scene.collection
    root = bpy.data.objects.new("PIKU_WORLD_BAKERY_V01", None)
    col.objects.link(root)
    pal = sty.make_palette()
    bm_mats = make_bakery_yard_mats()

    # Checkered warm cream & butterscotch indoor bakery floor (21m wide x 17m deep, Blender X in [-10.5, 10.5], Y in [-8.5, 8.5])
    sty.add_bevel_box("Bakery_Floor_Base", (21.4, 17.4, 0.22), (0, 0, -0.11), bm_mats["tile_cream"], col, root, bevel=0.01, grad=False)
    # Checkerboard tiles flush at z = 0.004
    tile_sz = 1.5
    for ix in range(-7, 7):
        for iy in range(-5, 6):
            if (ix + iy) % 2 == 0:
                tx = (ix + 0.5) * tile_sz
                ty = (iy + 0.5) * tile_sz
                sty.add_bevel_box(
                    f"Tile_{ix}_{iy}",
                    (tile_sz - 0.04, tile_sz - 0.04, 0.012),
                    (tx, ty, 0.006),
                    bm_mats["tile_butter"], col, root, bevel=0.003, grad=False,
                )

    # 3 Tall Indoor Bakery Walls (North back wall at Y=8.5, West wall at X=-10.5, East wall at X=10.5; South stays open/low rail so camera never clips!)
    wall_h = 5.6
    # North Back Wall + Oak Wainscoting + Timber Beams
    sty.add_bevel_box("Bakery_Wall_North", (21.4, 0.42, wall_h), (0, 8.6, wall_h * 0.5), bm_mats["wall_warm"], col, root, grad=False)
    sty.add_bevel_box("Bakery_Wainscot_North", (21.2, 0.48, 1.35), (0, 8.54, 0.68), bm_mats["wainscot_oak"], col, root, grad=False)
    # West Wall
    sty.add_bevel_box("Bakery_Wall_West", (0.42, 17.4, wall_h), (-10.6, 0, wall_h * 0.5), bm_mats["wall_warm"], col, root, grad=False)
    sty.add_bevel_box("Bakery_Wainscot_West", (0.48, 17.2, 1.35), (-10.54, 0, 0.68), bm_mats["wainscot_oak"], col, root, grad=False)
    # East Wall
    sty.add_bevel_box("Bakery_Wall_East", (0.42, 17.4, wall_h), (10.6, 0, wall_h * 0.5), bm_mats["wall_warm"], col, root, grad=False)
    sty.add_bevel_box("Bakery_Wainscot_East", (0.48, 17.2, 1.35), (10.54, 0, 0.68), bm_mats["wainscot_oak"], col, root, grad=False)
    # Low Decorative Brass/Oak Entrance Half-Rail on South edge (Y=-8.5) with wide central Welcome Mat doorway!
    sty.add_bevel_box("Bakery_Rail_SW", (7.2, 0.24, 0.92), (-6.8, -8.4, 0.46), bm_mats["wainscot_oak"], col, root, grad=False)
    sty.add_bevel_box("Bakery_Rail_SE", (7.2, 0.24, 0.92), (6.8, -8.4, 0.46), bm_mats["wainscot_oak"], col, root, grad=False)
    sty.add_bevel_box("Bakery_WelcomeMat", (2.8, 1.25, 0.03), (0.0, -7.6, 0.015), pal["awning_amber"], col, root, bevel=0.01, grad=False)

    # Overhead Exposed Warm Walnut Ceiling Beams (2 high beams toward back so camera has a crisp view!)
    for by in [1.5, 6.5]:
        sty.add_bevel_box(f"CeilingBeam_{by}", (21.2, 0.32, 0.32), (0, by, wall_h - 0.16), bm_mats["beam_walnut"], col, root, grad=False)
    # Vertical corner & mid timber columns
    for cx, cy in [(-10.3, 8.3), (10.3, 8.3), (-10.3, 0.0), (10.3, 0.0), (-10.3, -8.3), (10.3, -8.3)]:
        sty.add_bevel_box(f"WallPost_{cx}_{cy}", (0.34, 0.34, wall_h), (cx, cy, wall_h * 0.5), bm_mats["beam_walnut"], col, root, grad=False)

    # Sunlit Arched Bakery Windows along West Wall
    for wy in [-3.8, 2.8]:
        sty.add_bevel_box(f"WestWinFrame_{wy}", (0.16, 2.6, 2.3), (-10.32, wy, 2.85), bm_mats["beam_walnut"], col, root, grad=False)
        sty.add_bevel_box(f"WestWinGlass_{wy}", (0.18, 2.25, 1.95), (-10.30, wy, 2.85), bm_mats["window_sky"], col, root, grad=False)
        sty.add_bevel_box(f"WestWinMullionV_{wy}", (0.20, 0.10, 2.0), (-10.28, wy, 2.85), bm_mats["beam_walnut"], col, root, grad=False)
        sty.add_bevel_box(f"WestWinMullionH_{wy}", (0.20, 2.3, 0.10), (-10.28, wy, 2.85), bm_mats["beam_walnut"], col, root, grad=False)

    # Bakery Menu Chalkboard on North Wall
    sty.add_bevel_box("MenuFrame", (3.6, 0.14, 1.75), (3.4, 8.30, 3.35), bm_mats["beam_walnut"], col, root, grad=False)
    sty.add_bevel_box("MenuBoard", (3.3, 0.16, 1.48), (3.4, 8.28, 3.35), bm_mats["chalkboard"], col, root, grad=False)

    # 1. BRICK WOOD-FIRED BREAD OVEN (North-West: Blender (-6.8, 6.4) -> Three (-6.8, -6.4))
    sty.add_bevel_box("Oven_Base", (3.6, 2.6, 1.2), (-6.8, 6.4, 0.6), bm_mats["brick_oven"], col, root, bevel=0.06, grad=False)
    sty.add_tapered_cyl("Oven_Dome", 1.55, 1.10, 1.65, (-6.8, 6.5, 2.0), bm_mats["brick_oven"], col, root, segs=16, grad=False)
    sty.add_bevel_box("Oven_Firebox", (1.35, 0.35, 0.92), (-6.8, 5.15, 1.55), pal["lantern_glow"], col, root, bevel=0.04, grad=False)
    sty.add_bevel_box("Oven_Mantel", (3.85, 2.8, 0.18), (-6.8, 6.4, 1.22), bm_mats["stone_mantel"], col, root, grad=False)
    sty.add_tapered_cyl("Oven_Chimney", 0.54, 0.46, 3.0, (-6.8, 6.7, 4.1), bm_mats["brick_oven"], col, root, segs=12, grad=False)
    # Stacked Flour Sacks right next to oven (Blender (-9.2, 5.2) -> Three (-9.2, -5.2))
    for i, (fx, fy, fz) in enumerate([(-9.2, 5.2, 0.38), (-9.0, 4.4, 0.34), (-9.2, 4.85, 0.98)]):
        sty.add_tapered_cyl(f"FlourSack_{i}", 0.42, 0.32, 0.72, (fx, fy, fz), bm_mats["flour_sack"], col, root, segs=12, grad=False)

    # 2. ARTISAN BREAD RACK SHELVING (North-Center: Blender (-1.8, 7.5) -> Three (-1.8, -7.5))
    sty.add_bevel_box("BreadRack_Back", (3.4, 0.95, 2.8), (-1.8, 7.6, 1.4), bm_mats["wainscot_oak"], col, root, bevel=0.03, grad=False)
    for row_i, sz in enumerate([0.85, 1.55, 2.25]):
        for col_i, sx in enumerate([-2.9, -2.15, -1.4, -0.65]):
            sty.add_tapered_cyl(
                f"Loaf_{row_i}_{col_i}", 0.24, 0.20, 0.28, (sx, 7.22, sz),
                bm_mats["bread_gold"], col, root, segs=10, rot=(0, math.pi * 0.5, 0), grad=False,
            )

    # 3. LONG OAK & BRASS PASTRY DISPLAY COUNTER (North-East: Blender (3.6, 4.6) -> Three (3.6, -4.6), wide open room behind for Barista!)
    sty.add_bevel_box("PastryCounter_Base", (6.2, 1.35, 0.95), (3.6, 4.6, 0.475), bm_mats["wainscot_oak"], col, root, bevel=0.03, grad=False)
    sty.add_bevel_box("PastryCounter_Top", (6.35, 1.48, 0.10), (3.6, 4.6, 0.98), bm_mats["marble_cream"], col, root, grad=False)
    # Open brass-framed pastry display stand so every croissant, pink cake & berry tart gleams clearly!
    for fpx in [0.65, 4.75]:
        sty.add_tapered_cyl(f"CasePostF_{fpx}", 0.035, 0.035, 0.72, (fpx, 4.10, 1.38), pal["brass_warm"], col, root, segs=8, grad=False)
        sty.add_tapered_cyl(f"CasePostB_{fpx}", 0.035, 0.035, 0.72, (fpx, 4.98, 1.38), pal["brass_warm"], col, root, segs=8, grad=False)
    sty.add_bevel_box("CaseCanopyBarF", (4.2, 0.06, 0.06), (2.7, 4.10, 1.74), pal["brass_warm"], col, root, grad=False)
    sty.add_bevel_box("CaseCanopyBarB", (4.2, 0.06, 0.06), (2.7, 4.98, 1.74), pal["brass_warm"], col, root, grad=False)
    for pi, (px, m) in enumerate([(1.15, bm_mats["bread_gold"]), (1.92, bm_mats["frosting_pink"]), (2.70, bm_mats["berry_jam"]), (3.48, bm_mats["frosting_cream"]), (4.25, bm_mats["bread_gold"])]):
        sty.add_tapered_cyl(f"PastryTray_{pi}", 0.32, 0.32, 0.05, (px, 4.55, 1.07), pal["brass_warm"], col, root, segs=12, grad=False)
        sty.add_tapered_cyl(f"PastryGood_{pi}", 0.24, 0.16, 0.28, (px, 4.55, 1.24), m, col, root, segs=12, grad=False)
    # Brass Espresso Machine on right end of counter
    sty.add_bevel_box("Espresso_Machine", (0.85, 0.72, 0.78), (5.8, 4.65, 1.42), pal["brass_warm"], col, root, bevel=0.03, grad=False)
    # Wooden Barista Step-Deck behind counter (Blender (3.6, 6.2) -> Three (3.6, -6.2))
    sty.add_bevel_box("Barista_Deck", (5.4, 1.4, 0.18), (3.6, 6.15, 0.09), bm_mats["wainscot_oak"], col, root, grad=False)

    # 4. EAST WALL JAM & HONEY TASTING BAR (Blender (8.8, -0.4) -> Three (8.8, 0.4))
    sty.add_bevel_box("JamBar_Base", (1.45, 4.4, 0.96), (9.1, -0.4, 0.48), bm_mats["wainscot_oak"], col, root, bevel=0.03, grad=False)
    sty.add_bevel_box("JamBar_Top", (1.58, 4.55, 0.10), (9.1, -0.4, 0.99), bm_mats["marble_cream"], col, root, grad=False)
    for ji, jy in enumerate([-2.0, -1.2, -0.4, 0.4, 1.2]):
        m = bm_mats["berry_jam"] if ji % 2 == 0 else bm_mats["sunflower_y"]
        sty.add_tapered_cyl(f"JamJar_{ji}", 0.16, 0.15, 0.32, (9.0, jy, 1.20), m, col, root, segs=10, grad=False)
        sty.add_tapered_cyl(f"JamLid_{ji}", 0.17, 0.17, 0.06, (9.0, jy, 1.38), pal["brass_warm"], col, root, segs=10, grad=False)

    # 5. COZY INDOOR PATISSERIE TABLES & STOOLS (4 evenly spaced tables with wide walking aisles!)
    for idx, (tx, ty) in enumerate([(-4.4, -0.4), (3.4, -0.4), (-4.4, -4.6), (3.4, -4.6)]):
        sty.build_round_tavern_table(f"IndoorCafeTable_{idx}", (tx, ty, 0.0), pal, col, root, scale=0.88)
        # Tiny pastry plate centerpiece on each table
        sty.add_tapered_cyl(f"TablePlate_{idx}", 0.24, 0.20, 0.04, (tx, ty, 0.84), bm_mats["frosting_cream"], col, root, segs=12, grad=False)
        sty.add_tapered_cyl(f"TableTreat_{idx}", 0.14, 0.10, 0.15, (tx, ty, 0.93), bm_mats["frosting_pink"] if idx % 2 == 0 else bm_mats["bread_gold"], col, root, segs=10, grad=False)

    # 6. WARM HANGING BRASS PENDANT LAMPS overhead (4 glowing ceiling lamps!)
    for lx, ly in [(-4.4, -0.4), (3.4, -0.4), (2.8, 4.6), (-4.4, -4.6)]:
        sty.add_tapered_cyl(f"PendantRod_{lx}_{ly}", 0.03, 0.03, 1.35, (lx, ly, 4.8), pal["brass_warm"], col, root, segs=8, grad=False)
        sty.add_tapered_cyl(f"PendantShade_{lx}_{ly}", 0.44, 0.14, 0.34, (lx, ly, 4.05), pal["brass_warm"], col, root, segs=14, grad=False)
        sty.add_tapered_cyl(f"PendantBulb_{lx}_{ly}", 0.18, 0.18, 0.18, (lx, ly, 3.88), pal["lantern_glow"], col, root, segs=10, grad=False)

    # 7. Cozy West Window Bench (Blender (-8.8, -1.6) -> Three (-8.8, 1.6))
    sty.build_park_bench("Bakery_Window_Bench", (-8.8, -1.6, 0.0), pal, col, root, rot_z=math.pi * 0.5, scale=1.0)

    return s4.export_glb("PIKU_WORLD_BAKERY_V01", root, render_qc_view=True)


def run_rebuilds():
    r1 = rebuild_home_yard()
    r2 = rebuild_bakery_interior()
    return [r1, r2]


if __name__ == "__main__":
    print(run_rebuilds(), flush=True)
