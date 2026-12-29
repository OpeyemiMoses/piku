"""
PIKU: Hand-Painted 2.5D Fantasy Diary Book + Swappable Luxury Shop Furniture Pack
Uses the exact approved hand-painted 2.5D storybook texture system (`piku_stylized_world_lib.py`).

Models built:
  1. PIKU_PROP_FANTASY_DIARY_V01.glb   - Embossed Emerald Leather Fantasy Diary with brass corners, starlight crest & velvet ribbon
  2. PIKU_FURN_VELVET_ARMCHAIR_V01.glb - Berry-Rose Velvet Wingback Armchair with brass legs & buttercream pillow
  3. PIKU_FURN_MOONSTONE_LAMP_V01.glb  - Arched Brass Crescent Floor Lamp with glowing pearlescent moonstone lantern globe
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

sys.path.insert(0, os.path.dirname(__file__))
import piku_stylized_world_lib as sw

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku"
EXPORTS_DIR = os.path.join(BASE_DIR, "assets", "blender", "exports")
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "item-icons")
os.makedirs(EXPORTS_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)


def add_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), uv_scale=1.1, grad=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    sw.auto_uv_box(obj, scale=uv_scale)
    if grad:
        sw.apply_vertex_gradient(obj, bot_tint=(0.82, 0.79, 0.85), top_tint=(1.08, 1.06, 0.99))
    else:
        sw.apply_vertex_gradient(obj, bot_tint=(0.95, 0.94, 0.92), top_tint=(1.04, 1.03, 1.00))
    return obj


def mk_box(sx, sy, sz, bevel=0.025, segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0 and len(bm.edges) > 0:
        b = min(bevel, min(sx, sy, sz) * 0.36)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type="OFFSET", segments=segs, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def mk_cyl(r_bot, r_top, h, segs=22, bevel=0.012):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h)
    if bevel > 0:
        end_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        if end_edges:
            b = min(bevel, min(r_bot, r_top, h * 0.35) * 0.42)
            if b > 0.001:
                bmesh.ops.bevel(bm, geom=end_edges, offset=b, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def mk_sphere(r, u=22, v=14, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def mk_tube(points, radius, segs=12):
    bm = bmesh.new()
    rings = []
    for idx, p in enumerate(points):
        if idx == 0:
            t = (points[1] - points[0]).normalized()
        elif idx == len(points) - 1:
            t = (points[-1] - points[-2]).normalized()
        else:
            t = (points[idx + 1] - points[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            ring.append(bm.verts.new(p + (u * math.cos(ang) + v * math.sin(ang)) * radius))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def make_mats():
    m = {}
    m["emerald_leather"] = sw.make_stylized_mat("FD_Emerald", "painted_wood", (0.10, 0.34, 0.25), (0.17, 0.49, 0.37), (0.28, 0.65, 0.50), roughness=0.54)
    m["parchment"] = sw.make_stylized_mat("FD_Parchment", "painted_rock", (0.86, 0.80, 0.67), (0.95, 0.91, 0.80), (0.99, 0.96, 0.89), roughness=0.72)
    m["brass"] = sw.make_stylized_mat("FD_Brass", "painted_rock", (0.72, 0.52, 0.16), (0.91, 0.72, 0.28), (1.00, 0.87, 0.50), roughness=0.26, metallic=0.80)
    m["ruby_ribbon"] = sw.make_stylized_mat("FD_RubyRibbon", "painted_rock", (0.64, 0.14, 0.22), (0.84, 0.24, 0.34), (0.96, 0.42, 0.50), roughness=0.58)
    m["berry_velvet"] = sw.make_stylized_mat("FD_BerryVelvet", "painted_rock", (0.48, 0.14, 0.26), (0.68, 0.22, 0.38), (0.86, 0.38, 0.54), roughness=0.74)
    m["butter_pillow"] = sw.make_stylized_mat("FD_ButterPillow", "painted_rock", (0.86, 0.70, 0.28), (0.98, 0.88, 0.52), (1.00, 0.96, 0.76), roughness=0.68)
    m["oak_dark"] = sw.make_stylized_mat("FD_OakDark", "painted_wood", (0.28, 0.15, 0.08), (0.44, 0.26, 0.14), (0.60, 0.38, 0.22), roughness=0.62)
    m["moonstone_glow"] = sw.make_stylized_mat(
        "FD_Moonstone",
        "painted_rock",
        (0.88, 0.90, 0.98),
        (0.98, 0.95, 0.84),
        (1.00, 0.98, 0.92),
        roughness=0.18,
        emission=(1.0, 0.93, 0.74),
        emission_strength=1.15,
    )
    m["star_gem"] = sw.make_stylized_mat(
        "FD_StarGem",
        "painted_waterfall",
        (0.28, 0.64, 0.92),
        (0.52, 0.84, 0.98),
        (0.84, 0.96, 1.00),
        roughness=0.16,
        emission=(0.45, 0.82, 1.0),
        emission_strength=0.75,
    )
    return m


# ==============================================================================
# 1. FANTASY LEATHER DIARY BOOK
# ==============================================================================
def build_fantasy_diary(m):
    # Slightly tilted upright display angle (resting proudly at 18deg)
    # Thick parchment page block
    add_obj("Diary_Pages", mk_box(0.68, 0.16, 0.92, 0.016, 2), m["parchment"], loc=(0.02, 0.0, 0.50))
    # Front & Back embossed emerald leather covers
    add_obj("Diary_FrontCover", mk_box(0.76, 0.045, 0.98, 0.018, 3), m["emerald_leather"], loc=(0.0, -0.10, 0.50))
    add_obj("Diary_BackCover", mk_box(0.76, 0.045, 0.98, 0.018, 3), m["emerald_leather"], loc=(0.0, 0.10, 0.50))
    # Rounded leather spine with 5 raised storybook spine ribs!
    add_obj("Diary_Spine", mk_cyl(0.125, 0.125, 0.98, 18, 0.018), m["emerald_leather"], loc=(-0.36, 0.0, 0.50))
    for rz in (0.14, 0.32, 0.50, 0.68, 0.86):
        add_obj(f"Diary_SpineRib_{rz:.2f}", mk_cyl(0.138, 0.138, 0.042, 18, 0.01), m["brass"], loc=(-0.36, 0.0, rz), grad=False)

    # Ornate brass corner clasps on front cover
    for sx in (-1, 1):
        for sz in (-1, 1):
            add_obj(f"Diary_Corner_{sx}_{sz}", mk_box(0.15, 0.058, 0.15, 0.015, 2), m["brass"], loc=(sx * 0.31, -0.105, 0.50 + sz * 0.42), grad=False)
    # Brass border frame inlay + central glowing starlight medallion on front cover!
    add_obj("Diary_FrameTop", mk_box(0.56, 0.02, 0.032, 0.008, 2), m["brass"], loc=(0.02, -0.126, 0.86), grad=False)
    add_obj("Diary_FrameBot", mk_box(0.56, 0.02, 0.032, 0.008, 2), m["brass"], loc=(0.02, -0.126, 0.14), grad=False)
    add_obj("Diary_FrameL", mk_box(0.032, 0.02, 0.72, 0.008, 2), m["brass"], loc=(-0.24, -0.126, 0.50), grad=False)
    add_obj("Diary_FrameR", mk_box(0.032, 0.02, 0.72, 0.008, 2), m["brass"], loc=(0.28, -0.126, 0.50), grad=False)
    # Center starlight medallion & glowing sapphire gem
    add_obj("Diary_CrestRing", mk_cyl(0.18, 0.18, 0.035, 24, 0.01), m["brass"], loc=(0.02, -0.13, 0.54), rot=(math.pi / 2, 0, 0), grad=False)
    add_obj("Diary_CrestGem", mk_sphere(0.10, 18, 12, sx=1.0, sy=0.45, sz=1.18), m["star_gem"], loc=(0.02, -0.145, 0.54), grad=False)
    # 4 Brass star points radiating from the gem
    for a in (0, math.pi / 2, math.pi, 1.5 * math.pi):
        add_obj(f"Diary_StarPt_{a:.1f}", mk_box(0.05, 0.028, 0.12, 0.008, 2), m["brass"], loc=(0.02 + math.sin(a) * 0.16, -0.135, 0.54 + math.cos(a) * 0.16), rot=(0, a, 0), grad=False)
    # Side leather strap & brass lock buckle
    add_obj("Diary_ClaspStrap", mk_box(0.16, 0.24, 0.11, 0.018, 2), m["brass"], loc=(0.38, 0.0, 0.50), grad=False)
    # Flowing ruby velvet bookmark ribbon peeking out the bottom!
    add_obj("Diary_Ribbon", mk_box(0.085, 0.018, 0.26, 0.006, 2), m["ruby_ribbon"], loc=(0.12, -0.02, 0.06), rot=(0.22, 0.12, 0.0), grad=False)


# ==============================================================================
# 2. BERRY VELVET WINGBACK ARMCHAIR (Swappable Luxury Furniture)
# ==============================================================================
def build_velvet_armchair(m):
    # Turned brass & dark oak feet
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_obj(f"VChair_Leg_{sx}_{sy}", mk_cyl(0.042, 0.062, 0.24, 16, 0.01), m["brass"], loc=(sx * 0.42, sy * 0.36, 0.12), grad=False)
    # Sculpted oak plinth frame + plush tufted berry velvet seat cushion
    add_obj("VChair_Base", mk_box(1.06, 0.92, 0.18, 0.04, 3), m["oak_dark"], loc=(0.0, 0.0, 0.30))
    add_obj("VChair_Seat", mk_box(0.92, 0.86, 0.22, 0.085, 4), m["berry_velvet"], loc=(0.0, -0.04, 0.48))
    # Tall cozy wingback backrest + curved ear wings
    add_obj("VChair_Back", mk_box(1.02, 0.24, 1.08, 0.09, 4), m["berry_velvet"], loc=(0.0, 0.38, 0.96), rot=(-0.10, 0, 0))
    add_obj("VChair_BackCrown", mk_sphere(0.46, 20, 12, sx=1.12, sy=0.34, sz=0.42), m["berry_velvet"], loc=(0.0, 0.42, 1.46))
    for side in (-1, 1):
        # Rolled velvet armrests + sculpted side wings
        add_obj(f"VChair_Arm_{side}", mk_box(0.22, 0.84, 0.44, 0.085, 4), m["berry_velvet"], loc=(side * 0.48, -0.02, 0.64))
        add_obj(f"VChair_Wing_{side}", mk_box(0.18, 0.36, 0.56, 0.065, 3), m["berry_velvet"], loc=(side * 0.47, 0.24, 1.12), rot=(0, 0, side * 0.18))
        # Gleaming brass tack stud trim along the front arms
        for tz in (0.48, 0.60, 0.72):
            add_obj(f"VChair_Stud_{side}_{tz:.2f}", mk_sphere(0.022, 10, 8), m["brass"], loc=(side * 0.48, -0.44, tz), grad=False)
    # Cozy embroidered buttercream throw pillow nestled in the chair!
    add_obj("VChair_Pillow", mk_sphere(0.26, 18, 12, sx=1.18, sy=0.52, sz=0.98), m["butter_pillow"], loc=(0.0, 0.16, 0.76), rot=(-0.22, 0.0, 0.12))


# ==============================================================================
# 3. MOONSTONE LANTERN FLOOR LAMP (Swappable Luxury Furniture)
# ==============================================================================
def build_moonstone_lamp(m):
    # Ornate tiered brass floor pedestal base
    add_obj("MLamp_BaseBot", mk_cyl(0.32, 0.28, 0.08, 24, 0.02), m["brass"], loc=(0.0, 0.0, 0.04), grad=False)
    add_obj("MLamp_BaseTop", mk_cyl(0.22, 0.12, 0.12, 22, 0.02), m["brass"], loc=(0.0, 0.0, 0.13), grad=False)
    # Gracefully arched crescent brass shepherd's-hook stem!
    pts = [
        Vector((0.0, 0.0, 0.16)),
        Vector((0.0, 0.02, 0.95)),
        Vector((0.0, 0.06, 1.65)),
        Vector((0.0, -0.08, 2.02)),
        Vector((0.0, -0.34, 2.04)),
        Vector((0.0, -0.44, 1.88)),
    ]
    add_obj("MLamp_ArchStem", mk_tube(pts, 0.036, 14), m["brass"], grad=False)
    # Decorative brass crescent moon ornament near the crest!
    add_obj("MLamp_Crescent", mk_sphere(0.14, 16, 12, sx=0.35, sy=1.0, sz=1.0), m["brass"], loc=(0.0, -0.18, 2.16), grad=False)
    # Hanging brass lantern cap + luminous pearlescent moonstone globe!
    add_obj("MLamp_Cap", mk_cyl(0.18, 0.04, 0.12, 20, 0.016), m["brass"], loc=(0.0, -0.44, 1.80), grad=False)
    add_obj("MLamp_Globe", mk_sphere(0.22, 22, 16, sx=1.0, sy=1.0, sz=1.12), m["moonstone_glow"], loc=(0.0, -0.44, 1.56), grad=False)
    add_obj("MLamp_Finial", mk_cyl(0.07, 0.018, 0.12, 16, 0.01), m["brass"], loc=(0.0, -0.44, 1.28), grad=False)


SPECS = [
    ("PIKU_PROP_FANTASY_DIARY_V01", "fantasy_diary", build_fantasy_diary, 2.1, 0.50),
    ("PIKU_FURN_VELVET_ARMCHAIR_V01", "velvet_armchair", build_velvet_armchair, 3.1, 0.48),
    ("PIKU_FURN_MOONSTONE_LAMP_V01", "moonstone_lamp", build_moonstone_lamp, 3.6, 0.52),
]


def setup_render(mesh_objs, cam_dist, cam_z_ratio):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Base Contrast"
    except Exception:
        pass

    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in mesh_objs:
        for co in o.bound_box:
            wc = o.matrix_world @ Vector(co)
            mn.x, mn.y, mn.z = min(mn.x, wc.x), min(mn.y, wc.y), min(mn.z, wc.z)
            mx.x, mx.y, mx.z = max(mx.x, wc.x), max(mx.y, wc.y), max(mx.z, wc.z)
    ctr = (mn + mx) * 0.5
    ctr.z = mn.z + (mx.z - mn.z) * cam_z_ratio

    cam_data = bpy.data.cameras.new("DecorCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("DecorCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = ctr + Vector((cam_dist * 0.56, -cam_dist * 0.85, cam_dist * 0.30))
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    for lname, ltype, energy, color, loc, rot in [
        ("KeySun", "SUN", 3.4, (1.0, 0.96, 0.88), (4, -5, 7), (0.65, 0.15, -0.55)),
        ("FillArea", "AREA", 95.0, (0.85, 0.93, 1.0), (-4, -3, 4), (1.05, 0.0, -0.78)),
        ("RimArea", "AREA", 105.0, (1.0, 0.92, 0.78), (2, 5, 5), (0.95, 0.0, 2.75)),
    ]:
        ld = bpy.data.lights.new(lname, ltype)
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(lname, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = Euler(rot)

    if scene.world is None:
        scene.world = bpy.data.worlds.new("DecorWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.96, 0.94, 0.90, 1.0)
        bg.inputs[1].default_value = 0.65


def build_all():
    out = []
    for asset_id, slug, fn, dist, zr in SPECS:
        clear_scene()
        mats = make_mats()
        fn(mats)
        mesh_objs = [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]
        bpy.context.view_layer.update()

        glb_path = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format="GLB",
            use_selection=False,
            export_apply=False,
            export_yup=True,
            export_image_format="WEBP",
            export_image_quality=86,
        )
        assert os.path.exists(glb_path) and os.path.getsize(glb_path) > 4096

        setup_render(mesh_objs, dist, zr)
        icon_path = os.path.join(ICONS_DIR, f"{slug}.png")
        bpy.context.scene.render.filepath = icon_path
        bpy.ops.render.render(write_still=True)
        out.append({"asset_id": asset_id, "glb_kb": round(os.path.getsize(glb_path) / 1024.0, 1), "icon": icon_path})
    return out


if __name__ == "__main__":
    print(build_all())
