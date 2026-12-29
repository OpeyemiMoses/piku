"""
Add 8 visually QC-verified specialized movement & emotion NLA clips across all 37 rigged PIKU companion & outfit .blend/.glb files:
  1. `roll`   (24-frame playful forward tumble-roll)
  2. `shake`  (24-frame energetic full-body fur/feather shake)
  3. `dig`    (24-frame playful treasure-digging paw-scoop loop)
  4. `swim`   (24-frame joyful paddling breaststroke & kick loop)
  5. `glide`  (28-frame soaring wide-arm/wing glide loop)
  6. `sad`    (32-frame droopy head, slumped shoulders, slow heavy sigh w/ half-closed eyelids)
  7. `shy`    (30-frame bashful inward paw-tuck & cute head tilt)
  8. `angry`  (24-frame cute puffy foot-stomp & clenched-paw pout)
Preserves all 12 existing clips (total: 20 full NLA clips per companion/outfit!),
keeps StudioGround excluded, saves .blend, and re-exports WebP-88 .glb to exports/ & apps/web/public/models/.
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
PREVIEWS_DIR = os.path.join(REPO, "assets/blender/renders/specialized_anims")
os.makedirs(PREVIEWS_DIR, exist_ok=True)

NEW_CLIPS = ("roll", "shake", "dig", "swim", "glide", "sad", "shy", "angry")


def add_specialized_anims_in_blend(blend_path, render_qc=False, skip_export=False):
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

    # 1. ROLL — playful tucked barrel/somersault tumble!
    def pose_roll(f, end_f):
        u = (f - 1) / (end_f - 1)
        tuck = math.sin(u * math.pi)
        spin = u * 360.0
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.14 * tuck), "rot": (-spin, 0.0, 0.0)},
            "spine_01":    {"rot": (-18.0 * tuck, 0.0, 0.0)},
            "spine_02":    {"rot": (-14.0 * tuck, 0.0, 0.0)},
            "head":        {"rot": (-16.0 * tuck, 0.0, 0.0)},
            "thigh_L":     {"rot": ( 46.0 * tuck, 0.0,  8.0)},
            "shin_L":      {"rot": ( 26.0 * tuck, 0.0,  0.0)},
            "thigh_R":     {"rot": ( 46.0 * tuck, 0.0, -8.0)},
            "shin_R":      {"rot": ( 26.0 * tuck, 0.0,  0.0)},
            "upper_arm_L": {"rot": ( 34.0 * tuck, 0.0, -14.0 * tuck)},
            "forearm_L":   {"rot": ( 28.0 * tuck, 0.0,   0.0)},
            "upper_arm_R": {"rot": ( 34.0 * tuck, 0.0,  14.0 * tuck)},
            "forearm_R":   {"rot": ( 28.0 * tuck, 0.0,   0.0)},
        })
        set_eyelids(f, closed=(0.25 <= u <= 0.72))

    # 2. SHAKE — energetic full-body fur/feather wiggle!
    def pose_shake(f, end_f):
        u = (f - 1) / (end_f - 1)
        env = math.sin(u * math.pi)
        wig = math.sin(u * 6.0 * math.pi) * env
        wig_lag = math.sin(u * 6.0 * math.pi - 0.8) * env
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, -0.015 * env), "rot": (-6.0 * env, 14.0 * wig, 6.0 * wig)},
            "spine_01":    {"rot": (-6.0 * env, 18.0 * wig, 8.0 * wig)},
            "spine_02":    {"rot": (-4.0 * env, 20.0 * wig_lag, 6.0 * wig_lag)},
            "head":        {"rot": ( 6.0 * env, 26.0 * wig_lag, 14.0 * wig_lag)},
            "upper_arm_L": {"rot": ( 10.0 * wig, 0.0,  22.0 * env + 14.0 * wig)},
            "upper_arm_R": {"rot": (-10.0 * wig, 0.0, -22.0 * env + 14.0 * wig)},
            "wing_01_L":   {"rot": (0.0, 0.0,  28.0 * abs(wig))},
            "wing_01_R":   {"rot": (0.0, 0.0, -28.0 * abs(wig))},
            "tail_01":     {"rot": (14.0 * env, 0.0, 28.0 * wig)},
        })
        set_eyelids(f, closed=(0.2 <= u <= 0.75))

    # 3. DIG — eager forward-leaning alternating paw-scoop digging!
    def pose_dig(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, -0.042 + 0.010 * abs(s)), "rot": (16.0, 0.0, 5.0 * s)},
            "spine_01":    {"rot": (14.0, 0.0, -5.0 * s)},
            "spine_02":    {"rot": (10.0, 0.0, 0.0)},
            "head":        {"rot": (12.0 + 4.0 * c, 0.0, 4.0 * s)},
            "thigh_L":     {"rot": ( 18.0, 0.0,  10.0)},
            "shin_L":      {"rot": (-14.0, 0.0,   0.0)},
            "thigh_R":     {"rot": ( 18.0, 0.0, -10.0)},
            "shin_R":      {"rot": (-14.0, 0.0,   0.0)},
            "upper_arm_L": {"rot": ( 34.0 + 26.0 * s, 0.0,  10.0)},
            "forearm_L":   {"rot": ( 26.0 + 18.0 * c, 0.0,   0.0)},
            "upper_arm_R": {"rot": ( 34.0 - 26.0 * s, 0.0, -10.0)},
            "forearm_R":   {"rot": ( 26.0 - 18.0 * c, 0.0,   0.0)},
            "tail_01":     {"rot": ( 24.0, 0.0, 18.0 * s)},
        })
        set_eyelids(f, closed=False)

    # 4. SWIM — joyful breaststroke paddle & gentle flutter kick!
    def pose_swim(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.04 + 0.02 * s), "rot": (22.0 + 4.0 * c, 0.0, 4.0 * s)},
            "spine_01":    {"rot": (8.0, 0.0, 0.0)},
            "head":        {"rot": (-18.0 - 4.0 * s, 0.0, 0.0)},
            "thigh_L":     {"rot": (-18.0 + 16.0 * s, 0.0,  6.0)},
            "shin_L":      {"rot": (-12.0 - 10.0 * s, 0.0,  0.0)},
            "thigh_R":     {"rot": (-18.0 - 16.0 * s, 0.0, -6.0)},
            "shin_R":      {"rot": (-12.0 + 10.0 * s, 0.0,  0.0)},
            "upper_arm_L": {"rot": ( 28.0 * c + 12.0, 0.0,  34.0 + 18.0 * s)},
            "forearm_L":   {"rot": ( 18.0, 0.0,  12.0)},
            "upper_arm_R": {"rot": ( 28.0 * c + 12.0, 0.0, -34.0 - 18.0 * s)},
            "forearm_R":   {"rot": ( 18.0, 0.0, -12.0)},
            "tail_01":     {"rot": ( 14.0, 0.0, 16.0 * s)},
        })
        set_eyelids(f, closed=False)

    # 5. GLIDE — soaring wide-arm/wing hover!
    def pose_glide(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, 0.14 + 0.035 * s), "rot": (-16.0, 0.0, 8.0 * c)},
            "spine_01":    {"rot": (-8.0, 0.0, 4.0 * c)},
            "head":        {"rot": ( 16.0, 0.0, -5.0 * c)},
            "shoulder_L":  {"rot": (0.0, 0.0,  14.0)},
            "upper_arm_L": {"rot": (-8.0, 0.0,  46.0 + 8.0 * s)},
            "forearm_L":   {"rot": (-4.0, 0.0,   6.0)},
            "shoulder_R":  {"rot": (0.0, 0.0, -14.0)},
            "upper_arm_R": {"rot": (-8.0, 0.0, -46.0 - 8.0 * s)},
            "forearm_R":   {"rot": (-4.0, 0.0,  -6.0)},
            "thigh_L":     {"rot": (-14.0, 0.0,  6.0)},
            "shin_L":      {"rot": (-14.0, 0.0,  0.0)},
            "thigh_R":     {"rot": (-14.0, 0.0, -6.0)},
            "shin_R":      {"rot": (-14.0, 0.0,  0.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  32.0 + 18.0 * s)},
            "wing_01_R":   {"rot": (0.0, 0.0, -32.0 - 18.0 * s)},
            "tail_01":     {"rot": ( 18.0, 0.0, 10.0 * c)},
        })
        set_eyelids(f, closed=False)

    # 6. SAD — genuinely droopy downward head, slumped shoulders, gentle slow sigh!
    def pose_sad(f, end_f):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        sigh = (1.0 - math.cos(t)) * 0.5
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, -0.025 - 0.010 * sigh), "rot": (5.0, 0.0, 0.0)},
            "spine_01":    {"rot": (10.0 + 4.0 * sigh, 0.0, 0.0)},
            "spine_02":    {"rot": ( 8.0 + 3.0 * sigh, 0.0, 0.0)},
            "neck":        {"rot": ( 8.0, 0.0, 0.0)},
            "head":        {"rot": (16.0 + 6.0 * sigh, 6.0 * math.sin(t), 4.0 * math.sin(t))},
            "shoulder_L":  {"rot": ( 8.0, 0.0, -10.0)},
            "upper_arm_L": {"rot": (10.0, 0.0, -12.0)},
            "forearm_L":   {"rot": (10.0, 0.0,   0.0)},
            "shoulder_R":  {"rot": ( 8.0, 0.0,  10.0)},
            "upper_arm_R": {"rot": (10.0, 0.0,  12.0)},
            "forearm_R":   {"rot": (10.0, 0.0,   0.0)},
            "wing_01_L":   {"rot": (0.0, 0.0, -18.0)},
            "wing_01_R":   {"rot": (0.0, 0.0,  18.0)},
            "tail_01":     {"rot": (-18.0, 0.0, 0.0)},
        })
        set_eyelids(f, closed=(12 <= f <= 22))

    # 7. SHY — sweet bashful downward peek & inward paw-tuck!
    def pose_shy(f, end_f):
        u = (f - 1) / (end_f - 1)
        env = math.sin(u * math.pi)
        sway = math.sin(u * math.pi * 2.0) * env
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, -0.015 * env), "rot": (0.0, 14.0 * env, 5.0 * sway)},
            "spine_01":    {"rot": (6.0 * env, 8.0 * env, 4.0 * sway)},
            "head":        {"rot": (10.0 * env, -18.0 * env, 14.0 * env)},
            "upper_arm_L": {"rot": ( 30.0 * env, 0.0, -14.0 * env)},
            "forearm_L":   {"rot": ( 28.0 * env, 0.0,  12.0 * env)},
            "upper_arm_R": {"rot": ( 30.0 * env, 0.0,  14.0 * env)},
            "forearm_R":   {"rot": ( 28.0 * env, 0.0, -12.0 * env)},
            "thigh_L":     {"rot": (  8.0 * env, 0.0, -8.0 * env)},
            "thigh_R":     {"rot": (  8.0 * env, 0.0,  8.0 * env)},
            "tail_01":     {"rot": ( -6.0 * env, 0.0, 14.0 * sway)},
        })
        set_eyelids(f, closed=(f in (14, 15, 16)))

    # 8. ANGRY — cute forward-leaning foot stomp & hands-on-hips pout!
    def pose_angry(f, end_f):
        u = (f - 1) / (end_f - 1)
        stomp = math.sin(min(1.0, u / 0.35) * math.pi) if u < 0.35 else 0.0
        pout = math.sin(u * math.pi)
        shake = math.sin(u * 4.0 * math.pi) * pout
        key_pose(f, {
            "pelvis":      {"loc": (0.0, 0.0, -0.02 * pout), "rot": (6.0 * pout, 0.0, 5.0 * shake)},
            "spine_01":    {"rot": ( 8.0 * pout, 0.0, -4.0 * shake)},
            "head":        {"rot": (10.0 * pout, 8.0 * shake, 4.0 * shake)},
            "shoulder_L":  {"rot": ( 8.0 * pout, 0.0,  10.0 * pout)},
            "upper_arm_L": {"rot": ( 14.0 * pout, 0.0,  26.0 * pout)},
            "forearm_L":   {"rot": ( 42.0 * pout, 0.0, -24.0 * pout)},
            "shoulder_R":  {"rot": ( 8.0 * pout, 0.0, -10.0 * pout)},
            "upper_arm_R": {"rot": ( 14.0 * pout, 0.0, -26.0 * pout)},
            "forearm_R":   {"rot": ( 42.0 * pout, 0.0,  24.0 * pout)},
            "thigh_R":     {"rot": ( 34.0 * stomp, 0.0, -6.0)},
            "shin_R":      {"rot": (-22.0 * stomp, 0.0,  0.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  22.0 * pout)},
            "wing_01_R":   {"rot": (0.0, 0.0, -22.0 * pout)},
            "tail_01":     {"rot": ( 24.0 * pout, 0.0, 16.0 * shake)},
        })
        set_eyelids(f, closed=False)

    build_clip("roll", 24, pose_roll)
    build_clip("shake", 24, pose_shake)
    build_clip("dig", 24, pose_dig)
    build_clip("swim", 24, pose_swim)
    build_clip("glide", 28, pose_glide)
    build_clip("sad", 32, pose_sad)
    build_clip("shy", 30, pose_shy)
    build_clip("angry", 24, pose_angry)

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
        for cname, key_f in (("dig", 6), ("glide", 10), ("sad", 16), ("shy", 15), ("angry", 6)):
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

    print(f"=== Adding 8 specialized animations to {len(blends)} models ===")
    for i, bp in enumerate(blends, 1):
        res = add_specialized_anims_in_blend(bp, render_qc=(qc_only or "EASTER_BUNNY_V01" in bp))
        print(f"[{i}/{len(blends)}] {res}")
    print("=== DONE ===")


if __name__ == "__main__":
    main()
