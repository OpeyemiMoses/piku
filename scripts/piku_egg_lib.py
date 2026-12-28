import bpy
import bmesh
import math
import os
import json
import numpy as np
from mathutils import Vector, Matrix

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
TEX_DIR = os.path.join(BASE_DIR, "textures")
SRC_DIR = os.path.join(BASE_DIR, "sources")
EXP_DIR = os.path.join(BASE_DIR, "exports")
PRV_DIR = os.path.join(BASE_DIR, "previews")
MAN_DIR = os.path.join(BASE_DIR, "manifests")

EGG_HEIGHT = 0.36
EGG_MAX_R = 0.138
PHI_RIB = math.acos(1.0 - 2.0 * 0.655)


def ensure_dirs():
    for d in (TEX_DIR, SRC_DIR, EXP_DIR, PRV_DIR, MAN_DIR):
        os.makedirs(d, exist_ok=True)


def clear_scene_safely(asset_id: str):
    """Clears objects/datablocks cleanly without calling read_factory_settings (preserves MCP addon)."""
    scene = bpy.context.scene
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam)
    for lgt in list(bpy.data.lights):
        bpy.data.lights.remove(lgt)

    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    asset_col = bpy.data.collections.new(asset_id)
    scene.collection.children.link(asset_col)
    studio_col = bpy.data.collections.new("Studio_Rig")
    scene.collection.children.link(studio_col)
    return scene, asset_col, studio_col


def egg_rz(phi: float):
    phi = max(0.0, min(math.pi, phi))
    c = math.cos(phi)
    s = math.sin(phi)
    z = 0.5 * EGG_HEIGHT * (1.0 - c)
    asym = 1.0 + 0.145 * c - 0.025 * (c * c)
    r = EGG_MAX_R * s * asym
    return max(0.0, r), z


def egg_normal_2d(phi: float):
    if phi <= 1e-4:
        return 0.0, -1.0
    if phi >= math.pi - 1e-4:
        return 0.0, 1.0
    eps = 1e-3
    r0, z0 = egg_rz(max(0.0, phi - eps))
    r1, z1 = egg_rz(min(math.pi, phi + eps))
    dr, dz = r1 - r0, z1 - z0
    ln = math.hypot(dz, dr) or 1.0
    return dz / ln, -dr / ln


def egg_point_and_frame(phi: float, ang: float, offset: float = 0.0):
    """Return (world_pos, outward_normal, tangent_u, tangent_v_up) on egg surface."""
    r, z = egg_rz(phi)
    nr, nz = egg_normal_2d(phi)
    ca, sa = math.cos(ang), math.sin(ang)
    nrm = Vector((nr * ca, nr * sa, nz)).normalized()
    pos = Vector((r * ca, r * sa, z)) + nrm * offset
    tu = Vector((-sa, ca, 0.0)).normalized()
    tv = nrm.cross(tu).normalized()
    if tv.z < 0:
        tv = -tv
    return pos, nrm, tu, tv


def hex_to_rgb(h: str):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def hex_to_rgba_linear(h: str):
    rgb = hex_to_rgb(h)
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return (float(lin[0]), float(lin[1]), float(lin[2]), 1.0)


def save_np_image(name: str, filepath: str, arr: np.ndarray, is_color: bool = True):
    hi, wi = arr.shape[:2]
    img = bpy.data.images.new(name, width=wi, height=hi, alpha=False, float_buffer=False)
    rgba = np.ones((hi, wi, 4), dtype=np.float32)
    if is_color:
        rgba[:, :, :3] = np.clip(arr, 0.0, 1.0)
    else:
        g = np.clip(arr, 0.0, 1.0)
        rgba[:, :, 0] = g
        rgba[:, :, 1] = g
        rgba[:, :, 2] = g
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = filepath
    img.file_format = 'PNG'
    if not is_color:
        img.colorspace_settings.name = 'Non-Color'
    img.save()
    img.pack()
    return img


def build_base_egg_shell(asset_col, name: str, mat, segs_u=72, segs_v=56, radius_scale=1.0, displace_fn=None):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = []
    v_bot = bm.verts.new((0.0, 0.0, EGG_HEIGHT * 0.5 * (1.0 - radius_scale)))
    for iv in range(1, segs_v):
        phi = (iv / segs_v) * math.pi
        r, z = egg_rz(phi)
        r_s = r * radius_scale
        z_s = EGG_HEIGHT * 0.5 + (z - EGG_HEIGHT * 0.5) * radius_scale
        v_coord = z / EGG_HEIGHT
        ring = []
        for iu in range(segs_u):
            ang = (iu / segs_u) * 2.0 * math.pi - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            dr = displace_fn(phi, ang, iu / segs_u, v_coord) if displace_fn else 0.0
            rr = max(0.001, r_s + dr)
            ring.append(bm.verts.new((rr * ca, rr * sa, z_s)))
        rings.append((v_coord, ring))
    v_top = bm.verts.new((0.0, 0.0, EGG_HEIGHT * 0.5 * (1.0 + radius_scale)))

    t0, r0 = rings[0]
    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        f = bm.faces.new((v_bot, r0[iun], r0[iu]))
        f.smooth = True
        u0, u1 = iu / segs_u, (iu + 1) / segs_u
        f.loops[0][uv_layer].uv = ((u0 + u1) * 0.5, 0.0)
        f.loops[1][uv_layer].uv = (u1, t0)
        f.loops[2][uv_layer].uv = (u0, t0)

    for ir in range(len(rings) - 1):
        ta, ra = rings[ir]
        tb, rb = rings[ir + 1]
        for iu in range(segs_u):
            iun = (iu + 1) % segs_u
            f = bm.faces.new((ra[iu], ra[iun], rb[iun], rb[iu]))
            f.smooth = True
            u0, u1 = iu / segs_u, (iu + 1) / segs_u
            f.loops[0][uv_layer].uv = (u0, ta)
            f.loops[1][uv_layer].uv = (u1, ta)
            f.loops[2][uv_layer].uv = (u1, tb)
            f.loops[3][uv_layer].uv = (u0, tb)

    tn, rn = rings[-1]
    for iu in range(segs_u):
        iun = (iu + 1) % segs_u
        f = bm.faces.new((rn[iu], rn[iun], v_top))
        f.smooth = True
        u0, u1 = iu / segs_u, (iu + 1) / segs_u
        f.loops[0][uv_layer].uv = (u0, tn)
        f.loops[1][uv_layer].uv = (u1, tn)
        f.loops[2][uv_layer].uv = ((u0 + u1) * 0.5, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    asset_col.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def make_satin_ribbon_material(slug: str, ribbon_hex: str, stitch_hex: str, sat_boost=1.22, val_mult=0.72, roughness=0.30):
    RW, RH = 1024, 256
    ru = np.linspace(0.0, 1.0, RW, endpoint=False, dtype=np.float32)[None, :]
    rv = np.linspace(0.0, 1.0, RH, dtype=np.float32)[:, None]

    base_c = hex_to_rgb(ribbon_hex)
    stitch_c = hex_to_rgb(stitch_hex)

    rib_albedo = np.broadcast_to(base_c, (RH, RW, 3)).copy()
    width_shade = 1.0 + 0.08 * np.cos((rv - 0.5) * math.pi * 1.8) - 0.12 * np.exp(-((np.abs(rv - 0.5) - 0.46) / 0.05) ** 2)
    weave = 0.012 * np.sin(ru * 2.0 * math.pi * 240.0) * np.sin(rv * 2.0 * math.pi * 40.0)
    rib_albedo = np.clip(rib_albedo * width_shade[:, :, None] + weave[:, :, None], 0.0, 1.0)
    rib_bump = np.full((RH, RW), 0.50, dtype=np.float32) + weave * 3.0

    dash = (np.sin(ru * 2.0 * math.pi * 64.0) > 0.14).astype(np.float32)
    stitch_edge = (np.exp(-((rv - 0.13) / 0.016) ** 2) + np.exp(-((rv - 0.87) / 0.016) ** 2)) * dash
    rib_albedo = rib_albedo * (1.0 - stitch_edge[:, :, None] * 0.80) + stitch_c[None, None, :] * (stitch_edge[:, :, None] * 0.80)
    rib_bump = np.clip(rib_bump + stitch_edge * 0.28, 0.0, 1.0)

    alb_path = os.path.join(TEX_DIR, f"piku_egg_{slug}_ribbon_albedo_1k.png")
    bmp_path = os.path.join(TEX_DIR, f"piku_egg_{slug}_ribbon_bump_1k.png")
    img_a = save_np_image(f"PIKU_{slug}_Ribbon_Albedo", alb_path, rib_albedo, True)
    img_b = save_np_image(f"PIKU_{slug}_Ribbon_Bump", bmp_path, rib_bump, False)

    mat = bpy.data.materials.new(f"MAT_PIKU_{slug}_Satin_Ribbon")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Specular IOR Level"].default_value = 0.58
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.78
        bsdf.inputs["Sheen Roughness"].default_value = 0.32
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.12

    tex_c = nt.nodes.new("ShaderNodeTexImage"); tex_c.image = img_a
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = sat_boost
    hsv.inputs["Value"].default_value = val_mult
    tex_b = nt.nodes.new("ShaderNodeTexImage"); tex_b.image = img_b
    bump_n = nt.nodes.new("ShaderNodeBump")
    bump_n.inputs["Strength"].default_value = 0.24
    bump_n.inputs["Distance"].default_value = 0.0015

    nt.links.new(tex_c.outputs["Color"], hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_b.outputs["Color"], bump_n.inputs["Height"])
    nt.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, [f"textures/piku_egg_{slug}_ribbon_albedo_1k.png", f"textures/piku_egg_{slug}_ribbon_bump_1k.png"]


def add_universal_gift_ribbon(asset_col, mat_ribbon, clear_h=0.0045, clear_v=0.0068):
    """Builds horizontal & vertical wraps, plump knot, sculpted bow loops & dovetail tails with zero clipping."""
    RIB_W = 0.026
    RIB_THICK = 0.0038

    def make_strip(name, spine_pts, normals, binormals, width, thickness, u_repeat=4.0):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        n = len(spine_pts)
        profile = [
            (-0.50, 0.15, 0.00),
            (-0.44, 0.90, 0.08),
            ( 0.00, 1.05, 0.50),
            ( 0.44, 0.90, 0.92),
            ( 0.50, 0.15, 1.00),
            ( 0.44, 0.00, 0.92),
            (-0.44, 0.00, 0.08),
        ]
        np_p = len(profile)
        rings = [[bm.verts.new(spine_pts[i] + binormals[i] * (s * width) + normals[i] * (h * thickness))
                  for s, h, _ in profile] for i in range(n)]
        closed = (spine_pts[0] - spine_pts[-1]).length < 1e-4
        seg_count = n - 1
        for i in range(seg_count):
            r0 = rings[i]
            r1 = rings[0] if (closed and i == seg_count - 1) else rings[i + 1]
            u0, u1 = (i / seg_count) * u_repeat, ((i + 1) / seg_count) * u_repeat
            for j in range(np_p):
                jn = (j + 1) % np_p
                f = bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])); f.smooth = True
                v0, v1 = profile[j][2], profile[jn][2]
                f.loops[0][uv_layer].uv = (u0, v0); f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1); f.loops[3][uv_layer].uv = (u0, v1)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name + "_Mesh"); bm.to_mesh(mesh); bm.free()
        obj = bpy.data.objects.new(name, mesh)
        asset_col.objects.link(obj); obj.data.materials.append(mat_ribbon)
        return obj

    pts_h, nrm_h, bn_h = [], [], []
    r_h, z_h = egg_rz(PHI_RIB)
    nr_h, nz_h = egg_normal_2d(PHI_RIB)
    for i in range(81):
        ang = (i / 80.0) * 2.0 * math.pi - math.pi / 2.0
        ca, sa = math.cos(ang), math.sin(ang)
        nrm = Vector((nr_h * ca, nr_h * sa, nz_h)).normalized()
        pos = Vector((r_h * ca, r_h * sa, z_h)) + nrm * clear_h
        tang = Vector((-sa, ca, 0.0)).normalized()
        bn = nrm.cross(tang).normalized()
        pts_h.append(pos); nrm_h.append(nrm); bn_h.append(bn)
    rib_h = make_strip("Gift_Ribbon_Horizontal", pts_h, nrm_h, bn_h, RIB_W, RIB_THICK, 5.0)

    pts_v, nrm_v, bn_v = [], [], []
    for i in range(113):
        ang = (i / 112.0) * 2.0 * math.pi
        if ang <= math.pi:
            phi = ang; side = -1.0
        else:
            phi = 2.0 * math.pi - ang; side = 1.0
        r, z = egg_rz(phi)
        nr, nz = egg_normal_2d(phi)
        nrm = Vector((0.0, side * nr, nz)).normalized()
        pos = Vector((0.0, side * r, z)) + nrm * clear_v
        pts_v.append(pos); nrm_v.append(nrm); bn_v.append(Vector((1.0, 0.0, 0.0)))
    rib_v = make_strip("Gift_Ribbon_Vertical", pts_v, nrm_v, bn_v, RIB_W, RIB_THICK, 6.0)

    bow_r, bow_z = egg_rz(PHI_RIB)
    nr_b, nz_b = egg_normal_2d(PHI_RIB)
    bow_nrm = Vector((0.0, -nr_b, nz_b)).normalized()
    bow_origin = Vector((0.0, -bow_r, bow_z)) + bow_nrm * (clear_v + RIB_THICK + 0.002)
    bow_right = Vector((1.0, 0.0, 0.0))
    bow_up = bow_right.cross(bow_nrm).normalized()
    def b2w(lx, ly, lz):
        return bow_origin + bow_right * lx + bow_nrm * ly + bow_up * lz

    # Center knot
    bm_k = bmesh.new()
    bmesh.ops.create_icosphere(bm_k, subdivisions=3, radius=1.0)
    for vk in bm_k.verts:
        vk.co.x *= 0.0145; vk.co.y = vk.co.y * 0.0115 + 0.0065; vk.co.z *= 0.0175
        vk.co.x *= 1.0 - 0.12 * math.exp(-((vk.co.z) / 0.008) ** 2)
        vk.co = b2w(vk.co.x, vk.co.y, vk.co.z)
    uv_k = bm_k.loops.layers.uv.new("UVMap")
    for f in bm_k.faces:
        f.smooth = True
        for lp in f.loops: lp[uv_k].uv = (lp.vert.co.z * 8.0, lp.vert.co.x * 10.0 + 0.5)
    bmesh.ops.recalc_face_normals(bm_k, faces=bm_k.faces)
    mk = bpy.data.meshes.new("Gift_Bow_Knot_Mesh"); bm_k.to_mesh(mk); bm_k.free()
    bow_knot = bpy.data.objects.new("Gift_Bow_Knot", mk)
    asset_col.objects.link(bow_knot); bow_knot.data.materials.append(mat_ribbon)

    def build_loop(name, side_sign):
        bm = bmesh.new(); uv_layer = bm.loops.layers.uv.new("UVMap")
        steps_s, steps_w = 44, 12
        rings = []
        for i in range(steps_s + 1):
            s = i / steps_s; th = s * 2.0 * math.pi; reach = 0.5 - 0.5 * math.cos(th)
            lx = side_sign * (0.004 + 0.074 * (reach ** 0.72))
            ly = 0.008 + 0.015 * math.sin(th) + 0.010 * (reach ** 1.1)
            lz = 0.010 * (reach ** 0.9) + 0.006 * math.sin(th)
            th2 = ((i + 0.25) / steps_s) * 2.0 * math.pi; reach2 = 0.5 - 0.5 * math.cos(th2)
            lx2 = side_sign * (0.004 + 0.074 * (reach2 ** 0.72))
            ly2 = 0.008 + 0.015 * math.sin(th2) + 0.010 * (reach2 ** 1.1)
            lz2 = 0.010 * (reach2 ** 0.9) + 0.006 * math.sin(th2)
            tang = Vector((lx2 - lx, ly2 - ly, lz2 - lz)).normalized()
            lobe_w = 0.015 + 0.036 * (reach ** 0.65)
            w_dir = Vector((side_sign * 0.14 * reach, 0.10, 1.0)).normalized()
            out_nrm = tang.cross(w_dir).normalized()
            if out_nrm.dot(Vector((lx - side_sign * 0.042, ly - 0.012, lz - 0.006))) < 0: out_nrm = -out_nrm
            w_dir = out_nrm.cross(tang).normalized()
            if w_dir.z < 0: w_dir = -w_dir
            thick = 0.0038; rf, rb = [], []
            for j in range(steps_w + 1):
                vf = j / steps_w; w_off = (vf - 0.5) * lobe_w
                cup = 0.0045 * math.cos((vf - 0.5) * math.pi) * (0.4 + 0.6 * reach)
                pleat = -0.0022 * math.cos((vf - 0.5) * math.pi * 2.0) * (1.0 - reach)
                p_mid = Vector((lx, ly, lz)) + w_dir * w_off + out_nrm * (cup + pleat)
                rf.append((bm.verts.new(b2w(*(p_mid + out_nrm * (thick * 0.5)))), vf))
                rb.append((bm.verts.new(b2w(*(p_mid - out_nrm * (thick * 0.5)))), vf))
            rings.append((s, rf, rb))
        for i in range(steps_s):
            s0, rf0, rb0 = rings[i]; s1, rf1, rb1 = rings[i + 1]; u0, u1 = s0 * 2.4, s1 * 2.4
            for j in range(steps_w):
                f1 = bm.faces.new((rf0[j][0], rf1[j][0], rf1[j+1][0], rf0[j+1][0])); f1.smooth = True
                f1.loops[0][uv_layer].uv = (u0, rf0[j][1]); f1.loops[1][uv_layer].uv = (u1, rf1[j][1])
                f1.loops[2][uv_layer].uv = (u1, rf1[j+1][1]); f1.loops[3][uv_layer].uv = (u0, rf0[j+1][1])
                f2 = bm.faces.new((rb0[j+1][0], rb1[j+1][0], rb1[j][0], rb0[j][0])); f2.smooth = True
                f2.loops[0][uv_layer].uv = (u0, rb0[j+1][1]); f2.loops[1][uv_layer].uv = (u1, rb1[j+1][1])
                f2.loops[2][uv_layer].uv = (u1, rb1[j][1]); f2.loops[3][uv_layer].uv = (u0, rb0[j][1])
            for e_idx in (0, steps_w):
                fe = bm.faces.new((rf0[e_idx][0], rb0[e_idx][0], rb1[e_idx][0], rf1[e_idx][0])); fe.smooth = True
                for lp in fe.loops: lp[uv_layer].uv = (u0, 0.0 if e_idx == 0 else 1.0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name + "_Mesh"); bm.to_mesh(mesh); bm.free()
        obj = bpy.data.objects.new(name, mesh)
        asset_col.objects.link(obj); obj.data.materials.append(mat_ribbon)
        return obj

    def build_tail(name, side_sign):
        bm = bmesh.new(); uv_layer = bm.loops.layers.uv.new("UVMap")
        steps_s, steps_w = 24, 8; rings = []
        for i in range(steps_s + 1):
            s = i / steps_s
            phi_e = PHI_RIB - 0.05 - s * 0.62
            ang = -math.pi / 2.0 + side_sign * (0.04 + s * 0.36)
            r_e, z_e = egg_rz(phi_e); nr_e, nz_e = egg_normal_2d(phi_e)
            ca, sa = math.cos(ang), math.sin(ang)
            nrm = Vector((nr_e * ca, nr_e * sa, nz_e)).normalized()
            lift = clear_v + 0.0085 + 0.007 * math.sin(s * math.pi * 0.85) + 0.004 * s
            center = Vector((r_e * ca, r_e * sa, z_e)) + nrm * lift
            side_vec = Vector((-sa, ca, 0.0)).normalized()
            down_vec = side_vec.cross(nrm).normalized()
            if down_vec.z > 0: down_vec = -down_vec
            tail_w = 0.013 + 0.024 * (s ** 0.72); thick = 0.0034; rf, rb = [], []
            for j in range(steps_w + 1):
                vf = j / steps_w; w_off = (vf - 0.5) * tail_w
                v_notch = -0.020 * ((s - 0.76) / 0.24) * (1.0 - abs(vf - 0.5) * 2.0) if s > 0.76 else 0.0
                curl = 0.0020 * math.cos((vf - 0.5) * math.pi)
                p_mid = center + side_vec * w_off + down_vec * v_notch + nrm * curl
                rf.append((bm.verts.new(p_mid + nrm * (thick * 0.5)), vf))
                rb.append((bm.verts.new(p_mid - nrm * (thick * 0.5)), vf))
            rings.append((s, rf, rb))
        for i in range(steps_s):
            s0, rf0, rb0 = rings[i]; s1, rf1, rb1 = rings[i + 1]; u0, u1 = s0 * 1.6, s1 * 1.6
            for j in range(steps_w):
                f1 = bm.faces.new((rf0[j][0], rf0[j+1][0], rf1[j+1][0], rf1[j][0])); f1.smooth = True
                f1.loops[0][uv_layer].uv = (u0, rf0[j][1]); f1.loops[1][uv_layer].uv = (u0, rf0[j+1][1])
                f1.loops[2][uv_layer].uv = (u1, rf1[j+1][1]); f1.loops[3][uv_layer].uv = (u1, rf1[j][1])
                f2 = bm.faces.new((rb0[j+1][0], rb0[j][0], rb1[j][0], rb1[j+1][0])); f2.smooth = True
                f2.loops[0][uv_layer].uv = (u0, rb0[j+1][1]); f2.loops[1][uv_layer].uv = (u0, rb0[j][1])
                f2.loops[2][uv_layer].uv = (u1, rb1[j][1]); f2.loops[3][uv_layer].uv = (u1, rb1[j+1][1])
            for e_idx in (0, steps_w):
                fe = bm.faces.new((rf0[e_idx][0], rf1[e_idx][0], rb1[e_idx][0], rb0[e_idx][0])); fe.smooth = True
                for lp in fe.loops: lp[uv_layer].uv = (u0, 0.0 if e_idx == 0 else 1.0)
        _, rf_end, rb_end = rings[-1]
        for j in range(steps_w):
            ft = bm.faces.new((rf_end[j][0], rf_end[j+1][0], rb_end[j+1][0], rb_end[j][0]))
            for lp in ft.loops: lp[uv_layer].uv = (1.6, 0.5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name + "_Mesh"); bm.to_mesh(mesh); bm.free()
        obj = bpy.data.objects.new(name, mesh)
        asset_col.objects.link(obj); obj.data.materials.append(mat_ribbon)
        return obj

    return [rib_h, rib_v, bow_knot, build_loop("Gift_Bow_Loop_L", -1.0), build_loop("Gift_Bow_Loop_R", 1.0),
            build_tail("Gift_Bow_Tail_L", -1.0), build_tail("Gift_Bow_Tail_R", 1.0)]


def finalize_render_and_export(scene, asset_col, studio_col, asset_id: str, asset_name: str, slug: str, textures_list, exposure=0.14):
    # Parent everything cleanly under ROOT and rest bottom cleanly on Z = 0.000
    root_empty = bpy.data.objects.new(asset_id + "_ROOT", None)
    root_empty.empty_display_type = 'PLAIN_AXES'
    root_empty.empty_display_size = 0.08
    asset_col.objects.link(root_empty)
    for obj in list(asset_col.objects):
        if obj != root_empty and obj.parent is None:
            obj.parent = root_empty

    bpy.context.view_layer.update()
    min_z = 999.0
    for obj in asset_col.objects:
        if obj.type == 'MESH':
            for corner in obj.bound_box:
                wz = (obj.matrix_world @ Vector(corner)).z
                if wz < min_z:
                    min_z = wz
    root_empty.location.z = -min_z
    bpy.context.view_layer.update()

    # Warm cream studio backdrop
    world = bpy.data.worlds.new("PIKU_Studio_World")
    scene.world = world
    world.use_nodes = True
    wn = world.node_tree.nodes; wn.clear()
    w_out = wn.new("ShaderNodeOutputWorld")
    w_bg = wn.new("ShaderNodeBackground")
    w_bg.inputs["Color"].default_value = (1.0, 0.965, 0.905, 1.0)
    w_bg.inputs["Strength"].default_value = 0.95
    world.node_tree.links.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    bm_f = bmesh.new()
    bmesh.ops.create_circle(bm_f, cap_ends=True, radius=2.5, segments=48)
    m_floor = bpy.data.meshes.new("Studio_Floor_Mesh"); bm_f.to_mesh(m_floor); bm_f.free()
    floor_obj = bpy.data.objects.new("Studio_Floor", m_floor)
    studio_col.objects.link(floor_obj)
    mat_floor = bpy.data.materials.new("MAT_Studio_Floor")
    mat_floor.use_nodes = True
    f_bsdf = mat_floor.node_tree.nodes.get("Principled BSDF")
    f_bsdf.inputs["Base Color"].default_value = (0.985, 0.955, 0.900, 1.0)
    f_bsdf.inputs["Roughness"].default_value = 0.98
    f_bsdf.inputs["Specular IOR Level"].default_value = 0.0
    floor_obj.data.materials.append(mat_floor)

    def add_area(name, loc, target, energy, size, color):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy; ld.size = size; ld.color = color
        lo = bpy.data.objects.new(name, ld)
        studio_col.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat('-Z', 'Y').to_euler()
        return lo

    tgt = (0.0, 0.0, EGG_HEIGHT * 0.5)
    add_area("Key_Light", (-0.95, -1.10, 1.25), tgt, 75.0, 1.0, (1.0, 0.97, 0.93))
    add_area("Fill_Light", (1.20, -0.80, 0.70), tgt, 26.0, 1.5, (0.95, 0.97, 1.0))
    add_area("Rim_Light", (0.20, 1.20, 1.00), tgt, 30.0, 0.9, (1.0, 0.98, 0.94))

    cam_data = bpy.data.cameras.new("Studio_Camera")
    cam_data.lens = 72.0
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    studio_col.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Punchy'
    scene.view_settings.exposure = exposure

    def point_cam(loc, t_pt):
        cam_obj.location = Vector(loc)
        cam_obj.rotation_euler = (Vector(t_pt) - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()

    views = {
        "three_quarter": (-0.42, -0.84, 0.24),
        "front": (0.0, -0.94, 0.20),
        "side": (0.94, 0.0, 0.20),
        "back": (0.0, 0.94, 0.20),
    }
    previews = {}
    for vname, loc in views.items():
        point_cam(loc, (0.0, 0.0, 0.185))
        out_path = os.path.join(PRV_DIR, f"piku_egg_{slug}_v01_render_{vname}.png")
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        previews[vname] = out_path

    point_cam((-0.42, -0.84, 0.24), (0.0, 0.0, 0.185))

    blend_path = os.path.join(SRC_DIR, f"{asset_id}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    bpy.ops.object.select_all(action='DESELECT')
    total_verts = 0; total_polys = 0
    mats = set()
    for obj in asset_col.objects:
        obj.select_set(True)
        if obj.type == 'MESH':
            total_verts += len(obj.data.vertices)
            total_polys += len(obj.data.polygons)
            for m in obj.data.materials:
                if m: mats.add(m.name)

    glb_path = os.path.join(EXP_DIR, f"{asset_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path, export_format='GLB', use_selection=True,
        export_apply=True, export_texcoords=True, export_normals=True, export_materials='EXPORT',
    )

    prev_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    imp_objs = [o for o in bpy.data.objects if o not in prev_objs]
    imp_count = len(imp_objs)
    for o in imp_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    manifest = {
        "assetId": asset_id,
        "assetName": asset_name,
        "category": "Eggs, Hatching and Incubation",
        "version": "1.0.0",
        "blenderSource": f"sources/{asset_id}.blend",
        "runtimeExport": f"exports/{asset_id}.glb",
        "units": "meters",
        "dimensionsMeters": {"width": round(EGG_MAX_R * 2, 3), "depth": round(EGG_MAX_R * 2, 3), "height": EGG_HEIGHT},
        "geometry": {"vertices": total_verts, "polygons": total_polys, "modularParts": [o.name for o in asset_col.objects]},
        "materials": sorted(list(mats)),
        "textures": textures_list,
        "previews": {k: f"previews/piku_egg_{slug}_v01_render_{k}.png" for k in views},
        "rigging": None,
        "attachmentPoints": [f"{asset_id}_ROOT (origin at bottom center 0,0,0)"],
        "validation": {
            "glbReimportSuccess": imp_count > 0,
            "importedObjectCount": imp_count,
            "glbSizeBytes": os.path.getsize(glb_path),
        },
    }
    with open(os.path.join(MAN_DIR, f"{asset_id}.json"), "w") as f:
        json.dump(manifest, f, indent=2)

    return {
        "ok": True,
        "assetId": asset_id,
        "verts": total_verts,
        "polys": total_polys,
        "glbKB": round(os.path.getsize(glb_path) / 1024, 1),
        "importedCount": imp_count,
        "heroRender": previews["three_quarter"],
    }
