"""
PIKU - Home Interactive 3D Props (Categories 07, 08, 09.7 & 14.3)
Builds 6 cohesive hand-painted 2.5D Blender assets matching the PIKU art direction:
  1. PIKU_FURN_TROPHY_SHELF_V01  - Carved warm-oak 2-tier Collectible Display Shelf w/ brass rails & gold star crest
  2. PIKU_TOY_BOUNCY_BALL_V01    - Glossy pastel 6-panel Starlight Bouncy Fetch Ball w/ raised star emblems
  3. PIKU_FOOD_CUPCAKE_V01       - Starlight Berry Cupcake w/ swirled frosting, sprinkles & glossy cherry
  4. PIKU_FOOD_HONEY_APPLE_V01   - Honey-Glazed Orchard Apple w/ golden caramel drizzle & leaf
  5. PIKU_FOOD_DONUT_V01         - Sprinkle Cloud Frosted Donut w/ glossy strawberry icing
  6. PIKU_FOOD_SMOOTHIE_V01      - Meadow Berry Smoothie Cup w/ whipped cream swirl & striped straw
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as lib

EXPORT_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "exports")
BLEND_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "props")
PREVIEW_DIR = os.path.join(PROJECT_ROOT, "assets", "blender", "renders", "home_props")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(BLEND_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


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


def make_mat(name, rgb, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0):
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


def render_preview(out_png, cam_loc=(1.4, -1.6, 0.95), target=(0.0, 0.0, 0.45), size=768, bg_rgb=(0.98, 0.95, 0.91)):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.12

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*bg_rgb, 1.0)
        bg.inputs["Strength"].default_value = 1.0

    def add_light(name, loc, rot, energy, color, sz=1.8):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = sz
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot
        return lo

    lights = [
        add_light("Key", (2.1, -2.0, 2.5), (math.radians(48), 0, math.radians(42)), 145, (1.0, 0.95, 0.88), 2.2),
        add_light("Fill", (-2.0, -1.2, 1.5), (math.radians(60), 0, math.radians(-50)), 60, (0.88, 0.93, 1.0), 2.5),
        add_light("Rim", (0.0, 2.3, 1.9), (math.radians(-50), 0, 0), 75, (1.0, 0.90, 0.72), 2.0),
    ]

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 48
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(cam_loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    bpy.data.objects.remove(cam_obj, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)


def add_star_mesh(name, radius_outer, radius_inner, depth, loc, mat, rot=(math.pi * 0.5, 0, 0)):
    bm = bmesh.new()
    pts_front = []
    pts_back = []
    for i in range(10):
        a = i * (math.pi / 5) + math.pi / 2
        r = radius_outer if i % 2 == 0 else radius_inner
        pts_front.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, depth * 0.5)))
        pts_back.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, -depth * 0.5)))
    cf = bm.verts.new((0, 0, depth * 0.65))
    cb = bm.verts.new((0, 0, -depth * 0.65))
    for i in range(10):
        j = (i + 1) % 10
        bm.faces.new((pts_front[i], pts_front[j], cf))
        bm.faces.new((pts_back[j], pts_back[i], cb))
        bm.faces.new((pts_front[j], pts_front[i], pts_back[i], pts_back[j]))
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    make_smooth(obj)
    obj.data.materials.append(mat)
    return obj


# =========================================================================
# 1. COLLECTIBLE TROPHY & TREASURE DISPLAY SHELF (6 slots: y=0.49 & y=0.86)
# =========================================================================
def build_trophy_shelf():
    clear_scene()
    mat_wood = lib.make_stylized_mat(
        "ShelfWoodWarm", "painted_wood", (0.48, 0.27, 0.13), (0.70, 0.44, 0.22), (0.86, 0.62, 0.34), roughness=0.68
    )
    mat_wood_dark = lib.make_stylized_mat(
        "ShelfWoodDark", "painted_wood", (0.30, 0.16, 0.08), (0.46, 0.26, 0.13), (0.60, 0.38, 0.19), roughness=0.72
    )
    mat_back = lib.make_stylized_mat(
        "ShelfBackCream", "painted_stucco", (0.86, 0.78, 0.64), (0.96, 0.90, 0.79), (0.99, 0.95, 0.87), roughness=0.82
    )
    mat_brass = make_mat("ShelfBrass", (0.94, 0.72, 0.22), roughness=0.26, metallic=0.80)
    mat_velvet = make_mat("ShelfVelvetPad", (0.76, 0.24, 0.34), roughness=0.86)

    def add_box(name, size, loc, mat, bev=0.012):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        o = bpy.context.active_object
        o.name = name
        o.scale = size
        bpy.ops.object.transform_apply(scale=True)
        add_bevel(o, bev, 2)
        make_smooth(o)
        lib.auto_uv_box(o, 1.4)
        lib.apply_vertex_gradient(o, (0.78, 0.72, 0.76), (1.08, 1.05, 0.98))
        o.data.materials.append(mat)
        return o

    # Sturdy base plinth + 4 chunky bun feet
    add_box("ShelfBase", (1.04, 0.34, 0.09), (0, 0, 0.085), mat_wood_dark, 0.016)
    for sx in (-0.42, 0.42):
        for sy in (-0.11, 0.11):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.048, location=(sx, sy, 0.032))
            ft = bpy.context.active_object
            ft.name = f"ShelfFoot_{sx}_{sy}"
            ft.scale = (1.15, 1.15, 0.72)
            bpy.ops.object.transform_apply(scale=True)
            make_smooth(ft)
            ft.data.materials.append(mat_wood_dark)

    # Warm cream arched back panel
    add_box("ShelfBackPanel", (0.94, 0.035, 0.92), (0, 0.135, 0.56), mat_back, 0.008)

    # Left & Right chunky carved side uprights
    for sx in (-0.48, 0.48):
        add_box(f"ShelfSide_{sx}", (0.065, 0.31, 0.94), (sx, 0.0, 0.57), mat_wood, 0.014)

    # 2 Display Shelves with generous 0.30m headroom each: Mid (z=0.38), Top (z=0.72) + Crown Moulding (z=1.06)
    add_box("ShelfBoardMid", (0.98, 0.31, 0.045), (0, -0.005, 0.38), mat_wood, 0.010)
    add_box("ShelfBoardTop", (0.98, 0.31, 0.045), (0, -0.005, 0.72), mat_wood, 0.010)
    add_box("ShelfCrown", (1.08, 0.35, 0.065), (0, -0.005, 1.06), mat_wood_dark, 0.016)

    # Decorative carved arch header sitting cleanly ABOVE the crown (never poking into top shelf!)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.22, depth=0.055, location=(0, 0.08, 1.095))
    crest = bpy.context.active_object
    crest.name = "ShelfCrestArch"
    crest.rotation_euler = (math.pi * 0.5, 0, 0)
    crest.scale = (1.15, 0.30, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(crest)
    lib.auto_uv_box(crest, 1.5)
    lib.apply_vertex_gradient(crest, (0.80, 0.74, 0.74), (1.08, 1.05, 0.98))
    crest.data.materials.append(mat_wood)

    add_star_mesh("ShelfCrestStar", 0.085, 0.042, 0.028, (0, 0.045, 1.155), mat_brass)

    # 6 Plush circular velvet coaster pads on the 2 display shelves (z=0.405 & z=0.745)
    for row_z in (0.405, 0.745):
        for col_x in (-0.30, 0.0, 0.30):
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.105, depth=0.014, location=(col_x, -0.02, row_z))
            pad = bpy.context.active_object
            pad.name = f"TrophyPad_{row_z:.2f}_{col_x:.2f}"
            make_smooth(pad)
            pad.data.materials.append(mat_velvet)
            bpy.ops.mesh.primitive_torus_add(
                major_segments=24, minor_segments=10, major_radius=0.106, minor_radius=0.007, location=(col_x, -0.02, row_z + 0.004)
            )
            ring = bpy.context.active_object
            ring.name = f"TrophyRing_{row_z:.2f}_{col_x:.2f}"
            make_smooth(ring)
            ring.data.materials.append(mat_brass)

    # Slender brass front gallery bars along Mid & Top shelves
    for bar_z in (0.435, 0.775):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.007, depth=0.90, location=(0, -0.145, bar_z))
        bar = bpy.context.active_object
        bar.name = f"BrassRail_{bar_z:.2f}"
        bar.rotation_euler = (0, math.pi * 0.5, 0)
        make_smooth(bar)
        bar.data.materials.append(mat_brass)
        for px in (-0.42, 0.0, 0.42):
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.007, depth=0.045, location=(px, -0.145, bar_z - 0.018))
            post = bpy.context.active_object
            post.name = f"BrassPost_{bar_z:.2f}_{px}"
            make_smooth(post)
            post.data.materials.append(mat_brass)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_FURN_TROPHY_SHELF_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_FURN_TROPHY_SHELF_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_trophy_shelf.png"), (1.25, -1.75, 0.88), (0, 0, 0.56))
    print("[OK] PIKU_FURN_TROPHY_SHELF_V01")


# =========================================================================
# 2. INTERACTIVE 3D BOUNCY BALL (6-panel pastel striped + raised gold stars)
# =========================================================================
def build_bouncy_ball():
    clear_scene()
    mats = [
        make_mat("BallCoral", (0.98, 0.44, 0.46), roughness=0.22),
        make_mat("BallCream", (0.99, 0.95, 0.86), roughness=0.24),
        make_mat("BallSky", (0.34, 0.78, 0.98), roughness=0.22),
        make_mat("BallGold", (1.0, 0.82, 0.24), roughness=0.20, metallic=0.18),
        make_mat("BallMint", (0.40, 0.88, 0.66), roughness=0.22),
        make_mat("BallLilac", (0.74, 0.54, 0.98), roughness=0.22),
    ]
    mat_star = make_mat("BallStarGold", (1.0, 0.84, 0.22), roughness=0.18, metallic=0.35)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=0.115, location=(0, 0, 0.115))
    ball = bpy.context.active_object
    ball.name = "StarlightBouncyBall"
    for m in mats:
        ball.data.materials.append(m)
    # Color 6 crisp beach-ball wedges around Z axis!
    for poly in ball.data.polygons:
        c = poly.center
        ang = (math.atan2(c.y, c.x) + math.pi) / (2 * math.pi)
        wedge = int(ang * 6) % 6
        poly.material_index = wedge
        poly.use_smooth = True

    # Cute white/gold polar caps
    for pz in (0.002, 0.228):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.032, location=(0, 0, pz))
        cap = bpy.context.active_object
        cap.name = f"BallCap_{pz:.2f}"
        cap.scale = (1.0, 1.0, 0.28)
        bpy.ops.object.transform_apply(scale=True)
        make_smooth(cap)
        cap.data.materials.append(mat_star)

    # 3 raised golden star badges around the equator
    for si in range(3):
        a = si * (2 * math.pi / 3) + 0.3
        loc = (math.cos(a) * 0.114, math.sin(a) * 0.114, 0.115)
        st = add_star_mesh(f"BallStar_{si}", 0.032, 0.015, 0.012, loc, mat_star, rot=(math.pi * 0.5, 0, a - math.pi * 0.5))

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_TOY_BOUNCY_BALL_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_TOY_BOUNCY_BALL_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_bouncy_ball.png"), (0.38, -0.46, 0.28), (0, 0, 0.115))
    print("[OK] PIKU_TOY_BOUNCY_BALL_V01")


# =========================================================================
# 3. INDIVIDUAL 3D FOOD PROPS (Cupcake, Honey Apple, Donut, Smoothie)
# =========================================================================
def build_food_cupcake():
    clear_scene()
    mat_wrap = make_mat("CupcakeWrap", (0.98, 0.72, 0.42), roughness=0.68)
    mat_cake = make_mat("CupcakeSponge", (0.90, 0.68, 0.42), roughness=0.80)
    mat_frost = make_mat("CupcakeFrostPink", (0.99, 0.62, 0.78), roughness=0.36)
    mat_cherry = make_mat("CupcakeCherry", (0.92, 0.14, 0.22), roughness=0.14)
    mat_sprinkles = [
        make_mat("SprinkleGold", (1.0, 0.84, 0.20), roughness=0.28),
        make_mat("SprinkleMint", (0.38, 0.90, 0.68), roughness=0.28),
        make_mat("SprinkleSky", (0.36, 0.76, 1.0), roughness=0.28),
    ]

    # Fluted cupcake liner
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.068, radius2=0.092, depth=0.088, location=(0, 0, 0.044))
    wrap = bpy.context.active_object
    wrap.name = "CupcakeLiner"
    for v in wrap.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.02:
            flute = 1.0 + 0.045 * math.sin(ang * 14)
            v.co.x *= flute
            v.co.y *= flute
    wrap.data.update()
    make_smooth(wrap)
    wrap.data.materials.append(mat_wrap)

    # Muffin dome
    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=14, radius=0.092, location=(0, 0, 0.092))
    cake = bpy.context.active_object
    cake.name = "CupcakeSponge"
    cake.scale = (1.0, 1.0, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(cake)
    cake.data.materials.append(mat_cake)

    # 3-tier creamy swirled pink frosting
    for tier, (z, r_maj, r_min) in enumerate([(0.118, 0.070, 0.028), (0.152, 0.048, 0.024), (0.180, 0.024, 0.018)]):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=28, minor_segments=12, major_radius=r_maj, minor_radius=r_min, location=(0, 0, z)
        )
        sw = bpy.context.active_object
        sw.name = f"FrostSwirl_{tier}"
        make_smooth(sw)
        sw.data.materials.append(mat_frost)

    # Glossy cherry + curved stem on top
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.026, location=(0, 0, 0.212))
    ch = bpy.context.active_object
    ch.name = "CupcakeCherry"
    make_smooth(ch)
    ch.data.materials.append(mat_cherry)

    # Colorful sprinkles popping visibly on the outside of the pink frosting swirl!
    for i in range(14):
        a = i * (2 * math.pi / 14)
        r = 0.096 if i % 2 == 0 else 0.070
        z = 0.130 if i % 2 == 0 else 0.164
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0065, depth=0.020, location=(math.cos(a) * r, math.sin(a) * r, z))
        sp = bpy.context.active_object
        sp.name = f"Sprinkle_{i}"
        sp.rotation_euler = (0.7, 0.5 * (i % 3 - 1), a)
        make_smooth(sp)
        sp.data.materials.append(mat_sprinkles[i % 3])

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_FOOD_CUPCAKE_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_FOOD_CUPCAKE_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_food_cupcake.png"), (0.36, -0.44, 0.28), (0, 0, 0.11))
    print("[OK] PIKU_FOOD_CUPCAKE_V01")


def build_food_honey_apple():
    clear_scene()
    mat_apple = make_mat("AppleRed", (0.94, 0.22, 0.24), roughness=0.20)
    mat_honey = make_mat("AppleHoneyGlaze", (0.99, 0.72, 0.14), roughness=0.14)
    mat_stem = make_mat("AppleStem", (0.44, 0.24, 0.12), roughness=0.72)
    mat_leaf = make_mat("AppleLeaf", (0.24, 0.72, 0.28), roughness=0.48)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.098, location=(0, 0, 0.095))
    ap = bpy.context.active_object
    ap.name = "HoneyAppleBody"
    for v in ap.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        # Classic plump apple dimple at top & bottom + wider shoulders
        if v.co.z > 0.02:
            v.co.x *= 1.04
            v.co.y *= 1.04
            v.co.z -= 0.032 * math.exp(-(r / 0.042) ** 2)
        elif v.co.z < -0.02:
            v.co.x *= 0.88
            v.co.y *= 0.88
    ap.data.update()
    make_smooth(ap)
    ap.data.materials.append(mat_apple)

    # Smooth sculpted caramel-honey crown + glossy teardrop drips (ZERO jagged edges!)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.098, location=(0, 0, 0.145))
    glaze = bpy.context.active_object
    glaze.name = "HoneyGlazeCap"
    glaze.scale = (0.86, 0.86, 0.42)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(glaze)
    glaze.data.materials.append(mat_honey)

    for di in range(8):
        da = di * (2 * math.pi / 8)
        drip_len = 0.024 + (di % 3) * 0.014
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=12, ring_count=10, radius=0.016, location=(math.cos(da) * 0.088, math.sin(da) * 0.088, 0.142 - drip_len)
        )
        dr = bpy.context.active_object
        dr.name = f"HoneyDrip_{di}"
        dr.scale = (0.85, 0.85, 1.45)
        bpy.ops.object.transform_apply(scale=True)
        make_smooth(dr)
        dr.data.materials.append(mat_honey)

    # Stem & leaf
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.011, depth=0.065, location=(0, 0, 0.195))
    stem = bpy.context.active_object
    stem.name = "AppleStem"
    stem.rotation_euler = (0.14, 0.18, 0)
    make_smooth(stem)
    stem.data.materials.append(mat_stem)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.042, location=(0.042, 0.0, 0.202))
    leaf = bpy.context.active_object
    leaf.name = "AppleLeaf"
    leaf.scale = (1.35, 0.65, 0.22)
    leaf.rotation_euler = (0.25, -0.35, 0.25)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(leaf)
    leaf.data.materials.append(mat_leaf)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_FOOD_HONEY_APPLE_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_FOOD_HONEY_APPLE_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_food_apple.png"), (0.36, -0.44, 0.28), (0, 0, 0.11))
    print("[OK] PIKU_FOOD_HONEY_APPLE_V01")


def build_food_donut():
    clear_scene()
    mat_dough = make_mat("DonutDough", (0.90, 0.66, 0.36), roughness=0.72)
    mat_icing = make_mat("DonutIcing", (0.98, 0.46, 0.68), roughness=0.22)
    sprinkles = [
        make_mat("DonutSp1", (1.0, 0.86, 0.22), roughness=0.25),
        make_mat("DonutSp2", (0.36, 0.86, 0.98), roughness=0.25),
        make_mat("DonutSp3", (0.98, 0.98, 0.98), roughness=0.25),
    ]

    bpy.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=18, major_radius=0.072, minor_radius=0.040, location=(0, 0, 0.040)
    )
    dough = bpy.context.active_object
    dough.name = "DonutRing"
    make_smooth(dough)
    dough.data.materials.append(mat_dough)

    bpy.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=16, major_radius=0.072, minor_radius=0.036, location=(0, 0, 0.052)
    )
    icing = bpy.context.active_object
    icing.name = "DonutFrosting"
    icing.scale = (1.02, 1.02, 0.78)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(icing)
    icing.data.materials.append(mat_icing)

    for i in range(14):
        a = i * (2 * math.pi / 14)
        r = 0.068 + (0.014 if i % 2 == 0 else -0.010)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.005, depth=0.018, location=(math.cos(a) * r, math.sin(a) * r, 0.080))
        sp = bpy.context.active_object
        sp.name = f"DonutSprinkle_{i}"
        sp.rotation_euler = (math.pi * 0.5, 0.15, a + 0.6)
        make_smooth(sp)
        sp.data.materials.append(sprinkles[i % 3])

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_FOOD_DONUT_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_FOOD_DONUT_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_food_donut.png"), (0.34, -0.38, 0.30), (0, 0, 0.045))
    print("[OK] PIKU_FOOD_DONUT_V01")


def build_food_smoothie():
    clear_scene()
    mat_cup = make_mat("SmoothieBerry", (0.84, 0.34, 0.72), roughness=0.22)
    mat_lid = make_mat("SmoothieCream", (0.99, 0.96, 0.90), roughness=0.45)
    mat_straw = make_mat("SmoothieStraw", (0.32, 0.82, 0.96), roughness=0.30)
    mat_berry = make_mat("SmoothieTopBerry", (0.96, 0.20, 0.32), roughness=0.18)

    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.056, radius2=0.074, depth=0.145, location=(0, 0, 0.073))
    cup = bpy.context.active_object
    cup.name = "SmoothieCup"
    make_smooth(cup)
    cup.data.materials.append(mat_cup)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=22, ring_count=14, radius=0.072, location=(0, 0, 0.146))
    cream = bpy.context.active_object
    cream.name = "SmoothieWhippedTop"
    cream.scale = (1.0, 1.0, 0.62)
    bpy.ops.object.transform_apply(scale=True)
    make_smooth(cream)
    cream.data.materials.append(mat_lid)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.009, depth=0.11, location=(0.020, 0, 0.205))
    straw = bpy.context.active_object
    straw.name = "SmoothieStraw"
    straw.rotation_euler = (0.0, 0.24, 0.0)
    make_smooth(straw)
    straw.data.materials.append(mat_straw)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.022, location=(-0.022, -0.015, 0.184))
    ber = bpy.context.active_object
    ber.name = "SmoothieBerryGarnish"
    make_smooth(ber)
    ber.data.materials.append(mat_berry)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "PIKU_FOOD_SMOOTHIE_V01.blend"))
    export_glb(os.path.join(EXPORT_DIR, "PIKU_FOOD_SMOOTHIE_V01.glb"))
    render_preview(os.path.join(PREVIEW_DIR, "preview_food_smoothie.png"), (0.38, -0.44, 0.30), (0, 0, 0.12))
    print("[OK] PIKU_FOOD_SMOOTHIE_V01")


if __name__ == "__main__":
    build_trophy_shelf()
    build_bouncy_ball()
    build_food_cupcake()
    build_food_honey_apple()
    build_food_donut()
    build_food_smoothie()
    print("[ALL DONE] 6 Home Interactive 3D Props built & rendered!")
