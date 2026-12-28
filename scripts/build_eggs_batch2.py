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


def add_4point_star(bm, phi_c, ang_c, size=0.014, offset=0.0022):
    pos, nrm, tu, tv = egg_point_and_frame(phi_c, ang_c, offset)
    # 8-vertex 4-pointed star profile
    pts = []
    for k in range(8):
        a = k * (math.pi / 4.0)
        rad = size if k % 2 == 0 else size * 0.30
        pts.append((math.cos(a) * rad, math.sin(a) * rad))
    f_v = [bm.verts.new(pos + tu * x + tv * y + nrm * 0.0020) for x, y in pts]
    b_v = [bm.verts.new(pos + tu * x + tv * y + nrm * -0.0012) for x, y in pts]
    vc = bm.verts.new(pos + nrm * 0.0042)
    for j in range(8):
        jn = (j + 1) % 8
        bm.faces.new((vc, f_v[j], f_v[jn])).smooth = False
        bm.faces.new((f_v[j], b_v[j], b_v[jn], f_v[jn])).smooth = False


def add_crescent_moon(bm, phi_c, ang_c, radius=0.020, tilt=0.35, offset=0.0024):
    pos, nrm, tu, tv = egg_point_and_frame(phi_c, ang_c, offset)
    ct, st = math.cos(tilt), math.sin(tilt)
    tu2 = (tu * ct + tv * st).normalized()
    tv2 = (-tu * st + tv * ct).normalized()

    # Outer arc + inner offset arc forming a plump 3D crescent moon
    steps = 14
    outer_pts = []
    inner_pts = []
    for i in range(steps + 1):
        t = i / steps
        a = -math.pi * 0.72 + t * (math.pi * 1.44)
        ox, oy = radius * math.cos(a), radius * math.sin(a)
        # Inner cutout shifted toward +x
        ix = radius * 0.38 + radius * 0.72 * math.cos(a * 0.86)
        iy = radius * 0.88 * math.sin(a)
        outer_pts.append((ox, oy))
        inner_pts.append((ix, iy))

    for i in range(steps):
        o0, o1 = outer_pts[i], outer_pts[i + 1]
        in0, in1 = inner_pts[i], inner_pts[i + 1]
        thick = 0.0038 * math.sin(((i + 0.5) / steps) * math.pi) + 0.0012
        vo0f = bm.verts.new(pos + tu2 * o0[0] + tv2 * o0[1] + nrm * thick)
        vo1f = bm.verts.new(pos + tu2 * o1[0] + tv2 * o1[1] + nrm * thick)
        vi1f = bm.verts.new(pos + tu2 * in1[0] + tv2 * in1[1] + nrm * thick)
        vi0f = bm.verts.new(pos + tu2 * in0[0] + tv2 * in0[1] + nrm * thick)
        vo0b = bm.verts.new(pos + tu2 * o0[0] + tv2 * o0[1] + nrm * -0.001)
        vo1b = bm.verts.new(pos + tu2 * o1[0] + tv2 * o1[1] + nrm * -0.001)
        vi1b = bm.verts.new(pos + tu2 * in1[0] + tv2 * in1[1] + nrm * -0.001)
        vi0b = bm.verts.new(pos + tu2 * in0[0] + tv2 * in0[1] + nrm * -0.001)
        bm.faces.new((vo0f, vo1f, vi1f, vi0f)).smooth = True
        bm.faces.new((vo0f, vo0b, vo1b, vo1f)).smooth = True
        bm.faces.new((vi1f, vi1b, vi0b, vi0f)).smooth = True


# =========================================================================
# 4. GALAXY EGG (PIKU_EGG_GALAXY_V01)
# =========================================================================
def build_galaxy_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_GALAXY_V01"
    slug = "galaxy"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(777)

    c_deep = hex_to_rgb("#131533")
    c_violet = hex_to_rgb("#653BA8")
    c_magenta = hex_to_rgb("#A648C4")
    c_teal = hex_to_rgb("#2EA3B8")
    c_gold = hex_to_rgb("#F8DB84")

    # Swirling nebula ribbons using layered phase-warped waves
    warp = 0.25 * np.sin(u * 2 * math.pi * 3.0 + v * 5.0) + 0.14 * np.cos(u * 2 * math.pi * 5.0 - v * 9.0)
    neb_v = np.clip(0.5 + 0.5 * np.sin((v + warp) * math.pi * 4.5 + u * 2 * math.pi * 2.0), 0.0, 1.0) ** 2.2
    neb_t = np.clip(0.5 + 0.5 * np.cos((v - warp * 1.1) * math.pi * 5.0 - u * 2 * math.pi * 3.0), 0.0, 1.0) ** 2.6
    neb_m = np.clip(neb_v * neb_t * 3.2, 0.0, 1.0)

    albedo = np.broadcast_to(c_deep, (H, W, 3)).copy()
    albedo = albedo * (1.0 - neb_v[:, :, None] * 0.72) + c_violet[None, None, :] * (neb_v[:, :, None] * 0.72)
    albedo = albedo * (1.0 - neb_t[:, :, None] * 0.65) + c_teal[None, None, :] * (neb_t[:, :, None] * 0.65)
    albedo = np.clip(albedo + c_magenta[None, None, :] * (neb_m[:, :, None] * 0.55), 0.0, 1.0)

    emissive = np.clip(albedo * 0.35, 0.0, 1.0)

    # Pinpoint sparkling stars + golden constellation segments!
    for _ in range(280):
        su, sv = rng.uniform(0, 1), rng.uniform(0.06, 0.94)
        du = ((u - su + 0.5) % 1.0) - 0.5
        d = np.hypot(du * 2.0, v - sv)
        rad = rng.uniform(0.0012, 0.0042)
        s_val = np.exp(-((d / rad) ** 2))
        col = c_gold if rng.random() > 0.35 else hex_to_rgb("#E8F6FF")
        albedo = np.clip(albedo + s_val[:, :, None] * col[None, None, :], 0.0, 1.0)
        emissive = np.clip(emissive + s_val[:, :, None] * col[None, None, :] * 1.3, 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_galaxy_shell_albedo_2k.png")
    emi_p = os.path.join(TEX_DIR, "piku_egg_galaxy_shell_emissive_2k.png")
    img_a = save_np_image("PIKU_Galaxy_Albedo", alb_p, albedo, True)
    img_e = save_np_image("PIKU_Galaxy_Emissive", emi_p, emissive, True)

    mat_shell = bpy.data.materials.new("MAT_PIKU_Galaxy_Cosmic_Shell")
    mat_shell.use_nodes = True
    nt = mat_shell.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.32
    bsdf.inputs["Specular IOR Level"].default_value = 0.55
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.35
        bsdf.inputs["Coat Roughness"].default_value = 0.16
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_e = nt.nodes.new("ShaderNodeTexImage"); tex_e.image = img_e
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex_e.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.95
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Shell", mat_shell)

    # 3D Sculpted Metallic-Gold Crescent Moons, 4-Point Stars & Constellation Lines!
    mat_gold = make_simple_pbr("MAT_PIKU_Galaxy_Star_Gold", "#F5D275", roughness=0.22, metallic=0.90, coat=0.25,
                               emission_hex="#F5D275", emission_strength=0.25)
    bm_cel = bmesh.new()
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        # Sculpted crescent moon in lower/upper alternating quadrants
        add_crescent_moon(bm_cel, 0.34 * math.pi, ba + 0.14, radius=0.022, tilt=0.35)
        add_crescent_moon(bm_cel, 0.80 * math.pi, ba - 0.10, radius=0.016, tilt=-0.45)

        # Constellation 4-point star nodes connected by thin golden constellation lines!
        nodes = [
            (0.47 * math.pi, ba - 0.16),
            (0.41 * math.pi, ba - 0.02),
            (0.28 * math.pi, ba - 0.10),
            (0.22 * math.pi, ba + 0.08),
        ]
        for n_phi, n_ang in nodes:
            add_4point_star(bm_cel, n_phi, n_ang, size=0.011)
        add_surface_tube(bm_cel, nodes, lambda t: 0.0016, offset=0.0018, segs=6)
        add_4point_star(bm_cel, 0.76 * math.pi, ba + 0.14, size=0.012)

    bmesh.ops.recalc_face_normals(bm_cel, faces=bm_cel.faces)
    m_cel = bpy.data.meshes.new("Egg_Celestial_Charms_Mesh"); bm_cel.to_mesh(m_cel); bm_cel.free()
    o_cel = bpy.data.objects.new("Egg_Celestial_Charms", m_cel); asset_col.objects.link(o_cel); o_cel.data.materials.append(mat_gold)

    # Shimmering Champagne-Gold Satin Ribbon with deep midnight-indigo stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#E5BD5C", "#1B1D3B", sat_boost=1.22, val_mult=0.82)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0032, clear_v=0.0052)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Galaxy Egg", slug,
        ["textures/piku_egg_galaxy_shell_albedo_2k.png", "textures/piku_egg_galaxy_shell_emissive_2k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 5. CLOUD EGG (PIKU_EGG_CLOUD_V01)
# =========================================================================
def build_cloud_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_CLOUD_V01"
    slug = "cloud"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # Pearlescent pastel sunrise-sky shell texture
    W, H = 1024, 512
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    c_lav = hex_to_rgb("#D2C3EB")
    c_peach = hex_to_rgb("#FAD2C4")
    c_sky = hex_to_rgb("#BBDDF7")
    c_cream = hex_to_rgb("#FFF5DB")

    albedo = c_lav[None, None, :] * (1.0 - v[:, :, None]) + c_sky[None, None, :] * v[:, :, None]
    sunrise = np.exp(-((v - 0.38) / 0.22) ** 2)
    albedo = albedo * (1.0 - sunrise[:, :, None] * 0.55) + c_peach[None, None, :] * (sunrise[:, :, None] * 0.55)
    shimmer = 0.5 + 0.5 * np.sin(u * 2 * math.pi * 4.0 + v * 6.0)
    albedo = np.clip(albedo * 0.92 + c_cream[None, None, :] * (0.08 * shimmer[:, :, None]), 0.0, 1.0)

    alb_p = os.path.join(TEX_DIR, "piku_egg_cloud_sky_albedo_1k.png")
    img_a = save_np_image("PIKU_Cloud_Sky_Albedo", alb_p, albedo, True)

    mat_sky = bpy.data.materials.new("MAT_PIKU_Cloud_Sunrise_Sky")
    mat_sky.use_nodes = True
    nt = mat_sky.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.42
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.45
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    build_base_egg_shell(asset_col, "Egg_Sky_Shell", mat_sky)

    # Plump cotton-candy cloud material (soft matte creamy peach-white with warm subsurface bounce!)
    mat_cloud = bpy.data.materials.new("MAT_PIKU_Cloud_Puffs")
    mat_cloud.use_nodes = True
    ntc = mat_cloud.node_tree; ntc.nodes.clear()
    outc = ntc.nodes.new("ShaderNodeOutputMaterial")
    bsdfc = ntc.nodes.new("ShaderNodeBsdfPrincipled")
    bsdfc.inputs["Roughness"].default_value = 0.85
    bsdfc.inputs["Specular IOR Level"].default_value = 0.08
    if "Sheen Weight" in bsdfc.inputs:
        bsdfc.inputs["Sheen Weight"].default_value = 0.65
    # Gradient from soft blush-peach underside to creamy white cloud tops!
    geom = ntc.nodes.new("ShaderNodeNewGeometry")
    sep = ntc.nodes.new("ShaderNodeSeparateXYZ")
    ramp = ntc.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = hex_to_rgba_linear("#FAD2C0")
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = hex_to_rgba_linear("#FFFBF4")
    ntc.links.new(geom.outputs["Normal"], sep.inputs["Vector"])
    ntc.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    ntc.links.new(ramp.outputs["Color"], bsdfc.inputs["Base Color"])
    ntc.links.new(bsdfc.outputs["BSDF"], outc.inputs["Surface"])

    # Sculpt 10 rich multi-puff 3D cotton-candy cloud banks hugging the egg!
    bm_cl = bmesh.new()
    rng_c = np.random.default_rng(55)
    cloud_banks = [
        (0.28 * math.pi, -math.pi / 2.0 + 0.55, 1.15),
        (0.26 * math.pi, -math.pi / 2.0 - 0.55, 1.10),
        (0.30 * math.pi,  math.pi / 2.0 + 0.55, 1.15),
        (0.28 * math.pi,  math.pi / 2.0 - 0.55, 1.10),
        (0.46 * math.pi,  0.05, 1.05),
        (0.46 * math.pi,  math.pi - 0.05, 1.05),
        (0.77 * math.pi, -math.pi / 2.0 + 0.65, 0.85),
        (0.78 * math.pi, -math.pi / 2.0 - 0.65, 0.85),
        (0.77 * math.pi,  math.pi / 2.0 + 0.60, 0.85),
        (0.78 * math.pi,  math.pi / 2.0 - 0.60, 0.85),
    ]
    puff_offsets = [
        (0.000,  0.008, 0.022),
        (-0.020, 0.000, 0.017),
        ( 0.020, 0.001, 0.018),
        (-0.034,-0.004, 0.013),
        ( 0.034,-0.004, 0.013),
        (-0.010,-0.005, 0.015),
        ( 0.011,-0.005, 0.015),
    ]
    for phi_c, ang_c, sc in cloud_banks:
        pos, nrm, tu, tv = egg_point_and_frame(phi_c, ang_c, offset=-0.003)
        for ox, oy, rad in puff_offsets:
            p_p = pos + tu * (ox * sc) + tv * (oy * sc) + nrm * (rad * 0.35 * sc)
            res = bmesh.ops.create_icosphere(bm_cl, subdivisions=3, radius=rad * sc)
            for vc in res["verts"]:
                # Slightly flattened pillowy cloud puffs hugging surface!
                vc.co = p_p + tu * vc.co.x + tv * (vc.co.y * 0.88) + nrm * (vc.co.z * 0.62)

    for f in bm_cl.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm_cl, faces=bm_cl.faces)
    m_cl = bpy.data.meshes.new("Egg_Sculpted_Clouds_Mesh"); bm_cl.to_mesh(m_cl); bm_cl.free()
    o_cl = bpy.data.objects.new("Egg_Sculpted_Clouds", m_cl); asset_col.objects.link(o_cl); o_cl.data.materials.append(mat_cloud)

    # Tiny golden starlight sparkles tucked between clouds
    mat_star = make_simple_pbr("MAT_PIKU_Cloud_Stars", "#F8DF8A", roughness=0.25, metallic=0.80,
                               emission_hex="#F8DF8A", emission_strength=0.45)
    bm_st = bmesh.new()
    for k in range(10):
        ang = (k / 10.0) * 2.0 * math.pi - math.pi / 2.0 + 0.32
        phi = (0.48 if k % 2 == 0 else 0.84) * math.pi
        add_4point_star(bm_st, phi, ang, size=0.009, offset=0.002)
    bmesh.ops.recalc_face_normals(bm_st, faces=bm_st.faces)
    m_st = bpy.data.meshes.new("Egg_Cloud_Stars_Mesh"); bm_st.to_mesh(m_st); bm_st.free()
    o_st = bpy.data.objects.new("Egg_Cloud_Stars", m_st); asset_col.objects.link(o_st); o_st.data.materials.append(mat_star)

    # Pastel lavender-lilac satin ribbon with pearl-white stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#A988CE", "#FAF7FF", sat_boost=1.22, val_mult=0.78)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0075, clear_v=0.0098)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Cloud Egg", slug,
        ["textures/piku_egg_cloud_sky_albedo_1k.png"] + rib_tex, exposure=0.14
    )


# =========================================================================
# 6. WOODLAND MOSS EGG (PIKU_EGG_MOSS_V01)
# =========================================================================
def build_moss_egg():
    ensure_dirs()
    asset_id = "PIKU_EGG_MOSS_V01"
    slug = "moss"
    scene, asset_col, studio_col = clear_scene_safely(asset_id)

    # Hand-carved furrowed warm woodland bark texture (2K)
    W, H = 2048, 1024
    u = np.linspace(0, 1, W, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    rng = np.random.default_rng(314)
    grain = np.repeat(np.repeat(rng.normal(0, 1, (H // 4, W // 4)).astype(np.float32), 4, axis=0), 4, axis=1)

    furrow = 0.5 + 0.5 * np.sin(u * 2 * math.pi * 24.0 + 0.8 * np.sin(v * math.pi * 6.0) + grain * 0.5)
    furrow2 = 0.5 + 0.5 * np.cos(u * 2 * math.pi * 52.0 - 0.5 * np.sin(v * math.pi * 10.0))
    bark_h = np.clip(0.65 * furrow + 0.35 * furrow2 + grain * 0.08, 0.0, 1.0)

    c_dark_bark = hex_to_rgb("#3F281E")
    c_warm_bark = hex_to_rgb("#7A5440")
    albedo = c_dark_bark[None, None, :] * (1.0 - bark_h[:, :, None]) + c_warm_bark[None, None, :] * bark_h[:, :, None]

    alb_p = os.path.join(TEX_DIR, "piku_egg_moss_bark_albedo_2k.png")
    bmp_p = os.path.join(TEX_DIR, "piku_egg_moss_bark_bump_2k.png")
    img_a = save_np_image("PIKU_Moss_Bark_Albedo", alb_p, albedo, True)
    img_b = save_np_image("PIKU_Moss_Bark_Bump", bmp_p, bark_h, False)

    mat_bark = bpy.data.materials.new("MAT_PIKU_Moss_Bark_Shell")
    mat_bark.use_nodes = True
    nt = mat_bark.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.86
    bsdf.inputs["Specular IOR Level"].default_value = 0.14
    tex_a = nt.nodes.new("ShaderNodeTexImage"); tex_a.image = img_a
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.55
    bump_n.inputs["Distance"].default_value = 0.004
    nt.links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Slightly sculpted bark displacement on shell!
    def bark_disp(phi, ang, u_f, v_f):
        return 0.0022 * math.sin(ang * 24.0 + 0.7 * math.sin(phi * 5.0)) * math.sin(phi)

    build_base_egg_shell(asset_col, "Egg_Bark_Shell", mat_bark, displace_fn=bark_disp)

    # Velvety lush green moss cluster material (two-tone forest moss with soft sheen)
    mat_moss = bpy.data.materials.new("MAT_PIKU_Velvet_Moss")
    mat_moss.use_nodes = True
    ntm = mat_moss.node_tree; ntm.nodes.clear()
    outm = ntm.nodes.new("ShaderNodeOutputMaterial")
    bsdfm = ntm.nodes.new("ShaderNodeBsdfPrincipled")
    bsdfm.inputs["Roughness"].default_value = 0.90
    if "Sheen Weight" in bsdfm.inputs:
        bsdfm.inputs["Sheen Weight"].default_value = 0.75
    tc = ntm.nodes.new("ShaderNodeTexCoord")
    ns = ntm.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 42.0; ns.inputs["Detail"].default_value = 8.0
    rmp = ntm.nodes.new("ShaderNodeValToRGB")
    rmp.color_ramp.elements[0].position = 0.30; rmp.color_ramp.elements[0].color = hex_to_rgba_linear("#356638")
    rmp.color_ramp.elements[1].position = 0.72; rmp.color_ramp.elements[1].color = hex_to_rgba_linear("#7EB358")
    bmp = ntm.nodes.new("ShaderNodeBump"); bmp.inputs["Strength"].default_value = 0.55; bmp.inputs["Distance"].default_value = 0.003
    ntm.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    ntm.links.new(ns.outputs["Fac"], rmp.inputs["Fac"])
    ntm.links.new(rmp.outputs["Color"], bsdfm.inputs["Base Color"])
    ntm.links.new(ns.outputs["Fac"], bmp.inputs["Height"])
    ntm.links.new(bmp.outputs["Normal"], bsdfm.inputs["Normal"])
    ntm.links.new(bsdfm.outputs["BSDF"], outm.inputs["Surface"])

    # Sculpt lush 3D moss tufts crowning top, lower belly, and organic side patches!
    bm_moss = bmesh.new()
    rng_m = np.random.default_rng(99)
    moss_anchors = []
    # Crown moss cap & lower moss bed
    for k in range(14):
        a = (k / 14.0) * 2.0 * math.pi
        moss_anchors.append((0.83 * math.pi + rng_m.uniform(-0.05, 0.05), a, 1.0))
        moss_anchors.append((0.18 * math.pi + rng_m.uniform(-0.04, 0.05), a + 0.2, 1.0))
    # Side organic moss islands
    for q in range(4):
        ba = -math.pi / 2.0 + math.pi / 4.0 + q * (math.pi / 2.0)
        moss_anchors.append((0.46 * math.pi, ba + 0.16, 0.95))
        moss_anchors.append((0.35 * math.pi, ba - 0.18, 0.90))

    for phi_m, ang_m, sc in moss_anchors:
        pos, nrm, tu, tv = egg_point_and_frame(phi_m, ang_m, offset=-0.002)
        for p_i in range(6):
            ox = rng_m.uniform(-0.018, 0.018) * sc
            oy = rng_m.uniform(-0.014, 0.014) * sc
            rad = rng_m.uniform(0.010, 0.017) * sc
            pp = pos + tu * ox + tv * oy + nrm * (rad * 0.35)
            res = bmesh.ops.create_icosphere(bm_moss, subdivisions=2, radius=rad)
            for vm in res["verts"]:
                vm.co = pp + tu * vm.co.x + tv * vm.co.y + nrm * (vm.co.z * 0.65)
    for f in bm_moss.faces: f.smooth = True
    bmesh.ops.recalc_face_normals(bm_moss, faces=bm_moss.faces)
    m_moss = bpy.data.meshes.new("Egg_Velvet_Moss_Mesh"); bm_moss.to_mesh(m_moss); bm_moss.free()
    o_moss = bpy.data.objects.new("Egg_Velvet_Moss", m_moss); asset_col.objects.link(o_moss); o_moss.data.materials.append(mat_moss)

    # Adorable 3D Red-Capped Toadstool Mushrooms with Cream Stems & White Cap Spots!
    mat_cap = make_simple_pbr("MAT_PIKU_Toadstool_Cap", "#D43C38", roughness=0.42, coat=0.25)
    mat_stem = make_simple_pbr("MAT_PIKU_Toadstool_Stem", "#F5E9D3", roughness=0.72)
    mat_dew = make_simple_pbr("MAT_PIKU_Morning_Dew", "#D9F7EA", roughness=0.05, coat=1.0)

    bm_cap, bm_stm, bm_dew = bmesh.new(), bmesh.new(), bmesh.new()
    mush_spots = [
        (0.32 * math.pi, -math.pi / 2.0 + 0.56, 1.05),
        (0.24 * math.pi, -math.pi / 2.0 + 0.34, 0.78),
        (0.30 * math.pi, -math.pi / 2.0 - 0.56, 0.95),
        (0.32 * math.pi,  math.pi / 2.0 + 0.52, 1.00),
        (0.25 * math.pi,  math.pi / 2.0 - 0.50, 0.85),
    ]
    for phi_u, ang_u, sc in mush_spots:
        pos, nrm, tu, tv = egg_point_and_frame(phi_u, ang_u, offset=0.004)
        # Mushroom grows slightly upward (+tv) & outward (+nrm)
        up_m = (nrm * 0.65 + tv * 0.75).normalized()
        s1 = tu
        s2 = up_m.cross(s1).normalized()
        # Cream stem
        stem_h = 0.018 * sc
        res_st = bmesh.ops.create_cone(bm_stm, cap_ends=True, cap_tris=False, segments=12,
                                       radius1=0.0055 * sc, radius2=0.0040 * sc, depth=stem_h)
        for vs in res_st["verts"]:
            vs.co = pos + s1 * vs.co.x + s2 * vs.co.y + up_m * (vs.co.z + stem_h * 0.5)
        # Red domed cap
        cap_c = pos + up_m * (stem_h * 0.95)
        res_cp = bmesh.ops.create_icosphere(bm_cap, subdivisions=3, radius=0.015 * sc)
        for vc in res_cp["verts"]:
            z_dome = vc.co.z * (0.72 if vc.co.z >= 0 else 0.18)
            vc.co = cap_c + s1 * vc.co.x + s2 * vc.co.y + up_m * z_dome
        # Cute raised white spots on the red cap!
        for sp_a, sp_r, sp_z in ((0.0, 0.0, 0.0105), (0.6, 0.0085, 0.0072), (2.4, 0.0085, 0.0072), (4.2, 0.0082, 0.0072)):
            sp_pos = cap_c + s1 * (math.cos(sp_a) * sp_r * sc) + s2 * (math.sin(sp_a) * sp_r * sc) + up_m * (sp_z * sc)
            res_sp = bmesh.ops.create_icosphere(bm_stm, subdivisions=1, radius=0.0028 * sc)
            for vsp in res_sp["verts"]:
                vsp.co += sp_pos

    # Glistening dew drops
    for k in range(8):
        ang = (k / 8.0) * 2.0 * math.pi - math.pi / 2.0 + 0.45
        phi = (0.74 if k % 2 == 0 else 0.44) * math.pi
        pos, nrm, _, _ = egg_point_and_frame(phi, ang, offset=0.005)
        res_dw = bmesh.ops.create_icosphere(bm_dew, subdivisions=2, radius=0.0048)
        for vdw in res_dw["verts"]: vdw.co += pos

    for b in (bm_cap, bm_stm, bm_dew):
        for f in b.faces: f.smooth = True
        bmesh.ops.recalc_face_normals(b, faces=b.faces)

    for nm, bm_x, mat_x in (("Egg_Toadstool_Caps", bm_cap, mat_cap), ("Egg_Toadstool_Stems", bm_stm, mat_stem), ("Egg_Morning_Dew", bm_dew, mat_dew)):
        mx = bpy.data.meshes.new(nm + "_Mesh"); bm_x.to_mesh(mx); bm_x.free()
        ox = bpy.data.objects.new(nm, mx); asset_col.objects.link(ox); ox.data.materials.append(mat_x)

    # Warm Terracotta-Rust Satin Ribbon with cream stitching!
    mat_rib, rib_tex = make_satin_ribbon_material(slug, "#C96238", "#FAF2E3", sat_boost=1.24, val_mult=0.72)
    add_universal_gift_ribbon(asset_col, mat_rib, clear_h=0.0072, clear_v=0.0095)

    return finalize_render_and_export(
        scene, asset_col, studio_col, asset_id, "Woodland Moss Egg", slug,
        ["textures/piku_egg_moss_bark_albedo_2k.png", "textures/piku_egg_moss_bark_bump_2k.png"] + rib_tex, exposure=0.14
    )
