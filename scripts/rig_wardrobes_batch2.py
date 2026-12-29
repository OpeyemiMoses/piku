"""
PIKU: Batch 2 Full Companion Wardrobe Rigging & 20-Clip Upgrade Pipeline (16 New GLBs)
Runs the complete studio pipeline for each new wardrobe variant:
  1. Base rig + smooth walk + 10 calibrated sockets + base clips (piku_companion_rig_lib + piku_wardrobe_rig_lib)
  2. Upgraded curled `sleep` + bowl-cradling `eat` NLA clips
  3. `sit` NLA loop (add_sit_animation_batch)
  4. Expanded clips: `run`, `hop`, `stretch`, `celebrate`, `surprised` (add_expanded_animations_batch)
  5. Specialized clips: `roll`, `shake`, `dig`, `swim`, `glide`, `sad`, `shy`, `angry` (add_specialized_animations_batch)
  6. Athletic forward-lean `run` sprint + orphan action purge -> exact 20 canonical clips (fix_sprint_animation_batch)
  7. Seamless natural curved hand-painted alpha-feathered 3D eyelids across all 20 clips + WebP-88 GLB export (fix_natural_eyelids_batch)
"""
import json
import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import piku_companion_rig_lib as rig_lib
import piku_wardrobe_rig_lib as wrig
import add_sit_animation_batch as sit_mod
import add_expanded_animations_batch as exp_mod
import add_specialized_animations_batch as spec_mod
import fix_sprint_animation_batch as sprint_mod
import fix_natural_eyelids_batch as eyelids_mod

RAW_DIR = "/Users/user/Downloads/PIKU_Raw_GLBs"
SOURCES_DIR = os.path.join(wrig.BASE_DIR, "sources")

GROUPS = {
    "elf_fawn": [
        ("elf_fawn", "ranger", "crown", "fawn_ranger_crown.glb", False),
        ("elf_fawn", "ranger", "tunic", "fawn_ranger_tunic.glb", False),
        ("elf_fawn", "ranger", "full", "fawn_ranger_full.glb", True),
    ],
    "diamond_fox": [
        ("diamond_fox", "winter", "beanie", "fox_winter_beanie.glb", False),
        ("diamond_fox", "winter", "sweater", "fox_winter_sweater.glb", False),
        ("diamond_fox", "winter", "bottoms", "fox_winter_bottoms.glb", False),
        ("diamond_fox", "winter", "full", "fox_winter_full.glb", True),
    ],
    "ancient_griffin": [
        ("ancient_griffin", "scholar", "cap", "griffin_scholar_cap.glb", False),
        ("ancient_griffin", "scholar", "top", "griffin_scholar_top.glb", False),
        ("ancient_griffin", "scholar", "bottoms", "griffin_scholar_bottoms.glb", False),
        ("ancient_griffin", "scholar", "full", "griffin_scholar_full.glb", True),
    ],
    "ocean_otter": [
        ("ocean_otter", "sailor", "cap", "otter_sailor_cap.glb", False),
        ("ocean_otter", "sailor", "top", "otter_sailor_top.glb", False),
        ("ocean_otter", "sailor", "bottoms", "otter_sailor_bottom.glb", False),
        ("ocean_otter", "sailor", "full", "otter_sailor_full.glb", True),
    ],
    "honey_panda": [
        ("honey_panda", "bakery", "bottoms", "panda_bakery_bottom.glb", True),
    ],
}


def add_sleep_and_eat_in_blend(blend_path):
    """Upgrades `sleep` to curled nap pose and adds `eat` bowl-cradling clip cleanly in Object mode."""
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    if not arm.animation_data:
        arm.animation_data_create()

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
                pb.keyframe_insert(data_path="location", frame=frame)
            if "rot" in vals:
                pb.rotation_euler = tuple(math.radians(a) for a in vals["rot"])
                pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if "scale" in vals:
                pb.scale = vals["scale"]
                pb.keyframe_insert(data_path="scale", frame=frame)

    def add_action(name, end_f, build_fn):
        for tr in list(arm.animation_data.nla_tracks):
            if tr.name.lower().split(".")[0] == name:
                arm.animation_data.nla_tracks.remove(tr)
        reset_pose()
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm.animation_data.action = act
        build_fn(end_f)
        tr = arm.animation_data.nla_tracks.new()
        tr.name = name
        st = tr.strips.new(name, 1, act)
        st.action_frame_start = 1
        st.action_frame_end = end_f
        tr.mute = True
        arm.animation_data.action = None

    def build_sleep(end_f):
        for f in range(1, end_f + 1, 6):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            breath = math.sin(t)
            key_pose(f, {
                "pelvis":      {"loc": (0.0, 0.0, -0.14), "rot": (-6.0, 0.0, 4.0)},
                "spine_01":    {"rot": (6.0 + 2.5 * breath, 0.0, 0.0)},
                "spine_02":    {"rot": (4.0 + 3.0 * breath, 0.0, 0.0), "scale": (1.0 + 0.036 * breath, 1.0, 1.0 + 0.036 * breath)},
                "head":        {"rot": (10.0 + 3.0 * breath, 5.0, 14.0)},
                "upper_arm_L": {"rot": ( 26.0, 0.0, -28.0)},
                "forearm_L":   {"rot": ( 20.0, 0.0, -10.0)},
                "upper_arm_R": {"rot": ( 26.0, 0.0,  28.0)},
                "forearm_R":   {"rot": ( 20.0, 0.0,  10.0)},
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

    add_action("sleep", 90, build_sleep)
    add_action("eat", 48, build_eat)
    reset_pose()
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)


from contextlib import contextmanager


@contextmanager
def view3d_override():
    wm = bpy.context.window_manager
    win = wm.windows[0] if wm.windows else None
    area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), None) if win else None
    region = next((r for r in area.regions if r.type == "WINDOW"), None) if area else None
    if win and area and region:
        with bpy.context.temp_override(window=win, screen=win.screen, area=area, region=region):
            yield
    else:
        yield


def rig_base_and_sockets(species_slug, theme_slug, state_slug, raw_path, render_360=False):
    base_cfg = rig_lib.COMPANION_REGISTRY[species_slug]
    asset_id = f"PIKU_OUTFIT_{species_slug.upper()}_{theme_slug.upper()}_{state_slug.upper()}_V01"
    tmp_slug = f"outfit_{species_slug}_{theme_slug}_{state_slug}"
    rig_lib.COMPANION_REGISTRY[tmp_slug] = {
        "asset_id": asset_id,
        "name": f"{base_cfg['name']} - {theme_slug.replace('_', ' ').title()} ({state_slug.replace('_', ' ').title()})",
        "parent_egg": base_cfg["parent_egg"],
        "has_wings": base_cfg["has_wings"],
        "target_body_height": base_cfg["target_body_height"],
    }
    try:
        with view3d_override():
            manifest = rig_lib.rig_companion(tmp_slug, raw_path)
            extra_renders, _ = wrig.fix_sockets_and_reexport(asset_id, render_360=render_360)
        manifest["category"] = "COMPANION_OUTFIT"
        manifest["species"] = species_slug
        manifest["theme"] = theme_slug
        manifest["state"] = state_slug
        manifest["parent_companion"] = base_cfg["asset_id"]
        manifest["preview_renders"].update(extra_renders)
        return manifest
    finally:
        rig_lib.COMPANION_REGISTRY.pop(tmp_slug, None)


def process_one(species_slug, theme_slug, state_slug, fname, render_qc=False):
    raw_path = os.path.join(RAW_DIR, fname)
    if not os.path.exists(raw_path):
        return {"error": f"missing_raw:{raw_path}"}

    print(f"\n=== [1/7] Base rig & sockets: {species_slug}/{theme_slug}/{state_slug} ({fname}) ===", flush=True)
    m = rig_base_and_sockets(species_slug, theme_slug, state_slug, raw_path, render_360=render_qc)
    asset_id = m["asset_id"]
    blend_path = os.path.join(SOURCES_DIR, f"{asset_id}.blend")

    print(f"=== [2/7] Curled `sleep` & bowl `eat`: {asset_id} ===", flush=True)
    add_sleep_and_eat_in_blend(blend_path)

    print(f"=== [3/7] Adding `sit` clip: {asset_id} ===", flush=True)
    sit_mod.add_sit_in_blend(blend_path, render_qc=False, skip_export=True)

    print(f"=== [4/7] Adding expanded clips: {asset_id} ===", flush=True)
    exp_mod.add_expanded_anims_in_blend(blend_path, render_qc=False, skip_export=True)

    print(f"=== [5/7] Adding specialized clips: {asset_id} ===", flush=True)
    spec_mod.add_specialized_anims_in_blend(blend_path, render_qc=False, skip_export=True)

    print(f"=== [6/7] Fixing forward sprint & deduplicating 20 clips: {asset_id} ===", flush=True)
    sprint_mod.purge_duplicate_actions_and_fix_sprint(blend_path, render_qc=False, skip_export=True)

    print(f"=== [7/7] Upgrading natural 3D eyelids & exporting final GLB: {asset_id} ===", flush=True)
    eye_res = eyelids_mod.upgrade_eyelids_on_model(asset_id, render_qc=render_qc)

    m["runtime_export_bytes"] = os.path.getsize(os.path.join(wrig.BASE_DIR, "exports", f"{asset_id}.glb"))
    m["facial_rig"] = {"eyelid_bones": ["eyelid_L", "eyelid_R"], "blinking_idle": True, "closed_eyes_sleep": True, "natural_v3": True}
    manifest_out = os.path.join(wrig.BASE_DIR, "manifests", f"{asset_id}.json")
    with open(manifest_out, "w") as f:
        json.dump(m, f, indent=2)

    out = {
        "asset_id": asset_id,
        "species": species_slug,
        "state": state_slug,
        "tracks": eye_res["tracks"],
        "glb_mb": eye_res["glb_mb"],
        "preview_front": m["preview_renders"].get("rest_front"),
        "preview_back": m["preview_renders"].get("rest_back"),
        "eyelid_qc": eye_res.get("qc_renders", {}),
    }
    print(f"DONE {asset_id}: {out['tracks']} clips, {out['glb_mb']} MB", flush=True)
    return out


def run_group(group_name, only_states=None):
    items = GROUPS[group_name]
    results = []
    for species_slug, theme_slug, state_slug, fname, render_qc in items:
        if only_states and state_slug not in only_states:
            continue
        results.append(process_one(species_slug, theme_slug, state_slug, fname, render_qc=render_qc))
    print(f"GROUP_RESULT({group_name}):", json.dumps(results, indent=2), flush=True)
    return results
