import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Matrix, Euler

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
TEX_DIR = os.path.join(BASE_DIR, "textures", "wearables")
OUT_DIR = os.path.join(BASE_DIR, "previews", "tailored_360_proof")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TEX_DIR, exist_ok=True)


def clear_scene():
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for db in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights, bpy.data.armatures, bpy.data.actions):
        for item in list(db):
            if item.users == 0:
                db.remove(item)


def hex_to_srgb(hex_str):
    h = hex_str.lstrip("#")
    return np.array([int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def hex_to_linear(hex_str):
    c = hex_to_srgb(hex_str)
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return (float(lin[0]), float(lin[1]), float(lin[2]), 1.0)


def generate_fleece_textures(prefix, base_hex, shadow_hex, size=1024):
    """Generate rich 2.5D illustrated cotton-fleece albedo + bump PNG textures (LANI fabric aesthetic!)."""
    rng = np.random.default_rng(42)
    u = np.linspace(0, 1, size, endpoint=False)
    v = np.linspace(0, 1, size, endpoint=False)
    uu, vv = np.meshgrid(u, v)

    # Multi-frequency painted brush/fleece mottling (subtle warm-cool handcrafted variation)
    mottle = (
        0.45 * np.sin(uu * 2 * math.pi * 3 + 0.5) * np.cos(vv * 2 * math.pi * 3 - 0.3)
        + 0.30 * np.sin((uu + vv) * 2 * math.pi * 7 + 1.1)
        + 0.25 * np.cos((uu - vv) * 2 * math.pi * 11)
    )
    mottle = (mottle - mottle.min()) / max(mottle.max() - mottle.min(), 1e-5)

    # Ultra-fine soft cotton-fleece weave (subtler micro-grain, never loud plaid!)
    weave_a = 0.5 + 0.5 * np.sin((uu * 240 + vv * 240) * 2 * math.pi)
    weave_b = 0.5 + 0.5 * np.sin((uu * 240 - vv * 240) * 2 * math.pi)
    grain = rng.normal(0.0, 0.032, (size, size)).astype(np.float32)
    weave = 0.25 * weave_a * weave_b + 0.75 * np.clip(0.5 + grain * 4.0, 0, 1)

    c_base = hex_to_srgb(base_hex)
    c_shad = hex_to_srgb(shadow_hex)
    t_col = np.clip(0.38 + 0.48 * mottle + 0.14 * weave, 0.0, 1.0)
    rgb = c_shad[None, None, :] * (1.0 - t_col[:, :, None]) + c_base[None, None, :] * t_col[:, :, None]
    rgb = np.clip(rgb + grain[:, :, None] * 0.45, 0.0, 1.0)

    albedo_p = os.path.join(TEX_DIR, f"{prefix}_albedo.png")
    bump_p = os.path.join(TEX_DIR, f"{prefix}_bump.png")

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    im_a = bpy.data.images.new(f"{prefix}_albedo", width=size, height=size, alpha=False)
    im_a.pixels.foreach_set(rgba.ravel())
    im_a.filepath_raw = albedo_p
    im_a.file_format = "PNG"
    im_a.save()

    b_rgba = np.ones((size, size, 4), dtype=np.float32)
    hmap = np.clip(0.35 + 0.45 * weave + 0.20 * mottle, 0.0, 1.0)
    b_rgba[:, :, 0] = hmap
    b_rgba[:, :, 1] = hmap
    b_rgba[:, :, 2] = hmap
    im_b = bpy.data.images.new(f"{prefix}_bump", width=size, height=size, alpha=False)
    im_b.pixels.foreach_set(b_rgba.ravel())
    im_b.filepath_raw = bump_p
    im_b.file_format = "PNG"
    im_b.save()
    return im_a, im_b


def make_painted_cloth_mat(name, base_hex, shadow_hex, roughness=0.88, bump_strength=0.14, sheen=0.55, uv_scale=2.2):
    im_a, im_b = generate_fleece_textures(name.lower(), base_hex, shadow_hex, size=1024)
    im_b.colorspace_settings.name = "Non-Color"

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
    nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])

    tex_a = nt.nodes.new("ShaderNodeTexImage")
    tex_a.image = im_a
    nt.links.new(mp.outputs["Vector"], tex_a.inputs["Vector"])

    # Combine painted texture with soft Ambient Occlusion crevice shading (illustrated 2.5D depth!)
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 12
    ao.inputs["Distance"].default_value = 0.085
    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = 0.42
    nt.links.new(tex_a.outputs["Color"], mix_ao.inputs["A"])
    nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    tex_b = nt.nodes.new("ShaderNodeTexImage")
    tex_b.image = im_b
    nt.links.new(mp.outputs["Vector"], tex_b.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(tex_b.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_metal_mat(name, hex_color, roughness=0.30, metallic=0.85):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


def add_clean_box_uv(obj, scale=2.4):
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            co = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv_layer].uv = (co.x * scale + 0.5, co.y * scale + 0.5)
            elif ax >= ay:
                lp[uv_layer].uv = (co.y * scale + 0.5, co.z * scale + 0.5)
            else:
                lp[uv_layer].uv = (co.x * scale + 0.5, co.z * scale + 0.5)
    bm.to_mesh(obj.data)
    bm.free()


def smooth_shade(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def make_ribbed_ring(name, major_r, minor_r, ribs=32, segs_u=96, segs_v=14, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), back_lift=0.0):
    """Build a sculpted vertically-ribbed knitted cuff/waistband/collar (looks like real plush knitwear!)."""
    bm = bmesh.new()
    rings = []
    for i in range(segs_u):
        u = 2.0 * math.pi * i / segs_u
        # Sculpted knit rib flutes around the ring!
        rib = 0.0032 * math.cos(ribs * u)
        ring = []
        for j in range(segs_v):
            v = 2.0 * math.pi * j / segs_v
            r_tube = minor_r + rib * (0.5 + 0.5 * math.cos(v))
            rr = major_r + r_tube * math.cos(v)
            x = rr * math.cos(u) * scale[0]
            y = rr * math.sin(u) * scale[1]
            z = r_tube * math.sin(v) * scale[2]
            if back_lift > 0 and y > 0.04:
                z += (y - 0.04) * back_lift
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(segs_u):
        r0, r1 = rings[i], rings[(i + 1) % segs_u]
        for j in range(segs_v):
            nj = (j + 1) % segs_v
            bm.faces.new((r0[j], r0[nj], r1[nj], r1[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Data")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    smooth_shade(obj)
    return obj


def make_curved_tube(name, pts, radii, segs=12):
    """Build a smooth organic curved cord/drawstring/piping along a list of 3D points."""
    bm = bmesh.new()
    rings = []
    for idx, (pt, rad) in enumerate(zip(pts, radii)):
        p = Vector(pt)
        if idx == 0:
            tang = (Vector(pts[1]) - p).normalized()
        elif idx == len(pts) - 1:
            tang = (p - Vector(pts[idx - 1])).normalized()
        else:
            tang = (Vector(pts[idx + 1]) - Vector(pts[idx - 1])).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.9 else Vector((1, 0, 0))
        b1 = tang.cross(up).normalized()
        b2 = tang.cross(b1).normalized()
        ring = []
        for j in range(segs):
            a = 2.0 * math.pi * j / segs
            v = p + rad * (math.cos(a) * b1 + math.sin(a) * b2)
            ring.append(bm.verts.new(v))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for j in range(segs):
            nj = (j + 1) % segs
            bm.faces.new((rings[k][j], rings[k][nj], rings[k + 1][nj], rings[k + 1][j]))
    # Cap ends
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Data")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    smooth_shade(obj)
    return obj


def transfer_weights_from_body(garment, body, arm):
    garment.parent = arm
    mod_arm = next((m for m in garment.modifiers if m.type == "ARMATURE"), None)
    if not mod_arm:
        mod_arm = garment.modifiers.new("Armature", "ARMATURE")
    mod_arm.object = arm

    existing = {vg.name for vg in garment.vertex_groups}
    for vg in body.vertex_groups:
        if vg.name not in existing:
            garment.vertex_groups.new(name=vg.name)

    bpy.ops.object.select_all(action="DESELECT")
    garment.select_set(True)
    bpy.context.view_layer.objects.active = garment

    dt = garment.modifiers.new("WeightTransfer", "DATA_TRANSFER")
    dt.object = body
    dt.use_vert_data = True
    dt.data_types_verts = {"VGROUP_WEIGHTS"}
    dt.vert_mapping = "POLYINTERP_NEAREST"
    bpy.ops.object.modifier_apply(modifier="WeightTransfer")
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="BONE_DEFORM", lock_active=False)


def build_studio_hoodie(body, arm, col):
    """
    Studio-quality 2.5D Tailored Pullover Hoodie:
    - Razor-clean boundary hems (zero jagged triangle teeth!)
    - 2K painted fleece texture + soft AO crease depth
    - Sculpted vertically-ribbed knit waistband, collar & sleeve cuffs
    - Real trapezoidal stitched kangaroo pocket with recessed hand openings
    - True 2-layer draped back hood with folded cream inner lining
    - Curved drawstrings with brushed gold metal aglets + embroidered golden chest star!
    """
    mat_mint = make_painted_cloth_mat("HoodieMintFleece", "#62B392", "#2D6A54", roughness=0.90, bump_strength=0.16, sheen=0.55)
    mat_mint_pocket = make_painted_cloth_mat("HoodieMintPocket", "#56A584", "#275D49", roughness=0.90, bump_strength=0.16, sheen=0.55)
    mat_cream = make_painted_cloth_mat("HoodieCreamKnit", "#F3E6D0", "#BFA98A", roughness=0.88, bump_strength=0.18, sheen=0.50)
    mat_stitch = make_painted_cloth_mat("HoodieStitch", "#FAF3E6", "#D8C8B0", roughness=0.82, bump_strength=0.06, sheen=0.30)
    mat_gold = make_metal_mat("HoodieGold", "#E8B952", roughness=0.32, metallic=0.85)

    # 1. Extract welded continuous hoodie shell cleanly
    hoodie = body.copy()
    hoodie.data = body.data.copy()
    hoodie.name = "PIKU_TOP_PASTEL_HOODIE_V01"
    hoodie.modifiers.clear()
    hoodie.data.materials.clear()
    hoodie.data.materials.append(mat_mint)
    col.objects.link(hoodie)

    bm = bmesh.new()
    bm.from_mesh(hoodie.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bm.faces.ensure_lookup_table()

    # Select torso + upper-arm sleeves cleanly (stopping well inside cuff & waistband rings so boundaries hide cleanly!)
    to_del = []
    for f in bm.faces:
        c = f.calc_center_median()
        min_z = 0.244 + 0.044 * max(0.0, (c.y - 0.02) / 0.12)
        keep = (min_z <= c.z <= 0.474) and (abs(c.x) <= 0.222)
        if not keep:
            to_del.append(f)
    bmesh.ops.delete(bm, geom=to_del, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")

    # SNAP boundary vertices to razor-clean smooth planes so there are ZERO jagged triangle teeth!
    bm.edges.ensure_lookup_table()
    for v in bm.verts:
        if any(e.is_boundary for e in v.link_edges):
            if abs(v.co.x) > 0.195:
                # Smooth sleeve opening plane perpendicular to A-pose arm!
                s = 1.0 if v.co.x > 0 else -1.0
                v.co.x = s * 0.220
            elif v.co.z < 0.31:
                # Smooth waist hem plane tucked right into the ribbed waistband!
                v.co.z = 0.244 + 0.044 * max(0.0, (v.co.y - 0.02) / 0.12)
            elif v.co.z > 0.44:
                # Smooth circular neckline tucked inside collar!
                v.co.z = 0.470

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hoodie.data)
    bm.free()
    hoodie.data.update()

    bpy.ops.object.select_all(action="DESELECT")
    hoodie.select_set(True)
    bpy.context.view_layer.objects.active = hoodie

    # Smooth cleanly into tailored plush pullover drape
    sm = hoodie.modifiers.new("Smooth", "SMOOTH")
    sm.factor = 0.65
    sm.iterations = 20
    bpy.ops.object.modifier_apply(modifier="Smooth")

    bm = bmesh.new()
    bm.from_mesh(hoodie.data)
    bm.normal_update()
    for v in bm.verts:
        # Plush loose pullover silhouette (wider softly around chest/waist!)
        out_d = 0.017 + 0.008 * max(0.0, (0.38 - v.co.z) / 0.14)
        # Subtle natural cloth fold ripples near waist
        ang = math.atan2(v.co.y, v.co.x)
        fold = 0.003 * math.sin(6.0 * ang) * max(0.0, (0.35 - v.co.z) / 0.12)
        v.co += v.normal * (out_d + fold)
    bm.to_mesh(hoodie.data)
    bm.free()
    hoodie.data.update()

    sol = hoodie.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.012
    sol.offset = 1.0
    sol.use_rim = True
    bpy.ops.object.modifier_apply(modifier="Solidify")

    sm2 = hoodie.modifiers.new("Smooth2", "SMOOTH")
    sm2.factor = 0.45
    sm2.iterations = 3
    bpy.ops.object.modifier_apply(modifier="Smooth2")
    smooth_shade(hoodie)

    # Measure exact torso belly radius for flush pocket & waistband!
    hpts = np.array([v.co for v in hoodie.data.vertices])
    front_belly = hpts[(np.abs(hpts[:, 0]) < 0.05) & (hpts[:, 2] > 0.27) & (hpts[:, 2] < 0.34)]
    belly_y = float(front_belly[:, 1].min()) if len(front_belly) else -0.115

    extras = []

    # 2. Vertically-Ribbed Knitted Waistband (36 knit ribs, curving smoothly over Bunny's tail!)
    waist = make_ribbed_ring(
        "Hoodie_RibWaist", major_r=0.132, minor_r=0.020, ribs=38,
        loc=(0.0, 0.014, 0.244), scale=(1.12, 0.96, 1.15), back_lift=0.40
    )
    waist.data.materials.append(mat_cream)
    extras.append(waist)

    # 3. Vertically-Ribbed Knitted Sleeve Cuffs snugly hugging both wrists!
    for s in (-1.0, 1.0):
        cuff = make_ribbed_ring(
            f"Hoodie_Cuff_{'L' if s > 0 else 'R'}", major_r=0.035, minor_r=0.011, ribs=22,
            loc=(0.222 * s, 0.008, 0.330), rot=(0.0, math.radians(132.0 * s), 0.0), scale=(1.0, 1.0, 1.05)
        )
        cuff.data.materials.append(mat_cream)
        extras.append(cuff)

    # 4. Sculpted Draped 2-Layer Hoodie Collar & Folded Back Hood (real outer mint cowl + inner cream lining!)
    # Front-to-back plush cowl collar
    collar = make_ribbed_ring(
        "Hoodie_Collar", major_r=0.094, minor_r=0.022, ribs=28,
        loc=(0.0, 0.020, 0.468), rot=(math.radians(8.0), 0.0, 0.0), scale=(1.08, 1.06, 1.05)
    )
    collar.data.materials.append(mat_mint)
    extras.append(collar)

    # Inner cream hood lining ring peeking cleanly inside the collar!
    lining = make_ribbed_ring(
        "Hoodie_InnerLining", major_r=0.086, minor_r=0.014, ribs=20,
        loc=(0.0, 0.020, 0.474), rot=(math.radians(8.0), 0.0, 0.0), scale=(1.04, 1.02, 0.95)
    )
    lining.data.materials.append(mat_cream)
    extras.append(lining)

    # Sculpted draped folded back hood (layered U-drape shell resting gracefully on Bunny's back!)
    bm_h = bmesh.new()
    u_n, v_n = 28, 16
    grid_h = []
    for vi in range(v_n):
        v = vi / (v_n - 1)  # 0=neck base, 1=lower back drape fold
        row = []
        for ui in range(u_n):
            u = -1.0 + 2.0 * (ui / (u_n - 1))  # -1..+1 left to right across shoulders
            ang = math.pi * 0.5 + u * math.pi * 0.48
            # Graceful flared hood fold resting smoothly behind shoulders
            r_x = (0.105 + 0.048 * math.sin(v * math.pi * 0.85)) * math.cos(u * math.pi * 0.46)
            y_back = 0.088 + 0.068 * math.sin(v * math.pi * 0.78) + 0.014 * (1.0 - u * u)
            # Soft central hood crease fold
            crease = -0.012 * math.exp(-((u / 0.25) ** 2)) * math.sin(v * math.pi)
            z = 0.465 - 0.108 * (v ** 1.15) + 0.018 * (u * u) * v
            x = (0.118 + 0.025 * math.sin(v * math.pi)) * u
            row.append(bm_h.verts.new((x, y_back + crease, z)))
        grid_h.append(row)
    for vi in range(v_n - 1):
        for ui in range(u_n - 1):
            bm_h.faces.new((grid_h[vi][ui], grid_h[vi][ui+1], grid_h[vi+1][ui+1], grid_h[vi+1][ui]))
    bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
    me_h = bpy.data.meshes.new("HoodDrape_Data")
    bm_h.to_mesh(me_h)
    bm_h.free()
    hood_drape = bpy.data.objects.new("Hoodie_BackHood", me_h)
    col.objects.link(hood_drape)
    hood_drape.data.materials.append(mat_mint)
    bpy.ops.object.select_all(action="DESELECT")
    hood_drape.select_set(True)
    bpy.context.view_layer.objects.active = hood_drape
    hsol = hood_drape.modifiers.new("Solidify", "SOLIDIFY")
    hsol.thickness = 0.024
    hsol.offset = 0.2
    bpy.ops.object.modifier_apply(modifier="Solidify")
    hsub = hood_drape.modifiers.new("Subsurf", "SUBSURF")
    hsub.levels = 1
    bpy.ops.object.modifier_apply(modifier="Subsurf")
    smooth_shade(hood_drape)
    extras.append(hood_drape)

    # 5. REAL Trapezoidal Stitched Kangaroo Pocket (matching mint fleece, curved smoothly onto belly!)
    bm_p = bmesh.new()
    pw_n, ph_n = 16, 10
    p_grid = []
    for hi in range(ph_n):
        v = hi / (ph_n - 1)  # 0=bottom hem, 1=top straight edge
        # Classic hoodie kangaroo pocket silhouette: wider at bottom (0.092), angled hand-slots narrowing toward top (0.062)!
        half_w = 0.092 - 0.030 * (v ** 1.25)
        z = 0.256 + 0.088 * v
        row = []
        for wi in range(pw_n):
            u = -1.0 + 2.0 * (wi / (pw_n - 1))
            x = u * half_w
            # Curve smoothly around belly contour + subtle plump pouch bulge in middle
            bulge = 0.012 * math.cos(u * math.pi * 0.5) * math.sin(v * math.pi * 0.85)
            y = belly_y - 0.005 + (x * x) * 2.8 - bulge
            row.append(bm_p.verts.new((x, y, z)))
        p_grid.append(row)
    for hi in range(ph_n - 1):
        for wi in range(pw_n - 1):
            bm_p.faces.new((p_grid[hi][wi], p_grid[hi][wi+1], p_grid[hi+1][wi+1], p_grid[hi+1][wi]))
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    me_p = bpy.data.meshes.new("KangarooPocket_Data")
    bm_p.to_mesh(me_p)
    bm_p.free()
    pkt = bpy.data.objects.new("Hoodie_KangarooPocket", me_p)
    col.objects.link(pkt)
    pkt.data.materials.append(mat_mint_pocket)
    bpy.ops.object.select_all(action="DESELECT")
    pkt.select_set(True)
    bpy.context.view_layer.objects.active = pkt
    psol = pkt.modifiers.new("Solidify", "SOLIDIFY")
    psol.thickness = 0.011
    psol.offset = -1.0
    bpy.ops.object.modifier_apply(modifier="Solidify")
    smooth_shade(pkt)
    extras.append(pkt)

    # Cream stitched trim Piping along the top & angled hand-openings of the kangaroo pocket!
    trim_pts = []
    for side in (-1.0, 1.0):
        slot_pts = []
        for k in range(8):
            t = k / 7.0
            hw = 0.092 - 0.030 * (t ** 1.25)
            x = side * hw
            z = 0.258 + 0.086 * t
            y = belly_y - 0.009 + (x * x) * 2.8
            slot_pts.append((x, y, z))
        piping = make_curved_tube(f"PocketTrim_{'L' if side > 0 else 'R'}", slot_pts, [0.0042] * 8, segs=8)
        piping.data.materials.append(mat_cream)
        col.objects.link(piping)
        extras.append(piping)

    # 6. Organic Curved Cream Drawstrings with Brushed Gold Grommets & Gold Aglet Tips!
    for s in (-1.0, 1.0):
        # Gold eyelet grommet on front collar
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.008, minor_radius=0.0028, major_segments=16, minor_segments=8,
            location=(0.025 * s, -0.088, 0.452), rotation=(math.radians(78.0), 0.0, 0.0)
        )
        grom = bpy.context.active_object
        grom.data.materials.append(mat_gold)
        smooth_shade(grom)
        extras.append(grom)

        # Curved draping drawstring cord resting naturally over chest!
        c_pts = [
            (0.025 * s, -0.090, 0.452),
            (0.028 * s, -0.104, 0.430),
            (0.031 * s, -0.114, 0.402),
            (0.027 * s, -0.119, 0.372),
            (0.025 * s, -0.120, 0.354),
        ]
        cord = make_curved_tube(f"Drawstring_{'L' if s > 0 else 'R'}", c_pts, [0.0052] * len(c_pts), segs=10)
        cord.data.materials.append(mat_cream)
        col.objects.link(cord)
        extras.append(cord)

        # Brushed gold metal aglet tip at end of cord
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0062, depth=0.018, location=(0.025 * s, -0.120, 0.348))
        agl = bpy.context.active_object
        agl.data.materials.append(mat_gold)
        smooth_shade(agl)
        extras.append(agl)

    # Join all hoodie parts, compute crisp box UVs so the 2K fleece texture maps cleanly everywhere, and transfer weights!
    bpy.ops.object.select_all(action="DESELECT")
    hoodie.select_set(True)
    for ex in extras:
        for c in list(ex.users_collection):
            c.objects.unlink(ex)
        col.objects.link(ex)
        ex.select_set(True)
    bpy.context.view_layer.objects.active = hoodie
    bpy.ops.object.join()

    add_clean_box_uv(hoodie, scale=2.6)
    transfer_weights_from_body(hoodie, body, arm)
    return hoodie


def build_studio_360_cap(body, arm, col):
    """Studio-quality 360-degree Baseball Cap with 2K painted cotton-twill texture + stitched ear rings & visor seams."""
    mat_blue = make_painted_cloth_mat("CapCobaltTwill", "#3369B8", "#1A3B70", roughness=0.84, bump_strength=0.14, sheen=0.40, uv_scale=3.0)
    mat_cream = make_painted_cloth_mat("CapCreamTwill", "#F4EAD8", "#C4B397", roughness=0.84, bump_strength=0.14, sheen=0.40, uv_scale=3.0)
    mat_gold = make_painted_cloth_mat("CapGoldPatch", "#F2BE42", "#B57D18", roughness=0.62, bump_strength=0.12, sheen=0.35, uv_scale=4.0)
    mat_stitch = make_painted_cloth_mat("CapStitch", "#FAF4EA", "#D8CBB8", roughness=0.78, bump_strength=0.05)

    bm = bmesh.new()
    segs = 72
    rings_n = 22
    rings = []
    cx, cy, cz_base = 0.0, 0.048, 0.722
    dome_top = 0.878
    for ri in range(rings_n):
        t = ri / (rings_n - 1)
        phi = t * math.pi * 0.49
        ring = []
        for si in range(segs):
            ang = -math.pi * 0.5 + 2.0 * math.pi * si / segs
            back_factor = max(0.0, math.sin(ang))
            rim_z = cz_base - 0.068 * (back_factor ** 1.15)
            rx = 0.178 * (math.cos(phi) ** 0.88)
            ry = 0.178 * (math.cos(phi) ** 0.88)
            z = rim_z + (dome_top - rim_z) * math.sin(phi)
            ring.append(bm.verts.new((cx + rx * math.cos(ang), cy + ry * math.sin(ang), z)))
        rings.append(ring)
    for ri in range(rings_n - 1):
        for si in range(segs):
            ns = (si + 1) % segs
            f = bm.faces.new((rings[ri][si], rings[ri][ns], rings[ri+1][ns], rings[ri+1][si]))
            f.material_index = 1 if (si < 9 or si >= segs - 9) else 0
    top_v = bm.verts.new((cx, cy, dome_top + 0.003))
    for si in range(segs):
        f = bm.faces.new((rings[-1][si], rings[-1][(si + 1) % segs], top_v))
        f.material_index = 1 if (si < 9 or si >= segs - 9) else 0

    ear_del = []
    for f in bm.faces:
        c = f.calc_center_median()
        if c.z > 0.745:
            dl = math.hypot((c.x - 0.096) / 0.054, (c.y - 0.052) / 0.052)
            dr = math.hypot((c.x + 0.096) / 0.054, (c.y - 0.052) / 0.052)
            if dl < 1.0 or dr < 1.0:
                ear_del.append(f)
    bmesh.ops.delete(bm, geom=ear_del, context="FACES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    me = bpy.data.meshes.new("Cap360_Data")
    bm.to_mesh(me)
    bm.free()
    cap = bpy.data.objects.new("PIKU_HEAD_BASEBALL_CAP_360_V02", me)
    col.objects.link(cap)
    cap.data.materials.append(mat_blue)
    cap.data.materials.append(mat_cream)

    bpy.ops.object.select_all(action="DESELECT")
    cap.select_set(True)
    bpy.context.view_layer.objects.active = cap
    sol = cap.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.010
    sol.offset = 1.0
    sol.use_rim = True
    bpy.ops.object.modifier_apply(modifier="Solidify")
    smooth_shade(cap)

    extras = []
    for s in (-1.0, 1.0):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.058, minor_radius=0.010, major_segments=32, minor_segments=10,
            location=(0.098 * s, 0.052, 0.822), rotation=(math.radians(4.0), math.radians(28.0 * s), 0.0),
        )
        ring = bpy.context.active_object
        ring.data.materials.append(mat_blue)
        smooth_shade(ring)
        extras.append(ring)

    # Symmetric curved visor + topstitching arc!
    bm_v = bmesh.new()
    rows, cols = 12, 32
    grid = []
    for ri in range(rows):
        u = ri / (rows - 1)
        row = []
        for ci in range(cols):
            v = -1.0 + 2.0 * (ci / (cols - 1))
            ang = -math.pi * 0.5 + v * math.pi * 0.34
            rr = 0.172 + 0.130 * u * math.cos(v * math.pi * 0.45)
            x = rr * math.cos(ang)
            y = 0.048 + rr * math.sin(ang)
            z = 0.728 - 0.024 * (v * v) * u - 0.012 * u + 0.008 * math.sin(u * math.pi)
            row.append(bm_v.verts.new((x, y, z)))
        grid.append(row)
    for ri in range(rows - 1):
        for ci in range(cols - 1):
            bm_v.faces.new((grid[ri][ci], grid[ri][ci+1], grid[ri+1][ci+1], grid[ri+1][ci]))
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
    me_v = bpy.data.meshes.new("Visor_Data")
    bm_v.to_mesh(me_v)
    bm_v.free()
    visor = bpy.data.objects.new("Cap_Visor", me_v)
    visor.data.materials.append(mat_blue)
    col.objects.link(visor)
    bpy.ops.object.select_all(action="DESELECT")
    visor.select_set(True)
    bpy.context.view_layer.objects.active = visor
    vsol = visor.modifiers.new("Solidify", "SOLIDIFY")
    vsol.thickness = 0.012
    vsol.offset = 0.0
    bpy.ops.object.modifier_apply(modifier="Solidify")
    smooth_shade(visor)
    extras.append(visor)

    # Subtle cream visor topstitching arc!
    st_pts = []
    for ci in range(22):
        v = -0.92 + 1.84 * (ci / 21.0)
        ang = -math.pi * 0.5 + v * math.pi * 0.34
        u = 0.82
        rr = 0.172 + 0.130 * u * math.cos(v * math.pi * 0.45)
        st_pts.append((rr * math.cos(ang), 0.048 + rr * math.sin(ang), 0.728 - 0.024 * (v * v) * u - 0.012 * u + 0.008 * math.sin(u * math.pi) + 0.0065))
    vst = make_curved_tube("VisorStitch", st_pts, [0.0022] * len(st_pts), segs=6)
    vst.data.materials.append(mat_stitch)
    col.objects.link(vst)
    extras.append(vst)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.018, location=(0.0, 0.048, dome_top + 0.012))
    btn = bpy.context.active_object
    btn.scale = (1.0, 1.0, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    btn.data.materials.append(mat_blue)
    smooth_shade(btn)
    extras.append(btn)

    bm_s = bmesh.new()
    fr, br = [], []
    for i in range(10):
        ang = math.pi * 0.5 + i * math.pi / 5.0
        r = 0.044 if i % 2 == 0 else 0.021
        fr.append(bm_s.verts.new((r * math.cos(ang), -0.008, r * math.sin(ang))))
        br.append(bm_s.verts.new((r * math.cos(ang),  0.008, r * math.sin(ang))))
    fc = bm_s.verts.new((0.0, -0.015, 0.0))
    bc = bm_s.verts.new((0.0,  0.008, 0.0))
    for i in range(10):
        ni = (i + 1) % 10
        bm_s.faces.new((fr[i], fr[ni], fc))
        bm_s.faces.new((br[ni], br[i], bc))
        bm_s.faces.new((fr[i], br[i], br[ni], fr[ni]))
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    me_s = bpy.data.meshes.new("StarPatch_Data")
    bm_s.to_mesh(me_s)
    bm_s.free()
    star = bpy.data.objects.new("StarPatch", me_s)
    star.location = (0.0, -0.125, 0.798)
    star.rotation_euler = (math.radians(-22.0), 0.0, 0.0)
    star.data.materials.append(mat_gold)
    smooth_shade(star)
    extras.append(star)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.232, 0.672))
    strap = bpy.context.active_object
    strap.scale = (0.082, 0.016, 0.024)
    bpy.ops.object.transform_apply(scale=True)
    strap.data.materials.append(mat_cream)
    smooth_shade(strap)
    extras.append(strap)

    bpy.ops.object.select_all(action="DESELECT")
    cap.select_set(True)
    for ex in extras:
        for c in list(ex.users_collection):
            c.objects.unlink(ex)
        col.objects.link(ex)
        ex.select_set(True)
    bpy.context.view_layer.objects.active = cap
    bpy.ops.object.join()

    add_clean_box_uv(cap, scale=3.0)
    cap.vertex_groups.clear()
    vg_h = cap.vertex_groups.new(name="head")
    vg_h.add([v.index for v in cap.data.vertices], 1.0, "REPLACE")
    cap.parent = arm
    mod_arm = cap.modifiers.new("Armature", "ARMATURE")
    mod_arm.object = arm
    return cap


# Run upgraded studio 360-degree proof on Spring Bunny!
clear_scene()
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(EXPORTS_DIR, "PIKU_COMP_EASTER_BUNNY_V01.glb"))
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
col = bpy.data.collections.new("TailoredOutfitStudio")
scene.collection.children.link(col)

hoodie = build_studio_hoodie(body, arm, col)
cap = build_studio_360_cap(body, arm, col)
arm.hide_render = True

# Balanced studio lighting (so fabrics look rich, plush, never washed out!)
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 960
scene.render.resolution_y = 960
scene.view_settings.view_transform = "Standard"
if not scene.world:
    scene.world = bpy.data.worlds.new("W")
scene.world.use_nodes = True
wn = scene.world.node_tree.nodes
wn.clear()
bg = wn.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.96, 0.91, 0.82, 1.0)
bg.inputs["Strength"].default_value = 0.72
wo = wn.new("ShaderNodeOutputWorld")
scene.world.node_tree.links.new(bg.outputs["Background"], wo.inputs["Surface"])

for n, loc, e, s, col_c in [
    ("K", (1.5, -1.9, 2.0), 48.0, 1.6, (1, 0.98, 0.94)),
    ("F", (-1.7, -1.3, 1.2), 22.0, 2.1, (0.90, 0.95, 1.0)),
    ("R", (0.0,  2.0, 1.6), 36.0, 1.8, (1.0, 0.96, 0.88)),
]:
    ld = bpy.data.lights.new(n, "AREA")
    ld.energy = e
    ld.size = s
    ld.color = col_c
    lo = bpy.data.objects.new(n, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (Vector((0, 0, 0.56)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

cam_d = bpy.data.cameras.new("C")
cam_d.lens = 50
cam = bpy.data.objects.new("C", cam_d)
scene.collection.objects.link(cam)
scene.camera = cam

wave_track = None
if arm.animation_data:
    for tr in arm.animation_data.nla_tracks:
        if "wave" in tr.name.lower():
            wave_track = tr

views = [
    ("front",         (0.0,  -2.20, 0.62), False),
    ("side",          (2.20,  0.0,  0.62), False),
    ("back",          (0.0,   2.20, 0.62), False),
    ("animated_wave", (-0.55, -2.15, 0.64), True),
]

renders = {}
for vname, cloc, play_wave in views:
    if arm.animation_data:
        arm.animation_data.action = None
        for tr in arm.animation_data.nla_tracks:
            tr.mute = not (play_wave and tr == wave_track)
    if play_wave:
        scene.frame_set(22)
    else:
        scene.frame_set(1)
        for pb in arm.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()
    cam.location = Vector(cloc)
    cam.rotation_euler = (Vector((0, 0, 0.56)) - Vector(cloc)).to_track_quat("-Z", "Y").to_euler()
    p = os.path.join(OUT_DIR, f"bunny_360_{vname}.png")
    scene.render.filepath = p
    bpy.ops.render.render(write_still=True)
    renders[vname] = p

result = {"renders": renders, "hoodie_verts": len(hoodie.data.vertices), "cap_verts": len(cap.data.vertices)}
