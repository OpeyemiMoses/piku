"""
PIKU Christmas Finale & Starlight New Year 2027 3D Assets Pack (6 Hand-Painted 2.5D GLBs + Transparent Icons)
Built with `piku_stylized_world_lib.py` to match the warm 2.5D storybook aesthetic.

Assets:
  1. PIKU_FEST_SNOW_GLOBE_V01.glb      (2026 Winter Snow Globe - Christmas Grand Pedestal Trophy)
  2. PIKU_FEST_GINGERBREAD_V01.glb     (Spiced Gingerbread Cookie - Limited Christmas Treat)
  3. PIKU_FEST_PEPPERMINT_COCOA_V01.glb (Peppermint Hot Cocoa - Limited Christmas Drink)
  4. PIKU_FEST_NEW_YEAR_BELL_V01.glb   (Golden New Year Wishing Bell - 3D World Landmark Shrine)
  5. PIKU_FEST_STAR_LANTERN_V01.glb    (2027 Starlight Lantern Trophy - New Year Grand Pedestal Trophy)
  6. PIKU_FEST_GOLDEN_MOCHI_V01.glb    (Golden New Year Mochi - Limited New Year Treat)
"""
import math
import os
import shutil
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as sw

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku"
EXPORTS_DIR = os.path.join(BASE_DIR, "assets", "blender", "exports")
PUBLIC_MODELS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "models")
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "item-icons")
QC_DIR = os.path.join(BASE_DIR, "assets", "blender", "previews", "holiday_pack_qc")

for d in (EXPORTS_DIR, PUBLIC_MODELS_DIR, ICONS_DIR, QC_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for c in list(bpy.data.curves):
        bpy.data.curves.remove(c, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)
    for lgt in list(bpy.data.lights):
        bpy.data.lights.remove(lgt, do_unlink=True)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam, do_unlink=True)


def add_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), uv_scale=1.2, grad=True, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if parent is not None:
        obj.parent = parent
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    sw.auto_uv_box(obj, scale=uv_scale)
    if grad:
        sw.apply_vertex_gradient(obj, bot_tint=(0.86, 0.82, 0.86), top_tint=(1.06, 1.05, 1.01))
    return obj


def mk_box(sx, sy, sz, bevel=0.02, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect="EDGES", clamp_overlap=True)
    return bm


def mk_cyl(r_bot, r_top, depth, segs=24, bevel=0.01):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=depth)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return bm


def mk_sphere(r, u=22, v=14, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def mk_torus(major_r, minor_r, major_segs=28, minor_segs=10):
    bm = bmesh.new()
    rings = []
    for i in range(major_segs):
        t = (i / major_segs) * math.tau
        ct, st = math.cos(t), math.sin(t)
        ring = []
        for j in range(minor_segs):
            p = (j / minor_segs) * math.tau
            cp, sp = math.cos(p), math.sin(p)
            r = major_r + minor_r * cp
            ring.append(bm.verts.new((r * ct, r * st, minor_r * sp)))
        rings.append(ring)
    for i in range(major_segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new([r0[j], r1[j], r1[jn], r0[jn]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def make_holiday_materials():
    m = {}
    m["walnut"] = sw.make_stylized_mat("Hol_Walnut", "painted_wood", (0.28, 0.14, 0.08), (0.44, 0.24, 0.13), (0.62, 0.38, 0.22), roughness=0.52)
    m["cedar"] = sw.make_stylized_mat("Hol_Cedar", "painted_wood", (0.48, 0.27, 0.14), (0.68, 0.42, 0.22), (0.85, 0.62, 0.38), roughness=0.58)
    m["gold"] = sw.make_stylized_mat("Hol_Gold", "painted_rock", (0.78, 0.56, 0.14), (0.96, 0.78, 0.28), (1.00, 0.92, 0.56), roughness=0.22, metallic=0.82)
    m["crimson"] = sw.make_stylized_mat("Hol_Crimson", "painted_rock", (0.64, 0.09, 0.14), (0.86, 0.16, 0.20), (0.98, 0.38, 0.38), roughness=0.34)
    m["pine"] = sw.make_stylized_mat("Hol_Pine", "painted_foliage", (0.09, 0.30, 0.18), (0.16, 0.48, 0.28), (0.30, 0.66, 0.40), roughness=0.58)
    m["snow"] = sw.make_stylized_mat("Hol_Snow", "painted_rock", (0.86, 0.92, 0.98), (0.95, 0.98, 1.00), (1.00, 1.00, 1.00), roughness=0.36)
    m["cream"] = sw.make_stylized_mat("Hol_Cream", "painted_rock", (0.90, 0.85, 0.76), (0.98, 0.95, 0.88), (1.00, 0.99, 0.95), roughness=0.34)
    m["ginger"] = sw.make_stylized_mat("Hol_Ginger", "painted_thatch", (0.56, 0.30, 0.12), (0.76, 0.46, 0.20), (0.90, 0.64, 0.34), roughness=0.66)
    m["cocoa"] = sw.make_stylized_mat("Hol_Cocoa", "painted_rock", (0.20, 0.10, 0.05), (0.34, 0.18, 0.10), (0.50, 0.28, 0.16), roughness=0.22)
    m["mint"] = sw.make_stylized_mat("Hol_Mint", "painted_rock", (0.34, 0.78, 0.68), (0.54, 0.92, 0.82), (0.80, 0.99, 0.94), roughness=0.32)
    m["tangerine"] = sw.make_stylized_mat("Hol_Tangerine", "painted_rock", (0.86, 0.38, 0.05), (0.98, 0.56, 0.12), (1.00, 0.76, 0.32), roughness=0.36)
    m["lantern_glow"] = sw.make_stylized_mat("Hol_LanternGlow", "painted_rock", (0.98, 0.74, 0.20), (1.00, 0.88, 0.46), (1.00, 0.97, 0.78), roughness=0.20, emission=(1.0, 0.82, 0.34), emission_strength=1.15)
    m["star_glow"] = sw.make_stylized_mat("Hol_StarGlow", "painted_rock", (0.98, 0.84, 0.28), (1.00, 0.93, 0.58), (1.00, 0.99, 0.86), roughness=0.16, emission=(1.0, 0.90, 0.44), emission_strength=1.35)
    m["mochi"] = sw.make_stylized_mat("Hol_Mochi", "painted_rock", (0.92, 0.90, 0.86), (0.99, 0.98, 0.95), (1.00, 1.00, 1.00), roughness=0.40)

    # Translucent crystal snow-globe glass dome
    glass = bpy.data.materials.new("Hol_CrystalGlass")
    glass.use_nodes = True
    bsdf = glass.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.84, 0.94, 1.0, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.06
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = 0.26
        if "IOR" in bsdf.inputs:
            bsdf.inputs["IOR"].default_value = 1.45
    glass.blend_method = "BLEND" if hasattr(glass, "blend_method") else "OPAQUE"
    m["glass"] = glass
    return m


def ground_and_export(asset_id, icon_slug, cam_mult=2.45, cam_elev=0.55, is_landmark=False):
    bpy.context.view_layer.update()
    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
    pts = [o.matrix_world @ Vector(c) for o in mesh_objs for c in o.bound_box]
    min_z = min(p.z for p in pts)
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) * 0.5
    cy = (min(p.y for p in pts) + max(p.y for p in pts)) * 0.5
    roots = [o for o in bpy.data.objects if o.parent is None and o.type in ("MESH", "EMPTY")]
    for r in roots:
        r.location.x -= cx
        r.location.y -= cy
        r.location.z -= min_z
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        if obj.type in ("MESH", "EMPTY"):
            obj.select_set(True)

    out_path = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    pub_path = os.path.join(PUBLIC_MODELS_DIR, f"{asset_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
        export_materials="EXPORT",
    )
    if os.path.realpath(out_path) != os.path.realpath(pub_path):
        shutil.copy2(out_path, pub_path)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    world = scene.world or bpy.data.worlds.new("HolidayWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.98, 0.96, 0.92, 1.0)
        bg.inputs[1].default_value = 0.88

    ld1 = bpy.data.lights.new("KeySun", type="SUN")
    ld1.energy = 2.2
    lo1 = bpy.data.objects.new("KeySun", ld1)
    lo1.rotation_euler = (math.radians(40), 0, math.radians(26))
    scene.collection.objects.link(lo1)

    ld2 = bpy.data.lights.new("FillPt", type="POINT")
    ld2.energy = 42.0 if is_landmark else 14.0
    lo2 = bpy.data.objects.new("FillPt", ld2)
    lo2.location = (-3.0 if is_landmark else -1.3, -3.6 if is_landmark else -1.7, 2.6 if is_landmark else 1.4)
    scene.collection.objects.link(lo2)

    pts = [o.matrix_world @ Vector(c) for o in mesh_objs for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (mn + mx) * 0.5
    rad = max((mx - mn).length * 0.5, 0.25)

    cam_d = bpy.data.cameras.new("RenderCam")
    cam_d.lens = 48.0
    cam = bpy.data.objects.new("RenderCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = center + Vector((rad * 0.80, -rad * cam_mult, rad * cam_elev))
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()

    icon_path = os.path.join(ICONS_DIR, f"{icon_slug}.png")
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)

    scene.render.film_transparent = False
    qc_path = os.path.join(QC_DIR, f"{asset_id}.png")
    scene.render.filepath = qc_path
    bpy.ops.render.render(write_still=True)
    return {"asset_id": asset_id, "glb": out_path, "icon": icon_path, "qc": qc_path}


# 1. 2026 Winter Snow Globe (Christmas Grand Pedestal Trophy)
def build_snow_globe():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_SNOW_GLOBE_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Walnut & brass tiered pedestal base
    add_obj("BaseFoot", mk_cyl(0.24, 0.21, 0.08, 28, 0.015), m["walnut"], loc=(0, 0, 0.04), parent=root)
    add_obj("BaseRim", mk_torus(0.205, 0.018, 28, 10), m["gold"], loc=(0, 0, 0.095), parent=root)
    add_obj("BaseNeck", mk_cyl(0.195, 0.185, 0.055, 28, 0.01), m["crimson"], loc=(0, 0, 0.12), parent=root)
    add_obj("SnowFloor", mk_sphere(0.175, 20, 12, sx=1.0, sy=1.0, sz=0.28), m["snow"], loc=(0, 0, 0.155), parent=root)

    # Miniature festive evergreen tree inside globe
    add_obj("MiniTrunk", mk_cyl(0.025, 0.020, 0.07, 12, 0.004), m["walnut"], loc=(-0.03, 0.01, 0.19), parent=root)
    add_obj("PineT1", mk_cyl(0.115, 0.025, 0.11, 14, 0.008), m["pine"], loc=(-0.03, 0.01, 0.25), parent=root)
    add_obj("PineT2", mk_cyl(0.090, 0.018, 0.10, 14, 0.008), m["pine"], loc=(-0.03, 0.01, 0.32), parent=root)
    add_obj("PineT3", mk_cyl(0.062, 0.006, 0.09, 14, 0.005), m["pine"], loc=(-0.03, 0.01, 0.385), parent=root)
    add_obj("TreeStar", mk_sphere(0.026, 10, 8), m["star_glow"], loc=(-0.03, 0.01, 0.445), parent=root, grad=False)

    # Mini wrapped gift box beside tree
    add_obj("MiniGift", mk_box(0.075, 0.075, 0.068, 0.008, 2), m["crimson"], loc=(0.08, -0.04, 0.19), rot=(0, 0, 0.35), parent=root)
    add_obj("MiniRibbon", mk_box(0.080, 0.018, 0.074, 0.003, 1), m["gold"], loc=(0.08, -0.04, 0.192), rot=(0, 0, 0.35), parent=root)

    # Floating snow motes inside
    for idx, (sx, sy, sz) in enumerate([(-0.11, -0.05, 0.33), (0.10, 0.06, 0.36), (0.04, -0.10, 0.42), (-0.06, 0.09, 0.44), (0.12, -0.03, 0.28)]):
        add_obj(f"SnowMote_{idx}", mk_sphere(0.011, 8, 6), m["snow"], loc=(sx, sy, sz), parent=root, grad=False)

    # Crystal glass globe dome + gold finial collar
    add_obj("CrystalDome", mk_sphere(0.225, 28, 20), m["glass"], loc=(0, 0, 0.325), parent=root, grad=False)
    add_obj("BrassPlaque", mk_box(0.14, 0.025, 0.048, 0.006, 2), m["gold"], loc=(0, -0.21, 0.05), parent=root)
    return ground_and_export("PIKU_FEST_SNOW_GLOBE_V01", "fest_winter_snow_globe", cam_mult=2.35, cam_elev=0.48)


# 2. Spiced Gingerbread Cookie (Limited Christmas Treat)
def build_gingerbread():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_GINGERBREAD_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Festive scalloped porcelain plate
    add_obj("Plate", mk_cyl(0.24, 0.28, 0.032, 28, 0.008), m["cream"], loc=(0, 0, 0.016), parent=root)
    add_obj("PlateGoldRim", mk_torus(0.268, 0.009, 28, 8), m["gold"], loc=(0, 0, 0.032), parent=root)

    # Plump storybook gingerbread character standing upright facing -Y on the porcelain plate
    gb = bpy.data.objects.new("CookieBody", None)
    bpy.context.scene.collection.objects.link(gb)
    gb.location = Vector((0, 0, 0.23))
    gb.rotation_euler = Euler((math.radians(-14), 0, 0))
    gb.parent = root

    add_obj("Head", mk_sphere(0.088, 20, 14, sx=1.0, sy=0.38, sz=0.98), m["ginger"], loc=(0, 0, 0.14), parent=gb)
    add_obj("Torso", mk_sphere(0.095, 20, 14, sx=0.95, sy=0.38, sz=1.18), m["ginger"], loc=(0, 0, 0.0), parent=gb)
    add_obj("ArmL", mk_sphere(0.042, 14, 10, sx=1.8, sy=0.65, sz=0.85), m["ginger"], loc=(-0.12, 0, 0.045), rot=(0, -0.35, 0), parent=gb)
    add_obj("ArmR", mk_sphere(0.042, 14, 10, sx=1.8, sy=0.65, sz=0.85), m["ginger"], loc=(0.12, 0, 0.045), rot=(0, 0.35, 0), parent=gb)
    add_obj("LegL", mk_sphere(0.045, 14, 10, sx=0.85, sy=0.65, sz=1.75), m["ginger"], loc=(-0.055, 0, -0.14), rot=(0, 0.18, 0), parent=gb)
    add_obj("LegR", mk_sphere(0.045, 14, 10, sx=0.85, sy=0.65, sz=1.75), m["ginger"], loc=(0.055, 0, -0.14), rot=(0, -0.18, 0), parent=gb)

    # Royal icing eyes, smile, bow-tie, and candy buttons
    add_obj("EyeL", mk_sphere(0.014, 10, 8), m["snow"], loc=(-0.032, -0.034, 0.158), parent=gb, grad=False)
    add_obj("EyeR", mk_sphere(0.014, 10, 8), m["snow"], loc=(0.032, -0.034, 0.158), parent=gb, grad=False)
    add_obj("BowL", mk_sphere(0.022, 10, 8, sx=1.2, sy=0.5, sz=0.75), m["crimson"], loc=(-0.024, -0.036, 0.072), parent=gb, grad=False)
    add_obj("BowR", mk_sphere(0.022, 10, 8, sx=1.2, sy=0.5, sz=0.75), m["crimson"], loc=(0.024, -0.036, 0.072), parent=gb, grad=False)
    add_obj("Btn1", mk_sphere(0.016, 10, 8), m["mint"], loc=(0, -0.038, 0.025), parent=gb, grad=False)
    add_obj("Btn2", mk_sphere(0.016, 10, 8), m["crimson"], loc=(0, -0.038, -0.028), parent=gb, grad=False)
    return ground_and_export("PIKU_FEST_GINGERBREAD_V01", "fest_gingerbread_cookie", cam_mult=2.35, cam_elev=0.85)


# 3. Peppermint Hot Cocoa (Limited Christmas Drink)
def build_peppermint_cocoa():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_PEPPERMINT_COCOA_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Cozy festive crimson ceramic mug + gold rim + handle
    add_obj("MugBody", mk_cyl(0.15, 0.168, 0.28, 26, 0.018), m["crimson"], loc=(0, 0, 0.14), parent=root)
    add_obj("MugBand", mk_torus(0.162, 0.012, 26, 8), m["gold"], loc=(0, 0, 0.275), parent=root)
    add_obj("MugHandle", mk_torus(0.085, 0.022, 20, 10), m["crimson"], loc=(0.175, 0, 0.145), rot=(math.pi * 0.5, 0, 0), parent=root)
    add_obj("CocoaSurface", mk_cyl(0.145, 0.145, 0.02, 22, 0.004), m["cocoa"], loc=(0, 0, 0.258), parent=root, grad=False)

    # Whipped cream cloud swirl & mini marshmallows
    add_obj("WhipBase", mk_sphere(0.125, 20, 14, sx=1.0, sy=1.0, sz=0.62), m["cream"], loc=(0, 0, 0.295), parent=root)
    add_obj("WhipMid", mk_sphere(0.088, 18, 12, sx=1.0, sy=1.0, sz=0.72), m["cream"], loc=(0, 0, 0.35), parent=root)
    add_obj("WhipTop", mk_sphere(0.048, 14, 10, sx=0.9, sy=0.9, sz=1.1), m["cream"], loc=(0.01, 0, 0.398), parent=root)
    for idx, (mx, my, mz) in enumerate([(-0.075, -0.05, 0.285), (0.065, -0.06, 0.288), (-0.04, 0.08, 0.284)]):
        add_obj(f"Mallow_{idx}", mk_cyl(0.022, 0.022, 0.032, 12, 0.006), m["snow"], loc=(mx, my, mz), rot=(0.25, -0.2, idx), parent=root)

    # Candy cane peeking out of mug!
    cane = bpy.data.objects.new("CandyCane", None)
    bpy.context.scene.collection.objects.link(cane)
    cane.location = Vector((-0.07, -0.02, 0.32))
    cane.rotation_euler = Euler((0.15, -0.35, 0.2))
    cane.parent = root
    add_obj("CaneStem", mk_cyl(0.016, 0.016, 0.20, 12, 0.004), m["snow"], loc=(0, 0, 0.04), parent=cane)
    for idx, rz in enumerate((-0.02, 0.03, 0.08)):
        add_obj(f"CaneStripe_{idx}", mk_torus(0.0165, 0.005, 12, 6), m["crimson"], loc=(0, 0, rz), rot=(0.3, 0, 0), parent=cane, grad=False)
    add_obj("CaneHook", mk_torus(0.038, 0.015, 16, 8), m["crimson"], loc=(-0.038, 0, 0.145), rot=(math.pi * 0.5, 0, 0), parent=cane)
    return ground_and_export("PIKU_FEST_PEPPERMINT_COCOA_V01", "fest_peppermint_cocoa", cam_mult=2.45, cam_elev=0.55)


# 4. Golden New Year Wishing Bell Shrine (Full-Scale 3D Open-World & Garden Landmark!)
def build_new_year_bell_shrine():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_NEW_YEAR_BELL_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Raised wooden festival platform + crimson trim
    add_obj("DeckBase", mk_cyl(1.38, 1.28, 0.20, 28, 0.03), m["cedar"], loc=(0, 0, 0.10), parent=root)
    add_obj("DeckGoldRing", mk_torus(1.30, 0.045, 32, 10), m["gold"], loc=(0, 0, 0.20), parent=root)

    # Two sturdy vermilion shrine pillars + curved top beam
    for sx in (-0.88, 0.88):
        add_obj(f"Pillar_{sx}", mk_cyl(0.11, 0.095, 2.35, 18, 0.02), m["crimson"], loc=(sx, 0, 1.35), parent=root)
        add_obj(f"PillarCap_{sx}", mk_cyl(0.145, 0.135, 0.14, 18, 0.02), m["gold"], loc=(sx, 0, 0.28), parent=root)
    add_obj("CrossBeamLow", mk_box(2.18, 0.16, 0.16, 0.025, 2), m["crimson"], loc=(0, 0, 2.25), parent=root)
    add_obj("CrossBeamTop", mk_box(2.55, 0.24, 0.20, 0.035, 2), m["walnut"], loc=(0, 0, 2.58), parent=root)
    add_obj("RoofCrest", mk_box(2.62, 0.12, 0.12, 0.02, 2), m["gold"], loc=(0, 0, 2.72), parent=root)

    # Ornate Golden Wishing Bell hanging center!
    add_obj("BellChain", mk_cyl(0.035, 0.035, 0.55, 12, 0.005), m["gold"], loc=(0, 0, 2.02), parent=root)
    add_obj("BellCrown", mk_sphere(0.15, 18, 12), m["gold"], loc=(0, 0, 1.72), parent=root)
    add_obj("BellBody", mk_cyl(0.46, 0.24, 0.72, 28, 0.04), m["gold"], loc=(0, 0, 1.36), parent=root)
    add_obj("BellFlare", mk_torus(0.45, 0.065, 28, 12), m["gold"], loc=(0, 0, 1.00), parent=root)
    add_obj("BellClapper", mk_sphere(0.11, 14, 10), m["crimson"], loc=(0, 0, 0.94), parent=root)
    add_obj("StrikerRope", mk_cyl(0.028, 0.028, 0.52, 10, 0.005), m["crimson"], loc=(0, 0, 0.64), parent=root)
    add_obj("RopeTassel", mk_sphere(0.085, 14, 10, sx=0.85, sy=0.85, sz=1.35), m["gold"], loc=(0, 0, 0.36), parent=root)

    # Two glowing golden festival lanterns hanging from the eaves
    for sx in (-1.12, 1.12):
        add_obj(f"LanternCord_{sx}", mk_cyl(0.014, 0.014, 0.34, 8, 0.0), m["gold"], loc=(sx, 0, 2.34), parent=root)
        add_obj(f"LanternBody_{sx}", mk_sphere(0.22, 18, 14, sx=0.92, sy=0.92, sz=1.18), m["lantern_glow"], loc=(sx, 0, 1.98), parent=root, grad=False)
        add_obj(f"LanternTop_{sx}", mk_cyl(0.13, 0.13, 0.05, 16, 0.01), m["crimson"], loc=(sx, 0, 2.22), parent=root)
        add_obj(f"LanternBot_{sx}", mk_cyl(0.12, 0.12, 0.05, 16, 0.01), m["crimson"], loc=(sx, 0, 1.74), parent=root)
        add_obj(f"LanternTassel_{sx}", mk_cyl(0.035, 0.015, 0.18, 10, 0.005), m["crimson"], loc=(sx, 0, 1.62), parent=root)

    return ground_and_export("PIKU_FEST_NEW_YEAR_BELL_V01", "fest_new_year_bell", cam_mult=2.55, cam_elev=0.42, is_landmark=True)


# 5. 2027 Starlight Lantern Trophy (New Year Grand Pedestal Trophy)
def build_star_lantern_trophy():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_STAR_LANTERN_V01", None)
    bpy.context.scene.collection.objects.link(root)

    add_obj("TrophyBase", mk_cyl(0.21, 0.18, 0.07, 24, 0.016), m["walnut"], loc=(0, 0, 0.035), parent=root)
    add_obj("TrophyCollar", mk_torus(0.175, 0.018, 24, 10), m["gold"], loc=(0, 0, 0.075), parent=root)
    add_obj("TrophyStem", mk_cyl(0.035, 0.028, 0.14, 16, 0.006), m["gold"], loc=(0, 0, 0.14), parent=root)
    add_obj("LanternCore", mk_sphere(0.165, 12, 10, sx=0.96, sy=0.96, sz=1.18), m["star_glow"], loc=(0, 0, 0.34), parent=root, grad=False)
    # Sculpted golden origami ribs around glowing sky lantern
    for i in range(4):
        ang = (i / 4) * math.pi
        add_obj(f"LanternRib_{i}", mk_torus(0.178, 0.014, 24, 8), m["gold"], loc=(0, 0, 0.34), rot=(math.pi * 0.5, 0, ang), parent=root)
    add_obj("OrbitRing", mk_torus(0.235, 0.012, 28, 8), m["gold"], loc=(0, 0, 0.34), rot=(0.45, 0.35, 0), parent=root)
    add_obj("TopFinial", mk_sphere(0.042, 12, 10), m["crimson"], loc=(0, 0, 0.545), parent=root)
    add_obj("CrownStar", mk_sphere(0.032, 10, 8), m["star_glow"], loc=(0, 0, 0.60), parent=root, grad=False)
    return ground_and_export("PIKU_FEST_STAR_LANTERN_V01", "fest_2027_star_lantern", cam_mult=2.45, cam_elev=0.48)


# 6. Golden New Year Mochi (Limited New Year Treat)
def build_golden_mochi():
    clear_scene()
    m = make_holiday_materials()
    root = bpy.data.objects.new("PIKU_FEST_GOLDEN_MOCHI_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Lacquered crimson & cedar stand
    add_obj("StandFoot", mk_box(0.22, 0.22, 0.08, 0.012, 2), m["cedar"], loc=(0, 0, 0.04), parent=root)
    add_obj("StandTray", mk_box(0.32, 0.32, 0.035, 0.012, 2), m["crimson"], loc=(0, 0, 0.095), parent=root)
    add_obj("TrayTrim", mk_box(0.33, 0.33, 0.014, 0.005, 1), m["gold"], loc=(0, 0, 0.112), parent=root)

    # Tiered plump Kagami Mochi cushions + golden shimmer leaf + festive tangerine on top
    add_obj("MochiBottom", mk_sphere(0.145, 24, 16, sx=1.0, sy=1.0, sz=0.58), m["mochi"], loc=(0, 0, 0.185), parent=root)
    add_obj("MochiTop", mk_sphere(0.105, 22, 14, sx=1.0, sy=1.0, sz=0.60), m["mochi"], loc=(0, 0, 0.295), parent=root)
    add_obj("GoldRibbon", mk_torus(0.118, 0.010, 24, 8), m["gold"], loc=(0, 0, 0.245), parent=root)
    add_obj("Tangerine", mk_sphere(0.056, 18, 12, sx=1.05, sy=1.05, sz=0.88), m["tangerine"], loc=(0, 0, 0.388), parent=root)
    add_obj("Leaf", mk_sphere(0.036, 12, 8, sx=1.45, sy=0.6, sz=0.22), m["pine"], loc=(0.045, 0, 0.435), rot=(0, -0.35, 0.3), parent=root)
    return ground_and_export("PIKU_FEST_GOLDEN_MOCHI_V01", "fest_golden_mochi", cam_mult=2.40, cam_elev=0.55)


def build_all():
    builders = [
        build_snow_globe,
        build_gingerbread,
        build_peppermint_cocoa,
        build_new_year_bell_shrine,
        build_star_lantern_trophy,
        build_golden_mochi,
    ]
    out = [fn() for fn in builders]
    print("ALL 6 HOLIDAY FESTIVAL ASSETS BUILT:", len(out), flush=True)
    return out


if __name__ == "__main__":
    build_all()
