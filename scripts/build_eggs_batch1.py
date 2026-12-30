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


def make_simple_pbr(name, color_hex, roughness=0.45, metallic=0.0, coat=0.0, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba_linear(color_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission_hex and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_surface_tube(bm, pts_phi_ang, radius_fn, offset=0.0018, segs=8):
    n = len(pts_phi_ang)
    if n < 2:
        return
    world_pts, nrms = [], []
    for phi, ang in pts_phi_ang:
        p, nrm, _, _ = egg_point_and_frame(phi, ang, offset)
        world_pts.append(p); nrms.append(nrm)
    rings = []
    for i in range(n):
        p, nrm = world_pts[i], nrms[i]
        tang = (world_pts[min(n - 1, i + 1)] - world_pts[max(0, i - 1)]).normalized()
        side = tang.cross(nrm).normalized()
        up_n = side.cross(tang).normalized()
        r_t = radius_fn(i / max(1, n - 1))
        rings.append([bm.verts.new(p + side * (math.cos(a) * r_t) + up_n * (math.sin(a) * r_t))
                      for a in [(s / segs) * 2.0 * math.pi for s in range(segs)]])
    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r1[s], r1[sn], r0[sn])).smooth = True
    bm.faces.new(list(reversed(rings[0]))).smooth = True
    bm.faces.new(rings[-1]).smooth = True


# =========================================================================
# 1. LAVA-STYLE DRAGON EGG - Tightly Tiled Overlapping Volcanic Scales!
# =========================================================================
def build_dragon_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_DRAGON_V01"
    slug = "dragon"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # Rich fiery volcanic magma inner shell (deep fiery orange-red to golden amber - never bleached!)
    W, H = 1024, 512
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    magma_wave = 0.5 + 0.5 * np.sin(u * 2 * math.pi * 9.0 + np.sin(v * math.pi * 8.0) * 2.2)
    c_deep = hex_to_rgb("#B8250A")
    c_mid = hex_to_rgb("#EE5B14")
    c_hot = hex_to_rgb("#FFB833")
    magma_rgb = c_deep[None, None, :] * (1.0 - magma_wave[:, :, None]) + c_mid[None, None, :] * magma_wave[:, :, None]
    hot_mask = np.clip((magma_wave - 0.65) / 0.35, 0.0, 1.0)
    magma_rgb = magma_rgb * (1.0 - hot_mask[:, :, None]) + c_hot[None, None, :] * hot_mask[:, :, None]
    magma_path = os.path.join(TEX_DIR, "piku_egg_dragon_magma_1k.png")
    img_magma = save_np_image("PIKU_Dragon_Magma", magma_path, magma_rgb, True)

    mat_magma = bpy.data.materials.new("MAT_PIKU_Dragon_Magma_Core")
    mat_magma.use_nodes = True
    nt = mat_magma.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.40
    tex_m = nt.nodes.new("ShaderNodeTexImage"); tex_m.image = img_magma
    nt.links.new(tex_m.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_m.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 2.6
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Magma_Core", mat_magma, segs_u=64, segs_v=48, radius_scale=0.992)

    # Dark volcanic obsidian basalt scale material with subtle warm ember-brown edges
    mat_scale = bpy.data.materials.new("MAT_PIKU_Dragon_Obsidian_Scales")
    mat_scale.use_nodes = True
    nts = mat_scale.node_tree; nts.nodes.clear()
    outs = nts.nodes.new("ShaderNodeOutputMaterial")
    bsdfs = nts.nodes.new("ShaderNodeBsdfPrincipled")
    bsdfs.inputs["Roughness"].default_value = 0.68
    bsdfs.inputs["Specular IOR Level"].default_value = 0.38
    tex_coord = nts.nodes.new("ShaderNodeTexCoord")
    noise = nts.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 34.0
    noise.inputs["Detail"].default_value = 8.0
    ramp = nts.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[0].color = hex_to_rgba_linear("#221A1E")
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = hex_to_rgba_linear("#4D383D")
    bump = nts.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.28
    bump.inputs["Distance"].default_value = 0.002

    nts.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nts.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nts.links.new(ramp.outputs["Color"], bsdfs.inputs["Base Color"])
    nts.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nts.links.new(bump.outputs["Normal"], bsdfs.inputs["Normal"])
    nts.links.new(bsdfs.outputs["BSDF"], outs.inputs["Surface"])

    # Tightly tiled, generously overlapping 3D obsidian dragon scales (12 staggered rings!)
    bm_s = bmesh.new()
    scale_rings = [
        (0.08, 7,  0.048, 0.052),
        (0.16, 11, 0.056, 0.060),
        (0.24, 13, 0.062, 0.066),
        (0.33, 14, 0.066, 0.070),
        (0.42, 15, 0.068, 0.072),
        (0.51, 15, 0.067, 0.071),
        (0.60, 14, 0.064, 0.068),
        (0.69, 13, 0.060, 0.064),
        (0.77, 11, 0.054, 0.058),
        (0.85, 9,  0.048, 0.052),
        (0.92, 6,  0.040, 0.044),
    ]
    pts_2d = [
        ( 0.00, -1.05),
        ( 0.68, -0.45),
        ( 0.96,  0.18),
        ( 0.66,  0.80),
        ( 0.00,  0.96),
        (-0.66,  0.80),
        (-0.96,  0.18),
        (-0.68, -0.45),
    ]
    for r_idx, (pf, count, sw, sh) in enumerate(scale_rings):
        phi = pf * math.pi
        stagger = (math.pi / count) if (r_idx % 2 == 1) else 0.0
        for k in range(count):
            ang = (k / count) * 2.0 * math.pi + stagger - math.pi / 2.0
            pos, nrm, tu, tv = egg_point_and_frame(phi, ang, offset=0.0008)
            w_h, h_h = sw * 0.50, sh * 0.50
            front_ring, back_ring = [], []
            for px, py in pts_2d:
                # Hug egg contour tightly, lifting only 3mm at lower pointed tip!
                flare = 0.0032 * max(0.0, -py) + 0.0012
                curve_back = -0.0055 * (px * px + py * py * 0.55)
                p_f = pos + tu * (px * w_h) + tv * (py * h_h) + nrm * (flare + curve_back + 0.0028)
                p_b = pos + tu * (px * w_h * 0.90) + tv * (py * h_h * 0.90) + nrm * (flare + curve_back - 0.0025)
                front_ring.append(bm_s.verts.new(p_f))
                back_ring.append(bm_s.verts.new(p_b))
            v_cf = bm_s.verts.new(pos + tv * (-0.06 * h_h) + nrm * 0.0068)
            v_cb = bm_s.verts.new(pos + nrm * -0.002)
            np_s = len(pts_2d)
            for j in range(np_s):
                jn = (j + 1) % np_s
                bm_s.faces.new((v_cf, front_ring[j], front_ring[jn])).smooth = True
                bm_s.faces.new((v_cb, back_ring[jn], back_ring[j])).smooth = True
                bm_s.faces.new((front_ring[j], back_ring[j], back_ring[jn], front_ring[jn])).smooth = True

    # Small cap scale at crown & base so no bald patch
    for cap_phi in (0.02 * math.pi, 0.985 * math.pi):
        p_c, n_c, _, _ = egg_point_and_frame(cap_phi, 0.0, offset=0.001)
        res_c = bmesh.ops.create_icosphere(bm_s, subdivisions=2, radius=0.024)
        for vc in res_c["verts"]:
            vc.co = p_c + Vector((vc.co.x, vc.co.y, vc.co.z * 0.35))

    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    m_scales = bpy.data.meshes.new("Egg_Dragon_Scales_Mesh")
    bm_s.to_mesh(m_scales); bm_s.free()
    scales_obj = bpy.data.objects.new("Egg_Dragon_Scales", m_scales)
    asset_col.objects.link(scales_obj); scales_obj.data.materials.append(mat_scale)

    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#E89B2D", "#5C300B", sat_boost=1.28, val_mult=0.80)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0052, clear_v=0.0074)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Dragon Egg", slug,
        ["textures/piku_egg_dragon_magma_1k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 2. ELF EGG - Tighter Ribbon + Lush Fairy Filigree & Holly
# =========================================================================
def build_elf_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_ELF_V01"
    slug = "elf"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(108)
    noise = np.repeat(np.repeat(rng.normal(0, 1, (H // 4, W // 4)).astype(np.float32), 4, axis=0), 4, axis=1)

    c_dark = hex_to_rgb("#24573F")
    c_mid = hex_to_rgb("#3C7D5A")
    c_glow = hex_to_rgb("#FBE69A")
    grad = 0.5 + 0.5 * np.sin(v * math.pi)
    albedo = c_dark[None, None, :] * (1.0 - grad[:, :, None] * 0.55) + c_mid[None, None, :] * (grad[:, :, None] * 0.55)
    albedo = np.clip(albedo + noise[:, :, None] * 0.022, 0.0, 1.0)
    emissive = np.zeros((H, W, 3), dtype=np.float32)

    for _ in range(110):
        su, sv = rng.uniform(0.0, 1.0), rng.uniform(0.10, 0.90)
        du = ((u - su + 0.5) % 1.0) - 0.5
        d = np.hypot(du * 2.0, v - sv)
        rad = rng.uniform(0.0025, 0.007)
        spark = np.exp(-((d / rad) ** 2))
        albedo = np.clip(albedo + spark[:, :, None] * c_glow[None, None, :] * 0.85, 0.0, 1.0)
        emissive = np.clip(emissive + spark[:, :, None] * c_glow[None, None, :], 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_elf_shell_albedo_2k.png")
    emi_p = os.path.join(TEX_DIR, "piku_egg_elf_shell_emissive_2k.png")
    img_a = save_np_image("PIKU_Elf_Shell_Albedo", alb_p, albedo, True)
    img_e = save_np_image("PIKU_Elf_Shell_Emissive", emi_p, emissive, True)

    mat_shell = bpy.data.materials.new("MAT_PIKU_Elf_Emerald_Shell")
    mat_shell.use_nodes = True
    nt = mat_shell.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Specular IOR Level"].default_value = 0.24
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_e = nt.nodes.new("ShaderNodeTexImage"); tex_e.image = img_e
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_e.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.6
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Shell", mat_shell)

    mat_gold = make_simple_pbr("MAT_PIKU_Elf_Fairy_Gold", "#E8BF63", roughness=0.26, metallic=0.85, coat=0.2)
    bm_fil = bmesh.new()
    for q in range(4):
        base_ang = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        pts_main = [((0.14 + (i / 27.0) * 0.44) * math.pi, base_ang + 0.28 * math.sin((i / 27.0) * math.pi * 2.1)) for i in range(28)]
        add_surface_tube(bm_fil, pts_main, lambda t: 0.0046 * (1.0 - 0.55 * abs(t - 0.35)), offset=0.0018, segs=8)
        for side in (-1.0, 1.0):
            pts_curl = []
            for i in range(18):
                t = i / 17.0; sr = 0.16 * (1.0 - 0.65 * t)
                pts_curl.append(((0.34 + side * 0.08) * math.pi + sr * math.sin(t * math.pi * 1.9) * 0.65,
                                 base_ang + side * (0.08 + 0.18 * t) + sr * math.cos(t * math.pi * 1.9) * side))
            add_surface_tube(bm_fil, pts_curl, lambda t: 0.0034 * (1.0 - 0.6 * t), offset=0.0018, segs=7)
        pts_top = [((0.72 + (i / 19.0) * 0.20) * math.pi, base_ang + 0.22 * math.sin((i / 19.0) * math.pi * 1.8)) for i in range(20)]
        add_surface_tube(bm_fil, pts_top, lambda t: 0.0036 * (1.0 - 0.5 * t), offset=0.0018, segs=7)

    bmesh.ops.recalc_face_normals(bm_fil, faces=bm_fil.faces)
    m_fil = bpy.data.meshes.new("Egg_Fairy_Filigree_Mesh"); bm_fil.to_mesh(m_fil); bm_fil.free()
    fil_obj = bpy.data.objects.new("Egg_Fairy_Filigree", m_fil); asset_col.objects.link(fil_obj); fil_obj.data.materials.append(mat_gold)

    mat_holly = make_simple_pbr("MAT_PIKU_Elf_Holly_Leaf", "#1B5636", roughness=0.38, coat=0.35)
    mat_berry = make_simple_pbr("MAT_PIKU_Elf_Crimson_Berry", "#C82B30", roughness=0.14, coat=0.85)
    bm_hl, bm_hb = bmesh.new(), bmesh.new()
    clusters = []
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        clusters.append((0.36 * math.pi, ba + 0.10))
        clusters.append((0.77 * math.pi, ba - 0.08))
    l_pts = [(0.0, 0.0), (0.007, 0.007), (0.014, 0.005), (0.020, 0.010), (0.030, 0.0), (0.020, -0.010), (0.014, -0.005), (0.007, -0.007)]
    for phi_c, ang_c in clusters:
        pos, nrm, tu, tv = egg_point_and_frame(phi_c, ang_c, offset=0.0025)
        for l_ang in (-0.65, 0.65, 2.5):
            ldir = (tu * math.cos(l_ang) + tv * math.sin(l_ang)).normalized()
            lside = nrm.cross(ldir).normalized()
            f_v = [bm_hl.verts.new(pos + ldir * lx + lside * ly + nrm * (0.003 + 0.002 * math.sin(lx * 90))) for lx, ly in l_pts]
            b_v = [bm_hl.verts.new(pos + ldir * lx + lside * ly + nrm * (-0.001)) for lx, ly in l_pts]
            v_mid = bm_hl.verts.new(pos + ldir * 0.014 + nrm * 0.0052)
            for j in range(len(l_pts)):
                jn = (j + 1) % len(l_pts)
                bm_hl.faces.new((v_mid, f_v[j], f_v[jn])).smooth = True
                bm_hl.faces.new((f_v[j], b_v[j], b_v[jn], f_v[jn])).smooth = True
        for bx, by, bz in ((0.0, 0.004, 0.005), (-0.0055, -0.003, 0.0045), (0.0055, -0.003, 0.0045)):
            res_b = bmesh.ops.create_icosphere(bm_hb, subdivisions=2, radius=0.0062)
            for v_b in res_b["verts"]: v_b.co += pos + tu * bx + tv * by + nrm * bz

    for f in bm_hb.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm_hl, faces=bm_hl.faces); bmesh.ops.recalc_face_normals(bm_hb, faces=bm_hb.faces)
    m_hl = bpy.data.meshes.new("Egg_Holly_Leaves_Mesh"); bm_hl.to_mesh(m_hl); bm_hl.free()
    o_hl = bpy.data.objects.new("Egg_Holly_Leaves", m_hl); asset_col.objects.link(o_hl); o_hl.data.materials.append(mat_holly)
    m_hb = bpy.data.meshes.new("Egg_Holly_Berries_Mesh"); bm_hb.to_mesh(m_hb); bm_hb.free()
    o_hb = bpy.data.objects.new("Egg_Holly_Berries", m_hb); asset_col.objects.link(o_hb); o_hb.data.materials.append(mat_berry)

    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#C43D42", "#F5D98E", sat_boost=1.28, val_mult=0.68)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0028, clear_v=0.0048)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Elf Egg", slug,
        ["textures/piku_egg_elf_shell_albedo_2k.png", "textures/piku_egg_elf_shell_emissive_2k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 3. YETI EGG - Lush Packed Snow, Dripping Frost Crown & Branched Snowflakes!
# =========================================================================
def build_yeti_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_YETI_V01"
    slug = "yeti"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(2026)
    snow_fine = np.repeat(np.repeat(rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32), 2, axis=0), 2, axis=1)
    snow_clump = np.repeat(np.repeat(rng.normal(0, 1, (H // 16, W // 16)).astype(np.float32), 16, axis=0), 16, axis=1)

    c_snow = hex_to_rgb("#F4F9FD")
    c_ice_tint = hex_to_rgb("#D2E7F7")
    c_frost = hex_to_rgb("#8AC4EA")
    blend_s = np.clip(0.28 + 0.35 * (1.0 - v) + snow_clump * 0.14, 0.0, 1.0)
    albedo = c_snow[None, None, :] * (1.0 - blend_s[:, :, None]) + c_ice_tint[None, None, :] * blend_s[:, :, None]
    # Painted dripping icy frost cap border along upper shoulder (v > 0.78 + drip)
    drip_border = 0.78 + 0.055 * np.sin(u * 2 * math.pi * 10.0) + 0.025 * np.cos(u * 2 * math.pi * 20.0)
    frost_band = np.exp(-((v - drip_border) / 0.022) ** 2) * 0.75
    albedo = albedo * (1.0 - frost_band[:, :, None]) + c_frost[None, None, :] * frost_band[:, :, None]
    albedo = np.clip(albedo + snow_fine[:, :, None] * 0.02, 0.0, 1.0)
    bump = np.clip(0.5 + snow_fine * 0.18 + snow_clump * 0.14 + frost_band * 0.25, 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_yeti_snow_albedo_2k.png")
    bmp_p = os.path.join(TEX_DIR, "piku_egg_yeti_snow_bump_2k.png")
    img_a = save_np_image("PIKU_Yeti_Snow_Albedo", alb_p, albedo, True)
    img_b = save_np_image("PIKU_Yeti_Snow_Bump", bmp_p, bump, False)

    mat_snow = bpy.data.materials.new("MAT_PIKU_Yeti_Packed_Snow")
    mat_snow.use_nodes = True
    nt = mat_snow.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.80
    bsdf.inputs["Specular IOR Level"].default_value = 0.22
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.65
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.40
    bump_n.inputs["Distance"].default_value = 0.0025
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Snow_Shell", mat_snow)

    mat_ice = make_simple_pbr("MAT_PIKU_Yeti_Frost_Ice", "#5EAEE0", roughness=0.14, metallic=0.05, coat=0.95)
    bm_ice = bmesh.new()

    # Thick plump dripping frost wave along crown shoulder
    pts_drip = [((0.77 + 0.036 * math.sin(a * 10.0) + 0.015 * math.cos(a * 20.0)) * math.pi, a)
                for a in [(i / 96.0) * 2.0 * math.pi - math.pi / 2.0 for i in range(97)]]
    add_surface_tube(bm_ice, pts_drip, lambda t: 0.0072, offset=0.0022, segs=8)

    # Rounded frost droplets scattered around upper & lower egg
    for k in range(18):
        ang = (k / 18.0) * 2.0 * math.pi - math.pi / 2.0
        phi = (0.72 if k % 2 == 0 else 0.32) * math.pi + 0.03 * math.sin(k * 2.1)
        pos, nrm, tu, tv = egg_point_and_frame(phi, ang, offset=0.0025)
        res_d = bmesh.ops.create_icosphere(bm_ice, subdivisions=2, radius=0.0055)
        for vd in res_d["verts"]:
            vd.co = pos + tu * vd.co.x + tv * (vd.co.y * 1.35) + nrm * (vd.co.z * 0.70)

    # 8 Rich Branched 6-Arm Crystal Snowflakes + Double Baroque Frost Swirls!
    def add_snowflake(phi_c, ang_c, scale=1.0):
        sin_p = max(0.25, math.sin(phi_c))
        for arm in range(6):
            a_arm = arm * (math.pi / 3.0)
            L = 0.028 * scale
            pts_spoke = [
                (phi_c + (s / 4.0) * (L / EGG_MAX_R) * math.sin(a_arm),
                 ang_c + (s / 4.0) * (L / (EGG_MAX_R * sin_p)) * math.cos(a_arm))
                for s in range(5)
            ]
            add_surface_tube(bm_ice, pts_spoke, lambda t: 0.0028 * scale * (1.0 - 0.3 * t), offset=0.0024, segs=6)
            # Little V-chevron branches at 62% along each arm!
            p_mid_phi, p_mid_ang = pts_spoke[2]
            for b_side in (-0.65, 0.65):
                ba = a_arm + b_side
                Lb = 0.011 * scale
                pts_br = [
                    (p_mid_phi + (s / 2.0) * (Lb / EGG_MAX_R) * math.sin(ba),
                     p_mid_ang + (s / 2.0) * (Lb / (EGG_MAX_R * sin_p)) * math.cos(ba))
                    for s in range(3)
                ]
                add_surface_tube(bm_ice, pts_br, lambda t: 0.0020 * scale, offset=0.0024, segs=5)

    for k in range(8):
        ang = (k / 8.0) * 2.0 * math.pi - math.pi / 2.0 + math.pi / 8.0
        add_snowflake(0.45 * math.pi, ang, scale=1.0 if k % 2 == 0 else 0.72)

        # Lush curled baroque frost swirl beneath each snowflake!
        for side in (-1.0, 1.0):
            pts_sw = []
            for i in range(22):
                t = i / 21.0
                sr = 0.14 * (1.0 - 0.58 * t)
                phi_s = (0.20 + 0.12 * t) * math.pi + sr * math.sin(t * math.pi * 2.2) * 0.55
                ang_s = ang + side * (0.06 + 0.16 * t) + sr * math.cos(t * math.pi * 2.2) * side * 0.9
                pts_sw.append((phi_s, ang_s))
            add_surface_tube(bm_ice, pts_sw, lambda t: 0.0052 * (1.0 - 0.62 * t), offset=0.0022, segs=7)

    for f in bm_ice.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm_ice, faces=bm_ice.faces)
    m_ice = bpy.data.meshes.new("Egg_Frost_Details_Mesh"); bm_ice.to_mesh(m_ice); bm_ice.free()
    o_ice = bpy.data.objects.new("Egg_Frost_Details", m_ice); asset_col.objects.link(o_ice); o_ice.data.materials.append(mat_ice)

    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#368AA6", "#F8FCFF", sat_boost=1.25, val_mult=0.72)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0030, clear_v=0.0050)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Yeti Egg", slug,
        ["textures/piku_egg_yeti_snow_albedo_2k.png", "textures/piku_egg_yeti_snow_bump_2k.png"] + rib_tex, exposure=0.14
    )
