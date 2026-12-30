"""
PIKU: Natural Seamless 2.5D Eyelid Rig Upgrade v3 (All 37 Companion & Outfit Models)
Fixes unnatural pasted-on eyelids with studio-grade Pixar/Nintendo 2.5D facial craft:
- Detects the FULL eye bounds (iris + white sclera + outer lash) on each character's curved face.
- Builds a smooth single-surface spherical-conformal eyelid dome (+4.5mm uniform clearance so
  curved eyeballs never poke through, ZERO blocky SOLIDIFY, ZERO floating dashed lash geometry!).
- Generates a 256x256 RGBA hand-painted eyelid texture per eye by radially sampling the
  character's OWN surrounding fur texture + soft painterly fur strokes + subtle 3D lid shading +
  a crisp anti-aliased curved sleeping lash arc with cute outer flick painted directly in-texture,
  AND a smooth radial ALPHA FEATHER (1.0 over the full eye -> 0.0 around the outer rim) so the
  closed eyelid melts seamlessly into the character's fur with ZERO hard border or sticker edge!
- Upper-brow pivot for natural top-down blinking; keys eyelid_L/eyelid_R across ALL 20 canonical
  NLA tracks (strictly open on all movement/awake clips, smooth quick blink in idle/eat/stretch/shy,
  peacefully closed in sleep), purges orphan actions, and exports clean NLA_TRACKS .glb files.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Matrix

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
SOURCES_DIR = os.path.join(BASE_DIR, "sources")
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
QC_DIR = os.path.join(BASE_DIR, "previews", "natural_eyes_qc")
os.makedirs(QC_DIR, exist_ok=True)


def get_base_color_image(mesh_obj):
    for mat in mesh_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image:
                return node.image
    return None


def make_texture_sampler(mesh_obj):
    img = get_base_color_image(mesh_obj)
    if img is None:
        return None, None
    W, H = img.size
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape((H, W, 4))

    me = mesh_obj.data
    me.calc_loop_triangles()
    uv_layer = me.uv_layers.active.data if me.uv_layers.active else None
    if uv_layer is None:
        return None, None

    poly_tris = {}
    for lt in me.loop_triangles:
        poly_tris.setdefault(lt.polygon_index, []).append(lt)

    mw = mesh_obj.matrix_world
    mw_inv = mw.inverted()

    def sample_srgb_at_hit(local_pt, poly_idx):
        tris = poly_tris.get(poly_idx, [])
        for lt in tris:
            v0 = me.vertices[lt.vertices[0]].co
            v1 = me.vertices[lt.vertices[1]].co
            v2 = me.vertices[lt.vertices[2]].co
            e0 = v1 - v0
            e1 = v2 - v0
            ep = local_pt - v0
            d00 = e0.dot(e0)
            d01 = e0.dot(e1)
            d11 = e1.dot(e1)
            d20 = ep.dot(e0)
            d21 = ep.dot(e1)
            denom = d00 * d11 - d01 * d01
            if abs(denom) < 1e-12:
                continue
            b1 = (d11 * d20 - d01 * d21) / denom
            b2 = (d00 * d21 - d01 * d20) / denom
            b0 = 1.0 - b1 - b2
            if b0 >= -0.05 and b1 >= -0.05 and b2 >= -0.05:
                uv0 = uv_layer[lt.loops[0]].uv
                uv1 = uv_layer[lt.loops[1]].uv
                uv2 = uv_layer[lt.loops[2]].uv
                u = (b0 * uv0.x + b1 * uv1.x + b2 * uv2.x) % 1.0
                v = (b0 * uv0.y + b1 * uv1.y + b2 * uv2.y) % 1.0
                ix = int(np.clip(round(u * (W - 1)), 0, W - 1))
                iy = int(np.clip(round(v * (H - 1)), 0, H - 1))
                return px[iy, ix, :3].copy()
        poly = me.polygons[poly_idx]
        uv = uv_layer[poly.loop_indices[0]].uv
        ix = int(np.clip(round((uv.x % 1.0) * (W - 1)), 0, W - 1))
        iy = int(np.clip(round((uv.y % 1.0) * (H - 1)), 0, H - 1))
        return px[iy, ix, :3].copy()

    def sample_world_srgb(world_pt, fallback_srgb):
        ok, loc_l, _, poly_i = mesh_obj.closest_point_on_mesh(mw_inv @ world_pt)
        if not ok:
            return fallback_srgb
        srgb = sample_srgb_at_hit(loc_l, poly_i)
        return tuple(float(np.clip(c, 0.0, 1.0)) for c in srgb)

    return sample_srgb_at_hit, sample_world_srgb


def sample_face_eyes(mesh_obj, head_z0, head_z1, skull_cx, asset_id=""):
    sample_srgb_at_hit, sample_world_srgb = make_texture_sampler(mesh_obj)
    if sample_srgb_at_hit is None:
        return None

    mw = mesh_obj.matrix_world
    mw_inv = mw.inverted()
    ray_dir_local = (mw_inv.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()

    aid_up = asset_id.upper()
    if "YETI_SNOW_PARKA" in aid_up:
        # Thick shearling parka collar lowers head_z0 to ~0.50m while true eyes sit consistently at 0.66..0.78m
        z_lo = 0.655
        z_hi = 0.785
    elif "HONEY_PANDA_BAKERY_FULL" in aid_up:
        z_lo = head_z0 - 0.015
        z_hi = head_z0 + 0.085
    elif "HONEY_PANDA_BAKERY_HAT" in aid_up:
        z_lo = head_z0 + 0.050
        z_hi = head_z0 + 0.128
    else:
        z_lo = head_z0 + (0.072 if "ANCIENT_GRIFFIN" in aid_up else 0.050)
        z_hi = head_z0 + (0.146 if "OCEAN_OTTER" in aid_up else 0.175)
    xs = np.linspace(skull_cx - 0.165, skull_cx + 0.165, 75)
    zs = np.linspace(z_lo, z_hi, 44)

    bridge_ys = []
    for zt in np.linspace(z_lo + 0.02, z_hi - 0.02, 8):
        hit, loc_l, _, _ = mesh_obj.ray_cast(mw_inv @ Vector((skull_cx, -1.2, float(zt))), ray_dir_local)
        if hit:
            bridge_ys.append(float((mw @ loc_l).y))
    y_bridge = float(np.median(bridge_ys)) if bridge_ys else -0.15

    # Also sample angular rays (+/- 28 deg yaw) so we catch the OUTER corner of wrap-around eyes!
    dark_L, dark_R = [], []
    fur_samples = []

    for yaw_deg in (0.0, -24.0, 24.0):
        ang = math.radians(yaw_deg)
        rdir_w = Vector((math.sin(ang), math.cos(ang), 0.0)).normalized()
        rdir_l = (mw_inv.to_3x3() @ rdir_w).normalized()
        for x in xs:
            dx_base = float(x) - skull_cx
            if yaw_deg > 0 and dx_base > -0.02:
                continue
            if yaw_deg < 0 and dx_base < 0.02:
                continue
            for z in zs:
                orig_w = Vector((float(x) - math.sin(ang) * 1.1, -math.cos(ang) * 1.1, float(z)))
                hit, loc_l, _, poly_i = mesh_obj.ray_cast(mw_inv @ orig_w, rdir_l)
                if not hit:
                    continue
                loc_w = mw @ loc_l
                if loc_w.y < y_bridge - 0.050:
                    continue
                rgb = sample_srgb_at_hit(loc_l, poly_i)
                lum = float(0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2])
                dx = float(loc_w.x) - skull_cx
                # Iris/pupil/upper-lash dark pixels in eye band
                if lum < 0.28 and 0.026 < abs(dx) < 0.155:
                    if dx > 0:
                        dark_L.append((loc_w.x, loc_w.y, loc_w.z))
                    else:
                        dark_R.append((loc_w.x, loc_w.y, loc_w.z))
                elif yaw_deg == 0.0 and lum > 0.30 and abs(dx) < 0.025 and z > z_lo + 0.030:
                    fur_samples.append(rgb)

    if len(dark_L) >= 10 and len(dark_R) >= 10:
        arrL = np.array(dark_L)
        arrR = np.array(dark_R)
        xL_min, xL_max = float(np.percentile(arrL[:, 0], 2)), float(np.percentile(arrL[:, 0], 98))
        xR_min, xR_max = float(np.percentile(arrR[:, 0], 2)), float(np.percentile(arrR[:, 0], 98))
        zL_min, zL_max = float(np.percentile(arrL[:, 2], 2)), float(np.percentile(arrL[:, 2], 98))
        zR_min, zR_max = float(np.percentile(arrR[:, 2], 2)), float(np.percentile(arrR[:, 2], 98))
        cx_L = 0.5 * (xL_min + xL_max)
        cx_R = 0.5 * (xR_min + xR_max)
        cz_L = 0.5 * (zL_min + zL_max)
        cz_R = 0.5 * (zR_min + zR_max)
        # Symmetrical eye centers covering the FULL curved eye width (including outer lash & lower iris rim!)
        eye_x = 0.5 * (abs(cx_L - skull_cx) + abs(cx_R - skull_cx)) + 0.006
        eye_z = 0.5 * (cz_L + cz_R) + (0.014 if "ANCIENT_GRIFFIN" in aid_up else -0.012)
        w_eye = 0.5 * ((xL_max - xL_min) + (xR_max - xR_min))
        h_eye = 0.5 * ((zL_max - zL_min) + (zR_max - zR_min))
        # Outer dome radius includes the soft alpha-feathered skirt (inner 84% is 100% opaque over full eye!)
        rx = float(np.clip(0.5 * w_eye * 1.72, 0.084, 0.110))
        rz = float(np.clip(0.5 * h_eye * 1.66, 0.078, 0.102))
        if "OCEAN_OTTER" in aid_up:
            eye_z = head_z0 + 0.036
            eye_x = max(eye_x, 0.080)
            rx = max(rx, 0.095)
            rz = max(rz, 0.096)
        elif "HONEY_PANDA_BAKERY_FULL" in aid_up:
            eye_z = head_z0 + 0.032
            eye_x = max(eye_x, 0.082)
            rx = max(rx, 0.096)
            rz = max(rz, 0.096)
    else:
        eye_z = head_z0 + (0.034 if "HONEY_PANDA_BAKERY_FULL" in aid_up else 0.114)
        eye_x = 0.084
        rx, rz = (0.092, 0.090) if "HONEY_PANDA_BAKERY_FULL" in aid_up else (0.086, 0.078)

    # sRGB fur fallback overrides for dark-faced / beaked / sailor-hat species
    DARK_FACE_SRGB = {
        "DRAGON_LAVA": (0.36, 0.28, 0.32),
        "GALAXY_CAT":  (0.26, 0.24, 0.42),
        "MOSS_BEAR":   (0.52, 0.38, 0.26),
        "ANCIENT_GRIFFIN": (0.89, 0.80, 0.67),
        "OCEAN_OTTER": (0.88, 0.90, 0.85),
    }
    override_srgb = next((rgb for key, rgb in DARK_FACE_SRGB.items() if key in asset_id.upper()), None)

    if override_srgb is not None:
        fur_srgb = override_srgb
    elif fur_samples:
        med = np.median(np.array(fur_samples), axis=0)
        fur_srgb = tuple(float(np.clip(c, 0.0, 1.0)) for c in med)
    else:
        fur_srgb = (0.86, 0.78, 0.70)

    def front_y(wx, wz):
        hit, loc_l, _, _ = mesh_obj.ray_cast(mw_inv @ Vector((wx, y_bridge - 0.04, wz)), ray_dir_local)
        if hit:
            return float((mw @ loc_l).y)
        hit2, loc_l2, _, _ = mesh_obj.ray_cast(mw_inv @ Vector((wx, -1.2, wz)), ray_dir_local)
        return float((mw @ loc_l2).y) if hit2 else y_bridge

    return {
        "skull_cx": skull_cx,
        "eye_x": eye_x,
        "eye_z": eye_z,
        "rx": rx,
        "rz": rz,
        "y_L": front_y(skull_cx + eye_x, eye_z),
        "y_R": front_y(skull_cx - eye_x, eye_z),
        "fur_srgb": fur_srgb,
        "sample_world_srgb": sample_world_srgb,
    }


def make_alpha_feathered_eyelid_material(asset_id, side, smooth_ring_srgb, base_fur_srgb):
    """
    Generate a 256x256 RGBA hand-painted 2.5D eyelid texture:
    - Radially blends the character's OWN surrounding fur colors across the lid
    - Adds subtle soft painterly fur brush texture + gentle Pixar 3D spherical eyelid shading
    - Draws a crisp, anti-aliased curved sleeping lash arc + soft outer wing right in the texture!
    - Applies a smooth radial ALPHA FEATHER (1.0 over the full eye -> 0.0 around the outer rim)
      so the eyelid blends 100% invisibly into the face fur with ZERO hard border!
    """
    size = 256
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    # UV centered at (0.5, 0.5) -> normalized (-1..+1)
    ux = (xx / (size - 1)) * 2.0 - 1.0
    uz = (yy / (size - 1)) * 2.0 - 1.0
    r = np.sqrt(ux * ux + uz * uz)
    ang = (np.arctan2(uz, ux) % (2.0 * np.pi))

    ring_arr = np.array(smooth_ring_srgb, dtype=np.float32)  # (N, 3)
    N = len(ring_arr)
    idx_f = (ang / (2.0 * np.pi)) * N
    i0 = np.floor(idx_f).astype(np.int32) % N
    i1 = (i0 + 1) % N
    tf = (idx_f - np.floor(idx_f))[..., None]
    edge_rgb = ring_arr[i0] * (1.0 - tf) + ring_arr[i1] * tf  # (H, W, 3)
    avg_rgb = ring_arr.mean(axis=0)[None, None, :]

    # Smoothly blend from center fur to exact local edge fur so the feathered rim matches 1:1!
    blend_t = np.clip(r * 0.82, 0.0, 1.0)[..., None]
    rgb = avg_rgb * (1.0 - blend_t) + edge_rgb * blend_t

    # Silky-smooth Pixar airbrushed fur tone (ZERO wavy stripes/moire!)
    # Match sunlit cheek brightness (+6% warm lift) + soft 3D upper dome light & delicate lower crease shadow
    lid_dome = (1.06 + 0.055 * np.clip(uz, 0.0, 1.0) - 0.065 * np.exp(-((uz + 0.12) ** 2) * 10.0))[..., None]
    rgb = np.clip(rgb * lid_dome, 0.0, 1.0)

    # Smooth anti-aliased curved sleeping lash arc ("︶") with cute outer corner wing!
    out_sign = 1.0 if side == "L" else -1.0
    lash_center_z = -0.14 + 0.26 * (ux * ux) + 0.03 * (ux * out_sign)
    dist_main = np.abs(uz - lash_center_z)
    u_norm = np.clip(np.abs(ux) / 0.56, 0.0, 1.0)
    end_fade = np.clip(1.0 - u_norm ** 3.2, 0.0, 1.0)
    thickness = (0.030 + 0.012 * np.clip(ux * out_sign, 0.0, 1.0)) * end_fade
    lash_mask = np.clip((thickness - dist_main) / 0.018 + 0.5, 0.0, 1.0) * (np.abs(ux) < 0.58)

    # Cute tiny outer eyelash flick extending gently upward from the outer tip
    fx = (ux * out_sign) - 0.50
    fz = uz - (0.01 + 0.44 * np.clip(fx, 0.0, 0.18))
    flick_dist = np.abs(fz)
    flick_range = (fx > -0.02) & (fx < 0.15)
    flick_thick = 0.022 * np.clip(1.0 - fx / 0.15, 0.0, 1.0)
    flick_mask = np.clip((flick_thick - flick_dist) / 0.015 + 0.5, 0.0, 1.0) * flick_range

    # Very soft upper eyelid crease delicately curved above the lash
    crease_z = 0.22 - 0.15 * (ux * ux)
    crease_dist = np.abs(uz - crease_z)
    crease_mask = np.clip((0.014 - crease_dist) / 0.024 + 0.5, 0.0, 1.0) * np.clip(1.0 - (np.abs(ux) / 0.45) ** 2.2, 0.0, 1.0) * 0.18

    total_lash = np.clip(np.maximum(lash_mask, flick_mask), 0.0, 1.0)
    lash_col = np.array([0.13, 0.075, 0.065], dtype=np.float32)[None, None, :]
    crease_col = np.clip(avg_rgb * 0.72, 0.0, 1.0)

    rgb = rgb * (1.0 - crease_mask[..., None]) + crease_col * crease_mask[..., None]
    rgb = rgb * (1.0 - total_lash[..., None]) + lash_col * total_lash[..., None]

    # Smooth radial ALPHA FEATHER:
    # r <= 0.83 -> alpha = 1.0 (100% solid over entire iris, golden rim, sclera, and painted lashes!)
    # r 0.83..0.99 -> smoothstep fade to 0.0 (melts invisibly into real character fur!)
    t_edge = np.clip((r - 0.83) / 0.16, 0.0, 1.0)
    alpha = 1.0 - (t_edge * t_edge * (3.0 - 2.0 * t_edge))
    alpha = np.where(r >= 0.995, 0.0, alpha)

    rgba = np.zeros((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = alpha

    img_name = f"Tex_{asset_id}_Lid_{side}"
    if img_name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[img_name], do_unlink=True)
    img = bpy.data.images.new(img_name, width=size, height=size, alpha=True)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    img.pack()

    mat_name = f"{asset_id}_EyelidBlend_{side}"
    if mat_name in bpy.data.materials:
        bpy.data.materials.remove(bpy.data.materials[mat_name], do_unlink=True)
    mat = bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    if hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    if hasattr(mat, "shadow_method"):
        mat.shadow_method = "NONE"

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    tex.interpolation = "Linear"

    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Roughness"].default_value = 0.88
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.14
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_seamless_eyelid(name_prefix, side, center_w, rx, rz, target_mesh, eye_info, col):
    """
    Build a smooth single-surface spherical-conformal eyelid shell wrapping the full curved eye,
    UV-mapped cleanly to our 256x256 alpha-feathered fur-inpainted texture!
    """
    cx, cy, cz = center_w
    mw = target_mesh.matrix_world
    mw_inv = mw.inverted()
    sample_srgb = eye_info["sample_world_srgb"]
    base_fur = eye_info["fur_srgb"]
    base_lum = 0.299 * base_fur[0] + 0.587 * base_fur[1] + 0.114 * base_fur[2]
    is_dark_species = base_lum < 0.36

    # Wrap curvature angle matching the curved side of the companion's head
    yaw = 0.26 if side == "L" else -0.26
    cyaw, syaw = math.cos(yaw), math.sin(yaw)

    # Sample a 32-point ring of clean surrounding fur just outside the eye socket
    ring_angles = 32
    ring_colors = []
    for k in range(ring_angles):
        a = (k / ring_angles) * math.pi * 2.0
        lx = math.cos(a) * rx * 1.02
        lz = math.sin(a) * rz * 1.02
        # Curve horizontally around the head's cylindrical contour so outer-cheek samples hit true fur!
        curve_y = 0.18 * (lx * lx) / max(rx, 1e-4)
        wx = cx + lx * cyaw
        wy = cy - lx * syaw + curve_y - 0.015
        wz = cz + lz
        c = sample_srgb(Vector((wx, wy, wz)), base_fur)
        lum = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
        # Reject dark eye/lash/brow pixels or harsh bright flower accents so lid looks soft & natural
        max_c, min_c = max(c), min(c)
        sat = (max_c - min_c) / max(max_c, 1e-4)
        if (not is_dark_species and (lum < 0.38 or sat > 0.45)) or (is_dark_species and lum > 0.55):
            c = base_fur
        blended = tuple(c[i] * 0.55 + base_fur[i] * 0.45 for i in range(3))
        ring_colors.append(blended)

    # Double-smooth ring around perimeter for velvety continuity
    smooth_ring = list(ring_colors)
    for _ in range(3):
        nxt = []
        for k in range(ring_angles):
            c0 = smooth_ring[(k - 1) % ring_angles]
            c1 = smooth_ring[k]
            c2 = smooth_ring[(k + 1) % ring_angles]
            nxt.append(tuple(0.25 * c0[i] + 0.50 * c1[i] + 0.25 * c2[i] for i in range(3)))
        smooth_ring = nxt

    mat_lid = make_alpha_feathered_eyelid_material(name_prefix, side, smooth_ring, base_fur)

    # Place origin at UPPER-BROW pivot so blinking sweeps smoothly TOP-DOWN!
    pivot_w = Vector((cx, cy + 0.010, cz + rz * 0.78))

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    rings = 10
    segs = 32

    def project_point(ux_norm, uz_norm):
        # ux_norm, uz_norm in [-1..+1]
        lx = ux_norm * rx
        lz = uz_norm * rz
        # Wrap gently around curved head silhouette so ray hits outer eye contour cleanly!
        curve_y = 0.30 * (lx * lx) / max(rx, 1e-4)
        wx = cx + lx * cyaw
        wy = cy - lx * syaw + curve_y - 0.06
        wz = cz + lz
        # Raycast inward along local eye normal (curved toward head center) instead of pure closest_point
        # so the shell smoothly drapes over bulging eyeballs without dipping into eye creases!
        ray_dir_w = Vector((-math.sin(yaw) * 0.75 - ux_norm * 0.28, math.cos(yaw), -uz_norm * 0.14)).normalized()
        ray_dir_l = (mw_inv.to_3x3() @ ray_dir_w).normalized()
        orig_w = Vector((wx, wy, wz)) - ray_dir_w * 0.25
        hit, loc_l, nrm_l, _ = target_mesh.ray_cast(mw_inv @ orig_w, ray_dir_l)
        if hit:
            pw = mw @ loc_l
            nw = (mw.to_3x3() @ nrm_l).normalized()
            if nw.dot(-ray_dir_w) < 0.25:
                nw = -ray_dir_w
        else:
            ok, loc_l2, nrm_l2, _ = target_mesh.closest_point_on_mesh(mw_inv @ Vector((wx, cy, wz)))
            pw = (mw @ loc_l2) if ok else Vector((wx, cy, wz))
            nw = (mw.to_3x3() @ nrm_l2).normalized() if ok else -ray_dir_w

        # Uniform 4.8mm clearance in center tapering down to 1.6mm at outer alpha=0 skirt -> ZERO eyeball poke-through!
        r_frac = min(1.0, math.hypot(ux_norm, uz_norm))
        off = 0.0048 * (1.0 - 0.65 * (r_frac ** 2))
        return pw + nw * off

    center_pt = project_point(0.0, 0.0) - pivot_w
    center_v = bm.verts.new(center_pt)
    vert_uv = {center_v: (0.5, 0.5)}

    ring_verts = []
    for r_i in range(1, rings + 1):
        frac = r_i / rings
        rv = []
        for s_i in range(segs):
            a = (s_i / segs) * math.pi * 2.0
            ux_n = math.cos(a) * frac
            uz_n = math.sin(a) * frac
            pt = project_point(ux_n, uz_n) - pivot_w
            v = bm.verts.new(pt)
            rv.append(v)
            vert_uv[v] = (0.5 + 0.5 * ux_n, 0.5 + 0.5 * uz_n)
        ring_verts.append(rv)

    for s_i in range(segs):
        s_next = (s_i + 1) % segs
        bm.faces.new((center_v, ring_verts[0][s_i], ring_verts[0][s_next]))
    for r_i in range(rings - 1):
        for s_i in range(segs):
            s_next = (s_i + 1) % segs
            bm.faces.new((
                ring_verts[r_i][s_i],
                ring_verts[r_i + 1][s_i],
                ring_verts[r_i + 1][s_next],
                ring_verts[r_i][s_next],
            ))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.y for f in bm.faces) / max(1, len(bm.faces)) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)

    # Light Laplacian smooth on interior rings so the eyelid dome is silky smooth over bumpy eye ridges!
    interior_verts = [center_v] + [v for rv in ring_verts[:-1] for v in rv]
    bmesh.ops.smooth_vert(bm, verts=interior_verts, factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)

    # Assign clean radial UVs
    for f in bm.faces:
        for loop in f.loops:
            loop[uv_layer].uv = vert_uv[loop.vert]

    lid_me = bpy.data.meshes.new(f"{name_prefix}_Lid_{side}")
    bm.to_mesh(lid_me)
    bm.free()

    lid_obj = bpy.data.objects.new(f"{name_prefix}_Eyelid_{side}", lid_me)
    col.objects.link(lid_obj)
    lid_obj.location = pivot_w
    lid_obj.data.materials.append(mat_lid)
    for p in lid_obj.data.polygons:
        p.use_smooth = True
    return lid_obj, pivot_w


def upgrade_eyelids_on_model(asset_id, render_qc=False):
    blend_p = os.path.join(SOURCES_DIR, f"{asset_id}.blend")
    glb_p = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    if not os.path.exists(blend_p):
        raise FileNotFoundError(blend_p)

    bpy.ops.wm.open_mainfile(filepath=blend_p)
    comp_col = bpy.data.collections.get(asset_id) or bpy.context.scene.collection

    arm = next(o for o in comp_col.objects if o.type == "ARMATURE")
    arm.hide_viewport = False
    arm.hide_set(False)
    for lc in bpy.context.view_layer.layer_collection.children:
        if lc.collection == comp_col:
            lc.exclude = False
            lc.hide_viewport = False
    bpy.context.view_layer.update()

    mesh_obj = max(
        (o for o in comp_col.objects if o.type == "MESH" and "Eyelid" not in o.name and "Lash" not in o.name),
        key=lambda o: len(o.data.vertices),
    )

    # Remove old eyelid/lash objects & unused eyelid materials cleanly
    for o in list(bpy.data.objects):
        if "Eyelid_" in o.name or "Lash_" in o.name:
            bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.materials):
        if "Eyelid" in m.name or "Eyelash" in m.name:
            bpy.data.materials.remove(m, do_unlink=True)

    # Reset pose & mute NLA for pure rest-pose face sampling
    if arm.animation_data:
        arm.animation_data.action = None
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    head_bone = arm.data.bones["head"]
    head_z0 = float((arm.matrix_world @ head_bone.head_local).z)
    head_z1 = float((arm.matrix_world @ head_bone.tail_local).z)
    pts = np.array([mesh_obj.matrix_world @ v.co for v in mesh_obj.data.vertices])
    hb = pts[(pts[:, 2] > head_z0 + 0.08) & (pts[:, 2] < head_z1 - 0.06)]
    skull_cx = float(0.5 * (np.percentile(hb[:, 0], 2) + np.percentile(hb[:, 0], 98))) if len(hb) > 20 else 0.0

    eye_info = sample_face_eyes(mesh_obj, head_z0, head_z1, skull_cx, asset_id=asset_id)
    if eye_info is None:
        raise RuntimeError(f"Could not sample face texture for {asset_id}")

    pos_L = (eye_info["skull_cx"] + eye_info["eye_x"], eye_info["y_L"], eye_info["eye_z"])
    pos_R = (eye_info["skull_cx"] - eye_info["eye_x"], eye_info["y_R"], eye_info["eye_z"])

    lid_L, piv_L = build_seamless_eyelid(asset_id, "L", pos_L, eye_info["rx"], eye_info["rz"], mesh_obj, eye_info, comp_col)
    lid_R, piv_R = build_seamless_eyelid(asset_id, "R", pos_R, eye_info["rx"], eye_info["rz"], mesh_obj, eye_info, comp_col)

    def ctx_override(obj, sel_objs=None):
        wm = bpy.context.window_manager
        win = wm.windows[0] if wm.windows else None
        area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), None) if win else None
        region = next((r for r in area.regions if r.type == "WINDOW"), None) if area else None
        sels = sel_objs if sel_objs is not None else [obj]
        kw = {"active_object": obj, "object": obj, "selected_objects": sels, "selected_editable_objects": sels}
        if win:
            kw["window"] = win
            kw["screen"] = win.screen
        if area:
            kw["area"] = area
        if region:
            kw["region"] = region
        return bpy.context.temp_override(**kw)

    # Rebuild eyelid_L / eyelid_R bones at UPPER-BROW pivots
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    with ctx_override(arm):
        bpy.ops.object.mode_set(mode="EDIT")
        eb = arm.data.edit_bones
        for bname in ("eyelid_L", "eyelid_R"):
            if bname in eb:
                eb.remove(eb[bname])
        for bname, piv in (("eyelid_L", piv_L), ("eyelid_R", piv_R)):
            b = eb.new(bname)
            b.head = piv.copy()
            b.tail = piv + Vector((0.0, -0.03, 0.0))
            b.use_deform = True
            b.parent = eb["head"]
        bpy.ops.object.mode_set(mode="OBJECT")

    for lid_obj, bname, piv in ((lid_L, "eyelid_L", piv_L), (lid_R, "eyelid_R", piv_R)):
        lid_obj.parent = arm
        lid_obj.parent_type = "BONE"
        lid_obj.parent_bone = bname
        bone = arm.data.bones[bname]
        bone_tail_mat = Matrix.Translation(bone.tail_local) @ bone.matrix_local.to_3x3().to_4x4()
        parent_world = arm.matrix_world @ bone_tail_mat
        desired_world = Matrix.Translation(piv)
        lid_obj.matrix_parent_inverse = Matrix.Identity(4)
        lid_obj.matrix_basis = parent_world.inverted() @ desired_world
    bpy.context.view_layer.update()

    # Re-key eyelid_L & eyelid_R cleanly across ALL NLA tracks
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    with ctx_override(arm):
        bpy.ops.object.mode_set(mode="POSE")

    def clear_eyelid_fcurves(act):
        def scrub_bag(bag):
            to_rem = [fc for fc in bag.fcurves if '"eyelid_L"' in fc.data_path or '"eyelid_R"' in fc.data_path]
            for fc in to_rem:
                bag.fcurves.remove(fc)
        if hasattr(act, "layers") and act.layers:
            for layer in act.layers:
                for strip in layer.strips:
                    for bag in getattr(strip, "channelbags", []):
                        scrub_bag(bag)
        elif hasattr(act, "fcurves"):
            scrub_bag(act)

    def set_eyes(frame, openness):
        closed_amt = max(0.0, min(1.0, 1.0 - openness))
        if closed_amt < 0.02:
            sc = (0.001, 0.001, 0.001)
            loc = (0.0, 0.030, 0.006)
        else:
            sc = (0.98 + 0.02 * closed_amt, 0.90 + 0.10 * closed_amt, max(0.08, closed_amt))
            loc = (0.0, 0.005 * (1.0 - closed_amt), 0.0)
        for bn in ("eyelid_L", "eyelid_R"):
            if bn in arm.pose.bones:
                pb = arm.pose.bones[bn]
                pb.scale = sc
                pb.location = loc
                pb.keyframe_insert("scale", frame=frame)
                pb.keyframe_insert("location", frame=frame)

    for tr in list(arm.animation_data.nla_tracks):
        if not tr.strips:
            continue
        act = tr.strips[0].action
        if not act:
            continue
        aname = tr.name.lower()
        ef = max(2, int(round(tr.strips[0].action_frame_end)))
        clear_eyelid_fcurves(act)
        arm.animation_data.action = act

        if aname == "sleep":
            set_eyes(1, 0.0)
            set_eyes(ef, 0.0)
        elif aname == "idle":
            for f, op in ((1, 1.0), (41, 1.0), (43, 0.0), (45, 0.0), (47, 1.0), (ef, 1.0)):
                if f <= ef:
                    set_eyes(f, op)
        elif aname == "eat":
            for f, op in ((1, 1.0), (20, 1.0), (22, 0.0), (24, 0.0), (26, 1.0), (ef, 1.0)):
                if f <= ef:
                    set_eyes(f, op)
        elif aname == "stretch":
            for f, op in ((1, 0.0), (14, 0.0), (24, 1.0), (ef, 1.0)):
                if f <= ef:
                    set_eyes(f, op)
        elif aname == "shy":
            for f, op in ((1, 1.0), (14, 1.0), (17, 0.0), (23, 0.0), (27, 1.0), (ef, 1.0)):
                if f <= ef:
                    set_eyes(f, op)
        else:
            set_eyes(1, 1.0)
            set_eyes(ef, 1.0)

    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    for bn in ("eyelid_L", "eyelid_R"):
        if bn in arm.pose.bones:
            arm.pose.bones[bn].scale = (0.001, 0.001, 0.001)
            arm.pose.bones[bn].location = (0.0, 0.030, 0.006)
    with ctx_override(arm):
        bpy.ops.object.mode_set(mode="OBJECT")

    # Purge unused orphan actions
    used_acts = {st.action for tr in arm.animation_data.nla_tracks for st in tr.strips if st.action}
    for act in list(bpy.data.actions):
        if act not in used_acts:
            act.use_fake_user = False
            bpy.data.actions.remove(act, do_unlink=True)

    qc_renders = {}
    if render_qc:
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.resolution_x = 512
        scene.render.resolution_y = 512
        cam = scene.camera
        arm.hide_render = True
        acts_by_name = {tr.name.lower(): tr.strips[0].action for tr in arm.animation_data.nla_tracks if tr.strips}
        for label, aname, fr, cam_loc in (
            ("open_front",   "idle",  10, (0.0,  -1.05, 0.62)),
            ("closed_front", "sleep", 24, (0.0,  -1.05, 0.50)),
            ("closed_34",    "sleep", 24, (0.55, -0.92, 0.52)),
        ):
            act = acts_by_name.get(aname)
            if not act:
                continue
            for tr in arm.animation_data.nla_tracks:
                tr.mute = True
            arm.animation_data.action = act
            scene.frame_set(fr)
            bpy.context.view_layer.update()
            look_z = 0.56 if aname == "idle" else 0.44
            cam.location = Vector(cam_loc)
            cam.rotation_euler = (Vector((0.0, 0.0, look_z)) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
            out_p = os.path.join(QC_DIR, f"{asset_id.lower()}_{label}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            qc_renders[label] = out_p
        arm.hide_render = False
        arm.animation_data.action = None
        for bn in ("eyelid_L", "eyelid_R"):
            if bn in arm.pose.bones:
                arm.pose.bones[bn].scale = (0.001, 0.001, 0.001)
                arm.pose.bones[bn].location = (0.0, 0.030, 0.006)

    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    bpy.context.view_layer.update()

    sel_objs = list(comp_col.objects)
    bpy.ops.object.select_all(action="DESELECT")
    for o in sel_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    with ctx_override(arm, sel_objs=sel_objs):
        bpy.ops.export_scene.gltf(
            filepath=glb_p,
            export_format="GLB",
            use_selection=True,
            export_animations=True,
            export_animation_mode="NLA_TRACKS",
            export_skins=True,
            export_all_influences=False,
            export_yup=True,
            export_apply=False,
            export_image_format="WEBP",
            export_image_quality=88,
        )
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)
    return {
        "asset_id": asset_id,
        "tracks": len(arm.animation_data.nla_tracks),
        "glb_mb": round(os.path.getsize(glb_p) / (1024 * 1024), 2),
        "qc_renders": qc_renders,
    }


def list_all_37_models():
    files = sorted(os.listdir(SOURCES_DIR))
    return [
        f[:-6]
        for f in files
        if f.endswith(".blend") and (f.startswith("PIKU_COMP_") or f.startswith("PIKU_OUTFIT_"))
    ]
