"""
Upgrade the `walk` NLA animation across all rigged PIKU companion & outfit .blend/.glb files:
- Fixes inverted knee bend (shin +rot_x bends backward during swing phase)
- Fixes unison arm flapping -> true opposite arm-to-leg counter-swing (+rot_x forward on both L & R)
- Fixes inverted pelvis contact/passing height rhythm (lowest at contact, highest at passing)
- Keeps eyelids open cleanly across walk frames
- Saves .blend and re-exports WebP-88 .glb to both exports/ and apps/web/public/models/
"""
import glob
import math
import os
import shutil
import sys
import bpy
from mathutils import Vector

REPO = "/Users/user/.gemini/antigravity/scratch/piku"
SOURCES_DIR = os.path.join(REPO, "assets/blender/sources")
EXPORTS_DIR = os.path.join(REPO, "assets/blender/exports")
PUBLIC_DIR = os.path.join(REPO, "apps/web/public/models")
PREVIEWS_DIR = os.path.join(REPO, "assets/blender/renders/previews")


def upgrade_walk_in_blend(blend_path, render_qc=False):
    asset_id = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if not arm or not arm.animation_data:
        return {"asset_id": asset_id, "skipped": "no_armature"}

    comp_col = arm.users_collection[0] if arm.users_collection else bpy.context.scene.collection

    # 1. Clean leg weight isolation so tail_01 never anchors/stiffens the thighs,
    #    and left/right legs never bleed across each other!
    main_mesh = max((o for o in comp_col.objects if o.type == "MESH" and "Lid" not in o.name and "Eyelid" not in o.name), key=lambda o: len(o.data.vertices), default=None)
    if main_mesh is not None and main_mesh.vertex_groups:
        vg_map = {vg.name: vg.index for vg in main_mesh.vertex_groups}
        tail_vgs = {vg_map[n] for n in ("tail_01", "tail_02", "tail_03") if n in vg_map}
        leg_L_vgs = {vg_map[n] for n in ("thigh_L", "shin_L", "foot_L") if n in vg_map}
        leg_R_vgs = {vg_map[n] for n in ("thigh_R", "shin_R", "foot_R") if n in vg_map}
        pelvis_b = arm.data.bones.get("pelvis")
        cy = pelvis_b.head_local.y if pelvis_b else 0.0
        z_pelvis = pelvis_b.head_local.z if pelvis_b else 0.22
        mw = main_mesh.matrix_world
        changed_weights = False
        for v in main_mesh.data.vertices:
            w = mw @ v.co
            # Smoothly feather tail bone bleed off front/side thigh vertices (strictly in front of the tail!)
            if tail_vgs and w.z < z_pelvis + 0.04 and w.y < cy + 0.080:
                keep_tail = max(0.0, min(1.0, (w.y - (cy + 0.035)) / 0.045))
                for g in list(v.groups):
                    if g.group in tail_vgs:
                        new_w = g.weight * keep_tail
                        if new_w < 0.01:
                            main_mesh.vertex_groups[g.group].remove([v.index])
                        else:
                            main_mesh.vertex_groups[g.group].add([v.index], new_w, "REPLACE")
                        changed_weights = True
            # Only repair rear tail vertices if they accidentally lost tail_01 to legs (never touch tail_02/tail_03!)
            if tail_vgs and "tail_01" in main_mesh.vertex_groups and w.y > cy + 0.095 and w.y < cy + 0.16 and abs(w.x) < 0.095 and w.z < z_pelvis + 0.07:
                has_distal_tail = any(g.group in tail_vgs and g.group != vg_map.get("tail_01") for g in v.groups)
                has_leg = any(g.group in leg_L_vgs or g.group in leg_R_vgs for g in v.groups)
                if has_leg and not has_distal_tail:
                    for g in list(v.groups):
                        if g.group in leg_L_vgs or g.group in leg_R_vgs:
                            main_mesh.vertex_groups[g.group].remove([v.index])
                    main_mesh.vertex_groups["tail_01"].add([v.index], 0.85, "REPLACE")
                    if "pelvis" in main_mesh.vertex_groups:
                        main_mesh.vertex_groups["pelvis"].add([v.index], 0.15, "REPLACE")
                    changed_weights = True
            if w.z < z_pelvis + 0.03 and w.y < cy + 0.085:
                if w.x > 0.025 and leg_R_vgs:
                    for g in list(v.groups):
                        if g.group in leg_R_vgs:
                            main_mesh.vertex_groups[g.group].remove([v.index])
                            changed_weights = True
                elif w.x < -0.025 and leg_L_vgs:
                    for g in list(v.groups):
                        if g.group in leg_L_vgs:
                            main_mesh.vertex_groups[g.group].remove([v.index])
                            changed_weights = True
            if len(v.groups) == 0:
                fb = "thigh_L" if (w.z < z_pelvis and w.x >= 0) else ("thigh_R" if w.z < z_pelvis else "pelvis")
                if fb in main_mesh.vertex_groups:
                    main_mesh.vertex_groups[fb].add([v.index], 1.0, "REPLACE")
                    changed_weights = True
        if changed_weights:
            bpy.ops.object.select_all(action="DESELECT")
            main_mesh.select_set(True)
            bpy.context.view_layer.objects.active = main_mesh
            bpy.ops.object.vertex_group_normalize_all(group_select_mode="BONE_DEFORM", lock_active=False)

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")

    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def key_pose(frame, pose_dict):
        for bname, vals in pose_dict.items():
            pb = arm.pose.bones.get(bname)
            if not pb:
                continue
            if "loc" in vals:
                pb.location = vals["loc"]
                pb.keyframe_insert("location", frame=frame)
            if "rot" in vals:
                rx, ry, rz = vals["rot"]
                pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
                pb.keyframe_insert("rotation_euler", frame=frame)
            if "scale" in vals:
                pb.scale = vals["scale"]
                pb.keyframe_insert("scale", frame=frame)

    def set_eyes_open(frame):
        for bname in ("eyelid_L", "eyelid_R"):
            pb = arm.pose.bones.get(bname)
            if not pb:
                continue
            pb.location = (0.0, 0.015, 0.0)
            pb.scale = (0.01, 0.01, 0.01)
            pb.keyframe_insert("location", frame=frame)
            pb.keyframe_insert("scale", frame=frame)

    # Remove old walk NLA track & action cleanly
    for tr in list(arm.animation_data.nla_tracks):
        if tr.name.lower() == "walk":
            old_act = tr.strips[0].action if tr.strips else None
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            if old_act and old_act.users == 0:
                bpy.data.actions.remove(old_act, do_unlink=True)

    reset_pose()
    end_f = 32
    act = bpy.data.actions.new(name="walk")
    act.use_fake_user = True
    arm.animation_data.action = act

    # Key EVERY single frame 1..32 so frame 32 == frame 1 (zero loop hitch!)
    # Expressive, loose, fluid Pixar/Nintendo chibi walk cycle:
    # - Big clean chibi leg stride (+/-40 deg thigh, 48 deg knee lift, active heel-strike/toe-off)
    # - Multi-joint loose arm swing: shoulder + upper_arm + lagged elbow bend + lagged soft wrist flick
    # - Juicy pelvis dip/rise, hip twist/roll, spine counter-twist, and soft overlapping head/tail!
    for f in range(1, end_f + 1):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        s_elbow = math.sin(t - 0.55)
        s_wrist = math.sin(t - 1.05)
        passing = c * c
        passing_lag = math.cos(t - 0.35) ** 2

        # True weight-bearing bounce: dips at wide contact (|s|=1), springs up on passing (|c|=1)
        pelvis_z = -0.016 + 0.036 * passing

        # Crisp knee lift ONLY on the forward swing leg (c > 0 => L swinging forward; c < 0 => R swinging forward)
        knee_L = 48.0 * (max(0.0, c) ** 0.85)
        knee_R = 48.0 * (max(0.0, -c) ** 0.85)

        # Active foot roll: toe-up on heel strike, toe-down push-off behind hip
        foot_L = -16.0 * max(0.0, s) + 24.0 * max(0.0, -s) - 10.0 * max(0.0, c)
        foot_R = -16.0 * max(0.0, -s) + 24.0 * max(0.0, s) - 10.0 * max(0.0, -c)

        # Multi-joint loose opposite arms (L leg forward at s=+1 => R arm forward, L arm back)
        sh_L_fwd = -13.0 * s
        sh_R_fwd =  13.0 * s
        arm_L_fwd = -36.0 * s
        arm_R_fwd =  36.0 * s
        # Dynamic elbow bend: bends cleanly forward on forward swing, straightens loosely on backswing
        elbow_L = 22.0 + 24.0 * max(0.0, -s_elbow) - 10.0 * max(0.0, s_elbow)
        elbow_R = 22.0 + 24.0 * max(0.0,  s_elbow) - 10.0 * max(0.0, -s_elbow)
        # Soft lagged wrist follow-through so hands feel plush and alive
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
            "shoulder_L":  {"rot": (sh_L_fwd,  0.0, -5.0 - 3.5 * s)},
            "upper_arm_L": {"rot": (arm_L_fwd, 0.0, -20.0 - 3.0 * abs(s))},
            "forearm_L":   {"rot": (elbow_L,   0.0,  6.0)},
            "hand_L":      {"rot": (wrist_L_x, 0.0, wrist_L_z)},
            "shoulder_R":  {"rot": (sh_R_fwd,  0.0,  5.0 - 3.5 * s)},
            "upper_arm_R": {"rot": (arm_R_fwd, 0.0,  20.0 + 3.0 * abs(s))},
            "forearm_R":   {"rot": (elbow_R,   0.0, -6.0)},
            "hand_R":      {"rot": (wrist_R_x, 0.0, wrist_R_z)},
            "wing_01_L":   {"rot": (0.0, 0.0,  11.0 * passing_lag)},
            "wing_01_R":   {"rot": (0.0, 0.0, -11.0 * passing_lag)},
            "tail_01":     {"rot": (5.0 * passing_lag, 0.0, -22.0 * s)},
            "tail_02":     {"rot": (0.0, 0.0, -20.0 * math.sin(t - 0.6))},
            "tail_03":     {"rot": (0.0, 0.0, -18.0 * math.sin(t - 1.2))},
        })
    set_eyes_open(1)
    set_eyes_open(end_f)

    track = arm.animation_data.nla_tracks.new()
    track.name = "walk"
    strip = track.strips.new("walk", 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = end_f
    track.mute = True
    arm.animation_data.action = None

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")

    qc_paths = []
    if render_qc:
        scene = bpy.context.scene
        cam = scene.camera
        arm.hide_render = True
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True
        arm.animation_data.action = act
        for lbl, fr in (("walk_contact", 9), ("walk_passing", 17), ("walk_contact_r", 25)):
            scene.frame_set(fr)
            bpy.context.view_layer.update()
            cam_loc = Vector((1.52, -1.18, 0.64))
            cam.location = cam_loc
            cam.rotation_euler = (Vector((0.0, 0.0, 0.44)) - cam_loc).to_track_quat("-Z", "Y").to_euler()
            out_p = os.path.join(PREVIEWS_DIR, f"{asset_id.lower()}_{lbl}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            qc_paths.append(out_p)
        arm.hide_render = False
        arm.animation_data.action = None
        reset_pose()

    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    bpy.context.view_layer.update()

    glb_p = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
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
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    pub_p = os.path.join(PUBLIC_DIR, f"{asset_id}.glb")
    if os.path.realpath(glb_p) != os.path.realpath(pub_p):
        shutil.copy2(glb_p, pub_p)
    return {"asset_id": asset_id, "qc": qc_paths, "kb": round(os.path.getsize(glb_p) / 1024, 1)}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only_qc = "--qc-only" in args
    blends = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_COMP_*.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_OUTFIT_*.blend"))
    )
    if only_qc:
        blends = [os.path.join(SOURCES_DIR, "PIKU_COMP_EASTER_BUNNY_V01.blend")]

    print(f"Upgrading walk cycle across {len(blends)} companion/outfit assets...")
    for idx, bp in enumerate(blends):
        res = upgrade_walk_in_blend(bp, render_qc=only_qc)
        print(f"  [{idx+1}/{len(blends)}] {res}")


if __name__ == "__main__":
    main()
