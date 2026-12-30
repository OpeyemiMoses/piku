import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
SOURCES_DIR = os.path.join(BASE_DIR, "sources")
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews", "home_sanctuary")
TEX_DIR = os.path.join(BASE_DIR, "textures", "home_sanctuary")

for d in (SOURCES_DIR, EXPORTS_DIR, MANIFESTS_DIR, PREVIEWS_DIR, TEX_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for db in (
        bpy.data.meshes, bpy.data.materials, bpy.data.images,
        bpy.data.cameras, bpy.data.lights, bpy.data.armatures, bpy.data.actions,
    ):
        for item in list(db):
            if item.users == 0:
                db.remove(item)


# ==================== HAND-PAINTED 2.5D TEXTURE GENERATORS ====================
def save_rgba_image(name, arr_rgba):
    H, W = arr_rgba.shape[:2]
    path = os.path.join(TEX_DIR, f"{name}.png")
    img = bpy.data.images.new(name=name, width=W, height=H, alpha=True)
    img.pixels.foreach_set(np.clip(arr_rgba, 0.0, 1.0).ravel().astype(np.float32))
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img, path


def make_wood_plank_tex(name="piku_wood_honey_oak_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    grain = (
        0.5 * np.sin(y * 95.0 + 2.8 * np.sin(x * 14.0))
        + 0.3 * np.sin(y * 210.0 + 1.4 * np.cos(x * 26.0))
        + 0.2 * np.sin(x * 40.0)
    )
    planks = 6
    plank_idx = np.floor(y * planks)
    plank_frac = (y * planks) % 1.0
    stagger = (plank_idx % 2) * 0.48
    x_seam = ((x + stagger) * 2.0) % 1.0
    seam_h = (plank_frac < 0.025) | (plank_frac > 0.975)
    seam_v = (x_seam < 0.012) | (x_seam > 0.988)
    tone_var = 0.92 + 0.08 * np.sin(plank_idx * 2.3 + 0.5)

    r = (0.62 + 0.045 * grain) * tone_var
    g = (0.40 + 0.032 * grain) * tone_var
    b = (0.22 + 0.020 * grain) * tone_var

    seam = seam_h | seam_v
    r = np.where(seam, r * 0.55, r)
    g = np.where(seam, g * 0.52, g)
    b = np.where(seam, b * 0.48, b)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return save_rgba_image(name, rgba)


def make_plaster_wall_tex(name="piku_wall_buttercream_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    soft = 0.015 * np.sin(x * 19.0 + y * 13.0) + 0.010 * np.cos(x * 37.0 - y * 29.0)
    grad = 0.05 * (1.0 - y)
    r = 0.92 - grad * 0.35 + soft
    g = 0.85 - grad * 0.55 + soft
    b = 0.72 - grad * 0.85 + soft
    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return save_rgba_image(name, rgba)


def make_woven_rug_tex(name="piku_woven_rug_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    braid = 0.032 * np.sin(ang * 54.0 + rad * 42.0) + 0.018 * np.cos(rad * 150.0)

    r = np.full_like(rad, 0.89)
    g = np.full_like(rad, 0.81)
    b = np.full_like(rad, 0.67)

    bands = [
        (0.24, 0.40, (0.34, 0.54, 0.38)),  # rich sage
        (0.40, 0.52, (0.85, 0.61, 0.22)),  # warm ochre gold
        (0.52, 0.64, (0.92, 0.85, 0.72)),  # warm cream
        (0.64, 0.80, (0.76, 0.34, 0.25)),  # warm terracotta
        (0.80, 1.15, (0.26, 0.44, 0.31)),  # deep forest sage border
    ]
    for r0, r1, (cr, cg, cb) in bands:
        m = (rad >= r0) & (rad < r1)
        r = np.where(m, cr, r)
        g = np.where(m, cg, g)
        b = np.where(m, cb, b)

    stitch = (rad > 0.69) & (rad < 0.75) & (np.sin(ang * 24.0) > 0.55)
    r = np.where(stitch, 0.94, r + braid)
    g = np.where(stitch, 0.87, g + braid)
    b = np.where(stitch, 0.74, b + braid)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return save_rgba_image(name, rgba)


def make_ceramic_pot_tex(name="piku_ceramic_pot_512", size=512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    r = np.full_like(y, 0.72)
    g = np.full_like(y, 0.32)
    b = np.full_like(y, 0.20)
    cream_band = y > 0.56
    r = np.where(cream_band, 0.91, r)
    g = np.where(cream_band, 0.84, g)
    b = np.where(cream_band, 0.71, b)
    wave = np.abs(y - (0.56 + 0.036 * np.sin(x * math.pi * 16.0))) < 0.028
    r = np.where(wave, 0.25, r)
    g = np.where(wave, 0.46, g)
    b = np.where(wave, 0.30, b)
    dots = (np.abs(y - 0.72) < 0.026) & (np.sin(x * math.pi * 16.0) > 0.72)
    r = np.where(dots, 0.86, r)
    g = np.where(dots, 0.60, g)
    b = np.where(dots, 0.18, b)
    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return save_rgba_image(name, rgba)


def make_wall_art_tex(name="piku_wall_botanical_art_256", size=256):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    dx = (x - 0.5) * 2.0
    dy = (y - 0.5) * 2.0
    # Warm sunlit sage-cream background with a stylized golden crescent moon & botanical leaf sprig
    r = np.full_like(x, 0.88)
    g = np.full_like(x, 0.82)
    b = np.full_like(x, 0.69)

    # Soft sky arch inside frame
    sky = (dx * dx * 1.3 + (dy - 0.05) ** 2) < 0.68
    r = np.where(sky, 0.74, r)
    g = np.where(sky, 0.84, g)
    b = np.where(sky, 0.76, b)

    # Stylized green hills
    hill = dy < (-0.18 + 0.14 * np.sin(dx * 3.0))
    r = np.where(hill & sky, 0.35, r)
    g = np.where(hill & sky, 0.56, g)
    b = np.where(hill & sky, 0.38, b)

    # Warm golden sun / moon orb
    sun = ((dx - 0.18) ** 2 + (dy - 0.28) ** 2) < 0.045
    r = np.where(sun, 0.94, r)
    g = np.where(sun, 0.74, g)
    b = np.where(sun, 0.32, b)

    rgba = np.stack([r, g, b, np.ones_like(r)], axis=-1)
    return save_rgba_image(name, rgba)


def make_mat_solid(name, color, roughness=0.78, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_mat_tex(name, img, roughness=0.80, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def link_to_col(obj, col, root_empty=None):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    if root_empty is not None and obj is not root_empty:
        obj.parent = root_empty


def create_asset_root(asset_id):
    col = bpy.data.collections.new(asset_id)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(f"{asset_id}_Root", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.25
    col.objects.link(root)
    return col, root


def add_bevel_smooth(obj, width=0.015, segments=3):
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = width
    bev.segments = segments
    bev.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=bev.name)
    bpy.ops.object.shade_smooth()


def auto_uv_box(obj, scale=1.0):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    for poly in me.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * scale + 0.5, v.y * scale + 0.5)
            elif ax >= ay:
                uv_layer[li].uv = (v.y * scale + 0.5, v.z * scale + 0.5)
            else:
                uv_layer[li].uv = (v.x * scale + 0.5, v.z * scale + 0.5)


def auto_uv_cylindrical(obj):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    zs = [v.co.z for v in me.vertices]
    zmin, zmax = min(zs), max(zs)
    zh = max(zmax - zmin, 1e-4)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            u = (math.atan2(v.y, v.x) / (2.0 * math.pi)) + 0.5
            w = (v.z - zmin) / zh
            uv_layer[li].uv = (u, w)


def auto_uv_planar_top(obj, radius):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_layer = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv_layer[li].uv = (v.x / (2.0 * radius) + 0.5, v.y / (2.0 * radius) + 0.5)


def setup_studio(scene, target_z=0.45, cam_loc=(1.4, -1.6, 1.15), bg_color=(0.91, 0.86, 0.78)):
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = 0.25

    if not scene.world:
        scene.world = bpy.data.worlds.new("PIKU_HomeWorld")
    scene.world.use_nodes = True
    wn = scene.world.node_tree.nodes
    wn.clear()
    bg = wn.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*bg_color, 1.0)
    bg.inputs["Strength"].default_value = 0.82
    wo = wn.new("ShaderNodeOutputWorld")
    scene.world.node_tree.links.new(bg.outputs["Background"], wo.inputs["Surface"])

    studio_col = bpy.data.collections.new("Studio")
    scene.collection.children.link(studio_col)

    def add_light(name, loc, target, energy, size, color=(1.0, 0.96, 0.90)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        studio_col.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo

    tgt = Vector((0.0, 0.0, target_z))
    add_light("Key", (2.4, -2.6, 2.9), tgt, 52.0, 2.2, (1.0, 0.95, 0.87))
    add_light("Fill", (-2.6, -1.6, 1.8), tgt, 20.0, 2.4, (0.88, 0.94, 1.0))
    add_light("Rim", (0.2, 2.4, 2.3), tgt, 22.0, 2.0, (1.0, 0.92, 0.80))

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.lens = 45
    cam = bpy.data.objects.new("Cam", cam_d)
    studio_col.objects.link(cam)
    cam.location = Vector(cam_loc)
    cam.rotation_euler = (tgt - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return studio_col, cam


def finalize_and_export(asset_id, asset_name, category, col, root, cam_loc, target_z, intended_use):
    total_tris = 0
    total_verts = 0
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    mats = set()

    for obj in col.objects:
        if obj.type != "MESH":
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
        total_verts += len(obj.data.vertices)
        total_tris += sum(len(p.vertices) - 2 for p in obj.data.polygons)
        for v in obj.data.vertices:
            w = obj.matrix_world @ v.co
            min_co.x = min(min_co.x, w.x)
            min_co.y = min(min_co.y, w.y)
            min_co.z = min(min_co.z, w.z)
            max_co.x = max(max_co.x, w.x)
            max_co.y = max(max_co.y, w.y)
            max_co.z = max(max_co.z, w.z)
        for m in obj.data.materials:
            if m:
                mats.add(m.name)

    setup_studio(bpy.context.scene, target_z=target_z, cam_loc=cam_loc)
    preview_path = os.path.join(PREVIEWS_DIR, f"{asset_id.lower()}_preview.png")
    bpy.context.scene.render.filepath = preview_path
    bpy.ops.render.render(write_still=True)

    blend_out = os.path.join(SOURCES_DIR, f"{asset_id}.blend")
    glb_out = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    for o in col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    # Re-import verification (confirm 1 clean root!)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_out)
    imported = [o for o in bpy.data.objects if o not in before]
    reimport_roots = sum(1 for o in imported if o.parent is None)
    reimport_meshes = sum(1 for o in imported if o.type == "MESH")
    for o in imported:
        bpy.data.objects.remove(o, do_unlink=True)

    dims = max_co - min_co
    manifest = {
        "asset_id": asset_id,
        "asset_name": asset_name,
        "category": category,
        "version": "V01",
        "blender_source": os.path.basename(blend_out),
        "runtime_export": os.path.basename(glb_out),
        "runtime_export_bytes": os.path.getsize(glb_out),
        "units": "meters",
        "dimensions_m": {"x": round(dims.x, 3), "y": round(dims.y, 3), "z": round(dims.z, 3)},
        "geometry": {"vertices": total_verts, "triangles": total_tris},
        "materials": sorted(mats),
        "reimport_verified_roots": reimport_roots,
        "reimport_verified_meshes": reimport_meshes,
        "intended_use": intended_use,
        "preview_render": preview_path,
    }
    with open(os.path.join(MANIFESTS_DIR, f"{asset_id}.json"), "w") as f:
        json.dump(manifest, f, indent=2)
    return manifest


# ==================== 1. COZY SANCTUARY HOME ROOM SHELL ====================
def build_home_room():
    clear_scene()
    asset_id = "PIKU_HOME_SANCTUARY_ROOM_V01"
    col, root = create_asset_root(asset_id)

    wood_img, _ = make_wood_plank_tex()
    wall_img, _ = make_plaster_wall_tex()
    art_img, _ = make_wall_art_tex()

    m_floor = make_mat_tex("Room_HoneyOakFloor", wood_img, roughness=0.72)
    m_wall = make_mat_tex("Room_ButtercreamPlaster", wall_img, roughness=0.88)
    m_trim = make_mat_solid("Room_HoneyOakTrim", (0.52, 0.32, 0.16), roughness=0.64)
    m_wainscot = make_mat_solid("Room_SageWainscot", (0.42, 0.57, 0.44), roughness=0.84)
    m_curtain = make_mat_solid("Room_CreamLinenCurtain", (0.91, 0.85, 0.74), roughness=0.90)
    m_gold = make_mat_solid("Room_BrushedGold", (0.82, 0.60, 0.22), roughness=0.32, metallic=0.70)
    m_sky = make_mat_solid("Room_WindowSkyGlow", (0.58, 0.82, 0.96), roughness=0.85, emission=(0.64, 0.85, 0.98), emission_strength=0.65)
    m_cloud = make_mat_solid("Room_WindowCloud", (0.96, 0.94, 0.90), roughness=0.9, emission=(0.95, 0.92, 0.86), emission_strength=0.35)
    m_art = make_mat_tex("Room_FramedBotanicalArt", art_img, roughness=0.78)

    # Honey-oak floor (4.2m x 4.2m, top at Z=0)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.09))
    fl = bpy.context.active_object
    fl.name = "Sanctuary_Floor"
    fl.scale = (4.2, 4.2, 0.18)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel_smooth(fl, width=0.04, segments=4)
    auto_uv_box(fl, scale=0.45)
    fl.data.materials.append(m_floor)
    link_to_col(fl, col, root)

    # Cozy cutaway L-walls
    wall_h = 2.45
    wall_t = 0.18
    for wname, loc, scl in (
        ("Sanctuary_Wall_Back", (0.0, 1.98, wall_h / 2.0), (4.16, wall_t, wall_h)),
        ("Sanctuary_Wall_Left", (-1.98, 0.0, wall_h / 2.0), (wall_t, 4.16, wall_h)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        w = bpy.context.active_object
        w.name = wname
        w.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        add_bevel_smooth(w, width=0.03, segments=3)
        auto_uv_box(w, scale=0.35)
        w.data.materials.append(m_wall)
        link_to_col(w, col, root)

    # Rich sage wainscotting + honey-oak trim rails
    for wname, loc, scl, mat in (
        ("Wainscot_Back", (0.0, 1.875, 0.38), (3.92, 0.04, 0.72), m_wainscot),
        ("Wainscot_Left", (-1.875, 0.0, 0.38), (0.04, 3.92, 0.72), m_wainscot),
        ("ChairRail_Back", (0.0, 1.86, 0.75), (3.98, 0.07, 0.055), m_trim),
        ("ChairRail_Left", (-1.86, 0.0, 0.75), (0.07, 3.98, 0.055), m_trim),
        ("Baseboard_Back", (0.0, 1.86, 0.055), (3.98, 0.07, 0.11), m_trim),
        ("Baseboard_Left", (-1.86, 0.0, 0.055), (0.07, 3.98, 0.11), m_trim),
        ("Crown_Back", (0.0, 1.88, wall_h - 0.04), (4.18, 0.12, 0.09), m_trim),
        ("Crown_Left", (-1.88, 0.0, wall_h - 0.04), (0.12, 4.18, 0.09), m_trim),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        t = bpy.context.active_object
        t.name = wname
        t.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        add_bevel_smooth(t, width=0.012, segments=2)
        t.data.materials.append(mat)
        link_to_col(t, col, root)

    # Enchanted Arched Storybook Window on Back Wall (X = -0.45, Z = 1.44)
    wx, wy, wz = -0.45, 1.86, 1.44
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, wy, wz - 0.12))
    pane_b = bpy.context.active_object
    pane_b.name = "WindowSky_Lower"
    pane_b.scale = (1.02, 0.03, 0.74)
    bpy.ops.object.transform_apply(scale=True)
    pane_b.data.materials.append(m_sky)
    link_to_col(pane_b, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.51, depth=0.03, location=(wx, wy, wz + 0.25), rotation=(math.pi / 2, 0, 0))
    pane_t = bpy.context.active_object
    pane_t.name = "WindowSky_Arch"
    pane_t.data.materials.append(m_sky)
    link_to_col(pane_t, col, root)

    # Soft clouds in the window sky
    for ci, (cx, cz, cr) in enumerate(((-0.18, 0.22, 0.12), (-0.06, 0.25, 0.10), (0.20, 0.04, 0.09))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=cr, location=(wx + cx, wy - 0.018, wz + cz))
        cl = bpy.context.active_object
        cl.name = f"WindowCloud_{ci}"
        cl.scale = (1.4, 0.25, 0.75)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        cl.data.materials.append(m_cloud)
        link_to_col(cl, col, root)

    # Half-arch wooden frame built directly in XZ plane (0..pi strictly upper semicircle!)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.54, minor_radius=0.052, major_segments=36, minor_segments=12,
        location=(wx, wy - 0.02, wz + 0.25), rotation=(math.pi / 2, 0, 0),
    )
    arch = bpy.context.active_object
    arch.name = "WindowArchFrame"
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(arch.data)
    mw = arch.matrix_world.copy()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < wz + 0.24], context="VERTS")
    bm.to_mesh(arch.data)
    bm.free()
    arch.data.update()
    bpy.ops.object.shade_smooth()
    arch.data.materials.append(m_trim)
    link_to_col(arch, col, root)

    for fname, loc, scl in (
        ("WindowFrame_L", (wx - 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("WindowFrame_R", (wx + 0.54, wy - 0.02, wz - 0.13), (0.09, 0.09, 0.78)),
        ("WindowSill", (wx, wy - 0.07, wz - 0.52), (1.34, 0.22, 0.085)),
        ("WindowMullion_V", (wx, wy - 0.03, wz + 0.12), (0.048, 0.048, 1.24)),
        ("WindowMullion_H", (wx, wy - 0.03, wz + 0.12), (1.06, 0.048, 0.048)),
    ):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        wf = bpy.context.active_object
        wf.name = fname
        wf.scale = scl
        bpy.ops.object.transform_apply(scale=True)
        add_bevel_smooth(wf, width=0.012, segments=2)
        wf.data.materials.append(m_trim)
        link_to_col(wf, col, root)

    # Curtain rod + brushed gold finials + soft tied-back warm linen curtains
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.022, depth=1.60, location=(wx, wy - 0.13, wz + 0.84), rotation=(0, math.pi / 2, 0))
    rod = bpy.context.active_object
    rod.name = "CurtainRod"
    bpy.ops.object.shade_smooth()
    rod.data.materials.append(m_gold)
    link_to_col(rod, col, root)

    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.046, location=(wx + side * 0.82, wy - 0.13, wz + 0.84))
        fin = bpy.context.active_object
        fin.name = f"CurtainFinial_{side}"
        bpy.ops.object.shade_smooth()
        fin.data.materials.append(m_gold)
        link_to_col(fin, col, root)

        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.145, depth=1.34, location=(wx + side * 0.66, wy - 0.11, wz + 0.16))
        cur = bpy.context.active_object
        cur.name = f"CurtainPanel_{side}"
        cur.scale = (1.0, 0.45, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        for v in cur.data.vertices:
            pinch = 1.0 - 0.36 * math.exp(-((v.co.z + 0.12) / 0.28) ** 2)
            v.co.x *= pinch
            v.co.y += 0.02 * math.sin(v.co.x * 28.0)
        cur.data.update()
        bpy.ops.object.shade_smooth()
        cur.data.materials.append(m_curtain)
        link_to_col(cur, col, root)

        bpy.ops.mesh.primitive_torus_add(major_radius=0.105, minor_radius=0.018, location=(wx + side * 0.66, wy - 0.11, wz + 0.04))
        tb = bpy.context.active_object
        tb.name = f"CurtainTieBack_{side}"
        tb.scale = (1.0, 0.55, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()
        tb.data.materials.append(m_gold)
        link_to_col(tb, col, root)

    # Cozy keepsake shelf + miniature storybook volumes
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(1.10, 1.76, 1.40))
    sh = bpy.context.active_object
    sh.name = "KeepsakeShelf"
    sh.scale = (1.05, 0.25, 0.068)
    bpy.ops.object.transform_apply(scale=True)
    add_bevel_smooth(sh, width=0.014, segments=3)
    sh.data.materials.append(m_trim)
    link_to_col(sh, col, root)
    for sx in (0.72, 1.48):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, 1.82, 1.30))
        br = bpy.context.active_object
        br.name = f"ShelfBracket_{sx:.2f}"
        br.scale = (0.06, 0.14, 0.16)
        bpy.ops.object.transform_apply(scale=True)
        add_bevel_smooth(br, width=0.01, segments=2)
        br.data.materials.append(m_trim)
        link_to_col(br, col, root)

    for bi, (bx, bh, bcol) in enumerate(((0.80, 0.21, (0.74, 0.28, 0.22)), (0.88, 0.18, (0.28, 0.50, 0.36)), (0.96, 0.20, (0.84, 0.60, 0.20)))):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(bx, 1.76, 1.43 + bh / 2.0))
        bk = bpy.context.active_object
        bk.name = f"ShelfBook_{bi}"
        bk.scale = (0.065, 0.16, bh)
        bpy.ops.object.transform_apply(scale=True)
        add_bevel_smooth(bk, width=0.008, segments=2)
        bk.data.materials.append(make_mat_solid(f"BookMat_{bi}", bcol, roughness=0.80))
        link_to_col(bk, col, root)

    # Oval framed landscape artwork on Left Wall
    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.34, depth=0.045, location=(-1.855, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    fr = bpy.context.active_object
    fr.name = "LeftWallFrame"
    fr.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    fr.data.materials.append(m_gold)
    link_to_col(fr, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=0.28, depth=0.052, location=(-1.845, 0.0, 1.48), rotation=(0, math.pi / 2, 0))
    cv = bpy.context.active_object
    cv.name = "LeftWallArtCanvas"
    cv.scale = (1.0, 0.85, 1.15)
    bpy.ops.object.select_all(action="DESELECT")
    cv.select_set(True)
    bpy.context.view_layer.objects.active = cv
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    me = cv.data
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    uv_l = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv_l[li].uv = (v.y / 0.56 + 0.5, v.z / 0.68 + 0.5)
    bpy.ops.object.shade_smooth()
    cv.data.materials.append(m_art)
    link_to_col(cv, col, root)

    return finalize_and_export(
        asset_id, "Cozy Sanctuary Home Room", "HOME_ENVIRONMENT", col, root,
        cam_loc=(3.4, -3.5, 2.55), target_z=0.95,
        intended_use="Modular cutaway 2.5D Companion Home Sanctuary room shell with honey-oak floor, sunlit arched window, linen curtains, and keepsake shelf.",
    )


# ==================== 2. COZY SANCTUARY PET BED ====================
def build_pet_bed():
    clear_scene()
    asset_id = "PIKU_FURN_PET_BED_V01"
    col, root = create_asset_root(asset_id)

    m_sage = make_mat_solid("PetBed_VelvetSage", (0.28, 0.50, 0.37), roughness=0.86)
    m_cream = make_mat_solid("PetBed_PlushCream", (0.91, 0.84, 0.72), roughness=0.90)
    m_gold = make_mat_solid("PetBed_PipingGold", (0.85, 0.62, 0.22), roughness=0.48, metallic=0.25)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.38, minor_radius=0.145, major_segments=48, minor_segments=20,
        location=(0.0, 0.0, 0.14),
    )
    rim = bpy.context.active_object
    rim.name = "PetBed_BolsterRim"
    rim.scale = (1.22, 0.95, 0.92)
    bpy.ops.object.transform_apply(scale=True)
    for v in rim.data.vertices:
        if v.co.y < -0.15 and v.co.z > 0.08:
            dip = max(0.0, 1.0 - (abs(v.co.x) / 0.24) ** 2)
            v.co.z -= 0.085 * dip
        ang = math.atan2(v.co.y, v.co.x)
        v.co.x *= 1.0 + 0.020 * math.sin(ang * 12.0)
        v.co.y *= 1.0 + 0.020 * math.sin(ang * 12.0)
        v.co.z = max(0.0, v.co.z)
    rim.data.update()
    bpy.ops.object.shade_smooth()
    rim.data.materials.append(m_sage)
    link_to_col(rim, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, radius=0.40, location=(0.0, 0.0, 0.09))
    pil = bpy.context.active_object
    pil.name = "PetBed_InnerPillow"
    pil.scale = (1.12, 0.85, 0.26)
    bpy.ops.object.transform_apply(scale=True)
    for v in pil.data.vertices:
        v.co.z = max(0.01, v.co.z)
    pil.data.update()
    bpy.ops.object.shade_smooth()
    pil.data.materials.append(m_cream)
    link_to_col(pil, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.14, location=(-0.18, 0.14, 0.20), rotation=(0.35, 0.22, 0.4))
    tp = bpy.context.active_object
    tp.name = "PetBed_MiniPillow"
    tp.scale = (1.25, 0.88, 0.45)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    tp.data.materials.append(make_mat_solid("PetBed_HoneyPillow", (0.86, 0.62, 0.26), roughness=0.86))
    link_to_col(tp, col, root)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.49, minor_radius=0.016, major_segments=48, minor_segments=10,
        location=(0.0, 0.0, 0.022),
    )
    pip = bpy.context.active_object
    pip.name = "PetBed_GoldPiping"
    pip.scale = (1.15, 0.90, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    pip.data.materials.append(m_gold)
    link_to_col(pip, col, root)

    return finalize_and_export(
        asset_id, "Cozy Sanctuary Pet Bed", "FURNITURE", col, root,
        cam_loc=(1.1, -1.25, 0.85), target_z=0.14,
        intended_use="Plush sage velvet & cream cushion pet bed sized for 1.0m PIKU companions to nap inside.",
    )


# ==================== 3. AMBER GLOW LAMP (item_warm_lamp) ====================
def build_warm_lamp():
    clear_scene()
    asset_id = "PIKU_FURN_WARM_LAMP_V01"
    col, root = create_asset_root(asset_id)

    m_oak = make_mat_solid("Lamp_HoneyOak", (0.50, 0.30, 0.15), roughness=0.62)
    m_brass = make_mat_solid("Lamp_AntiqueBrass", (0.82, 0.60, 0.22), roughness=0.30, metallic=0.78)
    m_shade = make_mat_solid(
        "Lamp_WarmLinenShade", (0.95, 0.83, 0.58), roughness=0.84,
        emission=(0.98, 0.76, 0.38), emission_strength=0.38,
    )
    m_bulb = make_mat_solid(
        "Lamp_AmberCore", (1.0, 0.85, 0.45), roughness=0.2,
        emission=(1.0, 0.78, 0.36), emission_strength=1.4,
    )

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.19, depth=0.06, location=(0, 0, 0.03))
    base = bpy.context.active_object
    base.name = "Lamp_Base"
    add_bevel_smooth(base, width=0.018, segments=3)
    base.data.materials.append(m_oak)
    link_to_col(base, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.075, location=(0, 0, 0.11))
    knob1 = bpy.context.active_object
    knob1.name = "Lamp_BaseKnob"
    knob1.scale = (1.1, 1.1, 0.72)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    knob1.data.materials.append(m_oak)
    link_to_col(knob1, col, root)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.028, depth=0.78, location=(0, 0, 0.52))
    pole = bpy.context.active_object
    pole.name = "Lamp_Pole"
    bpy.ops.object.shade_smooth()
    pole.data.materials.append(m_oak)
    link_to_col(pole, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.038, minor_radius=0.012, location=(0, 0, 0.88))
    collar = bpy.context.active_object
    collar.name = "Lamp_BrassCollar"
    bpy.ops.object.shade_smooth()
    collar.data.materials.append(m_brass)
    link_to_col(collar, col, root)

    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.26, radius2=0.145, depth=0.34, location=(0, 0, 1.03))
    sh = bpy.context.active_object
    sh.name = "Lamp_PleatedShade"
    for v in sh.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.05:
            pleat = 1.0 + 0.035 * math.sin(ang * 18.0)
            v.co.x *= pleat
            v.co.y *= pleat
    sh.data.update()
    bpy.ops.object.shade_smooth()
    sh.data.materials.append(m_shade)
    link_to_col(sh, col, root)

    for r_t, z_t, nm in ((0.262, 0.865, "ShadeRim_Bot"), (0.148, 1.195, "ShadeRim_Top")):
        bpy.ops.mesh.primitive_torus_add(major_radius=r_t, minor_radius=0.011, major_segments=40, minor_segments=10, location=(0, 0, z_t))
        tr = bpy.context.active_object
        tr.name = nm
        bpy.ops.object.shade_smooth()
        tr.data.materials.append(m_brass)
        link_to_col(tr, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.036, location=(0, 0, 1.24))
    fin = bpy.context.active_object
    fin.name = "Lamp_BrassFinial"
    bpy.ops.object.shade_smooth()
    fin.data.materials.append(m_brass)
    link_to_col(fin, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.06, location=(0, 0, 0.96))
    bulb = bpy.context.active_object
    bulb.name = "Lamp_GlowBulb"
    bpy.ops.object.shade_smooth()
    bulb.data.materials.append(m_bulb)
    link_to_col(bulb, col, root)

    return finalize_and_export(
        asset_id, "Amber Glow Lamp", "FURNITURE", col, root,
        cam_loc=(1.15, -1.35, 0.85), target_z=0.62,
        intended_use="Maps to item_warm_lamp - warm honey-oak floor lamp with pleated amber lantern shade.",
    )


# ==================== 4. WOVEN SANCTUARY RUG (item_woven_rug) ====================
def build_woven_rug():
    clear_scene()
    asset_id = "PIKU_FURN_WOVEN_RUG_V01"
    col, root = create_asset_root(asset_id)

    rug_img, _ = make_woven_rug_tex()
    m_rug = make_mat_tex("Rug_BraidedStorybook", rug_img, roughness=0.92)
    m_tassel = make_mat_solid("Rug_CreamFringe", (0.90, 0.83, 0.70), roughness=0.92)

    rad = 0.88
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=rad, depth=0.026, location=(0, 0, 0.013))
    rug = bpy.context.active_object
    rug.name = "WovenRug_Body"
    add_bevel_smooth(rug, width=0.009, segments=3)
    auto_uv_planar_top(rug, rad)
    rug.data.materials.append(m_rug)
    link_to_col(rug, col, root)

    for i in range(28):
        a = (i / 28.0) * math.pi * 2.0
        tx = math.cos(a) * (rad + 0.032)
        ty = math.sin(a) * (rad + 0.032)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.022, location=(tx, ty, 0.012))
        tuft = bpy.context.active_object
        tuft.name = f"RugFringe_{i:02d}"
        tuft.scale = (1.6, 0.75, 0.55)
        tuft.rotation_euler = (0, 0, a)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        tuft.data.materials.append(m_tassel)
        link_to_col(tuft, col, root)

    return finalize_and_export(
        asset_id, "Woven Sanctuary Rug", "FURNITURE", col, root,
        cam_loc=(1.2, -1.4, 1.35), target_z=0.02,
        intended_use="Maps to item_woven_rug - plush braided circular rug with concentric storybook bands and fringe tufts.",
    )


# ==================== 5. POTTED MOSSLIGHT FERN (item_potted_fern) ====================
def build_potted_fern():
    clear_scene()
    asset_id = "PIKU_FURN_POTTED_FERN_V01"
    col, root = create_asset_root(asset_id)

    pot_img, _ = make_ceramic_pot_tex()
    m_pot = make_mat_tex("Fern_GlazedPot", pot_img, roughness=0.40)
    m_soil = make_mat_solid("Fern_RichSoil", (0.24, 0.15, 0.10), roughness=0.95)
    m_leaf1 = make_mat_solid("Fern_DeepEmerald", (0.14, 0.40, 0.20), roughness=0.68)
    m_leaf2 = make_mat_solid("Fern_SunlitSage", (0.24, 0.54, 0.28), roughness=0.66)
    m_glow = make_mat_solid("Fern_MosslightBud", (0.96, 0.76, 0.24), roughness=0.35, emission=(0.95, 0.74, 0.24), emission_strength=0.65)

    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.145, radius2=0.195, depth=0.28, location=(0, 0, 0.14))
    pot = bpy.context.active_object
    pot.name = "Fern_PotBody"
    add_bevel_smooth(pot, width=0.015, segments=3)
    auto_uv_cylindrical(pot)
    pot.data.materials.append(m_pot)
    link_to_col(pot, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.195, minor_radius=0.026, major_segments=32, minor_segments=12, location=(0, 0, 0.275))
    rim = bpy.context.active_object
    rim.name = "Fern_PotRim"
    bpy.ops.object.shade_smooth()
    rim.data.materials.append(make_mat_solid("Fern_CreamRim", (0.91, 0.84, 0.71), roughness=0.38))
    link_to_col(rim, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=0.17, location=(0, 0, 0.26))
    soil = bpy.context.active_object
    soil.name = "Fern_Soil"
    soil.scale = (1.0, 1.0, 0.22)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    soil.data.materials.append(m_soil)
    link_to_col(soil, col, root)

    # Smooth plump curved botanical fronds (higher ring_count for silky 2.5D curvature!)
    for ring_idx, (count, length, width, arch_h, droop, mat) in enumerate((
        (9, 0.42, 0.088, 0.20, 0.12, m_leaf1),
        (6, 0.34, 0.072, 0.28, 0.05, m_leaf2),
    )):
        for i in range(count):
            a = (i / count) * math.pi * 2.0 + ring_idx * 0.38
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=18, radius=1.0, location=(0, 0, 0))
            fr = bpy.context.active_object
            fr.name = f"FernFrond_{ring_idx}_{i:02d}"
            for v in fr.data.vertices:
                t = (v.co.y + 1.0) * 0.5
                taper = math.pow(math.sin(t * math.pi), 0.75) * (1.0 - 0.18 * t)
                v.co.x *= width * taper
                v.co.y = t * length
                arch = math.sin(t * math.pi * 0.85) * arch_h - (t ** 2.2) * droop
                v.co.z = v.co.z * 0.016 + arch
            fr.data.update()
            fr.location = (math.cos(a) * 0.025, math.sin(a) * 0.025, 0.27)
            fr.rotation_euler = (0.0, 0.0, a - math.pi / 2.0)
            bpy.ops.object.shade_smooth()
            fr.data.materials.append(mat)
            link_to_col(fr, col, root)

    for bi, (bx, by, bz) in enumerate(((0.06, -0.05, 0.56), (-0.07, 0.04, 0.52), (0.02, 0.08, 0.59))):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.024, location=(bx, by, bz))
        bud = bpy.context.active_object
        bud.name = f"MosslightBud_{bi}"
        bpy.ops.object.shade_smooth()
        bud.data.materials.append(m_glow)
        link_to_col(bud, col, root)

    return finalize_and_export(
        asset_id, "Potted Mosslight Fern", "DECORATION", col, root,
        cam_loc=(0.85, -0.95, 0.62), target_z=0.32,
        intended_use="Maps to item_potted_fern - glazed ceramic planter with layered 2.5D arching fern fronds and glowing Mosslight buds.",
    )


# ==================== 6. MEADOW FLOOR CUSHION (item_floor_cushion) ====================
def build_floor_cushion():
    clear_scene()
    asset_id = "PIKU_FURN_FLOOR_CUSHION_V01"
    col, root = create_asset_root(asset_id)

    m_velvet = make_mat_solid("Cushion_TerracottaVelvet", (0.76, 0.30, 0.24), roughness=0.86)
    m_gold = make_mat_solid("Cushion_GoldTrim", (0.86, 0.64, 0.22), roughness=0.58)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.33, location=(0, 0, 0.115))
    cu = bpy.context.active_object
    cu.name = "FloorCushion_Body"
    cu.scale = (1.0, 1.0, 0.38)
    bpy.ops.object.transform_apply(scale=True)
    for v in cu.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        r = math.hypot(v.co.x, v.co.y)
        lobe = 1.0 + 0.050 * math.cos(ang * 12.0) * min(1.0, r / 0.14)
        v.co.x *= lobe
        v.co.y *= lobe
        if v.co.z > 0.115:
            dimple = 0.048 * math.exp(-((r / 0.10) ** 2))
            v.co.z -= dimple
        v.co.z = max(0.0, v.co.z)
    cu.data.update()
    bpy.ops.object.shade_smooth()
    cu.data.materials.append(m_velvet)
    link_to_col(cu, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.038, location=(0, 0, 0.19))
    btn = bpy.context.active_object
    btn.name = "FloorCushion_Button"
    btn.scale = (1.0, 1.0, 0.45)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    btn.data.materials.append(m_gold)
    link_to_col(btn, col, root)

    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + math.pi / 4.0
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.034, location=(math.cos(a) * 0.34, math.sin(a) * 0.34, 0.075))
        ts = bpy.context.active_object
        ts.name = f"FloorCushion_Tassel_{i}"
        ts.scale = (1.2, 0.85, 0.85)
        ts.rotation_euler = (0, 0, a)
        bpy.ops.object.transform_apply(rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        ts.data.materials.append(m_gold)
        link_to_col(ts, col, root)

    return finalize_and_export(
        asset_id, "Meadow Floor Cushion", "FURNITURE", col, root,
        cam_loc=(0.75, -0.85, 0.58), target_z=0.11,
        intended_use="Maps to item_floor_cushion - plump pleated terracotta velvet floor pouf with gold button tuft and tassels.",
    )


# ==================== 7. COMPANION WOODEN FOOD BOWL WITH HONEY BERRIES ====================
def build_feed_bowl():
    clear_scene()
    asset_id = "PIKU_FURN_FEED_BOWL_V01"
    col, root = create_asset_root(asset_id)

    m_oak = make_mat_solid("Bowl_HoneyOakStand", (0.52, 0.32, 0.16), roughness=0.64)
    m_cer = make_mat_solid("Bowl_CreamCeramic", (0.93, 0.86, 0.74), roughness=0.35)
    m_rim = make_mat_solid("Bowl_SageRim", (0.28, 0.50, 0.36), roughness=0.36)
    m_berry1 = make_mat_solid("Berry_CrimsonRed", (0.82, 0.16, 0.22), roughness=0.32)
    m_berry2 = make_mat_solid("Berry_HoneyGold", (0.90, 0.58, 0.14), roughness=0.32)
    m_leaf = make_mat_solid("Berry_Leaf", (0.20, 0.50, 0.24), roughness=0.68)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.155, minor_radius=0.026, major_segments=32, minor_segments=12, location=(0, 0, 0.085))
    stand = bpy.context.active_object
    stand.name = "FeedBowl_WoodStand"
    bpy.ops.object.shade_smooth()
    stand.data.materials.append(m_oak)
    link_to_col(stand, col, root)

    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + math.pi / 4.0
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.024, depth=0.085, location=(math.cos(a) * 0.145, math.sin(a) * 0.145, 0.042))
        leg = bpy.context.active_object
        leg.name = f"FeedBowl_Leg_{i}"
        add_bevel_smooth(leg, width=0.008, segments=2)
        leg.data.materials.append(m_oak)
        link_to_col(leg, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.145, location=(0, 0, 0.12))
    cup = bpy.context.active_object
    cup.name = "FeedBowl_CeramicCup"
    bm = bmesh.new()
    bm.from_mesh(cup.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.01], context="VERTS")
    bm.to_mesh(cup.data)
    bm.free()
    sol = cup.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.018
    bpy.context.view_layer.objects.active = cup
    bpy.ops.object.modifier_apply(modifier=sol.name)
    cup.scale = (1.0, 1.0, 0.65)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    cup.data.materials.append(m_cer)
    link_to_col(cup, col, root)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.142, minor_radius=0.015, major_segments=32, minor_segments=10, location=(0, 0, 0.125))
    brim = bpy.context.active_object
    brim.name = "FeedBowl_SageRim"
    bpy.ops.object.shade_smooth()
    brim.data.materials.append(m_rim)
    link_to_col(brim, col, root)

    berry_coords = [
        (0.0, 0.0, 0.125, m_berry1),
        (0.055, 0.03, 0.115, m_berry2),
        (-0.055, 0.02, 0.115, m_berry1),
        (0.01, -0.055, 0.115, m_berry2),
        (-0.04, -0.045, 0.11, m_berry1),
        (0.05, -0.038, 0.11, m_berry1),
        (-0.01, 0.058, 0.115, m_berry2),
    ]
    for bi, (bx, by, bz, bmat) in enumerate(berry_coords):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.036, location=(bx, by, bz))
        br = bpy.context.active_object
        br.name = f"HoneyBerry_{bi}"
        bpy.ops.object.shade_smooth()
        br.data.materials.append(bmat)
        link_to_col(br, col, root)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.024, location=(0.015, 0.0, 0.162), rotation=(0.3, 0.4, 0.2))
    lf = bpy.context.active_object
    lf.name = "HoneyBerry_MintLeaf"
    lf.scale = (1.4, 0.7, 0.25)
    bpy.ops.object.transform_apply(rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    lf.data.materials.append(m_leaf)
    link_to_col(lf, col, root)

    return finalize_and_export(
        asset_id, "Sanctuary Honey-Berry Bowl", "FEEDING", col, root,
        cam_loc=(0.55, -0.65, 0.45), target_z=0.10,
        intended_use="Raised honey-oak & glazed cream ceramic food bowl filled with honey-berries for interactive feeding.",
    )


# ==================== 8. FULL COMBINED DIORAMA SCALE VERIFICATION ====================
def render_combined_diorama():
    clear_scene()
    scene = bpy.context.scene

    placements = [
        ("PIKU_HOME_SANCTUARY_ROOM_V01.glb",            (0.0,   0.0,   0.0), 0.0),
        ("PIKU_FURN_WOVEN_RUG_V01.glb",                 (0.05, -0.05,  0.0), 0.0),
        ("PIKU_FURN_PET_BED_V01.glb",                   (-1.05, 0.92,  0.0), 0.52),
        ("PIKU_FURN_WARM_LAMP_V01.glb",                 (-1.42, 1.48,  0.0), 0.0),
        ("PIKU_FURN_POTTED_FERN_V01.glb",               (1.38,  1.28,  0.0), -0.4),
        ("PIKU_FURN_FLOOR_CUSHION_V01.glb",             (1.18,  0.22,  0.0), 0.2),
        ("PIKU_FURN_FEED_BOWL_V01.glb",                 (-0.92, -0.68, 0.0), 0.3),
        ("PIKU_OUTFIT_EASTER_BUNNY_STREET_FULL_V01.glb", (0.08, 0.02,  0.026), 0.28),
    ]

    for fname, loc, rotz in placements:
        p = os.path.join(EXPORTS_DIR, fname)
        if not os.path.exists(p):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=p)
        new_objs = [o for o in bpy.data.objects if o not in before]
        roots = [o for o in new_objs if o.parent is None]
        for r in roots:
            r.location = Vector(loc)
            r.rotation_euler.z += rotz

    for o in bpy.data.objects:
        if o.type == "ARMATURE" and o.animation_data:
            for tr in o.animation_data.nla_tracks:
                tr.mute = True
            o.animation_data.action = None
            for pb in o.pose.bones:
                pb.location = (0, 0, 0)
                pb.rotation_euler = (0, 0, 0)
                pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    studio_col, cam = setup_studio(scene, target_z=0.72, cam_loc=(3.15, -3.25, 2.25), bg_color=(0.91, 0.87, 0.80))
    pt = bpy.data.lights.new("LampWarmPoint", type="POINT")
    pt.energy = 18.0
    pt.color = (1.0, 0.78, 0.40)
    pt.shadow_soft_size = 0.25
    pt_obj = bpy.data.objects.new("LampWarmPoint", pt)
    studio_col.objects.link(pt_obj)
    pt_obj.location = Vector((-1.42, 1.48, 0.96))

    out_hero = os.path.join(PREVIEWS_DIR, "sanctuary_diorama_hero.png")
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 900
    scene.render.filepath = out_hero
    bpy.ops.render.render(write_still=True)

    cam.location = Vector((1.75, -2.35, 1.18))
    cam.rotation_euler = (Vector((-0.1, 0.3, 0.62)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    out_close = os.path.join(PREVIEWS_DIR, "sanctuary_diorama_closeup.png")
    scene.render.filepath = out_close
    bpy.ops.render.render(write_still=True)

    return {"hero": out_hero, "closeup": out_close}


def build_all():
    manifests = [
        build_home_room(),
        build_pet_bed(),
        build_warm_lamp(),
        build_woven_rug(),
        build_potted_fern(),
        build_floor_cushion(),
        build_feed_bowl(),
    ]
    diorama = render_combined_diorama()
    return {"count": len(manifests), "manifests": manifests, "diorama": diorama}
