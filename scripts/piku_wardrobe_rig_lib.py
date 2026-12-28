import bpy
import json
import math
import os
import sys
import numpy as np
from mathutils import Vector, Matrix, Euler

sys.path.insert(0, os.path.dirname(__file__))
import piku_companion_rig_lib as rig_lib
import piku_face_and_actions_lib as face_lib

BASE_DIR = rig_lib.BASE_DIR


def measure_head_socket(pts):
    """Compute true geometric skull center (skull_cx, skull_cy) & crown depth immune to side tails."""
    H = float(pts[:, 2].max())
    z_neck = H * 0.50
    best_w = 1e9
    for z in np.linspace(H * 0.36, H * 0.62, 45):
        m = (np.abs(pts[:, 2] - z) < 0.015) & (pts[:, 1] < 0.25)
        if np.sum(m) >= 12:
            hw = float(np.percentile(np.abs(pts[m, 0]), 70))
            if hw < best_w:
                best_w = hw
                z_neck = float(z)

    z_band0 = z_neck + 0.14
    z_band1 = z_neck + 0.26
    hb = pts[(pts[:, 2] > z_band0) & (pts[:, 2] < z_band1)]
    if len(hb) < 30:
        hb = pts[pts[:, 2] > z_neck + 0.10]

    x_lo, x_hi = float(np.percentile(hb[:, 0], 2)), float(np.percentile(hb[:, 0], 98))
    y_lo, y_hi = float(np.percentile(hb[:, 1], 2)), float(np.percentile(hb[:, 1], 98))
    skull_cx = 0.5 * (x_lo + x_hi)
    skull_cy = 0.5 * (y_lo + y_hi)
    skull_w = x_hi - x_lo
    skull_d = y_hi - y_lo

    dome_m = (
        (pts[:, 2] > z_band0 + 0.06)
        & (np.abs(pts[:, 0] - skull_cx) < 0.028)
        & (pts[:, 1] >= skull_cy - skull_d * 0.32)
        & (pts[:, 1] <= skull_cy + skull_d * 0.16)
    )
    skull_top_z = float(np.percentile(pts[dome_m, 2], 94)) if np.any(dome_m) else H * 0.85
    fit_z = skull_top_z - 0.095
    sock_scale = max(0.95, min(1.16, (0.5 * (skull_w + skull_d)) / 0.345))
    return Vector((skull_cx, skull_cy, fit_z)), -8.0, sock_scale


def fix_sockets_and_reexport(asset_id, render_360=False):
    """Apply clean Identity matrix_parent_inverse to all 10 bone-parented sockets, re-export GLB & .blend."""
    comp_col = bpy.data.collections.get(asset_id)
    arm = next(o for o in comp_col.objects if o.type == "ARMATURE")
    mesh_obj = next(o for o in comp_col.objects if o.type == "MESH")

    # Reset pose & mute NLA tracks so world transforms are pure rest-pose
    if arm.animation_data:
        arm.animation_data.action = None
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()

    pts = np.array([mesh_obj.matrix_world @ v.co for v in mesh_obj.data.vertices])
    head_pos, pitch, sc = measure_head_socket(pts)

    for obj in comp_col.objects:
        if obj.type == "EMPTY" and obj.name.startswith("socket_") and obj.parent_type == "BONE":
            if obj.name == "socket_head":
                desired_world = (
                    Matrix.Translation(head_pos)
                    @ Euler((math.radians(pitch), 0.0, 0.0), "XYZ").to_matrix().to_4x4()
                    @ Matrix.Diagonal((sc, sc, sc, 1.0))
                )
            else:
                desired_world = Matrix.Translation(obj.matrix_world.translation.copy())
            bone = arm.data.bones[obj.parent_bone]
            bone_tail_mat = Matrix.Translation(bone.tail_local) @ bone.matrix_local.to_3x3().to_4x4()
            parent_world = arm.matrix_world @ bone_tail_mat
            obj.matrix_parent_inverse = Matrix.Identity(4)
            obj.matrix_basis = parent_world.inverted() @ desired_world
    bpy.context.view_layer.update()

    extra_renders = {}
    if render_360:
        scene = bpy.context.scene
        cam = scene.camera
        H = float(pts[:, 2].max())
        cam_d = 2.05 * H
        arm.hide_render = True
        prev_dir = os.path.join(BASE_DIR, "previews", asset_id.lower())
        for label, cam_loc in (
            ("rest_side", (cam_d, -0.15 * H, H * 0.54)),
            ("rest_back", (0.0, cam_d, H * 0.56)),
        ):
            rig_lib.set_camera(cam, cam_loc, Vector((0.0, 0.0, H * 0.48)))
            out_p = os.path.join(prev_dir, f"{asset_id.lower()}_{label}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            extra_renders[label] = out_p
        arm.hide_render = False

    # Unmute NLA tracks for glTF export
    if arm.animation_data:
        for tr in arm.animation_data.nla_tracks:
            tr.mute = False

    blend_out = os.path.join(BASE_DIR, "sources", f"{asset_id}.blend")
    glb_out = os.path.join(BASE_DIR, "exports", f"{asset_id}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    for obj in comp_col.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = arm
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
    return extra_renders, os.path.getsize(glb_out)


def rig_wardrobe_variant(species_slug, theme_slug, state_slug, raw_glb_path, render_360=False):
    base_cfg = rig_lib.COMPANION_REGISTRY[species_slug]
    asset_id = f"PIKU_OUTFIT_{species_slug.upper()}_{theme_slug.upper()}_{state_slug.upper()}_V01"
    tmp_slug = f"outfit_{species_slug}_{theme_slug}_{state_slug}"

    rig_lib.COMPANION_REGISTRY[tmp_slug] = {
        "asset_id": asset_id,
        "name": f"{base_cfg['name']} — {theme_slug.replace('_', ' ').title()} ({state_slug.replace('_', ' ').title()})",
        "parent_egg": base_cfg["parent_egg"],
        "has_wings": base_cfg["has_wings"],
        "target_body_height": base_cfg["target_body_height"],
    }
    try:
        manifest = rig_lib.rig_companion(tmp_slug, raw_glb_path)
        extra_renders, final_bytes = fix_sockets_and_reexport(asset_id, render_360=render_360)
        # Automatically attach flush facial eyelids (closing eyes on sleep + idle blinking) & eat animation!
        face_res = face_lib.upgrade_companion_blend(asset_id, render_qc=False)
        manifest["category"] = "COMPANION_OUTFIT"
        manifest["species"] = species_slug
        manifest["theme"] = theme_slug
        manifest["state"] = state_slug
        manifest["parent_companion"] = base_cfg["asset_id"]
        manifest["runtime_export_bytes"] = os.path.getsize(os.path.join(BASE_DIR, "exports", f"{asset_id}.glb"))
        manifest["facial_rig"] = {"eyelid_bones": ["eyelid_L", "eyelid_R"], "blinking_idle": True, "closed_eyes_sleep": True}
        manifest["preview_renders"].update(extra_renders)
        manifest_out = os.path.join(BASE_DIR, "manifests", f"{asset_id}.json")
        with open(manifest_out, "w") as f:
            json.dump(manifest, f, indent=2)
        return manifest
    finally:
        rig_lib.COMPANION_REGISTRY.pop(tmp_slug, None)
