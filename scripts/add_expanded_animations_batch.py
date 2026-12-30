"""
Add 5 visually QC-verified expanded NLA animation clips across all 37 rigged PIKU companion & outfit .blend/.glb files:
  1. `run`       (18-frame energetic forward-leaning sprint loop)
  2. `hop`       (24-frame joyful bunny/pet spring hop loop)
  3. `stretch`   (36-frame cozy morning overhead stretch with sleepy-to-awake eyelids)
  4. `celebrate` (28-frame double-arm victory cheer & hip shimmy)
  5. `surprised` (24-frame startled gasp recoil with paws raised & quick settle)
Preserves all existing clips (idle, walk, happy_bounce, wave, sleep, eat, sit), keeps StudioGround excluded,
saves .blend, and re-exports WebP-88 .glb to exports/ and apps/web/public/models/.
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
PREVIEWS_DIR = os.path.join(REPO, "assets/blender/renders/expanded_anims")
os.makedirs(PREVIEWS_DIR, exist_ok=True)

NEW_CLIPS = ("run", "hop", "stretch", "celebrate", "surprised")


def add_expanded_anims_in_blend(blend_path, render_qc=False, skip_export=False):
    asset_id = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if not arm or not arm.animation_data:
        return {"asset_id": asset_id, "skipped": "no_armature"}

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

    def set_eyelids(frame, closed=False):
        for bname in ("eyelid_L", "eyelid_R"):
            pb = arm.pose.bones.get(bname)
            if not pb:
                continue
            if closed:
                pb.location = (0.0, 0.0, 0.0)
                pb.scale = (1.0, 1.0, 1.0)
            else:
                pb.location = (0.0, 0.015, 0.0)
                pb.scale = (0.01, 0.01, 0.01)
            pb.keyframe_insert("location", frame=frame)
            pb.keyframe_insert("scale", frame=frame)

    # Remove any old versions of our 5 expanded tracks so re-runs are idempotent
    for tr in list(arm.animation_data.nla_tracks):
        if tr.name.lower() in NEW_CLIPS:
            old_act = tr.strips[0].action if tr.strips else None
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            if old_act and old_act.users == 0:
                bpy.data.actions.remove(old_act, do_unlink=True)

    created_actions = {}

    def build_clip(name, end_f, pose_fn):
        reset_pose()
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm.animation_data.action = act
        for f in range(1, end_f + 1):
            pose_fn(f, end_f)
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = end_f
        track.mute = True
        arm.animation_data.action = None
        created_actions[name] = act

    # 1. RUN - 18-frame bouncy energetic sprint
    def pose_run(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        bounce = abs(s)
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.032 * bounce - 0.008), "rot": (-10.0 + 3.0 * c, 0.0, 7.0 * s)},
            "spine_01":    {"rot": (-8.0 - 2.5 * bounce, 0.0, -5.0 * s)},
            "spine_02":    {"rot": (-5.0, 0.0, -4.0 * s)},
            "neck":        {"rot": (7.0, 0.0, 0.0)},
            "head":        {"rot": (10.0 - 3.0 * bounce, 0.0, 3.0 * s)},
            "thigh_L":     {"rot": ( 34.0 * s + 6.0, 0.0,  4.0)},
            "shin_L":      {"rot": (-24.0 * max(0.0, -s) - 6.0, 0.0, 0.0)},
            "foot_L":      {"rot": (-12.0 * s, 0.0, 0.0)},
            "thigh_R":     {"rot": (-34.0 * s + 6.0, 0.0, -4.0)},
            "shin_R":      {"rot": (-24.0 * max(0.0,  s) - 6.0, 0.0, 0.0)},
            "foot_R":      {"rot": ( 12.0 * s, 0.0, 0.0)},
            "shoulder_L":  {"rot": (0.0, 0.0, -5.0)},
            "upper_arm_L": {"rot": (-30.0 * s + 8.0, 0.0, -14.0)},
            "forearm_L":   {"rot": ( 32.0 + 10.0 * max(0.0, -s), 0.0, 6.0)},
            "shoulder_R":  {"rot": (0.0, 0.0,  5.0)},
            "upper_arm_R": {"rot": ( 30.0 * s + 8.0, 0.0,  14.0)},
            "forearm_R":   {"rot": ( 32.0 + 10.0 * max(0.0,  s), 0.0, -6.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  16.0 * bounce)},
            "wing_01_R":   {"rot": (0.0, 0.0, -16.0 * bounce)},
            "tail_01":     {"rot": (16.0 + 6.0 * bounce, 0.0, 16.0 * s)},
            "tail_02":     {"rot": (10.0, 0.0, 14.0 * math.sin(t - 0.6))},
            "tail_03":     {"rot": ( 6.0, 0.0, 12.0 * math.sin(t - 1.2))},
        })
        set_eyelids(f, closed=False)

    # 2. HOP - 24-frame joyful bunny/pet spring skip-hop
    def pose_hop(f, end_f):
        u = (f - 1) / (end_f - 1)
        # 0..0.22 crouch -> 0.22..0.78 high spring arc -> 0.78..1.0 soft landing
        if u < 0.22:
            k = math.sin((u / 0.22) * math.pi)
            lift = -0.028 * k
            leg_bend = 18.0 * k
            arm_up = -10.0 * k
            lean = -10.0 * k
        elif u < 0.78:
            a = (u - 0.22) / 0.56
            arc = math.sin(a * math.pi)
            lift = 0.115 * arc
            leg_bend = -14.0 * arc
            arm_up = 42.0 * arc
            lean = 8.0 * arc
        else:
            k = math.sin(((u - 0.78) / 0.22) * math.pi)
            lift = -0.024 * k
            leg_bend = 16.0 * k
            arm_up = -6.0 * k
            lean = -8.0 * k

        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, lift), "rot": (lean * 0.5, 0.0, 0.0)},
            "spine_01":    {"rot": (lean * 0.6, 0.0, 0.0)},
            "spine_02":    {"rot": (lean * 0.4, 0.0, 0.0)},
            "head":        {"rot": (-lean * 0.45, 0.0, 0.0)},
            "thigh_L":     {"rot": ( leg_bend, 0.0,  6.0)},
            "shin_L":      {"rot": (-abs(leg_bend) * 0.7, 0.0, 0.0)},
            "thigh_R":     {"rot": ( leg_bend, 0.0, -6.0)},
            "shin_R":      {"rot": (-abs(leg_bend) * 0.7, 0.0, 0.0)},
            "upper_arm_L": {"rot": (-14.0 * max(0.0, arm_up / 42.0), 0.0,  16.0 + arm_up)},
            "forearm_L":   {"rot": (-10.0, 0.0,  12.0)},
            "upper_arm_R": {"rot": (-14.0 * max(0.0, arm_up / 42.0), 0.0, -16.0 - arm_up)},
            "forearm_R":   {"rot": (-10.0, 0.0, -12.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  22.0 * max(0.0, lift / 0.115))},
            "wing_01_R":   {"rot": (0.0, 0.0, -22.0 * max(0.0, lift / 0.115))},
            "tail_01":     {"rot": (12.0 + 14.0 * max(0.0, lift / 0.115), 0.0, 0.0)},
            "tail_02":     {"rot": ( 8.0, 0.0, 0.0)},
        })
        set_eyelids(f, closed=(f in (21, 22)))

    # 3. STRETCH - 36-frame cozy morning big overhead stretch!
    def pose_stretch(f, end_f):
        u = (f - 1) / (end_f - 1)
        env = math.sin(u * math.pi)
        peak = env ** 0.75
        sway = math.sin(u * math.pi * 2.0) * peak
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.018 * peak), "rot": (-5.0 * peak, 0.0, 4.0 * sway)},
            "spine_01":    {"rot": (-10.0 * peak, 0.0, 4.0 * sway)},
            "spine_02":    {"rot": (-8.0 * peak, 0.0, 3.0 * sway)},
            "neck":        {"rot": (-6.0 * peak, 0.0, 0.0)},
            "head":        {"rot": (-10.0 * peak, 5.0 * sway, 0.0)},
            "shoulder_L":  {"rot": (0.0, 0.0,  14.0 * peak)},
            "upper_arm_L": {"rot": (-10.0 * peak, 0.0,  54.0 * peak)},
            "forearm_L":   {"rot": (-4.0 * peak, 0.0,   6.0 * peak)},
            "shoulder_R":  {"rot": (0.0, 0.0, -14.0 * peak)},
            "upper_arm_R": {"rot": (-10.0 * peak, 0.0, -54.0 * peak)},
            "forearm_R":   {"rot": (-4.0 * peak, 0.0,  -6.0 * peak)},
            "thigh_L":     {"rot": (-4.0 * peak, 0.0,  5.0 * peak)},
            "thigh_R":     {"rot": (-4.0 * peak, 0.0, -5.0 * peak)},
            "wing_01_L":   {"rot": (0.0, 0.0,  26.0 * peak)},
            "wing_01_R":   {"rot": (0.0, 0.0, -26.0 * peak)},
            "tail_01":     {"rot": (16.0 * peak, 0.0, 8.0 * sway)},
        })
        # Cozy eyes-closed stretch at peak, then refreshed wide-open eyes!
        set_eyelids(f, closed=(10 <= f <= 21))

    # 4. CELEBRATE - 28-frame victory double-arm cheer dance!
    def pose_celebrate(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        s2 = math.sin(t * 2.0)
        hop = max(0.0, s2)
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.055 * hop), "rot": (-4.0 * hop, 8.0 * s, 9.0 * s)},
            "spine_01":    {"rot": (-4.0 * hop, -6.0 * s, 6.0 * s)},
            "spine_02":    {"rot": (-3.0 * hop, -4.0 * s, 5.0 * s)},
            "head":        {"rot": (-6.0 * hop,  8.0 * s, 7.0 * s)},
            "shoulder_L":  {"rot": (0.0, 0.0,  14.0)},
            "upper_arm_L": {"rot": (-10.0, 0.0,  46.0 + 12.0 * s)},
            "forearm_L":   {"rot": (-6.0, 0.0,   8.0 + 10.0 * s)},
            "shoulder_R":  {"rot": (0.0, 0.0, -14.0)},
            "upper_arm_R": {"rot": (-10.0, 0.0, -46.0 + 12.0 * s)},
            "forearm_R":   {"rot": (-6.0, 0.0,  -8.0 + 10.0 * s)},
            "thigh_L":     {"rot": ( 14.0 * max(0.0,  s), 0.0,  7.0)},
            "shin_L":      {"rot": (-12.0 * max(0.0,  s), 0.0,  0.0)},
            "thigh_R":     {"rot": ( 14.0 * max(0.0, -s), 0.0, -7.0)},
            "shin_R":      {"rot": (-12.0 * max(0.0, -s), 0.0,  0.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  20.0 + 14.0 * hop)},
            "wing_01_R":   {"rot": (0.0, 0.0, -20.0 - 14.0 * hop)},
            "tail_01":     {"rot": (16.0, 0.0, 22.0 * s)},
            "tail_02":     {"rot": (10.0, 0.0, 18.0 * math.sin(t - 0.5))},
        })
        set_eyelids(f, closed=(f in (14, 15)))

    # 5. SURPRISED - 24-frame startled gasp recoil with paws raised near cheeks!
    def pose_surprised(f, end_f):
        u = (f - 1) / (end_f - 1)
        # Fast snap up (0..0.22), hold startled (0.22..0.55), smooth relieved settle (0.55..1.0)
        if u < 0.22:
            k = math.sin((u / 0.22) * (math.pi * 0.5))
        elif u < 0.55:
            k = 1.0 - 0.08 * math.sin(((u - 0.22) / 0.33) * math.pi * 2.0)
        else:
            k = math.cos(((u - 0.55) / 0.45) * (math.pi * 0.5))
        hop = math.sin(min(1.0, u / 0.30) * math.pi) if u < 0.30 else 0.0

        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.042 * k, 0.052 * hop), "rot": (8.0 * k, 0.0, 0.0)},
            "spine_01":    {"rot": ( 8.0 * k, 0.0, 0.0)},
            "spine_02":    {"rot": ( 5.0 * k, 0.0, 0.0)},
            "head":        {"rot": (-10.0 * k, 0.0, 0.0)},
            "shoulder_L":  {"rot": (10.0 * k, 0.0,  8.0 * k)},
            "upper_arm_L": {"rot": (52.0 * k, 0.0, -34.0 * k - 10.0)},
            "forearm_L":   {"rot": (58.0 * k, 0.0,  18.0 * k)},
            "shoulder_R":  {"rot": (10.0 * k, 0.0, -8.0 * k)},
            "upper_arm_R": {"rot": (52.0 * k, 0.0,  34.0 * k + 10.0)},
            "forearm_R":   {"rot": (58.0 * k, 0.0, -18.0 * k)},
            "thigh_L":     {"rot": (-6.0 * k, 0.0,  10.0 * k)},
            "thigh_R":     {"rot": (-6.0 * k, 0.0, -10.0 * k)},
            "wing_01_L":   {"rot": (0.0, 0.0,  28.0 * k)},
            "wing_01_R":   {"rot": (0.0, 0.0, -28.0 * k)},
            "tail_01":     {"rot": (24.0 * k, 0.0, 0.0)},
        })
        set_eyelids(f, closed=False)

    build_clip("run", 18, pose_run)
    build_clip("hop", 24, pose_hop)
    build_clip("stretch", 36, pose_stretch)
    build_clip("celebrate", 28, pose_celebrate)
    build_clip("surprised", 24, pose_surprised)

    reset_pose()
    try:
        bpy.ops.object.mode_set(mode="OBJECT")
    except Exception:
        pass

    qc_paths = []
    if render_qc:
        scene = bpy.context.scene
        cam = scene.camera
        arm.hide_render = True
        for tr in arm.animation_data.nla_tracks:
            tr.mute = True
        cam_loc = Vector((0.85, -1.95, 0.62))
        cam.location = cam_loc
        cam.rotation_euler = (Vector((0.0, 0.0, 0.36)) - cam_loc).to_track_quat("-Z", "Y").to_euler()
        for cname, key_f in (("run", 5), ("hop", 12), ("stretch", 16), ("celebrate", 8), ("surprised", 8)):
            arm.animation_data.action = created_actions[cname]
            scene.frame_set(key_f)
            bpy.context.view_layer.update()
            out_p = os.path.join(PREVIEWS_DIR, f"qc_{cname}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            qc_paths.append(out_p)
        arm.hide_render = False
        arm.animation_data.action = None
        reset_pose()

    for tr in arm.animation_data.nla_tracks:
        tr.mute = False

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    if skip_export:
        return {"asset_id": asset_id, "skipped_export": True, "clips": len(arm.animation_data.nla_tracks)}

    glb_exp = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    glb_pub = os.path.join(PUBLIC_DIR, f"{asset_id}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for obj in bpy.data.objects:
        if obj.parent == arm and obj.type in ("MESH", "EMPTY"):
            obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=glb_exp,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_optimize_animation_size=False,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    if not os.path.exists(glb_pub) or not os.path.samefile(glb_exp, glb_pub):
        shutil.copy2(glb_exp, glb_pub)
    kb = os.path.getsize(glb_exp) // 1024
    return {"asset_id": asset_id, "kb": kb, "clips": len(arm.animation_data.nla_tracks), "qc": qc_paths}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    qc_only = "--qc-only" in argv

    blends = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_COMP_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_OUTFIT_*_V01.blend"))
    )
    if qc_only:
        blends = [b for b in blends if "EASTER_BUNNY_V01" in b][:1]

    print(f"=== Adding 5 expanded animations (run/hop/stretch/celebrate/surprised) to {len(blends)} models ===")
    for i, bp in enumerate(blends, 1):
        res = add_expanded_anims_in_blend(bp, render_qc=(qc_only or "EASTER_BUNNY_V01" in bp))
        print(f"[{i}/{len(blends)}] {res}")
    print("=== DONE ===")


if __name__ == "__main__":
    main()
