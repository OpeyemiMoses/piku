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
from build_eggs_batch2 import add_4point_star


# =========================================================================
# 7. OCEAN PEARL EGG (PIKU_EGG_OCEAN_V01)
# =========================================================================
def build_ocean_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_OCEAN_V01"
    slug = "ocean"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # Iridescent seafoam mother-of-pearl wave texture (2K)
    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]

    wave = 0.5 + 0.5 * np.sin(v * math.pi * 11.0 + 1.4 * np.sin(u * 2 * math.pi * 4.0) + u * 2 * math.pi * 2.0)
    wave2 = 0.5 + 0.5 * np.cos(v * math.pi * 7.0 - 1.1 * np.cos(u * 2 * math.pi * 5.0))
    ripple = np.clip(0.65 * wave + 0.35 * wave2, 0.0, 1.0)

    c_pearl = hex_to_rgb("#EFFAF8")
    c_seafoam = hex_to_rgb("#8ED4CC")
    c_aqua = hex_to_rgb("#4CA6B0")
    c_blush = hex_to_rgb("#F7D4CB")

    albedo = c_aqua[None, None, :] * (1.0 - ripple[:, :, None]) + c_pearl[None, None, :] * ripple[:, :, None]
    mid_foam = np.exp(-((ripple - 0.52) / 0.20) ** 2)
    albedo = albedo * (1.0 - mid_foam[:, :, None] * 0.45) + c_seafoam[None, None, :] * (mid_foam[:, :, None] * 0.45)
    irid = (np.sin(u * 2 * math.pi * 6.0 + v * 9.0) * 0.5 + 0.5) ** 3.0
    albedo = np.clip(albedo * (1.0 - irid[:, :, None] * 0.14) + c_blush[None, None, :] * (irid[:, :, None] * 0.14), 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_ocean_pearl_albedo_2k.png")
    bmp_p = os.path.join(TEX_DIR, "piku_egg_ocean_pearl_bump_2k.png")
    img_a = save_np_image("PIKU_Ocean_Pearl_Albedo", alb_p, albedo, True)
    img_b = save_np_image("PIKU_Ocean_Pearl_Bump", bmp_p, ripple, False)

    mat_pearl = bpy.data.materials.new("MAT_PIKU_Ocean_Mother_Of_Pearl")
    mat_pearl.use_nodes = True
    nt = mat_pearl.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.24
    bsdf.inputs["Metallic"].default_value = 0.12
    bsdf.inputs["Specular IOR Level"].default_value = 0.72
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.80
        bsdf.inputs["Coat Roughness"].default_value = 0.10
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.45
    bump_n.inputs["Distance"].default_value = 0.003
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Gentle sculpted ocean wave ripples directly on the egg geometry!
    def wave_disp(phi, ang, u_f, v_f):
        return 0.0020 * math.sin(v_f * math.pi * 11.0 + 1.3 * math.sin(ang * 4.0) + ang * 2.0) * math.sin(phi)

    build_base_egg_shell(asset_col, "Egg_Pearl_Shell", mat_pearl, displace_fn=wave_disp)

    # 3D Sculpted Pastel-Pink Coral Branches!
    mat_coral = make_simple_pbr("MAT_PIKU_Ocean_Coral", "#EC7C70", roughness=0.52, coat=0.18)
    bm_cor = bmesh.new()
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        # Main upward coral stalk + 3 forked coral twigs
        pts_stem = [((0.22 + (i / 11.0) * 0.26) * math.pi, ba + 0.18 + 0.06 * math.sin((i / 11.0) * math.pi)) for i in range(12)]
        add_surface_tube(bm_cor, pts_stem, lambda t: 0.0046 * (1.0 - 0.45 * t), offset=0.0030, segs=7)
        for idx_b, (p0, a0, dp, da) in enumerate([
            (0.30 * math.pi, ba + 0.20, 0.11 * math.pi,  0.14),
            (0.36 * math.pi, ba + 0.22, 0.10 * math.pi, -0.14),
            (0.41 * math.pi, ba + 0.21, 0.08 * math.pi,  0.10),
        ]):
            pts_br = [(p0 + (i / 7.0) * dp, a0 + (i / 7.0) * da) for i in range(8)]
            add_surface_tube(bm_cor, pts_br, lambda t: 0.0034 * (1.0 - 0.35 * t), offset=0.0032, segs=6)

        # Upper shoulder coral sprig
        pts_up = [((0.73 + (i / 8.0) * 0.14) * math.pi, ba - 0.14 + 0.05 * math.sin(i * 0.6)) for i in range(9)]
        add_surface_tube(bm_cor, pts_up, lambda t: 0.0035 * (1.0 - 0.4 * t), offset=0.0026, segs=6)

    bmesh.ops.recalc_face_normals(bm_cor, faces=bm_cor.faces)
    m_cor = bpy.data.meshes.new("Egg_Coral_Branches_Mesh"); bm_cor.to_mesh(m_cor); bm_cor.free()
    o_cor = bpy.data.objects.new("Egg_Coral_Branches", m_cor); asset_col.objects.link(o_cor); o_cor.data.materials.append(mat_coral)

    # 3D Sculpted Spiral Seashells (nautilus-like plump coiled shells)!
    mat_sh = make_simple_pbr("MAT_PIKU_Ocean_Seashell", "#F5DEC9", roughness=0.44, coat=0.32)
    bm_sh = bmesh.new()
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        phi_s, ang_s = 0.28 * math.pi, ba + 0.04
        sin_p = max(0.25, math.sin(phi_s))
        # Spiral coil tube growing in radius
        pts_coil = []
        for i in range(28):
            t = i / 27.0
            a_sp = t * 2.0 * math.pi * 1.9
            rad_sp = 0.002 + 0.017 * t
            pts_coil.append((phi_s + (rad_sp / EGG_MAX_R) * math.sin(a_sp),
                             ang_s + (rad_sp / (EGG_MAX_R * sin_p)) * math.cos(a_sp)))
        add_surface_tube(bm_sh, pts_coil, lambda t: 0.0022 + 0.0055 * (t ** 1.1), offset=0.0032, segs=8)
    bmesh.ops.recalc_face_normals(bm_sh, faces=bm_sh.faces)
    m_sh = bpy.data.meshes.new("Egg_Spiral_Shells_Mesh"); bm_sh.to_mesh(m_sh); bm_sh.free()
    o_sh = bpy.data.objects.new("Egg_Spiral_Shells", m_sh); asset_col.objects.link(o_sh); o_sh.data.materials.append(mat_sh)

    # 3D Glossy Aqua Sea-Glass Cabochon Droplets!
    mat_sg = make_simple_pbr("MAT_PIKU_Ocean_Sea_Glass", "#3BC4D6", roughness=0.06, metallic=0.08, coat=1.0,
                             emission_hex="#4FD8EA", emission_strength=0.18)
    bm_sg = bmesh.new()
    for k in range(14):
        ang = (k / 14.0) * 2.0 * math.pi - math.pi / 2.0 + 0.22
        phi = (0.79 if k % 3 == 0 else 0.44 if k % 3 == 1 else 0.20) * math.pi
        pos, nrm, tu, tv = egg_point_and_frame(phi, ang, offset=0.0025)
        res = bmesh.ops.create_icosphere(bm_sg, subdivisions=2, radius=0.0068 if k % 2 == 0 else 0.0050)
        for v_g in res["verts"]:
            v_g.co = pos + tu * v_g.co.x + tv * v_g.co.y + nrm * (v_g.co.z * 0.60)
    for f in bm_sg.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm_sg, faces=bm_sg.faces)
    m_sg = bpy.data.meshes.new("Egg_Sea_Glass_Mesh"); bm_sg.to_mesh(m_sg); bm_sg.free()
    o_sg = bpy.data.objects.new("Egg_Sea_Glass", m_sg); asset_col.objects.link(o_sg); o_sg.data.materials.append(mat_sg)

    # Vibrant Sunset-Tangerine Satin Ribbon with pearl-white stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#EA6E44", "#FAF8F5", sat_boost=1.28, val_mult=0.76)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0050, clear_v=0.0072)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Ocean Pearl Egg", slug,
        ["textures/piku_egg_ocean_pearl_albedo_2k.png", "textures/piku_egg_ocean_pearl_bump_2k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 8. MYTHICAL ROYAL EGG — HERO COLLECTOR PIECE (PIKU_EGG_MYTHICAL_V01)
# =========================================================================
def build_mythical_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_MYTHICAL_V01"
    slug = "mythical"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # Pearlescent Ivory Crown transitioning into Royal Amethyst-Violet Lower Chalice with Stardust!
    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(1212)

    c_amethyst_deep = hex_to_rgb("#4B2B6E")
    c_amethyst_mid = hex_to_rgb("#8B5BB3")
    c_ivory = hex_to_rgb("#FBF3E8")
    c_blush_pearl = hex_to_rgb("#F2D9E6")
    c_gold_dust = hex_to_rgb("#FFE59C")

    # Smooth royal gradient with graceful arched boundary
    arch = 0.08 * np.cos(u * 2 * math.pi * 4.0)
    t_blend = np.clip((v - (0.48 + arch)) / 0.24, 0.0, 1.0)
    t_blend = t_blend * t_blend * (3.0 - 2.0 * t_blend)

    lower = c_amethyst_deep[None, None, :] * (1.0 - v[:, :, None] * 0.9) + c_amethyst_mid[None, None, :] * (v[:, :, None] * 0.9)
    u_wave = (0.5 + 0.5 * np.sin(u * 2 * math.pi * 4.0))[:, :, None]
    upper = c_ivory[None, None, :] * 0.85 + c_blush_pearl[None, None, :] * (0.15 * u_wave)
    albedo = lower * (1.0 - t_blend[:, :, None]) + upper * t_blend[:, :, None]
    emissive = np.zeros((H, W, 3), dtype=np.float32)

    for _ in range(140):
        su, sv = rng.uniform(0, 1), rng.uniform(0.08, 0.92)
        du = ((u - su + 0.5) % 1.0) - 0.5
        d = np.hypot(du * 2.0, v - sv)
        rad = rng.uniform(0.0018, 0.0055)
        sp = np.exp(-((d / rad) ** 2))
        albedo = np.clip(albedo + sp[:, :, None] * c_gold_dust[None, None, :] * 0.9, 0.0, 1.0)
        emissive = np.clip(emissive + sp[:, :, None] * c_gold_dust[None, None, :], 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_mythical_shell_albedo_2k.png")
    emi_p = os.path.join(TEX_DIR, "piku_egg_mythical_shell_emissive_2k.png")
    img_a = save_np_image("PIKU_Mythical_Albedo", alb_p, albedo, True)
    img_e = save_np_image("PIKU_Mythical_Emissive", emi_p, emissive, True)

    mat_shell = bpy.data.materials.new("MAT_PIKU_Mythical_Amethyst_Pearl")
    mat_shell.use_nodes = True
    nt = mat_shell.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.25
    bsdf.inputs["Metallic"].default_value = 0.10
    bsdf.inputs["Specular IOR Level"].default_value = 0.68
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.72
        bsdf.inputs["Coat Roughness"].default_value = 0.10
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_e = nt.nodes.new("ShaderNodeTexImage"); tex_e.image = img_e
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_e.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.25
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Shell", mat_shell)

    # Ornate Sculpted 3D Rose-Gold Feather-Wing Filigree Crests!
    mat_rosegold = make_simple_pbr("MAT_PIKU_Mythical_RoseGold", "#E8AE8A", roughness=0.22, metallic=0.92, coat=0.30)
    bm_rg = bmesh.new()

    for q in range(4):
        ba = -math.pi / 2.0 + q * (math.pi / 2.0)  # Aligned symmetrically at Front, Right, Back, Left!
        for side in (-1.0, 1.0):
            # Upper sweeping feather-wing plume (3 nested curved feather blades!)
            for f_idx in range(3):
                pts_wing = []
                for i in range(18):
                    t = i / 17.0
                    phi = (0.71 + t * (0.22 - 0.03 * f_idx)) * math.pi
                    ang = ba + side * (0.14 + t * (0.38 - 0.06 * f_idx) + 0.06 * math.sin(t * math.pi))
                    pts_wing.append((phi, ang))
                add_surface_tube(bm_rg, pts_wing, lambda t, fi=f_idx: (0.0052 - 0.0008 * fi) * math.sin(t * math.pi * 0.85 + 0.15), offset=0.0026, segs=8)

            # Lower royal chalice sweeping filigree plumes (2 bold curling scrolls!)
            for f_idx in range(2):
                pts_low = []
                for i in range(22):
                    t = i / 21.0
                    phi = (0.10 + t * (0.44 - 0.08 * f_idx)) * math.pi
                    ang = ba + side * (0.10 + (0.46 - 0.12 * f_idx) * (t ** 0.78) + 0.08 * math.sin(t * math.pi * 1.8))
                    pts_low.append((phi, ang))
                add_surface_tube(bm_rg, pts_low, lambda t: 0.0056 * (1.0 - 0.55 * abs(t - 0.45)), offset=0.0026, segs=8)

            # Tiny rose-gold star emblem accent
            add_4point_star(bm_rg, 0.28 * math.pi, ba + side * 0.24, size=0.009, offset=0.0022)

    # Horizontal ornate rose-gold waist trim border just below ribbon
    pts_waist = [((0.615) * math.pi, (i / 80.0) * 2.0 * math.pi - math.pi / 2.0) for i in range(81)]
    add_surface_tube(bm_rg, pts_waist, lambda t: 0.0032, offset=0.0020, segs=6)

    # Rose-gold bezel frames for the Ruby & Opal jewels
    def add_gem_and_bezel(bm_gem, bm_bez, phi_g, ang_g, rx, ry, is_diamond=False):
        pos, nrm, tu, tv = egg_point_and_frame(phi_g, ang_g, offset=0.003)
        # Bezel ring
        bez_pts = []
        steps_b = 12 if not is_diamond else 4
        for i in range(steps_b + 1):
            a = (i / steps_b) * 2.0 * math.pi
            sin_p = max(0.25, math.sin(phi_g))
            bez_pts.append((phi_g + (ry * 1.15 / EGG_MAX_R) * math.sin(a),
                            ang_g + (rx * 1.15 / (EGG_MAX_R * sin_p)) * math.cos(a)))
        add_surface_tube(bm_bez, bez_pts, lambda t: 0.0032, offset=0.0024, segs=6)

        # Faceted cabochon / diamond jewel mesh
        ring_v = []
        n_g = 4 if is_diamond else 10
        for i in range(n_g):
            a = (i / n_g) * 2.0 * math.pi
            ring_v.append(bm_gem.verts.new(pos + tu * (math.cos(a) * rx) + tv * (math.sin(a) * ry) + nrm * 0.001))
        top_v = bm_gem.verts.new(pos + nrm * 0.0085)
        for i in range(n_g):
            inext = (i + 1) % n_g
            f = bm_gem.faces.new((top_v, ring_v[i], ring_v[inext]))
            f.smooth = False

    mat_ruby = make_simple_pbr("MAT_PIKU_Mythical_Ruby", "#E02658", roughness=0.06, metallic=0.12, coat=1.0,
                               emission_hex="#FF3B72", emission_strength=0.45)
    mat_opal = make_simple_pbr("MAT_PIKU_Mythical_Opal", "#8CE6FA", roughness=0.06, metallic=0.18, coat=1.0,
                               emission_hex="#B4F0FF", emission_strength=0.55)
    bm_ruby, bm_opal = bmesh.new(), bmesh.new()

    # Hero Ruby oval gem right above front bow + back crown + lower front diamond ruby!
    add_gem_and_bezel(bm_ruby, bm_rg, 0.78 * math.pi, -math.pi / 2.0, 0.011, 0.017, is_diamond=False)
    add_gem_and_bezel(bm_ruby, bm_rg, 0.16 * math.pi, -math.pi / 2.0, 0.010, 0.015, is_diamond=True)
    # 4 Glowing Diamond-Shaped Opal Gems along the 4 diagonal flanks!
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        add_gem_and_bezel(bm_opal, bm_rg, 0.50 * math.pi, ba, 0.012, 0.016, is_diamond=True)

    bmesh.ops.recalc_face_normals(bm_rg, faces=bm_rg.faces)
    bmesh.ops.recalc_face_normals(bm_ruby, faces=bm_ruby.faces)
    bmesh.ops.recalc_face_normals(bm_opal, faces=bm_opal.faces)

    for nm, bm_x, mat_x in (
        ("Egg_RoseGold_Filigree", bm_rg, mat_rosegold),
        ("Egg_Royal_Rubies", bm_ruby, mat_ruby),
        ("Egg_Royal_Opals", bm_opal, mat_opal),
    ):
        mx = bpy.data.meshes.new(nm + "_Mesh"); bm_x.to_mesh(mx); bm_x.free()
        ox = bpy.data.objects.new(nm, mx); asset_col.objects.link(ox); ox.data.materials.append(mat_x)

    # Plush Royal Velvet-Magenta Satin Ribbon with Luminous Warm-Gold Stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#8C225B", "#FCE092", sat_boost=1.28, val_mult=0.68)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0048, clear_v=0.0070)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Mythical Royal Egg", slug,
        ["textures/piku_egg_mythical_shell_albedo_2k.png", "textures/piku_egg_mythical_shell_emissive_2k.png"] + rib_tex, exposure=0.14
    )
