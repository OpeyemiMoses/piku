import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"

COMPANION_REGISTRY = {
    "easter_bunny": {
        "asset_id": "PIKU_COMP_EASTER_BUNNY_V01",
        "name": "Spring Bunny",
        "parent_egg": "PIKU_EGG_EASTER_V01",
        "has_wings": False,
        "target_body_height": 1.08,  # slightly taller due to long ears so head/body matches siblings
    },
    "diamond_fox": {
        "asset_id": "PIKU_COMP_DIAMOND_FOX_V01",
        "name": "Crystal Fox",
        "parent_egg": "PIKU_EGG_DIAMOND_V01",
        "has_wings": False,
        "target_body_height": 1.04,
    },
    "dragon_lava": {
        "asset_id": "PIKU_COMP_DRAGON_LAVA_V01",
        "name": "Fluffy Lava Dragon",
        "parent_egg": "PIKU_EGG_DRAGON_V01",
        "has_wings": True,
        "target_body_height": 1.00,
    },
    "elf_fawn": {
        "asset_id": "PIKU_COMP_ELF_FAWN_V01",
        "name": "Woodland Elf Fawn",
        "parent_egg": "PIKU_EGG_ELF_V01",
        "has_wings": False,
        "target_body_height": 1.05,
    },
    "yeti_snow": {
        "asset_id": "PIKU_COMP_YETI_SNOW_V01",
        "name": "Baby Snow Yeti",
        "parent_egg": "PIKU_EGG_YETI_V01",
        "has_wings": False,
        "target_body_height": 0.98,
    },
    "galaxy_cat": {
        "asset_id": "PIKU_COMP_GALAXY_CAT_V01",
        "name": "Starlight Cat",
        "parent_egg": "PIKU_EGG_GALAXY_V01",
        "has_wings": False,
        "target_body_height": 1.02,
    },
    "cloud_pup": {
        "asset_id": "PIKU_COMP_CLOUD_PUP_V01",
        "name": "Cloud Puppy",
        "parent_egg": "PIKU_EGG_CLOUD_V01",
        "has_wings": False,
        "target_body_height": 0.98,
    },
    "moss_bear": {
        "asset_id": "PIKU_COMP_MOSS_BEAR_V01",
        "name": "Moss Bear Cub",
        "parent_egg": "PIKU_EGG_MOSS_V01",
        "has_wings": False,
        "target_body_height": 1.00,
    },
    "ocean_otter": {
        "asset_id": "PIKU_COMP_OCEAN_OTTER_V01",
        "name": "Pearl Sea Otter",
        "parent_egg": "PIKU_EGG_OCEAN_V01",
        "has_wings": False,
        "target_body_height": 0.98,
    },
    "honey_panda": {
        "asset_id": "PIKU_COMP_HONEY_PANDA_V01",
        "name": "Honey Red-Panda",
        "parent_egg": "PIKU_EGG_HONEY_V01",
        "has_wings": False,
        "target_body_height": 1.00,
    },
    "ancient_griffin": {
        "asset_id": "PIKU_COMP_ANCIENT_GRIFFIN_V01",
        "name": "Rune Griffin-Owl",
        "parent_egg": "PIKU_EGG_ANCIENT_V01",
        "has_wings": True,
        "target_body_height": 1.04,
    },
    "mythical_unicorn": {
        "asset_id": "PIKU_COMP_MYTHICAL_UNICORN_V01",
        "name": "Royal Baby Alicorn",
        "parent_egg": "PIKU_EGG_MYTHICAL_V01",
        "has_wings": True,
        "target_body_height": 1.06,
    },
}


def clear_scene():
    ao = getattr(bpy.context, "active_object", None)
    if ao and ao.mode != "OBJECT":
        try:
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for datablock in (
        bpy.data.meshes, bpy.data.materials, bpy.data.images,
        bpy.data.cameras, bpy.data.lights, bpy.data.armatures, bpy.data.actions
    ):
        for item in list(datablock):
            if item.users == 0:
                datablock.remove(item)


def setup_studio_scene(scene, height_m=1.0):
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"

    if not scene.world:
        scene.world = bpy.data.worlds.new("PIKU_StudioWorld")
    scene.world.use_nodes = True
    wn = scene.world.node_tree.nodes
    wn.clear()
    bg = wn.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.96, 0.91, 0.82, 1.0)
    bg.inputs["Strength"].default_value = 0.78
    wo = wn.new("ShaderNodeOutputWorld")
    scene.world.node_tree.links.new(bg.outputs["Background"], wo.inputs["Surface"])

    studio_col = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio_col)

    def add_light(name, loc, target, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        studio_col.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    target = Vector((0.0, 0.0, height_m * 0.48))
    add_light("KeyLight", Vector((1.5, -1.8, 1.9)), target, 70.0, 1.6)
    add_light("FillLight", Vector((-1.7, -1.2, 1.2)), target, 34.0, 2.0, (0.92, 0.96, 1.0))
    add_light("RimLight", Vector((0.0, 1.9, 1.5)), target, 40.0, 1.6, (1.0, 0.95, 0.88))

    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=6.0, depth=0.01, location=(0, 0, -0.005))
    floor = bpy.context.active_object
    floor.name = "StudioGround"
    for c in list(floor.users_collection):
        c.objects.unlink(floor)
    studio_col.objects.link(floor)
    fmat = bpy.data.materials.new("StudioGroundMat")
    fmat.use_nodes = True
    bsdf = fmat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.93, 0.87, 0.77, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.98
    bsdf.inputs["Specular IOR Level"].default_value = 0.05
    floor.data.materials.append(fmat)

    cam_d = bpy.data.cameras.new("RenderCam")
    cam_d.lens = 50
    cam = bpy.data.objects.new("RenderCam", cam_d)
    studio_col.objects.link(cam)
    scene.camera = cam
    return studio_col, cam


def set_camera(cam, loc, target):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def detect_landmarks(verts, has_wings=False):
    """Auto-measure anatomical landmarks on a normalized upright companion mesh (Z=0..H, facing -Y)."""
    H = float(verts[:, 2].max())
    # 1. Find neck pinch: minimum half-width of core torso/head column (y < 0.08) for z in [0.43*H, 0.65*H]
    best_z = H * 0.52
    best_w = 1e9
    for z in np.linspace(H * 0.43, H * 0.65, 45):
        m = (np.abs(verts[:, 2] - z) < 0.016) & (verts[:, 1] < 0.12) & (np.abs(verts[:, 0]) < 0.18)
        if np.sum(m) >= 12:
            xs = verts[m, 0]
            hw = float(np.percentile(np.abs(xs), 75))
            if hw < best_w:
                best_w = hw
                best_z = float(z)
    z_neck = best_z

    # Torso centerline Y (front/torso core)
    torso_m = (verts[:, 2] > z_neck * 0.40) & (verts[:, 2] < z_neck * 0.95) & (np.abs(verts[:, 0]) < 0.12) & (verts[:, 1] < 0.12)
    cy = float(np.median(verts[torso_m, 1])) if np.any(torso_m) else -0.04

    z_pelvis = z_neck * 0.43
    z_spine1 = z_neck * 0.63
    z_spine2 = z_neck * 0.84
    z_head_base = z_neck + 0.065
    # Crown height (where core head has width > 0.08, ignoring tall bunny ears/antlers tips)
    head_crown = H * 0.88
    for z in np.linspace(H * 0.98, z_head_base + 0.08, 40):
        m = (np.abs(verts[:, 2] - z) < 0.02) & (np.abs(verts[:, 0]) < 0.10)
        if np.sum(m) >= 20:
            head_crown = float(z)
            break

    # 2. Arms: search left side (x > 0.13) below shoulder/neck and forward of wings
    y_arm_cut = cy + 0.08 if has_wings else cy + 0.20
    arm_m = (verts[:, 0] > 0.13) & (verts[:, 2] > z_pelvis * 1.15) & (verts[:, 2] < z_neck * 0.96) & (verts[:, 1] < y_arm_cut)
    if np.sum(arm_m) >= 15:
        av = verts[arm_m]
        tip_idx = int(np.argmax(av[:, 0]))
        hand_tip = av[tip_idx]
        arm_x_tip = float(hand_tip[0])
        arm_y_tip = float(hand_tip[1])
        arm_z_tip = float(hand_tip[2])
        sh_z = min(z_neck * 0.92, max(z_spine2, arm_z_tip + 0.14))
    else:
        arm_x_tip, arm_y_tip, arm_z_tip = 0.30, cy - 0.02, z_spine1
        sh_z = z_spine2 + 0.03

    # 3. Feet: left foot center below z = 0.08
    foot_m = (verts[:, 0] > 0.02) & (verts[:, 2] < 0.08) & (verts[:, 1] < cy + 0.16)
    if np.sum(foot_m) >= 10:
        fv = verts[foot_m]
        foot_x = float(np.median(fv[:, 0]))
        foot_y = float(np.median(fv[:, 1]))
        foot_front_y = float(np.percentile(fv[:, 1], 10))
    else:
        foot_x, foot_y, foot_front_y = 0.11, cy - 0.03, cy - 0.10

    # 4. Tail: vertices behind torso below chest
    tail_m = (verts[:, 1] > cy + 0.15) & (verts[:, 2] < z_spine2 * 0.95) & (np.abs(verts[:, 0]) < 0.25)
    if np.sum(tail_m) >= 15:
        tv = verts[tail_m]
        tail_max_y = float(np.percentile(tv[:, 1], 97))
        tail_tip_z = float(np.median(tv[tv[:, 1] > tail_max_y - 0.06, 2]))
        tail_root_z = z_pelvis * 0.88
    else:
        tail_max_y = cy + 0.18
        tail_tip_z = z_pelvis * 0.85
        tail_root_z = z_pelvis * 0.85

    # 5. Wings (only if species has wings)
    wing_info = None
    if has_wings:
        wm = (verts[:, 0] > 0.11) & (verts[:, 1] > cy + 0.06) & (verts[:, 2] > z_spine2 * 0.95) & (verts[:, 2] < z_neck * 1.42)
        if np.sum(wm) >= 15:
            wv = verts[wm]
            w_tip = wv[int(np.argmax(wv[:, 0] + 0.25 * wv[:, 2]))]
            wing_info = {
                "root": (0.065, cy + 0.10, z_spine2 + 0.04),
                "mid": (0.5 * (0.065 + float(w_tip[0])), 0.5 * (cy + 0.10 + float(w_tip[1])), 0.5 * (z_spine2 + 0.04 + float(w_tip[2])) + 0.02),
                "tip": (float(w_tip[0]), float(w_tip[1]), float(w_tip[2])),
            }

    # Face front Y for socket_eyes & chest front Y for socket_chest
    face_m = (np.abs(verts[:, 2] - (z_head_base + (head_crown - z_head_base) * 0.45)) < 0.03) & (np.abs(verts[:, 0]) < 0.10)
    face_front_y = float(verts[face_m, 1].min()) if np.any(face_m) else cy - 0.16
    chest_m = (np.abs(verts[:, 2] - z_spine2) < 0.03) & (np.abs(verts[:, 0]) < 0.08)
    chest_front_y = float(verts[chest_m, 1].min()) if np.any(chest_m) else cy - 0.12
    back_y = float(verts[chest_m, 1].max()) if np.any(chest_m) else cy + 0.10

    return {
        "H": H,
        "cy": cy,
        "z_pelvis": z_pelvis,
        "z_spine1": z_spine1,
        "z_spine2": z_spine2,
        "z_neck": z_neck,
        "z_head_base": z_head_base,
        "head_crown": head_crown,
        "sh_z": sh_z,
        "arm_x_tip": arm_x_tip,
        "arm_y_tip": arm_y_tip,
        "arm_z_tip": arm_z_tip,
        "foot_x": foot_x,
        "foot_y": foot_y,
        "foot_front_y": foot_front_y,
        "tail_root_z": tail_root_z,
        "tail_max_y": tail_max_y,
        "tail_tip_z": tail_tip_z,
        "wing_info": wing_info,
        "face_front_y": face_front_y,
        "chest_front_y": chest_front_y,
        "back_y": back_y,
    }


def rig_companion(slug, raw_glb_path):
    cfg = COMPANION_REGISTRY[slug]
    asset_id = cfg["asset_id"]
    has_wings = cfg["has_wings"]
    target_h = cfg["target_body_height"]

    blend_out = os.path.join(BASE_DIR, "sources", f"{asset_id}.blend")
    glb_out = os.path.join(BASE_DIR, "exports", f"{asset_id}.glb")
    prev_dir = os.path.join(BASE_DIR, "previews", asset_id.lower())
    manifest_out = os.path.join(BASE_DIR, "manifests", f"{asset_id}.json")
    os.makedirs(prev_dir, exist_ok=True)
    os.makedirs(os.path.dirname(blend_out), exist_ok=True)
    os.makedirs(os.path.dirname(glb_out), exist_ok=True)
    os.makedirs(os.path.dirname(manifest_out), exist_ok=True)

    clear_scene()
    scene = bpy.context.scene

    # Import raw GLB
    bpy.ops.import_scene.gltf(filepath=raw_glb_path)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # If multiple meshes, join them cleanly
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    mesh_obj = meshes[0]
    bpy.context.view_layer.objects.active = mesh_obj
    if len(meshes) > 1:
        bpy.ops.object.join()

    comp_col = bpy.data.collections.new(asset_id)
    scene.collection.children.link(comp_col)
    for c in list(mesh_obj.users_collection):
        c.objects.unlink(mesh_obj)
    comp_col.objects.link(mesh_obj)

    mesh_obj.name = f"{asset_id}_Mesh"
    mesh_obj.data.name = f"{asset_id}_MeshData"
    for idx, mat in enumerate(mesh_obj.data.materials):
        if mat:
            mat.name = f"{asset_id}_Mat_{idx:02d}"
            if mat.use_nodes:
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf and not bsdf.inputs["Roughness"].is_linked:
                    bsdf.inputs["Roughness"].default_value = 0.72

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Strip any flat AI-generated ground shadow square plate baked under the boots!
    import bmesh as _bm
    bm = _bm.new()
    bm.from_mesh(mesh_obj.data)
    bm.verts.ensure_lookup_table()
    if bm.verts:
        zmin_all = min(v.co.z for v in bm.verts)
        zmax_all = max(v.co.z for v in bm.verts)
        h_all = max(zmax_all - zmin_all, 1e-4)
        visited = set()
        drop_verts = []
        for v in bm.verts:
            if v.index in visited:
                continue
            stack = [v]
            comp = []
            visited.add(v.index)
            while stack:
                cur = stack.pop()
                comp.append(cur)
                for e in cur.link_edges:
                    oth = e.other_vert(cur)
                    if oth.index not in visited:
                        visited.add(oth.index)
                        stack.append(oth)
            iz0 = min(x.co.z for x in comp)
            iz1 = max(x.co.z for x in comp)
            ix0 = min(x.co.x for x in comp)
            ix1 = max(x.co.x for x in comp)
            iy0 = min(x.co.y for x in comp)
            iy1 = max(x.co.y for x in comp)
            if (iz1 - iz0) < h_all * 0.03 and iz1 < zmin_all + h_all * 0.05 and max(ix1 - ix0, iy1 - iy0) > h_all * 0.42:
                drop_verts.extend(comp)
        if drop_verts:
            _bm.ops.delete(bm, geom=drop_verts, context="VERTS")
            bm.to_mesh(mesh_obj.data)
            mesh_obj.data.update()
            print(f"[CLEANUP] Stripped baked floor shadow plate ({len(drop_verts)} verts) from {asset_id}", flush=True)
    bm.free()

    # Normalize to target_h, feet at Z=0, centered X=0, torso centered Y=0
    verts = np.array([[v.co.x, v.co.y, v.co.z] for v in mesh_obj.data.vertices], dtype=np.float64)
    min_xyz = verts.min(axis=0)
    max_xyz = verts.max(axis=0)
    raw_h = max(max_xyz[2] - min_xyz[2], 1e-4)
    scale = target_h / raw_h

    torso_mask = (
        (verts[:, 2] > min_xyz[2] + raw_h * 0.22)
        & (verts[:, 2] < min_xyz[2] + raw_h * 0.62)
        & (np.abs(verts[:, 0]) < (max_xyz[0] - min_xyz[0]) * 0.24)
    )
    torso_y = float(np.median(verts[torso_mask, 1])) if np.any(torso_mask) else float(0.5 * (min_xyz[1] + max_xyz[1]))
    mid_x = float(0.5 * (min_xyz[0] + max_xyz[0]))

    for v in mesh_obj.data.vertices:
        v.co.x = (v.co.x - mid_x) * scale
        v.co.y = (v.co.y - torso_y) * scale
        v.co.z = (v.co.z - min_xyz[2]) * scale
    mesh_obj.data.update()

    # Weld UV-split vertices, strip tiny disconnected dust specks (<150 verts), recalculate normals
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    before_verts = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    # Remove tiny stray floating islands from Image-to-3D (e.g. 10-50 vert floor specks)
    bm.verts.ensure_lookup_table()
    visited = set()
    islands = []
    for v in bm.verts:
        if v.index in visited:
            continue
        comp = []
        stack = [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    visited.add(ov.index)
                    stack.append(ov)
        islands.append(comp)
    if len(islands) > 1:
        max_len = max(len(c) for c in islands)
        to_del = [v for c in islands if len(c) < min(200, max_len // 10) for v in c]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    non_manifold_after = sum(1 for e in bm.edges if not e.is_manifold)
    after_verts = len(bm.verts)
    bm.to_mesh(mesh_obj.data)
    bm.free()
    mesh_obj.data.update()
    bpy.ops.object.shade_smooth()

    verts = np.array([[v.co.x, v.co.y, v.co.z] for v in mesh_obj.data.vertices], dtype=np.float64)
    lm = detect_landmarks(verts, has_wings=has_wings)
    cy = lm["cy"]

    # Build Unified PIKU Armature
    arm_data = bpy.data.armatures.new(f"{asset_id}_Armature")
    arm_obj = bpy.data.objects.new(f"{asset_id}_Rig", arm_data)
    comp_col.objects.link(arm_obj)
    arm_obj.show_in_front = True
    arm_data.display_type = "OCTAHEDRAL"

    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False, deform=True, roll_axis=(0.0, -1.0, 0.0)):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = deform
        b.align_roll(Vector(roll_axis))
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    # Spine & Head
    add_bone("root",     (0.0, cy, 0.00),              (0.0, cy, 0.12),              deform=False)
    add_bone("pelvis",   (0.0, cy, lm["z_pelvis"]),    (0.0, cy, lm["z_spine1"]),    parent="root")
    add_bone("spine_01", (0.0, cy, lm["z_spine1"]),    (0.0, cy, lm["z_spine2"]),    parent="pelvis", connect=True)
    add_bone("spine_02", (0.0, cy, lm["z_spine2"]),    (0.0, cy, lm["z_neck"]),      parent="spine_01", connect=True)
    add_bone("neck",     (0.0, cy, lm["z_neck"]),      (0.0, cy, lm["z_head_base"]), parent="spine_02", connect=True)
    add_bone("head",     (0.0, cy, lm["z_head_base"]), (0.0, cy, lm["head_crown"]),  parent="neck", connect=True)

    # Arms (A-pose auto-fitted to species arm span)
    ax0 = 0.115
    ax1 = lm["arm_x_tip"]
    ay0 = cy - 0.01
    ay1 = lm["arm_y_tip"]
    az0 = lm["sh_z"]
    az1 = lm["arm_z_tip"]
    for side, s in (("L", 1.0), ("R", -1.0)):
        p_sh = (0.048 * s, ay0, az0 + 0.01)
        p_ua = (ax0 * s, ay0, az0)
        p_fa = ((ax0 + 0.45 * (ax1 - ax0)) * s, ay0 + 0.45 * (ay1 - ay0), az0 + 0.45 * (az1 - az0))
        p_ha = ((ax0 + 0.78 * (ax1 - ax0)) * s, ay0 + 0.78 * (ay1 - ay0), az0 + 0.78 * (az1 - az0))
        p_tp = (ax1 * s, ay1, az1)
        add_bone(f"shoulder_{side}",  p_sh, p_ua, parent="spine_02")
        add_bone(f"upper_arm_{side}", p_ua, p_fa, parent=f"shoulder_{side}", connect=True)
        add_bone(f"forearm_{side}",   p_fa, p_ha, parent=f"upper_arm_{side}", connect=True)
        add_bone(f"hand_{side}",      p_ha, p_tp, parent=f"forearm_{side}", connect=True)

    # Legs
    fx = lm["foot_x"]
    fy = lm["foot_y"]
    ffy = min(fy - 0.06, lm["foot_front_y"])
    knee_z = lm["z_pelvis"] * 0.56
    for side, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"thigh_{side}", (fx * 0.82 * s, cy, lm["z_pelvis"] + 0.02), (fx * 0.96 * s, fy, knee_z), parent="pelvis")
        add_bone(f"shin_{side}",  (fx * 0.96 * s, fy, knee_z),                (fx * s, fy, 0.048),          parent=f"thigh_{side}", connect=True)
        add_bone(f"foot_{side}",  (fx * s, fy, 0.048),                        (fx * s, ffy, 0.024),         parent=f"shin_{side}", connect=True, roll_axis=(0.0, 0.0, 1.0))

    # Tail (3-bone chain for long tails, 2-bone for medium/puff tails)
    ty0 = cy + 0.08
    ty_end = max(ty0 + 0.14, lm["tail_max_y"])
    tz0 = lm["tail_root_z"]
    tz_end = lm["tail_tip_z"]
    t_len = ty_end - ty0
    if t_len > 0.22:
        add_bone("tail_01", (0.0, ty0, tz0), (0.0, ty0 + t_len * 0.34, tz0 + (tz_end - tz0) * 0.34), parent="pelvis", roll_axis=(0.0, 0.0, 1.0))
        add_bone("tail_02", (0.0, ty0 + t_len * 0.34, tz0 + (tz_end - tz0) * 0.34), (0.0, ty0 + t_len * 0.68, tz0 + (tz_end - tz0) * 0.68), parent="tail_01", connect=True, roll_axis=(0.0, 0.0, 1.0))
        add_bone("tail_03", (0.0, ty0 + t_len * 0.68, tz0 + (tz_end - tz0) * 0.68), (0.0, ty_end, tz_end), parent="tail_02", connect=True, roll_axis=(0.0, 0.0, 1.0))
        tail_bones = ["tail_01", "tail_02", "tail_03"]
        tail_socket_bone = "tail_02"
    else:
        add_bone("tail_01", (0.0, ty0, tz0), (0.0, ty_end, tz_end), parent="pelvis", roll_axis=(0.0, 0.0, 1.0))
        tail_bones = ["tail_01"]
        tail_socket_bone = "tail_01"

    # Optional Wings
    wing_bones = []
    if lm["wing_info"]:
        wi = lm["wing_info"]
        for side, s in (("L", 1.0), ("R", -1.0)):
            r = (wi["root"][0] * s, wi["root"][1], wi["root"][2])
            m = (wi["mid"][0] * s, wi["mid"][1], wi["mid"][2])
            t = (wi["tip"][0] * s, wi["tip"][1], wi["tip"][2])
            add_bone(f"wing_01_{side}", r, m, parent="spine_02")
            add_bone(f"wing_02_{side}", m, t, parent=f"wing_01_{side}", connect=True)
            wing_bones.extend([f"wing_01_{side}", f"wing_02_{side}"])

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent with Automatic Bone Heat Weights
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Clean weights: repair any unweighted, isolate arms vs wings, keep head distortion-free
    vg_map = {vg.name: vg.index for vg in mesh_obj.vertex_groups}
    wing_vgs = {vg_map[n] for n in wing_bones if n in vg_map}
    arm_vgs = {vg_map[n] for n in ("shoulder_L", "upper_arm_L", "forearm_L", "hand_L",
                                   "shoulder_R", "upper_arm_R", "forearm_R", "hand_R") if n in vg_map}
    tail_vgs = {vg_map[n] for n in ("tail_01", "tail_02", "tail_03") if n in vg_map}
    leg_L_vgs = {vg_map[n] for n in ("thigh_L", "shin_L", "foot_L") if n in vg_map}
    leg_R_vgs = {vg_map[n] for n in ("thigh_R", "shin_R", "foot_R") if n in vg_map}
    head_vg = vg_map.get("head")

    unweighted = 0
    rigid_head_z = lm["z_head_base"] + 0.055
    arm_min_z = min(az0, az1) - 0.045
    arm_max_z = max(az0, az1) + 0.065
    for v in mesh_obj.data.vertices:
        if len(v.groups) == 0:
            unweighted += 1
            mesh_obj.vertex_groups["spine_01"].add([v.index], 1.0, "REPLACE")
            continue
        # Never let tail bones anchor/stiffen the front/side thighs, and never cross-bleed L/R legs!
        if tail_vgs and v.co.z < lm["z_pelvis"] + 0.04 and v.co.y < cy + 0.068:
            for g in list(v.groups):
                if g.group in tail_vgs:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
        if v.co.z < lm["z_pelvis"] + 0.03 and v.co.y < cy + 0.085:
            if v.co.x > 0.025 and leg_R_vgs:
                for g in list(v.groups):
                    if g.group in leg_R_vgs:
                        mesh_obj.vertex_groups[g.group].remove([v.index])
            elif v.co.x < -0.025 and leg_L_vgs:
                for g in list(v.groups):
                    if g.group in leg_L_vgs:
                        mesh_obj.vertex_groups[g.group].remove([v.index])
        # Never let arm bones pull on lower-body skirts, shorts, or legs below the arm underside
        if v.co.z < arm_min_z:
            for g in list(v.groups):
                if g.group in arm_vgs:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
        if wing_vgs:
            # Strip wing weights from front torso, arms, and lower body
            if v.co.y < cy + 0.05 or v.co.z < lm["z_spine2"] - 0.02:
                for g in list(v.groups):
                    if g.group in wing_vgs:
                        mesh_obj.vertex_groups[g.group].remove([v.index])
            # Strip arm weights from back/upper wings
            if (v.co.y > cy + 0.045 and abs(v.co.x) > 0.12 and v.co.z > lm["z_spine2"] + 0.02) or (v.co.z > arm_max_z - 0.015 and v.co.y > cy + 0.02):
                for g in list(v.groups):
                    if g.group in arm_vgs:
                        mesh_obj.vertex_groups[g.group].remove([v.index])
        # Rigid head lock - exclude outer upper wings behind neck so wings stay wing-driven
        is_wing_zone = bool(wing_vgs) and abs(v.co.x) > 0.165 and v.co.y > cy + 0.05 and v.co.z < lm["z_head_base"] + 0.19
        if v.co.z > rigid_head_z and head_vg is not None and not is_wing_zone:
            for g in list(v.groups):
                if g.group != head_vg:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
            mesh_obj.vertex_groups[head_vg].add([v.index], 1.0, "REPLACE")
        # Re-check if stripping emptied a vertex's weights
        if len(v.groups) == 0:
            fallback = "pelvis" if v.co.z < lm["z_spine1"] else "spine_01"
            mesh_obj.vertex_groups[fallback].add([v.index], 1.0, "REPLACE")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="BONE_DEFORM", lock_active=False)

    # 10 Standardized PIKU Wearable Attachment Sockets
    socket_specs = [
        ("socket_head",   "head",           (0.0, cy, lm["head_crown"] + 0.015)),
        ("socket_eyes",   "head",           (0.0, lm["face_front_y"] - 0.01, lm["z_head_base"] + (lm["head_crown"] - lm["z_head_base"]) * 0.45)),
        ("socket_neck",   "neck",           (0.0, cy, lm["z_neck"] + 0.02)),
        ("socket_chest",  "spine_02",       (0.0, lm["chest_front_y"] - 0.01, lm["z_spine2"] + 0.01)),
        ("socket_back",   "spine_02",       (0.0, lm["back_y"] + 0.01, lm["z_spine2"] + 0.01)),
        ("socket_hand_L", "hand_L",         (ax1 * 0.96, ay1, az1)),
        ("socket_hand_R", "hand_R",         (-ax1 * 0.96, ay1, az1)),
        ("socket_foot_L", "foot_L",         (fx, fy - 0.02, 0.025)),
        ("socket_foot_R", "foot_R",         (-fx, fy - 0.02, 0.025)),
        ("socket_tail",   tail_socket_bone, (0.0, 0.5 * (ty0 + ty_end), 0.5 * (tz0 + tz_end) + 0.02)),
    ]
    sockets = []
    for sname, bname, world_pos in socket_specs:
        emp = bpy.data.objects.new(sname, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.055
        comp_col.objects.link(emp)
        emp.parent = arm_obj
        emp.parent_type = "BONE"
        emp.parent_bone = bname
        emp.matrix_world = emp.matrix_world.Translation(Vector(world_pos))
        sockets.append(sname)

    # Build 5 Standardized Looping Actions
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def key_pose(frame, bone_dict):
        for bname, vals in bone_dict.items():
            if bname not in arm_obj.pose.bones:
                continue
            pb = arm_obj.pose.bones[bname]
            if "loc" in vals:
                pb.location = vals["loc"]
                pb.keyframe_insert("location", frame=frame)
            if "rot" in vals:
                pb.rotation_euler = tuple(math.radians(a) for a in vals["rot"])
                pb.keyframe_insert("rotation_euler", frame=frame)
            if "scale" in vals:
                pb.scale = vals["scale"]
                pb.keyframe_insert("scale", frame=frame)

    def make_action(name, frame_end, build_fn):
        reset_pose()
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        if not arm_obj.animation_data:
            arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        build_fn(frame_end)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end
        track.mute = True
        arm_obj.animation_data.action = None
        return act

    def anim_idle(end_f):
        for f in range(1, end_f + 1, 5):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            breath = math.sin(t)
            sway = math.sin(t)
            wag = math.sin(t * 2.0)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, 0.008 * breath), "rot": (0.0, 0.0, 2.0 * sway)},
                "spine_01":    {"rot": (-1.5 * breath, 0.0, 0.0)},
                "spine_02":    {"rot": (-2.0 * breath, 0.0, 0.0), "scale": (1.0 + 0.025*breath, 1.0, 1.0 + 0.025*breath)},
                "head":        {"rot": (-3.0 * breath, 5.0 * sway, 4.0 * math.sin(t + 0.5))},
                "upper_arm_L": {"rot": (0.0, 0.0, -4.0 + 4.0 * breath)},
                "upper_arm_R": {"rot": (0.0, 0.0,  4.0 - 4.0 * breath)},
                "wing_01_L":   {"rot": (0.0, 0.0,  8.0 * math.sin(t * 2.0))},
                "wing_01_R":   {"rot": (0.0, 0.0, -8.0 * math.sin(t * 2.0))},
                "tail_01":     {"rot": (2.0 * breath, 0.0, 14.0 * wag)},
                "tail_02":     {"rot": (0.0, 0.0, 16.0 * math.sin(t * 2.0 - 0.5))},
                "tail_03":     {"rot": (0.0, 0.0, 14.0 * math.sin(t * 2.0 - 1.0))},
            })

    def anim_walk(end_f):
        # Expressive, loose, fluid Pixar/Nintendo chibi walk cycle (every frame 1..end_f keyed seamlessly)
        for f in range(1, end_f + 1):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            s = math.sin(t)
            c = math.cos(t)
            s_elbow = math.sin(t - 0.55)
            s_wrist = math.sin(t - 1.05)
            passing = c * c
            passing_lag = math.cos(t - 0.35) ** 2
            pelvis_z = -0.016 + 0.036 * passing
            knee_L = 48.0 * (max(0.0, c) ** 0.85)
            knee_R = 48.0 * (max(0.0, -c) ** 0.85)
            foot_L = -16.0 * max(0.0, s) + 24.0 * max(0.0, -s) - 10.0 * max(0.0, c)
            foot_R = -16.0 * max(0.0, -s) + 24.0 * max(0.0, s) - 10.0 * max(0.0, -c)
            sh_L_fwd = -13.0 * s
            sh_R_fwd =  13.0 * s
            arm_L_fwd = -36.0 * s
            arm_R_fwd =  36.0 * s
            elbow_L = 22.0 + 24.0 * max(0.0, -s_elbow) - 10.0 * max(0.0, s_elbow)
            elbow_R = 22.0 + 24.0 * max(0.0,  s_elbow) - 10.0 * max(0.0, -s_elbow)
            wrist_L_x = -22.0 * s_wrist
            wrist_R_x =  22.0 * s_wrist
            wrist_L_z = -8.0 - 10.0 * s_wrist
            wrist_R_z =  8.0 - 10.0 * s_wrist
            key_pose(f, {
                "pelvis":      {"loc": (0.018 * s, 0.0, pelvis_z), "rot": (5.5 + 2.5 * passing, 6.5 * s, -9.5 * s)},
                "spine_01":    {"rot": (3.5 - 1.5 * passing, -4.5 * s,  7.5 * s)},
                "spine_02":    {"rot": (2.0, -2.5 * s,  5.0 * s)},
                "neck":        {"rot": (-2.0 - 2.0 * passing_lag, -1.0 * s, 1.5 * s)},
                "head":        {"rot": (-4.5 - 3.0 * passing_lag, -2.5 * s, 2.5 * s)},
                "thigh_L":     {"rot": ( 40.0 * s, 0.0,  4.0 + 3.0 * max(0.0, c))},
                "shin_L":      {"rot": (knee_L,    0.0,  0.0)},
                "foot_L":      {"rot": (foot_L,    0.0,  0.0)},
                "thigh_R":     {"rot": (-40.0 * s, 0.0, -4.0 - 3.0 * max(0.0, -c))},
                "shin_R":      {"rot": (knee_R,    0.0,  0.0)},
                "foot_R":      {"rot": (foot_R,    0.0,  0.0)},
                "shoulder_L":  {"rot": (sh_L_fwd,  0.0, -6.0 - 4.0 * s)},
                "upper_arm_L": {"rot": (arm_L_fwd, 0.0, -24.0 - 4.0 * abs(s))},
                "forearm_L":   {"rot": (elbow_L,   0.0, -8.0)},
                "hand_L":      {"rot": (wrist_L_x, 0.0, wrist_L_z)},
                "shoulder_R":  {"rot": (sh_R_fwd,  0.0,  6.0 - 4.0 * s)},
                "upper_arm_R": {"rot": (arm_R_fwd, 0.0,  24.0 + 4.0 * abs(s))},
                "forearm_R":   {"rot": (elbow_R,   0.0,  8.0)},
                "hand_R":      {"rot": (wrist_R_x, 0.0, wrist_R_z)},
                "wing_01_L":   {"rot": (0.0, 0.0,  11.0 * passing_lag)},
                "wing_01_R":   {"rot": (0.0, 0.0, -11.0 * passing_lag)},
                "tail_01":     {"rot": (5.0 * passing_lag, 0.0, -22.0 * s)},
                "tail_02":     {"rot": (0.0, 0.0, -20.0 * math.sin(t - 0.6))},
                "tail_03":     {"rot": (0.0, 0.0, -18.0 * math.sin(t - 1.2))},
            })

    def anim_happy(end_f):
        for f in range(1, end_f + 1, 3):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            hop = max(0.0, math.sin(t * 2.0))
            squash = min(0.0, math.sin(t * 2.0))
            wag = math.sin(t * 4.0)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, 0.115 * hop + 0.025 * squash), "rot": (-6.0 * hop, 0.0, 0.0)},
                "spine_01":    {"rot": (-7.0 * hop + 9.0 * (-squash), 0.0, 0.0)},
                "head":        {"rot": (-11.0 * hop, 0.0, 7.0 * math.sin(t))},
                "shoulder_L":  {"rot": (0.0, 0.0,  16.0 * hop)},
                "upper_arm_L": {"rot": (-15.0 * hop, 0.0,  58.0 * hop - 4.0)},
                "forearm_L":   {"rot": (0.0, 0.0,  20.0 * hop)},
                "shoulder_R":  {"rot": (0.0, 0.0, -16.0 * hop)},
                "upper_arm_R": {"rot": (15.0 * hop, 0.0, -58.0 * hop + 4.0)},
                "forearm_R":   {"rot": (0.0, 0.0, -20.0 * hop)},
                "thigh_L":     {"rot": (16.0 * hop + 12.0 * (-squash), 0.0, 0.0)},
                "shin_L":      {"rot": (-32.0 * hop - 16.0 * (-squash), 0.0, 0.0)},
                "thigh_R":     {"rot": (16.0 * hop + 12.0 * (-squash), 0.0, 0.0)},
                "shin_R":      {"rot": (-32.0 * hop - 16.0 * (-squash), 0.0, 0.0)},
                "wing_01_L":   {"rot": (0.0, 0.0,  32.0 * hop - 8.0 * (-squash))},
                "wing_01_R":   {"rot": (0.0, 0.0, -32.0 * hop + 8.0 * (-squash))},
                "tail_01":     {"rot": (10.0 * hop, 0.0, 22.0 * wag)},
                "tail_02":     {"rot": (0.0, 0.0, 20.0 * math.cos(t * 4.0))},
            })

    def anim_wave(end_f):
        for f in range(1, end_f + 1, 3):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            u = (f - 1) / (end_f - 1)
            if u < 0.22:
                env = math.sin((u / 0.22) * math.pi * 0.5)
            elif u > 0.78:
                env = math.sin(((1.0 - u) / 0.22) * math.pi * 0.5)
            else:
                env = 1.0
            wave_osc = math.sin(u * 6.0 * math.pi) * env
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, 0.014 * env), "rot": (0.0, -5.0 * env, -4.0 * env)},
                "spine_01":    {"rot": (-4.0 * env, 0.0, -6.0 * env)},
                "head":        {"rot": (-6.0 * env, 8.0 * env, 11.0 * env)},
                "shoulder_L":  {"rot": (0.0, 0.0,  18.0 * env)},
                "upper_arm_L": {"rot": (-18.0 * env, 0.0,  62.0 * env + 10.0 * wave_osc)},
                "forearm_L":   {"rot": (-12.0 * env, 0.0,  28.0 * env + 22.0 * wave_osc)},
                "hand_L":      {"rot": (0.0, 0.0,  16.0 * wave_osc)},
                "upper_arm_R": {"rot": (0.0, 0.0,  10.0 * env)},
                "wing_01_L":   {"rot": (0.0, 0.0,  14.0 * env)},
                "wing_01_R":   {"rot": (0.0, 0.0, -10.0 * env)},
                "tail_01":     {"rot": (0.0, 0.0,  18.0 * math.sin(t * 2.0))},
                "tail_02":     {"rot": (0.0, 0.0,  16.0 * math.cos(t * 2.0))},
            })

    def anim_sleep(end_f):
        for f in range(1, end_f + 1, 6):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            breath = math.sin(t)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, -0.055), "rot": (12.0, 0.0, 0.0)},
                "spine_01":    {"rot": (10.0 + 2.5 * breath, 0.0, 0.0)},
                "spine_02":    {"rot": (6.0 + 3.0 * breath, 0.0, 0.0), "scale": (1.0 + 0.035*breath, 1.0, 1.0 + 0.035*breath)},
                "head":        {"rot": (22.0 + 4.0 * breath, 0.0, 9.0)},
                "upper_arm_L": {"rot": (-12.0, 0.0, -16.0)},
                "upper_arm_R": {"rot": ( 12.0, 0.0,  16.0)},
                "thigh_L":     {"rot": (38.0, 0.0, 0.0)},
                "shin_L":      {"rot": (-40.0, 0.0, 0.0)},
                "thigh_R":     {"rot": (38.0, 0.0, 0.0)},
                "shin_R":      {"rot": (-40.0, 0.0, 0.0)},
                "wing_01_L":   {"rot": (0.0, 0.0, -18.0 + 2.5 * breath)},
                "wing_01_R":   {"rot": (0.0, 0.0,  18.0 - 2.5 * breath)},
                "tail_01":     {"rot": (-8.0, 0.0, 26.0)},
                "tail_02":     {"rot": (0.0, 0.0, 28.0)},
                "tail_03":     {"rot": (0.0, 0.0, 24.0)},
            })

    actions = [
        ("idle", 60, anim_idle),
        ("walk", 32, anim_walk),
        ("happy_bounce", 48, anim_happy),
        ("wave", 48, anim_wave),
        ("sleep", 90, anim_sleep),
    ]
    action_objs = {aname: make_action(aname, ef, fn) for aname, ef, fn in actions}
    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.file.pack_all()
    studio_col, cam = setup_studio_scene(scene, height_m=lm["H"])

    renders = {}
    def render_pose(label, action_name, frame, cam_loc):
        arm_obj.hide_render = True
        arm_obj.hide_viewport = False
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
        if action_name:
            arm_obj.animation_data.action = action_objs[action_name]
            scene.frame_set(frame)
        else:
            arm_obj.animation_data.action = None
            reset_pose()
        bpy.context.view_layer.update()
        set_camera(cam, cam_loc, Vector((0.0, 0.0, lm["H"] * 0.48)))
        out_p = os.path.join(prev_dir, f"{asset_id.lower()}_{label}.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        renders[label] = out_p

    cam_d = 2.05 * lm["H"]
    render_pose("rest_front",      None,           1,  (0.0, -cam_d, lm["H"] * 0.56))
    render_pose("pose_wave",       "wave",         22, (-0.55 * lm["H"], -cam_d * 0.98, lm["H"] * 0.58))
    render_pose("pose_happy_jump", "happy_bounce", 7,  (0.55 * lm["H"], -cam_d * 1.03, lm["H"] * 0.64))
    render_pose("pose_walk",       "walk",         9,  (1.20 * lm["H"], -cam_d * 0.82, lm["H"] * 0.54))

    # Restore rest pose & unmute NLA tracks for glTF export
    arm_obj.animation_data.action = None
    reset_pose()
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False
    arm_obj.hide_render = False

    bpy.ops.object.select_all(action="DESELECT")
    for obj in comp_col.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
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
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    # Re-import verification
    prev_objs = set(bpy.data.objects)
    prev_acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=glb_out)
    new_objs = [o for o in bpy.data.objects if o not in prev_objs]
    new_acts = sorted([a.name for a in bpy.data.actions if a not in prev_acts])
    verify_sockets = sorted([o.name for o in new_objs if o.type == "EMPTY" and "socket_" in o.name])
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        if a.name in new_acts and a.users == 0:
            bpy.data.actions.remove(a)

    tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)
    dims = (verts.max(axis=0) - verts.min(axis=0)).tolist()
    manifest = {
        "asset_id": asset_id,
        "asset_name": cfg["name"],
        "category": "COMPANION",
        "parent_egg": cfg["parent_egg"],
        "version": "V01",
        "blender_source": os.path.basename(blend_out),
        "runtime_export": os.path.basename(glb_out),
        "runtime_export_bytes": os.path.getsize(glb_out),
        "units": "meters",
        "dimensions_m": {"x": round(dims[0], 3), "y": round(dims[1], 3), "z": round(dims[2], 3)},
        "geometry": {
            "vertices_before_weld": before_verts,
            "vertices_after_weld": after_verts,
            "triangles": tris,
            "non_manifold_edges_after_weld": non_manifold_after,
            "unweighted_vertices_repaired": unweighted,
        },
        "rig": {
            "armature_name": arm_obj.name,
            "bone_count": len(arm_data.bones),
            "actions": [{"name": n, "frames": ef, "fps": 30, "loop": True} for n, ef, _ in actions],
        },
        "attachment_sockets": sockets,
        "reimport_verification": {
            "socket_count": len(verify_sockets),
            "action_count": len(new_acts),
        },
        "preview_renders": renders,
    }
    with open(manifest_out, "w") as f:
        json.dump(manifest, f, indent=2)
    return manifest
