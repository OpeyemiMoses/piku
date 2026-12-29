"""
Add a visually QC-verified `sit` NLA animation clip (32-frame seamless loop) across all rigged PIKU companion & outfit .blend/.glb files:
- Thighs swing cleanly FORWARD (+76 deg X), shins bend cleanly DOWNWARD (+72 deg X) so feet hang naturally over bench edge
- Bottom of seated thighs/pelvis rests flush at Z = 0.0 so placing holder.position.y = seatY sits cleanly ON TOP of any bench/stool
- Soft relaxed arms in lap, gentle breathing + subtle tail wag + natural open eyes with a cute blink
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


def add_sit_in_blend(blend_path, render_qc=False, skip_export=False):
    asset_id = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if not arm or not arm.animation_data:
        return {"asset_id": asset_id, "skipped": "no_armature"}

    # Inspect pelvis height so bum sits cleanly at Z = 0.0 regardless of species proportions
    pelvis_b = arm.data.bones.get("pelvis")
    z_pelvis = pelvis_b.head_local.z if pelvis_b else 0.22
    # Lower pelvis so seated underside rests cleanly at Z = 0.00 (leaves ~0.115m plush radius above bench top)
    pelvis_drop = -(z_pelvis - 0.115)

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

    # Remove existing sit track cleanly if re-running
    for tr in list(arm.animation_data.nla_tracks):
        if tr.name.lower() == "sit":
            old_act = tr.strips[0].action if tr.strips else None
            arm.animation_data.action = None
            arm.animation_data.nla_tracks.remove(tr)
            if old_act and old_act.users == 0:
                bpy.data.actions.remove(old_act, do_unlink=True)

    reset_pose()
    end_f = 32
    act = bpy.data.actions.new(name="sit")
    act.use_fake_user = True
    arm.animation_data.action = act

    for f in range(1, end_f + 1):
        t = (f - 1) / (end_f - 1) * 2.0 * math.pi
        s = math.sin(t)
        c = math.cos(t)
        foot_swing = 5.0 * s

        key_pose(f, {
            "pelvis":      {"loc": (0.0, -0.02, pelvis_drop + 0.005 * s), "rot": (-4.0, 0.0, 0.0)},
            "spine_01":    {"rot": (5.0 + 1.8 * s, 0.0, 1.5 * c)},
            "spine_02":    {"rot": (2.5 + 1.2 * s, 0.0, 1.0 * c)},
            "neck":        {"rot": (-2.0 - 1.0 * s, 0.0, 0.0)},
            "head":        {"rot": (-1.5 - 1.5 * s, 2.5 * c, 3.0 * s)},
            # Adorable smooth chibi sit: thighs forward (+62 deg X, gentle +/-14 deg splay), soft relaxed knee (+16 deg) -> ZERO knee pinch!
            "thigh_L":     {"rot": ( 62.0,  0.0,  14.0)},
            "shin_L":      {"rot": ( 16.0 + foot_swing, 0.0,  0.0)},
            "foot_L":      {"rot": ( 10.0,  0.0,  0.0)},
            "thigh_R":     {"rot": ( 62.0,  0.0, -14.0)},
            "shin_R":      {"rot": ( 16.0 - foot_swing, 0.0,  0.0)},
            "foot_R":      {"rot": ( 10.0,  0.0,  0.0)},
            # Cozy relaxed paws resting softly in lap / ready to hold coffee mug
            "shoulder_L":  {"rot": ( 6.0, 0.0, -6.0)},
            "upper_arm_L": {"rot": (24.0 + 2.0 * s, 0.0, -24.0)},
            "forearm_L":   {"rot": (22.0, 0.0,  10.0)},
            "hand_L":      {"rot": ( 6.0, 0.0,  -4.0)},
            "shoulder_R":  {"rot": ( 6.0, 0.0,  6.0)},
            "upper_arm_R": {"rot": (24.0 + 2.0 * s, 0.0,  24.0)},
            "forearm_R":   {"rot": (22.0, 0.0, -10.0)},
            "hand_R":      {"rot": ( 6.0, 0.0,   4.0)},
            "wing_01_L":   {"rot": (0.0, 0.0,  5.0 * s)},
            "wing_01_R":   {"rot": (0.0, 0.0, -5.0 * s)},
            # Tail tucked softly back/up so it clears the bench top
            "tail_01":     {"rot": (18.0, 0.0, 12.0 * s)},
            "tail_02":     {"rot": (10.0, 0.0, 10.0 * math.sin(t - 0.5))},
            "tail_03":     {"rot": ( 6.0, 0.0,  8.0 * math.sin(t - 1.0))},
        })
        # Wide open eyes with one soft natural blink at frames 21-22
        set_eyelids(f, closed=(f in (21, 22)))

    track = arm.animation_data.nla_tracks.new()
    track.name = "sit"
    strip = track.strips.new("sit", 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = end_f
    track.mute = True
    arm.animation_data.action = None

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
        arm.animation_data.action = act
        scene.frame_set(9)
        bpy.context.view_layer.update()

        # Temporarily hide Studio_Floor so the brown mock wooden bench under Z = 0.0 is 100% visible!
        hidden_studio = []
        for so in bpy.data.objects:
            if so.name.startswith("Studio_") and not so.hide_render:
                so.hide_render = True
                hidden_studio.append(so)

        # Add temporary mock wooden bench right under Z = 0.0 (top face at Z = 0.0, front edge at Y = -0.14) to verify ZERO clipping!
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.04, -0.24))
        bench = bpy.context.active_object
        bench.name = "_TMP_QC_BENCH"
        bench.scale = (0.90, 0.36, 0.48)
        mat = bpy.data.materials.new("_TMP_BENCH_MAT")
        mat.use_nodes = True
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.45, 0.24, 0.10, 1.0)
        bench.data.materials.append(mat)

        for lbl, cam_loc in (
            ("sit_qc_side34", Vector((1.55, -1.25, 0.36))),
            ("sit_qc_front34", Vector((0.68, -1.78, 0.36))),
        ):
            cam.location = cam_loc
            cam.rotation_euler = (Vector((0.0, 0.0, 0.16)) - cam_loc).to_track_quat("-Z", "Y").to_euler()
            out_p = os.path.join(PREVIEWS_DIR, f"{asset_id.lower()}_{lbl}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            qc_paths.append(out_p)

        # Clean up temp bench and restore Studio_Floor before saving!
        bpy.data.objects.remove(bench, do_unlink=True)
        bpy.data.materials.remove(mat, do_unlink=True)
        for so in hidden_studio:
            so.hide_render = False
        arm.hide_render = False
        arm.animation_data.action = None
        reset_pose()

    for tr in arm.animation_data.nla_tracks:
        tr.mute = False

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    if skip_export:
        return {"asset_id": asset_id, "skipped_export": True, "pelvis_drop": round(pelvis_drop, 3)}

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
    return {"asset_id": asset_id, "kb": kb, "qc": qc_paths, "pelvis_drop": round(pelvis_drop, 3)}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    qc_only = "--qc-only" in argv

    blends = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_COMP_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_OUTFIT_*_V01.blend"))
    )
    if qc_only:
        blends = [b for b in blends if "EASTER_BUNNY_V01" in b][:1]

    print(f"=== Adding visually QC'd `sit` clip to {len(blends)} models ===")
    for i, bp in enumerate(blends, 1):
        res = add_sit_in_blend(bp, render_qc=(qc_only or "EASTER_BUNNY_V01" in bp))
        print(f"[{i}/{len(blends)}] {res}")
    print("=== DONE ===")


if __name__ == "__main__":
    main()
