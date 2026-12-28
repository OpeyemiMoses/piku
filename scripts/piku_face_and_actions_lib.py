import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.geometry import barycentric_transform

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
SOURCES_DIR = os.path.join(BASE_DIR, "sources")
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews", "facial_rig_qc")
os.makedirs(PREVIEWS_DIR, exist_ok=True)


def get_base_color_image(mesh_obj):
    """Find the baked base-color Image datablock on the companion mesh."""
    for mat in mesh_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image:
                return node.image
    return None


def sample_face_eyes(mesh_obj, head_z0, head_z1, skull_cx, asset_id=""):
    """
    Locate exact left & right eye centers + matched linear fur color on the companion's face,
    with verified tight eye-band sampling strictly below eyebrows/bangs/cap brims!
    """
    img = get_base_color_image(mesh_obj)
    if img is None:
        return None
    W, H = img.size
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape((H, W, 4))

    me = mesh_obj.data
    me.calc_loop_triangles()
    uv_layer = me.uv_layers.active.data if me.uv_layers.active else None
    if uv_layer is None:
        return None

    poly_tris = {}
    for lt in me.loop_triangles:
        poly_tris.setdefault(lt.polygon_index, []).append(lt)

    mw = mesh_obj.matrix_world
    mw_inv = mw.inverted()

    def sample_rgb_at_hit(local_pt, poly_idx):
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
                return px[iy, ix, :3]
        poly = me.polygons[poly_idx]
        uv = uv_layer[poly.loop_indices[0]].uv
        ix = int(np.clip(round((uv.x % 1.0) * (W - 1)), 0, W - 1))
        iy = int(np.clip(round((uv.y % 1.0) * (H - 1)), 0, H - 1))
        return px[iy, ix, :3]

    # Sample strictly inside the iris/pupil eye band (BELOW eyebrows, cap brims, and purple hair bangs!)
    z_lo = head_z0 + 0.055
    z_hi = head_z0 + 0.165
    xs = np.linspace(skull_cx - 0.145, skull_cx + 0.145, 65)
    zs = np.linspace(z_lo, z_hi, 38)

    ray_dir_local = (mw_inv.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    bridge_ys = []
    for zt in np.linspace(z_lo + 0.02, z_hi - 0.02, 8):
        hit, loc_l, _, _ = mesh_obj.ray_cast(mw_inv @ Vector((skull_cx, -1.2, float(zt))), ray_dir_local)
        if hit:
            bridge_ys.append(float((mw @ loc_l).y))
    y_bridge = float(np.median(bridge_ys)) if bridge_ys else -0.15

    dark_L, dark_R = [], []
    fur_samples = []

    for x in xs:
        for z in zs:
            orig_w = Vector((float(x), -1.2, float(z)))
            orig_l = mw_inv @ orig_w
            hit, loc_l, _, poly_i = mesh_obj.ray_cast(orig_l, ray_dir_local)
            if not hit:
                continue
            loc_w = mw @ loc_l
            if loc_w.y < y_bridge - 0.045:
                continue
            rgb = sample_rgb_at_hit(loc_l, poly_i)
            lum = float(0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2])
            dx = float(loc_w.x) - skull_cx
            # Iris/pupil pixels (dark or deep saturated purple/brown) in off-center eye zone
            if lum < 0.28 and 0.032 < abs(dx) < 0.130:
                if dx > 0:
                    dark_L.append((loc_w.x, loc_w.y, loc_w.z))
                else:
                    dark_R.append((loc_w.x, loc_w.y, loc_w.z))
            elif lum > 0.55 and abs(dx) < 0.026 and z > z_lo + 0.035:
                fur_samples.append(rgb)

    if len(dark_L) >= 8 and len(dark_R) >= 8:
        arrL = np.array(dark_L)
        arrR = np.array(dark_R)
        cx_L = float(0.5 * (np.percentile(arrL[:, 0], 5) + np.percentile(arrL[:, 0], 95)))
        cx_R = float(0.5 * (np.percentile(arrR[:, 0], 5) + np.percentile(arrR[:, 0], 95)))
        cz_L = float(0.5 * (np.percentile(arrL[:, 2], 5) + np.percentile(arrL[:, 2], 95)))
        cz_R = float(0.5 * (np.percentile(arrR[:, 2], 5) + np.percentile(arrR[:, 2], 95)))
        eye_x = 0.5 * (abs(cx_L - skull_cx) + abs(cx_R - skull_cx))
        eye_z = 0.5 * (cz_L + cz_R) - 0.024
        w_L = float(np.percentile(arrL[:, 0], 98) - np.percentile(arrL[:, 0], 2))
        w_R = float(np.percentile(arrR[:, 0], 98) - np.percentile(arrR[:, 0], 2))
        h_L = float(np.percentile(arrL[:, 2], 98) - np.percentile(arrL[:, 2], 2))
        h_R = float(np.percentile(arrR[:, 2], 98) - np.percentile(arrR[:, 2], 2))
        rx = float(np.clip(0.5 * 0.5 * (w_L + w_R) * 1.55, 0.068, 0.084))
        rz = float(np.clip(0.5 * 0.5 * (h_L + h_R) * 1.48, 0.064, 0.076))
    else:
        eye_z = head_z0 + 0.112
        eye_x = 0.080
        rx, rz = 0.064, 0.060

    # Exact linear fur RGB overrides for dark-faced species (where bridge luminance < 0.55 or forehead has gold moon!)
    DARK_FACE_OVERRIDES = {
        "DRAGON_LAVA": (0.11, 0.065, 0.085),
        "GALAXY_CAT":  (0.055, 0.045, 0.145),
        "MOSS_BEAR":   (0.24, 0.12, 0.055),
    }
    override_rgb = next((rgb for key, rgb in DARK_FACE_OVERRIDES.items() if key in asset_id.upper()), None)

    if override_rgb is not None:
        fur_rgb = override_rgb
    elif fur_samples:
        srgb = np.median(np.array(fur_samples), axis=0)
        fur_rgb = tuple(float(np.clip(c, 0.0, 1.0) ** 2.2) * 0.92 for c in srgb)
    else:
        fur_rgb = (0.68, 0.58, 0.48)

    def front_y(wx, wz):
        hit, loc_l, _, _ = mesh_obj.ray_cast(mw_inv @ Vector((wx, y_bridge - 0.035, wz)), ray_dir_local)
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
        "fur_rgb": fur_rgb,
    }


def build_conformal_eyelid(name_prefix, side, center_w, rx, rz, target_mesh, mat_lid, mat_lash, col):
    """
    Build a thin smooth 3D dome-patch eyelid that shrinkwraps flush over the eye surface (+4mm)
    with a crisp curved sleeping-eyelash smile arc along its lower crease!
    Returns one joined mesh object whose origin is at center_w.
    """
    cx, cy, cz = center_w
    # 1. Smooth oval patch mesh in XZ plane, projected onto target_mesh via Shrinkwrap
    bm = bmesh.new()
    rings = 6
    segs = 24
    center_v = bm.verts.new((0.0, 0.0, 0.0))
    ring_verts = []
    for r_i in range(1, rings + 1):
        frac = r_i / rings
        rv = []
        for s_i in range(segs):
            a = (s_i / segs) * math.pi * 2.0
            vx = math.cos(a) * rx * frac
            vz = math.sin(a) * rz * frac
            # Slight dome bulge forward (-Y) so edges feather smoothly into face
            vy = -0.008 * (1.0 - frac * frac)
            rv.append(bm.verts.new((vx, vy, vz)))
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

    lid_me = bpy.data.meshes.new(f"{name_prefix}_Lid_{side}")
    bm.to_mesh(lid_me)
    bm.free()

    lid_obj = bpy.data.objects.new(f"{name_prefix}_Eyelid_{side}", lid_me)
    col.objects.link(lid_obj)
    # Curve the oval patch slightly around the eye curvature & sit right at the eye surface
    lid_obj.location = Vector((cx, cy - 0.008, cz))
    lid_obj.rotation_euler = (0.0, 0.0, 0.22 if side == "L" else -0.22)
    lid_obj.data.materials.append(mat_lid)

    # Use NEAREST_SURFACEPOINT so a protruding baseball cap brim above NEVER stretches the eyelid!
    sw = lid_obj.modifiers.new("FitFace", "SHRINKWRAP")
    sw.wrap_method = "NEAREST_SURFACEPOINT"
    sw.wrap_mode = "ABOVE_SURFACE"
    sw.target = target_mesh
    sw.offset = 0.0085

    bpy.ops.object.select_all(action="DESELECT")
    lid_obj.select_set(True)
    bpy.context.view_layer.objects.active = lid_obj
    bpy.ops.object.modifier_apply(modifier=sw.name)

    sol = lid_obj.modifiers.new("Thick", "SOLIDIFY")
    sol.thickness = 0.0028
    sol.offset = -1.0
    bpy.ops.object.modifier_apply(modifier=sol.name)
    bpy.ops.object.shade_smooth()

    # 2. Cute downward-curved sleeping eyelash line ("︶") conforming right on top of the lid (+2.5mm)!
    bm_l = bmesh.new()
    lash_segs = 16
    lash_w = rx * 0.86
    lash_h = 0.0048
    prev_pair = None
    for i in range(lash_segs + 1):
        u = (i / lash_segs) * 2.0 - 1.0
        lx = u * lash_w
        lz = -rz * 0.14 + (u * u) * (rz * 0.30)
        taper = math.sin((i / lash_segs) * math.pi) * 0.72 + 0.28
        v_top = bm_l.verts.new((lx, 0.0, lz + lash_h * taper))
        v_bot = bm_l.verts.new((lx, 0.0, lz - lash_h * taper))
        if prev_pair is not None:
            bm_l.faces.new((prev_pair[0], v_top, v_bot, prev_pair[1]))
        prev_pair = (v_top, v_bot)
    bmesh.ops.recalc_face_normals(bm_l, faces=bm_l.faces)

    lash_me = bpy.data.meshes.new(f"{name_prefix}_Lash_{side}")
    bm_l.to_mesh(lash_me)
    bm_l.free()

    lash_obj = bpy.data.objects.new(f"{name_prefix}_Lash_{side}", lash_me)
    col.objects.link(lash_obj)
    lash_obj.location = Vector((cx, cy - 0.010, cz))
    lash_obj.rotation_euler = (0.0, 0.0, 0.22 if side == "L" else -0.22)
    lash_obj.data.materials.append(mat_lash)

    sw2 = lash_obj.modifiers.new("FitLid", "SHRINKWRAP")
    sw2.wrap_method = "NEAREST_SURFACEPOINT"
    sw2.wrap_mode = "ABOVE_SURFACE"
    sw2.target = target_mesh
    sw2.offset = 0.0112

    bpy.ops.object.select_all(action="DESELECT")
    lash_obj.select_set(True)
    bpy.context.view_layer.objects.active = lash_obj
    bpy.ops.object.modifier_apply(modifier=sw2.name)

    sol2 = lash_obj.modifiers.new("LashThick", "SOLIDIFY")
    sol2.thickness = 0.0025
    sol2.offset = -1.0
    bpy.ops.object.modifier_apply(modifier=sol2.name)
    bpy.ops.object.shade_smooth()

    # Join lash into lid_obj as one clean multi-material mesh with origin at center_w
    bpy.ops.object.select_all(action="DESELECT")
    lid_obj.select_set(True)
    lash_obj.select_set(True)
    bpy.context.view_layer.objects.active = lid_obj
    bpy.ops.object.join()

    # Recenter origin precisely at the eye surface center so bone scaling retracts straight into the eye!
    bpy.context.scene.cursor.location = Vector((cx, cy, cz))
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.context.scene.cursor.location = Vector((0.0, 0.0, 0.0))
    return lid_obj


def upgrade_companion_blend(asset_id, render_qc=False):
    """
    Upgrade an existing rigged companion/outfit .blend in place:
    - Adds flush Shrinkwrap-conformal 3D eyelids (eyelid_L / eyelid_R bones under head)
    - Adds natural periodic blinking to 'idle'
    - Upgrades 'sleep' to peaceful curled nap with eyes CLOSED
    - Adds 6th looping animation 'eat' (holding & eating from the Honey-Berry Bowl!)
    - Re-exports clean WebP-88 .glb and saves .blend!
    """
    blend_p = os.path.join(SOURCES_DIR, f"{asset_id}.blend")
    glb_p = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    if not os.path.exists(blend_p):
        raise FileNotFoundError(blend_p)

    bpy.ops.wm.open_mainfile(filepath=blend_p)
    comp_col = bpy.data.collections.get(asset_id)
    arm = next(o for o in comp_col.objects if o.type == "ARMATURE")
    mesh_obj = max((o for o in comp_col.objects if o.type == "MESH" and "Eyelid" not in o.name), key=lambda o: len(o.data.vertices))

    # Remove any old eyelid objects/bones if re-running idempotently
    for o in list(comp_col.objects):
        if "Eyelid_" in o.name or "Lash_" in o.name:
            bpy.data.objects.remove(o, do_unlink=True)

    # Reset pose & mute NLA so face raycast is on pure rest pose
    if arm.animation_data:
        arm.animation_data.action = None
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    # Measure head bone & skull_cx
    head_bone = arm.data.bones["head"]
    head_z0 = float((arm.matrix_world @ head_bone.head_local).z)
    head_z1 = float((arm.matrix_world @ head_bone.tail_local).z)
    pts = np.array([mesh_obj.matrix_world @ v.co for v in mesh_obj.data.vertices])
    hb = pts[(pts[:, 2] > head_z0 + 0.08) & (pts[:, 2] < head_z1 - 0.06)]
    skull_cx = float(0.5 * (np.percentile(hb[:, 0], 2) + np.percentile(hb[:, 0], 98))) if len(hb) > 20 else 0.0

    eye_info = sample_face_eyes(mesh_obj, head_z0, head_z1, skull_cx, asset_id=asset_id)
    if eye_info is None:
        raise RuntimeError(f"Could not sample face texture for {asset_id}")

    # Create matched eyelid fur material + rich dark espresso lash material
    fur_rgb = eye_info["fur_rgb"]
    mat_lid = bpy.data.materials.new(f"{asset_id}_EyelidFur")
    mat_lid.use_nodes = True
    bsdf = mat_lid.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*fur_rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86

    mat_lash = bpy.data.materials.new(f"{asset_id}_Eyelash")
    mat_lash.use_nodes = True
    bsdf_l = mat_lash.node_tree.nodes.get("Principled BSDF")
    bsdf_l.inputs["Base Color"].default_value = (0.14, 0.09, 0.08, 1.0)
    bsdf_l.inputs["Roughness"].default_value = 0.65

    pos_L = (eye_info["skull_cx"] + eye_info["eye_x"], eye_info["y_L"], eye_info["eye_z"])
    pos_R = (eye_info["skull_cx"] - eye_info["eye_x"], eye_info["y_R"], eye_info["eye_z"])

    lid_L = build_conformal_eyelid(asset_id, "L", pos_L, eye_info["rx"], eye_info["rz"], mesh_obj, mat_lid, mat_lash, comp_col)
    lid_R = build_conformal_eyelid(asset_id, "R", pos_R, eye_info["rx"], eye_info["rz"], mesh_obj, mat_lid, mat_lash, comp_col)

    # Add eyelid_L & eyelid_R bones under 'head'
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    for bname in ("eyelid_L", "eyelid_R"):
        if bname in eb:
            eb.remove(eb[bname])
    for bname, pos in (("eyelid_L", pos_L), ("eyelid_R", pos_R)):
        b = eb.new(bname)
        b.head = Vector(pos)
        b.tail = Vector((pos[0], pos[1] - 0.04, pos[2]))
        b.use_deform = True
        b.parent = eb["head"]
    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent eyelids cleanly to eyelid_L / eyelid_R bones with Identity matrix_parent_inverse!
    for lid_obj, bname, pos in ((lid_L, "eyelid_L", pos_L), (lid_R, "eyelid_R", pos_R)):
        lid_obj.parent = arm
        lid_obj.parent_type = "BONE"
        lid_obj.parent_bone = bname
        bone = arm.data.bones[bname]
        bone_tail_mat = Matrix.Translation(bone.tail_local) @ bone.matrix_local.to_3x3().to_4x4()
        parent_world = arm.matrix_world @ bone_tail_mat
        desired_world = Matrix.Translation(Vector(pos))
        lid_obj.matrix_parent_inverse = Matrix.Identity(4)
        lid_obj.matrix_basis = parent_world.inverted() @ desired_world
    bpy.context.view_layer.update()

    # Now update & add actions in POSE mode!
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)

    def set_eyes(frame, closed):
        # Closed = full flush eyelid scale (1,1,1); Open = retracted invisibly inside skull (0.001)
        sc = (1.0, 1.0, 1.0) if closed else (0.001, 0.001, 0.001)
        loc = (0.0, 0.0, 0.0) if closed else (0.0, 0.025, 0.0)
        for bn in ("eyelid_L", "eyelid_R"):
            if bn in arm.pose.bones:
                pb = arm.pose.bones[bn]
                pb.scale = sc
                pb.location = loc
                pb.keyframe_insert("scale", frame=frame)
                pb.keyframe_insert("location", frame=frame)

    def key_pose(frame, bone_dict):
        for bname, vals in bone_dict.items():
            if bname not in arm.pose.bones:
                continue
            pb = arm.pose.bones[bname]
            if "loc" in vals:
                pb.location = vals["loc"]
                pb.keyframe_insert("location", frame=frame)
            if "rot" in vals:
                pb.rotation_euler = tuple(math.radians(a) for a in vals["rot"])
                pb.keyframe_insert("rotation_euler", frame=frame)
            if "scale" in vals:
                pb.scale = vals["scale"]
                pb.keyframe_insert("scale", frame=frame)

    # 1. Key eyes OPEN (with a natural periodic blink in 'idle'!) on all existing awake actions
    for tr in list(arm.animation_data.nla_tracks):
        act = tr.strips[0].action if tr.strips else None
        if not act:
            continue
        aname = tr.name.lower()
        arm.animation_data.action = act
        if aname == "idle":
            # Eyes open across 60f loop with a cute natural blink at frames 42..46!
            for f, closed in ((1, False), (40, False), (43, True), (45, True), (48, False), (60, False)):
                set_eyes(f, closed)
        elif aname in ("walk", "happy_bounce", "wave"):
            ef = int(tr.strips[0].action_frame_end)
            set_eyes(1, False)
            set_eyes(ef, False)
        elif aname == "sleep":
            # Rebuild cozy curled sleeping pose WITH EYES CLOSED!
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            bpy.data.actions.remove(act, do_unlink=True)
        elif aname == "eat":
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            bpy.data.actions.remove(act, do_unlink=True)

    def add_new_action(name, end_f, build_fn):
        reset_pose()
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm.animation_data.action = act
        build_fn(end_f)
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = end_f
        track.mute = True
        arm.animation_data.action = None
        return act

    # 2. Upgraded Cozy Curled Sitting SLEEP action (90 frames, peaceful closed eyes visible!)
    def build_sleep(end_f):
        for f in range(1, end_f + 1, 6):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            breath = math.sin(t)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, -0.14), "rot": (-6.0, 0.0, 4.0)},
                "spine_01":    {"rot": (6.0 + 2.5 * breath, 0.0, 0.0)},
                "spine_02":    {"rot": (4.0 + 3.0 * breath, 0.0, 0.0), "scale": (1.0 + 0.036 * breath, 1.0, 1.0 + 0.036 * breath)},
                "head":        {"rot": (10.0 + 3.0 * breath, 5.0, 14.0)},
                # Arms rest softly forward in lap! (Both L & R use +rot_x to swing forward!)
                "upper_arm_L": {"rot": ( 26.0, 0.0, -28.0)},
                "forearm_L":   {"rot": ( 20.0, 0.0, -10.0)},
                "upper_arm_R": {"rot": ( 26.0, 0.0,  28.0)},
                "forearm_R":   {"rot": ( 20.0, 0.0,  10.0)},
                # Legs tucked forward cozy in sitting nap position
                "thigh_L":     {"rot": (-58.0, 0.0,  14.0)},
                "shin_L":      {"rot": ( 34.0, 0.0,   0.0)},
                "thigh_R":     {"rot": (-58.0, 0.0, -14.0)},
                "shin_R":      {"rot": ( 34.0, 0.0,   0.0)},
                "wing_01_L":   {"rot": (0.0, 0.0, -22.0 + 2.5 * breath)},
                "wing_01_R":   {"rot": (0.0, 0.0,  22.0 - 2.5 * breath)},
                "tail_01":     {"rot": (-8.0, 0.0, 32.0)},
                "tail_02":     {"rot": (0.0, 0.0, 34.0)},
                "tail_03":     {"rot": (0.0, 0.0, 28.0)},
            })
            set_eyes(f, True)

    # 3. Brand-new EAT action (48 frames — BOTH arms reach FORWARD cradling the lifted bowl + happy munching!)
    def build_eat(end_f):
        for f in range(1, end_f + 1, 4):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            chew = math.sin(t * 3.0)
            scoop = max(0.0, math.sin(t))
            wag = math.sin(t * 2.0)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, 0.008 * abs(chew)), "rot": (3.0, 0.0, 2.5 * wag)},
                "spine_01":    {"rot": (5.0 + 2.5 * scoop, 0.0, 0.0)},
                "head":        {"rot": (14.0 - 11.0 * scoop + 5.5 * chew, 0.0, 4.0 * wag)},
                # Empirically verified: BOTH L & R use +rot_x to reach cleanly FORWARD cradling the bowl!
                "shoulder_L":  {"rot": ( 14.0, 0.0,  -4.0)},
                "upper_arm_L": {"rot": ( 52.0, 0.0, -10.0 + 8.0 * scoop)},
                "forearm_L":   {"rot": ( 34.0, 0.0,  16.0)},
                "shoulder_R":  {"rot": ( 14.0, 0.0,   4.0)},
                "upper_arm_R": {"rot": ( 52.0 + 14.0 * scoop, 0.0, 10.0 - 22.0 * scoop)},
                "forearm_R":   {"rot": ( 34.0 + 18.0 * scoop, 0.0, -16.0 - 14.0 * scoop)},
                "wing_01_L":   {"rot": (0.0, 0.0,  10.0 * abs(chew))},
                "wing_01_R":   {"rot": (0.0, 0.0, -10.0 * abs(chew))},
                "tail_01":     {"rot": (4.0, 0.0, 22.0 * wag)},
                "tail_02":     {"rot": (0.0, 0.0, 20.0 * math.cos(t * 2.0))},
            })
            # Happy little squint-blink mid-munch!
            set_eyes(f, f in (21, 25))

    act_sleep = add_new_action("sleep", 90, build_sleep)
    act_eat = add_new_action("eat", 48, build_eat)
    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")

    qc_renders = {}
    if render_qc:
        scene = bpy.context.scene
        cam = scene.camera
        arm.hide_render = True
        for label, act, fr, cam_loc, look_z in (
            ("sleep_closeup", act_sleep, 24, (0.28, -1.25, 0.72), 0.56),
            ("eat_pose",      act_eat,   16, (-0.35, -1.75, 0.68), 0.50),
        ):
            for tr in arm.animation_data.nla_tracks:
                tr.mute = True
            arm.animation_data.action = act
            scene.frame_set(fr)
            bpy.context.view_layer.update()
            cam.location = Vector(cam_loc)
            cam.rotation_euler = (Vector((0.0, 0.0, look_z)) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
            out_p = os.path.join(PREVIEWS_DIR, f"{asset_id.lower()}_{label}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            qc_renders[label] = out_p
        arm.hide_render = False

    # Restore neutral rest pose & unmute all 6 NLA tracks for glTF export
    arm.animation_data.action = None
    reset_pose()
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    for o in comp_col.objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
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

    # Update manifest action list
    m_path = os.path.join(MANIFESTS_DIR, f"{asset_id}.json")
    if os.path.exists(m_path):
        with open(m_path) as f:
            man = json.load(f)
        man["runtime_export_bytes"] = os.path.getsize(glb_p)
        man["facial_rig"] = {"eyelid_bones": ["eyelid_L", "eyelid_R"], "blinking_idle": True, "closed_eyes_sleep": True}
        man["rig"]["bone_count"] = len(arm.data.bones)
        if not any(a["name"] == "eat" for a in man["rig"]["actions"]):
            man["rig"]["actions"].append({"name": "eat", "frames": 48, "fps": 30, "loop": True})
        with open(m_path, "w") as f:
            json.dump(man, f, indent=2)

    return {
        "asset_id": asset_id,
        "glb_mb": round(os.path.getsize(glb_p) / (1024 * 1024), 2),
        "eye_info": {k: (round(v, 3) if isinstance(v, float) else [round(x, 2) for x in v]) for k, v in eye_info.items()},
        "qc_renders": qc_renders,
    }
