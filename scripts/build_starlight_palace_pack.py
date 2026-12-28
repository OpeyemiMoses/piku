import bpy
import bmesh
import json
import math
import os
import sys
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib

BASE_DIR = home_lib.BASE_DIR
EXPORTS_DIR = home_lib.EXPORTS_DIR
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews", "starlight_palace")
os.makedirs(PREVIEWS_DIR, exist_ok=True)


def make_marble_star_floor_tex(name="piku_palace_marble_floor_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    # Warm pearlescent ivory marble tiles with delicate lavender-gold veins & subtle diamond tile seams
    vein = 0.025 * np.sin(x * 16.0 + y * 12.0 + 1.8 * np.sin(y * 24.0)) + 0.015 * np.cos(x * 34.0 - y * 28.0)
    gx = (x * 4.0) % 1.0
    gy = (y * 4.0) % 1.0
    seam = (gx < 0.022) | (gx > 0.978) | (gy < 0.022) | (gy > 0.978)
    tile_id = (np.floor(x * 4.0) + np.floor(y * 4.0)) % 2
    alt = np.where(tile_id > 0.5, 0.97, 1.0)

    r = (0.91 + vein) * alt
    g = (0.88 + vein * 0.9) * alt
    b = (0.94 + vein * 1.1) * alt

    # Brushed rose-gold grout seams
    r = np.where(seam, 0.80, r)
    g = np.where(seam, 0.65, g)
    b = np.where(seam, 0.56, b)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(name, rgba)


def make_palace_wall_tex(name="piku_palace_wall_lavender_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    stripe = 0.018 * np.sin(x * math.pi * 24.0)
    grad = 0.05 * (1.0 - y)
    r = 0.91 - grad * 0.35 + stripe
    g = 0.86 - grad * 0.45 + stripe
    b = 0.95 - grad * 0.25 + stripe
    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(name, rgba)


def make_starlight_rug_tex(name="piku_starlight_rug_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    weave = 0.025 * np.sin(ang * 48.0 + rad * 40.0) + 0.015 * np.cos(rad * 140.0)

    # Ivory-pearl center -> soft amethyst -> brushed rose-gold -> ivory -> royal plum starry rim
    r = np.full_like(rad, 0.94)
    g = np.full_like(rad, 0.90)
    b = np.full_like(rad, 0.95)

    bands = [
        (0.24, 0.40, (0.64, 0.52, 0.82)),  # soft lavender-amethyst
        (0.40, 0.51, (0.88, 0.68, 0.52)),  # brushed rose-gold
        (0.51, 0.64, (0.95, 0.92, 0.96)),  # pearl ivory
        (0.64, 0.80, (0.42, 0.22, 0.56)),  # royal amethyst plum
        (0.80, 1.15, (0.28, 0.14, 0.42)),  # deep midnight plum border
    ]
    for r0, r1, (cr, cg, cb) in bands:
        m = (rad >= r0) & (rad < r1)
        r = np.where(m, cr, r)
        g = np.where(m, cg, g)
        b = np.where(m, cb, b)

    # Golden twinkling stars dotted around the royal plum ring
    star = (rad > 0.69) & (rad < 0.75) & (np.sin(ang * 16.0) > 0.68)
    r = np.where(star, 0.96, r + weave)
    g = np.where(star, 0.82, g + weave)
    b = np.where(star, 0.48, b + weave)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(name, rgba)


def make_nebula_art_tex(name="piku_palace_nebula_art_256", size=256):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    # Twilight indigo-violet sky with golden crescent moon & stardust
    r = 0.22 + 0.14 * (1.0 - y)
    g = 0.16 + 0.10 * (1.0 - y)
    b = 0.44 + 0.16 * (1.0 - y)

    moon_outer = ((dx - 0.05) ** 2 + (dy - 0.10) ** 2) < 0.14
    moon_cut = ((dx - 0.20) ** 2 + (dy - 0.16) ** 2) < 0.12
    crescent = moon_outer & (~moon_cut)
    r = np.where(crescent, 0.96, r)
    g = np.where(crescent, 0.82, g)
    b = np.where(crescent, 0.44, b)

    for sx, sy, sr in ((-0.45, 0.42, 0.03), (0.48, -0.25, 0.028), (-0.32, -0.38, 0.025), (0.36, 0.46, 0.024)):
        st = ((dx - sx) ** 2 + (dy - sy) ** 2) < (sr * sr)
        r = np.where(st, 1.0, r)
        g = np.where(st, 0.94, g)
        b = np.where(st, 0.72, b)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return home_lib.save_rgba_image(name, rgba)


def build_starlight_palace_room():
    home_lib.clear_scene()
    asset_id = "PIKU_HOME_STARLIGHT_PALACE_V01"
    col, root = home_lib.create_asset_root(asset_id)

    floor_img, _ = make_marble_star_floor_tex()
    wall_img, _ = make_palace_wall_tex()
    art_img, _ = make_nebula_art_tex()

    m_floor = home_lib.make_mat_tex("Palace_IvoryMarbleFloor", floor_img, roughness=0.45)
    m_wall = home_lib.make_mat_tex("Palace_LavenderPlaster", wall_img, roughness=0.84)
    m_wainscot = home_lib.make_mat_solid("Palace_RoyalPlumWainscot", (0.34, 0.18, 0.46), roughness=0.76)
    m_rosegold = home_lib.make_mat_solid("Palace_RoseGold", (0.86, 0.62, 0.46), roughness=0.28, metallic=0.78)
    m_ivory = home_lib.make_mat_solid("Palace_PearlColumn", (0.93, 0.90, 0.94), roughness=0.58)
    m_drape = home_lib.make_mat_solid("Palace_AmethystVelvet", (0.44, 0.20, 0.56), roughness=0.86)
    m_night = home_lib.make_mat_solid("Palace_TwilightSky", (0.20, 0.16, 0.44), roughness=0.85, emission=(0.24, 0.20, 0.54), emission_strength=0.72)
    m_moon = home_lib.make_mat_solid("Palace_CrescentMoon", (0.98, 0.86, 0.48), roughness=0.3, emission=(0.98, 0.86, 0.48), emission_strength=1.4)
    m_crystal = home_lib.make_mat_solid("Palace_GlowingCrystal", (0.50, 0.86, 0.96), roughness=0.18, emission=(0.45, 0.82, 0.96), emission_strength=1.1)
    m_art = home_lib.make_mat_tex("Palace_NebulaArt", art_img, roughness=0.74)

    # Ivory marble floor (4.2m x 4.2m, top at Z=0)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.09))
    fl = bpy.context.active_object
    fl.name = "Palace_Floor"
    fl.scale = (4.2, 4.2, 0.18)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(fl, width=0.04, segments=4)
    home_lib.auto_uv_box(fl, scale=0.45)
    fl.data.materials.append(m_floor)
    home_lib.link_to_col(fl, col, root)

    # Cutaway L-walls
    wall_h = 2.50
    wall_t = 0.18
    for wname, loc, scl in (
        ("Palace_Wall_Back", (0.0, 1.98, wall_h / 2.0), (4.16, wall_t, wall_h)),
        ("Palace_Wall_Left", (-1.98, 0.0, wall_h / 2.0), (wall_t, 4.16, wall_h)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        w = bpy.context.active_object
        w.name = wname
        w.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(w, width=0.03, segments=3)
        home_lib.auto_uv_box(w, scale=0.35)
        w.data.materials.append(m_wall)
        home_lib.link_to_col(w, col, root)

    # Royal Plum wainscotting & brushed Rose-Gold palace trim
    for wname, loc, scl, mat in (
        ("Palace_Wainscot_Back", (0.0, 1.875, 0.38), (3.92, 0.04, 0.72), m_wainscot),
        ("Palace_Wainscot_Left", (-1.875, 0.0, 0.38), (0.04, 3.92, 0.72), m_wainscot),
        ("Palace_Rail_Back", (0.0, 1.86, 0.75), (3.98, 0.07, 0.055), m_rosegold),
        ("Palace_Rail_Left", (-1.86, 0.0, 0.75), (0.07, 3.98, 0.055), m_rosegold),
        ("Palace_Base_Back", (0.0, 1.86, 0.055), (3.98, 0.07, 0.11), m_rosegold),
        ("Palace_Base_Left", (-1.86, 0.0, 0.055), (0.07, 3.98, 0.11), m_rosegold),
        ("Palace_Crown_Back", (0.0, 1.88, wall_h - 0.04), (4.18, 0.12, 0.09), m_rosegold),
        ("Palace_Crown_Left", (-1.88, 0.0, wall_h - 0.04), (0.12, 4.18, 0.09), m_rosegold),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        t = bpy.context.active_object
        t.name = wname
        t.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(t, width=0.012, segments=2)
        t.data.materials.append(mat)
        home_lib.link_to_col(t, col, root)

    # Corner Royal Fluted Pearl Column with Rose-Gold capital & plinth
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.14, depth=wall_h - 0.12, location=(-1.80, 1.80, wall_h / 2.0))
    col_m = bpy.context.active_object
    col_m.name = "Palace_CornerColumn"
    bpy.ops.object.shade_smooth()
    col_m.data.materials.append(m_ivory)
    home_lib.link_to_col(col_m, col, root)
    for cz, nm in ((0.14, "ColumnBase"), (wall_h - 0.14, "ColumnCapital")):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.155, minor_radius=0.036, location=(-1.80, 1.80, cz))
        cap = bpy.context.active_object
        cap.name = nm
        bpy.ops.object.shade_smooth()
        cap.data.materials.append(m_rosegold)
        home_lib.link_to_col(cap, col, root)

    # Tall Starlight Arch Window on Back Wall (twilight starry sky + glowing crescent moon!)
    wx, wy, wz = -0.42, 1.86, 1.46
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, wy, wz - 0.12))
    pb = bpy.context.active_object
    pb.name = "StarWindow_Lower"
    pb.scale = (1.02, 0.03, 0.74)
    bpy.ops.object.transform_apply(scale=True)
    pb.data.materials.append(m_night)
    home_lib.link_to_col(pb, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.51, depth=0.03, location=(wx, wy, wz + 0.25), rotation=(math.pi / 2, 0, 0))
    pt = bpy.context.active_object
    pt.name = "StarWindow_Arch"
    pt.data.materials.append(m_night)
    home_lib.link_to_col(pt, col, root)

    # Glowing Golden Moon & twinkling stars inside the window!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.11, location=(wx + 0.16, wy - 0.02, wz + 0.34))
    mn = bpy.context.active_object
    mn.name = "WindowMoon"
    mn.scale = (1.0, 0.25, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    mn.data.materials.append(m_moon)
    home_lib.link_to_col(mn, col, root)
    for si, (sx, sz) in enumerate(((-0.22, 0.38), (-0.12, 0.16), (0.28, 0.12), (-0.28, -0.04))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.024, location=(wx + sx, wy - 0.02, wz + sz))
        st = bpy.context.active_object
        st.name = f"WindowStar_{si}"
        bpy.ops.object.shade_smooth()
        st.data.materials.append(m_moon)
        home_lib.link_to_col(st, col, root)

    # Clean upper-semicircle Rose-Gold Arch Frame
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.54, minor_radius=0.052, major_segments=36, minor_segments=12,
        location=(wx, wy - 0.02, wz + 0.25), rotation=(math.pi / 2, 0, 0),
    )
    arch = bpy.context.active_object
    arch.name = "Palace_WindowArch"
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(arch.data)
    mw = arch.matrix_world.copy()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < wz + 0.24], context="VERTS")
    bm.to_mesh(arch.data)
    bm.free()
    arch.data.update()
    bpy.ops.object.shade_smooth()
    arch.data.materials.append(m_rosegold)
    home_lib.link_to_col(arch, col, root)

    for fname, loc, scl in (
        ("PalaceWin_L", (wx - 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("PalaceWin_R", (wx + 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("PalaceWin_Sill", (wx, wy - 0.07, wz - 0.52), (1.36, 0.22, 0.085)),
        ("PalaceWin_MulV", (wx, wy - 0.03, wz + 0.12), (0.044, 0.044, 1.24)),
        ("PalaceWin_MulH", (wx, wy - 0.03, wz + 0.12), (1.06, 0.044, 0.044)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        wf = bpy.context.active_object
        wf.name = fname
        wf.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        home_lib.add_bevel_smooth(wf, width=0.012, segments=2)
        wf.data.materials.append(m_rosegold)
        home_lib.link_to_col(wf, col, root)

    # Royal Amethyst Velvet Drapes & Rose-Gold Rod
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.022, depth=1.64, location=(wx, wy - 0.13, wz + 0.85), rotation=(0, math.pi / 2, 0))
    rod = bpy.context.active_object
    rod.name = "Palace_CurtainRod"
    bpy.ops.object.shade_smooth()
    rod.data.materials.append(m_rosegold)
    home_lib.link_to_col(rod, col, root)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.048, location=(wx + side * 0.84, wy - 0.13, wz + 0.85))
        fin = bpy.context.active_object
        fin.name = f"Palace_Finial_{side}"
        bpy.ops.object.shade_smooth()
        fin.data.materials.append(m_rosegold)
        home_lib.link_to_col(fin, col, root)

        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.145, depth=1.38, location=(wx + side * 0.67, wy - 0.11, wz + 0.16))
        cur = bpy.context.active_object
        cur.name = f"Palace_Drape_{side}"
        cur.scale = (1.0, 0.45, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        for v in cur.data.vertices:
            pinch = 1.0 - 0.38 * math.exp(-((v.co.z + 0.12) / 0.28) ** 2)
            v.co.x *= pinch
            v.co.y += 0.022 * math.sin(v.co.x * 28.0)
        cur.data.update()
        bpy.ops.object.shade_smooth()
        cur.data.materials.append(m_drape)
        home_lib.link_to_col(cur, col, root)

        bpy.ops.mesh.primitive_torus_add(major_radius=0.105, minor_radius=0.018, location=(wx + side * 0.67, wy - 0.11, wz + 0.04))
        tb = bpy.context.active_object
        tb.name = f"Palace_TieBack_{side}"
        tb.scale = (1.0, 0.55, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        tb.data.materials.append(m_rosegold)
        home_lib.link_to_col(tb, col, root)

    # Rose-Gold Crystal Display Shelf + Glowing Turquoise Crystal Cluster on right back wall
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.10, 1.76, 1.42))
    sh = bpy.context.active_object
    sh.name = "Palace_CrystalShelf"
    sh.scale = (1.02, 0.24, 0.062)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(sh, width=0.014, segments=3)
    sh.data.materials.append(m_rosegold)
    home_lib.link_to_col(sh, col, root)

    for ci, (cx, ch, tilt) in enumerate(((0.85, 0.24, 0.0), (0.94, 0.17, -0.22), (0.78, 0.15, 0.24))):
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.045, radius2=0.008, depth=ch, location=(cx, 1.76, 1.45 + ch / 2.0), rotation=(0.0, tilt, 0.3))
        cr = bpy.context.active_object
        cr.name = f"ShelfCrystal_{ci}"
        cr.data.materials.append(m_crystal)
        home_lib.link_to_col(cr, col, root)

    # Rose-Gold Oval Celestial Nebula Portrait on Left Wall
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.34, depth=0.045, location=(-1.855, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    fr = bpy.context.active_object
    fr.name = "Palace_ArtFrame"
    fr.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    fr.data.materials.append(m_rosegold)
    home_lib.link_to_col(fr, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.28, depth=0.052, location=(-1.845, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    cv = bpy.context.active_object
    cv.name = "Palace_ArtCanvas"
    cv.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.select_all(action="DESELECT")
    cv.select_set(True)
    bpy.context.view_layer.objects.active = cv
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    me = cv.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (v.y / 0.56 + 0.5, v.z / 0.68 + 0.5)
    bpy.ops.object.shade_smooth()
    cv.data.materials.append(m_art)
    home_lib.link_to_col(cv, col, root)

    return home_lib.finalize_and_export(
        asset_id, "Starlight Palace Chamber", "HOME_ENVIRONMENT", col, root,
        cam_loc=(3.4, -3.5, 2.55), target_z=0.95,
        intended_use="Royal Baby Alicorn's bespoke 2.5D Starlight Palace bedroom with ivory marble tiles, rose-gold trim, twilight crescent-moon arch window, and glowing crystal shelf.",
    )


def build_royal_pet_bed():
    home_lib.clear_scene()
    asset_id = "PIKU_FURN_ROYAL_PET_BED_V01"
    col, root = home_lib.create_asset_root(asset_id)

    m_plum = home_lib.make_mat_solid("RoyalBed_PlumVelvet", (0.36, 0.14, 0.44), roughness=0.84)
    m_ivory = home_lib.make_mat_solid("RoyalBed_PearlSilk", (0.94, 0.90, 0.95), roughness=0.82)
    m_rosegold = home_lib.make_mat_solid("RoyalBed_RoseGold", (0.88, 0.64, 0.46), roughness=0.34, metallic=0.68)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.38, minor_radius=0.145, major_segments=48, minor_segments=20, location=(0.0, 0.0, 0.14))
    rim = bpy.context.active_object
    rim.name = "RoyalBed_BolsterRim"
    rim.scale = (1.22, 0.95, 0.92)
    bpy.ops.object.transform_apply(scale=True)
    for v in rim.data.vertices:
        if v.co.y < -0.15 and v.co.z > 0.08:
            dip = max(0.0, 1.0 - (abs(v.co.x) / 0.24) ** 2)
            v.co.z -= 0.085 * dip
        ang = math.atan2(v.co.y, v.co.x)
        v.co.x *= 1.0 + 0.022 * math.sin(ang * 12.0)
        v.co.y *= 1.0 + 0.022 * math.sin(ang * 12.0)
        v.co.z = max(0.0, v.co.z)
    rim.data.update()
    bpy.ops.object.shade_smooth()
    rim.data.materials.append(m_plum)
    home_lib.link_to_col(rim, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=0.40, location=(0.0, 0.0, 0.09))
    pil = bpy.context.active_object
    pil.name = "RoyalBed_SilkCushion"
    pil.scale = (1.12, 0.85, 0.26)
    bpy.ops.object.transform_apply(scale=True)
    for v in pil.data.vertices:
        v.co.z = max(0.01, v.co.z)
    pil.data.update()
    bpy.ops.object.shade_smooth()
    pil.data.materials.append(m_ivory)
    home_lib.link_to_col(pil, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.14, location=(-0.18, 0.14, 0.20), rotation=(0.35, 0.22, 0.4))
    tp = bpy.context.active_object
    tp.name = "RoyalBed_AmethystPillow"
    tp.scale = (1.25, 0.88, 0.45)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    tp.data.materials.append(home_lib.make_mat_solid("RoyalBed_PillowMat", (0.64, 0.44, 0.84), roughness=0.82))
    home_lib.link_to_col(tp, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.49, minor_radius=0.018, major_segments=48, minor_segments=10, location=(0.0, 0.0, 0.022))
    pip = bpy.context.active_object
    pip.name = "RoyalBed_RoseGoldPiping"
    pip.scale = (1.15, 0.90, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    pip.data.materials.append(m_rosegold)
    home_lib.link_to_col(pip, col, root)

    return home_lib.finalize_and_export(
        asset_id, "Royal Starlight Pet Bed", "FURNITURE", col, root,
        cam_loc=(1.1, -1.25, 0.85), target_z=0.14,
        intended_use="Royal Baby Alicorn's plum-velvet and pearl-silk starlight pet bed.",
    )


def build_starlight_rug():
    home_lib.clear_scene()
    asset_id = "PIKU_FURN_STARLIGHT_RUG_V01"
    col, root = home_lib.create_asset_root(asset_id)

    rug_img, _ = make_starlight_rug_tex()
    m_rug = home_lib.make_mat_tex("StarlightRug_Velvet", rug_img, roughness=0.88)
    m_tassel = home_lib.make_mat_solid("StarlightRug_RoseGoldFringe", (0.88, 0.68, 0.50), roughness=0.52, metallic=0.35)

    rad = 0.88
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=rad, depth=0.026, location=(0, 0, 0.013))
    rug = bpy.context.active_object
    rug.name = "StarlightRug_Body"
    home_lib.add_bevel_smooth(rug, width=0.009, segments=3)
    home_lib.auto_uv_planar_top(rug, rad)
    rug.data.materials.append(m_rug)
    home_lib.link_to_col(rug, col, root)

    for i in range(28):
        a = (i / 28.0) * math.pi * 2.0
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.022, location=(math.cos(a) * (rad + 0.032), math.sin(a) * (rad + 0.032), 0.012))
        tuft = bpy.context.active_object
        tuft.name = f"StarlightFringe_{i:02d}"
        tuft.scale = (1.6, 0.75, 0.55)
        tuft.rotation_euler = (0, 0, a)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        tuft.data.materials.append(m_tassel)
        home_lib.link_to_col(tuft, col, root)

    return home_lib.finalize_and_export(
        asset_id, "Celestial Starlight Rug", "FURNITURE", col, root,
        cam_loc=(1.2, -1.4, 1.35), target_z=0.02,
        intended_use="Royal Baby Alicorn's concentric amethyst, ivory, and rose-gold celestial rug.",
    )


def render_palace_diorama():
    home_lib.clear_scene()
    scene = bpy.context.scene

    placements = [
        ("PIKU_HOME_STARLIGHT_PALACE_V01.glb",            (0.0,   0.0,   0.0), 0.0),
        ("PIKU_FURN_STARLIGHT_RUG_V01.glb",               (0.05, -0.05,  0.0), 0.0),
        ("PIKU_FURN_ROYAL_PET_BED_V01.glb",               (-1.05, 0.92,  0.0), 0.52),
        ("PIKU_FURN_WARM_LAMP_V01.glb",                   (-1.42, 1.48,  0.0), 0.0),
        ("PIKU_FURN_FEED_BOWL_V01.glb",                   (-0.88, -0.62, 0.0), 0.3),
        ("PIKU_OUTFIT_MYTHICAL_UNICORN_ROYAL_FULL_V01.glb", (0.08, 0.02, 0.026), 0.28),
    ]
    for fname, loc, rotz in placements:
        p = os.path.join(EXPORTS_DIR, fname)
        if not os.path.exists(p):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=p)
        for r in [o for o in bpy.data.objects if o not in before and o.parent is None]:
            r.location = Vector(loc)
            r.rotation_euler.z += rotz

    for o in bpy.data.objects:
        if o.type == "ARMATURE" and o.animation_data:
            for tr in o.animation_data.nla_tracks:
                tr.mute = True
            o.animation_data.action = None
            for pb in o.pose.bones:
                pb.location = (0, 0, 0)
                pb.rotation_euler = (0, 0, 0)
                pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    studio_col, _ = home_lib.setup_studio(scene, target_z=0.72, cam_loc=(3.15, -3.25, 2.25), bg_color=(0.90, 0.87, 0.94))
    out_p = os.path.join(PREVIEWS_DIR, "starlight_palace_diorama.png")
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 900
    scene.render.filepath = out_p
    bpy.ops.render.render(write_still=True)
    return out_p


def build_all():
    ms = [
        build_starlight_palace_room(),
        build_royal_pet_bed(),
        build_starlight_rug(),
    ]
    dio = render_palace_diorama()
    return {"count": len(ms), "manifests": ms, "diorama": dio}
