"""
PIKU — Hand-Painted Stylized 2.5D PBR Material & Hero Prop Library
Inspired by chunky, warm, sunlit Nintendo / Animal Crossing / Pixar 2.5D world design:
- Smooth hand-painted 512x512 stylized textures (wood planks, twisted bark, scalloped terracotta
  tiles, thatched straw, warm plaster, faceted stone, striped canvas awnings, spotted mushroom
  caps, chalkboard menus, carved COFFEE & paw plaques, sparkling turquoise water, golden sand)
- Baked-style vertex-color sunlit-top / warm-shadow-base gradients (COLOR_0 * BaseColor in glTF!)
- Chunky beveled sculptural geometry for every building, stall, tree, bridge, fence, mushroom,
  table, beach prop, cliff, and interior element!
"""
import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler

import sys
sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib


def smoothstep(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def fbm_painterly(x, y):
    """Smooth low-to-mid frequency painterly brushstroke noise (ZERO harsh TV-static noise!)."""
    return (
        0.52 * np.sin(x * 6.2832 * 2.0 + 1.1 * np.cos(y * 6.2832 * 2.0))
        + 0.28 * np.cos(y * 6.2832 * 4.0 - 0.8 * np.sin(x * 6.2832 * 3.0))
        + 0.14 * np.sin((x + y) * 6.2832 * 6.0 + 1.3)
        + 0.06 * np.cos((x - y) * 6.2832 * 10.0)
    )


def lerp_rgb(c0, c1, t):
    return (
        c0[0] + (c1[0] - c0[0]) * t,
        c0[1] + (c1[1] - c0[1]) * t,
        c0[2] + (c1[2] - c0[2]) * t,
    )


def auto_uv_box(obj, scale=0.58):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv = me.uv_layers.active.data
    verts = me.vertices
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            uv[li].uv = (u, v)


def apply_vertex_gradient(obj, bot_tint=(0.74, 0.70, 0.78), top_tint=(1.08, 1.06, 0.98), axis="Z"):
    """Bake soft hand-painted sunlit-top / warm-cool-shadow-bottom vertex colors into COLOR_0."""
    me = obj.data
    if not me.vertices:
        return
    if axis == "Z":
        vals = [v.co.z for v in me.vertices]
    else:
        vals = [v.co.y for v in me.vertices]
    vmin, vmax = min(vals), max(vals)
    span = max(vmax - vmin, 1e-4)

    col_attr = me.color_attributes.get("Col")
    if col_attr is None:
        col_attr = me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    me.color_attributes.active_color = col_attr
    me.color_attributes.render_color_index = list(me.color_attributes).index(col_attr)

    verts = me.vertices
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = verts[me.loops[li].vertex_index]
            coord = v.co.z if axis == "Z" else v.co.y
            t = max(0.0, min(1.0, (coord - vmin) / span))
            t = t * t * (3.0 - 2.0 * t)
            # Subtle upward-normal sunlit boost for 2.5D painted form readability
            ny_boost = 0.06 * max(0.0, v.normal.z)
            r = min(1.0, bot_tint[0] + (top_tint[0] - bot_tint[0]) * t + ny_boost)
            g = min(1.0, bot_tint[1] + (top_tint[1] - bot_tint[1]) * t + ny_boost)
            b = min(1.0, bot_tint[2] + (top_tint[2] - bot_tint[2]) * t + ny_boost * 0.5)
            col_attr.data[li].color = (r, g, b, 1.0)


def _create_image_mat(name, r, g, b, roughness=0.76, metallic=0.0, emission=None, emission_strength=0.0, use_vcol=True):
    size_h, size_w = r.shape
    rgba = np.ones((size_h, size_w, 4), dtype=np.float32)
    rgba[:, :, 0] = np.clip(r, 0.0, 1.0)
    rgba[:, :, 1] = np.clip(g, 0.0, 1.0)
    rgba[:, :, 2] = np.clip(b, 0.0, 1.0)

    img = bpy.data.images.new(f"Tex_{name}", width=size_w, height=size_h, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Linear"

    if use_vcol:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        # Factor MUST be 1.0 so Blender's glTF 2.0 exporter preserves COLOR_0 natively in Three.js!
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(tex.outputs["Color"], mix.inputs["A"])
        nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.32 if metallic < 0.2 else 0.55
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_stylized_mat(
    name,
    pattern,
    c1,
    c2,
    c3=None,
    roughness=0.76,
    metallic=0.0,
    emission=None,
    emission_strength=0.0,
    size=512,
    use_vcol=True,
):
    """Create rich hand-painted stylized 2.5D PBR materials matching the reference aesthetic."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    n = fbm_painterly(x, y)
    c3 = c3 if c3 is not None else c2

    if pattern == "painted_wood":
        # Chunky warm hand-painted wood planks with crisp dark grooves, golden top edge wear & smooth grain ribbons
        planks = 5.0
        row = np.floor(y * planks)
        fy = (y * planks) % 1.0
        groove = 1.0 - smoothstep(0.022, 0.075, np.minimum(fy, 1.0 - fy))
        top_edge = smoothstep(0.76, 0.92, fy) * (1.0 - groove)
        plank_shift = 0.13 * np.sin(row * 19.7 + 0.5)
        wave_grain = 0.5 + 0.34 * np.sin(fy * 16.0 + 2.4 * np.sin(x * 6.2832 * 1.5 + row * 1.7) + 1.2 * n)
        knot = np.exp(-(((x - 0.38) ** 2) * 32.0 + ((fy - 0.52) ** 2) * 18.0))
        t = np.clip(wave_grain + plank_shift + 0.14 * n - knot * 0.42, 0.0, 1.0)
        col = lerp_rgb(c1, c2, t)
        col = lerp_rgb(col, c3, top_edge * 0.45)
        r, g, b = lerp_rgb(col, (c1[0] * 0.34, c1[1] * 0.28, c1[2] * 0.22), groove * 0.88)

    elif pattern == "painted_bark":
        # Sculpted swirling warm cinnamon-brown stylized tree bark with rich dark grooves & warm golden ridge highlights
        swirl = x * 6.2832 * 5.0 + 1.5 * np.sin(y * 6.2832 * 1.0 + 0.7 * n) + 1.1 * n
        ridge = 0.5 + 0.5 * np.sin(swirl)
        furrow = 1.0 - smoothstep(0.08, 0.38, ridge)
        crest = smoothstep(0.68, 0.95, ridge)
        col = lerp_rgb(c1, c2, np.clip(ridge * 0.78 + 0.22 * (n + 0.5), 0.0, 1.0))
        col = lerp_rgb(col, c3, crest * 0.42)
        r, g, b = lerp_rgb(col, (c1[0] * 0.36, c1[1] * 0.28, c1[2] * 0.22), furrow * 0.82)

    elif pattern == "painted_foliage":
        # Organic hand-painted sunlit brushstroke leaf dapples (ZERO repeating grid dots!)
        n_a = fbm_painterly(x * 1.8 + 0.15, y * 1.8 - 0.12)
        n_b = fbm_painterly(x * 3.7 - 0.31, y * 3.7 + 0.27)
        brush = 0.5 + 0.30 * np.sin((x * 2.1 + y * 1.4) * 6.2832 + 2.2 * n_a) + 0.22 * np.cos((x * 3.3 - y * 2.7) * 6.2832 + 1.8 * n_b)
        blobs = np.clip(0.50 + 0.38 * (brush - 0.5) * 2.0 + 0.22 * n_a + 0.14 * n_b, 0.0, 1.0)
        col = lerp_rgb(c1, c2, smoothstep(0.16, 0.72, blobs))
        r, g, b = lerp_rgb(col, c3, smoothstep(0.64, 0.94, blobs) * 0.82)

    elif pattern == "painted_rock":
        # Smooth hand-painted stylized cliff rock / river boulders / stepping stones (ZERO brick grid!)
        n_a = fbm_painterly(x * 1.6, y * 1.6)
        n_b = fbm_painterly(x * 3.4 + 0.4, y * 3.4 - 0.2)
        strata = 0.5 + 0.32 * np.sin((y * 2.5 + 0.35 * x) * 6.2832 + 1.8 * n_a) + 0.18 * n_b
        crack = 1.0 - smoothstep(0.0, 0.16, np.abs(np.sin((x * 1.8 - y * 1.2) * 6.2832 + 2.4 * n_a)))
        col = lerp_rgb(c1, c2, np.clip(strata, 0.0, 1.0))
        col = lerp_rgb(col, c3, smoothstep(0.62, 0.92, strata) * 0.45)
        r, g, b = lerp_rgb(col, (c1[0] * 0.58, c1[1] * 0.54, c1[2] * 0.64), crack * 0.35)

    elif pattern == "painted_waterfall":
        # Sparkling vertical rushing waterfall cascade with soft white foam streaks!
        streak1 = 0.5 + 0.5 * np.sin(x * 6.2832 * 7.0 + 0.6 * np.sin(y * 6.2832 * 2.0) + 0.7 * n)
        streak2 = 0.5 + 0.5 * np.sin(x * 6.2832 * 13.0 - 0.5 * y * 6.2832 + 1.2 * n)
        foam = smoothstep(0.68, 0.94, streak1 * 0.58 + streak2 * 0.42)
        edge_foam = 1.0 - smoothstep(0.05, 0.22, np.minimum(x, 1.0 - x))
        col = lerp_rgb(c1, c2, np.clip(0.45 + 0.35 * streak1 + 0.20 * n, 0.0, 1.0))
        r, g, b = lerp_rgb(col, c3, np.clip(foam * 0.85 + edge_foam * 0.72, 0.0, 0.96))

    elif pattern == "painted_coffee_sign":
        # Rich carved warm-oak cafe signboard with cream steaming cup icon & crisp 'COFFEE' emblem!
        col = lerp_rgb(c1, c2, np.clip(0.5 + 0.25 * n, 0.0, 1.0))
        cx, cy_p = x - 0.5, y - 0.5
        # Soft cream decorative inner border
        bd = (smoothstep(0.06, 0.08, x) * (1.0 - smoothstep(0.92, 0.94, x)) *
              smoothstep(0.08, 0.11, y) * (1.0 - smoothstep(0.89, 0.92, y)))
        in_bd = (smoothstep(0.09, 0.11, x) * (1.0 - smoothstep(0.89, 0.91, x)) *
                 smoothstep(0.12, 0.15, y) * (1.0 - smoothstep(0.85, 0.88, y)))
        cream = (bd * (1.0 - in_bd)) * 0.85
        # Steaming cup silhouette in upper center
        cup = ((np.abs(cx) < 0.14) & (cy_p > -0.10) & (cy_p < 0.16)).astype(np.float32)
        saucer = ((np.abs(cx) < 0.20) & (cy_p > -0.15) & (cy_p < -0.10)).astype(np.float32)
        handle = (1.0 - smoothstep(0.055, 0.075, np.abs(np.sqrt((cx - 0.14) ** 2 + (cy_p - 0.03) ** 2) - 0.055))) * (cx > 0.12)
        steam1 = (1.0 - smoothstep(0.012, 0.022, np.abs(cx + 0.04 - 0.018 * np.sin(cy_p * 32.0)))) * (cy_p > 0.19) * (cy_p < 0.36)
        steam2 = (1.0 - smoothstep(0.012, 0.022, np.abs(cx - 0.04 - 0.018 * np.sin(cy_p * 32.0 + 1.4)))) * (cy_p > 0.21) * (cy_p < 0.38)
        icon = np.clip(cup + saucer + handle + steam1 + steam2, 0.0, 1.0)
        r, g, b = lerp_rgb(col, c3, np.clip(cream + icon * 0.96, 0.0, 1.0))

    elif pattern == "painted_terracotta":
        # Chunky scalloped Mediterranean terracotta roof tiles with warm sunlit curves & rich burnt-sienna overhangs!
        rows = 7.0
        cols = 6.0
        row_i = np.floor(y * rows)
        fx = (x * cols + 0.5 * (row_i % 2)) % 1.0
        fy = (y * rows) % 1.0
        # Rounded bottom scallop arc for each tile
        arc = 0.20 * (1.0 - 4.0 * (fx - 0.5) ** 2)
        tile_var = 0.14 * np.sin(np.floor(x * cols + 0.5 * (row_i % 2)) * 17.3 + row_i * 31.1)
        overhang_sh = 1.0 - smoothstep(0.0, 0.24, np.clip(fy - arc * 0.35, 0.0, 1.0))
        side_gap = 1.0 - smoothstep(0.0, 0.09, np.minimum(fx, 1.0 - fx))
        sun_curve = smoothstep(0.35, 0.85, fy) * (1.0 - 0.65 * abs(fx - 0.5))
        base = lerp_rgb(c1, c2, np.clip(0.45 + tile_var + 0.15 * n + 0.35 * sun_curve, 0.0, 1.0))
        base = lerp_rgb(base, c3, sun_curve * 0.40)
        shadow_col = (c1[0] * 0.42, c1[1] * 0.26, c1[2] * 0.22)
        r, g, b = lerp_rgb(base, shadow_col, np.clip(overhang_sh * 0.78 + side_gap * 0.55, 0.0, 0.9))

    elif pattern == "painted_thatch":
        # Golden layered woven tiki thatch with bold straw bundles & stepped overlap shadows
        tiers = 5.0
        fy = (y * tiers) % 1.0
        straw = 0.5 + 0.5 * np.sin(x * 6.2832 * 22.0 + 1.8 * np.sin(y * 12.0) + 1.4 * n)
        tier_sh = 1.0 - smoothstep(0.0, 0.22, fy)
        col = lerp_rgb(c1, c2, np.clip(straw * 0.72 + 0.28 * (n + 0.5), 0.0, 1.0))
        col = lerp_rgb(col, c3, smoothstep(0.6, 0.95, fy) * 0.40)
        r, g, b = lerp_rgb(col, (c1[0] * 0.45, c1[1] * 0.35, c1[2] * 0.20), tier_sh * 0.72)

    elif pattern == "painted_stucco":
        # Warm butter-cream hand-painted plaster wall with soft painterly mottling & warm bottom bounce
        soft = np.clip(0.50 + 0.34 * n + 0.16 * np.sin(x * 14.0 + y * 11.0), 0.0, 1.0)
        col = lerp_rgb(c1, c2, soft)
        r, g, b = lerp_rgb(col, c3, smoothstep(0.55, 1.0, y) * 0.32)

    elif pattern == "painted_stone":
        # Stylized chunky painted cobblestones / boulders with warm sunlit faces & violet-slate crevices
        rows = 4.0
        cols = 4.0
        ri = np.floor(y * rows)
        fx = (x * cols + 0.45 * (ri % 2)) % 1.0
        fy = (y * rows) % 1.0
        dx = np.minimum(fx, 1.0 - fx)
        dy = np.minimum(fy, 1.0 - fy)
        edge = np.minimum(dx, dy)
        grout = 1.0 - smoothstep(0.03, 0.11, edge + 0.03 * n)
        block_var = 0.15 * np.sin(np.floor(x * cols + 0.45 * (ri % 2)) * 27.1 + ri * 43.3)
        bevel_hi = smoothstep(0.55, 0.88, fy) * (1.0 - grout)
        col = lerp_rgb(c1, c2, np.clip(0.50 + block_var + 0.24 * n, 0.0, 1.0))
        col = lerp_rgb(col, c3, bevel_hi * 0.40)
        r, g, b = lerp_rgb(col, (c1[0] * 0.45, c1[1] * 0.42, c1[2] * 0.52), grout * 0.82)

    elif pattern == "painted_awning":
        # Crisp coral-red & cream (or custom 2-color) hand-painted canvas stripes with soft fabric shading
        stripe = ((x * 8.0) % 1.0) < 0.5
        shade = 0.88 + 0.12 * (0.5 + 0.5 * np.cos(y * 6.2832)) + 0.05 * n
        edge_trim = 1.0 - smoothstep(0.0, 0.07, y)
        r = np.where(stripe, c1[0], c2[0]) * shade
        g = np.where(stripe, c1[1], c2[1]) * shade
        b = np.where(stripe, c1[2], c2[2]) * shade
        r, g, b = lerp_rgb((r, g, b), (c1[0] * 0.55, c1[1] * 0.45, c1[2] * 0.42), edge_trim * 0.45)

    elif pattern == "painted_mushroom_cap":
        # Vibrant coral-crimson toadstool cap with warm golden sunlit top & cute cream polka spots!
        grad = np.clip(0.45 + 0.45 * y + 0.14 * n, 0.0, 1.0)
        r, g, b = lerp_rgb(c1, c2, grad)
        spots = [
            (0.16, 0.28, 0.072), (0.44, 0.22, 0.082), (0.76, 0.30, 0.068),
            (0.28, 0.58, 0.088), (0.62, 0.54, 0.076), (0.88, 0.62, 0.062),
            (0.14, 0.82, 0.062), (0.48, 0.80, 0.070), (0.78, 0.84, 0.058),
        ]
        spot_mask = np.zeros_like(x)
        for sx, sy, sr in spots:
            dx = np.minimum(np.abs(x - sx), 1.0 - np.abs(x - sx))
            dy = np.abs(y - sy)
            d = np.sqrt(dx * dx + dy * dy)
            spot_mask = np.maximum(spot_mask, 1.0 - smoothstep(sr * 0.72, sr, d))
        r, g, b = lerp_rgb((r, g, b), c3, spot_mask * 0.96)

    elif pattern == "painted_lantern":
        # Warm glowing honey-amber lantern glass with dark iron mullion frame bars
        bar_x = (1.0 - smoothstep(0.0, 0.055, np.minimum(x, 1.0 - x))) + (1.0 - smoothstep(0.0, 0.04, np.abs(x - 0.5)))
        bar_y = (1.0 - smoothstep(0.0, 0.07, np.minimum(y, 1.0 - y))) + (1.0 - smoothstep(0.0, 0.035, np.abs(y - 0.5)))
        frame = np.clip(bar_x + bar_y, 0.0, 1.0)
        glow_c = 1.0 - 0.45 * np.sqrt((x - 0.5) ** 2 + (y - 0.5) ** 2)
        col = lerp_rgb(c1, c2, np.clip(glow_c, 0.0, 1.0))
        r, g, b = lerp_rgb(col, (0.20, 0.13, 0.09), frame * 0.92)

    elif pattern == "painted_window":
        # Warm golden cottage windowpanes with wooden cross-mullions & cozy indoor glow
        bx = 1.0 - smoothstep(0.0, 0.075, np.minimum(x, 1.0 - x))
        by = 1.0 - smoothstep(0.0, 0.075, np.minimum(y, 1.0 - y))
        mx = 1.0 - smoothstep(0.0, 0.045, np.abs(x - 0.5))
        my = 1.0 - smoothstep(0.0, 0.045, np.abs(y - 0.5))
        frame = np.clip(bx + by + mx + my, 0.0, 1.0)
        warm = lerp_rgb(c1, c2, np.clip(0.35 + 0.55 * y + 0.10 * n, 0.0, 1.0))
        r, g, b = lerp_rgb(warm, (0.36, 0.21, 0.12), frame * 0.95)

    elif pattern == "painted_chalkboard":
        # Deep warm slate café chalkboard with cream menu header & doodle lines!
        col = lerp_rgb(c1, c2, np.clip(0.5 + 0.22 * n, 0.0, 1.0))
        chalk = np.zeros_like(x)
        # Border inset
        bx = smoothstep(0.07, 0.09, x) * (1.0 - smoothstep(0.91, 0.93, x))
        by = smoothstep(0.07, 0.09, y) * (1.0 - smoothstep(0.91, 0.93, y))
        border = (smoothstep(0.05, 0.07, x) * (1.0 - smoothstep(0.93, 0.95, x)) *
                  smoothstep(0.05, 0.07, y) * (1.0 - smoothstep(0.93, 0.95, y))) * (1.0 - bx * by)
        chalk = np.maximum(chalk, border * 0.65)
        # Menu text rows
        for ry, rw in ((0.76, 0.55), (0.60, 0.66), (0.48, 0.58), (0.36, 0.62), (0.24, 0.48)):
            line = (1.0 - smoothstep(0.012, 0.024, np.abs(y - ry))) * smoothstep(0.16, 0.18, x) * (1.0 - smoothstep(0.16 + rw, 0.18 + rw, x))
            chalk = np.maximum(chalk, line * 0.82)
        r, g, b = lerp_rgb(col, (0.96, 0.93, 0.85), chalk)

    elif pattern == "painted_paw_emblem":
        # Warm cream round wooden sign with dark cinnamon-brown paw print icon!
        cx, cy_p = x - 0.5, y - 0.5
        rad = np.sqrt(cx * cx + cy_p * cy_p)
        rim = smoothstep(0.41, 0.44, rad) * (1.0 - smoothstep(0.48, 0.50, rad))
        col = lerp_rgb(c1, c2, np.clip(0.5 + 0.25 * n, 0.0, 1.0))
        col = lerp_rgb(col, c3, rim * 0.85)
        # Main paw pad + 4 toe beans
        paw = 1.0 - smoothstep(0.10, 0.135, np.sqrt((cx * 0.88) ** 2 + (cy_p + 0.09) ** 2))
        for tx, ty in ((-0.16, 0.08), (-0.06, 0.16), (0.06, 0.16), (0.16, 0.08)):
            paw = np.maximum(paw, 1.0 - smoothstep(0.052, 0.072, np.sqrt((cx - tx) ** 2 + (cy_p - ty) ** 2)))
        r, g, b = lerp_rgb(col, (0.30, 0.16, 0.09), paw * 0.95)

    elif pattern == "painted_water":
        # Crystal turquoise-cerulean stylized water with crisp painterly sunlit caustic ribbons!
        w1 = 0.5 + 0.5 * np.sin(x * 6.2832 * 4.0 + 1.6 * np.sin(y * 6.2832 * 3.0) + 1.8 * n)
        w2 = 0.5 + 0.5 * np.cos(y * 6.2832 * 6.0 - 1.2 * np.sin(x * 6.2832 * 4.0))
        caustic = smoothstep(0.76, 0.96, w1 * 0.6 + w2 * 0.4)
        col = lerp_rgb(c1, c2, np.clip(0.45 + 0.35 * w1 + 0.20 * n, 0.0, 1.0))
        r, g, b = lerp_rgb(col, c3, caustic * 0.82)

    elif pattern == "painted_sand":
        # Soft sunlit golden-peach beach sand with gentle wind-swept wave ripples
        rip = 0.5 + 0.5 * np.sin(y * 6.2832 * 8.0 + 1.4 * np.sin(x * 6.2832 * 2.0) + 0.8 * n)
        col = lerp_rgb(c1, c2, np.clip(0.45 + 0.32 * rip + 0.22 * n, 0.0, 1.0))
        r, g, b = lerp_rgb(col, c3, smoothstep(0.72, 0.98, rip) * 0.35)

    else:  # painted_fabric / cozy soft matte
        weave = 0.5 + 0.25 * np.sin(x * 6.2832 * 18.0) * np.cos(y * 6.2832 * 18.0) + 0.25 * n
        r, g, b = lerp_rgb(c1, c2, np.clip(weave, 0.0, 1.0))

    return _create_image_mat(
        name, r, g, b,
        roughness=roughness,
        metallic=metallic,
        emission=emission,
        emission_strength=emission_strength,
        use_vcol=use_vcol,
    )


def make_palette():
    """Shared master hand-painted material palette matched directly to the user's reference art."""
    return {
        "wood_warm":      make_stylized_mat("Sty_WoodWarm", "painted_wood", (0.50, 0.29, 0.14), (0.72, 0.45, 0.23), (0.86, 0.62, 0.34), roughness=0.72),
        "wood_dark":      make_stylized_mat("Sty_WoodDark", "painted_wood", (0.32, 0.17, 0.09), (0.48, 0.27, 0.14), (0.62, 0.39, 0.20), roughness=0.74),
        "wood_honey":     make_stylized_mat("Sty_WoodHoney", "painted_wood", (0.64, 0.40, 0.19), (0.84, 0.59, 0.31), (0.94, 0.76, 0.46), roughness=0.68),
        "bark_oak":       make_stylized_mat("Sty_BarkOak", "painted_bark", (0.34, 0.19, 0.10), (0.54, 0.33, 0.17), (0.70, 0.47, 0.24), roughness=0.84),
        "bark_palm":      make_stylized_mat("Sty_BarkPalm", "painted_wood", (0.48, 0.30, 0.16), (0.68, 0.47, 0.26), (0.82, 0.62, 0.37), roughness=0.80),
        "leaf_sunlit":    make_stylized_mat("Sty_LeafSun", "painted_foliage", (0.14, 0.46, 0.16), (0.34, 0.72, 0.20), (0.66, 0.88, 0.26), roughness=0.76),
        "leaf_emerald":   make_stylized_mat("Sty_LeafEm", "painted_foliage", (0.10, 0.36, 0.18), (0.20, 0.56, 0.24), (0.42, 0.76, 0.28), roughness=0.78),
        "leaf_pine":      make_stylized_mat("Sty_LeafPine", "painted_foliage", (0.09, 0.31, 0.21), (0.17, 0.49, 0.29), (0.36, 0.69, 0.34), roughness=0.80),
        "leaf_palm":      make_stylized_mat("Sty_LeafPalm", "painted_foliage", (0.16, 0.48, 0.16), (0.36, 0.74, 0.21), (0.68, 0.89, 0.30), roughness=0.72),
        "roof_coral":     make_stylized_mat("Sty_RoofCoral", "painted_terracotta", (0.68, 0.24, 0.15), (0.88, 0.40, 0.24), (0.97, 0.60, 0.36), roughness=0.68),
        "roof_teal":      make_stylized_mat("Sty_RoofTeal", "painted_terracotta", (0.14, 0.44, 0.52), (0.24, 0.64, 0.70), (0.44, 0.82, 0.84), roughness=0.68),
        "roof_thatch":    make_stylized_mat("Sty_RoofThatch", "painted_thatch", (0.68, 0.48, 0.21), (0.88, 0.69, 0.34), (0.97, 0.83, 0.48), roughness=0.84),
        "stucco_cream":   make_stylized_mat("Sty_Stucco", "painted_stucco", (0.88, 0.78, 0.64), (0.97, 0.91, 0.80), (0.99, 0.95, 0.88), roughness=0.80),
        "stucco_peach":   make_stylized_mat("Sty_StuccoPeach", "painted_stucco", (0.90, 0.74, 0.62), (0.98, 0.86, 0.74), (1.00, 0.92, 0.84), roughness=0.78),
        "stone_warm":     make_stylized_mat("Sty_StoneWarm", "painted_rock", (0.48, 0.45, 0.52), (0.66, 0.63, 0.68), (0.82, 0.80, 0.82), roughness=0.80),
        "stone_masonry":  make_stylized_mat("Sty_StoneMasonry", "painted_stone", (0.48, 0.45, 0.50), (0.68, 0.65, 0.68), (0.82, 0.80, 0.80), roughness=0.82),
        "stone_cliff":    make_stylized_mat("Sty_StoneCliff", "painted_rock", (0.44, 0.40, 0.50), (0.62, 0.58, 0.64), (0.78, 0.74, 0.76), roughness=0.84),
        "waterfall_mat":  make_stylized_mat("Sty_Waterfall", "painted_waterfall", (0.18, 0.66, 0.92), (0.42, 0.84, 0.98), (0.94, 0.99, 1.00), roughness=0.20, emission=(0.35, 0.82, 0.98), emission_strength=0.22, use_vcol=False),
        "coffee_sign":    make_stylized_mat("Sty_CoffeeSign", "painted_coffee_sign", (0.34, 0.18, 0.09), (0.50, 0.29, 0.15), (0.99, 0.95, 0.85), roughness=0.70, use_vcol=False),
        "awning_red":     make_stylized_mat("Sty_AwningRed", "painted_awning", (0.88, 0.28, 0.20), (0.98, 0.94, 0.85), roughness=0.76, use_vcol=False),
        "awning_teal":    make_stylized_mat("Sty_AwningTeal", "painted_awning", (0.18, 0.64, 0.68), (0.98, 0.95, 0.86), roughness=0.76, use_vcol=False),
        "awning_amber":   make_stylized_mat("Sty_AwningAmber", "painted_awning", (0.94, 0.62, 0.18), (0.99, 0.95, 0.86), roughness=0.76, use_vcol=False),
        "mush_cap_red":   make_stylized_mat("Sty_MushCapRed", "painted_mushroom_cap", (0.78, 0.19, 0.12), (0.96, 0.38, 0.20), (0.99, 0.94, 0.82), roughness=0.58),
        "mush_stem":      make_stylized_mat("Sty_MushStem", "painted_stucco", (0.84, 0.74, 0.58), (0.96, 0.89, 0.76), (0.99, 0.95, 0.86), roughness=0.78),
        "lantern_glow":   make_stylized_mat("Sty_LanternGlow", "painted_lantern", (0.98, 0.62, 0.16), (1.00, 0.90, 0.52), roughness=0.25, emission=(1.0, 0.72, 0.26), emission_strength=2.2, use_vcol=False),
        "window_glow":    make_stylized_mat("Sty_WindowGlow", "painted_window", (0.96, 0.64, 0.22), (1.00, 0.89, 0.54), roughness=0.28, emission=(1.0, 0.75, 0.34), emission_strength=1.55, use_vcol=False),
        "chalkboard":     make_stylized_mat("Sty_Chalkboard", "painted_chalkboard", (0.14, 0.15, 0.18), (0.22, 0.24, 0.28), roughness=0.84, use_vcol=False),
        "paw_emblem":     make_stylized_mat("Sty_PawEmblem", "painted_paw_emblem", (0.96, 0.89, 0.74), (0.99, 0.94, 0.82), (0.56, 0.34, 0.17), roughness=0.68, use_vcol=False),
        "water_crystal":  make_stylized_mat("Sty_Water", "painted_water", (0.12, 0.58, 0.84), (0.28, 0.80, 0.94), (0.88, 0.98, 1.00), roughness=0.16, metallic=0.05, use_vcol=False),
        "sand_gold":      make_stylized_mat("Sty_SandGold", "painted_sand", (0.88, 0.72, 0.48), (0.97, 0.84, 0.60), (1.00, 0.92, 0.74), roughness=0.82),
        "iron_dark":      home_lib.make_mat_solid("Sty_Iron", (0.20, 0.17, 0.16), roughness=0.45, metallic=0.65),
        "brass_warm":     home_lib.make_mat_solid("Sty_Brass", (0.90, 0.70, 0.26), roughness=0.28, metallic=0.82),
        "flag_red":       home_lib.make_mat_solid("Sty_FlagRed", (0.90, 0.24, 0.20), roughness=0.72),
        "flower_pink":    home_lib.make_mat_solid("Sty_FlowerPink", (0.96, 0.44, 0.64), roughness=0.64),
        "flower_purple":  home_lib.make_mat_solid("Sty_FlowerPurp", (0.64, 0.42, 0.94), roughness=0.64),
        "flower_gold":    home_lib.make_mat_solid("Sty_FlowerGold", (0.99, 0.82, 0.24), roughness=0.60),
        "arcade_screen":  make_stylized_mat("Sty_ArcScreen", "painted_water", (0.14, 0.22, 0.62), (0.28, 0.78, 0.96), (0.98, 0.42, 0.86), roughness=0.18, emission=(0.35, 0.72, 1.0), emission_strength=1.5, use_vcol=False),
        "arcade_cab_red": make_stylized_mat("Sty_ArcCabRed", "painted_stucco", (0.68, 0.16, 0.28), (0.90, 0.26, 0.40), (0.99, 0.48, 0.58), roughness=0.58),
        "arcade_cab_blu": make_stylized_mat("Sty_ArcCabBlu", "painted_stucco", (0.14, 0.34, 0.74), (0.22, 0.54, 0.94), (0.46, 0.78, 1.00), roughness=0.58),
        "arcade_cab_pur": make_stylized_mat("Sty_ArcCabPur", "painted_stucco", (0.34, 0.16, 0.64), (0.54, 0.28, 0.88), (0.76, 0.52, 0.99), roughness=0.58),
        "neon_gold":      home_lib.make_mat_solid("Sty_NeonGold", (1.0, 0.82, 0.26), roughness=0.22, emission=(1.0, 0.80, 0.22), emission_strength=1.8),
        "neon_pink":      home_lib.make_mat_solid("Sty_NeonPink", (1.0, 0.36, 0.72), roughness=0.22, emission=(1.0, 0.34, 0.70), emission_strength=1.7),
        "neon_cyan":      home_lib.make_mat_solid("Sty_NeonCyan", (0.24, 0.92, 1.0), roughness=0.22, emission=(0.24, 0.90, 1.0), emission_strength=1.7),
        "cloud_white":    home_lib.make_mat_solid("Sty_Cloud", (0.98, 0.99, 1.00), roughness=0.92, emission=(0.94, 0.97, 1.0), emission_strength=0.18),
    }


# ==================== CHUNKY BEVELED PRIMITIVE HELPERS ====================
def add_bevel_box(name, size, loc, mat, col, parent, rot=(0, 0, 0), bevel=0.035, uv_scale=0.58, grad=True):
    """Chunky hand-crafted beveled timber/stone block (never razor-sharp!)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    b_amt = min(bevel, min(size) * 0.28)
    if b_amt > 0.002:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b_amt, segments=2, affect="EDGES", clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    auto_uv_box(obj, scale=uv_scale)
    if grad:
        apply_vertex_gradient(obj)
    home_lib.link_to_col(obj, col, parent)
    return obj


def add_tapered_cyl(name, r_bot, r_top, depth, loc, mat, col, parent, segs=12, rot=(0, 0, 0), uv_scale=0.65, grad=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=depth)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    auto_uv_box(obj, scale=uv_scale)
    if grad:
        apply_vertex_gradient(obj)
    home_lib.link_to_col(obj, col, parent)
    return obj


def add_emblem_disc(name, radius, thickness, loc, mat, col, parent, rot_z=0.0):
    """Centered 0..1 planar UV disc so 1 crisp paw print / coffee emblem sits dead-center (never tiled!)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=radius, radius2=radius, depth=thickness)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.radians(90), 3, "X"), verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = (0.0, 0.0, rot_z)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    uv_layer = obj.data.uv_layers.new(name="UVMap").data
    inv_d = 1.0 / max(radius * 2.0, 1e-4)
    for poly in obj.data.polygons:
        for li in poly.loop_indices:
            co = obj.data.vertices[obj.data.loops[li].vertex_index].co
            uv_layer[li].uv = (co.x * inv_d + 0.5, co.z * inv_d + 0.5)
    home_lib.link_to_col(obj, col, parent)
    return obj


def add_planar_panel(name, size, loc, mat, col, parent, rot=(0, 0, 0), bevel=0.02):
    """Centered 0..1 front-face planar UV signboard (for chalkboards, windows, paw plaques, COFFEE sign!)."""
    obj = add_bevel_box(name, size, loc, mat, col, parent, rot=rot, bevel=bevel, grad=False)
    uv_layer = obj.data.uv_layers.active.data
    sx, sy, sz = max(size[0], 1e-4), max(size[1], 1e-4), max(size[2], 1e-4)
    for poly in obj.data.polygons:
        for li in poly.loop_indices:
            co = obj.data.vertices[obj.data.loops[li].vertex_index].co
            if sx >= sy:
                uv_layer[li].uv = (co.x / sx + 0.5, co.z / sz + 0.5)
            else:
                uv_layer[li].uv = (co.y / sy + 0.5, co.z / sz + 0.5)
    return obj


def add_puff_cluster(name, radii_offsets, loc, mat, col, parent, rot_z=0.0, bot_tint=(0.66, 0.72, 0.76), top_tint=(1.12, 1.08, 0.96)):
    """Sculpted overlapping plush leaf-cluster / cloud / bush mesh (joined as 1 fast draw call!)."""
    bm = bmesh.new()
    for ox, oy, oz, rx, ry, rz in radii_offsets:
        res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        verts = res["verts"]
        for v in verts:
            # Subtle organic plump dimple so foliage looks hand-sculpted, not pure geometric balls
            ang = math.atan2(v.co.y, v.co.x)
            bump = 1.0 + 0.08 * math.sin(ang * 5.0 + v.co.z * 4.0)
            v.co.x = v.co.x * rx * bump + ox
            v.co.y = v.co.y * ry * bump + oy
            v.co.z = v.co.z * rz * bump + oz
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = (0.0, 0.0, rot_z)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    auto_uv_box(obj, scale=0.45)
    apply_vertex_gradient(obj, bot_tint=bot_tint, top_tint=top_tint)
    home_lib.link_to_col(obj, col, parent)
    return obj


# ==================== HERO STYLIZED WORLD PROPS (REFERENCE-ACCURATE!) ====================

def build_hanging_lantern(name, loc, pal, col, parent, scale=1.0, cord_len=0.55):
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)
    if cord_len > 0.01:
        add_tapered_cyl(f"{name}_Cord", 0.014, 0.014, cord_len, (0, 0, cord_len * 0.5), pal["iron_dark"], col, grp, segs=6, grad=False)
    # Chunky lantern cap, glowing honey-amber glass belly, dark bottom base
    add_tapered_cyl(f"{name}_Cap", 0.17, 0.05, 0.11, (0, 0, -0.04), pal["iron_dark"], col, grp, segs=8, grad=False)
    add_tapered_cyl(f"{name}_Glass", 0.115, 0.14, 0.24, (0, 0, -0.20), pal["lantern_glow"], col, grp, segs=8, uv_scale=2.2, grad=False)
    add_tapered_cyl(f"{name}_Base", 0.10, 0.13, 0.06, (0, 0, -0.34), pal["iron_dark"], col, grp, segs=8, grad=False)
    return grp


def build_lantern_post(name, loc, pal, col, parent, rot_z=0.0):
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    home_lib.link_to_col(grp, col, parent)
    add_bevel_box(f"{name}_Base", (0.34, 0.34, 0.36), (0, 0, 0.18), pal["stone_warm"], col, grp, bevel=0.04)
    add_bevel_box(f"{name}_Post", (0.16, 0.16, 2.25), (0, 0, 1.32), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Arm", (0.58, 0.11, 0.11), (0.24, 0, 2.32), pal["wood_dark"], col, grp, bevel=0.025)
    add_bevel_box(f"{name}_Brace", (0.42, 0.08, 0.08), (0.18, 0, 2.12), pal["wood_dark"], col, grp, rot=(0, math.radians(-38), 0), bevel=0.02)
    build_hanging_lantern(f"{name}_Lantern", (0.46, 0, 2.12), pal, col, grp, scale=0.88, cord_len=0.18)
    return grp


def build_hero_lantern_oak(name, loc, pal, col, parent, scale=1.0, rot_z=0.0, with_lanterns=True, with_plaques=True):
    """Iconic gnarled storybook oak tree with flared buttress roots, layered sunlit leaf canopy, plaques & hanging lanterns!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Flared gnarled trunk built in one organic bmesh with 5 chunky buttress roots
    bm = bmesh.new()
    rings = 9
    segs = 14
    ring_vs = []
    for ri in range(rings):
        u = ri / (rings - 1)
        z = u * 3.15
        # Wide flared base -> curvy waist -> spreading crown boughs
        r_base = 0.92 * ((1.0 - u) ** 2.4) + 0.44 * (1.0 - u * 0.25) + 0.26 * (u ** 3)
        cx = math.sin(u * 2.2) * 0.20
        cy = math.cos(u * 1.8) * 0.10 - 0.10
        rv = []
        for si in range(segs):
            a = (si / segs) * math.pi * 2.0
            root_flute = 1.0 + 0.34 * ((1.0 - u) ** 1.8) * max(0.0, math.cos(a * 5.0 + 0.4))
            twist = 0.06 * math.sin(a * 3.0 + u * 4.0)
            r = r_base * (root_flute + twist)
            rv.append(bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, z)))
        ring_vs.append(rv)
    for ri in range(rings - 1):
        for si in range(segs):
            ns = (si + 1) % segs
            bm.faces.new((ring_vs[ri][si], ring_vs[ri][ns], ring_vs[ri + 1][ns], ring_vs[ri + 1][si]))
    bm.faces.new(list(reversed(ring_vs[0])))
    bm.faces.new(ring_vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tme = bpy.data.meshes.new(name + "_TrunkMe")
    bm.to_mesh(tme)
    bm.free()
    trunk = bpy.data.objects.new(name + "_Trunk", tme)
    trunk.data.materials.append(pal["bark_oak"])
    for p in trunk.data.polygons:
        p.use_smooth = True
    auto_uv_box(trunk, scale=0.42)
    apply_vertex_gradient(trunk, bot_tint=(0.72, 0.64, 0.60), top_tint=(1.06, 1.02, 0.94))
    home_lib.link_to_col(trunk, col, grp)

    # 3 Thick curving limbs reaching outward into the canopy
    branch_specs = [
        ((0.75, -0.25, 2.75), (0.2, 0.85, -0.3), 1.55, 0.24, 0.13),
        ((-0.82, 0.18, 2.85), (-0.15, -0.92, 0.2), 1.65, 0.26, 0.13),
        ((0.12, 0.72, 2.95), (-0.75, 0.1, 0.0), 1.45, 0.22, 0.12),
    ]
    for idx, (bloc, brot, blen, rb, rt) in enumerate(branch_specs):
        add_tapered_cyl(f"{name}_Br_{idx}", rb, rt, blen, bloc, pal["bark_oak"], col, grp, segs=10, rot=brot, uv_scale=0.55)

    # Lush multi-layered sunlit canopy puffs (deep emerald lower + bright sunlit lime-green crown!)
    lower_puffs = [
        (-1.55, -0.45, 3.35, 1.25, 1.15, 0.82),
        ( 1.50, -0.35, 3.30, 1.28, 1.18, 0.82),
        (-0.20, -1.40, 3.38, 1.32, 1.15, 0.80),
        ( 0.25,  1.38, 3.45, 1.35, 1.20, 0.86),
        (-1.25,  0.95, 3.50, 1.18, 1.12, 0.82),
        ( 1.22,  0.92, 3.48, 1.16, 1.10, 0.82),
    ]
    upper_puffs = [
        ( 0.00,  0.00, 4.35, 1.62, 1.55, 1.05),
        (-1.05, -0.22, 4.05, 1.25, 1.18, 0.86),
        ( 1.08, -0.18, 4.08, 1.28, 1.20, 0.88),
        ( 0.08,  0.88, 4.22, 1.24, 1.18, 0.86),
        (-0.12, -0.92, 4.02, 1.20, 1.12, 0.82),
    ]
    add_puff_cluster(f"{name}_CanopyLo", lower_puffs, (0, 0, 0), pal["leaf_emerald"], col, grp, bot_tint=(0.60, 0.68, 0.76), top_tint=(1.02, 1.04, 0.94))
    add_puff_cluster(f"{name}_CanopyHi", upper_puffs, (0, 0, 0), pal["leaf_sunlit"], col, grp, bot_tint=(0.74, 0.80, 0.72), top_tint=(1.16, 1.12, 0.96))

    if with_lanterns:
        build_hanging_lantern(f"{name}_Lan1", ( 1.48, -0.78, 2.72), pal, col, grp, scale=0.92, cord_len=0.58)
        build_hanging_lantern(f"{name}_Lan2", (-1.38, -0.72, 2.82), pal, col, grp, scale=0.86, cord_len=0.52)
        build_hanging_lantern(f"{name}_Lan3", ( 0.42, -1.42, 2.78), pal, col, grp, scale=0.80, cord_len=0.55)

    if with_plaques:
        add_planar_panel(f"{name}_Sign1", (0.64, 0.07, 0.42), (0.04, -0.58, 1.65), pal["paw_emblem"], col, grp, rot=(0.06, 0, 0.08), bevel=0.02)
        add_bevel_box(f"{name}_Sign2", (0.58, 0.07, 0.30), (0.02, -0.62, 1.18), pal["wood_honey"], col, grp, rot=(0.04, 0, -0.06), bevel=0.025)

    return grp


def build_stylized_pine(name, loc, pal, col, parent, scale=1.0, rot_z=0.0):
    """Lush multi-tiered scalloped Nintendo-style pine tree (matches reference bottom-right!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_tapered_cyl(f"{name}_Trunk", 0.34, 0.18, 1.55, (0, 0, 0.75), pal["bark_oak"], col, grp, segs=10)

    # 4 Sculpted notched bough tiers
    tiers = [
        (1.38, 1.42, 1.40, 0.24),
        (2.32, 1.15, 1.28, 0.20),
        (3.16, 0.86, 1.12, 0.16),
        (3.92, 0.56, 0.96, 0.10),
    ]
    bm = bmesh.new()
    segs = 14
    for z0, rad, h, flare in tiers:
        base_vs = []
        mid_vs = []
        top_v = bm.verts.new((0, 0, z0 + h))
        for si in range(segs):
            a = (si / segs) * math.pi * 2.0
            scallop = 1.0 + 0.14 * math.sin(a * 7.0)
            z_dip = -0.10 * max(0.0, math.sin(a * 7.0))
            base_vs.append(bm.verts.new((math.cos(a) * rad * scallop, math.sin(a) * rad * scallop, z0 + z_dip)))
            mid_vs.append(bm.verts.new((math.cos(a) * rad * 0.54, math.sin(a) * rad * 0.54, z0 + h * 0.52)))
        bot_c = bm.verts.new((0, 0, z0 + 0.18))
        for si in range(segs):
            ns = (si + 1) % segs
            bm.faces.new((bot_c, base_vs[ns], base_vs[si]))
            bm.faces.new((base_vs[si], base_vs[ns], mid_vs[ns], mid_vs[si]))
            bm.faces.new((mid_vs[si], mid_vs[ns], top_v))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_BoughsMe")
    bm.to_mesh(me)
    bm.free()
    boughs = bpy.data.objects.new(name + "_Boughs", me)
    boughs.data.materials.append(pal["leaf_pine"])
    for p in boughs.data.polygons:
        p.use_smooth = True
    auto_uv_box(boughs, scale=0.45)
    apply_vertex_gradient(boughs, bot_tint=(0.64, 0.72, 0.80), top_tint=(1.15, 1.12, 0.96))
    home_lib.link_to_col(boughs, col, grp)
    return grp


def build_stylized_palm(name, loc, pal, col, parent, scale=1.0, rot_z=0.0, lean=0.75):
    """Curved ringed tropical palm tree with arched sculpted palm fronds & coconuts (matches reference top + beach!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Curved segmented trunk
    bm = bmesh.new()
    steps = 11
    segs = 10
    ring_vs = []
    top_pos = Vector((0, 0, 0))
    for i in range(steps):
        u = i / (steps - 1)
        cx = math.sin(u * 1.45) * lean
        cz = u * 4.45
        r = 0.30 * (1.0 - 0.50 * u) * (1.0 + 0.08 * math.sin(u * math.pi * 12.0))
        rv = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            rv.append(bm.verts.new((cx + math.cos(a) * r, math.sin(a) * r, cz)))
        ring_vs.append(rv)
        if i == steps - 1:
            top_pos = Vector((cx, 0.0, cz))
    for i in range(steps - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((ring_vs[i][s], ring_vs[i][ns], ring_vs[i + 1][ns], ring_vs[i + 1][s]))
    bm.faces.new(ring_vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_TrunkMe")
    bm.to_mesh(me)
    bm.free()
    trunk = bpy.data.objects.new(name + "_Trunk", me)
    trunk.data.materials.append(pal["bark_palm"])
    for p in trunk.data.polygons:
        p.use_smooth = True
    auto_uv_box(trunk, scale=0.75)
    apply_vertex_gradient(trunk)
    home_lib.link_to_col(trunk, col, grp)

    # 8 Arched lush sculpted palm fronds in one joined mesh
    fbm = bmesh.new()
    for fi in range(8):
        ang = (fi / 8.0) * math.pi * 2.0 + (0.18 if fi % 2 else 0.0)
        elev = 0.25 if fi % 2 == 0 else 0.55
        flen = 2.05 if fi % 2 == 0 else 1.72
        prev = None
        for k in range(7):
            t = k / 6.0
            dist = t * flen
            arch_z = elev * math.sin(t * math.pi * 0.72) - 0.58 * (t ** 2.2)
            w = 0.36 * math.sin(t * math.pi) + 0.06 * (1.0 - t)
            droop = -0.07 * w
            ca, sa = math.cos(ang), math.sin(ang)
            px, py = -sa, ca
            cx = top_pos.x + ca * dist
            cy = top_pos.y + sa * dist
            cz = top_pos.z + arch_z
            vL = fbm.verts.new((cx + px * w, cy + py * w, cz + droop))
            vC = fbm.verts.new((cx, cy, cz + 0.06 * (1.0 - t * 0.5)))
            vR = fbm.verts.new((cx - px * w, cy - py * w, cz + droop))
            if prev is not None:
                fbm.faces.new((prev[0], prev[1], vC, vL))
                fbm.faces.new((prev[1], prev[2], vR, vC))
            prev = (vL, vC, vR)
    bmesh.ops.recalc_face_normals(fbm, faces=fbm.faces)
    fme = bpy.data.meshes.new(name + "_FrondsMe")
    fbm.to_mesh(fme)
    fbm.free()
    fronds = bpy.data.objects.new(name + "_Fronds", fme)
    fronds.data.materials.append(pal["leaf_palm"])
    for p in fronds.data.polygons:
        p.use_smooth = True
    auto_uv_box(fronds, scale=0.60)
    apply_vertex_gradient(fronds, bot_tint=(0.72, 0.78, 0.74), top_tint=(1.15, 1.12, 0.94))
    home_lib.link_to_col(fronds, col, grp)

    # 3 Chunky coconuts nestled under the fronds
    c_puffs = [
        (top_pos.x + 0.16,  0.12, top_pos.z - 0.16, 0.14, 0.14, 0.16),
        (top_pos.x - 0.14,  0.14, top_pos.z - 0.18, 0.13, 0.13, 0.15),
        (top_pos.x + 0.02, -0.16, top_pos.z - 0.15, 0.14, 0.14, 0.16),
    ]
    add_puff_cluster(f"{name}_Coconuts", c_puffs, (0, 0, 0), pal["wood_dark"], col, grp)
    return grp


def build_giant_mushroom(name, loc, pal, col, parent, scale=1.0, rot_z=0.0, with_baby=True):
    """Iconic plump spotted red-and-cream storybook toadstool mushroom (matches reference bottom-right!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    def _one_mush(suffix, mloc, mscale, tilt_x=0.0):
        # Plump curved tapered cream stalk
        bm = bmesh.new()
        rings = 7
        segs = 14
        rvs = []
        for ri in range(rings):
            u = ri / (rings - 1)
            r = (0.34 * (1.0 - u) + 0.22 * u + 0.05 * math.sin(u * math.pi)) * mscale
            z = u * 0.95 * mscale
            ox = math.sin(u * 1.4) * 0.05 * mscale
            rvs.append([bm.verts.new((ox + math.cos(a) * r, math.sin(a) * r, z)) for a in [(s / segs) * 6.2832 for s in range(segs)]])
        for ri in range(rings - 1):
            for s in range(segs):
                ns = (s + 1) % segs
                bm.faces.new((rvs[ri][s], rvs[ri][ns], rvs[ri + 1][ns], rvs[ri + 1][s]))
        bm.faces.new(rvs[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        sme = bpy.data.meshes.new(f"{name}_{suffix}_StemMe")
        bm.to_mesh(sme)
        bm.free()
        stem = bpy.data.objects.new(f"{name}_{suffix}_Stem", sme)
        stem.location = mloc
        stem.rotation_euler = (tilt_x, 0, 0)
        stem.data.materials.append(pal["mush_stem"])
        for p in stem.data.polygons:
            p.use_smooth = True
        auto_uv_box(stem, scale=0.8)
        apply_vertex_gradient(stem, bot_tint=(0.78, 0.72, 0.68), top_tint=(1.04, 1.02, 0.96))
        home_lib.link_to_col(stem, col, grp)

        # Lush dome spotted coral-red cap with soft rolled rim
        cbm = bmesh.new()
        crings = 8
        csegs = 18
        crvs = []
        for ri in range(crings):
            u = ri / (crings - 1)
            # Rolled rim at u=0..0.15, wide dome up to crown
            theta = u * math.pi * 0.52
            r = (0.86 * math.cos(theta) + 0.08 * math.sin(u * math.pi)) * mscale
            z = (0.84 + 0.66 * math.sin(theta)) * mscale
            if ri == crings - 1:
                r = 0.02 * mscale
            crvs.append([cbm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for a in [(s / csegs) * 6.2832 for s in range(csegs)]])
        bot_c = cbm.verts.new((0, 0, 0.88 * mscale))
        top_c = cbm.verts.new((0, 0, 1.51 * mscale))
        for s in range(csegs):
            ns = (s + 1) % csegs
            cbm.faces.new((bot_c, crvs[0][ns], crvs[0][s]))
            cbm.faces.new((crvs[-1][s], crvs[-1][ns], top_c))
        for ri in range(crings - 1):
            for s in range(csegs):
                ns = (s + 1) % csegs
                cbm.faces.new((crvs[ri][s], crvs[ri][ns], crvs[ri + 1][ns], crvs[ri + 1][s]))
        bmesh.ops.recalc_face_normals(cbm, faces=cbm.faces)
        cme = bpy.data.meshes.new(f"{name}_{suffix}_CapMe")
        cbm.to_mesh(cme)
        cbm.free()
        cap = bpy.data.objects.new(f"{name}_{suffix}_Cap", cme)
        cap.location = mloc
        cap.rotation_euler = (tilt_x, 0, 0)
        cap.data.materials.append(pal["mush_cap_red"])
        for p in cap.data.polygons:
            p.use_smooth = True
        # Spherical UV unwrap so polka spots wrap beautifully around the cap!
        uv_layer = cap.data.uv_layers.new(name="UVMap").data
        for poly in cap.data.polygons:
            for li in poly.loop_indices:
                vco = cap.data.vertices[cap.data.loops[li].vertex_index].co
                u_ang = (math.atan2(vco.y, vco.x) / (math.pi * 2.0)) + 0.5
                v_h = max(0.0, min(1.0, (vco.z - 0.82 * mscale) / (0.70 * mscale)))
                uv_layer[li].uv = (u_ang * 1.5, v_h)
        apply_vertex_gradient(cap, bot_tint=(0.76, 0.66, 0.68), top_tint=(1.10, 1.06, 0.94))
        home_lib.link_to_col(cap, col, grp)

    _one_mush("Big", (0, 0, 0), 1.0, 0.05)
    if with_baby:
        _one_mush("Baby", (-0.88, -0.35, 0), 0.44, -0.10)
    return grp


def build_paw_cottage(name, loc, pal, col, parent, rot_z=0.0, scale=1.0, roof_key="roof_coral"):
    """Hero cozy village cottage straight from the top reference: cream stucco, chunky dark-oak timber framing,
    arched wooden door, circular paw emblem, attic porthole window, scalloped terracotta roof & glowing lanterns!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    roof_mat = pal[roof_key]
    # 1. Chunky stone foundation plinth & porch steps
    add_bevel_box(f"{name}_Plinth", (5.2, 4.0, 0.48), (0, 0, 0.24), pal["stone_masonry"], col, grp, bevel=0.06)
    add_bevel_box(f"{name}_Step1", (1.85, 0.72, 0.18), (0, -2.28, 0.09), pal["wood_warm"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Step2", (1.65, 0.52, 0.20), (0, -2.02, 0.24), pal["wood_warm"], col, grp, bevel=0.03)

    # 2. Warm cream stucco main body + protruding front gable vestibule
    add_bevel_box(f"{name}_Body", (4.85, 3.65, 2.55), (0, 0, 1.70), pal["stucco_cream"], col, grp, bevel=0.07)
    add_bevel_box(f"{name}_PorchWall", (2.45, 0.90, 2.55), (0, -1.95, 1.70), pal["stucco_cream"], col, grp, bevel=0.06)

    # 3. Chunky exposed oak timber framing posts, sill beams & top cornice beams
    for sx in (-2.38, -1.20, 1.20, 2.38):
        add_bevel_box(f"{name}_PostF_{sx:.1f}", (0.22, 0.22, 2.65), (sx, -1.80, 1.72), pal["wood_dark"], col, grp, bevel=0.03)
        add_bevel_box(f"{name}_PostB_{sx:.1f}", (0.22, 0.22, 2.65), (sx,  1.80, 1.72), pal["wood_dark"], col, grp, bevel=0.03)
    for sx in (-1.18, 1.18):
        add_bevel_box(f"{name}_PorchPost_{sx:.1f}", (0.20, 0.20, 2.65), (sx, -2.38, 1.72), pal["wood_warm"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_BeamTopF", (5.15, 0.24, 0.22), (0, -1.80, 2.95), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_BeamTopB", (5.15, 0.24, 0.22), (0,  1.80, 2.95), pal["wood_dark"], col, grp, bevel=0.03)

    # 4. Arched plank wooden door + warm glowing windows + round attic porthole + Paw Emblem!
    add_bevel_box(f"{name}_Door", (1.12, 0.14, 1.65), (0, -2.38, 1.25), pal["wood_dark"], col, grp, bevel=0.04)
    add_tapered_cyl(f"{name}_DoorArch", 0.56, 0.56, 0.14, (0, -2.38, 2.02), pal["wood_dark"], col, grp, segs=14, rot=(math.radians(90), 0, 0))
    # Paw emblem plaque right over the front porch arch!
    add_emblem_disc(f"{name}_PawPlaque", 0.44, 0.12, (0, -2.45, 2.86), pal["paw_emblem"], col, grp)
    # Glowing side windows with chunky timber sills & shutters
    for sx in (-1.78, 1.78):
        add_planar_panel(f"{name}_Win_{sx:.1f}", (0.82, 0.10, 0.88), (sx, -1.84, 1.65), pal["window_glow"], col, grp, bevel=0.02)
        add_bevel_box(f"{name}_Sill_{sx:.1f}", (0.98, 0.22, 0.12), (sx, -1.88, 1.18), pal["wood_warm"], col, grp, bevel=0.025)
    for sy in (-0.65, 0.65):
        add_planar_panel(f"{name}_SWinL_{sy:.1f}", (0.10, 0.80, 0.86), (-2.44, sy, 1.65), pal["window_glow"], col, grp, bevel=0.02)
        add_planar_panel(f"{name}_SWinR_{sy:.1f}", (0.10, 0.80, 0.86), ( 2.44, sy, 1.65), pal["window_glow"], col, grp, bevel=0.02)

    # 5. Main pitched terracotta tile roof + front cross-gable roof with round attic porthole window!
    add_bevel_box(f"{name}_RoofL", (5.85, 2.65, 0.28), (0, -1.08, 3.68), roof_mat, col, grp, rot=(math.radians(34), 0, 0), bevel=0.05, uv_scale=0.48)
    add_bevel_box(f"{name}_RoofR", (5.85, 2.65, 0.28), (0,  1.08, 3.68), roof_mat, col, grp, rot=(math.radians(-34), 0, 0), bevel=0.05, uv_scale=0.48)
    add_bevel_box(f"{name}_Ridge", (5.95, 0.34, 0.34), (0, 0, 4.46), pal["wood_warm"], col, grp, bevel=0.06)

    # Front triangular gable infill + scalloped gable roof slopes + round porthole window
    gbm = bmesh.new()
    v1 = gbm.verts.new((-1.22, -2.36, 2.90))
    v2 = gbm.verts.new(( 1.22, -2.36, 2.90))
    v3 = gbm.verts.new(( 0.00, -2.36, 4.55))
    v4 = gbm.verts.new((-1.22, -1.20, 2.90))
    v5 = gbm.verts.new(( 1.22, -1.20, 2.90))
    v6 = gbm.verts.new(( 0.00, -1.20, 4.55))
    gbm.faces.new((v1, v2, v3))
    gbm.faces.new((v6, v5, v4))
    gbm.faces.new((v1, v3, v6, v4))
    gbm.faces.new((v2, v5, v6, v3))
    bmesh.ops.recalc_face_normals(gbm, faces=gbm.faces)
    gme = bpy.data.meshes.new(name + "_GableMe")
    gbm.to_mesh(gme)
    gbm.free()
    gobj = bpy.data.objects.new(name + "_Gable", gme)
    gobj.data.materials.append(pal["stucco_cream"])
    auto_uv_box(gobj, scale=0.55)
    apply_vertex_gradient(gobj)
    home_lib.link_to_col(gobj, col, grp)

    add_bevel_box(f"{name}_GRoofL", (2.15, 1.95, 0.24), (-0.82, -1.85, 3.82), roof_mat, col, grp, rot=(0, math.radians(-48), 0), bevel=0.04, uv_scale=0.52)
    add_bevel_box(f"{name}_GRoofR", (2.15, 1.95, 0.24), ( 0.82, -1.85, 3.82), roof_mat, col, grp, rot=(0, math.radians( 48), 0), bevel=0.04, uv_scale=0.52)
    add_bevel_box(f"{name}_GRidge", (0.28, 2.08, 0.28), (0, -1.85, 4.62), pal["wood_warm"], col, grp, bevel=0.05)

    # Round attic window
    add_tapered_cyl(f"{name}_PortholeFrame", 0.42, 0.42, 0.14, (0, -2.38, 3.68), pal["wood_dark"], col, grp, segs=16, rot=(math.radians(90), 0, 0))
    add_emblem_disc(f"{name}_PortholeGlass", 0.32, 0.16, (0, -2.40, 3.68), pal["window_glow"], col, grp)

    # Warm glowing porch lanterns flanking the door + stone chimney!
    build_hanging_lantern(f"{name}_PorchLanL", (-0.88, -2.52, 2.38), pal, col, grp, scale=0.72, cord_len=0.14)
    build_hanging_lantern(f"{name}_PorchLanR", ( 0.88, -2.52, 2.38), pal, col, grp, scale=0.72, cord_len=0.14)
    add_bevel_box(f"{name}_Chimney", (0.72, 0.72, 1.45), (1.65, 0.75, 4.55), pal["stone_masonry"], col, grp, bevel=0.06)
    add_bevel_box(f"{name}_ChimCap", (0.90, 0.90, 0.18), (1.65, 0.75, 5.30), pal["wood_dark"], col, grp, bevel=0.04)
    return grp


def build_coffee_stall(name, loc, pal, col, parent, rot_z=0.0, scale=1.0, awning_key="awning_red"):
    """Hero OPEN-COUNTER wooden COFFEE Shop (exclusively for Whisker Cafe!):
    Low 0.76m front counter + wide open serving lane behind it so the NPC Barista Pet
    stands 100% clearly visible from head to waist waving and serving lattes!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Front serving counter ONLY (0.64m deep at y=-0.62, 0.74m tall) — leaves y=-0.28..+0.92 WIDE OPEN for the Barista!
    add_bevel_box(f"{name}_Counter", (3.25, 0.62, 0.72), (0, -0.62, 0.36), pal["wood_warm"], col, grp, bevel=0.04)
    add_bevel_box(f"{name}_Top", (3.55, 0.86, 0.12), (0, -0.62, 0.76), pal["wood_honey"], col, grp, bevel=0.03)
    # Wooden barista standing platform right behind counter (so Barista is clearly visible over counter!)
    add_bevel_box(f"{name}_BarDeck", (2.60, 0.95, 0.24), (0, 0.22, 0.12), pal["wood_dark"], col, grp, bevel=0.03)
    # 4 Stout corner timber posts + rear timber wall pushed back to y=+0.96
    for sx in (-1.52, 1.52):
        for sy in (-0.82, 0.88):
            add_bevel_box(f"{name}_Post_{sx:.1f}_{sy:.1f}", (0.18, 0.18, 2.72), (sx, sy, 1.38), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_BackWall", (3.12, 0.16, 2.48), (0, 0.96, 1.44), pal["wood_warm"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_BackShelf", (2.60, 0.32, 0.10), (0, 0.76, 1.45), pal["wood_honey"], col, grp, bevel=0.025)

    # Sloped terracotta roof + scalloped red-and-cream striped awning!
    add_bevel_box(f"{name}_Roof", (3.85, 2.45, 0.20), (0, 0.08, 2.94), pal["roof_coral"], col, grp, rot=(math.radians(15), 0, 0), bevel=0.04, uv_scale=0.55)
    add_bevel_box(f"{name}_Awning", (3.72, 1.32, 0.14), (0, -1.16, 2.54), pal[awning_key], col, grp, rot=(math.radians(24), 0, 0), bevel=0.03, uv_scale=0.65, grad=False)
    for i in range(8):
        sx = -1.58 + i * 0.45
        add_tapered_cyl(f"{name}_Scallop_{i}", 0.22, 0.22, 0.08, (sx, -1.76, 2.22), pal[awning_key], col, grp, segs=12, rot=(math.radians(90), 0, 0), uv_scale=0.65, grad=False)

    # Iconic arched wooden COFFEE header signboard
    add_bevel_box(f"{name}_SignBoard", (2.55, 0.16, 0.76), (0, -0.82, 3.08), pal["wood_dark"], col, grp, bevel=0.05)
    add_tapered_cyl(f"{name}_SignArch", 0.68, 0.68, 0.16, (0, -0.82, 3.44), pal["wood_dark"], col, grp, segs=16, rot=(math.radians(90), 0, 0))
    add_planar_panel(f"{name}_SignEmblem", (1.85, 0.18, 0.66), (0, -0.84, 3.22), pal["coffee_sign"], col, grp, bevel=0.02)

    # Espresso machine & jars tucked to the SIDES of the counter so center stays 100% clear for the Barista!
    add_bevel_box(f"{name}_Espresso", (0.52, 0.42, 0.48), (1.06, -0.60, 1.06), pal["stone_warm"], col, grp, bevel=0.035)
    add_bevel_box(f"{name}_EspTrim", (0.56, 0.10, 0.12), (1.06, -0.80, 1.22), pal["brass_warm"], col, grp, bevel=0.02, grad=False)
    for jx, jh, jm in ((-1.12, 0.28, pal["brass_warm"]), (-0.82, 0.24, pal["mush_cap_red"])):
        add_tapered_cyl(f"{name}_Jar_{jx:.1f}", 0.10, 0.09, jh, (jx, -0.62, 0.82 + jh * 0.5), jm, col, grp, segs=10)

    # A-frame chalkboard menu sign beside the stall + warm hanging lanterns inside & out!
    add_bevel_box(f"{name}_ChalkFrame", (0.76, 0.08, 1.02), (2.10, -0.88, 0.52), pal["wood_warm"], col, grp, rot=(math.radians(-12), 0, math.radians(-18)), bevel=0.025)
    add_planar_panel(f"{name}_ChalkFace", (0.64, 0.09, 0.86), (2.09, -0.89, 0.52), pal["chalkboard"], col, grp, rot=(math.radians(-12), 0, math.radians(-18)), bevel=0.01)
    build_hanging_lantern(f"{name}_LanL", (-1.34, -1.10, 2.22), pal, col, grp, scale=0.66, cord_len=0.14)
    build_hanging_lantern(f"{name}_LanR", ( 1.34, -1.10, 2.22), pal, col, grp, scale=0.66, cord_len=0.14)
    return grp


def build_artisan_stall(name, loc, pal, col, parent, rot_z=0.0, scale=1.0, awning_key="awning_teal", goods="fruit"):
    """Open-counter colorful hand-painted Marketplace Stall (Fruit, Flowers, Bakery, or Trinkets)
    with a wooden shopkeeper step-deck behind the low front display counter so Market NPCs are 100% visible!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Low front display counter (y=-0.42, height 0.76m) + open lane behind it with 0.24m shopkeeper step-deck!
    add_bevel_box(f"{name}_Base", (3.15, 0.62, 0.72), (0, -0.42, 0.36), pal["wood_warm"], col, grp, bevel=0.04)
    add_bevel_box(f"{name}_Top", (3.40, 0.84, 0.11), (0, -0.42, 0.76), pal["wood_honey"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Deck", (2.55, 0.88, 0.24), (0, 0.34, 0.12), pal["wood_dark"], col, grp, bevel=0.03)
    for sx in (-1.48, 1.48):
        for sy in (-0.68, 0.82):
            add_bevel_box(f"{name}_Post_{sx:.1f}_{sy:.1f}", (0.16, 0.16, 2.58), (sx, sy, 1.30), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Awning", (3.68, 2.25, 0.14), (0, -0.10, 2.58), pal[awning_key], col, grp, rot=(math.radians(17), 0, 0), bevel=0.03, uv_scale=0.60, grad=False)
    for i in range(8):
        sx = -1.56 + i * 0.445
        add_tapered_cyl(f"{name}_Val_{i}", 0.21, 0.21, 0.08, (sx, -1.20, 2.22), pal[awning_key], col, grp, segs=12, rot=(math.radians(90), 0, 0), uv_scale=0.60, grad=False)

    # Display goods tucked cleanly along the front display counter (leaving center sightline clear for Shopkeeper!)
    if goods == "fruit":
        for i, (cx, fmat) in enumerate(((-1.05, pal["flag_red"]), (0.0, pal["flower_gold"]), (1.05, pal["leaf_sunlit"]))):
            add_bevel_box(f"{name}_Crate_{i}", (0.68, 0.46, 0.18), (cx, -0.46, 0.90), pal["wood_dark"], col, grp, rot=(0.14, 0, 0), bevel=0.025)
            puffs = [(-0.15, -0.06, 0.10, 0.13, 0.13, 0.12), (0.04, -0.04, 0.11, 0.13, 0.13, 0.12), (0.16, 0.04, 0.10, 0.12, 0.12, 0.11)]
            add_puff_cluster(f"{name}_Fruit_{i}", puffs, (cx, -0.46, 0.95), fmat, col, grp)
    elif goods == "flowers":
        for i, (cx, fmat) in enumerate(((-1.12, pal["flower_pink"]), (-0.65, pal["flower_purple"]), (0.65, pal["flower_gold"]), (1.12, pal["flower_pink"]))):
            add_tapered_cyl(f"{name}_Pot_{i}", 0.14, 0.19, 0.24, (cx, -0.46, 0.94), pal["roof_coral"], col, grp, segs=10)
            add_puff_cluster(f"{name}_Bloom_{i}", [(0, 0, 0.15, 0.21, 0.21, 0.19)], (cx, -0.46, 1.00), fmat, col, grp)
    elif goods == "bakery":
        for i, cx in enumerate((-1.08, -0.58, 0.58, 1.08)):
            add_bevel_box(f"{name}_Tray_{i}", (0.44, 0.42, 0.05), (cx, -0.46, 0.84), pal["wood_dark"], col, grp, bevel=0.015)
            add_puff_cluster(f"{name}_Loaf_{i}", [(0, 0, 0.08, 0.19, 0.14, 0.11)], (cx, -0.46, 0.88), pal["sand_gold"], col, grp)
    else:  # trinkets / potions
        for i, (cx, m) in enumerate(((-1.10, pal["neon_cyan"]), (-0.64, pal["neon_pink"]), (0.64, pal["neon_gold"]), (1.10, pal["brass_warm"]))):
            add_tapered_cyl(f"{name}_Bottle_{i}", 0.11, 0.065, 0.30, (cx, -0.46, 0.97), m, col, grp, segs=10, grad=False)
    build_hanging_lantern(f"{name}_Lan", (0.0, -0.92, 2.26), pal, col, grp, scale=0.60, cord_len=0.14)
    return grp


def build_park_bench(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Chunky hand-painted wooden park / plaza / arcade bench with backrest & armrests!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_bevel_box(f"{name}_Seat", (1.92, 0.58, 0.11), (0, 0, 0.44), pal["wood_honey"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Back1", (1.92, 0.09, 0.22), (0, 0.28, 0.74), pal["wood_warm"], col, grp, rot=(math.radians(-10), 0, 0), bevel=0.025)
    add_bevel_box(f"{name}_Back2", (1.92, 0.09, 0.22), (0, 0.32, 1.00), pal["wood_honey"], col, grp, rot=(math.radians(-10), 0, 0), bevel=0.025)
    for sx in (-0.82, 0.82):
        add_bevel_box(f"{name}_LegF_{sx:.1f}", (0.12, 0.12, 0.46), (sx, -0.22, 0.23), pal["iron_dark"], col, grp, bevel=0.025, grad=False)
        add_bevel_box(f"{name}_LegB_{sx:.1f}", (0.12, 0.12, 1.06), (sx,  0.26, 0.53), pal["iron_dark"], col, grp, bevel=0.025, grad=False)
        add_bevel_box(f"{name}_Arm_{sx:.1f}",  (0.11, 0.58, 0.09), (sx,  0.02, 0.66), pal["wood_dark"], col, grp, bevel=0.02)
    return grp


def build_stone_fountain(name, loc, pal, col, parent, scale=1.0):
    """Refined sculpted 3-tier hand-painted storybook stone fountain with recessed turquoise water basins,
    carved stone coping rim, brass crown finial, and graceful translucent water sheets
    (paired with live animated running water jets, ripples & spray droplets in Three.js!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Stepped circular stone apron + recessed basin wall + thick carved coping lip
    add_tapered_cyl(f"{name}_StepBase", 3.25, 3.15, 0.20, (0, 0, 0.10), pal["stone_masonry"], col, grp, segs=16)
    add_tapered_cyl(f"{name}_BasinWall", 2.86, 2.92, 0.62, (0, 0, 0.48), pal["stone_masonry"], col, grp, segs=16)
    # 12 Carved coping blocks around the basin rim so the water sits visibly INSIDE a recessed pool!
    for i in range(12):
        a = (i / 12.0) * math.pi * 2.0
        add_bevel_box(f"{name}_Coping_{i}", (1.52, 0.36, 0.18), (math.cos(a) * 2.74, math.sin(a) * 2.74, 0.85), pal["stone_warm"], col, grp, rot=(0, 0, a + math.pi * 0.5), bevel=0.04)
    # Sparkling crystal turquoise pool surface sitting cleanly above BasinWall (z=0.79) & recessed inside the Coping rim (top z=0.94)!
    add_tapered_cyl(f"{name}_Pool", 2.62, 2.62, 0.08, (0, 0, 0.81), pal["water_crystal"], col, grp, segs=18, grad=False)

    # Sculpted lower stone column + scalloped Tier-1 basin + crystal water disc
    add_tapered_cyl(f"{name}_Col1", 0.74, 0.48, 1.15, (0, 0, 1.24), pal["stone_warm"], col, grp, segs=14)
    add_tapered_cyl(f"{name}_Bowl1", 0.52, 1.48, 0.36, (0, 0, 1.92), pal["stone_warm"], col, grp, segs=16)
    add_tapered_cyl(f"{name}_Water1", 1.32, 1.32, 0.07, (0, 0, 2.08), pal["water_crystal"], col, grp, segs=16, grad=False)

    # Sculpted upper column + Tier-2 basin + golden brass nozzle finial
    add_tapered_cyl(f"{name}_Col2", 0.42, 0.28, 0.88, (0, 0, 2.50), pal["stone_warm"], col, grp, segs=12)
    add_tapered_cyl(f"{name}_Bowl2", 0.30, 0.84, 0.26, (0, 0, 3.00), pal["stone_warm"], col, grp, segs=14)
    add_tapered_cyl(f"{name}_Water2", 0.72, 0.72, 0.06, (0, 0, 3.12), pal["water_crystal"], col, grp, segs=14, grad=False)
    add_tapered_cyl(f"{name}_Finial", 0.18, 0.06, 0.48, (0, 0, 3.40), pal["brass_warm"], col, grp, segs=10, grad=False)
    return grp


def build_arcade_cabinet(name, loc, pal, col, parent, rot_z=0.0, cab_key="arcade_cab_red", scale=1.0):
    """Chunky hand-painted 2.5D retro-fantasy Arcade Cabinet with glowing screen, joystick, colorful buttons & lit marquee!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    cab_mat = pal[cab_key]
    add_bevel_box(f"{name}_Base", (1.15, 0.95, 1.05), (0, 0, 0.525), cab_mat, col, grp, bevel=0.05)
    add_bevel_box(f"{name}_Upper", (1.15, 0.78, 1.15), (0, 0.10, 1.60), cab_mat, col, grp, bevel=0.05)
    add_bevel_box(f"{name}_MarqueeBox", (1.22, 0.96, 0.34), (0, -0.02, 2.28), cab_mat, col, grp, bevel=0.04)
    add_planar_panel(f"{name}_MarqueeGlow", (1.04, 0.10, 0.24), (0, -0.49, 2.28), pal["neon_gold"], col, grp, bevel=0.015)
    # Glowing tilted arcade screen!
    add_planar_panel(f"{name}_Screen", (0.92, 0.10, 0.78), (0, -0.30, 1.56), pal["arcade_screen"], col, grp, rot=(math.radians(-16), 0, 0), bevel=0.02)
    # Control deck with chunky joystick & glowing arcade buttons!
    add_bevel_box(f"{name}_Deck", (1.18, 0.48, 0.14), (0, -0.56, 1.02), pal["wood_dark"], col, grp, rot=(math.radians(10), 0, 0), bevel=0.025)
    add_tapered_cyl(f"{name}_Stick", 0.03, 0.03, 0.18, (-0.30, -0.60, 1.16), pal["iron_dark"], col, grp, segs=8, grad=False)
    add_puff_cluster(f"{name}_Knob", [(0, 0, 0, 0.08, 0.08, 0.08)], (-0.30, -0.60, 1.26), pal["neon_pink"], col, grp)
    for idx, (bx, bm) in enumerate(((0.06, pal["neon_cyan"]), (0.24, pal["neon_gold"]), (0.40, pal["neon_pink"]))):
        add_tapered_cyl(f"{name}_Btn_{idx}", 0.06, 0.06, 0.05, (bx, -0.62, 1.11), bm, col, grp, segs=10, grad=False)
    return grp


def build_claw_machine(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Hand-painted 2.5D Plushie Claw Machine with pastel toys visible inside & glowing golden roof!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_bevel_box(f"{name}_Base", (1.42, 1.32, 0.98), (0, 0, 0.49), pal["arcade_cab_pur"], col, grp, bevel=0.06)
    add_bevel_box(f"{name}_Top", (1.50, 1.40, 0.36), (0, 0, 2.38), pal["arcade_cab_red"], col, grp, bevel=0.06)
    add_planar_panel(f"{name}_Sign", (1.18, 0.10, 0.24), (0, -0.71, 2.38), pal["neon_pink"], col, grp, bevel=0.015)
    for sx in (-0.64, 0.64):
        for sy in (-0.58, 0.58):
            add_bevel_box(f"{name}_Corner_{sx:.1f}_{sy:.1f}", (0.14, 0.14, 1.32), (sx, sy, 1.60), pal["neon_gold"], col, grp, bevel=0.025, grad=False)
    # Cute plushie spheres piled inside + hanging metallic claw!
    for i, (px, py, pm) in enumerate(((-0.34, -0.18, pal["flower_pink"]), (0.28, -0.15, pal["neon_cyan"]), (0.0, 0.22, pal["flower_gold"]), (-0.28, 0.20, pal["flower_purple"]), (0.32, 0.18, pal["mush_cap_red"]))):
        add_puff_cluster(f"{name}_Plush_{i}", [(0, 0, 0, 0.22, 0.22, 0.20)], (px, py, 1.15), pm, col, grp)
    add_tapered_cyl(f"{name}_Cable", 0.025, 0.025, 0.55, (0, 0, 1.96), pal["iron_dark"], col, grp, segs=6, grad=False)
    add_tapered_cyl(f"{name}_Claw", 0.18, 0.06, 0.22, (0, 0, 1.62), pal["brass_warm"], col, grp, segs=6, grad=False)
    return grp


def build_star_archway(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Glowing hand-painted Starlight Arcade entrance archway with twin neon pillars & star crest!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    for sx in (-2.4, 2.4):
        add_bevel_box(f"{name}_Pillar_{sx:.1f}", (0.58, 0.58, 3.8), (sx, 0, 1.9), pal["arcade_cab_pur"], col, grp, bevel=0.07)
        add_bevel_box(f"{name}_Ring_{sx:.1f}", (0.72, 0.72, 0.24), (sx, 0, 3.6), pal["neon_cyan"], col, grp, bevel=0.04, grad=False)
    add_bevel_box(f"{name}_Beam", (5.6, 0.62, 0.68), (0, 0, 4.05), pal["arcade_cab_blu"], col, grp, bevel=0.08)
    add_planar_panel(f"{name}_Marquee", (4.4, 0.12, 0.42), (0, -0.34, 4.05), pal["neon_gold"], col, grp, bevel=0.02)
    add_puff_cluster(f"{name}_Star", [(0, 0, 0, 0.48, 0.18, 0.48)], (0, 0, 4.78), pal["neon_pink"], col, grp)
    return grp


def build_wooden_slide(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Hand-painted storybook wooden playground slide for Sunbeam Park!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    for sx in (-0.65, 0.65):
        for sy in (-0.65, 0.65):
            add_bevel_box(f"{name}_P_{sx:.1f}_{sy:.1f}", (0.16, 0.16, 2.35), (sx, sy, 1.18), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_Plat", (1.52, 1.52, 0.18), (0, 0, 1.65), pal["wood_honey"], col, grp, bevel=0.035)
    add_tapered_cyl(f"{name}_Roof", 1.35, 0.15, 0.85, (0, 0, 2.75), pal["roof_coral"], col, grp, segs=4, rot=(0, 0, math.radians(45)))
    # Sloped colorful coral chute + wooden ladder steps on back!
    add_bevel_box(f"{name}_Chute", (0.92, 2.65, 0.14), (0, -1.78, 0.88), pal["roof_coral"], col, grp, rot=(math.radians(32), 0, 0), bevel=0.04)
    for i in range(4):
        add_bevel_box(f"{name}_Step_{i}", (0.85, 0.18, 0.08), (0, 0.85 + i * 0.24, 0.35 + i * 0.34), pal["wood_honey"], col, grp, bevel=0.02)
    return grp


def build_swing_set(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Hand-painted chunky timber A-frame park swing set with two hanging wooden swings!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    for sx in (-1.85, 1.85):
        add_bevel_box(f"{name}_AF_{sx:.1f}", (0.16, 0.16, 2.85), (sx, -0.58, 1.35), pal["wood_warm"], col, grp, rot=(math.radians(-20), 0, 0), bevel=0.03)
        add_bevel_box(f"{name}_AB_{sx:.1f}", (0.16, 0.16, 2.85), (sx,  0.58, 1.35), pal["wood_warm"], col, grp, rot=(math.radians( 20), 0, 0), bevel=0.03)
    add_bevel_box(f"{name}_TopBar", (4.15, 0.20, 0.20), (0, 0, 2.68), pal["wood_dark"], col, grp, bevel=0.04)
    for swx in (-0.75, 0.75):
        add_bevel_box(f"{name}_Seat_{swx:.1f}", (0.68, 0.32, 0.08), (swx, 0, 0.56), pal["wood_honey"], col, grp, bevel=0.02)
        for rx in (-0.28, 0.28):
            add_tapered_cyl(f"{name}_Rope_{swx:.1f}_{rx:.1f}", 0.018, 0.018, 2.08, (swx + rx, 0, 1.62), pal["iron_dark"], col, grp, segs=6, grad=False)
    return grp


def build_watchtower(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Chunky timber lookout tower with X-braces, deck rails, coral roof & red pennant flag (top-right reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    for sx in (-1.05, 1.05):
        for sy in (-1.05, 1.05):
            add_bevel_box(f"{name}_Leg_{sx:.1f}_{sy:.1f}", (0.24, 0.24, 4.6), (sx * 0.92, sy * 0.92, 2.3), pal["wood_warm"], col, grp,
                          rot=(math.radians(4 * (-1 if sy > 0 else 1)), math.radians(4 * (1 if sx > 0 else -1)), 0), bevel=0.04)
    # Cross-bracing & lookout deck
    add_bevel_box(f"{name}_Deck", (2.65, 2.65, 0.24), (0, 0, 3.65), pal["wood_honey"], col, grp, bevel=0.04)
    add_bevel_box(f"{name}_X1", (2.5, 0.14, 0.14), (0, -0.95, 1.85), pal["wood_dark"], col, grp, rot=(0, math.radians(42), 0), bevel=0.025)
    add_bevel_box(f"{name}_X2", (2.5, 0.14, 0.14), (0, -0.95, 1.85), pal["wood_dark"], col, grp, rot=(0, math.radians(-42), 0), bevel=0.025)
    for rloc, rsize in (
        ((0, -1.22, 4.32), (2.6, 0.14, 0.14)), ((0, 1.22, 4.32), (2.6, 0.14, 0.14)),
        ((-1.22, 0, 4.32), (0.14, 2.6, 0.14)), ((1.22, 0, 4.32), (0.14, 2.6, 0.14)),
    ):
        add_bevel_box(f"{name}_Rail_{rloc[0]:.1f}_{rloc[1]:.1f}", rsize, rloc, pal["wood_dark"], col, grp, bevel=0.025)
    for sx in (-1.02, 1.02):
        for sy in (-1.02, 1.02):
            add_bevel_box(f"{name}_UPost_{sx:.1f}_{sy:.1f}", (0.18, 0.18, 1.65), (sx, sy, 4.55), pal["wood_dark"], col, grp, bevel=0.03)
    # Coral pyramid roof + flag mast & red flag
    add_tapered_cyl(f"{name}_Roof", 2.05, 0.18, 1.35, (0, 0, 5.92), pal["roof_coral"], col, grp, segs=4, rot=(0, 0, math.radians(45)), uv_scale=0.45)
    add_tapered_cyl(f"{name}_Mast", 0.045, 0.035, 1.35, (0, 0, 7.15), pal["wood_dark"], col, grp, segs=8)
    add_bevel_box(f"{name}_Flag", (0.85, 0.05, 0.44), (0.42, 0, 7.52), pal["flag_red"], col, grp, rot=(0, 0, 0.12), bevel=0.015, grad=False)
    return grp


def build_arched_bridge(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Curved wooden arched footbridge with plank deck & rails (matches reference bottom-right!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    n_planks = 13
    span = 4.6
    for i in range(n_planks):
        u = (i / (n_planks - 1)) * 2.0 - 1.0  # -1..1
        px = u * (span * 0.5)
        pz = 0.52 * (1.0 - u * u) + 0.08
        slope = -math.atan(-1.04 * u / (span * 0.5))
        add_bevel_box(f"{name}_Plank_{i}", (0.34, 1.95, 0.11), (px, 0, pz), pal["wood_honey"] if i % 2 == 0 else pal["wood_warm"], col, grp, rot=(0, slope, 0), bevel=0.025)

    for sy in (-0.96, 0.96):
        # 5 Rail posts following the arch
        for k in range(5):
            u = (k / 4.0) * 2.0 - 1.0
            px = u * (span * 0.46)
            pz = 0.52 * (1.0 - u * u) + 0.52
            add_bevel_box(f"{name}_Post_{sy:.1f}_{k}", (0.14, 0.14, 0.96), (px, sy, pz), pal["wood_dark"], col, grp, bevel=0.03)
        # Curved rail segments
        for k in range(4):
            u0 = (k / 4.0) * 2.0 - 1.0
            u1 = ((k + 1) / 4.0) * 2.0 - 1.0
            um = 0.5 * (u0 + u1)
            px = um * (span * 0.46)
            pz = 0.52 * (1.0 - um * um) + 0.92
            dz = 0.52 * ((1.0 - u1 * u1) - (1.0 - u0 * u0))
            dx = (u1 - u0) * (span * 0.46)
            ang = -math.atan2(dz, dx)
            seg_len = math.hypot(dx, dz) + 0.08
            add_bevel_box(f"{name}_Rail_{sy:.1f}_{k}", (seg_len, 0.12, 0.12), (px, sy, pz), pal["wood_warm"], col, grp, rot=(0, ang, 0), bevel=0.025)
    return grp


def build_picnic_table(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Chunky beveled-plank wooden picnic table (matches reference bottom-right!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    for py in (-0.30, 0.0, 0.30):
        add_bevel_box(f"{name}_Top_{py:.1f}", (2.05, 0.28, 0.10), (0, py, 0.78), pal["wood_honey"], col, grp, bevel=0.025)
    for sy in (-0.86, 0.86):
        add_bevel_box(f"{name}_Bench_{sy:.1f}", (2.05, 0.34, 0.09), (0, sy, 0.42), pal["wood_warm"], col, grp, bevel=0.025)
    for sx in (-0.72, 0.72):
        add_bevel_box(f"{name}_LegA_{sx:.1f}", (0.12, 1.05, 0.12), (sx, -0.32, 0.39), pal["wood_dark"], col, grp, rot=(math.radians(48), 0, 0), bevel=0.025)
        add_bevel_box(f"{name}_LegB_{sx:.1f}", (0.12, 1.05, 0.12), (sx,  0.32, 0.39), pal["wood_dark"], col, grp, rot=(math.radians(-48), 0, 0), bevel=0.025)
        add_bevel_box(f"{name}_Tie_{sx:.1f}", (0.12, 1.88, 0.11), (sx, 0, 0.35), pal["wood_dark"], col, grp, bevel=0.02)
    return grp


def build_round_tavern_table(name, loc, pal, col, parent, scale=1.0):
    """Large chunky round communal wooden table + stools (matches top-center reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_tapered_cyl(f"{name}_Top", 1.38, 1.42, 0.16, (0, 0, 0.74), pal["wood_honey"], col, grp, segs=18)
    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + 0.4
        add_bevel_box(f"{name}_Leg_{i}", (0.20, 0.20, 0.70), (math.cos(a) * 0.88, math.sin(a) * 0.88, 0.35), pal["wood_dark"], col, grp, bevel=0.035)
    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + 0.85
        sx, sy = math.cos(a) * 1.78, math.sin(a) * 1.78
        add_tapered_cyl(f"{name}_Stool_{i}", 0.26, 0.28, 0.10, (sx, sy, 0.46), pal["wood_warm"], col, grp, segs=12)
        add_tapered_cyl(f"{name}_SLeg_{i}", 0.17, 0.14, 0.44, (sx, sy, 0.22), pal["wood_dark"], col, grp, segs=8)
    return grp


def build_split_fence(name, loc, pal, col, parent, rot_z=0.0, panels=3):
    """Chunky split-rail wooden fence with varied beveled post heights."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    home_lib.link_to_col(grp, col, parent)

    step = 1.45
    x0 = -(panels * step) * 0.5
    for i in range(panels + 1):
        px = x0 + i * step
        h = 0.96 + 0.08 * math.sin(i * 2.3)
        add_bevel_box(f"{name}_P_{i}", (0.17, 0.17, h), (px, 0, h * 0.5), pal["wood_warm"], col, grp, bevel=0.035)
    for i in range(panels):
        mx = x0 + (i + 0.5) * step
        add_bevel_box(f"{name}_R1_{i}", (step + 0.06, 0.09, 0.14), (mx, 0, 0.72), pal["wood_honey"], col, grp, bevel=0.022)
        add_bevel_box(f"{name}_R2_{i}", (step + 0.06, 0.09, 0.14), (mx, 0, 0.36), pal["wood_warm"], col, grp, bevel=0.022)
    return grp


def build_arrow_signpost(name, loc, pal, col, parent, rot_z=0.0):
    """Carved multi-arrow trail wooden signpost (matches reference bottom-right!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    home_lib.link_to_col(grp, col, parent)

    add_bevel_box(f"{name}_Post", (0.18, 0.18, 2.25), (0, 0, 1.12), pal["wood_dark"], col, grp, bevel=0.035)
    for idx, (z, rz, sx_off) in enumerate(((1.82, 0.15, 0.12), (1.38, -0.22, -0.10), (0.94, 0.08, 0.08))):
        add_bevel_box(f"{name}_Arr_{idx}", (1.18, 0.09, 0.32), (sx_off, -0.10, z), pal["wood_honey"] if idx % 2 == 0 else pal["wood_warm"], col, grp, rot=(0, 0, rz), bevel=0.028)
    return grp


def build_beach_lounger_set(name, loc, pal, col, parent, rot_z=0.0):
    """Scalloped red-and-cream beach umbrella + slatted wooden lounger + wooden crate with brass lantern (bottom-left reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    home_lib.link_to_col(grp, col, parent)

    # Umbrella pole + scalloped dome canopy
    add_tapered_cyl(f"{name}_Pole", 0.06, 0.05, 2.55, (-0.35, 0.35, 1.25), pal["wood_warm"], col, grp, segs=10, rot=(0.08, 0.06, 0))
    add_tapered_cyl(f"{name}_Canopy", 1.55, 0.16, 0.62, (-0.28, 0.42, 2.42), pal["awning_red"], col, grp, segs=12, rot=(0.08, 0.06, 0), uv_scale=0.45, grad=False)
    add_tapered_cyl(f"{name}_Finial", 0.09, 0.04, 0.14, (-0.25, 0.44, 2.76), pal["wood_honey"], col, grp, segs=8)

    # Slatted wooden beach lounger
    add_bevel_box(f"{name}_FrameL", (0.10, 1.75, 0.12), (-0.42, -0.35, 0.34), pal["wood_warm"], col, grp, bevel=0.025)
    add_bevel_box(f"{name}_FrameR", (0.10, 1.75, 0.12), ( 0.42, -0.35, 0.34), pal["wood_warm"], col, grp, bevel=0.025)
    for i in range(6):
        add_bevel_box(f"{name}_Slat_{i}", (0.80, 0.22, 0.05), (0, -1.05 + i * 0.26, 0.40), pal["wood_honey"], col, grp, bevel=0.015)
    # Reclined slatted backrest
    add_bevel_box(f"{name}_Back", (0.84, 0.85, 0.08), (0, 0.62, 0.72), pal["wood_honey"], col, grp, rot=(math.radians(48), 0, 0), bevel=0.02)
    for lx in (-0.38, 0.38):
        for ly in (-1.02, 0.35):
            add_bevel_box(f"{name}_Leg_{lx:.1f}_{ly:.1f}", (0.09, 0.09, 0.34), (lx, ly, 0.17), pal["wood_dark"], col, grp, bevel=0.02)

    # Side crate + brass lantern
    add_bevel_box(f"{name}_Crate", (0.58, 0.52, 0.46), (1.02, -0.45, 0.23), pal["wood_warm"], col, grp, rot=(0, 0, 0.22), bevel=0.03)
    build_hanging_lantern(f"{name}_Lan", (1.02, -0.45, 0.82), pal, col, grp, scale=0.72, cord_len=0.0)
    return grp


def build_sandcastle(name, loc, pal, col, parent, scale=1.0):
    """Fairytale 4-turret sandcastle with red flag + beach ball & starfish (bottom-left reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_bevel_box(f"{name}_Base", (1.15, 1.15, 0.52), (0, 0, 0.26), pal["sand_gold"], col, grp, bevel=0.07)
    add_tapered_cyl(f"{name}_Keep", 0.34, 0.28, 0.92, (0, 0, 0.62), pal["sand_gold"], col, grp, segs=12)
    for tx in (-0.48, 0.48):
        for ty in (-0.48, 0.48):
            add_tapered_cyl(f"{name}_Tur_{tx:.1f}_{ty:.1f}", 0.20, 0.17, 0.74, (tx, ty, 0.37), pal["sand_gold"], col, grp, segs=10)
    add_tapered_cyl(f"{name}_FlagPole", 0.018, 0.015, 0.48, (0, 0, 1.28), pal["wood_dark"], col, grp, segs=6)
    add_bevel_box(f"{name}_Flag", (0.28, 0.03, 0.16), (0.14, 0, 1.42), pal["flag_red"], col, grp, bevel=0.005, grad=False)
    # Striped beach ball right next to it!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.34, location=(-1.45, -0.35, 0.34))
    ball = bpy.context.active_object
    ball.name = f"{name}_Ball"
    ball.data.materials.append(pal["awning_red"])
    for p in ball.data.polygons:
        p.use_smooth = True
    home_lib.link_to_col(ball, col, grp)
    return grp


def build_ocean_pier(name, loc, pal, col, parent, rot_z=0.0):
    """Wooden ocean pier on pilings with weathered planks & hanging lantern arm (bottom-left reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    home_lib.link_to_col(grp, col, parent)

    for i in range(16):
        add_bevel_box(f"{name}_Plk_{i}", (2.25, 0.42, 0.11), (0, i * 0.48, 0.72), pal["wood_warm"] if i % 2 == 0 else pal["wood_honey"], col, grp, bevel=0.025)
    for i in range(0, 16, 4):
        for sx in (-1.02, 1.02):
            add_tapered_cyl(f"{name}_Pile_{i}_{sx:.1f}", 0.16, 0.14, 1.85, (sx, i * 0.48, 0.25), pal["wood_dark"], col, grp, segs=10)
    # Hanging lantern post out on the pier
    add_bevel_box(f"{name}_LanPost", (0.15, 0.15, 2.35), (1.02, 4.8, 1.85), pal["wood_dark"], col, grp, bevel=0.03)
    add_bevel_box(f"{name}_LanArm", (0.72, 0.11, 0.11), (0.68, 4.8, 2.95), pal["wood_dark"], col, grp, bevel=0.025)
    build_hanging_lantern(f"{name}_Lan", (0.38, 4.8, 2.75), pal, col, grp, scale=0.80, cord_len=0.18)
    return grp


def build_mossy_cliff_gazebo(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Stylized faceted coastal rock cliff with lush grass cap & thatched wooden tiki gazebo on top!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    cliff_puffs = [
        (0.0, 0.0, 1.45, 3.6, 2.8, 1.85),
        (-2.2, 0.6, 1.25, 2.4, 2.2, 1.55),
        ( 2.3, 0.4, 1.35, 2.5, 2.1, 1.65),
    ]
    add_puff_cluster(f"{name}_Rock", cliff_puffs, (0, 0, 0), pal["stone_cliff"], col, grp, bot_tint=(0.66, 0.62, 0.74), top_tint=(1.04, 1.00, 0.98))
    add_puff_cluster(f"{name}_GrassCap", [(0.0, 0.0, 3.12, 3.55, 2.75, 0.46), (-2.0, 0.5, 2.72, 2.2, 2.0, 0.38)], (0, 0, 0), pal["leaf_sunlit"], col, grp)

    # Thatched wooden gazebo sitting proudly atop the cliff
    gz = 3.45
    add_bevel_box(f"{name}_GFloor", (2.8, 2.8, 0.22), (0, 0, gz), pal["wood_warm"], col, grp, bevel=0.04)
    for sx in (-1.15, 1.15):
        for sy in (-1.15, 1.15):
            add_bevel_box(f"{name}_GPost_{sx:.1f}_{sy:.1f}", (0.18, 0.18, 2.1), (sx, sy, gz + 1.05), pal["wood_dark"], col, grp, bevel=0.03)
    add_tapered_cyl(f"{name}_ThatchRoof", 2.35, 0.22, 1.38, (0, 0, gz + 2.68), pal["roof_thatch"], col, grp, segs=8, uv_scale=0.52)
    return grp


def build_stylized_boulder(name, loc, pal, col, parent, scale=(1.0, 1.0, 0.75), rot_z=0.0, mossy=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.85)
    for v in bm.verts:
        # Chunky smooth beveled boulder facets
        a = math.atan2(v.co.y, v.co.x)
        f = 1.0 + 0.14 * math.sin(a * 3.0 + v.co.z * 2.5) + 0.08 * math.cos(a * 5.0)
        v.co.x *= scale[0] * f
        v.co.y *= scale[1] * f
        v.co.z = max(0.0, (v.co.z + 0.52) * scale[2] * f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = (0, 0, rot_z)
    obj.data.materials.append(pal["stone_warm"])
    for p in obj.data.polygons:
        p.use_smooth = True
    auto_uv_box(obj, scale=0.65)
    apply_vertex_gradient(obj, bot_tint=(0.66, 0.64, 0.76), top_tint=(1.08, 1.08, 1.02))
    home_lib.link_to_col(obj, col, parent)
    return obj


def build_lush_bush(name, loc, pal, col, parent, scale=1.0, with_flowers=True):
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    puffs = [
        ( 0.00,  0.00, 0.42, 0.62, 0.58, 0.48),
        (-0.46,  0.14, 0.32, 0.44, 0.42, 0.36),
        ( 0.46, -0.10, 0.34, 0.46, 0.44, 0.38),
        ( 0.08, -0.34, 0.28, 0.38, 0.36, 0.32),
    ]
    add_puff_cluster(f"{name}_Leaves", puffs, (0, 0, 0), pal["leaf_sunlit"], col, grp)
    if with_flowers:
        f_mats = (pal["flower_pink"], pal["flower_purple"], pal["flower_gold"])
        for i, (fx, fy, fz) in enumerate(((-0.35, -0.38, 0.46), (0.32, -0.32, 0.52), (0.04, -0.46, 0.34))):
            add_puff_cluster(f"{name}_Fl_{i}", [(0, 0, 0, 0.11, 0.11, 0.09)], (fx, fy, fz), f_mats[i % 3], col, grp)
    return grp


def build_wood_barrel(name, loc, pal, col, parent, scale=1.0):
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)
    add_tapered_cyl(f"{name}_Body", 0.32, 0.34, 0.72, (0, 0, 0.36), pal["wood_warm"], col, grp, segs=12)
    add_tapered_cyl(f"{name}_Hoop1", 0.345, 0.345, 0.06, (0, 0, 0.20), pal["iron_dark"], col, grp, segs=12, grad=False)
    add_tapered_cyl(f"{name}_Hoop2", 0.355, 0.355, 0.06, (0, 0, 0.54), pal["iron_dark"], col, grp, segs=12, grad=False)
    return grp


def build_stepping_stones(name, points, pal, col, parent):
    """Flat chunky hand-painted stepping stones embedded smoothly into paths."""
    bm = bmesh.new()
    for px, py, rx, ry, rz in points:
        res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=1.0, radius2=0.88, depth=0.14)
        cr, sr = math.cos(rz), math.sin(rz)
        for v in res["verts"]:
            vx = v.co.x * rx
            vy = v.co.y * ry
            v.co.x = px + vx * cr - vy * sr
            v.co.y = py + vx * sr + vy * cr
            v.co.z = v.co.z + 0.04
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Me")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.data.materials.append(pal["stone_warm"])
    for p in obj.data.polygons:
        p.use_smooth = True
    auto_uv_box(obj, scale=0.75)
    apply_vertex_gradient(obj)
    home_lib.link_to_col(obj, col, parent)
    return obj


def build_fluffy_cloud(name, loc, pal, col, parent, scale=1.0):
    puffs = [
        ( 0.0, 0.0, 0.4, 2.2, 1.4, 1.3),
        (-1.8, 0.1, 0.0, 1.5, 1.2, 1.0),
        ( 1.9,-0.1, 0.1, 1.6, 1.2, 1.05),
        (-0.8, 0.2, 0.9, 1.3, 1.0, 0.95),
        ( 0.9, 0.0, 0.8, 1.2, 1.0, 0.90),
    ]
    return add_puff_cluster(name, [(a * scale, b * scale, c * scale, d * scale, e * scale, f * scale) for a, b, c, d, e, f in puffs],
                            loc, pal["cloud_white"], col, grp if False else parent,
                            bot_tint=(0.86, 0.92, 1.0), top_tint=(1.05, 1.05, 1.05))


def build_waterfall_backdrop(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Distant storybook tapered cliff mountains with sparkling vertical cascade waterfall & pines (top-center reference!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    add_puff_cluster(f"{name}_MtnL", [(-4.2, 0.4, 2.8, 3.8, 3.2, 3.8), (-4.0, 0.2, 5.8, 2.4, 2.1, 2.5), (-6.8, 1.0, 2.0, 2.8, 2.5, 2.6)], (0, 0, 0), pal["stone_cliff"], col, grp, bot_tint=(0.66, 0.62, 0.78), top_tint=(1.04, 1.02, 1.0))
    add_puff_cluster(f"{name}_MtnR", [( 4.2, 0.4, 3.0, 4.0, 3.2, 4.0), ( 4.0, 0.2, 6.2, 2.5, 2.2, 2.6), ( 7.0, 1.0, 2.2, 2.9, 2.5, 2.8)], (0, 0, 0), pal["stone_cliff"], col, grp, bot_tint=(0.66, 0.62, 0.78), top_tint=(1.04, 1.02, 1.0))
    add_puff_cluster(f"{name}_GrassTop", [(-4.0, 0.2, 7.6, 2.5, 2.2, 0.7), (4.0, 0.2, 8.1, 2.6, 2.2, 0.7), (-6.8, 1.0, 4.3, 2.5, 2.2, 0.55), (7.0, 1.0, 4.6, 2.6, 2.2, 0.55)], (0, 0, 0), pal["leaf_sunlit"], col, grp)
    # Sparkling rushing vertical waterfall ribbon + white mist foam pool at the bottom!
    add_planar_panel(f"{name}_Fall", (2.4, 0.42, 7.6), (0, -0.35, 3.8), pal["waterfall_mat"], col, grp, bevel=0.10)
    add_puff_cluster(f"{name}_Mist", [(-0.9, -0.8, 0.4, 1.2, 0.9, 0.6), (0.9, -0.8, 0.45, 1.2, 0.9, 0.65), (0.0, -1.0, 0.55, 1.4, 1.0, 0.7)], (0, 0, 0), pal["cloud_white"], col, grp)
    # Mini stylized pines crowning the cliff ridge!
    build_stylized_pine(f"{name}_TopPineL", (-4.1, 0.2, 7.9), pal, col, grp, scale=0.68)
    build_stylized_pine(f"{name}_TopPineR", ( 4.2, 0.2, 8.4), pal, col, grp, scale=0.72)
    return grp


def build_cozy_chair(name, loc, pal, col, parent, rot_z=0.0, scale=1.0, cushion_key="arcade_cab_red"):
    """Plush chunky hand-painted 2.5D Cozy Arcade Gaming Lounge Chair / Armchair (replaces park benches in Starlight Arcade!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    cmat = pal[cushion_key]
    # 4 Stubby rounded timber feet
    for sx in (-0.42, 0.42):
        for sy in (-0.36, 0.36):
            add_tapered_cyl(f"{name}_Foot_{sx:.1f}_{sy:.1f}", 0.08, 0.06, 0.20, (sx, sy, 0.10), pal["wood_dark"], col, grp, segs=10)
    # Plush rounded seat base & puffy top seat cushion (top at z = 0.48)
    add_bevel_box(f"{name}_Base", (1.10, 0.98, 0.24), (0, 0, 0.28), cmat, col, grp, bevel=0.09)
    add_bevel_box(f"{name}_Seat", (0.94, 0.86, 0.18), (0, -0.04, 0.42), pal["stucco_cream"], col, grp, bevel=0.08)
    # Soft curved backrest + plump pillow accent
    add_bevel_box(f"{name}_Back", (1.12, 0.28, 0.86), (0, 0.40, 0.78), cmat, col, grp, rot=(math.radians(-12), 0, 0), bevel=0.11)
    add_puff_cluster(f"{name}_Pillow", [(0, 0, 0, 0.36, 0.15, 0.26)], (0, 0.22, 0.66), pal["neon_gold"], col, grp)
    # Puffy rounded armrests on both sides
    for sx in (-0.54, 0.54):
        add_bevel_box(f"{name}_Arm_{sx:.1f}", (0.24, 0.92, 0.38), (sx, -0.02, 0.56), cmat, col, grp, bevel=0.10)
    return grp


def build_popsicle_stand(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Open-counter Neon-Pastel Starlight Popsicle Stand (exclusively for Starlight Arcade!):
    Low 0.74m front freezer counter + 0.24m attendant deck so the Popsicle Attendant Pet is 100% visible,
    topped with a glowing giant sculpted 3D Popsicle emblem and striped pastel awning!"""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Front frosty pastel serving counter (y = -0.62, top z = 0.78) + wide open lane behind it!
    add_bevel_box(f"{name}_Counter", (3.20, 0.64, 0.72), (0, -0.62, 0.36), pal["arcade_cab_blu"], col, grp, bevel=0.05)
    add_bevel_box(f"{name}_TrimStripe", (3.26, 0.68, 0.12), (0, -0.62, 0.42), pal["neon_pink"], col, grp, bevel=0.03, grad=False)
    add_bevel_box(f"{name}_Top", (3.48, 0.86, 0.12), (0, -0.62, 0.76), pal["cloud_white"], col, grp, bevel=0.035)
    # Attendant wooden step-deck right behind counter so attendant stands clearly visible!
    add_bevel_box(f"{name}_Deck", (2.55, 0.92, 0.24), (0, 0.22, 0.12), pal["arcade_cab_pur"], col, grp, bevel=0.03)
    # 4 Neon-purple candy posts + low back shelf
    for sx in (-1.48, 1.48):
        for sy in (-0.82, 0.86):
            add_bevel_box(f"{name}_Post_{sx:.1f}_{sy:.1f}", (0.18, 0.18, 2.70), (sx, sy, 1.36), pal["arcade_cab_pur"], col, grp, bevel=0.035)
    add_bevel_box(f"{name}_BackWall", (3.08, 0.16, 2.40), (0, 0.94, 1.38), pal["arcade_cab_pur"], col, grp, bevel=0.035)

    # Pastel cyan-striped scalloped canopy awning!
    add_bevel_box(f"{name}_Roof", (3.80, 2.38, 0.20), (0, 0.06, 2.88), pal["arcade_cab_red"], col, grp, rot=(math.radians(14), 0, 0), bevel=0.04)
    add_bevel_box(f"{name}_Awning", (3.68, 1.28, 0.14), (0, -1.14, 2.50), pal["awning_teal"], col, grp, rot=(math.radians(24), 0, 0), bevel=0.03, uv_scale=0.65, grad=False)
    for i in range(8):
        sx = -1.56 + i * 0.445
        add_tapered_cyl(f"{name}_Val_{i}", 0.21, 0.21, 0.08, (sx, -1.72, 2.18), pal["awning_teal"], col, grp, segs=12, rot=(math.radians(90), 0, 0), uv_scale=0.65, grad=False)

    # GIANT SCULPTED 3D POPSICLE ROOF SIGN (unmistakable popsicle silhouette!)
    add_bevel_box(f"{name}_SignBacking", (2.35, 0.16, 0.72), (0, -0.82, 3.12), pal["arcade_cab_pur"], col, grp, bevel=0.05)
    # Giant tilted 3D popsicle right above the signboard!
    add_bevel_box(f"{name}_PopStick", (0.16, 0.10, 0.58), (-0.18, -0.88, 3.28), pal["wood_honey"], col, grp, rot=(0, math.radians(-18), 0), bevel=0.03)
    add_bevel_box(f"{name}_PopBot", (0.58, 0.24, 0.44), (-0.02, -0.88, 3.68), pal["neon_cyan"], col, grp, rot=(0, math.radians(-18), 0), bevel=0.09, grad=False)
    add_bevel_box(f"{name}_PopTop", (0.58, 0.24, 0.48), (0.12, -0.88, 4.08), pal["neon_pink"], col, grp, rot=(0, math.radians(-18), 0), bevel=0.14, grad=False)
    # Glowing side star accents on signboard
    for sx in (-0.82, 0.82):
        add_puff_cluster(f"{name}_SignStar_{sx:.1f}", [(0, 0, 0, 0.18, 0.10, 0.18)], (sx, -0.92, 3.16), pal["neon_gold"], col, grp)

    # Mini colorful popsicles tucked in freezer trays at BOTH sides of the counter (center open for Attendant!)
    for side_x in (-1.12, 1.06):
        add_bevel_box(f"{name}_Cooler_{side_x:.1f}", (0.66, 0.44, 0.26), (side_x, -0.60, 0.94), pal["water_crystal"], col, grp, bevel=0.03, grad=False)
        for pi, (dx, pmat) in enumerate(((-0.18, pal["neon_pink"]), (0.0, pal["neon_gold"]), (0.18, pal["neon_cyan"]))):
            add_bevel_box(f"{name}_MiniPop_{side_x:.1f}_{pi}", (0.11, 0.06, 0.22), (side_x + dx, -0.62, 1.15), pmat, col, grp, bevel=0.03, grad=False)

    build_hanging_lantern(f"{name}_LanL", (-1.32, -1.06, 2.20), pal, col, grp, scale=0.64, cord_len=0.14)
    build_hanging_lantern(f"{name}_LanR", ( 1.32, -1.06, 2.20), pal, col, grp, scale=0.64, cord_len=0.14)
    return grp


def build_arcade_prize_stage(name, loc, pal, col, parent, rot_z=0.0, scale=1.0):
    """Grand Neon-Pastel Starlight Arcade Prize Stage & Token Hall (replaces countryside cottage in Starlight Arcade!)."""
    grp = bpy.data.objects.new(name, None)
    grp.location = loc
    grp.rotation_euler = (0, 0, rot_z)
    grp.scale = (scale, scale, scale)
    home_lib.link_to_col(grp, col, parent)

    # Raised star-tier neon platform + grand curved arcade hall backdrop
    add_bevel_box(f"{name}_StageBase", (6.8, 4.2, 0.44), (0, 0, 0.22), pal["arcade_cab_pur"], col, grp, bevel=0.08)
    add_bevel_box(f"{name}_StageTrim", (7.0, 4.4, 0.10), (0, 0, 0.44), pal["neon_cyan"], col, grp, bevel=0.03, grad=False)
    add_bevel_box(f"{name}_BackWall", (6.2, 0.65, 3.85), (0, 1.55, 2.35), pal["arcade_cab_blu"], col, grp, bevel=0.09)
    # Glowing neon arcade pillars framing the prize display
    for sx in (-2.95, 2.95):
        add_bevel_box(f"{name}_Pillar_{sx:.1f}", (0.62, 0.62, 4.25), (sx, -1.25, 2.52), pal["arcade_cab_pur"], col, grp, bevel=0.08)
        add_bevel_box(f"{name}_Ring_{sx:.1f}", (0.76, 0.76, 0.24), (sx, -1.25, 4.42), pal["neon_pink"], col, grp, bevel=0.04, grad=False)
    # Grand glowing Starlight Prize Marquee Roof
    add_bevel_box(f"{name}_Header", (6.95, 3.60, 0.62), (0, 0.15, 4.65), pal["arcade_cab_red"], col, grp, bevel=0.09)
    add_planar_panel(f"{name}_Marquee", (5.40, 0.14, 0.46), (0, -1.66, 4.65), pal["neon_gold"], col, grp, bevel=0.02)
    add_puff_cluster(f"{name}_CrownStar", [(0, 0, 0, 0.62, 0.20, 0.62), (-1.1, 0, -0.15, 0.34, 0.16, 0.34), (1.1, 0, -0.15, 0.34, 0.16, 0.34)], (0, -1.45, 5.45), pal["neon_gold"], col, grp)
    # Prize showcase shelves along back wall stocked with colorful pastel plushies & trophies!
    for sz in (1.45, 2.55):
        add_bevel_box(f"{name}_Shelf_{sz:.1f}", (5.2, 0.55, 0.14), (0, 1.02, sz), pal["cloud_white"], col, grp, bevel=0.03)
        for pi, (px, pm) in enumerate(((-2.0, pal["neon_pink"]), (-1.0, pal["neon_cyan"]), (0.0, pal["neon_gold"]), (1.0, pal["flower_purple"]), (2.0, pal["flower_pink"]))):
            add_puff_cluster(f"{name}_Prize_{sz:.1f}_{pi}", [(0, 0, 0.24, 0.26, 0.26, 0.26)], (px, 1.00, sz + 0.08), pm, col, grp)
    # Central glowing Token Exchange Booth counter
    add_bevel_box(f"{name}_Booth", (2.6, 0.92, 0.92), (0, -0.65, 0.90), pal["arcade_cab_red"], col, grp, bevel=0.05)
    add_bevel_box(f"{name}_BoothTop", (2.82, 1.06, 0.12), (0, -0.65, 1.38), pal["neon_gold"], col, grp, bevel=0.03, grad=False)
    return grp
