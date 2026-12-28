"""
PIKU — 12 Substantially Distinct Species Home Furnishing Sets (Hand-Painted 2.5D Storybook Style)
Builds a bespoke furnishing pack GLB (`PIKU_HOME_FURN_<SLUG>_V01.glb`) for EVERY ONE of the 12 species!
Every species gets completely unique silhouettes & models for:
  - FurnSeat_*      (clickable seat at Three.js (1.95, 0, -3.15), Blender (1.95, +3.15, 0))
  - FurnTable_*     (dining/feast table at Three.js (3.85, 0, 1.45), Blender (3.85, -1.45, 0), top Z=0.92m!)
  - FurnWardrobe_*  (clickable wardrobe at Three.js (-6.0, 0, -0.4), Blender (-6.0, +0.4, 0))
  - FurnBookshelf_* (clickable bookcase/rack at Three.js (0.0, 0, -4.85), Blender (0.0, +4.85, 0))
  - FurnLamp_*      (clickable lamp at Three.js (-5.85, 0, -4.35), Blender (-5.85, +4.35, 0))
  - FurnHero_*      (unique species centerpiece prop at Three.js (4.55, 0, -2.55), Blender (4.55, +2.55, 0))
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

EXPORT_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
PREVIEW_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "unique_furnishings")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

# Coordinate mapping: Three.js (x, y, z) -> Blender (x, -z, y)
POS_SEAT      = ( 1.95,  3.15, 0.0)   # Three.js (1.95, 0, -3.15)
POS_TABLE     = ( 3.85, -1.45, 0.0)   # Three.js (3.85, 0,  1.45)  top Z = 0.92m
POS_WARDROBE  = (-5.95,  0.40, 0.0)   # Three.js (-5.95, 0, -0.40) facing +X
POS_BOOKSHELF = ( 0.00,  4.85, 0.0)   # Three.js (0.0, 0, -4.85)   facing -Y (+Z in Three)
POS_LAMP      = (-5.85,  4.35, 0.0)   # Three.js (-5.85, 0, -4.35)
POS_HERO      = ( 5.35,  2.45, 0.0)   # Three.js (5.35, 0, -2.45)  unique species centerpiece!


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def clamp_rgb(c):
    return (max(0.0, min(1.0, c[0])), max(0.0, min(1.0, c[1])), max(0.0, min(1.0, c[2])))


def paint(name, kind, rgb, roughness=0.68, metallic=0.0, emission=None, emission_strength=0.0):
    r, g, b = rgb
    c0 = clamp_rgb((r * 0.72, g * 0.68, b * 0.66))
    c1 = clamp_rgb((r, g, b))
    c2 = clamp_rgb((r * 1.16 + 0.04, g * 1.14 + 0.04, b * 1.10 + 0.03))
    return sty.make_stylized_mat(
        name, kind, c0, c1, c2,
        roughness=roughness, metallic=metallic,
        emission=emission, emission_strength=emission_strength,
        size=256, use_vcol=True,
    )


def mk_group(name, loc, rot_z, col, root):
    emp = bpy.data.objects.new(name, None)
    emp.location = loc
    emp.rotation_euler = (0, 0, rot_z)
    col.objects.link(emp)
    emp.parent = root
    return emp


def add_sph(name, r, loc, mat, col, parent, scale=(1, 1, 1), segs=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=10, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.2)
    sty.apply_vertex_gradient(o, (0.76, 0.72, 0.78), (1.08, 1.05, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = parent
    return o


def add_tor(name, maj, mn, loc, mat, col, parent, rot=(0, 0, 0), segs=24):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=segs, minor_segments=10, major_radius=maj, minor_radius=mn, location=loc, rotation=rot
    )
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.2)
    sty.apply_vertex_gradient(o, (0.78, 0.74, 0.78), (1.08, 1.05, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = parent
    return o


def add_hex(name, r, h, loc, mat, col, parent, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    sty.auto_uv_box(o, 1.2)
    sty.apply_vertex_gradient(o, (0.78, 0.74, 0.78), (1.08, 1.05, 0.98))
    o.data.materials.append(mat)
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)
    o.parent = parent
    return o


# =============================================================================
# SHARED FLEXIBLE BUILDER HELPERS (with radically distinct geometric styles!)
# =============================================================================
def build_bookshelf_rows(parent, mat_books, col, width=1.15, z_rows=(0.35, 0.78, 1.22)):
    for ri, rz in enumerate(z_rows):
        x = -width * 0.45
        for bi in range(9):
            w = 0.08 + ((bi + ri) % 3) * 0.02
            h = 0.28 + ((bi * 2 + ri) % 3) * 0.05
            tilt = 0.16 if (bi == 7 and ri == 1) else 0.0
            sty.add_bevel_box(
                f"FurnBookshelf_Bk_{ri}_{bi}",
                (w, 0.28, h),
                (x + w * 0.5, -0.02, rz + h * 0.5),
                mat_books[(bi + ri) % len(mat_books)],
                col,
                parent,
                rot=(0, tilt, 0),
                bevel=0.01,
            )
            x += w + 0.018
            if x > width * 0.40:
                break


def build_species_furnishing_set(slug):
    aid = f"PIKU_HOME_FURN_{slug.upper()}_V01"
    clear_scene()
    col = bpy.data.collections.new(aid)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(f"{aid}_Root", None)
    col.objects.link(root)

    # Create 6 interactive anchor groups (names prefixed for exact Three.js raycast tagging!)
    g_seat = mk_group("FurnSeat_Group", POS_SEAT, -0.55, col, root)
    g_table = mk_group("FurnTable_Group", POS_TABLE, 0.0, col, root)
    g_ward = mk_group("FurnWardrobe_Group", POS_WARDROBE, math.pi / 2, col, root)  # faces +X into room!
    g_book = mk_group("FurnBookshelf_Group", POS_BOOKSHELF, 0.0, col, root)
    g_lamp = mk_group("FurnLamp_Group", POS_LAMP, 0.35, col, root)
    g_hero = mk_group("FurnHero_Group", POS_HERO, -0.45, col, root)

    # Shared colorful book materials
    books_warm = [
        paint("BkRed", "painted_stucco", (0.86, 0.34, 0.30)),
        paint("BkTeal", "painted_stucco", (0.28, 0.68, 0.68)),
        paint("BkGold", "painted_stucco", (0.94, 0.74, 0.28)),
        paint("BkSage", "painted_stucco", (0.44, 0.74, 0.46)),
        paint("BkPlum", "painted_stucco", (0.64, 0.42, 0.78)),
    ]

    # =========================================================================
    # 1. EASTER BUNNY — MEADOW COTTAGE (Classic Oak, Quilted Teal Chair, Carrot Planter!)
    # =========================================================================
    if slug == "easter_bunny":
        oak = paint("Oak", "painted_wood", (0.68, 0.44, 0.22), 0.62)
        oak_d = paint("OakD", "painted_wood", (0.46, 0.28, 0.14), 0.68)
        teal = paint("TealFab", "painted_stucco", (0.46, 0.80, 0.82), 0.84)
        peach = paint("PeachFab", "painted_stucco", (0.96, 0.68, 0.56), 0.84)
        cream = paint("Cream", "painted_stucco", (0.96, 0.92, 0.84), 0.78)
        brass = paint("Brass", "painted_wood", (0.92, 0.72, 0.24), 0.28, 0.75)
        glow = paint("LampG", "painted_stucco", (1.0, 0.90, 0.62), 0.4, emission=(1.0, 0.86, 0.52), emission_strength=1.5)
        leaf = paint("Leaf", "painted_foliage", (0.34, 0.74, 0.36), 0.70)
        carrot = paint("Carrot", "painted_stucco", (0.96, 0.52, 0.16), 0.64)

        # Seat: Quilted Cottage Armchair
        sty.add_bevel_box("FurnSeat_Base", (1.10, 0.95, 0.34), (0, 0, 0.32), teal, col, g_seat, bevel=0.07)
        sty.add_bevel_box("FurnSeat_Back", (1.08, 0.28, 0.96), (0, 0.36, 0.78), teal, col, g_seat, bevel=0.07)
        for sx in (-0.52, 0.52):
            sty.add_bevel_box(f"FurnSeat_Arm_{sx}", (0.24, 0.88, 0.50), (sx, 0.04, 0.52), teal, col, g_seat, bevel=0.06)
        sty.add_bevel_box("FurnSeat_Pil", (0.46, 0.20, 0.44), (0, 0.18, 0.66), peach, col, g_seat, bevel=0.05)
        for sx in (-0.42, 0.42):
            for sy in (-0.34, 0.34):
                sty.add_tapered_cyl(f"FurnSeat_Leg_{sx}_{sy}", 0.045, 0.06, 0.18, (sx, sy, 0.09), oak_d, col, g_seat)

        # Table: Carved Oak Feast Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.48, 1.72, 0.13), (0, 0, 0.855), oak, col, g_table, bevel=0.03)
        sty.add_bevel_box("FurnTable_Run", (2.34, 0.66, 0.02), (0, 0, 0.925), cream, col, g_table, bevel=0.005)
        for sx in (-0.98, 0.98):
            for sy in (-0.60, 0.60):
                sty.add_tapered_cyl(f"FurnTable_Leg_{sx}_{sy}", 0.08, 0.095, 0.78, (sx, sy, 0.40), oak_d, col, g_table)

        # Wardrobe: Cottage Paneled Wardrobe
        sty.add_bevel_box("FurnWardrobe_Body", (1.35, 0.72, 1.85), (0, 0, 0.98), oak, col, g_ward, bevel=0.03)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Door_{sx}", (0.56, 0.06, 1.32), (sx, -0.36, 1.15), cream, col, g_ward, bevel=0.015)
            add_sph(f"FurnWardrobe_Knob_{sx}", 0.04, (sx * 0.28, -0.41, 1.12), brass, col, g_ward)
        sty.add_bevel_box("FurnWardrobe_Crown", (1.48, 0.80, 0.14), (0, 0, 1.94), oak_d, col, g_ward, bevel=0.025)

        # Bookshelf: Oak Storybook Bookcase
        sty.add_bevel_box("FurnBookshelf_Back", (1.36, 0.08, 1.68), (0, 0.22, 0.88), cream, col, g_book, bevel=0.015)
        for sx in (-0.68, 0.68):
            sty.add_bevel_box(f"FurnBookshelf_Side_{sx}", (0.12, 0.48, 1.72), (sx, 0, 0.90), oak, col, g_book, bevel=0.02)
        for sz in (0.12, 0.62, 1.12, 1.66):
            sty.add_bevel_box(f"FurnBookshelf_Plk_{sz}", (1.42, 0.50, 0.08), (0, 0, sz), oak_d, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, books_warm, col, 1.24, (0.18, 0.68, 1.18))

        # Lamp: Warm Pleated Floor Lamp
        sty.add_tapered_cyl("FurnLamp_Base", 0.26, 0.22, 0.10, (0, 0, 0.05), oak_d, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Pole", 0.045, 0.055, 1.45, (0, 0, 0.78), oak, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Shade", 0.38, 0.22, 0.48, (0, 0, 1.64), glow, col, g_lamp)

        # Hero: Painted Carrot & Meadow Flower Planter Box!
        sty.add_bevel_box("FurnHero_Box", (1.15, 0.64, 0.52), (0, 0, 0.26), oak, col, g_hero, bevel=0.03)
        for cx in (-0.34, 0.0, 0.34):
            sty.add_tapered_cyl(f"FurnHero_Car_{cx}", 0.02, 0.10, 0.32, (cx, 0.0, 0.56), carrot, col, g_hero)
            add_sph(f"FurnHero_Top_{cx}", 0.16, (cx, 0.0, 0.76), leaf, col, g_hero, scale=(1.2, 1.0, 0.9))

    # =========================================================================
    # 2. MYTHICAL UNICORN — STARLIGHT PALACE (Velvet Throne, Marble Table, Crystal Harp!)
    # =========================================================================
    elif slug == "mythical_unicorn":
        marble = paint("PalMarb", "painted_stucco", (0.96, 0.94, 0.99), 0.32)
        gold = paint("PalGold", "painted_wood", (0.95, 0.76, 0.28), 0.26, 0.80)
        velvet = paint("PalVelv", "painted_stucco", (0.58, 0.26, 0.76), 0.85)
        lilac = paint("PalLil", "painted_stucco", (0.82, 0.68, 0.96), 0.76)
        glow = paint("PalGlow", "painted_stucco", (1.0, 0.94, 0.70), 0.3, emission=(1.0, 0.90, 0.55), emission_strength=1.8)

        # Seat: High-Back Gilded Royal Velvet Throne Sofa
        sty.add_bevel_box("FurnSeat_Base", (1.32, 0.96, 0.38), (0, 0, 0.34), velvet, col, g_seat, bevel=0.07)
        sty.add_bevel_box("FurnSeat_Trim", (1.38, 1.00, 0.10), (0, 0, 0.16), gold, col, g_seat, bevel=0.025)
        sty.add_bevel_box("FurnSeat_Back", (1.26, 0.24, 1.28), (0, 0.38, 0.95), velvet, col, g_seat, bevel=0.06)
        add_tor("FurnSeat_Crown", 0.38, 0.07, (0, 0.38, 1.64), gold, col, g_seat, rot=(math.pi / 2, 0, 0))
        add_sph("FurnSeat_Gem", 0.14, (0, 0.34, 1.68), glow, col, g_seat)
        for sx in (-0.64, 0.64):
            sty.add_bevel_box(f"FurnSeat_Arm_{sx}", (0.20, 0.86, 0.46), (sx, 0.04, 0.54), gold, col, g_seat, bevel=0.05)

        # Table: Fluted Marble & Gold Banqueting Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.52, 1.72, 0.12), (0, 0, 0.86), marble, col, g_table, bevel=0.03)
        sty.add_bevel_box("FurnTable_GoldRim", (2.56, 1.76, 0.05), (0, 0, 0.80), gold, col, g_table, bevel=0.015)
        sty.add_bevel_box("FurnTable_Run", (2.36, 0.66, 0.02), (0, 0, 0.925), velvet, col, g_table, bevel=0.005)
        for sx in (-0.75, 0.75):
            sty.add_tapered_cyl(f"FurnTable_Ped_{sx}", 0.20, 0.16, 0.78, (sx, 0, 0.40), marble, col, g_table, segs=16)
            sty.add_tapered_cyl(f"FurnTable_PedB_{sx}", 0.32, 0.28, 0.12, (sx, 0, 0.06), gold, col, g_table, segs=16)

        # Wardrobe: Tall Arched Royal Palace Wardrobe w/ Golden Star Crest
        sty.add_bevel_box("FurnWardrobe_Body", (1.40, 0.72, 1.96), (0, 0, 1.02), marble, col, g_ward, bevel=0.035)
        for sx in (-0.33, 0.33):
            sty.add_bevel_box(f"FurnWardrobe_Door_{sx}", (0.58, 0.06, 1.52), (sx, -0.36, 1.12), lilac, col, g_ward, bevel=0.02)
            add_sph(f"FurnWardrobe_K_{sx}", 0.05, (sx * 0.26, -0.41, 1.12), gold, col, g_ward)
        add_tor("FurnWardrobe_Crest", 0.36, 0.06, (0, -0.36, 2.04), gold, col, g_ward, rot=(math.pi / 2, 0, 0))

        # Bookshelf: Gilded Column Royal Display Arch
        for sx in (-0.68, 0.68):
            sty.add_tapered_cyl(f"FurnBookshelf_Col_{sx}", 0.10, 0.11, 1.76, (sx, 0, 0.90), gold, col, g_book, segs=14)
        for sz in (0.14, 0.68, 1.22, 1.76):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.46, 0.48, 0.08), (0, 0, sz), marble, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, [velvet, gold, lilac, marble], col, 1.20, (0.20, 0.74, 1.28))

        # Lamp: Star-Crowned Marble Pedestal Candelabra
        sty.add_tapered_cyl("FurnLamp_Col", 0.18, 0.12, 1.48, (0, 0, 0.74), marble, col, g_lamp, segs=14)
        add_tor("FurnLamp_Ring", 0.30, 0.04, (0, 0, 1.52), gold, col, g_lamp)
        add_sph("FurnLamp_Orb", 0.22, (0, 0, 1.66), glow, col, g_lamp)

        # Hero: Golden Crystal Starlight Harp!
        sty.add_tapered_cyl("FurnHero_Base", 0.42, 0.36, 0.18, (0, 0, 0.09), marble, col, g_hero, segs=16)
        sty.add_tapered_cyl("FurnHero_Pillar", 0.07, 0.08, 1.55, (-0.34, 0, 0.92), gold, col, g_hero, segs=12)
        sty.add_bevel_box("FurnHero_SoundBox", (0.18, 0.22, 1.40), (0.24, 0, 0.80), gold, col, g_hero, rot=(0, -0.35, 0), bevel=0.03)
        sty.add_bevel_box("FurnHero_Neck", (0.86, 0.12, 0.14), (-0.02, 0, 1.62), gold, col, g_hero, rot=(0, 0.18, 0), bevel=0.025)
        for si in range(5):
            sx = -0.22 + si * 0.12
            sty.add_tapered_cyl(f"FurnHero_Str_{si}", 0.012, 0.012, 1.28 - si * 0.12, (sx, 0, 0.88 - si * 0.04), glow, col, g_hero, segs=6)

    # =========================================================================
    # 3. DRAGON LAVA — EMBER HEARTH DEN (Basalt Stone Chair, Iron Table, Dragon Anvil!)
    # =========================================================================
    elif slug == "dragon_lava":
        basalt = paint("Basalt", "painted_rock", (0.26, 0.22, 0.26), 0.82)
        iron = paint("Iron", "painted_rock", (0.18, 0.18, 0.22), 0.42, 0.72)
        ember = paint("Ember", "painted_stucco", (0.98, 0.44, 0.10), 0.4, emission=(1.0, 0.46, 0.08), emission_strength=2.1)
        crimson = paint("Crims", "painted_stucco", (0.76, 0.22, 0.16), 0.82)
        gold = paint("DrGold", "painted_wood", (0.92, 0.64, 0.18), 0.30, 0.74)

        # Seat: Carved Volcanic Stone Throne w/ Crimson Cushion
        sty.add_bevel_box("FurnSeat_Stone", (1.28, 1.02, 0.42), (0, 0, 0.21), basalt, col, g_seat, bevel=0.05)
        sty.add_bevel_box("FurnSeat_Cush", (1.02, 0.84, 0.22), (0, -0.02, 0.48), crimson, col, g_seat, bevel=0.06)
        sty.add_bevel_box("FurnSeat_Back", (1.22, 0.28, 1.18), (0, 0.38, 0.88), basalt, col, g_seat, bevel=0.05)
        for sx in (-0.54, 0.54):
            sty.add_bevel_box(f"FurnSeat_Arm_{sx}", (0.22, 0.90, 0.64), (sx, 0.04, 0.50), basalt, col, g_seat, bevel=0.04)
            add_sph(f"FurnSeat_Stud_{sx}", 0.08, (sx, -0.40, 0.78), ember, col, g_seat)

        # Table: Heavy Basalt Slab & Iron-Banded Feast Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.48, 1.72, 0.18), (0, 0, 0.83), basalt, col, g_table, bevel=0.035)
        sty.add_bevel_box("FurnTable_Band", (2.54, 1.78, 0.06), (0, 0, 0.83), iron, col, g_table, bevel=0.015)
        for sx in (-0.86, 0.86):
            sty.add_bevel_box(f"FurnTable_Pillar_{sx}", (0.34, 1.24, 0.74), (sx, 0, 0.37), basalt, col, g_table, bevel=0.04)

        # Wardrobe: Iron-Strapped Dragon Treasure Vault Locker
        sty.add_bevel_box("FurnWardrobe_Body", (1.42, 0.78, 1.80), (0, 0, 0.90), basalt, col, g_ward, bevel=0.04)
        for sz in (0.35, 0.95, 1.55):
            sty.add_bevel_box(f"FurnWardrobe_Strap_{sz}", (1.48, 0.82, 0.12), (0, 0, sz), iron, col, g_ward, bevel=0.015)
        add_sph("FurnWardrobe_Lock", 0.14, (0, -0.41, 0.95), gold, col, g_ward)

        # Bookshelf: Forged Iron & Basalt Dragon-Lore Rack w/ Ember Crystals
        for sx in (-0.66, 0.66):
            sty.add_bevel_box(f"FurnBookshelf_Post_{sx}", (0.16, 0.52, 1.72), (sx, 0, 0.86), iron, col, g_book, bevel=0.02)
        for sz in (0.16, 0.68, 1.20, 1.70):
            sty.add_bevel_box(f"FurnBookshelf_Slab_{sz}", (1.46, 0.52, 0.10), (0, 0, sz), basalt, col, g_book, bevel=0.02)
        for cx in (-0.36, 0.0, 0.36):
            sty.add_tapered_cyl(f"FurnBookshelf_Cry_{cx}", 0.12, 0.02, 0.40, (cx, 0, 1.44), ember, col, g_book, segs=6)
        build_bookshelf_rows(g_book, [crimson, gold, iron], col, 1.18, (0.22, 0.74))

        # Lamp: Forged-Iron Standing Magma Brazier
        sty.add_tapered_cyl("FurnLamp_Stem", 0.24, 0.12, 1.32, (0, 0, 0.66), iron, col, g_lamp, segs=8)
        sty.add_tapered_cyl("FurnLamp_Bowl", 0.26, 0.44, 0.32, (0, 0, 1.44), iron, col, g_lamp, segs=10)
        add_sph("FurnLamp_Fire", 0.28, (0, 0, 1.66), ember, col, g_lamp, scale=(1.0, 1.0, 1.25))

        # Hero: Dragon Forge Anvil & Glowing Ember Crystal Cluster!
        sty.add_bevel_box("FurnHero_Stump", (0.72, 0.72, 0.54), (0, 0, 0.27), basalt, col, g_hero, bevel=0.04)
        sty.add_bevel_box("FurnHero_Anvil", (0.92, 0.42, 0.32), (0, 0, 0.70), iron, col, g_hero, bevel=0.03)
        sty.add_tapered_cyl("FurnHero_Horn", 0.14, 0.02, 0.42, (0.60, 0, 0.74), iron, col, g_hero, rot=(0, math.pi / 2, 0))
        for ci, (dx, dy, h) in enumerate(((-0.55, 0.15, 0.82), (-0.72, -0.10, 0.58), (-0.42, -0.24, 0.48))):
            sty.add_tapered_cyl(f"FurnHero_EmCry_{ci}", 0.14, 0.02, h, (dx, dy, h / 2), ember, col, g_hero, segs=6)

    # =========================================================================
    # 4. DIAMOND FOX — FROST CRYSTAL CHALET (Ice Armchair, Crystal Table, Prism Fountain!)
    # =========================================================================
    elif slug == "diamond_fox":
        ice = paint("Ice", "painted_stucco", (0.64, 0.88, 1.0), 0.18, 0.15, emission=(0.40, 0.80, 1.0), emission_strength=0.45)
        snow = paint("SnowFur", "painted_stucco", (0.96, 0.98, 1.0), 0.86)
        silver = paint("Silver", "painted_wood", (0.78, 0.86, 0.94), 0.25, 0.78)
        navy = paint("IceNavy", "painted_stucco", (0.28, 0.52, 0.78), 0.74)

        # Seat: Faceted Ice-Crystal Throne w/ Plush Snow-Fur Cushion
        add_hex("FurnSeat_Base", 0.68, 0.38, (0, 0, 0.19), ice, col, g_seat)
        add_sph("FurnSeat_Fur", 0.56, (0, -0.02, 0.42), snow, col, g_seat, scale=(1.1, 0.95, 0.38))
        for sx, h in ((-0.42, 1.15), (0.0, 1.48), (0.42, 1.15)):
            sty.add_tapered_cyl(f"FurnSeat_Spire_{sx}", 0.20, 0.04, h, (sx, 0.42, h / 2 + 0.15), ice, col, g_seat, segs=6)

        # Table: Faceted Ice-Crystal Pedestal Dining Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.46, 1.70, 0.14), (0, 0, 0.85), ice, col, g_table, bevel=0.04)
        sty.add_bevel_box("FurnTable_Run", (2.30, 0.64, 0.02), (0, 0, 0.925), snow, col, g_table, bevel=0.006)
        for sx in (-0.72, 0.72):
            add_hex(f"FurnTable_Cry_{sx}", 0.28, 0.78, (sx, 0, 0.40), ice, col, g_table)

        # Wardrobe: Frosted Silver & Crystal Curio Cabinet
        sty.add_bevel_box("FurnWardrobe_Body", (1.36, 0.72, 1.88), (0, 0, 0.94), silver, col, g_ward, bevel=0.035)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Glass_{sx}", (0.56, 0.06, 1.48), (sx, -0.36, 1.06), ice, col, g_ward, bevel=0.02)
        sty.add_tapered_cyl("FurnWardrobe_Crown", 0.36, 0.04, 0.48, (0, 0, 2.12), ice, col, g_ward, segs=6)

        # Bookshelf: Diamond-Prism Crystal Display Shelf
        for sx in (-0.66, 0.66):
            add_hex(f"FurnBookshelf_Col_{sx}", 0.12, 1.74, (sx, 0, 0.87), ice, col, g_book)
        for sz in (0.14, 0.68, 1.22, 1.72):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.44, 0.48, 0.08), (0, 0, sz), silver, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, [navy, ice, snow, silver], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Glowing Aurora Ice-Spire Cluster Lamp
        add_hex("FurnLamp_Base", 0.34, 0.16, (0, 0, 0.08), silver, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Spire", 0.24, 0.03, 1.65, (0, 0, 0.92), ice, col, g_lamp, segs=6)

        # Hero: Shimmering Multi-Tier Prism Crystal Fountain!
        add_hex("FurnHero_Basin", 0.68, 0.34, (0, 0, 0.17), silver, col, g_hero)
        add_hex("FurnHero_Water", 0.56, 0.08, (0, 0, 0.32), ice, col, g_hero)
        sty.add_tapered_cyl("FurnHero_Center", 0.16, 0.04, 1.25, (0, 0, 0.88), ice, col, g_hero, segs=6)
        for a in (0, 1.57, 3.14, 4.71):
            sty.add_tapered_cyl(f"FurnHero_Side_{a:.1f}", 0.10, 0.02, 0.62, (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.58), ice, col, g_hero, segs=6)

    # =========================================================================
    # 5. GALAXY CAT — MIDNIGHT OBSERVATORY (Crescent Moon Chair, Star Table, Brass Telescope!)
    # =========================================================================
    elif slug == "galaxy_cat":
        indigo = paint("ObsInd", "painted_wood", (0.20, 0.18, 0.42), 0.68)
        velvet = paint("ObsVel", "painted_stucco", (0.34, 0.24, 0.64), 0.84)
        brass = paint("ObsBr", "painted_wood", (0.92, 0.74, 0.30), 0.26, 0.80)
        moon = paint("ObsMoon", "painted_stucco", (1.0, 0.90, 0.48), 0.3, emission=(1.0, 0.86, 0.42), emission_strength=1.9)
        teal = paint("ObsTeal", "painted_stucco", (0.24, 0.68, 0.74), 0.65)

        # Seat: Velvet Crescent-Moon Lounge Chair!
        add_tor("FurnSeat_Crescent", 0.62, 0.16, (0, 0.28, 0.78), velvet, col, g_seat, rot=(math.pi / 2, 0, 0), segs=24)
        sty.add_tapered_cyl("FurnSeat_Cush", 0.54, 0.52, 0.24, (0, -0.02, 0.36), teal, col, g_seat, segs=18)
        sty.add_tapered_cyl("FurnSeat_Base", 0.44, 0.32, 0.24, (0, 0, 0.12), brass, col, g_seat, segs=16)

        # Table: Round Brass-Rimmed Star-Chart Table (top Z=0.92)
        sty.add_tapered_cyl("FurnTable_Top", 1.18, 1.18, 0.14, (0, 0, 0.85), indigo, col, g_table, segs=24)
        add_tor("FurnTable_Rim", 1.18, 0.06, (0, 0, 0.86), brass, col, g_table, segs=28)
        sty.add_tapered_cyl("FurnTable_Ped", 0.24, 0.18, 0.78, (0, 0, 0.40), brass, col, g_table, segs=16)
        sty.add_tapered_cyl("FurnTable_Foot", 0.56, 0.48, 0.12, (0, 0, 0.06), indigo, col, g_table, segs=18)

        # Wardrobe: Midnight Celestial Locker w/ Golden Moon Emblem
        sty.add_bevel_box("FurnWardrobe_Body", (1.36, 0.72, 1.92), (0, 0, 0.96), indigo, col, g_ward, bevel=0.03)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.56, 0.06, 1.50), (sx, -0.36, 1.04), velvet, col, g_ward, bevel=0.02)
        add_sph("FurnWardrobe_Moon", 0.18, (0, -0.40, 1.48), moon, col, g_ward, scale=(1, 0.3, 1))

        # Bookshelf: Arched Brass Star-Atlas Library
        for sx in (-0.66, 0.66):
            sty.add_tapered_cyl(f"FurnBookshelf_Col_{sx}", 0.08, 0.08, 1.76, (sx, 0, 0.88), brass, col, g_book, segs=12)
        for sz in (0.14, 0.68, 1.22, 1.74):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.42, 0.48, 0.08), (0, 0, sz), indigo, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, [velvet, teal, moon, brass], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Levitating Moon-Orb Brass Floor Lamp
        sty.add_tapered_cyl("FurnLamp_Stand", 0.24, 0.08, 1.38, (0, 0, 0.69), brass, col, g_lamp, segs=14)
        add_tor("FurnLamp_Halo", 0.34, 0.03, (0, 0, 1.62), brass, col, g_lamp, rot=(0.4, 0.3, 0))
        add_sph("FurnLamp_Moon", 0.24, (0, 0, 1.62), moon, col, g_lamp)

        # Hero: Giant Brass Star-Gazing Telescope on Tripod!
        for a in (0, 2.09, 4.18):
            sty.add_tapered_cyl(
                f"FurnHero_Tripod_{a:.1f}", 0.04, 0.05, 1.18,
                (math.cos(a) * 0.26, math.sin(a) * 0.26, 0.56), indigo, col, g_hero,
                rot=(math.sin(a) * 0.32, -math.cos(a) * 0.32, 0), segs=10,
            )
        sty.add_tapered_cyl("FurnHero_Tube", 0.14, 0.20, 1.48, (0.05, -0.05, 1.32), brass, col, g_hero, rot=(math.radians(52), 0, math.radians(-22)), segs=18)
        add_sph("FurnHero_Lens", 0.18, (-0.18, -0.52, 1.72), teal, col, g_hero)

    # =========================================================================
    # 6. CLOUD PUP — SKYCLOUD LOFT (Fluffy Cloud Sofa, Rainbow Table, Crescent Moon Swing!)
    # =========================================================================
    elif slug == "cloud_pup":
        cloud = paint("ClWhite", "painted_stucco", (0.98, 0.96, 0.99), 0.88)
        sky = paint("ClSky", "painted_stucco", (0.72, 0.88, 0.99), 0.78)
        peach = paint("ClPeach", "painted_stucco", (0.98, 0.78, 0.72), 0.82)
        lilac = paint("ClLilac", "painted_stucco", (0.82, 0.74, 0.98), 0.82)
        star = paint("ClStar", "painted_stucco", (1.0, 0.90, 0.48), 0.4, emission=(1.0, 0.88, 0.45), emission_strength=1.5)

        # Seat: Sculpted Fluffy Multi-Puff Cloud Sofa!
        for dx, r in ((-0.46, 0.38), (0.0, 0.46), (0.46, 0.38)):
            add_sph(f"FurnSeat_Puff_{dx}", r, (dx, 0.0, 0.36), cloud, col, g_seat, scale=(1.1, 1.0, 0.78))
            add_sph(f"FurnSeat_BackP_{dx}", r * 0.95, (dx, 0.38, 0.76), cloud, col, g_seat, scale=(1.05, 0.75, 1.05))
        add_sph("FurnSeat_StarPil", 0.24, (0, 0.14, 0.62), star, col, g_seat, scale=(1.1, 0.5, 1.1))

        # Table: Cloud-Topped Pastel Dining Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.46, 1.70, 0.16), (0, 0, 0.84), cloud, col, g_table, bevel=0.07)
        sty.add_bevel_box("FurnTable_Run", (2.28, 0.66, 0.02), (0, 0, 0.925), sky, col, g_table, bevel=0.008)
        for i, (sx, sy, m) in enumerate(((-0.92, -0.58, peach), (0.92, -0.58, sky), (-0.92, 0.58, lilac), (0.92, 0.58, star))):
            sty.add_tapered_cyl(f"FurnTable_Leg_{i}", 0.11, 0.11, 0.78, (sx, sy, 0.39), m, col, g_table, segs=14)

        # Wardrobe: Rounded Sky-Blue Cloud-Crested Wardrobe
        sty.add_bevel_box("FurnWardrobe_Body", (1.36, 0.72, 1.82), (0, 0, 0.91), sky, col, g_ward, bevel=0.08)
        for dx in (-0.36, 0.0, 0.36):
            add_sph(f"FurnWardrobe_Cl_{dx}", 0.32, (dx, 0, 1.88), cloud, col, g_ward)
        for sx in (-0.30, 0.30):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.52, 0.06, 1.38), (sx, -0.36, 0.94), cloud, col, g_ward, bevel=0.03)
            add_sph(f"FurnWardrobe_St_{sx}", 0.06, (sx * 0.26, -0.41, 0.96), star, col, g_ward)

        # Bookshelf: Pastel Rainbow-Tiered Cloud Shelf
        for sz, m in ((0.14, peach), (0.68, sky), (1.22, lilac), (1.72, cloud)):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.42, 0.48, 0.10), (0, 0, sz), m, col, g_book, bevel=0.04)
        for sx in (-0.64, 0.64):
            sty.add_tapered_cyl(f"FurnBookshelf_Col_{sx}", 0.08, 0.08, 1.72, (sx, 0, 0.88), cloud, col, g_book, segs=12)
        build_bookshelf_rows(g_book, [peach, sky, lilac, star], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Star-Topped Cloud Floor Lamp
        add_sph("FurnLamp_Base", 0.34, (0, 0, 0.18), cloud, col, g_lamp, scale=(1.2, 1.2, 0.6))
        sty.add_tapered_cyl("FurnLamp_Pole", 0.05, 0.05, 1.35, (0, 0, 0.86), lilac, col, g_lamp)
        add_sph("FurnLamp_Star", 0.28, (0, 0, 1.62), star, col, g_lamp)

        # Hero: Pastel Crescent-Moon Cradle Swing!
        for sx in (-0.62, 0.62):
            sty.add_tapered_cyl(f"FurnHero_Post_{sx}", 0.07, 0.07, 1.85, (sx, 0, 0.92), cloud, col, g_hero, segs=12)
        sty.add_tapered_cyl("FurnHero_TopBar", 0.07, 0.07, 1.46, (0, 0, 1.82), cloud, col, g_hero, rot=(0, math.pi / 2, 0), segs=12)
        add_tor("FurnHero_MoonSeat", 0.48, 0.12, (0, 0, 0.78), star, col, g_hero, rot=(math.pi / 2, 0, 0), segs=24)
        add_sph("FurnHero_MoonCush", 0.32, (0, 0, 0.56), peach, col, g_hero, scale=(1.1, 0.8, 0.6))

    # =========================================================================
    # 7. ELF FAWN — EMERALD HOLLOW (Leaf-Back Chair, Hollow Stump Table, Fairy Pond!)
    # =========================================================================
    elif slug == "elf_fawn":
        bark = paint("ElfBark", "painted_wood", (0.44, 0.28, 0.16), 0.78)
        moss = paint("ElfMoss", "painted_foliage", (0.24, 0.56, 0.30), 0.76)
        leaf = paint("ElfLeaf", "painted_foliage", (0.36, 0.72, 0.38), 0.70)
        berry = paint("ElfBer", "painted_stucco", (0.82, 0.24, 0.26), 0.72)
        fairy = paint("ElfGlow", "painted_stucco", (0.98, 0.94, 0.56), 0.3, emission=(0.98, 0.92, 0.45), emission_strength=1.9)

        # Seat: Leaf-Back Carved Bentwood Woodland Chair
        sty.add_tapered_cyl("FurnSeat_Stump", 0.56, 0.52, 0.42, (0, 0, 0.21), bark, col, g_seat, segs=14)
        sty.add_tapered_cyl("FurnSeat_Moss", 0.50, 0.48, 0.12, (0, 0, 0.45), moss, col, g_seat, segs=14)
        add_sph("FurnSeat_LeafBack", 0.54, (0, 0.40, 0.96), leaf, col, g_seat, scale=(1.05, 0.24, 1.32))
        add_sph("FurnSeat_LeafL", 0.32, (-0.42, 0.32, 0.82), leaf, col, g_seat, scale=(0.8, 0.22, 1.15))
        add_sph("FurnSeat_LeafR", 0.32, ( 0.42, 0.32, 0.82), leaf, col, g_seat, scale=(0.8, 0.22, 1.15))

        # Table: Carved Ancient Tree-Stump Feast Table (top Z=0.92)
        sty.add_tapered_cyl("FurnTable_Trunk", 0.72, 0.56, 0.80, (0, 0, 0.40), bark, col, g_table, segs=16)
        sty.add_bevel_box("FurnTable_Slab", (2.46, 1.70, 0.14), (0, 0, 0.85), bark, col, g_table, bevel=0.05)
        sty.add_bevel_box("FurnTable_MossRun", (2.28, 0.62, 0.025), (0, 0, 0.925), moss, col, g_table, bevel=0.01)

        # Wardrobe: Living Bark-Framed Root-Arch Wardrobe
        sty.add_bevel_box("FurnWardrobe_Body", (1.36, 0.74, 1.86), (0, 0, 0.93), bark, col, g_ward, bevel=0.05)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.54, 0.06, 1.44), (sx, -0.37, 0.96), moss, col, g_ward, bevel=0.025)
        add_sph("FurnWardrobe_Canopy", 0.68, (0, 0, 1.98), leaf, col, g_ward, scale=(1.4, 0.85, 0.55))

        # Bookshelf: Vine-Wrapped Tree-Hollow Botanical Bookcase
        sty.add_tapered_cyl("FurnBookshelf_Shell", 0.78, 0.72, 1.78, (0, 0.14, 0.89), bark, col, g_book, segs=14)
        for sz in (0.16, 0.68, 1.20):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.32, 0.44, 0.08), (0, -0.10, sz), moss, col, g_book, bevel=0.02)
        build_bookshelf_rows(g_book, [berry, leaf, fairy, bark], col, 1.12, (0.22, 0.74, 1.26))

        # Lamp: Tall Glowing Fairy Mushroom Tree Lamp!
        sty.add_tapered_cyl("FurnLamp_Stem", 0.16, 0.10, 1.46, (0, 0, 0.73), bark, col, g_lamp, segs=12)
        add_sph("FurnLamp_Cap", 0.44, (0, 0, 1.54), fairy, col, g_lamp, scale=(1.1, 1.1, 0.58))

        # Hero: Mossy Fairy Wishing Shrine & Firefly Lanterns!
        sty.add_tapered_cyl("FurnHero_Pool", 0.72, 0.68, 0.24, (0, 0, 0.12), moss, col, g_hero, segs=16)
        sty.add_tapered_cyl("FurnHero_Water", 0.56, 0.56, 0.06, (0, 0, 0.24), paint("ElfWtr", "painted_water", (0.34, 0.82, 0.78), 0.2), col, g_hero, segs=16)
        sty.add_tapered_cyl("FurnHero_ArchL", 0.09, 0.07, 1.38, (-0.48, 0, 0.72), bark, col, g_hero)
        sty.add_tapered_cyl("FurnHero_ArchR", 0.09, 0.07, 1.38, ( 0.48, 0, 0.72), bark, col, g_hero)
        sty.add_bevel_box("FurnHero_ArchT", (1.20, 0.18, 0.14), (0, 0, 1.44), bark, col, g_hero, bevel=0.03)
        add_sph("FurnHero_FairyOrb", 0.20, (0, 0, 1.12), fairy, col, g_hero)

    # =========================================================================
    # 8. YETI SNOW — GLACIER CABIN (Log Recliner, Split-Log Table, Firewood & Sled!)
    # =========================================================================
    elif slug == "yeti_snow":
        pine = paint("CabPine", "painted_wood", (0.62, 0.42, 0.24), 0.74)
        pine_d = paint("CabPineD", "painted_wood", (0.42, 0.26, 0.14), 0.78)
        plaid = paint("CabPlaid", "painted_stucco", (0.80, 0.22, 0.26), 0.85)
        fleece = paint("CabFleece", "painted_stucco", (0.96, 0.96, 0.98), 0.88)
        teal = paint("CabTeal", "painted_stucco", (0.26, 0.58, 0.72), 0.78)
        glow = paint("CabGlow", "painted_stucco", (1.0, 0.86, 0.50), 0.35, emission=(1.0, 0.82, 0.44), emission_strength=1.6)

        # Seat: Chunky Timber Cabin Recliner w/ Red Plaid & Snow Fleece
        sty.add_bevel_box("FurnSeat_Frame", (1.26, 1.00, 0.36), (0, 0, 0.26), pine_d, col, g_seat, bevel=0.04)
        sty.add_bevel_box("FurnSeat_Fleece", (1.08, 0.88, 0.22), (0, -0.02, 0.50), fleece, col, g_seat, bevel=0.07)
        sty.add_bevel_box("FurnSeat_Back", (1.16, 0.28, 0.96), (0, 0.38, 0.84), plaid, col, g_seat, bevel=0.06)
        for sx in (-0.58, 0.58):
            sty.add_tapered_cyl(f"FurnSeat_LogA_{sx}", 0.13, 0.13, 0.92, (sx, 0, 0.54), pine, col, g_seat, rot=(math.pi / 2, 0, 0))

        # Table: Thick Split-Log Rustic Pine Feast Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.52, 1.72, 0.16), (0, 0, 0.84), pine, col, g_table, bevel=0.04)
        sty.add_bevel_box("FurnTable_Run", (2.34, 0.66, 0.02), (0, 0, 0.925), plaid, col, g_table, bevel=0.006)
        for sx in (-0.88, 0.88):
            sty.add_tapered_cyl(f"FurnTable_X1_{sx}", 0.11, 0.11, 1.24, (sx, 0, 0.40), pine_d, col, g_table, rot=(0.55, 0, 0))
            sty.add_tapered_cyl(f"FurnTable_X2_{sx}", 0.11, 0.11, 1.24, (sx, 0, 0.40), pine_d, col, g_table, rot=(-0.55, 0, 0))

        # Wardrobe: Rough-Hewn Pine Mountain Gear Locker
        sty.add_bevel_box("FurnWardrobe_Body", (1.38, 0.76, 1.88), (0, 0, 0.94), pine, col, g_ward, bevel=0.03)
        for sx in (-0.33, 0.33):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.56, 0.06, 1.52), (sx, -0.38, 0.98), teal, col, g_ward, bevel=0.02)

        # Bookshelf: Stacked Pine Crate & Cabin Bookcase
        for sx in (-0.66, 0.66):
            sty.add_tapered_cyl(f"FurnBookshelf_Log_{sx}", 0.10, 0.10, 1.76, (sx, 0, 0.88), pine_d, col, g_book)
        for sz in (0.14, 0.68, 1.22, 1.72):
            sty.add_bevel_box(f"FurnBookshelf_Plk_{sz}", (1.46, 0.50, 0.10), (0, 0, sz), pine, col, g_book, bevel=0.02)
        build_bookshelf_rows(g_book, [plaid, teal, fleece, pine_d], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Rustic Cabin Lantern Post
        sty.add_tapered_cyl("FurnLamp_Post", 0.11, 0.09, 1.68, (0, 0, 0.84), pine_d, col, g_lamp)
        sty.add_bevel_box("FurnLamp_Hook", (0.48, 0.08, 0.08), (0.18, 0, 1.66), pine_d, col, g_lamp, bevel=0.015)
        sty.add_tapered_cyl("FurnLamp_Lant", 0.18, 0.16, 0.36, (0.36, 0, 1.40), glow, col, g_lamp)

        # Hero: Stacked Firewood Rack & Red Wooden Toboggan Sled!
        sty.add_bevel_box("FurnHero_Rack", (1.16, 0.54, 0.10), (0, 0, 0.05), pine_d, col, g_hero, bevel=0.02)
        for row, (lz, cnt) in enumerate(((0.22, 4), (0.42, 3), (0.62, 2))):
            for i in range(cnt):
                lx = (i - (cnt - 1) / 2) * 0.24
                sty.add_tapered_cyl(f"FurnHero_Log_{row}_{i}", 0.10, 0.10, 0.52, (lx, 0, lz), pine, col, g_hero, rot=(math.pi / 2, 0, 0))
        sty.add_bevel_box("FurnHero_Sled", (0.58, 1.12, 0.08), (0.0, -0.32, 0.82), plaid, col, g_hero, rot=(0.55, 0, 0), bevel=0.025)

    # =========================================================================
    # 9. MOSS BEAR — TOADSTOOL DEN (Log Bench, Giant Mushroom-Cap Table, Herbal Cauldron!)
    # =========================================================================
    elif slug == "moss_bear":
        bark = paint("MsBark", "painted_wood", (0.44, 0.28, 0.16), 0.78)
        moss = paint("MsMoss", "painted_foliage", (0.36, 0.58, 0.28), 0.78)
        cap = paint("MsCap", "painted_stucco", (0.86, 0.26, 0.20), 0.68)
        stem = paint("MsStem", "painted_stucco", (0.94, 0.88, 0.74), 0.76)
        copper = paint("MsCop", "painted_wood", (0.72, 0.40, 0.20), 0.34, 0.72)
        brew = paint("MsBrew", "painted_stucco", (0.48, 0.92, 0.56), 0.25, emission=(0.35, 0.88, 0.45), emission_strength=1.5)

        # Seat: Carved Mossy Hollow-Log Sofa Bench!
        sty.add_tapered_cyl("FurnSeat_Log", 0.42, 0.42, 1.38, (0, 0, 0.36), bark, col, g_seat, rot=(0, math.pi / 2, 0), segs=16)
        sty.add_bevel_box("FurnSeat_Moss", (1.26, 0.66, 0.14), (0, -0.02, 0.52), moss, col, g_seat, bevel=0.05)
        add_sph("FurnSeat_MushPil", 0.28, (0, 0.14, 0.74), cap, col, g_seat, scale=(1.1, 0.7, 0.8))

        # Table: Giant Spotted Red-and-Cream Mushroom-Cap Dining Table (top Z=0.92)!
        sty.add_tapered_cyl("FurnTable_Stem", 0.58, 0.44, 0.76, (0, 0, 0.38), stem, col, g_table, segs=18)
        sty.add_tapered_cyl("FurnTable_Cap", 1.32, 1.24, 0.22, (0, 0, 0.81), cap, col, g_table, segs=22)
        for sa in (0.4, 1.6, 2.8, 4.1, 5.3):
            add_sph(f"FurnTable_Spot_{sa:.1f}", 0.16, (math.cos(sa) * 1.12, math.sin(sa) * 1.12, 0.82), stem, col, g_table, scale=(1, 1, 0.45))

        # Wardrobe: Bark Apothecary Cabinet w/ Mushroom Crown
        sty.add_bevel_box("FurnWardrobe_Body", (1.36, 0.74, 1.74), (0, 0, 0.87), bark, col, g_ward, bevel=0.04)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.54, 0.06, 1.38), (sx, -0.37, 0.90), stem, col, g_ward, bevel=0.02)
        add_sph("FurnWardrobe_Cap", 0.82, (0, 0, 1.88), cap, col, g_ward, scale=(1.15, 0.75, 0.48))

        # Bookshelf: Woodland Apothecary Herb & Jar Shelf
        for sx in (-0.66, 0.66):
            sty.add_tapered_cyl(f"FurnBookshelf_St_{sx}", 0.10, 0.10, 1.72, (sx, 0, 0.86), bark, col, g_book)
        for sz in (0.14, 0.68, 1.22, 1.70):
            sty.add_bevel_box(f"FurnBookshelf_Plk_{sz}", (1.44, 0.48, 0.08), (0, 0, sz), bark, col, g_book, bevel=0.02)
        build_bookshelf_rows(g_book, [moss, cap, stem, copper], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Giant Acorn-Cap Standing Lantern
        sty.add_tapered_cyl("FurnLamp_St", 0.12, 0.09, 1.42, (0, 0, 0.71), bark, col, g_lamp)
        add_sph("FurnLamp_Glow", 0.24, (0, 0, 1.48), brew, col, g_lamp)
        add_sph("FurnLamp_Cap", 0.32, (0, 0, 1.66), cap, col, g_lamp, scale=(1.1, 1.1, 0.55))

        # Hero: Bubbling Copper Herbal Tea Cauldron!
        add_sph("FurnHero_Cauld", 0.56, (0, 0, 0.54), copper, col, g_hero, scale=(1.05, 1.05, 0.92))
        add_tor("FurnHero_Rim", 0.42, 0.07, (0, 0, 0.92), copper, col, g_hero)
        sty.add_tapered_cyl("FurnHero_Brew", 0.38, 0.38, 0.06, (0, 0, 0.92), brew, col, g_hero)
        for a in (0, 2.09, 4.18):
            sty.add_tapered_cyl(f"FurnHero_Leg_{a:.1f}", 0.06, 0.05, 0.34, (math.cos(a) * 0.38, math.sin(a) * 0.38, 0.17), bark, col, g_hero)

    # =========================================================================
    # 10. OCEAN OTTER — CORAL COVE CABIN (Giant Seashell Chair, Boat-Hull Shelf, Reef Aquarium!)
    # =========================================================================
    elif slug == "ocean_otter":
        drift = paint("SeaDrift", "painted_wood", (0.76, 0.68, 0.56), 0.74)
        coral = paint("SeaCoral", "painted_stucco", (0.95, 0.48, 0.38), 0.72)
        pearl = paint("SeaPearl", "painted_stucco", (0.98, 0.92, 0.88), 0.48)
        aqua = paint("SeaAqua", "painted_water", (0.24, 0.76, 0.80), 0.22, emission=(0.18, 0.72, 0.78), emission_strength=0.65)
        navy = paint("SeaNavy", "painted_wood", (0.18, 0.44, 0.56), 0.68)
        brass = paint("SeaBr", "painted_wood", (0.92, 0.74, 0.28), 0.28, 0.78)

        # Seat: Giant Scalloped Pearl-Pink Seashell Lounge Chair!
        sty.add_tapered_cyl("FurnSeat_Base", 0.60, 0.54, 0.32, (0, 0, 0.16), pearl, col, g_seat, segs=18)
        add_sph("FurnSeat_Cush", 0.50, (0, -0.02, 0.38), aqua, col, g_seat, scale=(1.1, 0.95, 0.34))
        for si, ang in enumerate((-0.48, -0.24, 0.0, 0.24, 0.48)):
            add_sph(f"FurnSeat_ShellRib_{si}", 0.24, (math.sin(ang) * 0.62, 0.40 - abs(ang) * 0.18, 0.94 - abs(ang) * 0.18), coral, col, g_seat, scale=(0.82, 0.42, 1.75))

        # Table: Driftwood & Brass Ship-Wheel Dining Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.48, 1.70, 0.14), (0, 0, 0.85), drift, col, g_table, bevel=0.04)
        sty.add_bevel_box("FurnTable_Run", (2.30, 0.66, 0.02), (0, 0, 0.925), aqua, col, g_table, bevel=0.006)
        add_tor("FurnTable_Wheel", 0.54, 0.07, (0, 0, 0.42), brass, col, g_table, segs=20)
        for sx in (-0.86, 0.86):
            sty.add_tapered_cyl(f"FurnTable_Post_{sx}", 0.12, 0.14, 0.78, (sx, 0, 0.40), navy, col, g_table)

        # Wardrobe: Brass-Bound Sea-Captain's Chest Wardrobe
        sty.add_bevel_box("FurnWardrobe_Body", (1.38, 0.74, 1.84), (0, 0, 0.92), navy, col, g_ward, bevel=0.035)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.54, 0.06, 1.44), (sx, -0.37, 0.96), drift, col, g_ward, bevel=0.02)
            add_tor(f"FurnWardrobe_Port_{sx}", 0.16, 0.035, (sx, -0.41, 1.24), brass, col, g_ward, rot=(math.pi / 2, 0, 0))

        # Bookshelf: Upright Nautical Boat-Hull Shelf!
        sty.add_tapered_cyl("FurnBookshelf_Hull", 0.78, 0.34, 1.92, (0, 0.28, 0.96), navy, col, g_book, segs=12)
        for sz in (0.18, 0.68, 1.18):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.18 - sz * 0.22, 0.46, 0.08), (0, -0.08, sz), drift, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, [coral, aqua, pearl, brass], col, 1.02, (0.24, 0.74))

        # Lamp: Striped Mini Lighthouse Floor Lamp!
        sty.add_tapered_cyl("FurnLamp_LH1", 0.28, 0.22, 0.55, (0, 0, 0.275), pearl, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_LH2", 0.22, 0.18, 0.55, (0, 0, 0.825), coral, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_LH3", 0.18, 0.16, 0.34, (0, 0, 1.26), pearl, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Beacon", 0.16, 0.16, 0.26, (0, 0, 1.54), aqua, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Roof", 0.22, 0.02, 0.24, (0, 0, 1.78), coral, col, g_lamp)

        # Hero: Glowing Mini Reef Aquarium Tank!
        sty.add_bevel_box("FurnHero_Stand", (1.28, 0.66, 0.52), (0, 0, 0.26), drift, col, g_hero, bevel=0.03)
        sty.add_bevel_box("FurnHero_Tank", (1.22, 0.60, 0.82), (0, 0, 0.92), aqua, col, g_hero, bevel=0.025)
        sty.add_bevel_box("FurnHero_Cap", (1.30, 0.68, 0.10), (0, 0, 1.36), brass, col, g_hero, bevel=0.02)
        add_sph("FurnHero_Coral1", 0.18, (-0.28, 0, 0.72), coral, col, g_hero, scale=(0.8, 0.8, 1.4))
        add_sph("FurnHero_Coral2", 0.14, (0.28, 0, 0.68), pearl, col, g_hero, scale=(1.2, 0.8, 0.8))

    # =========================================================================
    # 11. HONEY PANDA — HONEYCOMB BAKERY LOFT (Pastry Counter, Honeycomb Rack, Brick Baker's Oven!)
    # =========================================================================
    elif slug == "honey_panda":
        caramel = paint("BakCar", "painted_wood", (0.72, 0.46, 0.20), 0.66)
        honey = paint("BakHon", "painted_stucco", (0.96, 0.74, 0.20), 0.44)
        plum = paint("BakPlum", "painted_stucco", (0.52, 0.22, 0.34), 0.78)
        cream = paint("BakCrm", "painted_stucco", (0.98, 0.93, 0.82), 0.76)
        brick = paint("BakBrk", "painted_terracotta", (0.78, 0.36, 0.26), 0.80)
        glow = paint("BakGlow", "painted_stucco", (1.0, 0.76, 0.24), 0.3, emission=(1.0, 0.68, 0.18), emission_strength=1.9)

        # Seat: Tufted Berry-Plum Bakery Booth Bench!
        sty.add_bevel_box("FurnSeat_Base", (1.36, 0.88, 0.44), (0, 0, 0.22), caramel, col, g_seat, bevel=0.04)
        sty.add_bevel_box("FurnSeat_Cush", (1.28, 0.78, 0.18), (0, -0.02, 0.48), honey, col, g_seat, bevel=0.05)
        sty.add_bevel_box("FurnSeat_Back", (1.32, 0.24, 0.92), (0, 0.36, 0.86), plum, col, g_seat, bevel=0.06)

        # Table: Striped Pastel Patisserie Display Table (top Z=0.92)
        sty.add_bevel_box("FurnTable_Body", (2.46, 1.66, 0.78), (0, 0, 0.39), cream, col, g_table, bevel=0.04)
        sty.add_bevel_box("FurnTable_Top", (2.56, 1.76, 0.14), (0, 0, 0.85), caramel, col, g_table, bevel=0.03)
        sty.add_bevel_box("FurnTable_Stripe", (2.48, 1.68, 0.16), (0, 0, 0.42), plum, col, g_table, bevel=0.015)

        # Wardrobe: Cream & Berry Bakery Hutch
        sty.add_bevel_box("FurnWardrobe_Body", (1.38, 0.74, 1.90), (0, 0, 0.95), cream, col, g_ward, bevel=0.035)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.54, 0.06, 1.44), (sx, -0.37, 0.96), honey, col, g_ward, bevel=0.02)
        sty.add_bevel_box("FurnWardrobe_Awning", (1.46, 0.86, 0.18), (0, -0.06, 1.96), plum, col, g_ward, bevel=0.03)

        # Bookshelf: Sculpted Hexagonal Honeycomb Pantry Rack!
        for hi, (hx_o, hz_o) in enumerate(((-0.48, 0.46), (0.48, 0.46), (0.0, 0.86), (-0.48, 1.26), (0.48, 1.26), (0.0, 1.66))):
            add_hex(f"FurnBookshelf_Hex_{hi}", 0.36, 0.44, (hx_o, 0, hz_o), honey, col, g_book, rot=(math.pi / 2, 0, 0))
            sty.add_tapered_cyl(f"FurnBookshelf_Jar_{hi}", 0.12, 0.10, 0.22, (hx_o, -0.06, hz_o - 0.06), caramel if hi % 2 == 0 else plum, col, g_book)

        # Lamp: Golden Honey-Pot Standing Lamp
        sty.add_tapered_cyl("FurnLamp_Pot", 0.28, 0.24, 0.42, (0, 0, 0.21), honey, col, g_lamp)
        sty.add_tapered_cyl("FurnLamp_Stem", 0.05, 0.05, 1.15, (0, 0, 0.92), caramel, col, g_lamp)
        add_sph("FurnLamp_Glob", 0.26, (0, 0, 1.56), glow, col, g_lamp)

        # Hero: Cozy Brick Baker's Oven & Honey Barrel!
        sty.add_bevel_box("FurnHero_OvenBase", (1.15, 0.86, 0.72), (0, 0, 0.36), brick, col, g_hero, bevel=0.04)
        add_sph("FurnHero_Dome", 0.56, (0, 0, 0.92), brick, col, g_hero, scale=(1.05, 0.85, 0.95))
        sty.add_tapered_cyl("FurnHero_Fire", 0.24, 0.24, 0.16, (0, -0.42, 0.88), glow, col, g_hero, rot=(math.pi / 2, 0, 0))
        sty.add_tapered_cyl("FurnHero_Chim", 0.16, 0.14, 0.65, (0, 0, 1.62), caramel, col, g_hero)

    # =========================================================================
    # 12. ANCIENT GRIFFIN — ANCIENT RUNE STUDY (Wingback Chair, Rune Table, Brass Orrery!)
    # =========================================================================
    else:
        sand = paint("RnSand", "painted_rock", (0.82, 0.74, 0.58), 0.78)
        teal = paint("RnTeal", "painted_stucco", (0.16, 0.44, 0.48), 0.76)
        bronze = paint("RnBrz", "painted_wood", (0.78, 0.58, 0.24), 0.30, 0.76)
        leather = paint("RnLth", "painted_stucco", (0.48, 0.28, 0.18), 0.72)
        rune = paint("RnGlow", "painted_stucco", (0.24, 0.92, 0.90), 0.22, emission=(0.22, 0.92, 0.90), emission_strength=2.0)

        # Seat: Ornate Scholar's Wingback Leather Chair!
        sty.add_bevel_box("FurnSeat_Base", (1.18, 0.96, 0.36), (0, 0, 0.30), leather, col, g_seat, bevel=0.06)
        sty.add_bevel_box("FurnSeat_Back", (1.06, 0.24, 1.24), (0, 0.38, 0.92), leather, col, g_seat, bevel=0.06)
        for sx in (-0.54, 0.54):
            sty.add_bevel_box(f"FurnSeat_Wing_{sx}", (0.18, 0.44, 0.78), (sx, 0.26, 1.06), teal, col, g_seat, bevel=0.04)
            sty.add_bevel_box(f"FurnSeat_Arm_{sx}", (0.20, 0.88, 0.44), (sx, 0.04, 0.52), leather, col, g_seat, bevel=0.05)

        # Table: Carved Sandstone Temple-Pedestal Feast Table w/ Glowing Rune Inlay (top Z=0.92)
        sty.add_bevel_box("FurnTable_Top", (2.50, 1.72, 0.16), (0, 0, 0.84), sand, col, g_table, bevel=0.03)
        sty.add_bevel_box("FurnTable_Rune", (2.34, 0.58, 0.025), (0, 0, 0.925), teal, col, g_table, bevel=0.008)
        for sx in (-0.78, 0.78):
            sty.add_tapered_cyl(f"FurnTable_Col_{sx}", 0.24, 0.20, 0.76, (sx, 0, 0.38), sand, col, g_table, segs=12)
            add_tor(f"FurnTable_Ring_{sx}", 0.24, 0.04, (sx, 0, 0.42), rune, col, g_table)

        # Wardrobe: Sandstone & Bronze Scroll Vault Cabinet
        sty.add_bevel_box("FurnWardrobe_Body", (1.38, 0.74, 1.90), (0, 0, 0.95), sand, col, g_ward, bevel=0.03)
        for sx in (-0.32, 0.32):
            sty.add_bevel_box(f"FurnWardrobe_Dr_{sx}", (0.54, 0.06, 1.48), (sx, -0.37, 0.96), teal, col, g_ward, bevel=0.02)
        add_tor("FurnWardrobe_Sigil", 0.24, 0.04, (0, -0.41, 1.38), rune, col, g_ward, rot=(math.pi / 2, 0, 0))

        # Bookshelf: Tall Temple-Column Ancient Tome Library
        for sx in (-0.68, 0.68):
            sty.add_tapered_cyl(f"FurnBookshelf_Col_{sx}", 0.12, 0.10, 1.80, (sx, 0, 0.90), sand, col, g_book, segs=12)
        for sz in (0.14, 0.68, 1.22, 1.76):
            sty.add_bevel_box(f"FurnBookshelf_Sh_{sz}", (1.46, 0.50, 0.08), (0, 0, sz), bronze, col, g_book, bevel=0.015)
        build_bookshelf_rows(g_book, [teal, leather, bronze, sand], col, 1.18, (0.20, 0.74, 1.28))

        # Lamp: Levitating Glowing Turquoise Rune Obelisk Lamp
        sty.add_bevel_box("FurnLamp_Ped", (0.36, 0.36, 0.42), (0, 0, 0.21), sand, col, g_lamp, bevel=0.03)
        sty.add_tapered_cyl("FurnLamp_Ob", 0.18, 0.03, 1.24, (0, 0, 1.18), rune, col, g_lamp, segs=4)

        # Hero: Rotating Ancient Brass & Turquoise Rune Orrery Pedestal!
        sty.add_tapered_cyl("FurnHero_Ped", 0.36, 0.28, 0.88, (0, 0, 0.44), sand, col, g_hero, segs=12)
        add_tor("FurnHero_Ring1", 0.46, 0.04, (0, 0, 1.36), bronze, col, g_hero, rot=(0.45, 0.25, 0))
        add_tor("FurnHero_Ring2", 0.34, 0.035, (0, 0, 1.36), bronze, col, g_hero, rot=(-0.55, 0.35, 0))
        add_sph("FurnHero_Core", 0.18, (0, 0, 1.36), rune, col, g_hero)

    # Export GLB
    glb_path = os.path.join(EXPORT_DIR, f"{aid}.glb")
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
    return round(os.path.getsize(glb_path) / 1024, 1)


def render_furnished_qc(room_glb, furn_glb, out_png):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(EXPORT_DIR, room_glb))
    bpy.ops.import_scene.gltf(filepath=os.path.join(EXPORT_DIR, furn_glb))

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 580
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.22

    world = bpy.data.worlds.new("W")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.88, 0.92, 0.97, 1)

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
    cd.lens = 27
    co = bpy.data.objects.new("C", cd)
    bpy.context.collection.objects.link(co)
    co.location = Vector((0.0, -10.8, 5.5))
    co.rotation_euler = (Vector((0.0, 0.5, 1.15)) - co.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co

    out_p = os.path.join(PREVIEW_DIR, out_png)
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    print(f"[QC UNIQUE FURN] {out_p}")


ALL_SLUGS = [
    "easter_bunny",
    "mythical_unicorn",
    "dragon_lava",
    "diamond_fox",
    "galaxy_cat",
    "cloud_pup",
    "elf_fawn",
    "yeti_snow",
    "moss_bear",
    "ocean_otter",
    "honey_panda",
    "ancient_griffin",
]


def main():
    for idx, slug in enumerate(ALL_SLUGS, 1):
        kb = build_species_furnishing_set(slug)
        print(f"[{idx}/12] PIKU_HOME_FURN_{slug.upper()}_V01.glb ({kb} KB)")
    # Visually QC 4 radically distinct furnished homes!
    for room_g, furn_g, png in (
        ("PIKU_HOME_STARLIGHT_PALACE_V01.glb", "PIKU_HOME_FURN_MYTHICAL_UNICORN_V01.glb", "qc_furn_palace.png"),
        ("PIKU_HOME_CORAL_COVE_V01.glb", "PIKU_HOME_FURN_OCEAN_OTTER_V01.glb", "qc_furn_coral.png"),
        ("PIKU_HOME_MIDNIGHT_OBSERVATORY_V01.glb", "PIKU_HOME_FURN_GALAXY_CAT_V01.glb", "qc_furn_observatory.png"),
        ("PIKU_HOME_TOADSTOOL_DEN_V01.glb", "PIKU_HOME_FURN_MOSS_BEAR_V01.glb", "qc_furn_toadstool.png"),
    ):
        render_furnished_qc(room_g, furn_g, png)
    print("=== ALL 12 UNIQUE SPECIES FURNISHING SETS BUILT ===")


if __name__ == "__main__":
    main()
