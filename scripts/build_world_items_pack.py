import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib

BASE_DIR = home_lib.BASE_DIR


def finalize_item(aid, name, col, root):
    return home_lib.finalize_and_export(
        aid,
        name,
        "COLLECTIBLE_ITEM",
        col,
        root,
        cam_loc=(0.55, -0.75, 0.45),
        target_z=0.14,
        intended_use=f"Real-time 3D collectible world item: {name}.",
    )


# 1. FACETED DIAMOND
def build_diamond():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_DIAMOND_V01"
    col, root = home_lib.create_asset_root(aid)
    m_dia = home_lib.make_mat_solid(
        "Item_Diamond",
        (0.76, 0.94, 1.0),
        roughness=0.06,
        metallic=0.18,
        emission=(0.45, 0.82, 1.0),
        emission_strength=0.45,
    )
    bm = bmesh.new()
    sides = 10
    r_girdle = 0.17
    r_table = 0.10
    z_bot = 0.0
    z_girdle = 0.19
    z_top = 0.27

    v_bot = bm.verts.new((0, 0, z_bot))
    v_top_c = bm.verts.new((0, 0, z_top))
    girdle = []
    crown = []
    for i in range(sides):
        a = (i / sides) * math.pi * 2.0
        girdle.append(bm.verts.new((math.cos(a) * r_girdle, math.sin(a) * r_girdle, z_girdle)))
        a2 = ((i + 0.5) / sides) * math.pi * 2.0
        crown.append(bm.verts.new((math.cos(a2) * r_table, math.sin(a2) * r_table, z_top)))

    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((v_bot, girdle[ni], girdle[i]))
        bm.faces.new((girdle[i], girdle[ni], crown[i]))
        bm.faces.new((girdle[ni], crown[ni], crown[i]))
        bm.faces.new((v_top_c, crown[i], crown[ni]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("DiamondMesh")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("Diamond", me)
    obj.data.materials.append(m_dia)
    home_lib.link_to_col(obj, col, root)
    return finalize_item(aid, "Brilliant Diamond", col, root)


# 2. FOUNTAIN PEN
def build_fountain_pen():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_FOUNTAIN_PEN_V01"
    col, root = home_lib.create_asset_root(aid)
    m_navy = home_lib.make_mat_solid("Pen_NavyLacquer", (0.08, 0.16, 0.36), roughness=0.20, metallic=0.15)
    m_gold = home_lib.make_mat_solid("Pen_Gold", (0.94, 0.74, 0.24), roughness=0.22, metallic=0.88)
    m_dark = home_lib.make_mat_solid("Pen_Grip", (0.12, 0.12, 0.15), roughness=0.35)

    # Diagonal showcase angle so pen silhouette reads unmistakably!
    tilt = (0.0, math.radians(-52), math.radians(18))
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.028, depth=0.30, location=(0.0, 0.0, 0.16), rotation=tilt)
    barrel = bpy.context.active_object
    barrel.name = "Pen_Barrel"
    bpy.ops.object.shade_smooth()
    barrel.data.materials.append(m_navy)
    home_lib.link_to_col(barrel, col, root)

    # Gold center band + end cap + pocket clip + tapered gold nib
    dir_v = barrel.matrix_world.to_3x3() @ Vector((0, 0, 1))
    up_v = barrel.matrix_world.to_3x3() @ Vector((0, 1, 0))
    c0 = Vector((0.0, 0.0, 0.16))

    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.031, depth=0.025, location=c0 - dir_v * 0.07, rotation=tilt)
    band = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    band.data.materials.append(m_gold)
    home_lib.link_to_col(band, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.028, location=c0 + dir_v * 0.15)
    endc = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    endc.data.materials.append(m_gold)
    home_lib.link_to_col(endc, col, root)

    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.014, radius2=0.026, depth=0.06, location=c0 - dir_v * 0.11, rotation=tilt)
    grip = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    grip.data.materials.append(m_dark)
    home_lib.link_to_col(grip, col, root)

    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.002, radius2=0.016, depth=0.065, location=c0 - dir_v * 0.165, rotation=tilt)
    nib = bpy.context.active_object
    nib.scale = (1.1, 0.45, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    nib.data.materials.append(m_gold)
    home_lib.link_to_col(nib, col, root)

    # Gold pocket clip along barrel
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=c0 + dir_v * 0.06 + up_v * 0.036, rotation=tilt)
    clip = bpy.context.active_object
    clip.scale = (0.012, 0.010, 0.13)
    bpy.ops.object.transform_apply(scale=True)
    clip.data.materials.append(m_gold)
    home_lib.link_to_col(clip, col, root)

    return finalize_item(aid, "Golden Fountain Pen", col, root)


# 3. BRASS COMPASS
def build_compass():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_COMPASS_V01"
    col, root = home_lib.create_asset_root(aid)
    m_brass = home_lib.make_mat_solid("Comp_Brass", (0.88, 0.66, 0.22), roughness=0.28, metallic=0.85)
    m_face = home_lib.make_mat_solid("Comp_Face", (0.97, 0.94, 0.84), roughness=0.45)
    m_red = home_lib.make_mat_solid("Comp_North", (0.88, 0.18, 0.18), roughness=0.35)
    m_dark = home_lib.make_mat_solid("Comp_South", (0.14, 0.16, 0.22), roughness=0.35)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.16, depth=0.07, location=(0, 0, 0.04))
    case = bpy.context.active_object
    home_lib.add_bevel_smooth(case, width=0.012, segments=2)
    case.data.materials.append(m_brass)
    home_lib.link_to_col(case, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.135, depth=0.02, location=(0, 0, 0.072))
    dial = bpy.context.active_object
    dial.data.materials.append(m_face)
    home_lib.link_to_col(dial, col, root)

    # Compass needle (red north + dark south)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.028, radius2=0.002, depth=0.10, location=(0.04, 0.04, 0.09), rotation=(math.pi / 2, 0, -math.pi / 4))
    n_ptr = bpy.context.active_object
    n_ptr.data.materials.append(m_red)
    home_lib.link_to_col(n_ptr, col, root)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.028, radius2=0.002, depth=0.10, location=(-0.04, -0.04, 0.09), rotation=(math.pi / 2, 0, 3 * math.pi / 4))
    s_ptr = bpy.context.active_object
    s_ptr.data.materials.append(m_dark)
    home_lib.link_to_col(s_ptr, col, root)

    # Top pocket watch ring
    bpy.ops.mesh.primitive_torus_add(major_radius=0.042, minor_radius=0.011, major_segments=18, minor_segments=8, location=(0, 0.19, 0.045))
    ring = bpy.context.active_object
    ring.data.materials.append(m_brass)
    home_lib.link_to_col(ring, col, root)
    return finalize_item(aid, "Brass Explorer Compass", col, root)


# 4. RETRO POCKET CAMERA
def build_camera():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_CAMERA_V01"
    col, root = home_lib.create_asset_root(aid)
    m_body = home_lib.make_mat_solid("Cam_Teal", (0.24, 0.68, 0.74), roughness=0.42)
    m_silver = home_lib.make_mat_solid("Cam_Silver", (0.86, 0.88, 0.90), roughness=0.22, metallic=0.82)
    m_dark = home_lib.make_mat_solid("Cam_LensRing", (0.12, 0.13, 0.16), roughness=0.30, metallic=0.35)
    m_glass = home_lib.make_mat_solid("Cam_LensGlass", (0.14, 0.34, 0.62), roughness=0.08, metallic=0.20, emission=(0.15, 0.40, 0.72), emission_strength=0.35)
    m_red = home_lib.make_mat_solid("Cam_Shutter", (0.92, 0.26, 0.24), roughness=0.35)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.12))
    body = bpy.context.active_object
    body.scale = (0.30, 0.14, 0.20)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(body, width=0.025, segments=3)
    body.data.materials.append(m_body)
    home_lib.link_to_col(body, col, root)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.21))
    top = bpy.context.active_object
    top.scale = (0.29, 0.135, 0.045)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(top, width=0.012, segments=2)
    top.data.materials.append(m_silver)
    home_lib.link_to_col(top, col, root)

    # Lens barrel + glass
    bpy.ops.mesh.primitive_cylinder_add(vertices=22, radius=0.075, depth=0.09, location=(0.01, -0.09, 0.115), rotation=(math.pi / 2, 0, 0))
    lens = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    lens.data.materials.append(m_dark)
    home_lib.link_to_col(lens, col, root)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.056, depth=0.02, location=(0.01, -0.132, 0.115), rotation=(math.pi / 2, 0, 0))
    gl = bpy.context.active_object
    gl.data.materials.append(m_glass)
    home_lib.link_to_col(gl, col, root)

    # Red shutter button + flash window
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.022, depth=0.025, location=(-0.09, 0, 0.24))
    sh = bpy.context.active_object
    sh.data.materials.append(m_red)
    home_lib.link_to_col(sh, col, root)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.09, -0.072, 0.195))
    fl = bpy.context.active_object
    fl.scale = (0.055, 0.015, 0.032)
    bpy.ops.object.transform_apply(scale=True)
    fl.data.materials.append(m_silver)
    home_lib.link_to_col(fl, col, root)
    return finalize_item(aid, "Retro Pocket Camera", col, root)


# 5. ORNATE GOLD KEY
def build_gold_key():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_GOLD_KEY_V01"
    col, root = home_lib.create_asset_root(aid)
    m_gold = home_lib.make_mat_solid("Key_Gold", (0.96, 0.76, 0.20), roughness=0.22, metallic=0.90)
    m_gem = home_lib.make_mat_solid("Key_Ruby", (0.90, 0.18, 0.36), roughness=0.14, emission=(0.8, 0.15, 0.3), emission_strength=0.4)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.085, minor_radius=0.022, major_segments=22, minor_segments=10, location=(0, 0, 0.27), rotation=(math.pi / 2, 0, 0))
    bow = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    bow.data.materials.append(m_gold)
    home_lib.link_to_col(bow, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.032, location=(0, 0, 0.27))
    gm = bpy.context.active_object
    gm.data.materials.append(m_gem)
    home_lib.link_to_col(gm, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.022, depth=0.21, location=(0, 0, 0.105))
    sh = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    sh.data.materials.append(m_gold)
    home_lib.link_to_col(sh, col, root)

    for zt, wt in ((0.035, 0.085), (0.082, 0.062)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wt * 0.5, 0, zt))
        t = bpy.context.active_object
        t.scale = (wt, 0.024, 0.028)
        bpy.ops.object.transform_apply(scale=True)
        t.data.materials.append(m_gold)
        home_lib.link_to_col(t, col, root)
    return finalize_item(aid, "Ornate Gold Key", col, root)


# 6. LEATHER ADVENTURE BOOK
def build_book():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_BOOK_V01"
    col, root = home_lib.create_asset_root(aid)
    m_cov = home_lib.make_mat_solid("Book_CrimsonLeather", (0.64, 0.14, 0.18), roughness=0.62)
    m_pages = home_lib.make_mat_solid("Book_Pages", (0.97, 0.93, 0.82), roughness=0.86)
    m_gold = home_lib.make_mat_solid("Book_GoldClasp", (0.94, 0.74, 0.24), roughness=0.26, metallic=0.85)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.045))
    cov = bpy.context.active_object
    cov.scale = (0.26, 0.34, 0.08)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(cov, width=0.012, segments=2)
    cov.data.materials.append(m_cov)
    home_lib.link_to_col(cov, col, root)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.012, 0, 0.045))
    pg = bpy.context.active_object
    pg.scale = (0.245, 0.315, 0.056)
    bpy.ops.object.transform_apply(scale=True)
    pg.data.materials.append(m_pages)
    home_lib.link_to_col(pg, col, root)

    # Gold emblem star on front cover
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.048, depth=0.012, location=(0, 0, 0.088))
    em = bpy.context.active_object
    em.data.materials.append(m_gold)
    home_lib.link_to_col(em, col, root)
    return finalize_item(aid, "Adventure Journal", col, root)


# 7. CERAMIC COFFEE MUG
def build_mug():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_MUG_V01"
    col, root = home_lib.create_asset_root(aid)
    m_mug = home_lib.make_mat_solid("Mug_CoralCeramic", (0.92, 0.44, 0.36), roughness=0.28)
    m_foam = home_lib.make_mat_solid("Mug_LatteFoam", (0.96, 0.89, 0.76), roughness=0.72)

    bpy.ops.mesh.primitive_cylinder_add(vertices=22, radius=0.115, depth=0.22, location=(0, 0, 0.11))
    cup = bpy.context.active_object
    home_lib.add_bevel_smooth(cup, width=0.015, segments=2)
    cup.data.materials.append(m_mug)
    home_lib.link_to_col(cup, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.098, depth=0.02, location=(0, 0, 0.214))
    fm = bpy.context.active_object
    fm.data.materials.append(m_foam)
    home_lib.link_to_col(fm, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.068, minor_radius=0.018, major_segments=18, minor_segments=8, location=(0.12, 0, 0.115), rotation=(math.pi / 2, 0, 0))
    hdl = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    hdl.data.materials.append(m_mug)
    home_lib.link_to_col(hdl, col, root)
    return finalize_item(aid, "Warm Latte Mug", col, root)


# 8. CRISP RED APPLE
def build_apple():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_APPLE_V01"
    col, root = home_lib.create_asset_root(aid)
    m_red = home_lib.make_mat_solid("Apple_Red", (0.88, 0.14, 0.16), roughness=0.28)
    m_stem = home_lib.make_mat_solid("Apple_Stem", (0.42, 0.24, 0.12), roughness=0.80)
    m_leaf = home_lib.make_mat_solid("Apple_Leaf", (0.24, 0.68, 0.26), roughness=0.58)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.135, location=(0, 0, 0.125))
    ap = bpy.context.active_object
    for v in ap.data.vertices:
        r_xy = math.hypot(v.co.x, v.co.y)
        if v.co.z > 0.04 and r_xy < 0.06:
            v.co.z -= (0.06 - r_xy) * 0.55
        if v.co.z < 0:
            v.co.x *= 0.88
            v.co.y *= 0.88
    ap.data.update()
    bpy.ops.object.shade_smooth()
    ap.data.materials.append(m_red)
    home_lib.link_to_col(ap, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=0.08, location=(0, 0, 0.25), rotation=(0.15, 0.18, 0))
    st = bpy.context.active_object
    st.data.materials.append(m_stem)
    home_lib.link_to_col(st, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.055, location=(0.052, 0, 0.26), rotation=(0.3, -0.5, 0))
    lf = bpy.context.active_object
    lf.scale = (1.3, 0.65, 0.22)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    lf.data.materials.append(m_leaf)
    home_lib.link_to_col(lf, col, root)
    return finalize_item(aid, "Crisp Red Apple", col, root)


# 9. PEARL SEASHELL
def build_seashell():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_SEASHELL_V01"
    col, root = home_lib.create_asset_root(aid)
    m_shell = home_lib.make_mat_solid("Shell_PinkPearl", (0.98, 0.72, 0.76), roughness=0.26)
    m_pearl = home_lib.make_mat_solid("Shell_Pearl", (0.98, 0.96, 0.94), roughness=0.10, emission=(0.9, 0.9, 0.98), emission_strength=0.35)

    for ri in range(7):
        a = -0.85 + ri * (1.70 / 6.0)
        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.045, radius2=0.012, depth=0.24, location=(math.sin(a) * 0.10, math.cos(a) * 0.10, 0.08), rotation=(math.pi / 2 - 0.35, 0, -a))
        rb = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        rb.data.materials.append(m_shell)
        home_lib.link_to_col(rb, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.055, location=(0, 0.05, 0.11))
    pr = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    pr.data.materials.append(m_pearl)
    home_lib.link_to_col(pr, col, root)
    return finalize_item(aid, "Pearl Seashell", col, root)


# 10. MINI BRASS LANTERN
def build_lantern():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_LANTERN_V01"
    col, root = home_lib.create_asset_root(aid)
    m_iron = home_lib.make_mat_solid("Lan_Brass", (0.48, 0.34, 0.16), roughness=0.34, metallic=0.78)
    m_glow = home_lib.make_mat_solid("Lan_Amber", (1.0, 0.80, 0.28), roughness=0.18, emission=(1.0, 0.78, 0.24), emission_strength=1.5)

    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.11, depth=0.04, location=(0, 0, 0.02))
    b = bpy.context.active_object
    b.data.materials.append(m_iron)
    home_lib.link_to_col(b, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.082, depth=0.18, location=(0, 0, 0.13))
    gl = bpy.context.active_object
    gl.data.materials.append(m_glow)
    home_lib.link_to_col(gl, col, root)

    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + math.pi / 4
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=0.19, location=(math.cos(a) * 0.095, math.sin(a) * 0.095, 0.13))
        st = bpy.context.active_object
        st.data.materials.append(m_iron)
        home_lib.link_to_col(st, col, root)

    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.125, radius2=0.03, depth=0.08, location=(0, 0, 0.25))
    cap = bpy.context.active_object
    cap.data.materials.append(m_iron)
    home_lib.link_to_col(cap, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.036, minor_radius=0.009, major_segments=16, minor_segments=7, location=(0, 0, 0.31), rotation=(math.pi / 2, 0, 0))
    rg = bpy.context.active_object
    rg.data.materials.append(m_iron)
    home_lib.link_to_col(rg, col, root)
    return finalize_item(aid, "Brass Trail Lantern", col, root)


# 11. CRYSTAL ELIXIR BOTTLE
def build_potion():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_POTION_V01"
    col, root = home_lib.create_asset_root(aid)
    m_liq = home_lib.make_mat_solid("Pot_Elixir", (0.24, 0.86, 0.94), roughness=0.12, emission=(0.20, 0.82, 0.92), emission_strength=0.65)
    m_cork = home_lib.make_mat_solid("Pot_Cork", (0.70, 0.48, 0.28), roughness=0.88)
    m_gold = home_lib.make_mat_solid("Pot_Ring", (0.94, 0.74, 0.24), roughness=0.25, metallic=0.85)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.125, location=(0, 0, 0.12))
    fl = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    fl.data.materials.append(m_liq)
    home_lib.link_to_col(fl, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.042, depth=0.09, location=(0, 0, 0.255))
    nk = bpy.context.active_object
    nk.data.materials.append(m_liq)
    home_lib.link_to_col(nk, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.048, minor_radius=0.012, major_segments=16, minor_segments=7, location=(0, 0, 0.275))
    rg = bpy.context.active_object
    rg.data.materials.append(m_gold)
    home_lib.link_to_col(rg, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.036, depth=0.055, location=(0, 0, 0.31))
    ck = bpy.context.active_object
    ck.data.materials.append(m_cork)
    home_lib.link_to_col(ck, col, root)
    return finalize_item(aid, "Starlight Elixir Bottle", col, root)


# 12. EMBOSSED GOLD COIN
def build_gold_coin():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_GOLD_COIN_V01"
    col, root = home_lib.create_asset_root(aid)
    m_gold = home_lib.make_mat_solid("Coin_Gold", (0.98, 0.78, 0.18), roughness=0.20, metallic=0.92, emission=(0.55, 0.42, 0.08), emission_strength=0.22)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.145, depth=0.032, location=(0, 0, 0.15), rotation=(math.pi / 2, 0, 0))
    disc = bpy.context.active_object
    home_lib.add_bevel_smooth(disc, width=0.008, segments=2)
    disc.data.materials.append(m_gold)
    home_lib.link_to_col(disc, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.140, minor_radius=0.018, major_segments=28, minor_segments=8, location=(0, 0, 0.15), rotation=(math.pi / 2, 0, 0))
    rim = bpy.context.active_object
    rim.data.materials.append(m_gold)
    home_lib.link_to_col(rim, col, root)

    # Raised star emblem on both faces
    bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.072, depth=0.044, location=(0, 0, 0.15), rotation=(math.pi / 2, 0, 0))
    st = bpy.context.active_object
    st.data.materials.append(m_gold)
    home_lib.link_to_col(st, col, root)
    return finalize_item(aid, "Embossed Gold Coin", col, root)


# 13. LEATHER & GOLD WRISTWATCH
def build_wristwatch():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_WRISTWATCH_V01"
    col, root = home_lib.create_asset_root(aid)
    m_leather = home_lib.make_mat_solid("Watch_Leather", (0.42, 0.22, 0.11), roughness=0.76)
    m_gold = home_lib.make_mat_solid("Watch_Gold", (0.94, 0.74, 0.22), roughness=0.22, metallic=0.88)
    m_face = home_lib.make_mat_solid("Watch_Face", (0.97, 0.96, 0.92), roughness=0.35)
    m_hand = home_lib.make_mat_solid("Watch_Hand", (0.12, 0.14, 0.20), roughness=0.30)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.025))
    strap = bpy.context.active_object
    strap.scale = (0.095, 0.42, 0.028)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(strap, width=0.008, segments=2)
    strap.data.materials.append(m_leather)
    home_lib.link_to_col(strap, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.095, depth=0.052, location=(0, 0, 0.052))
    case = bpy.context.active_object
    home_lib.add_bevel_smooth(case, width=0.008, segments=2)
    case.data.materials.append(m_gold)
    home_lib.link_to_col(case, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=22, radius=0.078, depth=0.014, location=(0, 0, 0.075))
    face = bpy.context.active_object
    face.data.materials.append(m_face)
    home_lib.link_to_col(face, col, root)

    for rotz, ln in ((0.4, 0.058), (-1.1, 0.042)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.sin(rotz) * ln * 0.4, math.cos(rotz) * ln * 0.4, 0.086), rotation=(0, 0, -rotz))
        h = bpy.context.active_object
        h.scale = (0.010, ln, 0.006)
        bpy.ops.object.transform_apply(scale=True)
        h.data.materials.append(m_hand)
        home_lib.link_to_col(h, col, root)
    return finalize_item(aid, "Leather Wristwatch", col, root)


# 14. RETRO SUNGLASSES
def build_sunglasses():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_SUNGLASSES_V01"
    col, root = home_lib.create_asset_root(aid)
    m_frame = home_lib.make_mat_solid("Sun_Tortoise", (0.28, 0.14, 0.08), roughness=0.30)
    m_lens = home_lib.make_mat_solid("Sun_DarkLens", (0.08, 0.10, 0.16), roughness=0.08, metallic=0.35)

    for sx in (-0.095, 0.095):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.068, minor_radius=0.014, major_segments=20, minor_segments=8, location=(sx, -0.06, 0.09), rotation=(math.pi / 2, 0, 0))
        fr = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        fr.data.materials.append(m_frame)
        home_lib.link_to_col(fr, col, root)
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.062, depth=0.012, location=(sx, -0.06, 0.09), rotation=(math.pi / 2, 0, 0))
        ln = bpy.context.active_object
        ln.data.materials.append(m_lens)
        home_lib.link_to_col(ln, col, root)
        # Temple arms
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx * 1.68, 0.07, 0.11))
        arm = bpy.context.active_object
        arm.scale = (0.016, 0.26, 0.022)
        bpy.ops.object.transform_apply(scale=True)
        arm.data.materials.append(m_frame)
        home_lib.link_to_col(arm, col, root)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.06, 0.105))
    br = bpy.context.active_object
    br.scale = (0.065, 0.018, 0.020)
    bpy.ops.object.transform_apply(scale=True)
    br.data.materials.append(m_frame)
    home_lib.link_to_col(br, col, root)
    return finalize_item(aid, "Retro Sunglasses", col, root)


# 15. STUDIO HEADPHONES
def build_headphones():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_HEADPHONES_V01"
    col, root = home_lib.create_asset_root(aid)
    m_shell = home_lib.make_mat_solid("HP_Coral", (0.92, 0.34, 0.44), roughness=0.32)
    m_pad = home_lib.make_mat_solid("HP_Cushion", (0.18, 0.18, 0.22), roughness=0.78)
    m_silver = home_lib.make_mat_solid("HP_Silver", (0.86, 0.88, 0.90), roughness=0.22, metallic=0.84)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.145, minor_radius=0.022, major_segments=28, minor_segments=10, location=(0, 0, 0.17), rotation=(math.pi / 2, 0, 0))
    band = bpy.context.active_object
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(band.data)
    mw = band.matrix_world.copy()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < 0.14], context="VERTS")
    bm.to_mesh(band.data)
    bm.free()
    bpy.ops.object.shade_smooth()
    band.data.materials.append(m_silver)
    home_lib.link_to_col(band, col, root)

    for sx in (-0.145, 0.145):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.068, depth=0.048, location=(sx, 0, 0.11), rotation=(0, math.pi / 2, 0))
        cup = bpy.context.active_object
        home_lib.add_bevel_smooth(cup, width=0.012, segments=2)
        cup.data.materials.append(m_shell)
        home_lib.link_to_col(cup, col, root)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.056, minor_radius=0.020, major_segments=18, minor_segments=8, location=(sx * 0.80, 0, 0.11), rotation=(0, math.pi / 2, 0))
        pad = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        pad.data.materials.append(m_pad)
        home_lib.link_to_col(pad, col, root)
    return finalize_item(aid, "Studio Headphones", col, root)


# 16. WRAPPED GIFT BOX
def build_gift_box():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_GIFT_BOX_V01"
    col, root = home_lib.create_asset_root(aid)
    m_box = home_lib.make_mat_solid("Gift_Mint", (0.34, 0.78, 0.72), roughness=0.58)
    m_rib = home_lib.make_mat_solid("Gift_Ribbon", (0.94, 0.28, 0.42), roughness=0.36)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.12))
    bx = bpy.context.active_object
    bx.scale = (0.24, 0.24, 0.24)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(bx, width=0.014, segments=2)
    bx.data.materials.append(m_box)
    home_lib.link_to_col(bx, col, root)

    for scl in ((0.255, 0.048, 0.255), (0.048, 0.255, 0.255)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.12))
        rb = bpy.context.active_object
        rb.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        rb.data.materials.append(m_rib)
        home_lib.link_to_col(rb, col, root)

    for sx in (-0.055, 0.055):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.046, minor_radius=0.015, major_segments=16, minor_segments=8, location=(sx, 0, 0.27), rotation=(math.pi / 2, 0.35 * (1 if sx > 0 else -1), 0))
        lp = bpy.context.active_object
        lp.data.materials.append(m_rib)
        home_lib.link_to_col(lp, col, root)
    return finalize_item(aid, "Wrapped Gift Box", col, root)


# 17. RUBY GOLD RING
def build_ruby_ring():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_RUBY_RING_V01"
    col, root = home_lib.create_asset_root(aid)
    m_gold = home_lib.make_mat_solid("Ring_Gold", (0.96, 0.78, 0.22), roughness=0.18, metallic=0.92)
    m_ruby = home_lib.make_mat_solid("Ring_Ruby", (0.90, 0.12, 0.28), roughness=0.08, metallic=0.15, emission=(0.75, 0.10, 0.24), emission_strength=0.45)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.11, minor_radius=0.022, major_segments=26, minor_segments=10, location=(0, 0, 0.12), rotation=(math.pi / 2, 0, 0))
    bd = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    bd.data.materials.append(m_gold)
    home_lib.link_to_col(bd, col, root)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.058, location=(0, 0, 0.25))
    rb = bpy.context.active_object
    rb.data.materials.append(m_ruby)
    home_lib.link_to_col(rb, col, root)
    return finalize_item(aid, "Ruby Gold Ring", col, root)


# 18. BRASS POCKET SPYGLASS
def build_telescope():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_TELESCOPE_V01"
    col, root = home_lib.create_asset_root(aid)
    m_brass = home_lib.make_mat_solid("Spy_Brass", (0.90, 0.68, 0.22), roughness=0.25, metallic=0.88)
    m_leather = home_lib.make_mat_solid("Spy_Leather", (0.48, 0.24, 0.12), roughness=0.72)
    m_lens = home_lib.make_mat_solid("Spy_Glass", (0.28, 0.72, 0.94), roughness=0.08, emission=(0.2, 0.6, 0.85), emission_strength=0.35)

    tilt = (0.0, math.radians(-68), math.radians(15))
    for i, (rad, ln, off, mat) in enumerate(((0.055, 0.15, -0.09, m_leather), (0.044, 0.13, 0.03, m_brass), (0.034, 0.12, 0.13, m_brass))):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=rad, depth=ln, location=(off, 0, 0.12 + off * 0.32), rotation=tilt)
        tb = bpy.context.active_object
        bpy.ops.object.shade_smooth()
        tb.data.materials.append(mat)
        home_lib.link_to_col(tb, col, root)
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.048, depth=0.02, location=(-0.16, 0, 0.068), rotation=tilt)
    gl = bpy.context.active_object
    gl.data.materials.append(m_lens)
    home_lib.link_to_col(gl, col, root)
    return finalize_item(aid, "Brass Pocket Spyglass", col, root)


# 19. FLAKY GOLDEN CROISSANT
def build_croissant():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_CROISSANT_V01"
    col, root = home_lib.create_asset_root(aid)
    m_pastry = home_lib.make_mat_solid("Crois_Golden", (0.88, 0.56, 0.22), roughness=0.62)

    for i in range(7):
        t = (i - 3) / 3.0
        a = t * 1.15
        rx = math.sin(a) * 0.16
        ry = math.cos(a) * 0.09 - 0.06
        rad = 0.072 * (1.0 - 0.52 * abs(t))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=rad, location=(rx, ry, 0.07))
        sg = bpy.context.active_object
        sg.scale = (1.15, 0.92, 0.82)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        sg.data.materials.append(m_pastry)
        home_lib.link_to_col(sg, col, root)
    return finalize_item(aid, "Golden Croissant", col, root)


# 20. ARTIST PAINTBRUSH
def build_paintbrush():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_PAINTBRUSH_V01"
    col, root = home_lib.create_asset_root(aid)
    m_wood = home_lib.make_mat_solid("Brush_Wood", (0.76, 0.48, 0.24), roughness=0.58)
    m_silver = home_lib.make_mat_solid("Brush_Ferrule", (0.86, 0.88, 0.90), roughness=0.20, metallic=0.88)
    m_tip = home_lib.make_mat_solid("Brush_Paint", (0.24, 0.62, 0.96), roughness=0.35)

    tilt = (0.0, math.radians(-52), math.radians(18))
    bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=0.012, radius2=0.024, depth=0.26, location=(0.04, 0, 0.17), rotation=tilt)
    hd = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    hd.data.materials.append(m_wood)
    home_lib.link_to_col(hd, col, root)

    dir_v = hd.matrix_world.to_3x3() @ Vector((0, 0, 1))
    c0 = Vector((0.04, 0, 0.17))
    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.025, depth=0.055, location=c0 + dir_v * 0.15, rotation=tilt)
    fr = bpy.context.active_object
    fr.data.materials.append(m_silver)
    home_lib.link_to_col(fr, col, root)

    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.026, radius2=0.004, depth=0.085, location=c0 + dir_v * 0.215, rotation=tilt)
    tp = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    tp.data.materials.append(m_tip)
    home_lib.link_to_col(tp, col, root)
    return finalize_item(aid, "Artist Paintbrush", col, root)


# 21. WAX-SEALED SCROLL
def build_scroll():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_SCROLL_V01"
    col, root = home_lib.create_asset_root(aid)
    m_parch = home_lib.make_mat_solid("Scroll_Parchment", (0.95, 0.89, 0.74), roughness=0.82)
    m_wax = home_lib.make_mat_solid("Scroll_WaxRed", (0.82, 0.16, 0.20), roughness=0.32)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.058, depth=0.34, location=(0, 0, 0.08), rotation=(0, math.pi / 2, 0.35))
    rl = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    rl.data.materials.append(m_parch)
    home_lib.link_to_col(rl, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.060, minor_radius=0.011, major_segments=20, minor_segments=8, location=(0, 0, 0.08), rotation=(0, math.pi / 2, 0.35))
    rb = bpy.context.active_object
    rb.data.materials.append(m_wax)
    home_lib.link_to_col(rb, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.032, depth=0.014, location=(0, -0.056, 0.105), rotation=(math.pi / 2, 0, 0.35))
    sl = bpy.context.active_object
    sl.data.materials.append(m_wax)
    home_lib.link_to_col(sl, col, root)
    return finalize_item(aid, "Wax-Sealed Scroll", col, root)


# 22. GOLDEN POCKET CROWN
def build_mini_crown():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_CROWN_MINI_V01"
    col, root = home_lib.create_asset_root(aid)
    m_gold = home_lib.make_mat_solid("Crown_Gold", (0.96, 0.76, 0.20), roughness=0.22, metallic=0.90)
    m_gem = home_lib.make_mat_solid("Crown_Sapphire", (0.24, 0.54, 0.96), roughness=0.10, emission=(0.2, 0.5, 0.95), emission_strength=0.45)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.125, minor_radius=0.026, major_segments=24, minor_segments=10, location=(0, 0, 0.04))
    bd = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    bd.data.materials.append(m_gold)
    home_lib.link_to_col(bd, col, root)

    for i in range(5):
        a = (i / 5.0) * math.pi * 2.0
        px, py = math.cos(a) * 0.125, math.sin(a) * 0.125
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.045, radius2=0.008, depth=0.13, location=(px, py, 0.115))
        sp = bpy.context.active_object
        sp.data.materials.append(m_gold)
        home_lib.link_to_col(sp, col, root)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.020, location=(px, py, 0.185))
        tip = bpy.context.active_object
        tip.data.materials.append(m_gem if i % 2 == 0 else m_gold)
        home_lib.link_to_col(tip, col, root)
    return finalize_item(aid, "Golden Mini Crown", col, root)


# 23. BRASS HANDBELL
def build_bell():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_BELL_V01"
    col, root = home_lib.create_asset_root(aid)
    m_brass = home_lib.make_mat_solid("Bell_Brass", (0.94, 0.74, 0.22), roughness=0.22, metallic=0.90)
    m_wood = home_lib.make_mat_solid("Bell_Handle", (0.48, 0.24, 0.12), roughness=0.65)

    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.115, radius2=0.045, depth=0.15, location=(0, 0, 0.085))
    bl = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    bl.data.materials.append(m_brass)
    home_lib.link_to_col(bl, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.022, depth=0.13, location=(0, 0, 0.21))
    hd = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    hd.data.materials.append(m_wood)
    home_lib.link_to_col(hd, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.028, location=(0, 0, 0.28))
    kn = bpy.context.active_object
    kn.data.materials.append(m_brass)
    home_lib.link_to_col(kn, col, root)
    return finalize_item(aid, "Brass Handbell", col, root)


# 24. EXPLORER MINI BACKPACK
def build_backpack():
    home_lib.clear_scene()
    aid = "PIKU_ITEM_BACKPACK_V01"
    col, root = home_lib.create_asset_root(aid)
    m_canvas = home_lib.make_mat_solid("Pack_ForestCanvas", (0.28, 0.56, 0.36), roughness=0.82)
    m_leather = home_lib.make_mat_solid("Pack_Leather", (0.58, 0.34, 0.16), roughness=0.68)
    m_gold = home_lib.make_mat_solid("Pack_Buckle", (0.92, 0.74, 0.24), roughness=0.26, metallic=0.86)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.14))
    bag = bpy.context.active_object
    bag.scale = (0.22, 0.14, 0.26)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(bag, width=0.032, segments=3)
    bag.data.materials.append(m_canvas)
    home_lib.link_to_col(bag, col, root)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.075, 0.085))
    pkt = bpy.context.active_object
    pkt.scale = (0.16, 0.045, 0.11)
    bpy.ops.object.transform_apply(scale=True)
    home_lib.add_bevel_smooth(pkt, width=0.014, segments=2)
    pkt.data.materials.append(m_leather)
    home_lib.link_to_col(pkt, col, root)

    for sx in (-0.065, 0.065):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, -0.072, 0.18))
        st = bpy.context.active_object
        st.scale = (0.025, 0.02, 0.12)
        bpy.ops.object.transform_apply(scale=True)
        st.data.materials.append(m_leather)
        home_lib.link_to_col(st, col, root)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, -0.084, 0.14))
        bk = bpy.context.active_object
        bk.scale = (0.032, 0.015, 0.025)
        bpy.ops.object.transform_apply(scale=True)
        bk.data.materials.append(m_gold)
        home_lib.link_to_col(bk, col, root)
    return finalize_item(aid, "Explorer Mini Backpack", col, root)


def build_new_12_items():
    ms = [
        build_wristwatch(),
        build_sunglasses(),
        build_headphones(),
        build_gift_box(),
        build_ruby_ring(),
        build_telescope(),
        build_croissant(),
        build_paintbrush(),
        build_scroll(),
        build_mini_crown(),
        build_bell(),
        build_backpack(),
    ]
    return [
        {
            "id": m["asset_id"],
            "name": m["asset_name"],
            "kb": round(m["runtime_export_bytes"] / 1024, 1),
            "roots": m["reimport_verified_roots"],
        }
        for m in ms
    ]


def build_all_12_items():
    ms = [
        build_diamond(),
        build_fountain_pen(),
        build_compass(),
        build_camera(),
        build_gold_key(),
        build_book(),
        build_mug(),
        build_apple(),
        build_seashell(),
        build_lantern(),
        build_potion(),
        build_gold_coin(),
    ]
    return [
        {
            "id": m["asset_id"],
            "name": m["asset_name"],
            "kb": round(m["runtime_export_bytes"] / 1024, 1),
            "roots": m["reimport_verified_roots"],
            "preview": m["preview_render"],
        }
        for m in ms
    ]
