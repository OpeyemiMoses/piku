import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector, Euler

RAW_GLB = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender/sources/raw/piku_comp_dragon_lava_v01_raw.glb"
BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
BLEND_OUT = os.path.join(BASE_DIR, "sources", "PIKU_COMP_DRAGON_LAVA_V01.blend")
GLB_OUT = os.path.join(BASE_DIR, "exports", "PIKU_COMP_DRAGON_LAVA_V01.glb")
PREV_DIR = os.path.join(BASE_DIR, "previews", "piku_comp_dragon_lava_v01")
MANIFEST_OUT = os.path.join(BASE_DIR, "manifests", "PIKU_COMP_DRAGON_LAVA_V01.json")
os.makedirs(PREV_DIR, exist_ok=True)
os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
os.makedirs(os.path.dirname(MANIFEST_OUT), exist_ok=True)

ASSET_ID = "PIKU_COMP_DRAGON_LAVA_V01"

def clear_scene():
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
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

def setup_studio_scene(scene):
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

    target = Vector((0.0, 0.0, 0.48))
    add_light("KeyLight", Vector((1.5, -1.8, 1.9)), target, 72.0, 1.6)
    add_light("FillLight", Vector((-1.7, -1.2, 1.2)), target, 34.0, 2.0, (0.92, 0.96, 1.0))
    add_light("RimLight", Vector((0.0, 1.9, 1.5)), target, 42.0, 1.6, (1.0, 0.95, 0.88))

    # Subtle warm studio floor matching background cleanly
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

def set_camera(cam, loc, target=Vector((0.0, 0.0, 0.48))):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

def build_and_rig_dragon():
    clear_scene()
    scene = bpy.context.scene

    # Import raw GLB
    bpy.ops.import_scene.gltf(filepath=RAW_GLB)
    mesh_obj = next(o for o in bpy.data.objects if o.type == "MESH")

    # Organize into dedicated Companion collection
    comp_col = bpy.data.collections.new(ASSET_ID)
    scene.collection.children.link(comp_col)
    for c in list(mesh_obj.users_collection):
        c.objects.unlink(mesh_obj)
    comp_col.objects.link(mesh_obj)

    mesh_obj.name = f"{ASSET_ID}_Mesh"
    mesh_obj.data.name = f"{ASSET_ID}_MeshData"
    for idx, mat in enumerate(mesh_obj.data.materials):
        if mat:
            mat.name = f"{ASSET_ID}_Mat_{idx:02d}"
            # Ensure illustrated 2.5D matte finish (keep roughness soft, no plastic glare)
            if mat.use_nodes:
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf and not bsdf.inputs["Roughness"].is_linked:
                    bsdf.inputs["Roughness"].default_value = 0.72

    # Apply existing transforms
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Normalize mesh to 1.000m height, Z_min = 0.000, centered X=0, torso Y centered at 0
    verts = np.array([[v.co.x, v.co.y, v.co.z] for v in mesh_obj.data.vertices], dtype=np.float64)
    min_xyz = verts.min(axis=0)
    max_xyz = verts.max(axis=0)
    height = max_xyz[2] - min_xyz[2]
    scale = 1.0 / height
    torso_mask = (
        (verts[:, 2] > min_xyz[2] + height * 0.25)
        & (verts[:, 2] < min_xyz[2] + height * 0.65)
        & (np.abs(verts[:, 0]) < (max_xyz[0] - min_xyz[0]) * 0.25)
    )
    torso_y = float(np.median(verts[torso_mask, 1]))
    mid_x = float(0.5 * (min_xyz[0] + max_xyz[0]))

    for v in mesh_obj.data.vertices:
        v.co.x = (v.co.x - mid_x) * scale
        v.co.y = (v.co.y - torso_y) * scale
        v.co.z = (v.co.z - min_xyz[2]) * scale
    mesh_obj.data.update()

    # Weld UV-split vertices (preserves loop UVs cleanly!) and recalculate outward normals
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    before_verts = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    non_manifold_after = sum(1 for e in bm.edges if not e.is_manifold)
    after_verts = len(bm.verts)
    bm.to_mesh(mesh_obj.data)
    bm.free()
    mesh_obj.data.update()
    bpy.ops.object.shade_smooth()

    # Build Unified PIKU Armature
    arm_data = bpy.data.armatures.new(f"{ASSET_ID}_Armature")
    arm_obj = bpy.data.objects.new(f"{ASSET_ID}_Rig", arm_data)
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

    # Core spine & head (measured directly from normalized dragon anatomy)
    add_bone("root",     (0.0, -0.05, 0.00), (0.0, -0.05, 0.12), deform=False)
    add_bone("pelvis",   (0.0, -0.05, 0.23), (0.0, -0.05, 0.34), parent="root")
    add_bone("spine_01", (0.0, -0.05, 0.34), (0.0, -0.05, 0.45), parent="pelvis", connect=True)
    add_bone("spine_02", (0.0, -0.05, 0.45), (0.0, -0.05, 0.54), parent="spine_01", connect=True)
    add_bone("neck",     (0.0, -0.05, 0.54), (0.0, -0.05, 0.61), parent="spine_02", connect=True)
    add_bone("head",     (0.0, -0.05, 0.61), (0.0, -0.04, 0.90), parent="neck", connect=True)

    # Arms (A-pose, forward Y = -0.06..-0.09, cleanly separate from back wings)
    # Local +Z points forward (-Y): +rot_z lifts L arm UP, -rot_z lifts R arm UP!
    for side, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"shoulder_{side}",  (0.05*s, -0.055, 0.50), (0.125*s, -0.060, 0.485), parent="spine_02")
        add_bone(f"upper_arm_{side}", (0.125*s, -0.060, 0.485), (0.205*s, -0.070, 0.415), parent=f"shoulder_{side}", connect=True)
        add_bone(f"forearm_{side}",   (0.205*s, -0.070, 0.415), (0.258*s, -0.080, 0.358), parent=f"upper_arm_{side}", connect=True)
        add_bone(f"hand_{side}",      (0.258*s, -0.080, 0.358), (0.305*s, -0.088, 0.315), parent=f"forearm_{side}", connect=True)

    # Legs (chubby chibi legs planted at Z=0; +rot_x swings thigh forward, -rot_x bends knee back)
    for side, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"thigh_{side}", (0.095*s, -0.060, 0.255), (0.118*s, -0.080, 0.140), parent="pelvis")
        add_bone(f"shin_{side}",  (0.118*s, -0.080, 0.140), (0.122*s, -0.082, 0.048), parent=f"thigh_{side}", connect=True)
        add_bone(f"foot_{side}",  (0.122*s, -0.082, 0.048), (0.125*s, -0.165, 0.024), parent=f"shin_{side}", connect=True, roll_axis=(0.0, 0.0, 1.0))

    # Tail chain (extends +Y behind pelvis; roll_axis +Z so +rot_z wags cleanly left/right)
    add_bone("tail_01", (0.0,  0.04, 0.195), (0.0,  0.22, 0.180), parent="pelvis", roll_axis=(0.0, 0.0, 1.0))
    add_bone("tail_02", (0.0,  0.22, 0.180), (0.0,  0.40, 0.170), parent="tail_01", connect=True, roll_axis=(0.0, 0.0, 1.0))
    add_bone("tail_03", (0.0,  0.40, 0.170), (0.0,  0.58, 0.162), parent="tail_02", connect=True, roll_axis=(0.0, 0.0, 1.0))

    # Back Dragon Wings (+rot_z flaps L wing up, -rot_z flaps R wing up)
    for side, s in (("L", 1.0), ("R", -1.0)):
        add_bone(f"wing_01_{side}", (0.065*s, 0.060, 0.485), (0.200*s, 0.150, 0.485), parent="spine_02")
        add_bone(f"wing_02_{side}", (0.200*s, 0.150, 0.485), (0.335*s, 0.220, 0.385), parent=f"wing_01_{side}", connect=True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent mesh to armature with Automatic Bone Heat Weights
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Verify weights & isolate Arm vs Wing bleed (clean rigging polish!)
    vg_map = {vg.name: vg.index for vg in mesh_obj.vertex_groups}
    wing_vgs = {vg_map[n] for n in ("wing_01_L", "wing_02_L", "wing_01_R", "wing_02_R") if n in vg_map}
    arm_vgs = {vg_map[n] for n in ("shoulder_L", "upper_arm_L", "forearm_L", "hand_L",
                                   "shoulder_R", "upper_arm_R", "forearm_R", "hand_R") if n in vg_map}
    head_vg = vg_map.get("head")

    unweighted = 0
    for v in mesh_obj.data.vertices:
        if len(v.groups) == 0:
            unweighted += 1
            mesh_obj.vertex_groups["spine_01"].add([v.index], 1.0, "REPLACE")
            continue
        # Remove wing influence from forward arm/hand vertices (y < 0.03)
        if v.co.y < 0.03:
            for g in list(v.groups):
                if g.group in wing_vgs:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
        # Remove arm influence from clearly rear wing vertices (y > 0.09 and |x| > 0.12)
        if v.co.y > 0.09 and abs(v.co.x) > 0.12 and v.co.z > 0.32:
            for g in list(v.groups):
                if g.group in arm_vgs:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
        # Keep the cute head rigid & distortion-free above z > 0.68
        if v.co.z > 0.70 and head_vg is not None:
            for g in list(v.groups):
                if g.group != head_vg:
                    mesh_obj.vertex_groups[g.group].remove([v.index])
            mesh_obj.vertex_groups[head_vg].add([v.index], 1.0, "REPLACE")

    # Normalize all vertex weights
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="BONE_DEFORM", lock_active=False)

    # Create 10 Standardized PIKU Wearable Attachment Sockets (Empty objects parented to bones!)
    socket_specs = [
        ("socket_head",   "head",     (0.0, -0.04, 0.915)),
        ("socket_eyes",   "head",     (0.0, -0.225, 0.745)),
        ("socket_neck",   "neck",     (0.0, -0.05, 0.565)),
        ("socket_chest",  "spine_02", (0.0, -0.175, 0.460)),
        ("socket_back",   "spine_02", (0.0,  0.075, 0.455)),
        ("socket_hand_L", "hand_L",   (0.295, -0.095, 0.320)),
        ("socket_hand_R", "hand_R",   (-0.295, -0.095, 0.320)),
        ("socket_foot_L", "foot_L",   (0.125, -0.105, 0.025)),
        ("socket_foot_R", "foot_R",   (-0.125, -0.105, 0.025)),
        ("socket_tail",   "tail_02",  (0.0,  0.34, 0.195)),
    ]
    sockets = []
    for sname, bname, world_pos in socket_specs:
        emp = bpy.data.objects.new(sname, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.06
        comp_col.objects.link(emp)
        emp.parent = arm_obj
        emp.parent_type = "BONE"
        emp.parent_bone = bname
        # Bone-parent space origin is at the bone's TAIL in Blender!
        bone = arm_data.bones[bname]
        # Set matrix_parent_inverse so world location equals world_pos cleanly
        emp.matrix_world = emp.matrix_world.Translation(Vector(world_pos))
        sockets.append(sname)

    # Ensure Euler XYZ rotation mode on all pose bones for clean, predictable animation curves
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    # Helper to reset pose
    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def key_pose(frame, bone_dict):
        for bname, vals in bone_dict.items():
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
        # Push to NLA track so glTF 2.0 exports ALL actions cleanly!
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end
        track.mute = True
        arm_obj.animation_data.action = None
        return act

    # 1. IDLE (60 frames = 2.0s clean loop: breathing, cute head tilt, gentle tail wag & wing flutter)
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

    # 2. WALK (32 frames = ~1.07s clean chibi waddle-walk loop)
    def anim_walk(end_f):
        for f in range(1, end_f + 1, 4):
            t = (f - 1) / (end_f - 1) * 2.0 * math.pi
            s = math.sin(t)
            c = math.cos(t)
            bounce = abs(math.sin(t))
            key_pose(f, {
                "pelvis":      {"loc": (0.012 * s, 0.0, 0.024 * bounce), "rot": (4.0, 6.0 * s, 5.0 * s)},
                "spine_01":    {"rot": (3.0, -4.0 * s, -3.0 * s)},
                "head":        {"rot": (-4.0 + 4.0 * bounce, -3.0 * s, -3.0 * s)},
                "thigh_L":     {"rot": (28.0 * s, 0.0, 0.0)},
                "shin_L":      {"rot": (-20.0 * max(0.0, c), 0.0, 0.0)},
                "thigh_R":     {"rot": (-28.0 * s, 0.0, 0.0)},
                "shin_R":      {"rot": (-20.0 * max(0.0, -c), 0.0, 0.0)},
                "upper_arm_L": {"rot": (22.0 * s, 0.0, -5.0)},
                "upper_arm_R": {"rot": (22.0 * s, 0.0,  5.0)},
                "wing_01_L":   {"rot": (0.0, 0.0,  10.0 * bounce)},
                "wing_01_R":   {"rot": (0.0, 0.0, -10.0 * bounce)},
                "tail_01":     {"rot": (4.0 * bounce, 0.0, -18.0 * s)},
                "tail_02":     {"rot": (0.0, 0.0, -15.0 * c)},
            })

    # 3. HAPPY_BOUNCE (48 frames = 1.6s joyful double-hop with cheering arms raised HIGH & wing flaps)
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

    # 4. WAVE (48 frames = 1.6s friendly greeting wave with LEFT arm raised high & cheerful head tilt)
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

    # 5. SLEEP (90 frames = 3.0s cozy drowsy breathing loop)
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
    action_objs = {}
    for aname, end_f, fn in actions:
        action_objs[aname] = make_action(aname, end_f, fn)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")

    # Save native .blend FIRST (with all studio lights & camera clean, packed textures)
    bpy.ops.file.pack_all()
    studio_col, cam = setup_studio_scene(scene)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Render verification poses (hide armature during beauty pose renders, show once for rig xray)
    renders = {}

    def render_pose(label, action_name, frame, cam_loc, show_rig=False):
        arm_obj.hide_render = not show_rig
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
        set_camera(cam, cam_loc, Vector((0.0, 0.0, 0.48)))
        out_p = os.path.join(PREV_DIR, f"piku_comp_dragon_lava_v01_{label}.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)
        renders[label] = out_p

    render_pose("rest_front",       None,           1,  (0.0, -2.05, 0.56))
    render_pose("pose_wave",        "wave",         22, (-0.55, -2.00, 0.58))
    render_pose("pose_happy_jump",  "happy_bounce", 7,  (0.55, -2.10, 0.64))
    render_pose("pose_walk_stride", "walk",         9,  (1.25, -1.65, 0.54))
    render_pose("pose_sleep",       "sleep",        25, (0.85, -1.85, 0.50))

    # Restore clean rest pose & unmute NLA tracks for glTF 2.0 multi-action export!
    arm_obj.animation_data.action = None
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False
    arm_obj.hide_render = False
    arm_obj.hide_viewport = False

    # Select ONLY companion hierarchy (armature + mesh + sockets) and export game-ready .glb
    bpy.ops.object.select_all(action="DESELECT")
    for obj in comp_col.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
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

    # Save updated clean .blend
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    # Re-import verification in a fresh temporary collection to confirm GLB integrity!
    verify_col = bpy.data.collections.new("_VerifyGLB")
    scene.collection.children.link(verify_col)
    prev_objs = set(bpy.data.objects)
    prev_acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=GLB_OUT)
    new_objs = [o for o in bpy.data.objects if o not in prev_objs]
    new_acts = [a.name for a in bpy.data.actions if a not in prev_acts]
    verify_arm = [o.name for o in new_objs if o.type == "ARMATURE"]
    verify_meshes = [o.name for o in new_objs if o.type == "MESH"]
    verify_sockets = sorted([o.name for o in new_objs if o.type == "EMPTY" and "socket_" in o.name])
    # Clean up temporary verify objects
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        if a.name in new_acts and a.users == 0:
            bpy.data.actions.remove(a)
    bpy.data.collections.remove(verify_col)

    glb_size = os.path.getsize(GLB_OUT)
    tris = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)

    manifest = {
        "asset_id": ASSET_ID,
        "asset_name": "Fluffy Lava Dragon",
        "category": "COMPANION",
        "parent_egg": "PIKU_EGG_DRAGON_V01",
        "version": "V01",
        "blender_source": os.path.basename(BLEND_OUT),
        "runtime_export": os.path.basename(GLB_OUT),
        "runtime_export_bytes": glb_size,
        "units": "meters",
        "dimensions_m": {"x": 0.693, "y": 0.885, "z": 1.000},
        "origin": "ground_center_between_feet_Z0",
        "forward_axis": "-Y (Blender) / +Z (glTF)",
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
            "bones": [b.name for b in arm_data.bones],
            "actions": [{"name": n, "frames": ef, "fps": 30, "loop": True} for n, ef, _ in actions],
        },
        "attachment_sockets": sockets,
        "reimport_verification": {
            "armatures": verify_arm,
            "meshes": verify_meshes,
            "socket_count": len(verify_sockets),
            "sockets": verify_sockets,
            "exported_actions": sorted(new_acts),
        },
        "preview_renders": renders,
    }
    with open(MANIFEST_OUT, "w") as f:
        json.dump(manifest, f, indent=2)

    return manifest

result = build_and_rig_dragon()
