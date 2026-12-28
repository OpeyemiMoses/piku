"""
PIKU — Category 01.5 & 01.6: 3D Egg Lifecycle & Incubation Assets
Builds 3 cohesive hand-painted 2.5D Blender assets matching the PIKU art direction:
  1. PIKU_EGG_INCUBATION_NEST_V01   — Carved wooden pedestal + braided straw/twig nest
                                       + plush warm cushion + meadow leaves/blossoms
                                       + arched brass-and-wood warming lamp
  2. PIKU_EGG_CRACK_SHELL_V01       — 3 progressive glowing 3D zig-zag crack stages
                                       (CrackStage1, CrackStage2, CrackStage3) sized for 0.72m egg
  3. PIKU_EGG_BROKEN_HALVES_V01     — Thick-walled jagged ShellBottom, popping ShellTop,
                                       and 8 curved flying shell shards (Shard_0..Shard_7)
Also renders studio showcase previews so every asset can be visually inspected!
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as lib

EXPORT_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
BLEND_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "props")
PREVIEW_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "egg_lifecycle")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def egg_radius_at_z(z, height=0.72):
    """Plump, rounded Pixar-style egg silhouette matching our 12 PIKU eggs (zero pointy ends!)."""
    t = max(0.0, min(1.0, z / height))
    # Sphere-like roundness at bottom (power 0.50), gentle egg taper toward rounded crown
    s = math.sin(t * math.pi)
    taper = 1.08 - 0.30 * (t ** 1.15)
    return 0.272 * (s ** 0.52) * taper


def make_smooth(obj):
    if obj.type != "MESH":
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width=0.012, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def make_simple_pbr(name, rgb, roughness=0.52, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=False,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
        export_apply=True,
    )


def render_preview(out_png, cam_loc=(1.25, -1.45, 0.92), target=(0.0, 0.0, 0.34), size=768, bg_rgb=(0.98, 0.95, 0.90)):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.15

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*bg_rgb, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    # Key + fill + rim lights
    def add_light(name, ltype, loc, rot, energy, color, size_val=1.5):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == "AREA":
            ld.size = size_val
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot
        return lo

    lights = [
        add_light("Key", "AREA", (2.2, -2.0, 2.6), (math.radians(48), 0, math.radians(42)), 140, (1.0, 0.95, 0.86), 2.2),
        add_light("Fill", "AREA", (-2.2, -1.2, 1.6), (math.radians(60), 0, math.radians(-55)), 55, (0.85, 0.92, 1.0), 2.5),
        add_light("Rim", "AREA", (0.2, 2.4, 2.0), (math.radians(-52), 0, 0), 70, (1.0, 0.88, 0.70), 2.0),
    ]

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 48
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    # Clean up preview-only objects
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)


# =========================================================================
# 1. COZY INCUBATION NEST & WARMING LAMP PEDESTAL
# =========================================================================
def build_incubation_nest():
    clear_scene()

    # Hand-painted 2.5D materials from our stylized world library + cozy warm cushion/brass
    mat_wood = lib.make_stylized_mat(
        "NestPedestalWood", "painted_wood", (0.46, 0.26, 0.13), (0.68, 0.42, 0.21), (0.84, 0.59, 0.31), roughness=0.70
    )
    mat_straw = lib.make_stylized_mat(
        "NestWovenStraw", "painted_thatch", (0.68, 0.48, 0.21), (0.88, 0.69, 0.34), (0.97, 0.84, 0.50), roughness=0.84
    )
    mat_twig = lib.make_stylized_mat(
        "NestBraidedTwig", "painted_bark", (0.34, 0.19, 0.10), (0.54, 0.33, 0.17), (0.70, 0.47, 0.24), roughness=0.82
    )
    mat_cushion = make_simple_pbr("NestPlushCushion", (0.99, 0.84, 0.66), roughness=0.88)
    mat_quilt_trim = make_simple_pbr("NestQuiltRibbon", (0.94, 0.48, 0.44), roughness=0.62)
    mat_brass = make_simple_pbr("NestWarmBrass", (0.92, 0.64, 0.16), roughness=0.26, metallic=0.78)
    mat_bulb = make_simple_pbr(
        "NestLampGlow",
        (1.0, 0.90, 0.56),
        roughness=0.16,
        emission=(1.0, 0.78, 0.30),
        emission_strength=4.2,
    )
    mat_leaf = make_simple_pbr("NestMeadowLeaf", (0.20, 0.58, 0.22), roughness=0.56)
    mat_flower_pink = make_simple_pbr("NestBlossomPink", (0.98, 0.44, 0.62), roughness=0.50)
    mat_flower_cream = make_simple_pbr("NestBlossomCream", (0.72, 0.58, 0.98), roughness=0.50)
    mat_flower_center = make_simple_pbr("NestBlossomGold", (1.0, 0.78, 0.16), roughness=0.40)

    # 1a. Carved wooden circular pedestal base (z = 0.0 .. 0.075)
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.52, depth=0.055, location=(0, 0, 0.032))
    ped = bpy.context.active_object
    ped.name = "NestPedestalBase"
    add_bevel(ped, 0.014, 2)
    make_smooth(ped)
    lib.auto_uv_box(ped, 1.4)
    lib.apply_vertex_gradient(ped, (0.76, 0.70, 0.74), (1.08, 1.05, 0.98))
    ped.data.materials.append(mat_wood)

    # 6 cute chunky carved wooden pedestal feet around base rim
    for i in range(6):
        ang = i * (2 * math.pi / 6) + 0.26
        fx = math.cos(ang) * 0.44
        fy = math.sin(ang) * 0.44
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.055, location=(fx, fy, 0.022))
        foot = bpy.context.active_object
        foot.name = f"PedestalFoot_{i}"
        foot.scale = (1.15, 1.15, 0.46)
        bpy.ops.object.transform_apply(scale=True)
        make_smooth(foot)
        lib.auto_uv_box(foot, 1.8)
        lib.apply_vertex_gradient(foot, (0.72, 0.66, 0.70), (1.05, 1.02, 0.96))
        foot.data.materials.append(mat_wood)

    # Brass decorative trim ring around pedestal edge
    bpy.ops.mesh.primitive_torus_add(
        major_segments=44,
        minor_segments=14,
        major_radius=0.515,
        minor_radius=0.012,
        location=(0, 0, 0.052),
    )
    trim = bpy.context.active_object
    trim.name = "PedestalBrassTrim"
    make_smooth(trim)
    lib.apply_vertex_gradient(trim, (0.84, 0.78, 0.74), (1.10, 1.08, 1.02))
    trim.data.materials.append(mat_brass)

    # 1b. Sculpted woven nest bowl (lathe profile with organic wavy rim!)
    bm = bmesh.new()
    rings = 14
    segs = 44
    # Profile from outer bottom -> outer chunky wall -> rim -> inner concave well
    profile = [
        (0.02, 0.048),
        (0.30, 0.048),
        (0.43, 0.068),
        (0.47, 0.115),
        (0.45, 0.170),
        (0.41, 0.205),
        (0.35, 0.212),
        (0.29, 0.190),
        (0.24, 0.140),
        (0.18, 0.095),
        (0.08, 0.082),
        (0.005, 0.080),
    ]
    ring_verts = []
    for ri, (r, z) in enumerate(profile):
        row = []
        for si in range(segs):
            a = si * (2 * math.pi / segs)
            # Gentle organic basket weave wave on rim & outer walls
            wave_r = 0.012 * math.sin(a * 7 + ri * 0.9) + 0.007 * math.cos(a * 11 - ri * 0.6)
            wave_z = 0.009 * math.sin(a * 5 + 0.4) if 3 <= ri <= 7 else 0.0
            rr = max(0.004, r + (wave_r if r > 0.12 else 0.0))
            v = bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z + wave_z))
            row.append(v)
        ring_verts.append(row)
    for ri in range(len(ring_verts) - 1):
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((ring_verts[ri][si], ring_verts[ri][sn], ring_verts[ri + 1][sn], ring_verts[ri + 1][si]))
    bm.normal_update()
    me = bpy.data.meshes.new("WovenNestBowl")
    bm.to_mesh(me)
    bm.free()
    bowl = bpy.data.objects.new("WovenNestBowl", me)
    bpy.context.collection.objects.link(bowl)
    make_smooth(bowl)
    lib.auto_uv_box(bowl, 1.8)
    lib.apply_vertex_gradient(bowl, (0.72, 0.66, 0.70), (1.10, 1.06, 0.98))
    bowl.data.materials.append(mat_straw)

    # 1c. Chunky intertwined sculptural twigs hugging neatly around the nest wall (tangential, no poking spikes!)
    for ti in range(18):
        ang = ti * (2 * math.pi / 18)
        z_lvl = 0.098 + (ti % 3) * 0.034
        rad = 0.445 - (ti % 3) * 0.022
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.017, depth=0.22, location=(0, 0, 0))
        twig = bpy.context.active_object
        twig.name = f"NestTwig_{ti}"
        twig.location = (math.cos(ang) * rad, math.sin(ang) * rad, z_lvl)
        # Align tangentially around the circular rim
        twig.rotation_euler = (
            math.radians(86 + (ti % 3 - 1) * 6),
            0.0,
            ang,
        )
        make_smooth(twig)
        lib.auto_uv_box(twig, 2.2)
        lib.apply_vertex_gradient(twig, (0.72, 0.68, 0.70), (1.06, 1.04, 0.98))
        twig.data.materials.append(mat_twig if ti % 2 == 0 else mat_straw)

    # 1d. Plush scalloped buttercream incubation cushion nestled inside the bowl (top center z ~ 0.095)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=0.33, location=(0, 0, 0.12))
    cush = bpy.context.active_object
    cush.name = "NestPlushCushion"
    # Indent center gently so egg sits snugly in a soft dimple!
    for v in cush.data.vertices:
        r2 = math.hypot(v.co.x, v.co.y)
        v.co.z *= 0.34
        if v.co.z > 0.0:
            dimple = 0.052 * math.exp(-(r2 / 0.18) ** 2)
            puff = 0.028 * math.sin(math.atan2(v.co.y, v.co.x) * 8.0) * min(1.0, r2 / 0.25)
            v.co.z = v.co.z - dimple + puff * 0.30
    cush.data.update()
    make_smooth(cush)
    cush.data.materials.append(mat_cushion)

    # Soft coral-peach braided fabric piping ring clearly crowning the cushion edge
    bpy.ops.mesh.primitive_torus_add(
        major_segments=44,
        minor_segments=14,
        major_radius=0.295,
        minor_radius=0.025,
        location=(0, 0, 0.195),
    )
    piping = bpy.context.active_object
    piping.name = "NestCushionPiping"
    make_smooth(piping)
    piping.data.materials.append(mat_quilt_trim)

    # 1e. Cute meadow leaves & pastel blossoms tucked around front-left and back-right of the nest rim
    floral_spots = [
        (0.38, -0.20, 0.185, 0.4, True),
        (0.32, -0.28, 0.175, 0.9, False),
        (-0.36, -0.24, 0.182, -0.6, True),
        (0.28, 0.31, 0.188, 2.2, False),
        (-0.24, 0.35, 0.185, 2.8, True),
    ]
    for fi, (fx, fy, fz, rot_z, is_pink) in enumerate(floral_spots):
        # 2 leaves behind each blossom
        for side in (-1, 1):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.055, location=(0, 0, 0))
            lf = bpy.context.active_object
            lf.name = f"NestLeaf_{fi}_{side}"
            lf.scale = (1.35, 0.62, 0.18)
            bpy.ops.object.transform_apply(scale=True)
            lf.location = (
                fx + math.cos(rot_z + side * 0.7) * 0.045,
                fy + math.sin(rot_z + side * 0.7) * 0.045,
                fz - 0.012,
            )
            lf.rotation_euler = (math.radians(18 * side), math.radians(15), rot_z + side * 0.85)
            make_smooth(lf)
            lib.apply_vertex_gradient(lf, (0.76, 0.78, 0.76), (1.12, 1.12, 1.04))
            lf.data.materials.append(mat_leaf)

        # 5 petals + gold center
        p_mat = mat_flower_pink if is_pink else mat_flower_cream
        for pi in range(5):
            pa = pi * (2 * math.pi / 5)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.026, location=(0, 0, 0))
            pt = bpy.context.active_object
            pt.name = f"NestPetal_{fi}_{pi}"
            pt.scale = (1.0, 0.78, 0.42)
            bpy.ops.object.transform_apply(scale=True)
            pt.location = (fx + math.cos(pa) * 0.026, fy + math.sin(pa) * 0.026, fz + 0.010)
            make_smooth(pt)
            lib.apply_vertex_gradient(pt, (0.86, 0.82, 0.86), (1.10, 1.08, 1.05))
            pt.data.materials.append(p_mat)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.018, location=(fx, fy, fz + 0.018))
        ctr = bpy.context.active_object
        ctr.name = f"NestFlowerCenter_{fi}"
        make_smooth(ctr)
        lib.apply_vertex_gradient(ctr, (0.88, 0.80, 0.72), (1.12, 1.10, 1.02))
        ctr.data.materials.append(mat_flower_center)

    # 1f. Charming Arched Brass-and-Wood Egg Warming Lamp on the left-back side (never blocks front view!)
    lamp_base_x, lamp_base_y = -0.46, 0.16
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.068, depth=0.06, location=(lamp_base_x, lamp_base_y, 0.075))
    lb = bpy.context.active_object
    lb.name = "WarmLampBase"
    add_bevel(lb, 0.01, 2)
    make_smooth(lb)
    lib.apply_vertex_gradient(lb, (0.80, 0.76, 0.76), (1.10, 1.08, 1.02))
    lb.data.materials.append(mat_brass)

    # Smooth shepherd's-hook curved brass pole curving gracefully toward the egg top
    curve_data = bpy.data.curves.new("WarmLampArc", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.014
    curve_data.bevel_resolution = 6
    spline = curve_data.splines.new("BEZIER")
    pts = [
        (lamp_base_x, lamp_base_y, 0.095),
        (-0.56, 0.18, 0.56),
        (-0.50, 0.14, 0.96),
        (-0.34, 0.08, 0.92),
    ]
    spline.bezier_points.add(len(pts) - 1)
    for idx, p in enumerate(pts):
        bp = spline.bezier_points[idx]
        bp.co = Vector(p)
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    arc_obj = bpy.data.objects.new("WarmLampStem", curve_data)
    bpy.context.collection.objects.link(arc_obj)
    bpy.context.view_layer.objects.active = arc_obj
    arc_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    arc_mesh = bpy.context.active_object
    make_smooth(arc_mesh)
    lib.apply_vertex_gradient(arc_mesh, (0.82, 0.76, 0.74), (1.12, 1.08, 1.02))
    arc_mesh.data.materials.append(mat_brass)

    # Cozy scalloped lantern dome shade + warm glowing bulb hanging at (-0.34, 0.08, 0.84)
    shade_loc = (-0.34, 0.08, 0.855)
    bpy.ops.mesh.primitive_cone_add(
        vertices=20,
        radius1=0.095,
        radius2=0.030,
        depth=0.095,
        location=shade_loc,
    )
    shade = bpy.context.active_object
    shade.name = "WarmLampShade"
    shade.rotation_euler = (math.radians(-14), math.radians(22), 0)
    add_bevel(shade, 0.008, 2)
    make_smooth(shade)
    lib.apply_vertex_gradient(shade, (0.80, 0.74, 0.74), (1.12, 1.08, 1.02))
    shade.data.materials.append(mat_brass)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.048, location=(-0.325, 0.072, 0.812))
    bulb = bpy.context.active_object
    bulb.name = "WarmLampBulb"
    make_smooth(bulb)
    lib.apply_vertex_gradient(bulb, (1.0, 0.96, 0.88), (1.0, 1.0, 1.0))
    bulb.data.materials.append(mat_bulb)

    blend_path = os.path.join(BLEND_DIR, "PIKU_EGG_INCUBATION_NEST_V01.blend")
    glb_path = os.path.join(EXPORT_DIR, "PIKU_EGG_INCUBATION_NEST_V01.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    export_glb(glb_path)
    render_preview(
        os.path.join(PREVIEW_DIR, "preview_incubation_nest.png"),
        cam_loc=(1.15, -1.55, 0.96),
        target=(-0.06, 0.0, 0.36),
    )
    print(f"[OK] Exported {glb_path}")


# =========================================================================
# 2. PROGRESSIVE 3D GLOWING CRACK OVERLAY (CrackStage1, CrackStage2, CrackStage3)
# =========================================================================
def build_crack_tube(name, points_ang_z, thickness, mat, height=0.72):
    """Builds a smooth 3D glowing fissure ribbon hugging just outside the 0.72m egg shell."""
    curve_data = bpy.data.curves.new(name + "_curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = thickness
    curve_data.bevel_resolution = 4
    curve_data.use_fill_caps = True
    spline = curve_data.splines.new("POLY")
    spline.points.add(len(points_ang_z) - 1)
    for i, (ang_deg, z_frac) in enumerate(points_ang_z):
        a = math.radians(ang_deg)
        z = z_frac * height
        # Hug right against the plump 0.72m egg surface (+0.008m) so cracks glow cleanly
        r = egg_radius_at_z(z, height) + 0.008
        spline.points[i].co = (math.cos(a) * r, math.sin(a) * r, z, 1.0)
        # Taper ends neatly
        if i == 0 or i == len(points_ang_z) - 1:
            spline.points[i].radius = 0.25
        else:
            spline.points[i].radius = 1.0
    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.name = name
    make_smooth(mesh_obj)
    lib.apply_vertex_gradient(mesh_obj, (1.0, 0.92, 0.76), (1.0, 1.0, 1.0))
    mesh_obj.data.materials.append(mat)
    mesh_obj.select_set(False)
    return mesh_obj


def join_objects(objs, final_name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = final_name
    return res


def build_crack_shell():
    clear_scene()
    mat_crack_warm = make_simple_pbr(
        "EggCrackGlowWarm",
        (1.0, 0.72, 0.14),
        roughness=0.22,
        emission=(1.0, 0.66, 0.12),
        emission_strength=3.2,
    )
    mat_crack_hot = make_simple_pbr(
        "EggCrackGlowHot",
        (1.0, 0.86, 0.34),
        roughness=0.14,
        emission=(1.0, 0.82, 0.28),
        emission_strength=5.2,
    )

    # Note: In Blender -Y faces the front camera (+Z in Three.js glTF!).
    # So front of the egg is around angle = -90 deg (270 deg).
    s1_parts = [
        build_crack_tube(
            "S1_a",
            [(-102, 0.62), (-94, 0.57), (-85, 0.60), (-78, 0.54), (-70, 0.57)],
            0.0065,
            mat_crack_warm,
        ),
        build_crack_tube(
            "S1_b",
            [(-94, 0.57), (-90, 0.50), (-84, 0.46)],
            0.0052,
            mat_crack_warm,
        ),
    ]
    stage1 = join_objects(s1_parts, "CrackStage1")

    s2_parts = [
        build_crack_tube(
            "S2_left",
            [(-102, 0.62), (-115, 0.56), (-128, 0.61), (-142, 0.54), (-158, 0.59)],
            0.0072,
            mat_crack_warm,
        ),
        build_crack_tube(
            "S2_right",
            [(-70, 0.57), (-56, 0.52), (-42, 0.58), (-28, 0.53), (-14, 0.58)],
            0.0072,
            mat_crack_warm,
        ),
        build_crack_tube(
            "S2_upper",
            [(-85, 0.60), (-82, 0.68), (-88, 0.74), (-80, 0.80)],
            0.0056,
            mat_crack_warm,
        ),
        build_crack_tube(
            "S2_lower",
            [(-115, 0.56), (-110, 0.48), (-118, 0.41)],
            0.0054,
            mat_crack_warm,
        ),
    ]
    stage2 = join_objects(s2_parts, "CrackStage2")

    # Stage 3: Full radiant wrap-around zig-zag crack + crown splits ready to pop open!
    ring_pts = []
    for i in range(17):
        ang = -180 + i * 22.5
        zf = 0.57 + (0.045 if i % 2 == 0 else -0.042)
        ring_pts.append((ang, zf))
    s3_parts = [
        build_crack_tube("S3_ring", ring_pts, 0.0088, mat_crack_hot),
        build_crack_tube("S3_branch1", [(-56, 0.52), (-52, 0.43), (-60, 0.36)], 0.0062, mat_crack_hot),
        build_crack_tube("S3_branch2", [(-128, 0.61), (-132, 0.70), (-124, 0.78)], 0.0062, mat_crack_hot),
        build_crack_tube("S3_branch3", [(45, 0.57), (52, 0.68), (42, 0.76)], 0.0060, mat_crack_hot),
        build_crack_tube("S3_branch4", [(135, 0.57), (128, 0.46), (138, 0.38)], 0.0060, mat_crack_hot),
    ]
    stage3 = join_objects(s3_parts, "CrackStage3")

    blend_path = os.path.join(BLEND_DIR, "PIKU_EGG_CRACK_SHELL_V01.blend")
    glb_path = os.path.join(EXPORT_DIR, "PIKU_EGG_CRACK_SHELL_V01.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    export_glb(glb_path)

    # Add temporary preview egg inside cracks just for visual QC screenshot
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=24, radius=1.0, location=(0, 0, 0))
    dummy = bpy.context.active_object
    for v in dummy.data.vertices:
        t = (v.co.z + 1.0) * 0.5
        z = t * 0.72
        r = egg_radius_at_z(z, 0.72)
        ang = math.atan2(v.co.y, v.co.x)
        v.co = Vector((math.cos(ang) * r, math.sin(ang) * r, z))
    dummy.data.update()
    make_smooth(dummy)
    dummy.data.materials.append(make_simple_pbr("PreviewDummyEgg", (0.95, 0.84, 0.88), roughness=0.45))
    render_preview(
        os.path.join(PREVIEW_DIR, "preview_cracked_egg.png"),
        cam_loc=(0.0, -1.45, 0.52),
        target=(0.0, 0.0, 0.36),
        bg_rgb=(0.14, 0.12, 0.22),
    )
    print(f"[OK] Exported {glb_path}")


# =========================================================================
# 3. BROKEN SHELL HALVES (ShellBottom, ShellTop) + 8 FLYING SHARDS (Shard_0..7)
# =========================================================================
def zig_zag_split_z(ang, height=0.72):
    """Jagged cartoonish zig-zag crack equator around z ~ 54% of egg height."""
    # 7 crisp zig-zag teeth around the egg
    n = 7
    phase = ((ang % (2 * math.pi)) / (2 * math.pi)) * n
    frac = phase - math.floor(phase)
    tri = 2.0 * frac if frac < 0.5 else 2.0 * (1.0 - frac)
    return height * (0.48 + 0.11 * tri)


def build_egg_half(name, is_top, mat_outer, mat_inner, height=0.72, wall=0.022):
    bm = bmesh.new()
    segs = 42
    rings = 14

    # Clamp inner wall thickness smoothly near the rounded poles so inner shell never self-intersects!
    def shell_ring(t_param, is_inner=False):
        verts = []
        for si in range(segs):
            a = si * (2 * math.pi / segs)
            z_split = zig_zag_split_z(a, height)
            if is_top:
                # t_param: 0 at zig-zag seam -> 1 near top pole (0.992)
                t_eff = t_param * 0.96
                z_out = z_split + t_eff * (height - z_split)
                r_out = egg_radius_at_z(z_out, height)
                z = z_out - (wall * 0.72 * t_eff if is_inner else 0.0)
                r = max(0.004, r_out - (wall * (1.0 - 0.55 * t_eff) if is_inner else 0.0))
            else:
                # t_param: 0 near bottom pole -> 1 at zig-zag seam
                t_eff = 0.04 + t_param * 0.96
                z_out = t_eff * z_split
                r_out = egg_radius_at_z(z_out, height)
                z = z_out + (wall * 0.72 * (1.0 - t_eff) if is_inner else 0.0)
                r = max(0.004, r_out - (wall * (0.45 + 0.55 * t_eff) if is_inner else 0.0))
            verts.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        return verts

    outer_rings = [shell_ring(ri / rings, False) for ri in range(rings + 1)]
    inner_rings = [shell_ring(ri / rings, True) for ri in range(rings + 1)]

    # Outer surface (mat index 0)
    for ri in range(rings):
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((outer_rings[ri][si], outer_rings[ri][sn], outer_rings[ri + 1][sn], outer_rings[ri + 1][si]))
            f.material_index = 0

    # Inner surface (mat index 1, reversed winding)
    for ri in range(rings):
        for si in range(segs):
            sn = (si + 1) % segs
            f = bm.faces.new((inner_rings[ri][sn], inner_rings[ri][si], inner_rings[ri + 1][si], inner_rings[ri + 1][sn]))
            f.material_index = 1

    # Clean smooth pole caps (outer + inner, zero vertical spike!)
    if is_top:
        po = bm.verts.new((0.0, 0.0, height))
        pi = bm.verts.new((0.0, 0.0, height - wall * 0.85))
        for si in range(segs):
            sn = (si + 1) % segs
            fo = bm.faces.new((outer_rings[rings][si], outer_rings[rings][sn], po))
            fo.material_index = 0
            fi = bm.faces.new((inner_rings[rings][sn], inner_rings[rings][si], pi))
            fi.material_index = 1
    else:
        po = bm.verts.new((0.0, 0.0, 0.0))
        pi = bm.verts.new((0.0, 0.0, wall * 0.85))
        for si in range(segs):
            sn = (si + 1) % segs
            fo = bm.faces.new((outer_rings[0][sn], outer_rings[0][si], po))
            fo.material_index = 0
            fi = bm.faces.new((inner_rings[0][si], inner_rings[0][sn], pi))
            fi.material_index = 1

    # Thick rim cap along the jagged seam (index 0 if is_top else rings)
    seam_idx = 0 if is_top else rings
    for si in range(segs):
        sn = (si + 1) % segs
        if is_top:
            f = bm.faces.new((outer_rings[seam_idx][sn], outer_rings[seam_idx][si], inner_rings[seam_idx][si], inner_rings[seam_idx][sn]))
        else:
            f = bm.faces.new((outer_rings[seam_idx][si], outer_rings[seam_idx][sn], inner_rings[seam_idx][sn], inner_rings[seam_idx][si]))
        f.material_index = 1

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_outer)
    obj.data.materials.append(mat_inner)
    make_smooth(obj)
    return obj


def build_shell_shard(name, mat_outer, mat_inner, scale=1.0):
    """Curved polygonal broken eggshell piece centered at origin for flying physics."""
    bm = bmesh.new()
    # Irregular pentagon curved slightly like a real chunky eggshell piece
    pts = [
        (0.0, 0.055),
        (0.052, 0.018),
        (0.036, -0.044),
        (-0.038, -0.036),
        (-0.048, 0.022),
    ]
    outer_v = []
    inner_v = []
    for x, y in pts:
        x *= scale
        y *= scale
        curve_z = -(x * x + y * y) * 3.2
        outer_v.append(bm.verts.new((x, curve_z, y)))
        inner_v.append(bm.verts.new((x * 0.92, curve_z - 0.014, y * 0.92)))

    f_out = bm.faces.new(outer_v)
    f_out.material_index = 0
    f_in = bm.faces.new(list(reversed(inner_v)))
    f_in.material_index = 1
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        f_side = bm.faces.new((outer_v[j], outer_v[i], inner_v[i], inner_v[j]))
        f_side.material_index = 1
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_outer)
    obj.data.materials.append(mat_inner)
    make_smooth(obj)
    lib.apply_vertex_gradient(obj, (0.86, 0.82, 0.86), (1.08, 1.06, 1.02))
    return obj


def build_broken_halves():
    clear_scene()
    # Pure neutral pearlescent white outer so Three.js can tint it to match ANY of the 12 signature eggs!
    mat_outer = make_simple_pbr("EggShellOuterTintable", (0.98, 0.96, 0.95), roughness=0.38)
    mat_inner = make_simple_pbr("EggShellInnerCream", (1.0, 0.94, 0.84), roughness=0.62)

    shell_bottom = build_egg_half("ShellBottom", False, mat_outer, mat_inner)
    shell_top = build_egg_half("ShellTop", True, mat_outer, mat_inner)
    # Re-center ShellTop pivot nicely at its base seam so tilting/popping spins around its own center!
    for v in shell_top.data.vertices:
        v.co.z -= 0.44
    shell_top.data.update()
    shell_top.location = (0, 0, 0.44)

    shards = []
    for i in range(8):
        ang = i * (2 * math.pi / 8)
        sh = build_shell_shard(f"Shard_{i}", mat_outer, mat_inner, scale=0.85 + (i % 3) * 0.22)
        sh.location = (math.cos(ang) * 0.24, math.sin(ang) * 0.24, 0.40 + (i % 2) * 0.04)
        sh.rotation_euler = (0.3 * (i % 3 - 1), 0.25 * (i % 2), ang + math.pi * 0.5)
        shards.append(sh)

    blend_path = os.path.join(BLEND_DIR, "PIKU_EGG_BROKEN_HALVES_V01.blend")
    glb_path = os.path.join(EXPORT_DIR, "PIKU_EGG_BROKEN_HALVES_V01.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    export_glb(glb_path)

    # Pose popped-open burst just for the QC preview render!
    shell_top.location = (0.12, 0.05, 0.66)
    shell_top.rotation_euler = (math.radians(-26), math.radians(24), math.radians(18))
    for i, sh in enumerate(shards):
        ang = i * (2 * math.pi / 8)
        sh.location = (math.cos(ang) * 0.44, math.sin(ang) * 0.44, 0.52 + (i % 3) * 0.11)
        sh.rotation_euler = (0.8 + i * 0.4, 0.5 * i, ang)
    render_preview(
        os.path.join(PREVIEW_DIR, "preview_broken_halves.png"),
        cam_loc=(0.0, -1.75, 0.72),
        target=(0.0, 0.0, 0.42),
        bg_rgb=(0.94, 0.90, 0.98),
    )
    print(f"[OK] Exported {glb_path}")


if __name__ == "__main__":
    build_incubation_nest()
    build_crack_shell()
    build_broken_halves()
    print("[ALL DONE] Egg lifecycle assets built & previewed!")
