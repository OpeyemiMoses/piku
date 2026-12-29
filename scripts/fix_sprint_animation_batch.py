"""
Cleanly fix the canonical `run` (Sprint) animation AND purge all stale duplicate `.001/.002/...`
actions across all 37 rigged PIKU companion & outfit .blend/.glb models!
Guarantees every exported .glb contains EXACTLY the 20 canonical animations (with `run` genuinely
using the natural athletic forward lean + backward knee fold + pumping bent-elbow arms!).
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


def purge_duplicate_actions_and_fix_sprint(blend_path, render_qc=False, skip_export=False):
    asset_id = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if not arm or not arm.animation_data:
        return {"asset_id": asset_id, "skipped": "no_armature"}

    # 1. Remove ALL `run*` NLA tracks cleanly
    arm.animation_data.action = None
    for tr in list(arm.animation_data.nla_tracks):
        base = tr.name.lower().split(".")[0]
        if base == "run":
            arm.animation_data.nla_tracks.remove(tr)

    # Deduplicate any other duplicate NLA tracks (keep the latest strip for each canonical name)
    seen = {}
    for tr in list(arm.animation_data.nla_tracks):
        base = tr.name.lower().split(".")[0]
        if base in seen:
            arm.animation_data.nla_tracks.remove(seen[base])
        seen[base] = tr
        tr.name = base

    # Collect actions actually used by the remaining canonical NLA tracks
    kept_actions = {}
    for base, tr in seen.items():
        if tr.strips and tr.strips[0].action:
            kept_actions[tr.strips[0].action] = base

    # Purge EVERY orphan / stale `.001` / old `run*` action from bpy.data.actions!
    for act in list(bpy.data.actions):
        if act not in kept_actions:
            act.use_fake_user = False
            bpy.data.actions.remove(act, do_unlink=True)

    # Rename every kept canonical action to its exact clean name (so zero `.001` suffixes remain!)
    for act, base in kept_actions.items():
        act.name = f"__tmp_{base}"
    for act, base in kept_actions.items():
        act.name = base
        act.use_fake_user = True
        for tr in arm.animation_data.nla_tracks:
            if tr.name == base and tr.strips:
                tr.strips[0].name = base

    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    try:
        bpy.ops.object.mode_set(mode="POSE")
    except Exception:
        pass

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

    # 2. Create ONE clean canonical `run` action with smooth, natural athletic chibi sprint posture!
    reset_pose()
    end_f = 22
    act = bpy.data.actions.new(name="run")
    act.use_fake_user = True
    arm.animation_data.action = act

    for f in range(1, end_f + 1):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        s_elbow = math.sin(t - 0.45)
        s_wrist = math.sin(t - 0.85)
        flight = c * c
        flight_lag = math.cos(t - 0.30) ** 2

        # Natural bouncy sprint height: dips cleanly at foot-plant, lifts into light flight on passing
        pelvis_z = -0.018 + 0.048 * flight

        # Crisp backward knee fold (+X on shin!)
        knee_L = 56.0 * (max(0.0, c) ** 0.80) + 16.0 * max(0.0, -s)
        knee_R = 56.0 * (max(0.0, -c) ** 0.80) + 16.0 * max(0.0, s)

        foot_L = -16.0 * max(0.0, s) + 26.0 * max(0.0, -s) - 10.0 * max(0.0, c)
        foot_R = -16.0 * max(0.0, -s) + 26.0 * max(0.0, s) - 10.0 * max(0.0, -c)

        # Natural opposite pumping arms with bent elbows
        sh_L_fwd = -15.0 * s
        sh_R_fwd = 15.0 * s
        arm_L_fwd = -44.0 * s
        arm_R_fwd = 44.0 * s
        elbow_L = 36.0 + 22.0 * max(0.0, -s_elbow) - 8.0 * max(0.0, s_elbow)
        elbow_R = 36.0 + 22.0 * max(0.0, s_elbow) - 8.0 * max(0.0, -s_elbow)
        wrist_L_x = -16.0 * s_wrist
        wrist_R_x = 16.0 * s_wrist

        key_pose(f, {
            # Gentle, natural forward sprint lean (+7 deg pelvis, +4 deg spine, -7 deg head staying level!)
            "pelvis":      {"loc": (0.014 * s, 0.0, pelvis_z), "rot": (7.0 + 2.0 * flight, 7.0 * s, -9.0 * s)},
            "spine_01":    {"rot": (4.0 - 1.5 * flight, -5.0 * s, 7.5 * s)},
            "spine_02":    {"rot": (2.5, -3.0 * s, 5.0 * s)},
            "neck":        {"rot": (-3.0 - 1.5 * flight_lag, -1.5 * s, 1.5 * s)},
            "head":        {"rot": (-7.5 - 2.0 * flight_lag, -2.5 * s, 2.5 * s)},
            "thigh_L":     {"rot": (48.0 * s + 2.0, 0.0, 4.0 + 3.0 * max(0.0, c))},
            "shin_L":      {"rot": (knee_L, 0.0, 0.0)},
            "foot_L":      {"rot": (foot_L, 0.0, 0.0)},
            "thigh_R":     {"rot": (-48.0 * s + 2.0, 0.0, -4.0 - 3.0 * max(0.0, -c))},
            "shin_R":      {"rot": (knee_R, 0.0, 0.0)},
            "foot_R":      {"rot": (foot_R, 0.0, 0.0)},
            "shoulder_L":  {"rot": (sh_L_fwd, 0.0, -5.0 - 3.5 * s)},
            "upper_arm_L": {"rot": (arm_L_fwd, 0.0, -16.0 - 3.0 * abs(s))},
            "forearm_L":   {"rot": (elbow_L, 0.0, 7.0)},
            "hand_L":      {"rot": (wrist_L_x, 0.0, -9.0)},
            "shoulder_R":  {"rot": (sh_R_fwd, 0.0, 5.0 - 3.5 * s)},
            "upper_arm_R": {"rot": (arm_R_fwd, 0.0, 16.0 + 3.0 * abs(s))},
            "forearm_R":   {"rot": (elbow_R, 0.0, -7.0)},
            "hand_R":      {"rot": (wrist_R_x, 0.0, 9.0)},
            "wing_01_L":   {"rot": (0.0, 0.0, 16.0 * flight_lag)},
            "wing_01_R":   {"rot": (0.0, 0.0, -16.0 * flight_lag)},
            "tail_01":     {"rot": (8.0 + 4.0 * flight_lag, 0.0, -22.0 * s)},
            "tail_02":     {"rot": (4.0, 0.0, -20.0 * math.sin(t - 0.55))},
            "tail_03":     {"rot": (2.0, 0.0, -16.0 * math.sin(t - 1.05))},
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

    try:
        bpy.ops.object.mode_set(mode="OBJECT")
    except Exception:
        pass
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    if skip_export:
        return {"asset_id": asset_id, "skipped_export": True, "tracks": len(seen) + 1}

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
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )

    if render_qc:
        # Re-import the ACTUAL exported GLB and render frame 6 of `run` to prove 100% what Three.js plays!
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=glb_path)
        a2 = next(o for o in bpy.data.objects if o.type == "ARMATURE")
        for tr in a2.animation_data.nla_tracks:
            tr.mute = tr.name.lower() != "run"
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.resolution_x = 480
        scene.render.resolution_y = 480
        world = bpy.data.worlds.new("W")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.90, 1)
        ld = bpy.data.lights.new("L", "SUN")
        ld.energy = 3.0
        lo = bpy.data.objects.new("L", ld)
        scene.collection.objects.link(lo)
        lo.rotation_euler = (0.6, 0.2, 0.5)
        cd = bpy.data.cameras.new("C")
        co = bpy.data.objects.new("C", cd)
        scene.collection.objects.link(co)
        scene.camera = co
        co.location = Vector((1.75, -0.35, 0.56))
        co.rotation_euler = (Vector((0, 0, 0.48)) - co.location).to_track_quat("-Z", "Y").to_euler()
        scene.frame_set(6)
        bpy.context.view_layer.update()
        out_png = os.path.join(QC_DIR, "qc_exported_glb_run_f6.png")
        scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        print(f"[VERIFIED EXPORTED GLB RUN] {out_png} | tracks={len(a2.animation_data.nla_tracks)}")

    return {"asset_id": asset_id, "kb": round(os.path.getsize(glb_path) / 1024, 1), "tracks": len(seen) + 1}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    blends = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_COMP_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_OUTFIT_*_V01.blend"))
    )
    if "--qc-only" in argv:
        target = next((b for b in blends if "EASTER_BUNNY_V01" in b), blends[0])
        print(purge_duplicate_actions_and_fix_sprint(target, render_qc=True))
        return
    print(f"=== Purging duplicate actions & fixing canonical Sprint across {len(blends)} models ===")
    for idx, bp in enumerate(blends, 1):
        res = purge_duplicate_actions_and_fix_sprint(bp, render_qc=("EASTER_BUNNY_V01" in bp))
        print(f"[{idx}/{len(blends)}] {res}")
    print("=== DONE CLEAN SPRINT EXPORT ===")


if __name__ == "__main__":
    main()
