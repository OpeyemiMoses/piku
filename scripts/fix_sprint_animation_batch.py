"""
Fix the `run` (Sprint) NLA animation across all 37 rigged PIKU companion & outfit .blend/.glb models!
Uses the 100% proven bone axes from `upgrade_all_walk_cycles.py`:
  - Forward athletic lean (+X pelvis/spine, -X neck/head looking ahead!)
  - Proper BACKWARD knee fold (+X shin during forward swing & push-off!)
  - Wide energetic sprint stride (+/-52 deg thigh, +64 deg knee fold, active toe push-off)
  - Dynamic bent-elbow opposite arm pumping (+/-48 deg arm, 36-62 deg elbow bend)
  - Juicy airborne flight phase on passing & wagging tail
"""
import glob
import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
SOURCES_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "sources")
EXPORTS_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
QC_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "sprint_qc")
os.makedirs(QC_DIR, exist_ok=True)


def fix_sprint_in_blend(blend_path, render_qc=False):
    asset_id = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if not arm or not arm.animation_data:
        return {"asset_id": asset_id, "skipped": "no_armature"}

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

    # Remove old `run` NLA track & action cleanly
    for tr in list(arm.animation_data.nla_tracks):
        if tr.name.lower() == "run":
            old_act = tr.strips[0].action if tr.strips else None
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            if old_act and old_act.users == 0:
                bpy.data.actions.remove(old_act, do_unlink=True)

    reset_pose()
    end_f = 20  # Snappy, fluid 20-frame sprint loop (frame 20 == frame 1)
    act = bpy.data.actions.new(name="run")
    act.use_fake_user = True
    arm.animation_data.action = act

    for f in range(1, end_f + 1):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        s_elbow = math.sin(t - 0.45)
        s_wrist = math.sin(t - 0.85)
        flight = c * c  # highest in mid-flight passing, lowest on foot-plant!
        flight_lag = math.cos(t - 0.30) ** 2

        # Energetic athletic bounce: dips on strike, springs aloft in flight!
        pelvis_z = -0.022 + 0.058 * flight

        # Proper BACKWARD knee fold (+X!): deep fold during forward drive + kickback
        knee_L = 62.0 * (max(0.0, c) ** 0.78) + 20.0 * max(0.0, -s)
        knee_R = 62.0 * (max(0.0, -c) ** 0.78) + 20.0 * max(0.0, s)

        # Active sprint foot push-off & forefoot strike
        foot_L = -18.0 * max(0.0, s) + 30.0 * max(0.0, -s) - 12.0 * max(0.0, c)
        foot_R = -18.0 * max(0.0, -s) + 30.0 * max(0.0, s) - 12.0 * max(0.0, -c)

        # Athletic pumping opposite arms (bent elbows driving forward & back!)
        sh_L_fwd = -18.0 * s
        sh_R_fwd = 18.0 * s
        arm_L_fwd = -48.0 * s
        arm_R_fwd = 48.0 * s
        elbow_L = 42.0 + 22.0 * max(0.0, -s_elbow) - 8.0 * max(0.0, s_elbow)
        elbow_R = 42.0 + 22.0 * max(0.0, s_elbow) - 8.0 * max(0.0, -s_elbow)
        wrist_L_x = -18.0 * s_wrist
        wrist_R_x = 18.0 * s_wrist

        key_pose(f, {
            # FORWARD athletic lean (+X pelvis & spine), head level & eager (-X)!
            "pelvis":      {"loc": (0.016 * s, 0.0, pelvis_z), "rot": (11.5 + 3.0 * flight, 8.0 * s, -11.0 * s)},
            "spine_01":    {"rot": (7.5 - 2.0 * flight, -6.0 * s, 9.0 * s)},
            "spine_02":    {"rot": (4.5, -3.5 * s, 6.0 * s)},
            "neck":        {"rot": (-6.5 - 2.0 * flight_lag, -1.5 * s, 2.0 * s)},
            "head":        {"rot": (-12.5 - 3.0 * flight_lag, -3.0 * s, 3.0 * s)},
            "thigh_L":     {"rot": (52.0 * s + 4.0, 0.0, 4.5 + 3.5 * max(0.0, c))},
            "shin_L":      {"rot": (knee_L, 0.0, 0.0)},
            "foot_L":      {"rot": (foot_L, 0.0, 0.0)},
            "thigh_R":     {"rot": (-52.0 * s + 4.0, 0.0, -4.5 - 3.5 * max(0.0, -c))},
            "shin_R":      {"rot": (knee_R, 0.0, 0.0)},
            "foot_R":      {"rot": (foot_R, 0.0, 0.0)},
            "shoulder_L":  {"rot": (sh_L_fwd, 0.0, -5.0 - 4.0 * s)},
            "upper_arm_L": {"rot": (arm_L_fwd, 0.0, -16.0 - 4.0 * abs(s))},
            "forearm_L":   {"rot": (elbow_L, 0.0, 8.0)},
            "hand_L":      {"rot": (wrist_L_x, 0.0, -10.0)},
            "shoulder_R":  {"rot": (sh_R_fwd, 0.0, 5.0 - 4.0 * s)},
            "upper_arm_R": {"rot": (arm_R_fwd, 0.0, 16.0 + 4.0 * abs(s))},
            "forearm_R":   {"rot": (elbow_R, 0.0, -8.0)},
            "hand_R":      {"rot": (wrist_R_x, 0.0, 10.0)},
            "wing_01_L":   {"rot": (0.0, 0.0, 18.0 * flight_lag)},
            "wing_01_R":   {"rot": (0.0, 0.0, -18.0 * flight_lag)},
            "tail_01":     {"rot": (12.0 + 6.0 * flight_lag, 0.0, -24.0 * s)},
            "tail_02":     {"rot": (6.0, 0.0, -22.0 * math.sin(t - 0.55))},
            "tail_03":     {"rot": (3.0, 0.0, -18.0 * math.sin(t - 1.05))},
        })
    set_eyes_open(1)
    set_eyes_open(end_f)

    track = arm.animation_data.nla_tracks.new()
    track.name = "run"
    strip = track.strips.new("run", 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = end_f
    track.mute = True
    arm.animation_data.action = None

    if render_qc:
        # Render 3/4 side view at peak stride (frame 6) to visually verify forward lean & backward knee bend!
        track.mute = False
        bpy.context.scene.frame_set(6)
        bpy.context.view_layer.update()
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.resolution_x = 512
        scene.render.resolution_y = 512
        cam = scene.camera
        if not cam:
            cd = bpy.data.cameras.new("QcCam")
            cam = bpy.data.objects.new("QcCam", cd)
            scene.collection.objects.link(cam)
            scene.camera = cam
        cam.location = Vector((1.65, -0.75, 0.62))
        cam.rotation_euler = (Vector((0.0, 0.0, 0.45)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        out_png = os.path.join(QC_DIR, f"qc_sprint_{asset_id.lower()}.png")
        scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        track.mute = True
        print(f"[QC SPRINT] {out_png}")

    bpy.ops.object.mode_set(mode="OBJECT")
    # Save .blend and export GLB (strictly excluding StudioGround!)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for o in bpy.data.objects:
        if o.parent == arm and "studioground" not in o.name.lower() and "studio_floor" not in o.name.lower():
            o.select_set(True)
            for ch in o.children_recursive:
                ch.select_set(True)
    glb_path = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_animations=True,
        export_nla_strips=True,
        export_force_sampling=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    return {"asset_id": asset_id, "kb": round(os.path.getsize(glb_path) / 1024, 1), "clips": len(arm.animation_data.nla_tracks)}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    blends = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_COMP_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_OUTFIT_*_V01.blend"))
    )
    if "--qc-only" in argv:
        target = next((b for b in blends if "EASTER_BUNNY_V01" in b), blends[0])
        print(fix_sprint_in_blend(target, render_qc=True))
        return
    print(f"=== Fixing Sprint (`run`) across {len(blends)} models ===")
    for idx, bp in enumerate(blends, 1):
        res = fix_sprint_in_blend(bp, render_qc=("EASTER_BUNNY_V01" in bp))
        print(f"[{idx}/{len(blends)}] {res}")
    print("=== DONE FIXING SPRINT ===")


if __name__ == "__main__":
    main()
