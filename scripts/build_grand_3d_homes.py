"""
PIKU — Grand 14m × 11m Walkable Hand-Painted 2.5D 3D Home Sanctuaries (All 12 Species) + Carved Oak Dining Table
Upgrades every species' Home Sanctuary from the tiny 3.6m corner diorama into a grand, spacious,
full-3D walkable 14m × 11m storybook cottage hall built 100% with our approved hand-painted 2.5D
brushstroke texture pipeline (`piku_stylized_world_lib.py`).

Exports:
  - PIKU_FURN_DINING_TABLE_V01.glb (Carved oak dining & feast table for displaying the 3 Hearty 3D Meals)
  - All 12 species Home rooms (PIKU_HOME_SANCTUARY_ROOM_V01.glb .. PIKU_HOME_RUNE_STUDY_V01.glb)
  - Full-room furnished QC render at assets/blender/renders/grand_homes/qc_meadow_cottage_furnished.png
"""
import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as sty
import build_all_12_species_homes as sp_themes

EXPORT_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
SOURCES_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "sources")
PREVIEW_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "grand_homes")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(SOURCES_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# Complete 12-species palette table (Bunny + Unicorn + 10 from build_all_12_species_homes)
ALL_12_THEMES = {
    "easter_bunny": {
        "room_id": "PIKU_HOME_SANCTUARY_ROOM_V01",
        "room_name": "Meadow Cottage",
        "floor_base": (0.76, 0.56, 0.34),
        "floor_seam": (0.50, 0.34, 0.18),
        "wall_base": (0.95, 0.90, 0.78),
        "wainscot": (0.56, 0.72, 0.56),
        "trim": (0.64, 0.42, 0.22),
        "trim_metal": 0.0,
        "curtain": (0.96, 0.92, 0.84),
        "gold": (0.90, 0.72, 0.32),
        "win_sky": (0.62, 0.84, 0.98),
        "win_orb": (1.0, 0.92, 0.56),
        "art_bg": (0.52, 0.74, 0.56),
        "art_accent": (0.96, 0.76, 0.34),
    },
    "mythical_unicorn": {
        "room_id": "PIKU_HOME_STARLIGHT_PALACE_V01",
        "room_name": "Starlight Palace",
        "floor_base": (0.88, 0.82, 0.92),
        "floor_seam": (0.68, 0.58, 0.78),
        "wall_base": (0.92, 0.87, 0.97),
        "wainscot": (0.62, 0.46, 0.78),
        "trim": (0.88, 0.70, 0.34),
        "trim_metal": 0.48,
        "curtain": (0.74, 0.54, 0.88),
        "gold": (0.96, 0.78, 0.36),
        "win_sky": (0.34, 0.28, 0.64),
        "win_orb": (0.98, 0.88, 0.52),
        "art_bg": (0.44, 0.30, 0.68),
        "art_accent": (0.98, 0.82, 0.42),
    },
}
for slug, cfg in sp_themes.SPECIES_HOME_THEMES.items():
    ALL_12_THEMES[slug] = cfg


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def clamp_rgb(c):
    return (max(0.0, min(1.0, c[0])), max(0.0, min(1.0, c[1])), max(0.0, min(1.0, c[2])))


def shade_triplet(base_rgb):
    r, g, b = base_rgb
    dark = clamp_rgb((r * 0.74, g * 0.70, b * 0.68))
    hi = clamp_rgb((r * 1.15 + 0.04, g * 1.13 + 0.04, b * 1.10 + 0.03))
    return dark, clamp_rgb(base_rgb), hi


def make_paint(name, kind, base_rgb, roughness=0.72, metallic=0.0, emission=None, emission_strength=0.0):
    c0, c1, c2 = shade_triplet(base_rgb)
    return sty.make_stylized_mat(
        name,
        kind,
        c0,
        c1,
        c2,
        roughness=roughness,
        metallic=metallic,
        emission=emission,
        emission_strength=emission_strength,
        size=256,
        use_vcol=True,
    )


def build_dining_table():
    """Build hand-painted 2.5D Carved Oak Dining & Feast Table (top at Z=0.78m) for displaying the 3 hearty meals."""
    clear_scene()
    col = bpy.data.collections.new("PIKU_FURN_DINING_TABLE_V01")
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new("PIKU_FURN_DINING_TABLE_V01_Root", None)
    col.objects.link(root)

    mat_oak = sty.make_stylized_mat(
        "DinOak", "painted_wood", (0.46, 0.27, 0.12), (0.68, 0.44, 0.22), (0.82, 0.60, 0.34), roughness=0.64
    )
    mat_oak_dark = sty.make_stylized_mat(
        "DinOakDark", "painted_wood", (0.32, 0.18, 0.08), (0.50, 0.30, 0.14), (0.64, 0.42, 0.22), roughness=0.68
    )
    mat_runner = sty.make_stylized_mat(
        "DinRunner", "painted_stucco", (0.84, 0.76, 0.62), (0.96, 0.92, 0.84), (1.0, 0.98, 0.94), roughness=0.82
    )
    mat_stripe = sty.make_stylized_mat(
        "DinStripe", "painted_stucco", (0.76, 0.34, 0.28), (0.90, 0.48, 0.40), (0.98, 0.68, 0.58), roughness=0.80
    )
    mat_brass = sty.make_stylized_mat(
        "DinBrass", "painted_wood", (0.68, 0.48, 0.14), (0.90, 0.70, 0.26), (1.0, 0.88, 0.48), roughness=0.34, metallic=0.65
    )

    # Chunky beveled oak tabletop (2.10m wide x 1.45m deep, top surface exactly at Z = 0.78m!)
    sty.add_bevel_box("Table_Top", (2.10, 1.45, 0.11), (0, 0, 0.725), mat_oak, col, root, bevel=0.025, uv_scale=0.65)
    # Recessed under-apron frame
    sty.add_bevel_box("Table_Apron", (1.84, 1.18, 0.14), (0, 0, 0.61), mat_oak_dark, col, root, bevel=0.014, uv_scale=0.75)

    # 4 sturdy turned wooden legs + brass foot ferrules
    for sx in (-0.82, 0.82):
        for sy in (-0.50, 0.50):
            sty.add_tapered_cyl(f"Table_Leg_{sx}_{sy}", 0.068, 0.082, 0.60, (sx, sy, 0.34), mat_oak_dark, col, root, segs=12)
            sty.add_tapered_cyl(f"Table_Foot_{sx}_{sy}", 0.064, 0.072, 0.09, (sx, sy, 0.045), mat_brass, col, root, segs=12)

    # Lower cross-stretcher beams for authentic cottage woodworking feel
    sty.add_bevel_box("Table_Stretcher_X", (1.64, 0.08, 0.07), (0, 0, 0.19), mat_oak, col, root, bevel=0.012)
    for sx in (-0.82, 0.82):
        sty.add_bevel_box(f"Table_Stretcher_Y_{sx}", (0.08, 1.00, 0.07), (sx, 0, 0.19), mat_oak, col, root, bevel=0.012)

    # Woven cream cottage table runner with coral border strips draped slightly over the front/back lips
    sty.add_bevel_box("Table_Runner_Top", (1.96, 0.58, 0.016), (0, 0, 0.786), mat_runner, col, root, bevel=0.004)
    for sy in (-0.23, 0.23):
        sty.add_bevel_box(f"Table_Runner_Stripe_{sy}", (1.97, 0.055, 0.018), (0, sy, 0.787), mat_stripe, col, root, bevel=0.003)
    for sx in (-1.04, 1.04):
        sty.add_bevel_box(f"Table_Runner_Drop_{sx}", (0.025, 0.58, 0.24), (sx, 0, 0.67), mat_runner, col, root, bevel=0.005)

    # Save & export
    glb_path = os.path.join(EXPORT_DIR, "PIKU_FURN_DINING_TABLE_V01.glb")
    blend_path = os.path.join(SOURCES_DIR, "PIKU_FURN_DINING_TABLE_V01.blend")
    bpy.ops.object.select_all(action="DESELECT")
    for o in col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[OK] PIKU_FURN_DINING_TABLE_V01 ({round(os.path.getsize(glb_path)/1024, 1)} KB)")


def build_grand_species_room(slug, cfg):
    """Build a grand 14m × 11m walkable hand-painted 2.5D 3D Sanctuary Hall for a species."""
    aid = cfg["room_id"]
    clear_scene()
    col = bpy.data.collections.new(aid)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(f"{aid}_Root", None)
    col.objects.link(root)

    pal = sty.make_palette()

    # Room dimensions (Blender: X = Left/Right -7..+7, Y = Front/Back -5.5..+5.5, Z = Up 0..4.6)
    W = 14.0
    D = 11.0
    H = 4.6
    hx = W / 2.0
    hy = D / 2.0

    # Custom species hand-painted materials (clearly named so live Wallpaper & Floor Style swapper hits them!)
    mat_floor = make_paint(f"{slug}_Sanctuary_Floor", "painted_wood", cfg["floor_base"], roughness=0.68)
    mat_wall = make_paint(f"{slug}_Sanctuary_Wall", "painted_stucco", cfg["wall_base"], roughness=0.80)
    mat_wainscot = make_paint(f"{slug}_Wainscot", "painted_wood", cfg["wainscot"], roughness=0.72)
    mat_trim = make_paint(
        f"{slug}_WoodTrim",
        "painted_wood",
        cfg["trim"],
        roughness=0.62 if cfg.get("trim_metal", 0) < 0.3 else 0.42,
        metallic=cfg.get("trim_metal", 0.0) * 0.65,
    )
    mat_curtain = make_paint(f"{slug}_Curtain", "painted_stucco", cfg["curtain"], roughness=0.86)
    mat_gold = make_paint(f"{slug}_Gold", "painted_wood", cfg["gold"], roughness=0.34, metallic=0.68)
    mat_sky = sty.make_stylized_mat(
        f"{slug}_WinSky",
        "painted_stucco",
        cfg["win_sky"],
        cfg["win_sky"],
        cfg["win_sky"],
        roughness=0.5,
        emission=cfg["win_sky"],
        emission_strength=0.65,
        use_vcol=False,
    )
    mat_orb = sty.make_stylized_mat(
        f"{slug}_WinOrb",
        "painted_stucco",
        cfg["win_orb"],
        cfg["win_orb"],
        cfg["win_orb"],
        roughness=0.3,
        emission=cfg["win_orb"],
        emission_strength=1.4,
        use_vcol=False,
    )
    mat_art = make_paint(f"{slug}_WallArt", "painted_stucco", cfg["art_bg"], roughness=0.76)
    mat_art_acc = make_paint(f"{slug}_WallArtAcc", "painted_stucco", cfg["art_accent"], roughness=0.55)

    # 1. GRAND WALKABLE FLOOR (14m × 11m thick wooden cottage slab + warm outer foundation skirt)
    sty.add_bevel_box("Sanctuary_Floor", (W + 0.4, D + 0.4, 0.28), (0.0, 0.0, -0.14), mat_floor, col, root, bevel=0.04, uv_scale=0.34)
    sty.add_bevel_box("Floor_FrontTrim", (W + 0.56, 0.24, 0.14), (0.0, -hy - 0.16, -0.05), mat_trim, col, root, bevel=0.025, uv_scale=0.45)

    # 2. THREE WRAPAROUND STORYBOOK WALLS (Back wall full height, Left & Right walls open gently near front for 240° orbit!)
    # Back Wall (Blender Y = +hy -> Three.js Z = -5.5)
    sty.add_bevel_box("Sanctuary_Wall_Back", (W + 0.36, 0.36, H), (0.0, hy + 0.16, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)
    # Left Wall (Blender X = -hx -> Three.js X = -7.0)
    sty.add_bevel_box("Sanctuary_Wall_Left", (0.36, D * 0.86, H), (-hx - 0.16, 0.72, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)
    # Right Wall (Blender X = +hx -> Three.js X = +7.0)
    sty.add_bevel_box("Sanctuary_Wall_Right", (0.36, D * 0.86, H), (hx + 0.16, 0.72, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)

    # 3. WAINSCOTING, BASEBOARDS, CHAIR RAILS & CROWN MOLDING
    w_h = 1.28
    sty.add_bevel_box("Wainscot_Back", (W + 0.04, 0.09, w_h), (0.0, hy - 0.02, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)
    sty.add_bevel_box("Wainscot_Left", (0.09, D * 0.85, w_h), (-hx + 0.02, 0.72, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)
    sty.add_bevel_box("Wainscot_Right", (0.09, D * 0.85, w_h), (hx - 0.02, 0.72, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)

    for nm, sz, loc in (
        ("Baseboard_Back", (W + 0.12, 0.14, 0.22), (0.0, hy - 0.04, 0.11)),
        ("Baseboard_Left", (0.14, D * 0.86, 0.22), (-hx + 0.04, 0.72, 0.11)),
        ("Baseboard_Right", (0.14, D * 0.86, 0.22), (hx - 0.04, 0.72, 0.11)),
        ("ChairRail_Back", (W + 0.12, 0.14, 0.12), (0.0, hy - 0.05, w_h + 0.02)),
        ("ChairRail_Left", (0.14, D * 0.86, 0.12), (-hx + 0.05, 0.72, w_h + 0.02)),
        ("ChairRail_Right", (0.14, D * 0.86, 0.12), (hx - 0.05, 0.72, w_h + 0.02)),
        ("Crown_Back", (W + 0.44, 0.34, 0.26), (0.0, hy - 0.02, H - 0.12)),
        ("Crown_Left", (0.34, D * 0.88, 0.26), (-hx + 0.02, 0.72, H - 0.12)),
        ("Crown_Right", (0.34, D * 0.88, 0.26), (hx - 0.02, 0.72, H - 0.12)),
    ):
        sty.add_bevel_box(nm, sz, loc, mat_trim, col, root, bevel=0.02, uv_scale=0.55)

    # 4. CHUNKY HAND-CARVED EXPOSED TIMBER POSTS, CEILING RAFTERS & KNEE BRACES
    def add_vpost(name, loc, sx=0.28, sy=0.28, h=H):
        obj = sty.add_bevel_box(name, (sx, sy, h), (loc[0], loc[1], h / 2.0), mat_trim, col, root, bevel=0.036, uv_scale=0.45)
        uv_l = obj.data.uv_layers.active.data
        for li in range(len(uv_l)):
            u, v = uv_l[li].uv
            uv_l[li].uv = (v, u * 0.65)
        return obj

    for pname, ploc in (
        ("Timber_Post_BL", (-hx + 0.06, hy - 0.06)),
        ("Timber_Post_BR", ( hx - 0.06, hy - 0.06)),
        ("Timber_Post_FL", (-hx + 0.06, -hy + 1.48)),
        ("Timber_Post_FR", ( hx - 0.06, -hy + 1.48)),
        ("Timber_Post_BM1", (-1.55, hy - 0.05)),
        ("Timber_Post_BM2", ( 1.55, hy - 0.05)),
        ("Timber_Post_LM", (-hx + 0.05, 0.85)),
        ("Timber_Post_RM", ( hx - 0.05, 0.85)),
    ):
        add_vpost(pname, ploc)

    # Overhead cross rafters framing the back ceiling (leave front ceiling open for clean panoramic 3D camera!)
    for r_idx, ry in enumerate((hy - 0.12, 2.25)):
        sty.add_bevel_box(f"Timber_Rafter_{r_idx}", (W + 0.2, 0.24, 0.24), (0.0, ry, H - 0.14), mat_trim, col, root, bevel=0.03, uv_scale=0.4)
    # Cozy woven Play Corner Mat on the front-left floor (Three.js X=-4.1, Z=+2.8 -> Blender Y=-2.8)
    mat_play_pad = make_paint(f"{slug}_PlayMat", "painted_stucco", cfg["curtain"], roughness=0.88)
    sty.add_bevel_box("PlayCorner_Mat", (3.6, 2.6, 0.026), (-4.05, -2.85, 0.013), mat_play_pad, col, root, bevel=0.010, uv_scale=0.6)
    # Corner knee-braces
    for bname, bloc, brot in (
        ("Brace_BL_X", (-hx + 0.56, hy - 0.12, H - 0.56), (0, math.radians(-42), 0)),
        ("Brace_BR_X", ( hx - 0.56, hy - 0.12, H - 0.56), (0, math.radians(42), 0)),
        ("Brace_BL_Y", (-hx + 0.12, hy - 0.56, H - 0.56), (math.radians(-42), 0, 0)),
        ("Brace_BR_Y", ( hx - 0.12, hy - 0.56, H - 0.56), (math.radians(-42), 0, 0)),
    ):
        sty.add_bevel_box(bname, (0.95, 0.16, 0.16), bloc, mat_trim, col, root, rot=brot, bevel=0.022)

    # 5. TWO GRAND ARCHED STORYBOOK WINDOWS ON THE BACK WALL (X = -4.15 and X = +4.15)
    for widx, wx in enumerate((-4.15, 4.15)):
        wy = hy - 0.08
        wz = 2.68
        # Glowing sky pane
        sty.add_bevel_box(f"WindowSky_{widx}", (2.15, 0.06, 1.85), (wx, wy + 0.06, wz), mat_sky, col, root, bevel=0.01)
        # Sun/Moon orb & puffy clouds inside window
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.26, location=(wx + (0.42 if widx == 0 else -0.42), wy + 0.02, wz + 0.38))
        orb = bpy.context.active_object
        orb.name = f"WindowOrb_{widx}"
        orb.scale = (1.0, 0.25, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        for c in list(orb.users_collection):
            c.objects.unlink(orb)
        col.objects.link(orb)
        orb.parent = root
        orb.data.materials.append(mat_orb)

        # Window frames, sill & cross mullions
        sty.add_bevel_box(f"WinFrame_L_{widx}", (0.14, 0.18, 2.02), (wx - 1.10, wy, wz), mat_trim, col, root, bevel=0.02)
        sty.add_bevel_box(f"WinFrame_R_{widx}", (0.14, 0.18, 2.02), (wx + 1.10, wy, wz), mat_trim, col, root, bevel=0.02)
        sty.add_bevel_box(f"WinFrame_T_{widx}", (2.38, 0.20, 0.18), (wx, wy, wz + 0.98), mat_trim, col, root, bevel=0.024)
        sty.add_bevel_box(f"WinSill_{widx}", (2.56, 0.30, 0.14), (wx, wy - 0.06, wz - 0.98), mat_trim, col, root, bevel=0.024)
        sty.add_bevel_box(f"WinMullV_{widx}", (0.09, 0.12, 1.88), (wx, wy + 0.01, wz), mat_trim, col, root, bevel=0.012)
        sty.add_bevel_box(f"WinMullH_{widx}", (2.14, 0.12, 0.09), (wx, wy + 0.01, wz + 0.04), mat_trim, col, root, bevel=0.012)

        # Curtain rod + brushed gold finials + soft tied-back curtains!
        sty.add_tapered_cyl(f"CurtainRod_{widx}", 0.04, 0.04, 2.86, (wx, wy - 0.14, wz + 1.15), mat_gold, col, root, rot=(0, math.pi / 2, 0), segs=10)
        for sx in (-1, 1):
            sty.add_bevel_box(f"Curtain_{widx}_{sx}", (0.48, 0.14, 2.20), (wx + sx * 1.18, wy - 0.12, wz + 0.02), mat_curtain, col, root, bevel=0.05)
            sty.add_bevel_box(f"CurtainTie_{widx}_{sx}", (0.52, 0.17, 0.09), (wx + sx * 1.16, wy - 0.12, wz - 0.32), mat_gold, col, root, bevel=0.02)

    # 6. WARM HANGING COTTAGE LANTERNS + SIDE WALL ART & PAW PLAQUE
    for lidx, lx in enumerate((-3.8, 0.0, 3.8)):
        sty.build_hanging_lantern(f"GrandLantern_{lidx}", (lx, 1.85, 3.68), pal, col, root, scale=0.88, cord_len=0.72)

    # Left Wall — Framed Storybook Landscape Painting + Carved Paw Emblem Plaque
    sty.add_bevel_box("LeftArt_Frame", (0.12, 1.56, 1.18), (-hx + 0.08, -1.65, 2.58), mat_trim, col, root, bevel=0.024)
    sty.add_bevel_box("LeftArt_Canvas", (0.06, 1.32, 0.94), (-hx + 0.12, -1.65, 2.58), mat_art, col, root, bevel=0.008)
    sty.add_tapered_cyl("LeftArt_Sun", 0.18, 0.18, 0.05, (-hx + 0.15, -1.38, 2.74), mat_art_acc, col, root, rot=(0, math.pi / 2, 0), segs=16)
    sty.add_emblem_disc("LeftWall_PawPlaque", 0.34, 0.07, (-hx + 0.09, 2.85, 2.55), pal["paw_emblem"], col, root, rot_z=math.radians(-90))

    # Right Wall — Cozy Kitchen Spice Shelf + Framed Culinary Emblem above the Dining Zone!
    sty.add_bevel_box("RightShelf_Plank", (0.34, 2.10, 0.10), (hx - 0.20, -1.45, 2.35), mat_trim, col, root, bevel=0.018)
    for sy in (-2.25, -0.65):
        sty.add_bevel_box(f"RightShelf_Brk_{sy}", (0.28, 0.10, 0.24), (hx - 0.18, sy, 2.20), mat_trim, col, root, bevel=0.014)
    # Colorful painted ceramic tea jars on the kitchen shelf
    for jidx, (jy, jc) in enumerate(((-2.0, (0.92, 0.44, 0.38)), (-1.52, (0.40, 0.72, 0.62)), (-1.05, (0.94, 0.74, 0.32)))):
        jmat = make_paint(f"{slug}_Jar_{jidx}", "painted_stucco", jc, roughness=0.45)
        sty.add_tapered_cyl(f"KitchenJar_{jidx}", 0.13, 0.11, 0.30, (hx - 0.22, jy, 2.55), jmat, col, root, segs=12)
        sty.add_tapered_cyl(f"KitchenLid_{jidx}", 0.12, 0.10, 0.06, (hx - 0.22, jy, 2.72), mat_gold, col, root, segs=12)

    sty.add_bevel_box("RightArt_Frame", (0.12, 1.38, 1.08), (hx - 0.08, 2.65, 2.58), mat_trim, col, root, bevel=0.024)
    sty.add_bevel_box("RightArt_Canvas", (0.06, 1.16, 0.86), (hx - 0.12, 2.65, 2.58), mat_art, col, root, bevel=0.008)

    # Save & export GLB
    glb_path = os.path.join(EXPORT_DIR, f"{aid}.glb")
    blend_path = os.path.join(SOURCES_DIR, f"{aid}.blend")
    bpy.ops.object.select_all(action="DESELECT")
    for o in col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    return round(os.path.getsize(glb_path) / 1024, 1)


def render_furnished_qc():
    """Import Meadow Cottage + ALL B6 meals, toys, furniture, bed, rug, dining table & bunny to visually QC the grand 3D space!"""
    clear_scene()

    def imp(glb_name, pos_threejs, rot_y_three=0.0, scale=1.0):
        p = os.path.join(EXPORT_DIR, glb_name)
        if not os.path.exists(p):
            return
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=p)
        added = [o for o in bpy.data.objects if o not in before]
        # Find top-level imported objects
        roots = [o for o in added if o.parent is None]
        # Convert Three.js (x, y, z) -> Blender (x, -z, y)
        bx, by, bz = pos_threejs[0], -pos_threejs[2], pos_threejs[1]
        for r in roots:
            r.location = (bx, by, bz)
            r.rotation_euler = (r.rotation_euler.x, r.rotation_euler.y, r.rotation_euler.z + rot_y_three)
            r.scale = (r.scale.x * scale, r.scale.y * scale, r.scale.z * scale)

    imp("PIKU_HOME_SANCTUARY_ROOM_V01.glb", (0, 0, 0))
    imp("PIKU_FURN_WOVEN_RUG_V01.glb", (0, 0.01, 0.3), 0.0, 2.2)
    imp("PIKU_COMP_EASTER_BUNNY_V01.glb", (0, 0.02, 0.4), 0.25, 1.0)
    # Zone 1: Sleep
    imp("PIKU_FURN_PET_BED_V01.glb", (-4.4, 0, -3.4), 0.52, 1.55)
    imp("PIKU_FURN_WARM_LAMP_V01.glb", (-5.9, 0, -4.4), 0.4, 1.35)
    # Zone 2: Wardrobe
    imp("PIKU_FURN_WARDROBE_V01.glb", (-6.1, 0, -0.4), math.pi / 2, 1.55)
    # Zone 3: Reading / Library
    imp("PIKU_FURN_BOOKSHELF_V01.glb", (0.0, 0, -4.85), 0.0, 1.55)
    imp("PIKU_FURN_WALL_CLOCK_V01.glb", (0.0, 2.85, -5.26), 0.0, 1.65)
    imp("PIKU_FURN_COZY_ARMCHAIR_V01.glb", (2.05, 0, -3.15), -0.55, 1.45)
    imp("PIKU_FURN_FLOOR_CUSHION_V01.glb", (-1.85, 0, -2.55), 0.25, 1.35)
    # Zone 4: Trophy Gallery
    imp("PIKU_FURN_TROPHY_SHELF_V01.glb", (4.65, 0, -4.45), -0.35, 1.45)
    imp("PIKU_FURN_POTTED_FERN_V01.glb", (6.05, 0, -4.55), -0.45, 1.35)
    # Zone 5: Play Corner (ALL 4 Toys prominently staged on the Play Mat!)
    imp("PIKU_TOY_PLUSH_TEDDY_V01.glb", (-4.95, 0.02, 2.15), 0.48, 2.05)
    imp("PIKU_TOY_BUBBLE_WAND_V01.glb", (-3.15, 0.02, 2.65), 0.25, 2.30)
    imp("PIKU_TOY_WOODEN_DRUM_V01.glb", (-4.75, 0.02, 3.55), 0.62, 1.95)
    imp("PIKU_TOY_BOUNCY_BALL_V01.glb", (-2.15, 0.18, 2.25), 0.0, 1.55)
    # Zone 6: Dining & Feast Nook (Table + ALL 3 Hearty Meals + Bowl!)
    imp("PIKU_FURN_DINING_TABLE_V01.glb", (4.45, 0, 1.55), 0.0, 1.18)
    imp("PIKU_FOOD_PANCAKE_STACK_V01.glb", (3.68, 0.93, 1.35), 0.2, 2.10)
    imp("PIKU_FOOD_RAMEN_BOWL_V01.glb", (4.48, 0.93, 1.82), -0.25, 2.15)
    imp("PIKU_FOOD_BERRY_PIE_V01.glb", (5.20, 0.93, 1.35), 0.15, 2.10)
    imp("PIKU_FURN_FEED_BOWL_V01.glb", (2.35, 0.01, 1.85), 0.0, 1.25)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 760
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.22

    world = bpy.data.worlds.new("W")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.86, 0.93, 0.99, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    for nm, loc, rot, en, col_rgb in (
        ("Key", (4.0, -9.5, 8.0), (math.radians(46), 0, math.radians(22)), 950, (1.0, 0.95, 0.86)),
        ("Fill", (-6.0, -7.0, 5.5), (math.radians(52), 0, math.radians(-35)), 420, (0.88, 0.94, 1.0)),
        ("Warm", (0.0, 1.0, 4.2), (0, 0, 0), 380, (1.0, 0.88, 0.68)),
    ):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = en
        ld.color = col_rgb
        ld.size = 4.5
        lo = bpy.data.objects.new(nm, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot

    cd = bpy.data.cameras.new("C")
    cd.lens = 28
    co = bpy.data.objects.new("C", cd)
    bpy.context.collection.objects.link(co)
    # Three.js (0.4, 5.4, 10.6) -> Blender (0.4, -10.6, 5.4) looking at (0, 0.4, 1.1)
    co.location = Vector((0.35, -10.8, 5.6))
    co.rotation_euler = (Vector((0.0, 0.5, 1.05)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co

    out_png = os.path.join(PREVIEW_DIR, "qc_meadow_cottage_furnished.png")
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"[QC RENDER] {out_png}")


def main():
    build_dining_table()
    for idx, (slug, cfg) in enumerate(ALL_12_THEMES.items(), 1):
        kb = build_grand_species_room(slug, cfg)
        print(f"[{idx}/12] {slug} -> {cfg['room_id']} ({kb} KB)")
    render_furnished_qc()
    print("=== ALL 12 GRAND 14m×11m SPECIES HOMES + DINING TABLE BUILT ===")


if __name__ == "__main__":
    main()
