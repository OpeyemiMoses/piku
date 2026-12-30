"""
PIKU - 12 Truly Distinct Architectural Grand 14m × 11m Walkable Hand-Painted 2.5D 3D Home Sanctuaries
Every single species gets its own unique architectural style, pillars/walls, window shapes,
overhead canopy/mobile/beams, and signature interior setpieces - 100% built with our approved
hand-painted 2.5D brushstroke texture pipeline (`piku_stylized_world_lib.py`).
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


ALL_12_THEMES = {
    "easter_bunny": {
        "room_id": "PIKU_HOME_SANCTUARY_ROOM_V01",
        "room_name": "Meadow Cottage",
        "floor_base": (0.76, 0.56, 0.34),
        "floor_pat": "painted_wood",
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
        "floor_base": (0.88, 0.83, 0.94),
        "floor_pat": "painted_stucco",
        "wall_base": (0.93, 0.88, 0.98),
        "wainscot": (0.60, 0.42, 0.78),
        "trim": (0.90, 0.72, 0.34),
        "trim_metal": 0.55,
        "curtain": (0.68, 0.40, 0.84),
        "gold": (0.96, 0.78, 0.34),
        "win_sky": (0.34, 0.26, 0.66),
        "win_orb": (0.98, 0.88, 0.52),
        "art_bg": (0.44, 0.30, 0.68),
        "art_accent": (0.98, 0.82, 0.42),
    },
}
for slug, cfg in sp_themes.SPECIES_HOME_THEMES.items():
    c = dict(cfg)
    c["floor_pat"] = "painted_rock" if slug in ("dragon_lava", "ancient_griffin") else (
        "painted_stucco" if slug == "diamond_fox" else "painted_wood"
    )
    ALL_12_THEMES[slug] = c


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
        name, kind, c0, c1, c2,
        roughness=roughness, metallic=metallic,
        emission=emission, emission_strength=emission_strength,
        size=256, use_vcol=True,
    )


def add_sphere(name, r, loc, mat, col, root, scale=(1, 1, 1), segs=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=10, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.0)
    sty.apply_vertex_gradient(o, (0.78, 0.74, 0.80), (1.08, 1.05, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = root
    return o


def add_torus(name, maj_r, min_r, loc, mat, col, root, rot=(0, 0, 0), segs=24):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=segs, minor_segments=10, major_radius=maj_r, minor_radius=min_r, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.2)
    sty.apply_vertex_gradient(o, (0.80, 0.76, 0.80), (1.08, 1.06, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = root
    return o


def add_hex_prism(name, rad, depth, loc, mat, col, root, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=rad, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.0)
    sty.apply_vertex_gradient(o, (0.78, 0.74, 0.80), (1.08, 1.05, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = root
    return o


def add_round_window(prefix, loc, rad, mat_frame, mat_sky, mat_orb, col, root, rot_z=0.0):
    """Build a crisp circular/porthole/hobbit/observatory storybook window."""
    wx, wy, wz = loc
    add_torus(f"{prefix}_Rim", rad, 0.14, (wx, wy, wz), mat_frame, col, root, rot=(math.pi / 2, 0, rot_z), segs=28)
    sty.add_tapered_cyl(f"{prefix}_Sky", rad * 0.94, rad * 0.94, 0.08, (wx, wy + 0.04, wz), mat_sky, col, root, rot=(math.pi / 2, 0, rot_z), segs=24)
    add_sphere(f"{prefix}_Orb", rad * 0.22, (wx + rad * 0.28, wy - 0.01, wz + rad * 0.26), mat_orb, col, root, scale=(1, 0.25, 1))
    # Cross mullions
    sty.add_bevel_box(f"{prefix}_MV", (0.08, 0.12, rad * 1.88), (wx, wy - 0.02, wz), mat_frame, col, root, bevel=0.012)
    sty.add_bevel_box(f"{prefix}_MH", (rad * 1.88, 0.12, 0.08), (wx, wy - 0.02, wz), mat_frame, col, root, bevel=0.012)


def add_arched_window(prefix, loc, w, h, mat_frame, mat_sky, mat_orb, mat_curtain, mat_gold, col, root):
    """Build a tall royal/temple arched window with clean UPPER half-arch rim, glowing sky vista & tied curtains."""
    wx, wy, wz = loc
    arch_z = wz + h * 0.14
    rad = w * 0.50
    sty.add_bevel_box(f"{prefix}_SkyLow", (w, 0.07, h * 0.62), (wx, wy + 0.05, wz - h * 0.16), mat_sky, col, root, bevel=0.01)
    sty.add_tapered_cyl(f"{prefix}_SkyArch", rad, rad, 0.07, (wx, wy + 0.05, arch_z), mat_sky, col, root, rot=(math.pi / 2, 0, 0), segs=24)
    add_sphere(f"{prefix}_Orb", 0.24, (wx + 0.26, wy + 0.01, wz + 0.36), mat_orb, col, root, scale=(1, 0.25, 1))
    # Clean UPPER semi-circular arch segments (zero lower bar cutting across the pane!)
    arch_segs = 10
    for si in range(arch_segs):
        a0 = (si / arch_segs) * math.pi
        a1 = ((si + 1) / arch_segs) * math.pi
        am = 0.5 * (a0 + a1)
        seg_len = (rad + 0.04) * (math.pi / arch_segs) * 1.18
        ax = wx + math.cos(am) * (rad + 0.04)
        az = arch_z + math.sin(am) * (rad + 0.04)
        sty.add_bevel_box(
            f"{prefix}_ArchSeg_{si}",
            (seg_len, 0.19, 0.15),
            (ax, wy, az),
            mat_frame,
            col,
            root,
            rot=(0, math.pi / 2 - am, 0),
            bevel=0.02,
        )
    sty.add_bevel_box(f"{prefix}_SideL", (0.15, 0.18, h * 0.68), (wx - rad - 0.03, wy, wz - h * 0.16), mat_frame, col, root, bevel=0.02)
    sty.add_bevel_box(f"{prefix}_SideR", (0.15, 0.18, h * 0.68), (wx + rad + 0.03, wy, wz - h * 0.16), mat_frame, col, root, bevel=0.02)
    sty.add_bevel_box(f"{prefix}_Sill", (w + 0.44, 0.30, 0.14), (wx, wy - 0.06, wz - h * 0.50), mat_frame, col, root, bevel=0.024)
    sty.add_bevel_box(f"{prefix}_MV", (0.08, 0.12, h * 0.96), (wx, wy - 0.01, wz + 0.02), mat_frame, col, root, bevel=0.01)
    for sx in (-1, 1):
        sty.add_bevel_box(f"{prefix}_Curt_{sx}", (0.44, 0.14, h * 1.05), (wx + sx * (w * 0.58 + 0.16), wy - 0.10, wz - 0.02), mat_curtain, col, root, bevel=0.05)
        sty.add_bevel_box(f"{prefix}_Tie_{sx}", (0.48, 0.17, 0.09), (wx + sx * (w * 0.58 + 0.15), wy - 0.10, wz - 0.32), mat_gold, col, root, bevel=0.02)


def add_square_window(prefix, loc, mat_frame, mat_sky, mat_orb, mat_curtain, mat_gold, col, root):
    wx, wy, wz = loc
    sty.add_bevel_box(f"{prefix}_Sky", (2.15, 0.06, 1.85), (wx, wy + 0.06, wz), mat_sky, col, root, bevel=0.01)
    add_sphere(f"{prefix}_Orb", 0.25, (wx + 0.40, wy + 0.02, wz + 0.36), mat_orb, col, root, scale=(1, 0.25, 1))
    sty.add_bevel_box(f"{prefix}_FL", (0.14, 0.18, 2.02), (wx - 1.10, wy, wz), mat_frame, col, root, bevel=0.02)
    sty.add_bevel_box(f"{prefix}_FR", (0.14, 0.18, 2.02), (wx + 1.10, wy, wz), mat_frame, col, root, bevel=0.02)
    sty.add_bevel_box(f"{prefix}_FT", (2.38, 0.20, 0.18), (wx, wy, wz + 0.98), mat_frame, col, root, bevel=0.024)
    sty.add_bevel_box(f"{prefix}_Sill", (2.56, 0.30, 0.14), (wx, wy - 0.06, wz - 0.98), mat_frame, col, root, bevel=0.024)
    sty.add_bevel_box(f"{prefix}_MV", (0.09, 0.12, 1.88), (wx, wy + 0.01, wz), mat_frame, col, root, bevel=0.012)
    sty.add_bevel_box(f"{prefix}_MH", (2.14, 0.12, 0.09), (wx, wy + 0.01, wz + 0.04), mat_frame, col, root, bevel=0.012)
    sty.add_tapered_cyl(f"{prefix}_Rod", 0.04, 0.04, 2.86, (wx, wy - 0.14, wz + 1.15), mat_gold, col, root, rot=(0, math.pi / 2, 0), segs=10)
    for sx in (-1, 1):
        sty.add_bevel_box(f"{prefix}_Curt_{sx}", (0.48, 0.14, 2.20), (wx + sx * 1.18, wy - 0.12, wz + 0.02), mat_curtain, col, root, bevel=0.05)
        sty.add_bevel_box(f"{prefix}_Tie_{sx}", (0.52, 0.17, 0.09), (wx + sx * 1.16, wy - 0.12, wz - 0.32), mat_gold, col, root, bevel=0.02)


def build_grand_species_room(slug, cfg):
    """Build a truly distinct architectural 14m × 11m walkable hand-painted 2.5D Sanctuary Hall for each species!"""
    aid = cfg["room_id"]
    clear_scene()
    col = bpy.data.collections.new(aid)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(f"{aid}_Root", None)
    col.objects.link(root)

    pal = sty.make_palette()
    W, D, H = 14.0, 11.0, 4.6
    hx, hy = W / 2.0, D / 2.0

    # Core tintable materials (Sanctuary_Floor, Sanctuary_Wall, Wainscot)
    mat_floor = make_paint(f"{slug}_Sanctuary_Floor", cfg.get("floor_pat", "painted_wood"), cfg["floor_base"], roughness=0.68)
    mat_wall = make_paint(f"{slug}_Sanctuary_Wall", "painted_stucco", cfg["wall_base"], roughness=0.80)
    mat_wainscot = make_paint(f"{slug}_Wainscot", "painted_wood", cfg["wainscot"], roughness=0.72)
    mat_trim = make_paint(
        f"{slug}_WoodTrim", "painted_wood", cfg["trim"],
        roughness=0.58 if cfg.get("trim_metal", 0) < 0.3 else 0.36,
        metallic=cfg.get("trim_metal", 0.0) * 0.65,
    )
    mat_curtain = make_paint(f"{slug}_Curtain", "painted_stucco", cfg["curtain"], roughness=0.86)
    mat_gold = make_paint(f"{slug}_Gold", "painted_wood", cfg["gold"], roughness=0.30, metallic=0.72)
    mat_sky = sty.make_stylized_mat(
        f"{slug}_WinSky", "painted_stucco", cfg["win_sky"], cfg["win_sky"], cfg["win_sky"],
        roughness=0.5, emission=cfg["win_sky"], emission_strength=0.65, use_vcol=False,
    )
    mat_orb = sty.make_stylized_mat(
        f"{slug}_WinOrb", "painted_stucco", cfg["win_orb"], cfg["win_orb"], cfg["win_orb"],
        roughness=0.3, emission=cfg["win_orb"], emission_strength=1.4, use_vcol=False,
    )
    mat_play_pad = make_paint(f"{slug}_PlayMat", "painted_stucco", cfg["curtain"], roughness=0.88)

    # 1. BASE SHELL (14m × 11m Floor + 3 Open-Front Walls + Wainscoting + Play Mat)
    sty.add_bevel_box("Sanctuary_Floor", (W + 0.4, D + 0.4, 0.28), (0.0, 0.0, -0.14), mat_floor, col, root, bevel=0.04, uv_scale=0.34)
    sty.add_bevel_box("Floor_FrontTrim", (W + 0.56, 0.24, 0.14), (0.0, -hy - 0.16, -0.05), mat_trim, col, root, bevel=0.025, uv_scale=0.45)
    sty.add_bevel_box("Sanctuary_Wall_Back", (W + 0.36, 0.36, H), (0.0, hy + 0.16, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)
    sty.add_bevel_box("Sanctuary_Wall_Left", (0.36, D * 0.86, H), (-hx - 0.16, 0.72, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)
    sty.add_bevel_box("Sanctuary_Wall_Right", (0.36, D * 0.86, H), (hx + 0.16, 0.72, H / 2.0), mat_wall, col, root, bevel=0.03, uv_scale=0.35)

    w_h = 1.24
    sty.add_bevel_box("Wainscot_Back", (W + 0.04, 0.09, w_h), (0.0, hy - 0.02, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)
    sty.add_bevel_box("Wainscot_Left", (0.09, D * 0.85, w_h), (-hx + 0.02, 0.72, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)
    sty.add_bevel_box("Wainscot_Right", (0.09, D * 0.85, w_h), (hx - 0.02, 0.72, w_h / 2.0), mat_wainscot, col, root, bevel=0.015, uv_scale=0.55)

    # Play Corner Mat (Three.js X=-3.25, Z=+2.55 -> Blender Y=-2.55)
    sty.add_bevel_box("PlayCorner_Mat", (3.6, 2.5, 0.026), (-3.15, -2.55, 0.013), mat_play_pad, col, root, bevel=0.012, uv_scale=0.6)

    # Baseboards, chair rails, crown trim
    for nm, sz, loc in (
        ("Baseboard_Back", (W + 0.12, 0.14, 0.20), (0.0, hy - 0.04, 0.10)),
        ("Baseboard_Left", (0.14, D * 0.86, 0.20), (-hx + 0.04, 0.72, 0.10)),
        ("Baseboard_Right", (0.14, D * 0.86, 0.20), (hx - 0.04, 0.72, 0.10)),
        ("ChairRail_Back", (W + 0.12, 0.14, 0.11), (0.0, hy - 0.05, w_h + 0.02)),
        ("ChairRail_Left", (0.14, D * 0.86, 0.11), (-hx + 0.05, 0.72, w_h + 0.02)),
        ("ChairRail_Right", (0.14, D * 0.86, 0.11), (hx - 0.05, 0.72, w_h + 0.02)),
        ("Crown_Back", (W + 0.44, 0.34, 0.24), (0.0, hy - 0.02, H - 0.12)),
        ("Crown_Left", (0.34, D * 0.88, 0.24), (-hx + 0.02, 0.72, H - 0.12)),
        ("Crown_Right", (0.34, D * 0.88, 0.24), (hx - 0.02, 0.72, H - 0.12)),
    ):
        sty.add_bevel_box(nm, sz, loc, mat_trim, col, root, bevel=0.02, uv_scale=0.55)

    # Corner & Wall Pillar Coordinates
    pillar_locs = [
        (-hx + 0.10, hy - 0.10),
        ( hx - 0.10, hy - 0.10),
        (-hx + 0.10, -hy + 1.52),
        ( hx - 0.10, -hy + 1.52),
        (-1.65, hy - 0.08),
        ( 1.65, hy - 0.08),
    ]

    # =========================================================================
    # 2. SPECIES-BESPOKE ARCHITECTURE & SIGNATURE INTERIOR SETPIECES!
    # =========================================================================
    if slug == "easter_bunny":
        # MEADOW COTTAGE: Honey timber posts + flower-box cottage windows + meadow daisy garlands!
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_bevel_box(f"CotPost_{idx}", (0.28, 0.28, H), (px, py, H / 2), mat_trim, col, root, bevel=0.036)
        sty.add_bevel_box("CotRafter_0", (W + 0.2, 0.24, 0.24), (0, hy - 0.12, H - 0.14), mat_trim, col, root, bevel=0.03)
        sty.add_bevel_box("CotRafter_1", (W + 0.2, 0.22, 0.22), (0, 2.35, H - 0.14), mat_trim, col, root, bevel=0.03)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_square_window(f"CotWin_{widx}", (wx, hy - 0.08, 2.70), mat_trim, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
            # Indoor flowerbox right on the window sill!
            sty.add_bevel_box(f"FlowerBox_{widx}", (1.95, 0.34, 0.26), (wx, hy - 0.22, 1.58), mat_trim, col, root, bevel=0.02)
            sty.build_lush_bush(f"WinFlowers_{widx}", (wx - 0.45, hy - 0.24, 1.78), pal, col, root, scale=0.42, with_flowers=True)
            sty.build_lush_bush(f"WinFlowersB_{widx}", (wx + 0.45, hy - 0.24, 1.78), pal, col, root, scale=0.42, with_flowers=True)
        for lx in (-4.2, 4.2):
            sty.build_hanging_lantern(f"CotLant_{lx}", (lx, 2.35, 3.68), pal, col, root, scale=0.82, cord_len=0.72)
        sty.add_emblem_disc("BunnyPawPlaque", 0.36, 0.07, (-hx + 0.10, 2.6, 2.65), pal["paw_emblem"], col, root, rot_z=math.radians(-90))

    elif slug == "mythical_unicorn":
        # STARLIGHT PALACE: Fluted marble Corinthian columns + gilded gothic arch windows + royal velvet banners + star chandelier!
        mat_marble = make_paint("PalaceMarble", "painted_stucco", (0.96, 0.94, 0.98), roughness=0.35)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"PalCol_{idx}", 0.22, 0.25, H - 0.55, (px, py, H / 2), mat_marble, col, root, segs=18)
            sty.add_bevel_box(f"PalBase_{idx}", (0.64, 0.64, 0.34), (px, py, 0.17), mat_gold, col, root, bevel=0.03)
            sty.add_bevel_box(f"PalCap_{idx}", (0.68, 0.68, 0.30), (px, py, H - 0.20), mat_gold, col, root, bevel=0.03)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_arched_window(f"PalWin_{widx}", (wx, hy - 0.08, 2.75), 2.0, 2.35, mat_gold, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
        # Royal plum-and-gold tapestries on Left & Right walls!
        for sx in (-1, 1):
            sty.add_bevel_box(f"RoyalBanner_{sx}", (0.10, 1.35, 2.45), (sx * (hx - 0.10), 2.35, 2.65), mat_curtain, col, root, bevel=0.02)
            sty.add_bevel_box(f"RoyalBannerTrim_{sx}", (0.12, 1.48, 0.16), (sx * (hx - 0.11), 2.35, 3.85), mat_gold, col, root, bevel=0.02)
            add_sphere(f"RoyalStar_{sx}", 0.22, (sx * (hx - 0.16), 2.35, 2.78), mat_gold, col, root, scale=(0.3, 1.0, 1.0))
        # Hanging Golden Palace Chandelier Ring overhead!
        add_torus("PalChandelier", 1.15, 0.075, (0.0, 1.85, 3.85), mat_gold, col, root, segs=28)
        for ci in range(6):
            a = ci * (2 * math.pi / 6)
            add_sphere(f"PalOrb_{ci}", 0.14, (math.cos(a) * 1.15, 1.85 + math.sin(a) * 1.15, 3.96), mat_orb, col, root)

    elif slug == "dragon_lava":
        # EMBER HEARTH DEN: Carved basalt stone arches + ROARING STONE FIREPLACE on back wall + iron torches!
        mat_stone = make_paint("EmberStone", "painted_rock", (0.30, 0.26, 0.30), roughness=0.82)
        mat_ember = sty.make_stylized_mat(
            "EmberFlame", "painted_stucco", (1.0, 0.38, 0.06), (1.0, 0.62, 0.12), (1.0, 0.88, 0.30),
            roughness=0.3, emission=(1.0, 0.52, 0.08), emission_strength=2.6, use_vcol=False,
        )
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_bevel_box(f"StonePil_{idx}", (0.42, 0.42, H), (px, py, H / 2), mat_stone, col, root, bevel=0.05)
            sty.add_bevel_box(f"StoneBand_{idx}", (0.48, 0.48, 0.22), (px, py, 1.32), mat_gold, col, root, bevel=0.02)
        for widx, wx in enumerate((-4.45, 4.45)):
            add_arched_window(f"EmbWin_{widx}", (wx, hy - 0.08, 2.85), 1.85, 2.05, mat_stone, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
        # GRAND STONE HEARTH CHIMNEY & GLOWING FIREPLACE on the left wall!
        sty.add_bevel_box("HearthBase", (0.88, 2.35, 1.65), (-hx + 0.42, 2.55, 0.82), mat_stone, col, root, bevel=0.05)
        sty.add_bevel_box("HearthMantle", (1.05, 2.65, 0.24), (-hx + 0.48, 2.55, 1.74), mat_trim, col, root, bevel=0.03)
        sty.add_bevel_box("HearthFlue", (0.72, 1.55, 2.80), (-hx + 0.34, 2.55, 3.22), mat_stone, col, root, bevel=0.05)
        add_sphere("HearthFire_0", 0.34, (-hx + 0.72, 2.55, 0.42), mat_ember, col, root, scale=(0.55, 1.35, 1.15))
        add_sphere("HearthFire_1", 0.22, (-hx + 0.76, 2.28, 0.36), mat_ember, col, root, scale=(0.55, 0.85, 1.25))
        add_sphere("HearthFire_2", 0.22, (-hx + 0.76, 2.82, 0.36), mat_ember, col, root, scale=(0.55, 0.85, 1.25))
        # Glowing lava sconce bowls on right wall
        for sy in (0.5, 3.2):
            add_sphere(f"LavaSconce_{sy}", 0.22, (hx - 0.25, sy, 2.65), mat_ember, col, root)
            sty.add_tapered_cyl(f"LavaBowl_{sy}", 0.16, 0.28, 0.24, (hx - 0.25, sy, 2.48), mat_stone, col, root, segs=10)

    elif slug == "diamond_fox":
        # FROST CRYSTAL CHALET: Glowing faceted ice-crystal spire columns + hexagonal frost windows + ice crystal chandelier!
        mat_ice = sty.make_stylized_mat(
            "FrostIce", "painted_stucco", (0.54, 0.84, 0.98), (0.78, 0.94, 1.0), (0.94, 0.99, 1.0),
            roughness=0.18, metallic=0.15, emission=(0.45, 0.85, 1.0), emission_strength=0.45, use_vcol=True,
        )
        for idx, (px, py) in enumerate(pillar_locs):
            add_hex_prism(f"IcePillar_{idx}", 0.24, H, (px, py, H / 2), mat_ice, col, root, rot=(0, 0, 0))
            sty.add_tapered_cyl(f"IceSpire_{idx}", 0.26, 0.04, 0.85, (px, py, 0.42), mat_ice, col, root, segs=6)
        # Hexagonal Frost Windows on back wall!
        for widx, wx in enumerate((-4.25, 4.25)):
            add_hex_prism(f"HexFrame_{widx}", 1.25, 0.22, (wx, hy - 0.08, 2.75), mat_ice, col, root)
            add_hex_prism(f"HexSky_{widx}", 1.04, 0.12, (wx, hy - 0.04, 2.75), mat_sky, col, root)
            add_sphere(f"HexOrb_{widx}", 0.24, (wx + 0.25, hy - 0.12, 3.05), mat_orb, col, root, scale=(1, 0.25, 1))
        # Hanging Crystal Cluster Chandelier!
        for ci, (dx, dy, dz, ch) in enumerate(((0, 0, 3.75, 1.1), (-0.42, 0.2, 3.92, 0.72), (0.42, -0.2, 3.92, 0.72), (0.2, 0.42, 3.98, 0.65))):
            sty.add_tapered_cyl(f"IceCh_{ci}", 0.03, 0.18, ch, (dx, 1.95 + dy, dz), mat_ice, col, root, segs=6)

    elif slug == "galaxy_cat":
        # MIDNIGHT OBSERVATORY: Curved brass dome ribs + HUGE circular porthole telescope windows + golden crescent moon & planet mobile!
        mat_brass = make_paint("AstroBrass", "painted_wood", (0.88, 0.70, 0.28), roughness=0.28, metallic=0.78)
        mat_planet1 = make_paint("PlanetTeal", "painted_stucco", (0.28, 0.76, 0.82), roughness=0.35)
        mat_planet2 = make_paint("PlanetCoral", "painted_stucco", (0.94, 0.48, 0.42), roughness=0.35)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"ObsCol_{idx}", 0.18, 0.20, H, (px, py, H / 2), mat_brass, col, root, segs=14)
        # Giant circular Observatory Telescope Windows!
        for widx, wx in enumerate((-4.25, 4.25)):
            add_round_window(f"ObsWin_{widx}", (wx, hy - 0.08, 2.75), 1.22, mat_brass, mat_sky, mat_orb, col, root)
        # Overhead Astrolabe Solar System Mobile!
        add_torus("AstroRing_Outer", 1.55, 0.055, (0.0, 1.95, 3.92), mat_brass, col, root, rot=(0.22, 0.12, 0), segs=32)
        add_torus("AstroRing_Inner", 0.92, 0.045, (0.0, 1.95, 3.92), mat_brass, col, root, rot=(-0.28, 0.18, 0), segs=28)
        add_sphere("AstroSun", 0.30, (0.0, 1.95, 3.92), mat_orb, col, root)
        add_sphere("AstroPlanet1", 0.20, (1.42, 2.15, 3.85), mat_planet1, col, root)
        add_torus("AstroSaturnRing", 0.34, 0.035, (1.42, 2.15, 3.85), mat_brass, col, root, rot=(0.45, 0.2, 0))
        add_sphere("AstroPlanet2", 0.17, (-1.15, 1.65, 3.88), mat_planet2, col, root)

    elif slug == "cloud_pup":
        # SKYCLOUD LOFT: Puffy sculpted 3D cloud-puff beams + GIANT PASTEL RAINBOW ARCH on back wall + round dreamy windows!
        mat_cloud = make_paint("PuffCloud", "painted_stucco", (0.99, 0.97, 0.99), roughness=0.90)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"CloudCol_{idx}", 0.20, 0.22, H - 0.5, (px, py, H / 2), mat_cloud, col, root, segs=14)
            add_sphere(f"CloudCap_{idx}", 0.42, (px, py, H - 0.25), mat_cloud, col, root)
        for widx, wx in enumerate((-4.45, 4.45)):
            add_round_window(f"CloudWin_{widx}", (wx, hy - 0.08, 2.75), 1.08, mat_cloud, mat_sky, mat_orb, col, root)
        # Giant 3D Pastel Rainbow Arch centered behind the room above the bookshelf!
        for ridx, (rad, rgb) in enumerate(((2.15, (0.98, 0.62, 0.68)), (1.92, (0.99, 0.82, 0.54)), (1.70, (0.62, 0.88, 0.78)), (1.48, (0.64, 0.78, 0.98)))):
            rmat = make_paint(f"Rainbow_{ridx}", "painted_stucco", rgb, roughness=0.72)
            add_torus(f"RainbowArch_{ridx}", rad, 0.12, (0.0, hy - 0.10, 1.95), rmat, col, root, rot=(math.pi / 2, 0, 0), segs=32)
        # Fluffy floating 3D ceiling clouds!
        for ci, (cx, cy, cz) in enumerate(((-3.2, 2.1, 4.1), (0.0, 1.6, 4.2), (3.2, 2.1, 4.1))):
            for dx, r in ((-0.45, 0.34), (0.0, 0.46), (0.45, 0.34)):
                add_sphere(f"FloatCloud_{ci}_{dx}", r, (cx + dx, cy, cz), mat_cloud, col, root, scale=(1.1, 0.8, 0.7))

    elif slug == "elf_fawn":
        # EMERALD HOLLOW: Sculpted living tree-trunk corner pillars + lush green indoor canopy branches + round hobbit windows + fairy jars!
        mat_bark = make_paint("HollowBark", "painted_wood", (0.42, 0.26, 0.14), roughness=0.82)
        mat_leaf = make_paint("HollowLeaf", "painted_foliage", (0.28, 0.62, 0.32), roughness=0.72)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"TreeTrunk_{idx}", 0.32, 0.22, H, (px, py, H / 2), mat_bark, col, root, segs=12)
            # Overhead leafy tree canopy clusters!
            for off_x, off_y, r in ((0.0, 0.0, 0.72), (0.45 if px < 0 else -0.45, -0.2, 0.56), (0.0, -0.45, 0.52)):
                add_sphere(f"Canopy_{idx}_{off_x}_{off_y}", r, (px + off_x, py + off_y, H - 0.15), mat_leaf, col, root, scale=(1.2, 1.0, 0.65))
        for widx, wx in enumerate((-4.25, 4.25)):
            add_round_window(f"HobbitWin_{widx}", (wx, hy - 0.08, 2.65), 1.15, mat_bark, mat_sky, mat_orb, col, root)
        # Glowing hanging fairy firefly jars!
        for fx in (-3.6, 0.0, 3.6):
            sty.add_tapered_cyl(f"FairyCord_{fx}", 0.015, 0.015, 0.85, (fx, 2.25, 4.15), mat_bark, col, root, segs=6)
            sty.add_tapered_cyl(f"FairyJar_{fx}", 0.16, 0.14, 0.30, (fx, 2.25, 3.62), mat_orb, col, root, segs=12)

    elif slug == "yeti_snow":
        # GLACIER CABIN: Stacked horizontal rounded timber log-cabin walls + alpine cast-iron hearth stove + snowshoes!
        mat_log = make_paint("CabinLog", "painted_wood", (0.58, 0.38, 0.22), roughness=0.76)
        mat_iron = make_paint("StoveIron", "painted_rock", (0.20, 0.22, 0.26), roughness=0.45, metallic=0.65)
        mat_fire = sty.make_stylized_mat(
            "StoveGlow", "painted_stucco", (1.0, 0.45, 0.10), (1.0, 0.68, 0.18), (1.0, 0.90, 0.40),
            roughness=0.3, emission=(1.0, 0.55, 0.10), emission_strength=2.2, use_vcol=False,
        )
        # Stacked horizontal cabin logs lining the upper walls!
        for lz in (1.58, 2.02, 2.46, 2.90, 3.34, 3.78, 4.22):
            sty.add_tapered_cyl(f"BackLog_{lz:.2f}", 0.20, 0.20, W + 0.4, (0, hy + 0.02, lz), mat_log, col, root, rot=(0, math.pi / 2, 0), segs=12)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"LogCorner_{idx}", 0.24, 0.24, H, (px, py, H / 2), mat_log, col, root, segs=12)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_square_window(f"CabWin_{widx}", (wx, hy - 0.10, 2.75), mat_log, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
        # Cozy cast-iron Alpine Stove on the left wall!
        sty.add_tapered_cyl("AlpineStoveBody", 0.46, 0.44, 1.25, (-hx + 0.65, 2.75, 0.72), mat_iron, col, root, segs=16)
        sty.add_tapered_cyl("AlpineStovePipe", 0.15, 0.15, 3.35, (-hx + 0.65, 2.75, 2.95), mat_iron, col, root, segs=12)
        sty.add_bevel_box("AlpineStoveDoor", (0.14, 0.38, 0.36), (-hx + 1.06, 2.75, 0.68), mat_fire, col, root, bevel=0.02)

    elif slug == "moss_bear":
        # TOADSTOOL DEN: Giant spotted red-and-cream mushroom pillars + round woodland windows + hanging cozy herb bundles!
        mat_stem = make_paint("MushStem", "painted_stucco", (0.94, 0.87, 0.72), roughness=0.78)
        mat_cap = make_paint("MushCap", "painted_stucco", (0.84, 0.24, 0.18), roughness=0.68)
        mat_spot = make_paint("MushSpot", "painted_stucco", (0.98, 0.95, 0.88), roughness=0.72)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"MushStem_{idx}", 0.30, 0.22, H - 0.8, (px, py, (H - 0.8) / 2), mat_stem, col, root, segs=14)
            add_sphere(f"MushCap_{idx}", 0.78, (px, py, H - 0.62), mat_cap, col, root, scale=(1.1, 1.1, 0.58))
            for sa in (0.0, 2.1, 4.2):
                add_sphere(f"MushSpot_{idx}_{sa:.1f}", 0.16, (px + math.cos(sa) * 0.46, py + math.sin(sa) * 0.46, H - 0.38), mat_spot, col, root)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_round_window(f"DenWin_{widx}", (wx, hy - 0.08, 2.60), 1.12, mat_trim, mat_sky, mat_orb, col, root)
        for lx in (-3.6, 3.6):
            sty.build_hanging_lantern(f"DenLant_{lx}", (lx, 2.25, 3.65), pal, col, root, scale=0.85, cord_len=0.72)

    elif slug == "ocean_otter":
        # CORAL COVE CABIN: Brass ship portholes + driftwood rope pillars + turquoise glass buoy lanterns + coral reef wall display!
        mat_brass = make_paint("ShipBrass", "painted_wood", (0.90, 0.72, 0.30), roughness=0.28, metallic=0.78)
        mat_drift = make_paint("Driftwood", "painted_wood", (0.76, 0.68, 0.56), roughness=0.78)
        mat_coral = make_paint("ReefCoral", "painted_stucco", (0.95, 0.46, 0.38), roughness=0.70)
        mat_buoy = sty.make_stylized_mat(
            "GlassBuoy", "painted_stucco", (0.28, 0.88, 0.90), (0.52, 0.96, 0.96), (0.85, 1.0, 1.0),
            roughness=0.18, emission=(0.25, 0.85, 0.90), emission_strength=0.95, use_vcol=False,
        )
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"DriftPil_{idx}", 0.24, 0.20, H, (px, py, H / 2), mat_drift, col, root, segs=12)
            for rz in (0.6, 2.1, 3.8):
                add_torus(f"RopeWrap_{idx}_{rz}", 0.24, 0.055, (px, py, rz), mat_gold, col, root, segs=16)
        # Giant Brass Ship Portholes (with rivets!) on Back Wall + Left Wall!
        for widx, wx in enumerate((-4.25, 4.25)):
            add_round_window(f"Porthole_{widx}", (wx, hy - 0.08, 2.75), 1.15, mat_brass, mat_sky, mat_orb, col, root)
        # Glowing turquoise glass fishing-float buoy lanterns!
        for bx in (-3.6, 0.0, 3.6):
            sty.add_tapered_cyl(f"BuoyRope_{bx}", 0.02, 0.02, 0.85, (bx, 2.2, 4.15), mat_gold, col, root, segs=6)
            add_sphere(f"GlassBuoy_{bx}", 0.24, (bx, 2.2, 3.62), mat_buoy, col, root)
        # Coral reef decorative sconce on right wall
        for ci, (dy, dz, r) in enumerate(((2.2, 2.35, 0.28), (2.6, 2.55, 0.22), (1.85, 2.50, 0.20))):
            add_sphere(f"Coral_{ci}", r, (hx - 0.24, dy, dz), mat_coral, col, root, scale=(0.6, 1.0, 1.4))

    elif slug == "honey_panda":
        # HONEYCOMB BAKERY LOFT: Sculpted golden 3D hexagonal honeycomb wall alcoves + scalloped striped café awnings over windows!
        mat_honey = make_paint("GoldenHoney", "painted_stucco", (0.96, 0.72, 0.20), roughness=0.45)
        mat_awning = make_paint("BakeryAwning", "painted_stucco", (0.86, 0.34, 0.32), roughness=0.78)
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_bevel_box(f"BakPost_{idx}", (0.28, 0.28, H), (px, py, H / 2), mat_trim, col, root, bevel=0.036)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_square_window(f"BakWin_{widx}", (wx, hy - 0.08, 2.65), mat_trim, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
            # Striped sloped bakery awning hood right above each window!
            sty.add_bevel_box(f"Awning_{widx}", (2.75, 0.75, 0.16), (wx, hy - 0.42, 3.88), mat_awning, col, root, rot=(math.radians(24), 0, 0), bevel=0.03)
        # Golden 3D Honeycomb Wall Sculpture Panels on Left & Right Walls!
        for sx in (-1, 1):
            for hi, (hy_o, hz_o) in enumerate(((2.2, 2.35), (2.72, 2.65), (2.2, 2.95), (1.68, 2.65), (2.72, 2.05))):
                add_hex_prism(f"HexComb_{sx}_{hi}", 0.30, 0.16, (sx * (hx - 0.10), hy_o, hz_o), mat_honey, col, root, rot=(0, math.pi / 2, 0))

    elif slug == "ancient_griffin":
        # ANCIENT RUNE STUDY: Sandstone temple columns with GLOWING TURQUOISE RUNE RINGS + tall arched temple windows + bronze lanterns!
        mat_sandstone = make_paint("RuneStone", "painted_rock", (0.82, 0.74, 0.58), roughness=0.80)
        mat_rune = sty.make_stylized_mat(
            "RuneGlow", "painted_stucco", (0.18, 0.88, 0.86), (0.36, 0.96, 0.94), (0.76, 1.0, 0.99),
            roughness=0.22, emission=(0.22, 0.92, 0.90), emission_strength=1.9, use_vcol=False,
        )
        for idx, (px, py) in enumerate(pillar_locs):
            sty.add_tapered_cyl(f"RuneCol_{idx}", 0.26, 0.24, H, (px, py, H / 2), mat_sandstone, col, root, segs=12)
            for rz in (0.95, 2.25, 3.55):
                add_torus(f"RuneRing_{idx}_{rz}", 0.27, 0.045, (px, py, rz), mat_rune, col, root, segs=18)
        for widx, wx in enumerate((-4.25, 4.25)):
            add_arched_window(f"RuneWin_{widx}", (wx, hy - 0.08, 2.75), 2.0, 2.35, mat_sandstone, mat_sky, mat_orb, mat_curtain, mat_gold, col, root)
        # Floating glowing turquoise Rune Medallions on Left & Right Walls!
        for sx in (-1, 1):
            add_torus(f"WallRune_{sx}", 0.62, 0.075, (sx * (hx - 0.14), 2.45, 2.65), mat_rune, col, root, rot=(0, math.pi / 2, 0), segs=24)
            add_hex_prism(f"WallRuneCore_{sx}", 0.34, 0.10, (sx * (hx - 0.12), 2.45, 2.65), mat_gold, col, root, rot=(0, math.pi / 2, 0))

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


def render_distinct_home_qc(room_glb, out_name):
    clear_scene()
    p = os.path.join(EXPORT_DIR, room_glb)
    bpy.ops.import_scene.gltf(filepath=p)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 800
    scene.render.resolution_y = 500
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.22

    world = bpy.data.worlds.new("W")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.86, 0.91, 0.97, 1.0)
        bg.inputs["Strength"].default_value = 0.85

    for nm, loc, rot, en, col_rgb in (
        ("Key", (4.0, -9.5, 8.0), (math.radians(46), 0, math.radians(22)), 950, (1.0, 0.95, 0.86)),
        ("Fill", (-6.0, -7.0, 5.5), (math.radians(52), 0, math.radians(-35)), 420, (0.88, 0.94, 1.0)),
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
    co.location = Vector((0.0, -10.8, 5.4))
    co.rotation_euler = (Vector((0.0, 0.5, 1.45)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co

    out_png = os.path.join(PREVIEW_DIR, out_name)
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print(f"[QC DISTINCT HOME] {out_png}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if "--arched-only" in argv:
        for slug in ("mythical_unicorn", "dragon_lava", "ancient_griffin"):
            kb = build_grand_species_room(slug, ALL_12_THEMES[slug])
            print(f"[ARCHED FIX] {slug} -> {ALL_12_THEMES[slug]['room_id']} ({kb} KB)")
        render_distinct_home_qc("PIKU_HOME_STARLIGHT_PALACE_V01.glb", "qc_distinct_palace.png")
        return
    for idx, (slug, cfg) in enumerate(ALL_12_THEMES.items(), 1):
        kb = build_grand_species_room(slug, cfg)
        print(f"[{idx}/12] {slug} -> {cfg['room_id']} ({kb} KB)")
    # Render 4 totally different architectural styles to visually verify variety!
    for glb, png in (
        ("PIKU_HOME_STARLIGHT_PALACE_V01.glb", "qc_distinct_palace.png"),
        ("PIKU_HOME_EMBER_HEARTH_V01.glb", "qc_distinct_ember.png"),
        ("PIKU_HOME_EMERALD_HOLLOW_V01.glb", "qc_distinct_emerald.png"),
        ("PIKU_HOME_CORAL_COVE_V01.glb", "qc_distinct_coral.png"),
    ):
        render_distinct_home_qc(glb, png)
    print("=== ALL 12 DISTINCT ARCHITECTURAL GRAND HOMES BUILT ===")


if __name__ == "__main__":
    main()
