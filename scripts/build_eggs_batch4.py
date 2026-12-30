import sys
import os
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, "/Users/user/.gemini/antigravity/scratch/piku/scripts")
from piku_egg_lib import (
    TEX_DIR, EGG_HEIGHT, EGG_MAX_R, PHI_RIB,
    ensure_dirs, clear_scene_safely, egg_rz, egg_normal_2d, egg_point_and_frame,
    hex_to_rgb, hex_to_rgba_linear, save_np_image,
    build_base_egg_shell, make_satin_ribbon_material, add_universal_gift_ribbon,
    finalize_render_and_export,
)
from build_eggs_batch1 import make_simple_pbr, add_surface_tube


# =========================================================================
# 9. HONEYCOMB EGG (#10 - PIKU_EGG_HONEY_V01)
# =========================================================================
def build_honeycomb_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_HONEY_V01"
    slug = "honey"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # 2K Sculpted Hexagonal Honeycomb Albedo + Bump Texture!
    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]

    # Crisp true hexagonal honeycomb grid
    sx, sy = 16.0, 9.2
    px = u * sx
    py = v * sy
    ax = np.mod(px, 1.0) - 0.5
    ay = np.mod(py, 1.0) - 0.5
    bx = np.mod(px + 0.5, 1.0) - 0.5
    by = np.mod(py + 0.5, 1.0) - 0.5
    # Distance to nearest of two staggered hex centers -> Voronoi edge gives crisp hex ridges!
    da = np.hypot(ax, ay * 1.155)
    db = np.hypot(bx, by * 1.155)
    edge_diff = np.abs(da - db)  # 0 right on the hexagonal cell boundary wall!
    wall_mask = np.clip(1.0 - edge_diff / 0.11, 0.0, 1.0)
    cell_depth = np.clip(1.0 - np.minimum(da, db) / 0.52, 0.0, 1.0)

    c_amber_deep = hex_to_rgb("#B05306")
    c_honey_mid = hex_to_rgb("#E89214")
    c_wall_bright = hex_to_rgb("#FFDA66")

    albedo = c_honey_mid[None, None, :] * (1.0 - cell_depth[:, :, None] * 0.65) + c_amber_deep[None, None, :] * (cell_depth[:, :, None] * 0.65)
    albedo = albedo * (1.0 - wall_mask[:, :, None] * 0.85) + c_wall_bright[None, None, :] * (wall_mask[:, :, None] * 0.85)
    bump = np.clip(0.20 + wall_mask * 0.78, 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_honey_comb_albedo_2k.png")
    bmp_p = os.path.join(TEX_DIR, "piku_egg_honey_comb_bump_2k.png")
    img_a = save_np_image("PIKU_Honey_Comb_Albedo", alb_p, albedo, True)
    img_b = save_np_image("PIKU_Honey_Comb_Bump", bmp_p, bump, False)

    mat_comb = bpy.data.materials.new("MAT_PIKU_Honeycomb_Shell")
    mat_comb.use_nodes = True
    nt = mat_comb.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.20
    bsdf.inputs["Specular IOR Level"].default_value = 0.75
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.85
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = 0.14
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.75
    bump_n.inputs["Distance"].default_value = 0.004
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Emission Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Honeycomb_Shell", mat_comb)

    # 3D Sculpted Glossy Thick Golden Honey Drip Cap cascading from crown!
    mat_drip = make_simple_pbr("MAT_PIKU_Golden_Honey_Drip", "#F5AE24", roughness=0.05, metallic=0.04, coat=1.0,
                               emission_hex="#FFBC38", emission_strength=0.16)
    bm_dr = bmesh.new()
    # Smooth dripping cap dome covering top crown down to wavy drip line!
    segs_u, segs_v = 72, 22
    v_top = bm_dr.verts.new((0.0, 0.0, EGG_HEIGHT + 0.0045))
    rings_d = []
    for iv in range(1, segs_v + 1):
        frac = iv / segs_v  # 0 at top -> 1 at wavy drip edge
        ring = []
        for iu in range(segs_u):
            ang = (iu / segs_u) * 2.0 * math.pi - math.pi / 2.0
            # Wavy organic honey drip boundary around phi = 0.67..0.82 * pi
            drip_depth = 0.24 + 0.075 * math.sin(ang * 9.0) + 0.038 * math.cos(ang * 15.0 + 0.8)
            phi = math.pi - frac * (drip_depth * math.pi)
            # Thick bulbous droplet bulge right along the lower rim (frac > 0.75)
            thick = 0.0040 + (0.0042 * math.sin(((frac - 0.65) / 0.35) * math.pi) if frac > 0.65 else 0.0)
            pos, nrm, _, _ = egg_point_and_frame(phi, ang, offset=thick)
            ring.append(bm_dr.verts.new(pos))
        rings_d.append(ring)

    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        bm_dr.faces.new((rings_d[0][iu], rings_d[0][iun], v_top)).smooth = True
    for ir in range(len(rings_d) - 1):
        ra, rb = rings_d[ir], rings_d[ir + 1]
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            bm_dr.faces.new((rb[iu], rb[iun], ra[iun], ra[iu])).smooth = True
    # Tuck lower rim cleanly back into shell
    rim = rings_d[-1]
    rim_in = []
    for iu in range(segs_u):
        ang = (iu / segs_u) * 2.0 * math.pi - math.pi / 2.0
        drip_depth = 0.24 + 0.075 * math.sin(ang * 9.0) + 0.038 * math.cos(ang * 15.0 + 0.8)
        phi = math.pi - drip_depth * math.pi
        pos, _, _, _ = egg_point_and_frame(phi, ang, offset=-0.001)
        rim_in.append(bm_dr.verts.new(pos))
    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        bm_dr.faces.new((rim_in[iu], rim_in[iun], rim[iun], rim[iu])).smooth = True

    bmesh.ops.recalc_face_normals(bm_dr, faces=bm_dr.faces)
    m_dr = bpy.data.meshes.new("Egg_Honey_Drip_Crown_Mesh"); bm_dr.to_mesh(m_dr); bm_dr.free()
    o_dr = bpy.data.objects.new("Egg_Honey_Drip_Crown", m_dr); asset_col.objects.link(o_dr); o_dr.data.materials.append(mat_drip)

    # Cute 3D Golden Honeybees (golden body, espresso stripes, translucent cream wings!)
    mat_bee_gold = make_simple_pbr("MAT_PIKU_Honeybee_Gold", "#FFD45A", roughness=0.28, metallic=0.45, coat=0.4)
    mat_bee_dark = make_simple_pbr("MAT_PIKU_Honeybee_Dark", "#3B222C", roughness=0.42)
    mat_bee_wing = make_simple_pbr("MAT_PIKU_Honeybee_Wing", "#FFF8E3", roughness=0.14, coat=0.9)

    bm_bg, bm_bd, bm_bw = bmesh.new(), bmesh.new(), bmesh.new()
    bee_locs = [
        (0.42 * math.pi, -math.pi / 2.0 + 0.62,  0.35),
        (0.44 * math.pi, -math.pi / 2.0 - 0.65, -0.30),
        (0.38 * math.pi,  math.pi / 2.0 + 0.55,  0.25),
        (0.24 * math.pi,  math.pi / 2.0 - 0.55, -0.40),
    ]
    for phi_b, ang_b, tilt in bee_locs:
        pos, nrm, tu, tv = egg_point_and_frame(phi_b, ang_b, offset=0.005)
        ct, st = math.cos(tilt), math.sin(tilt)
        b_right = (tu * ct + tv * st).normalized()
        b_up = (-tu * st + tv * ct).normalized()
        # Plump golden abdomen
        res_ab = bmesh.ops.create_icosphere(bm_bg, subdivisions=2, radius=0.010)
        for v_a in res_ab["verts"]:
            v_a.co = pos + b_right * (v_a.co.x * 0.78) + b_up * (v_a.co.y * 1.25) + nrm * (v_a.co.z * 0.72)
        # Head + 2 dark bee stripes
        res_hd = bmesh.ops.create_icosphere(bm_bd, subdivisions=2, radius=0.0055)
        for v_h in res_hd["verts"]:
            v_h.co = pos + b_up * 0.013 + b_right * v_h.co.x + b_up * v_h.co.y + nrm * (v_h.co.z * 0.8 + 0.001)
        for st_y in (-0.003, 0.0035):
            res_st = bmesh.ops.create_icosphere(bm_bd, subdivisions=2, radius=0.0085)
            for v_s in res_st["verts"]:
                v_s.co = pos + b_up * st_y + b_right * (v_s.co.x * 0.92) + b_up * (v_s.co.y * 0.24) + nrm * (v_s.co.z * 0.78)
        # Cute pair of fluttering cream wings
        for ws in (-1.0, 1.0):
            res_w = bmesh.ops.create_icosphere(bm_bw, subdivisions=2, radius=0.0085)
            for v_w in res_w["verts"]:
                v_w.co = pos + b_right * (ws * 0.011 + v_w.co.x * 1.15) + b_up * (0.005 + v_w.co.y * 0.65) + nrm * (0.005 + v_w.co.z * 0.22)

    for b in (bm_bg, bm_bd, bm_bw):
        for f in b.faces: f.smooth = True
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
    for nm, bm_x, mat_x in (("Egg_Bees_Gold", bm_bg, mat_bee_gold), ("Egg_Bees_Stripes", bm_bd, mat_bee_dark), ("Egg_Bees_Wings", bm_bw, mat_bee_wing)):
        mx = bpy.data.meshes.new(nm + "_Mesh"); bm_x.to_mesh(mx); bm_x.free()
        ox = bpy.data.objects.new(nm, mx); asset_col.objects.link(ox); ox.data.materials.append(mat_x)

    # Deep Plum-Espresso Satin Ribbon with warm gold stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#5C3246", "#F7D47A", sat_boost=1.22, val_mult=0.62)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0068, clear_v=0.0092)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Honeycomb Egg", slug,
        ["textures/piku_egg_honey_comb_albedo_2k.png", "textures/piku_egg_honey_comb_bump_2k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 10. ANCIENT RUNE EGG (#11 - PIKU_EGG_ANCIENT_V01)
# =========================================================================
def build_ancient_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_ANCIENT_V01"
    slug = "ancient"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # 2K Hand-Carved Weathered Temple Sandstone Blocks + Glowing Turquoise Mystical Runes!
    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(909)
    # Smooth organic weathered temple sandstone (zero blocky pixel artifacts!)
    stone_grain = rng.normal(0.0, 0.025, (H, W)).astype(np.float32)
    stone_mottle = (
        0.50 * np.sin(u * 2 * math.pi * 7.0 + np.cos(v * math.pi * 9.0) * 1.4)
        + 0.30 * np.cos(u * 2 * math.pi * 15.0 - v * math.pi * 13.0)
        + 0.20 * np.sin(u * 2 * math.pi * 29.0 + v * math.pi * 23.0)
    ) * 0.5 + 0.5

    # 6 horizontal carved masonry courses with staggered vertical mortar seams
    n_rows = 6.0
    row_id = np.floor(v * n_rows)
    row_f = np.mod(v * n_rows, 1.0)
    col_count = 10.0
    u_stagger = np.mod(u * col_count + 0.5 * np.mod(row_id, 2.0), 1.0)

    seam_h = np.exp(-((np.minimum(row_f, 1.0 - row_f)) / 0.036) ** 2)
    seam_v = np.exp(-((np.minimum(u_stagger, 1.0 - u_stagger)) / 0.032) ** 2)
    seam = np.clip(np.maximum(seam_h, seam_v), 0.0, 1.0)

    c_sand_light = hex_to_rgb("#DBC49F")
    c_sand_mid = hex_to_rgb("#A68B67")
    c_seam_dark = hex_to_rgb("#4B3724")
    c_rune = hex_to_rgb("#3CF0E4")

    albedo = c_sand_mid[None, None, :] * (1.0 - stone_mottle[:, :, None] * 0.65) + c_sand_light[None, None, :] * (stone_mottle[:, :, None] * 0.65)
    albedo = np.clip(albedo + stone_grain[:, :, None], 0.0, 1.0)
    albedo = albedo * (1.0 - seam[:, :, None] * 0.80) + c_seam_dark[None, None, :] * (seam[:, :, None] * 0.80)
    bump = np.clip(0.68 - seam * 0.62 + stone_grain * 1.8 + (stone_mottle - 0.5) * 0.14, 0.0, 1.0)
    emissive = np.zeros((H, W, 3), dtype=np.float32)

    # Paint crisp glowing mystical rune glyphs centered inside each carved sandstone block!
    def draw_seg(dx, dy, x0, y0, x1, y1, width=0.022):
        vx, vy = x1 - x0, y1 - y0
        l2 = vx * vx + vy * vy + 1e-6
        t = np.clip(((dx - x0) * vx + (dy - y0) * vy) / l2, 0.0, 1.0)
        dist = np.hypot(dx - (x0 + t * vx), dy - (y0 + t * vy))
        return np.exp(-((dist / width) ** 2))

    # 4 distinct rune shapes (spiral, angular arcane sigil, diamond-staff, crescent-hook)
    rune_strokes = [
        [(-0.18, -0.22, -0.18, 0.22), (-0.18, 0.22, 0.16, 0.06), (0.16, 0.06, -0.06, -0.06), (-0.06, -0.06, 0.18, -0.22)],
        [(0.0, -0.24, 0.0, 0.24), (-0.18, 0.08, 0.0, 0.24), (0.18, 0.08, 0.0, 0.24), (-0.14, -0.08, 0.14, -0.08)],
        [(-0.16, -0.20, 0.0, 0.22), (0.0, 0.22, 0.16, -0.20), (-0.14, 0.0, 0.18, 0.12)],
        [(-0.14, 0.20, 0.14, 0.20), (0.14, 0.20, -0.14, -0.18), (-0.14, -0.18, 0.16, -0.18), (0.0, 0.0, 0.16, 0.0)],
    ]

    for r_i in range(1, 5):  # Rows 1..4 across egg body
        vc = (r_i + 0.5) / n_rows
        for c_i in range(int(col_count)):
            uc = ((c_i + 0.5 - 0.5 * (r_i % 2)) / col_count) % 1.0
            du = ((u - uc + 0.5) % 1.0) - 0.5
            # Normalize into local block coords [-0.5..0.5]
            lx = du * col_count
            ly = (v - vc) * n_rows
            mask_box = (np.abs(lx) < 0.36) & (np.abs(ly) < 0.36)
            if not np.any(mask_box):
                continue
            glyph = np.zeros_like(lx)
            strokes = rune_strokes[(r_i * 3 + c_i) % len(rune_strokes)]
            for x0, y0, x1, y1 in strokes:
                glyph = np.maximum(glyph, draw_seg(lx, ly, x0, y0, x1, y1, width=0.042))
            glyph *= mask_box.astype(np.float32)
            # Carve rune slightly recessed into bump & light up with glowing turquoise!
            bump = np.clip(bump - glyph * 0.28, 0.0, 1.0)
            albedo = albedo * (1.0 - glyph[:, :, None] * 0.92) + c_rune[None, None, :] * (glyph[:, :, None] * 0.92)
            emissive = np.clip(emissive + glyph[:, :, None] * c_rune[None, None, :], 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_ancient_stone_albedo_2k.png")
    bmp_p = os.path.join(TEX_DIR, "piku_egg_ancient_stone_bump_2k.png")
    emi_p = os.path.join(TEX_DIR, "piku_egg_ancient_stone_emissive_2k.png")
    img_a = save_np_image("PIKU_Ancient_Stone_Albedo", alb_p, albedo, True)
    img_b = save_np_image("PIKU_Ancient_Stone_Bump", bmp_p, bump, False)
    img_e = save_np_image("PIKU_Ancient_Stone_Emissive", emi_p, emissive, True)

    mat_stone = bpy.data.materials.new("MAT_PIKU_Ancient_Rune_Stone")
    mat_stone.use_nodes = True
    nt = mat_stone.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.84
    bsdf.inputs["Specular IOR Level"].default_value = 0.16
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    tex_e = nt.nodes.new("ShaderNodeTexImage"); tex_e.image = img_e
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.65
    bump_n.inputs["Distance"].default_value = 0.004
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_e.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 2.4
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Real carved block groove displacement on geometry!
    def stone_disp(phi, ang, u_f, v_f):
        rf = (v_f * 6.0) % 1.0
        sh = math.exp(-((min(rf, 1.0 - rf)) / 0.04) ** 2)
        return -0.0022 * sh * math.sin(phi)

    build_base_egg_shell(asset_col, "Egg_Rune_Stone_Shell", mat_stone, displace_fn=stone_disp)

    # 3D Antique-Bronze Geometric Relic Trim Bands & Turquoise Center Gem Accent!
    mat_bronze = make_simple_pbr("MAT_PIKU_Ancient_Bronze", "#B58A4C", roughness=0.32, metallic=0.88, coat=0.2)
    mat_turq = make_simple_pbr("MAT_PIKU_Ancient_Turquoise_Gem", "#45E0D6", roughness=0.08, coat=1.0,
                               emission_hex="#5CF5EA", emission_strength=1.4)
    bm_br, bm_tq = bmesh.new(), bmesh.new()

    # Two ornate bronze relic rings bordering the upper & lower carved courses
    for phi_ring in (0.20 * math.pi, 0.80 * math.pi):
        pts_r = [(phi_ring, (i / 80.0) * 2.0 * math.pi - math.pi / 2.0) for i in range(81)]
        add_surface_tube(bm_br, pts_r, lambda t: 0.0040, offset=0.0022, segs=6)

    # Front lower diamond turquoise-inlaid bronze medallion
    pos, nrm, tu, tv = egg_point_and_frame(0.18 * math.pi, -math.pi / 2.0, offset=0.0085)
    for rx, ry, bm_target, z_off in ((0.011, 0.016, bm_br, 0.001), (0.007, 0.011, bm_tq, 0.0045)):
        ring_v = [bm_target.verts.new(pos + tu * (math.cos(i * math.pi / 2) * rx) + tv * (math.sin(i * math.pi / 2) * ry) + nrm * z_off) for i in range(4)]
        top_v = bm_target.verts.new(pos + nrm * (z_off + 0.004))
        for i in range(4):
            bm_target.faces.new((top_v, ring_v[i], ring_v[(i + 1) % 4])).smooth = False

    bmesh.ops.recalc_face_normals(bm_br, faces=bm_br.faces)
    bmesh.ops.recalc_face_normals(bm_tq, faces=bm_tq.faces)
    m_br = bpy.data.meshes.new("Egg_Bronze_Trims_Mesh"); bm_br.to_mesh(m_br); bm_br.free()
    o_br = bpy.data.objects.new("Egg_Bronze_Trims", m_br); asset_col.objects.link(o_br); o_br.data.materials.append(mat_bronze)
    m_tq = bpy.data.meshes.new("Egg_Turquoise_Charm_Mesh"); bm_tq.to_mesh(m_tq); bm_tq.free()
    o_tq = bpy.data.objects.new("Egg_Turquoise_Charm", m_tq); asset_col.objects.link(o_tq); o_tq.data.materials.append(mat_turq)

    # Rich Turquoise-Jade Satin Ribbon with Antique-Gold Stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#1E7D7A", "#E6BE6C", sat_boost=1.25, val_mult=0.72)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0038, clear_v=0.0058)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Ancient Rune Egg", slug,
        ["textures/piku_egg_ancient_stone_albedo_2k.png", "textures/piku_egg_ancient_stone_bump_2k.png",
         "textures/piku_egg_ancient_stone_emissive_2k.png"] + rib_tex, exposure=0.14
    )
