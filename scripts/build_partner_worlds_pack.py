"""
PIKU Partner Worlds & Collectibles Pack (15 Bespoke Hand-Painted 2.5D 3D Models + Transparent Icons + QC Sheets)
Built with the exact PIKU hand-painted 2.5D storybook material pipeline (`piku_stylized_world_lib.py`).
All buildings & medallions face Blender -Y so Three.js glTF (+Z forward at rotation.y = 0) aligns cleanly!

Part A: 5 Full-Scale Hand-Painted 2.5D Partner Pavilions
  1. PIKU_BLDG_BOX_POST_V01.glb          (Box Post Office - Bramble Market)
  2. PIKU_BLDG_PINECONE_LIBRARY_V01.glb  (Pinecone Wishing Library - Mosslight Forest)
  3. PIKU_BLDG_DEEPGRAM_RADIO_V01.glb    (Deepgram Starlight Radio Station - Starlight Arcade)
  4. PIKU_BLDG_FLYIO_SKYPORT_V01.glb     (Fly.io Skyport & Village Gazette - Lantern Plaza)
  5. PIKU_BLDG_WORKOS_GATEHOUSE_V01.glb  (WorkOS Sanctuary Gatehouse - Sunbeam Park)

Part B: 5 Sculpted 3D Partner Logo Medallions (Discoverable in Explore -> Inventory + 3D Inspect + Pedestal)
  6.  PIKU_LOGO_BOX_V01.glb              (Box Cobalt Emblem)
  7.  PIKU_LOGO_PINECONE_V01.glb         (Pinecone Woodland Emblem)
  8.  PIKU_LOGO_DEEPGRAM_V01.glb         (Deepgram Voice Emblem)
  9.  PIKU_LOGO_FLYIO_V01.glb            (Fly.io Skyport Emblem)
  10. PIKU_LOGO_WORKOS_V01.glb           (WorkOS Prism Emblem)

Part C: 5 Collectible 3D Partner Keepsakes (First-Visit Souvenirs -> Inventory + 3D Inspect + Pedestal)
  11. PIKU_KEEP_BOX_PARCEL_V01.glb       (Box Cobalt Parcel Charm)
  12. PIKU_KEEP_PINECONE_ACORN_V01.glb   (Pinecone Crystal Acorn)
  13. PIKU_KEEP_DEEPGRAM_MIC_V01.glb     (Deepgram Starlight Studio Mic)
  14. PIKU_KEEP_FLYIO_BALLOON_V01.glb    (Fly.io Cloud Balloon Figurine)
  15. PIKU_KEEP_WORKOS_COMPASS_V01.glb   (WorkOS Golden Prism Compass)
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import piku_stylized_world_lib as sw

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku"
EXPORTS_DIR = os.path.join(BASE_DIR, "assets", "blender", "exports")
PUBLIC_MODELS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "models")
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "item-icons")
PARTNER_ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "partner-icons")
PARTNER_LOGOS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "partner-logos")
QC_DIR = os.path.join(BASE_DIR, "assets", "blender", "previews", "partner_pack_qc")

for d in (EXPORTS_DIR, PUBLIC_MODELS_DIR, ICONS_DIR, PARTNER_ICONS_DIR, QC_DIR):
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


def add_obj(
    name,
    bm,
    mat,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    scale=(1, 1, 1),
    uv_scale=1.1,
    grad=True,
    bot_tint=(0.84, 0.80, 0.86),
    top_tint=(1.06, 1.05, 1.00),
    parent=None,
):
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
        sw.apply_vertex_gradient(obj, bot_tint=bot_tint, top_tint=top_tint)
    else:
        sw.apply_vertex_gradient(obj, bot_tint=(0.95, 0.94, 0.93), top_tint=(1.04, 1.03, 1.01))
    return obj


def mk_box(sx, sy, sz, bevel=0.028, segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0 and len(bm.edges) > 0:
        b = min(bevel, min(sx, sy, sz) * 0.36)
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=b,
            offset_type="OFFSET",
            segments=segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    return bm


def mk_cyl(r_bot, r_top, h, segs=24, bevel=0.014):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h
    )
    if bevel > 0:
        end_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        if end_edges:
            b = min(bevel, min(max(r_bot, 0.005), max(r_top, 0.005), h * 0.35) * 0.42)
            if b > 0.001:
                bmesh.ops.bevel(
                    bm,
                    geom=end_edges,
                    offset=b,
                    offset_type="OFFSET",
                    segments=2,
                    profile=0.5,
                    affect="EDGES",
                    clamp_overlap=True,
                )
    return bm


def mk_sphere(r, u=22, v=14, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def mk_torus(major_r, minor_r, major_segs=28, minor_segs=12, arc_start=0.0, arc_end=math.tau):
    bm = bmesh.new()
    is_full = abs((arc_end - arc_start) - math.tau) < 1e-3
    ring_count = major_segs if is_full else major_segs + 1
    rings = []
    for i in range(ring_count):
        t = i / major_segs
        a = arc_start + t * (arc_end - arc_start)
        ring = []
        for j in range(minor_segs):
            b = (j / minor_segs) * math.tau
            r = major_r + minor_r * math.cos(b)
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), minor_r * math.sin(b))))
        rings.append(ring)
    seg_end = major_segs if is_full else major_segs
    for i in range(seg_end):
        r0 = rings[i]
        r1 = rings[(i + 1) % len(rings)]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new([r0[j], r1[j], r1[jn], r0[jn]])
    if not is_full:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def mk_capsule(r, length, segs=16):
    """Vertical capsule along Z of total height length + 2*r."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=12, radius=r)
    half = length * 0.5
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += half
        elif v.co.z < 0:
            v.co.z -= half
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def add_3d_text(name, text_str, size, extrude, bevel, mat, loc, rot=(math.pi * 0.5, 0, 0), parent=None):
    """Create crisp extruded beveled 3D typography mesh facing -Y by default."""
    curve = bpy.data.curves.new(name=f"{name}_Curve", type="FONT")
    curve.body = text_str
    curve.size = size
    curve.extrude = extrude
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    bpy.context.view_layer.update()

    # Convert curve to mesh using depsgraph so it exports cleanly to GLB with materials & UVs
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(deps)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve, do_unlink=True)

    mesh_obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(mesh_obj)
    mesh_obj.location = Vector(loc)
    mesh_obj.rotation_euler = Euler(rot)
    if parent is not None:
        mesh_obj.parent = parent
    mesh_obj.data.materials.append(mat)
    for p in mesh_obj.data.polygons:
        p.use_smooth = True
    sw.auto_uv_box(mesh_obj, scale=2.0)
    sw.apply_vertex_gradient(mesh_obj, bot_tint=(0.94, 0.94, 0.95), top_tint=(1.05, 1.05, 1.04))
    return mesh_obj


def add_official_logo_plaque(name, logo_filename, width, height, loc, parent=None):
    """Mount a crisp official partner logo PNG onto a clean porcelain signboard plane facing -Y (+Z in Three.js)."""
    img_path = os.path.join(PARTNER_LOGOS_DIR, logo_filename)
    img = bpy.data.images.load(img_path, check_existing=False)
    img.pack()

    mat = bpy.data.materials.new(name=f"LogoMat_{name}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.28
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    # Composite transparent logo cleanly onto warm white porcelain signboard!
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (0.985, 0.982, 0.975, 1.0)
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Factor"])
    nt.links.new(tex.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Build a flat quad facing -Y with exact upright UVs (u: 0->1 left-to-right, v: 0->1 bottom-to-top)
    hw, hh = width * 0.5, height * 0.5
    bm = bmesh.new()
    v0 = bm.verts.new((-hw, 0.0, -hh))
    v1 = bm.verts.new(( hw, 0.0, -hh))
    v2 = bm.verts.new(( hw, 0.0,  hh))
    v3 = bm.verts.new((-hw, 0.0,  hh))
    face = bm.faces.new([v0, v1, v2, v3])
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Ensure normal points toward -Y (viewer front)
    if face.normal.y > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(loc)
    if parent is not None:
        obj.parent = parent
    obj.data.materials.append(mat)
    return obj


def make_partner_materials():
    m = {}
    # Storybook base materials
    m["cedar"] = sw.make_stylized_mat("Pt_Cedar", "painted_wood", (0.46, 0.27, 0.14), (0.66, 0.42, 0.23), (0.84, 0.63, 0.42), roughness=0.60)
    m["oak_dark"] = sw.make_stylized_mat("Pt_OakDark", "painted_wood", (0.26, 0.15, 0.08), (0.42, 0.25, 0.14), (0.58, 0.37, 0.22), roughness=0.64)
    m["cream"] = sw.make_stylized_mat("Pt_Cream", "painted_rock", (0.86, 0.81, 0.72), (0.95, 0.92, 0.85), (0.99, 0.97, 0.92), roughness=0.48)
    m["porcelain"] = sw.make_stylized_mat("Pt_Porcelain", "painted_rock", (0.90, 0.91, 0.94), (0.96, 0.97, 0.99), (1.00, 1.00, 1.00), roughness=0.28)
    m["stone"] = sw.make_stylized_mat("Pt_Stone", "painted_rock", (0.46, 0.45, 0.47), (0.64, 0.63, 0.65), (0.82, 0.80, 0.80), roughness=0.72)
    m["sandstone"] = sw.make_stylized_mat("Pt_Sandstone", "painted_rock", (0.76, 0.68, 0.56), (0.89, 0.82, 0.70), (0.96, 0.92, 0.83), roughness=0.64)
    m["brass"] = sw.make_stylized_mat("Pt_Brass", "painted_rock", (0.74, 0.54, 0.16), (0.92, 0.74, 0.30), (1.00, 0.88, 0.52), roughness=0.26, metallic=0.78)
    m["silver"] = sw.make_stylized_mat("Pt_Silver", "painted_rock", (0.68, 0.72, 0.78), (0.84, 0.87, 0.91), (0.96, 0.98, 1.00), roughness=0.22, metallic=0.76)
    m["obsidian"] = sw.make_stylized_mat("Pt_Obsidian", "painted_rock", (0.08, 0.09, 0.13), (0.14, 0.15, 0.21), (0.24, 0.26, 0.34), roughness=0.34, metallic=0.22)
    m["kraft"] = sw.make_stylized_mat("Pt_Kraft", "painted_thatch", (0.64, 0.46, 0.26), (0.80, 0.62, 0.38), (0.90, 0.76, 0.54), roughness=0.72)
    m["wax_red"] = sw.make_stylized_mat("Pt_WaxRed", "painted_rock", (0.68, 0.14, 0.18), (0.86, 0.22, 0.26), (0.96, 0.42, 0.42), roughness=0.34)
    m["velvet_navy"] = sw.make_stylized_mat("Pt_VelvetNavy", "painted_rock", (0.12, 0.16, 0.34), (0.20, 0.26, 0.48), (0.34, 0.40, 0.64), roughness=0.70)
    m["glass_warm"] = sw.make_stylized_mat("Pt_GlassWarm", "painted_rock", (0.98, 0.78, 0.34), (1.00, 0.90, 0.58), (1.00, 0.97, 0.82), roughness=0.18, emission=(1.0, 0.84, 0.42), emission_strength=0.95)
    m["glass_sky"] = sw.make_stylized_mat("Pt_GlassSky", "painted_waterfall", (0.36, 0.66, 0.88), (0.58, 0.82, 0.96), (0.84, 0.95, 1.00), roughness=0.14, metallic=0.18)

    # Partner Signature Brand Palettes (matched faithfully to the Nice List banner!)
    # 1. Box Cobalt Blue (#0061D5)
    m["box_blue"] = sw.make_stylized_mat("Pt_BoxBlue", "painted_rock", (0.00, 0.26, 0.72), (0.02, 0.40, 0.88), (0.20, 0.60, 0.98), roughness=0.32)
    m["box_roof"] = sw.make_stylized_mat("Pt_BoxRoof", "painted_terracotta", (0.04, 0.24, 0.58), (0.10, 0.38, 0.76), (0.24, 0.54, 0.90), roughness=0.52)
    m["box_sky"] = sw.make_stylized_mat("Pt_BoxSky", "painted_rock", (0.64, 0.82, 0.98), (0.80, 0.91, 1.00), (0.92, 0.97, 1.00), roughness=0.45)

    # 2. Pinecone Woodland Slate + Glowing Sapphire/Mint Memory Crystal
    m["pine_green"] = sw.make_stylized_mat("Pt_PineGreen", "painted_foliage", (0.12, 0.32, 0.24), (0.20, 0.48, 0.34), (0.36, 0.64, 0.46), roughness=0.62)
    m["pine_indigo"] = sw.make_stylized_mat("Pt_PineIndigo", "painted_rock", (0.10, 0.14, 0.28), (0.18, 0.24, 0.46), (0.32, 0.40, 0.68), roughness=0.38)
    m["pine_glow"] = sw.make_stylized_mat("Pt_PineGlow", "painted_rock", (0.18, 0.76, 0.74), (0.32, 0.90, 0.86), (0.68, 0.98, 0.96), roughness=0.20, emission=(0.24, 0.86, 0.82), emission_strength=0.68)
    m["memory_violet"] = sw.make_stylized_mat("Pt_MemViolet", "painted_rock", (0.44, 0.30, 0.84), (0.60, 0.46, 0.96), (0.80, 0.72, 1.00), roughness=0.22, emission=(0.50, 0.38, 0.92), emission_strength=0.52)

    # 3. Deepgram Studio Emerald-Teal + On-Air Coral + Matte Charcoal
    m["dg_teal"] = sw.make_stylized_mat("Pt_DGTeal", "painted_rock", (0.04, 0.56, 0.52), (0.08, 0.76, 0.68), (0.30, 0.92, 0.84), roughness=0.30)
    m["dg_glow"] = sw.make_stylized_mat("Pt_DGGlow", "painted_rock", (0.08, 0.82, 0.66), (0.20, 0.95, 0.78), (0.62, 1.00, 0.90), roughness=0.18, emission=(0.12, 0.92, 0.72), emission_strength=0.92)
    m["dg_onair"] = sw.make_stylized_mat("Pt_DGOnAir", "painted_rock", (0.86, 0.16, 0.22), (0.98, 0.28, 0.32), (1.00, 0.58, 0.58), roughness=0.22, emission=(0.98, 0.22, 0.26), emission_strength=1.15)

    # 4. Fly.io Amethyst Purple + Lavender Cloud + Cream
    m["fly_purple"] = sw.make_stylized_mat("Pt_FlyPurple", "painted_rock", (0.36, 0.14, 0.68), (0.52, 0.24, 0.86), (0.72, 0.48, 0.98), roughness=0.34)
    m["fly_lavender"] = sw.make_stylized_mat("Pt_FlyLav", "painted_rock", (0.66, 0.54, 0.92), (0.80, 0.72, 0.98), (0.93, 0.89, 1.00), roughness=0.44)
    m["fly_glow"] = sw.make_stylized_mat("Pt_FlyGlow", "painted_rock", (0.62, 0.36, 0.96), (0.78, 0.56, 1.00), (0.92, 0.82, 1.00), roughness=0.22, emission=(0.66, 0.40, 0.98), emission_strength=0.72)

    # 5. WorkOS Indigo Prism + Warm Marble + Brushed Gold
    m["wos_indigo"] = sw.make_stylized_mat("Pt_WosIndigo", "painted_rock", (0.24, 0.26, 0.70), (0.38, 0.40, 0.88), (0.58, 0.62, 0.98), roughness=0.28)
    m["wos_roof"] = sw.make_stylized_mat("Pt_WosRoof", "painted_rock", (0.16, 0.20, 0.36), (0.26, 0.30, 0.50), (0.40, 0.46, 0.66), roughness=0.52)

    # Storybook book spine colors
    m["book_coral"] = sw.make_stylized_mat("Pt_BookCoral", "painted_rock", (0.78, 0.26, 0.22), (0.92, 0.42, 0.34), (0.98, 0.62, 0.52), roughness=0.54)
    m["book_gold"] = sw.make_stylized_mat("Pt_BookGold", "painted_rock", (0.82, 0.62, 0.16), (0.96, 0.78, 0.32), (1.00, 0.90, 0.58), roughness=0.52)
    m["book_mint"] = sw.make_stylized_mat("Pt_BookMint", "painted_rock", (0.24, 0.62, 0.52), (0.40, 0.78, 0.66), (0.64, 0.90, 0.82), roughness=0.52)
    return m


# ==============================================================================
# SCULPTED 3D PARTNER LOGO GEOMETRY BUILDERS (Reusable on Buildings + Medallions!)
# ==============================================================================
def build_sculpted_box_logo(parent, mat, loc=(0, 0, 0), scale=1.0, prefix="BoxLogo"):
    """Authentic connected geometric cobalt `b o x` in thick beveled 3D tubes facing -Y."""
    grp = bpy.data.objects.new(f"{prefix}_Root", None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = Vector(loc)
    grp.scale = Vector((scale, scale, scale))
    if parent:
        grp.parent = parent

    r = 0.044  # tube thickness
    loop_r = 0.145
    # 'b' stem (left vertical capsule) + 'b' round loop
    add_obj(f"{prefix}_b_stem", mk_capsule(r, 0.42, 16), mat, loc=(-0.44, 0.0, 0.09), parent=grp, grad=False)
    add_obj(f"{prefix}_b_ring", mk_torus(loop_r, r, 28, 12), mat, loc=(-0.295, 0.0, -0.055), rot=(math.pi * 0.5, 0, 0), parent=grp, grad=False)
    # 'o' ring seamlessly touching 'b'
    add_obj(f"{prefix}_o_ring", mk_torus(loop_r, r, 28, 12), mat, loc=(0.01, 0.0, -0.055), rot=(math.pi * 0.5, 0, 0), parent=grp, grad=False)
    # 'x' two clean rounded diagonal arms
    add_obj(f"{prefix}_x_arm1", mk_capsule(r, 0.30, 16), mat, loc=(0.315, 0.0, -0.055), rot=(0, math.radians(42), 0), parent=grp, grad=False)
    add_obj(f"{prefix}_x_arm2", mk_capsule(r, 0.30, 16), mat, loc=(0.315, 0.0, -0.055), rot=(0, math.radians(-42), 0), parent=grp, grad=False)
    return grp


def build_sculpted_pinecone_emblem(parent, mat_body, mat_accent, loc=(0, 0, 0), scale=1.0, prefix="PineLogo"):
    """Authentic Pinecone arrow-cluster silhouette made of crisp layered directional chevrons facing -Y."""
    grp = bpy.data.objects.new(f"{prefix}_Root", None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = Vector(loc)
    grp.scale = Vector((scale, scale, scale))
    if parent:
        grp.parent = parent

    def add_chevron(idx, x, z, angle_deg, s, mat):
        # A crisp 3D arrow chevron: central stem + two angled arrowheads
        c_grp = bpy.data.objects.new(f"{prefix}_Chev_{idx}", None)
        bpy.context.scene.collection.objects.link(c_grp)
        c_grp.location = Vector((x, 0.0, z))
        c_grp.rotation_euler = Euler((0.0, math.radians(angle_deg), 0.0))
        c_grp.scale = Vector((s, s, s))
        c_grp.parent = grp
        add_obj(f"{prefix}_ChStem_{idx}", mk_capsule(0.018, 0.11, 10), mat, loc=(0, 0, 0), parent=c_grp, grad=False)
        add_obj(f"{prefix}_ChL_{idx}", mk_capsule(0.017, 0.075, 10), mat, loc=(-0.032, 0, 0.038), rot=(0, math.radians(42), 0), parent=c_grp, grad=False)
        add_obj(f"{prefix}_ChR_{idx}", mk_capsule(0.017, 0.075, 10), mat, loc=(0.032, 0, 0.038), rot=(0, math.radians(-42), 0), parent=c_grp, grad=False)

    # Exact symmetric pinecone arrow layout matching the Nice List banner
    specs = [
        (0.00,  0.22,   0, 1.05, mat_accent),  # top apex arrow
        (-0.12, 0.11,  36, 0.96, mat_body),    # upper-left
        (0.12,  0.11, -36, 0.96, mat_body),    # upper-right
        (0.00,  0.04,   0, 1.05, mat_accent),  # upper-center
        (-0.20, -0.02, 58, 0.92, mat_body),    # mid-outer-left
        (0.20,  -0.02,-58, 0.92, mat_body),    # mid-outer-right
        (-0.10, -0.10, 32, 0.96, mat_body),    # lower-mid-left
        (0.10,  -0.10,-32, 0.96, mat_body),    # lower-mid-right
        (0.00,  -0.18,  0, 0.98, mat_accent),  # base center arrow
        (-0.14, -0.22, 65, 0.80, mat_body),    # base left flare
        (0.14,  -0.22,-65, 0.80, mat_body),    # base right flare
    ]
    for i, (x, z, ang, sc, mt) in enumerate(specs):
        add_chevron(i, x, z, ang, sc, mt)
    return grp


def build_sculpted_deepgram_emblem(parent, mat_body, mat_glow, loc=(0, 0, 0), scale=1.0, prefix="DGLogo"):
    """Sculpted 3D Deepgram stylized 'D' & acoustic soundwave equalizer crest facing -Y."""
    grp = bpy.data.objects.new(f"{prefix}_Root", None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = Vector(loc)
    grp.scale = Vector((scale, scale, scale))
    if parent:
        grp.parent = parent

    # Bold sculpted D-frame arc + vertical spine
    add_obj(f"{prefix}_Spine", mk_capsule(0.042, 0.42, 16), mat_body, loc=(-0.16, 0.0, 0.0), parent=grp, grad=False)
    add_obj(
        f"{prefix}_Arc",
        mk_torus(0.21, 0.042, 24, 12, arc_start=-math.pi * 0.5, arc_end=math.pi * 0.5),
        mat_body,
        loc=(-0.02, 0.0, 0.0),
        rot=(math.pi * 0.5, 0, 0),
        parent=grp,
        grad=False,
    )
    add_obj(f"{prefix}_TopBar", mk_capsule(0.040, 0.14, 14), mat_body, loc=(-0.09, 0.0, 0.21), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)
    add_obj(f"{prefix}_BotBar", mk_capsule(0.040, 0.14, 14), mat_body, loc=(-0.09, 0.0, -0.21), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)

    # 3 glowing acoustic equalizer soundwave bars nestled cleanly inside the D!
    for i, (bx, bh) in enumerate([(-0.04, 0.16), (0.04, 0.26), (0.12, 0.14)]):
        add_obj(f"{prefix}_Wave_{i}", mk_capsule(0.024, bh, 12), mat_glow, loc=(bx, -0.018, 0.0), parent=grp, grad=False)
    return grp


def build_sculpted_workos_prism(parent, mat_body, mat_accent, loc=(0, 0, 0), scale=1.0, prefix="WOSLogo"):
    """Authentic WorkOS split-hexagon prism (< > thick chamfered hexagon loop) facing -Y."""
    grp = bpy.data.objects.new(f"{prefix}_Root", None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = Vector(loc)
    grp.scale = Vector((scale, scale, scale))
    if parent:
        grp.parent = parent

    # Left outer '<' chevron: vertex on far left (-0.24, 0), top-end leaning inward to (-0.09, +0.20), bot-end leaning inward to (-0.09, -0.20)
    r = 0.046
    add_obj(f"{prefix}_LTop", mk_capsule(r, 0.23, 14), mat_body, loc=(-0.165, 0.0, 0.105), rot=(0, math.radians(36), 0), parent=grp, grad=False)
    add_obj(f"{prefix}_LBot", mk_capsule(r, 0.23, 14), mat_body, loc=(-0.165, 0.0, -0.105), rot=(0, math.radians(-36), 0), parent=grp, grad=False)
    # Right outer '>' chevron: vertex on far right (+0.24, 0), top-end leaning inward to (+0.09, +0.20), bot-end leaning inward to (+0.09, -0.20)
    add_obj(f"{prefix}_RTop", mk_capsule(r, 0.23, 14), mat_body, loc=(0.165, 0.0, 0.105), rot=(0, math.radians(-36), 0), parent=grp, grad=False)
    add_obj(f"{prefix}_RBot", mk_capsule(r, 0.23, 14), mat_body, loc=(0.165, 0.0, -0.105), rot=(0, math.radians(36), 0), parent=grp, grad=False)
    # Top & bottom horizontal hexagon flats leaving the signature crisp center split gap
    add_obj(f"{prefix}_TopL", mk_capsule(r * 0.96, 0.075, 12), mat_body, loc=(-0.068, 0.0, 0.205), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)
    add_obj(f"{prefix}_BotL", mk_capsule(r * 0.96, 0.075, 12), mat_body, loc=(-0.068, 0.0, -0.205), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)
    add_obj(f"{prefix}_TopR", mk_capsule(r * 0.96, 0.075, 12), mat_body, loc=(0.068, 0.0, 0.205), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)
    add_obj(f"{prefix}_BotR", mk_capsule(r * 0.96, 0.075, 12), mat_body, loc=(0.068, 0.0, -0.205), rot=(0, math.pi * 0.5, 0), parent=grp, grad=False)
    # Subtle indigo prism gem accent centered inside the hollow hexagon
    add_obj(f"{prefix}_CoreDiamond", mk_sphere(0.052, 12, 8, sx=0.72, sy=0.55, sz=1.35), mat_accent, loc=(0.0, 0.0, 0.0), parent=grp, grad=False)
    return grp


def build_sculpted_flyio_balloon(parent, mat_purple, mat_lav, mat_brass, mat_cedar, loc=(0, 0, 0), scale=1.0, prefix="FlyBalloon"):
    """Signature Fly.io purple & lavender paneled hot-air balloon + brass burner & basket."""
    grp = bpy.data.objects.new(f"{prefix}_Root", None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = Vector(loc)
    grp.scale = Vector((scale, scale, scale))
    if parent:
        grp.parent = parent

    # Bulbous teardrop balloon envelope
    add_obj(f"{prefix}_EnvTop", mk_sphere(0.32, 24, 16, sx=1.0, sy=1.0, sz=1.12), mat_purple, loc=(0, 0, 0.38), parent=grp)
    add_obj(f"{prefix}_EnvNeck", mk_cyl(0.11, 0.26, 0.28, 22, 0.015), mat_purple, loc=(0, 0, 0.14), parent=grp)
    # 6 sculpted lavender vertical rib panels around balloon
    for i in range(6):
        ang = (i / 6) * math.tau
        add_obj(
            f"{prefix}_Rib_{i}",
            mk_sphere(0.325, 14, 12, sx=0.22, sy=1.02, sz=1.10),
            mat_lav,
            loc=(0, 0, 0.38),
            rot=(0, 0, ang),
            parent=grp,
            grad=False,
        )
    # Crown finial + brass collar ring
    add_obj(f"{prefix}_Crown", mk_sphere(0.055, 14, 10), mat_brass, loc=(0, 0, 0.74), parent=grp, grad=False)
    add_obj(f"{prefix}_Collar", mk_torus(0.115, 0.022, 20, 10), mat_brass, loc=(0, 0, 0.01), parent=grp, grad=False)
    # 4 suspension ropes + woven gondola basket
    for rx, ry in [(-0.075, -0.075), (0.075, -0.075), (-0.075, 0.075), (0.075, 0.075)]:
        add_obj(f"{prefix}_Rope_{rx}_{ry}", mk_cyl(0.010, 0.010, 0.22, 8, 0.0), mat_brass, loc=(rx, ry, -0.10), parent=grp, grad=False)
    add_obj(f"{prefix}_Basket", mk_box(0.20, 0.20, 0.16, 0.028, 3), mat_cedar, loc=(0, 0, -0.25), parent=grp)
    add_obj(f"{prefix}_BasketRim", mk_box(0.23, 0.23, 0.035, 0.012, 2), mat_brass, loc=(0, 0, -0.175), parent=grp, grad=False)
    return grp


# ==============================================================================
# EXPORT + ICON + QC RENDER PIPELINE
# ==============================================================================
def ground_and_export(asset_id, icon_dir, icon_slug, cam_mult=2.45, cam_elev=0.65, is_building=False):
    bpy.context.view_layer.update()
    # Ground entire scene flush to Z = 0
    mesh_objs = [o for o in bpy.data.objects if o.type == "MESH"]
    min_z = min((o.matrix_world @ Vector(c)).z for o in mesh_objs for c in o.bound_box)
    if abs(min_z) > 1e-4:
        roots = [o for o in bpy.data.objects if o.parent is None and o.type in ("MESH", "EMPTY")]
        for r in roots:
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
    import shutil
    if os.path.realpath(out_path) != os.path.realpath(pub_path):
        shutil.copy2(out_path, pub_path)

    # Studio lighting & camera for transparent icon + solid QC preview
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    world = scene.world or bpy.data.worlds.new("PartnerWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.98, 0.96, 0.92, 1.0)
        bg.inputs[1].default_value = 0.85

    ld1 = bpy.data.lights.new("KeySun", type="SUN")
    ld1.energy = 2.1
    lo1 = bpy.data.objects.new("KeySun", ld1)
    lo1.rotation_euler = (math.radians(42), 0, math.radians(24))
    scene.collection.objects.link(lo1)

    ld2 = bpy.data.lights.new("FillPt", type="POINT")
    ld2.energy = 45.0 if is_building else 14.0
    lo2 = bpy.data.objects.new("FillPt", ld2)
    lo2.location = (-3.2 if is_building else -1.4, -4.0 if is_building else -1.8, 2.8 if is_building else 1.4)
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
    cam.location = center + Vector((rad * 0.85, -rad * cam_mult, rad * cam_elev))
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()

    icon_path = os.path.join(icon_dir, f"{icon_slug}.png")
    scene.render.filepath = icon_path
    bpy.ops.render.render(write_still=True)

    scene.render.film_transparent = False
    qc_path = os.path.join(QC_DIR, f"{asset_id}.png")
    scene.render.filepath = qc_path
    bpy.ops.render.render(write_still=True)

    kb = round(os.path.getsize(out_path) / 1024, 1)
    print(f"EXPORTED {asset_id}.glb ({kb} KB) -> {icon_slug}.png", flush=True)
    return {"asset_id": asset_id, "kb": kb, "qc": qc_path, "icon": icon_path}


# ==============================================================================
# PART A: 5 FULL-SCALE HAND-PAINTED 2.5D PARTNER PAVILIONS
# ==============================================================================
def build_bldg_box_post():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_BLDG_BOX_POST_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Stone foundation step + cozy timber cottage body
    add_obj("BasePlinth", mk_box(2.70, 2.20, 0.22, 0.04, 3), m["stone"], loc=(0, 0, 0.11), parent=root)
    add_obj("FrontStep", mk_box(1.55, 0.60, 0.14, 0.03, 2), m["sandstone"], loc=(0, -1.25, 0.07), parent=root)
    add_obj("BodyMain", mk_box(2.38, 1.88, 1.88, 0.05, 3), m["cream"], loc=(0, 0.04, 1.15), parent=root)
    add_obj("Wainscot", mk_box(2.44, 1.94, 0.66, 0.04, 3), m["box_sky"], loc=(0, 0.04, 0.54), parent=root)
    # Corner cedar timber posts
    for cx in (-1.18, 1.18):
        for cy in (-0.88, 0.96):
            add_obj(f"Post_{cx}_{cy}", mk_box(0.18, 0.18, 1.98, 0.03, 2), m["cedar"], loc=(cx, cy, 1.20), parent=root)

    # Pitched cobalt-blue shingle gable roof + ridge beam + chimney
    add_obj("RoofL", mk_box(1.62, 2.36, 0.18, 0.04, 3), m["box_roof"], loc=(-0.72, 0.04, 2.48), rot=(0, math.radians(-30), 0), parent=root)
    add_obj("RoofR", mk_box(1.62, 2.36, 0.18, 0.04, 3), m["box_roof"], loc=(0.72, 0.04, 2.48), rot=(0, math.radians(30), 0), parent=root)
    add_obj("GableFill", mk_box(1.58, 1.76, 0.78, 0.03, 2), m["cream"], loc=(0, 0.04, 2.28), rot=(0, 0, 0), scale=(1.0, 1.0, 0.72), parent=root)
    add_obj("RidgeBeam", mk_cyl(0.11, 0.11, 2.48, 16, 0.02), m["cedar"], loc=(0, 0.04, 2.86), rot=(math.pi * 0.5, 0, 0), parent=root)
    add_obj("Chimney", mk_box(0.38, 0.38, 0.78, 0.04, 2), m["stone"], loc=(0.76, 0.42, 2.94), parent=root)

    # Service counter window + glowing glass in front of frame + crossbars
    add_obj("WindowFrame", mk_box(1.28, 0.12, 0.92, 0.03, 2), m["cedar"], loc=(0, -0.92, 1.32), parent=root)
    add_obj("WindowGlow", mk_box(1.06, 0.08, 0.74, 0.02, 2), m["glass_warm"], loc=(0, -0.97, 1.32), parent=root, grad=False)
    add_obj("WindowMullionV", mk_box(0.06, 0.10, 0.76, 0.01, 2), m["cedar"], loc=(0, -1.00, 1.32), parent=root)
    add_obj("WindowMullionH", mk_box(1.08, 0.10, 0.06, 0.01, 2), m["cedar"], loc=(0, -1.00, 1.32), parent=root)
    add_obj("CounterLedge", mk_box(1.42, 0.42, 0.12, 0.028, 3), m["oak_dark"], loc=(0, -1.08, 0.88), parent=root)
    # Iconic Cobalt Pillar Postbox beside the front porch!
    add_obj("PostboxBody", mk_cyl(0.24, 0.24, 0.88, 22, 0.03), m["box_blue"], loc=(-1.02, -1.16, 0.66), parent=root)
    add_obj("PostboxDome", mk_sphere(0.25, 20, 12, sx=1.0, sy=1.0, sz=0.68), m["box_blue"], loc=(-1.02, -1.16, 1.12), parent=root)
    add_obj("PostboxSlot", mk_box(0.24, 0.08, 0.07, 0.015, 2), m["brass"], loc=(-1.02, -1.38, 0.94), parent=root, grad=False)

    # Stacked keepsake parcels on right porch
    add_obj("Parcel1", mk_box(0.44, 0.36, 0.32, 0.03, 2), m["kraft"], loc=(0.98, -1.12, 0.38), rot=(0, 0, 0.22), parent=root)
    add_obj("Parcel1Rib", mk_box(0.46, 0.08, 0.34, 0.01, 2), m["box_blue"], loc=(0.98, -1.12, 0.38), rot=(0, 0, 0.22), parent=root, grad=False)
    add_obj("Parcel2", mk_box(0.32, 0.28, 0.24, 0.025, 2), m["box_sky"], loc=(0.96, -1.10, 0.66), rot=(0, 0, -0.30), parent=root)
    add_obj("Parcel2Rib", mk_box(0.07, 0.30, 0.26, 0.01, 2), m["wax_red"], loc=(0.96, -1.10, 0.66), rot=(0, 0, -0.30), parent=root, grad=False)

    # Porch Lantern
    add_obj("LanternArm", mk_box(0.06, 0.32, 0.06, 0.01, 2), m["brass"], loc=(0.98, -1.04, 1.82), parent=root)
    add_obj("LanternOrb", mk_sphere(0.11, 14, 10), m["glass_warm"], loc=(0.98, -1.16, 1.66), parent=root, grad=False)

    # Prominent Front Signboard featuring the ACTUAL official cobalt `box` logo!
    add_obj("SignBoard", mk_box(1.56, 0.14, 0.68, 0.04, 3), m["porcelain"], loc=(0, -1.04, 2.24), parent=root)
    add_obj("SignFrame", mk_box(1.64, 0.10, 0.76, 0.04, 3), m["box_blue"], loc=(0, -1.01, 2.24), parent=root)
    add_official_logo_plaque("PostBoxLogoPlaque", "box.png", 0.96, 0.56, loc=(0.0, -1.118, 2.24), parent=root)
    return ground_and_export("PIKU_BLDG_BOX_POST_V01", PARTNER_ICONS_DIR, "bldg_box_post", cam_mult=2.45, cam_elev=0.52, is_building=True)


def build_bldg_pinecone_library():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_BLDG_PINECONE_LIBRARY_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Circular forest stone terrace & warm wooden library rotunda (pushed cleanly behind the open bookshelf alcove!)
    add_obj("Terrace", mk_cyl(1.62, 1.54, 0.22, 28, 0.04), m["stone"], loc=(0, 0, 0.11), parent=root)
    add_obj("BackRotunda", mk_cyl(1.16, 1.16, 1.94, 24, 0.04), m["cedar"], loc=(0, 0.36, 1.18), parent=root)
    # Open cream reading alcove & bookshelves clearly visible from the front!
    add_obj("AlcoveTrim", mk_box(1.74, 0.32, 1.88, 0.04, 3), m["oak_dark"], loc=(0, -0.78, 1.16), parent=root)
    add_obj("AlcoveWarm", mk_box(1.44, 0.14, 1.58, 0.03, 2), m["cream"], loc=(0, -0.91, 1.16), parent=root)

    # 3 shelves packed with colorful hand-painted storybooks + glowing memory jars in front of the cream backing!
    book_mats = [m["book_coral"], m["book_gold"], m["book_mint"], m["pine_indigo"], m["fly_purple"]]
    for s_idx, sz in enumerate([0.66, 1.12, 1.56]):
        add_obj(f"Shelf_{s_idx}", mk_box(1.40, 0.30, 0.06, 0.015, 2), m["cedar"], loc=(0, -1.00, sz), parent=root)
        for bi in range(7):
            bx = -0.54 + bi * 0.18
            if (s_idx == 1 and bi in (2, 4)) or (s_idx == 2 and bi == 3):
                # Glowing memory jar!
                add_obj(f"MemJar_{s_idx}_{bi}", mk_cyl(0.068, 0.056, 0.18, 14, 0.012), m["pine_glow"] if bi % 2 == 0 else m["memory_violet"], loc=(bx, -1.04, sz + 0.12), parent=root, grad=False)
                add_obj(f"MemLid_{s_idx}_{bi}", mk_cyl(0.052, 0.052, 0.04, 12, 0.006), m["brass"], loc=(bx, -1.04, sz + 0.22), parent=root, grad=False)
            else:
                bh = 0.23 + (bi % 3) * 0.035
                add_obj(f"Book_{s_idx}_{bi}", mk_box(0.115, 0.20, bh, 0.015, 2), book_mats[(bi + s_idx * 2) % len(book_mats)], loc=(bx, -1.03, sz + 0.03 + bh * 0.5), parent=root)

    # Front timber columns & open storybook lectern
    for px in (-1.04, 1.04):
        add_obj(f"Col_{px}", mk_cyl(0.11, 0.10, 2.02, 14, 0.018), m["oak_dark"], loc=(px, -1.02, 1.22), parent=root)
    add_obj("LecternBase", mk_cyl(0.14, 0.09, 0.72, 14, 0.016), m["oak_dark"], loc=(0.94, -1.32, 0.56), parent=root)
    add_obj("LecternBookL", mk_box(0.26, 0.30, 0.04, 0.01, 2), m["cream"], loc=(0.82, -1.32, 0.96), rot=(0.28, -0.22, 0), parent=root)
    add_obj("LecternBookR", mk_box(0.26, 0.30, 0.04, 0.01, 2), m["cream"], loc=(1.06, -1.32, 0.96), rot=(0.28, 0.22, 0), parent=root)

    # Layered Pinecone-Scale Woodland Dome Roof!
    add_obj("RoofTier1", mk_cyl(1.64, 1.18, 0.62, 22, 0.04), m["pine_green"], loc=(0, 0.12, 2.42), parent=root)
    add_obj("RoofTier2", mk_cyl(1.22, 0.66, 0.58, 22, 0.04), m["pine_green"], loc=(0, 0.12, 2.94), parent=root)
    add_obj("RoofCap", mk_cyl(0.70, 0.08, 0.50, 20, 0.03), m["pine_green"], loc=(0, 0.12, 3.40), parent=root)
    add_obj("RoofFinial", mk_sphere(0.14, 16, 12, sx=1.0, sy=1.0, sz=1.35), m["pine_glow"], loc=(0, 0.12, 3.74), parent=root, grad=False)

    # Prominent Front Signboard featuring the ACTUAL official Pinecone logo mounted cleanly in front of the eaves!
    for bx in (-0.72, 0.72):
        add_obj(f"SignBracket_{bx}", mk_box(0.10, 0.44, 0.10, 0.015, 2), m["oak_dark"], loc=(bx, -1.32, 2.28), parent=root)
    add_obj("PineSignBack", mk_box(1.88, 0.14, 0.64, 0.04, 3), m["porcelain"], loc=(0, -1.56, 2.28), parent=root)
    add_obj("PineSignTrim", mk_box(1.96, 0.10, 0.72, 0.04, 3), m["pine_indigo"], loc=(0, -1.53, 2.28), parent=root)
    add_official_logo_plaque("LibPineLogoPlaque", "pinecone.png", 1.66, 0.48, loc=(0.0, -1.638, 2.28), parent=root)
    return ground_and_export("PIKU_BLDG_PINECONE_LIBRARY_V01", PARTNER_ICONS_DIR, "bldg_pinecone_library", cam_mult=2.50, cam_elev=0.52, is_building=True)


def build_bldg_deepgram_radio():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_BLDG_DEEPGRAM_RADIO_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Retro-modern cozy Starlight Broadcast Booth
    add_obj("BaseStage", mk_box(2.74, 2.18, 0.24, 0.04, 3), m["obsidian"], loc=(0, 0, 0.12), parent=root)
    add_obj("BaseGlowStrip", mk_box(2.78, 2.22, 0.05, 0.015, 2), m["dg_glow"], loc=(0, 0, 0.24), parent=root, grad=False)
    add_obj("StudioBody", mk_box(2.42, 1.84, 1.92, 0.06, 3), m["cream"], loc=(0, 0.06, 1.22), parent=root)
    add_obj("StudioTealBand", mk_box(2.48, 1.90, 0.64, 0.05, 3), m["dg_teal"], loc=(0, 0.06, 0.58), parent=root)

    # Wide rounded studio broadcast window + glowing turquoise studio glass + console inside!
    add_obj("StudioWinFrame", mk_box(1.66, 0.14, 1.02, 0.05, 3), m["obsidian"], loc=(0, -0.86, 1.38), parent=root)
    add_obj("StudioGlass", mk_box(1.46, 0.08, 0.82, 0.02, 2), m["glass_sky"], loc=(0, -0.92, 1.38), parent=root, grad=False)
    add_obj("OutdoorDesk", mk_box(1.52, 0.44, 0.12, 0.03, 3), m["obsidian"], loc=(0, -1.12, 0.92), parent=root)
    # Vintage Broadcast Mic on the outdoor call-in desk!
    add_obj("MicStand", mk_cyl(0.09, 0.04, 0.24, 14, 0.01), m["silver"], loc=(0, -1.16, 1.10), parent=root)
    add_obj("MicHead", mk_sphere(0.11, 18, 14, sx=0.85, sy=0.85, sz=1.22), m["silver"], loc=(0, -1.16, 1.32), parent=root)
    add_obj("MicRing", mk_torus(0.105, 0.016, 20, 10), m["dg_glow"], loc=(0, -1.16, 1.32), parent=root, grad=False)

    # Twin side retro speakers
    for sx in (-1.04, 1.04):
        add_obj(f"SpkBox_{sx}", mk_box(0.36, 0.34, 0.72, 0.04, 2), m["obsidian"], loc=(sx, -1.04, 0.62), parent=root)
        add_obj(f"SpkCone1_{sx}", mk_torus(0.10, 0.022, 18, 10), m["dg_glow"], loc=(sx, -1.21, 0.78), rot=(math.pi * 0.5, 0, 0), parent=root, grad=False)
        add_obj(f"SpkCone2_{sx}", mk_torus(0.12, 0.024, 18, 10), m["silver"], loc=(sx, -1.21, 0.48), rot=(math.pi * 0.5, 0, 0), parent=root, grad=False)

    # Curved Broadcast Canopy Roof + Tall Copper Radio Spire with Glowing Teal Beacon!
    add_obj("RoofDeck", mk_box(2.68, 2.12, 0.26, 0.06, 3), m["obsidian"], loc=(0, 0.04, 2.30), parent=root)
    add_obj("RoofCap", mk_box(2.20, 1.68, 0.24, 0.05, 3), m["dg_teal"], loc=(0, 0.06, 2.54), parent=root)
    add_obj("AntennaTower", mk_cyl(0.14, 0.035, 1.15, 12, 0.01), m["silver"], loc=(0.82, 0.22, 3.16), parent=root)
    add_obj("AntennaRing1", mk_torus(0.22, 0.024, 20, 10), m["dg_glow"], loc=(0.82, 0.22, 3.30), parent=root, grad=False)
    add_obj("AntennaRing2", mk_torus(0.14, 0.022, 20, 10), m["dg_glow"], loc=(0.82, 0.22, 3.52), parent=root, grad=False)
    add_obj("AntennaOrb", mk_sphere(0.11, 16, 12), m["dg_glow"], loc=(0.82, 0.22, 3.78), parent=root, grad=False)

    # Glowing Coral "ON AIR" Box + Prominent Marquee featuring the ACTUAL official Deepgram serif wordmark!
    add_obj("OnAirBox", mk_box(0.86, 0.16, 0.28, 0.03, 2), m["dg_onair"], loc=(-0.72, -1.04, 2.82), parent=root, grad=False)
    add_3d_text("OnAirTxt", "ON AIR", 0.16, 0.02, 0.004, m["porcelain"], loc=(-0.72, -1.14, 2.81), parent=root)
    add_obj("DGMarqueeBack", mk_box(1.96, 0.14, 0.56, 0.04, 3), m["porcelain"], loc=(0, -1.06, 2.28), parent=root)
    add_obj("DGMarqueeFrame", mk_box(2.04, 0.10, 0.64, 0.04, 3), m["obsidian"], loc=(0, -1.03, 2.28), parent=root)
    add_official_logo_plaque("RadioDGLogoPlaque", "deepgram.png", 1.72, 0.46, loc=(0.0, -1.138, 2.28), parent=root)
    return ground_and_export("PIKU_BLDG_DEEPGRAM_RADIO_V01", PARTNER_ICONS_DIR, "bldg_deepgram_radio", cam_mult=2.55, cam_elev=0.52, is_building=True)


def build_bldg_flyio_skyport():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_BLDG_FLYIO_SKYPORT_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Storybook Skyport Newsstand Dock + Overhead Moored Purple Fly.io Hot-Air Balloon!
    add_obj("DockPlinth", mk_box(2.76, 2.12, 0.22, 0.04, 3), m["stone"], loc=(0, 0, 0.11), parent=root)
    add_obj("KioskBody", mk_box(2.28, 1.62, 1.66, 0.05, 3), m["cream"], loc=(0, 0.12, 1.04), parent=root)
    add_obj("KioskTrim", mk_box(2.34, 1.68, 0.56, 0.04, 3), m["fly_purple"], loc=(0, 0.12, 0.48), parent=root)

    # Village Gazette Magazine & Newspaper Rack on Front Counter!
    add_obj("GazetteCounter", mk_box(1.92, 0.52, 0.14, 0.03, 3), m["cedar"], loc=(0, -0.84, 0.88), parent=root)
    add_obj("GazetteWindow", mk_box(1.52, 0.12, 0.72, 0.03, 2), m["glass_warm"], loc=(0, -0.70, 1.32), parent=root, grad=False)
    for ni, (nx, nmat) in enumerate([(-0.62, m["porcelain"]), (-0.22, m["fly_lavender"]), (0.18, m["book_gold"]), (0.58, m["porcelain"])]):
        add_obj(f"Paper_{ni}", mk_box(0.30, 0.05, 0.36, 0.01, 2), nmat, loc=(nx, -0.96, 1.06), rot=(-0.38, 0, 0), parent=root)
        add_obj(f"PaperRoll_{ni}", mk_cyl(0.035, 0.035, 0.28, 10, 0.006), m["cream"], loc=(nx, -1.04, 0.99), rot=(0, math.pi * 0.5, 0.15), parent=root)

    # Brass Skyport Telescope on the right deck
    add_obj("ScopeTri1", mk_cyl(0.03, 0.02, 0.82, 10, 0.0), m["oak_dark"], loc=(1.08, -0.82, 0.56), rot=(0.24, -0.20, 0), parent=root)
    add_obj("ScopeTri2", mk_cyl(0.03, 0.02, 0.82, 10, 0.0), m["oak_dark"], loc=(1.22, -0.82, 0.56), rot=(0.24, 0.20, 0), parent=root)
    add_obj("ScopeTube", mk_cyl(0.065, 0.095, 0.62, 16, 0.012), m["brass"], loc=(1.15, -0.86, 1.04), rot=(math.radians(58), 0, math.radians(-18)), parent=root)

    # Scalloped Canopy + Mooring Mast + Sculpted Purple Fly.io Hot-Air Balloon Hovering Overhead!
    add_obj("CanopyRoof", mk_box(2.58, 2.02, 0.20, 0.05, 3), m["fly_purple"], loc=(0, 0.04, 2.00), parent=root)
    add_obj("CanopyStripe", mk_box(2.64, 2.08, 0.09, 0.03, 2), m["fly_lavender"], loc=(0, 0.04, 1.90), parent=root)
    add_obj("MooringMast", mk_cyl(0.06, 0.05, 0.68, 12, 0.01), m["brass"], loc=(0, 0.08, 2.40), parent=root)
    build_sculpted_flyio_balloon(root, m["fly_purple"], m["fly_lavender"], m["brass"], m["cedar"], loc=(0.0, 0.08, 3.06), scale=1.42, prefix="SkyportBalloon")

    # Prominent Front "Fly.io" Gazette Signboard
    add_obj("FlySignBack", mk_box(1.56, 0.14, 0.52, 0.04, 3), m["porcelain"], loc=(0, -0.98, 2.16), parent=root)
    add_obj("FlySignFrame", mk_box(1.64, 0.10, 0.60, 0.04, 3), m["fly_purple"], loc=(0, -0.95, 2.16), parent=root)
    add_3d_text("FlySignTxt", "fly.io", 0.30, 0.030, 0.006, m["fly_purple"], loc=(0.0, -1.07, 2.15), parent=root)
    return ground_and_export("PIKU_BLDG_FLYIO_SKYPORT_V01", PARTNER_ICONS_DIR, "bldg_flyio_skyport", cam_mult=2.55, cam_elev=0.48, is_building=True)


def build_bldg_workos_gatehouse():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_BLDG_WORKOS_GATEHOUSE_V01", None)
    bpy.context.scene.collection.objects.link(root)

    # Grand Sunlit Sandstone Sanctuary Gatehouse & Travel Passport Arch
    add_obj("GatePlinth", mk_box(2.86, 2.16, 0.22, 0.04, 3), m["stone"], loc=(0, 0, 0.11), parent=root)
    add_obj("LeftPillar", mk_box(0.68, 1.48, 2.02, 0.05, 3), m["sandstone"], loc=(-0.98, 0.08, 1.22), parent=root)
    add_obj("RightPillar", mk_box(0.68, 1.48, 2.02, 0.05, 3), m["sandstone"], loc=(0.98, 0.08, 1.22), parent=root)
    add_obj("CenterWall", mk_box(1.36, 0.88, 1.98, 0.04, 3), m["cream"], loc=(0, 0.32, 1.20), parent=root)
    # Grand arched oak sanctuary door with brushed-brass trim
    add_obj("ArchDoor", mk_box(1.04, 0.16, 1.54, 0.04, 3), m["oak_dark"], loc=(0, -0.14, 0.98), parent=root)
    add_obj("DoorFrame", mk_box(1.18, 0.12, 1.64, 0.04, 2), m["brass"], loc=(0, -0.11, 1.02), parent=root)
    add_obj("DoorRing", mk_torus(0.09, 0.022, 18, 10), m["brass"], loc=(0, -0.24, 1.05), rot=(math.pi * 0.5, 0, 0), parent=root, grad=False)

    # Twin Warm Courtyard Brass Lanterns on Gate Pillars
    for lx in (-0.98, 0.98):
        add_obj(f"LanternBase_{lx}", mk_box(0.24, 0.24, 0.12, 0.02, 2), m["brass"], loc=(lx, -0.68, 1.46), parent=root)
        add_obj(f"LanternGlow_{lx}", mk_cyl(0.09, 0.11, 0.24, 14, 0.015), m["glass_warm"], loc=(lx, -0.68, 1.64), parent=root, grad=False)
        add_obj(f"LanternCap_{lx}", mk_cyl(0.14, 0.03, 0.12, 14, 0.01), m["wos_roof"], loc=(lx, -0.68, 1.82), parent=root)

    # Front Velvet Passport Stamping Desk + Wax Seal Stamp!
    add_obj("StampDesk", mk_box(0.92, 0.50, 0.78, 0.04, 3), m["oak_dark"], loc=(0.88, -1.04, 0.58), parent=root)
    add_obj("StampVelvet", mk_box(0.84, 0.44, 0.06, 0.02, 2), m["velvet_navy"], loc=(0.88, -1.04, 0.98), parent=root)
    add_obj("PassportBook", mk_box(0.32, 0.24, 0.04, 0.01, 2), m["wos_indigo"], loc=(0.74, -1.04, 1.03), rot=(0, 0, 0.18), parent=root)
    add_obj("SealHandle", mk_cyl(0.045, 0.03, 0.14, 12, 0.01), m["brass"], loc=(1.06, -1.02, 1.09), parent=root)
    add_obj("SealKnob", mk_sphere(0.045, 12, 10), m["brass"], loc=(1.06, -1.02, 1.18), parent=root, grad=False)

    # Slate Guild Roof + Solid Pediment Fill + Sculpted WorkOS Split-Hexagon Prism & "WorkOS" Plaque!
    add_obj("Entablature", mk_box(2.96, 1.76, 0.28, 0.04, 3), m["sandstone"], loc=(0, 0.08, 2.34), parent=root)
    add_obj("PedimentFill", mk_box(1.64, 1.62, 0.72, 0.03, 2), m["sandstone"], loc=(0, 0.08, 2.66), scale=(1.0, 1.0, 0.78), parent=root)
    add_obj("GateRoofL", mk_box(1.76, 1.98, 0.20, 0.04, 3), m["wos_roof"], loc=(-0.78, 0.08, 2.86), rot=(0, math.radians(-26), 0), parent=root)
    add_obj("GateRoofR", mk_box(1.76, 1.98, 0.20, 0.04, 3), m["wos_roof"], loc=(0.78, 0.08, 2.86), rot=(0, math.radians(26), 0), parent=root)
    add_obj("GateCrestBack", mk_box(1.94, 0.16, 0.62, 0.04, 3), m["porcelain"], loc=(0, -0.82, 2.52), parent=root)
    add_obj("GateCrestFrame", mk_box(2.02, 0.12, 0.70, 0.04, 3), m["obsidian"], loc=(0, -0.79, 2.52), parent=root)
    add_official_logo_plaque("GateWOSLogoPlaque", "workos.png", 1.74, 0.48, loc=(0.0, -0.908, 2.52), parent=root)
    return ground_and_export("PIKU_BLDG_WORKOS_GATEHOUSE_V01", PARTNER_ICONS_DIR, "bldg_workos_gatehouse", cam_mult=2.50, cam_elev=0.52, is_building=True)


# ==============================================================================
# PART B: 5 SCULPTED 3D COLLECTIBLE PARTNER LOGO MEDALLIONS (Explore Pickups!)
# ==============================================================================
def build_medallion_base(root, m, ring_mat, plate_mat):
    add_obj("Med_Foot", mk_cyl(0.24, 0.21, 0.08, 24, 0.016), m["brass"], loc=(0, 0, 0.04), parent=root)
    add_obj("Med_Ring", mk_torus(0.32, 0.036, 32, 14), ring_mat, loc=(0, 0, 0.40), rot=(math.pi * 0.5, 0, 0), parent=root)
    add_obj("Med_BackPlate", mk_cyl(0.30, 0.30, 0.06, 28, 0.014), plate_mat, loc=(0, 0.02, 0.40), rot=(math.pi * 0.5, 0, 0), parent=root)
    add_obj("Med_RimGlow", mk_torus(0.295, 0.012, 28, 10), m["brass"], loc=(0, -0.02, 0.40), rot=(math.pi * 0.5, 0, 0), parent=root, grad=False)


def build_logo_box():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_LOGO_BOX_V01", None)
    bpy.context.scene.collection.objects.link(root)
    build_medallion_base(root, m, m["box_blue"], m["porcelain"])
    build_sculpted_box_logo(root, m["box_blue"], loc=(0.0, -0.045, 0.42), scale=0.46, prefix="ColBoxLogo")
    return ground_and_export("PIKU_LOGO_BOX_V01", ICONS_DIR, "partner_logo_box", cam_mult=2.35, cam_elev=0.45)


def build_logo_pinecone():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_LOGO_PINECONE_V01", None)
    bpy.context.scene.collection.objects.link(root)
    build_medallion_base(root, m, m["pine_indigo"], m["porcelain"])
    build_sculpted_pinecone_emblem(root, m["pine_indigo"], m["pine_glow"], loc=(0.0, -0.048, 0.41), scale=0.86, prefix="ColPineLogo")
    return ground_and_export("PIKU_LOGO_PINECONE_V01", ICONS_DIR, "partner_logo_pinecone", cam_mult=2.35, cam_elev=0.45)


def build_logo_deepgram():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_LOGO_DEEPGRAM_V01", None)
    bpy.context.scene.collection.objects.link(root)
    build_medallion_base(root, m, m["dg_teal"], m["obsidian"])
    build_sculpted_deepgram_emblem(root, m["porcelain"], m["dg_glow"], loc=(0.02, -0.050, 0.40), scale=0.82, prefix="ColDGLogo")
    return ground_and_export("PIKU_LOGO_DEEPGRAM_V01", ICONS_DIR, "partner_logo_deepgram", cam_mult=2.35, cam_elev=0.45)


def build_logo_flyio():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_LOGO_FLYIO_V01", None)
    bpy.context.scene.collection.objects.link(root)
    build_medallion_base(root, m, m["fly_purple"], m["porcelain"])
    build_sculpted_flyio_balloon(root, m["fly_purple"], m["fly_lavender"], m["brass"], m["cedar"], loc=(0.0, -0.05, 0.32), scale=0.48, prefix="ColFlyLogo")
    return ground_and_export("PIKU_LOGO_FLYIO_V01", ICONS_DIR, "partner_logo_flyio", cam_mult=2.35, cam_elev=0.45)


def build_logo_workos():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_LOGO_WORKOS_V01", None)
    bpy.context.scene.collection.objects.link(root)
    build_medallion_base(root, m, m["obsidian"], m["porcelain"])
    build_sculpted_workos_prism(root, m["obsidian"], m["wos_indigo"], loc=(0.0, -0.050, 0.40), scale=0.86, prefix="ColWOSLogo")
    return ground_and_export("PIKU_LOGO_WORKOS_V01", ICONS_DIR, "partner_logo_workos", cam_mult=2.35, cam_elev=0.45)


# ==============================================================================
# PART C: 5 COLLECTIBLE 3D PARTNER KEEPSAKES (First-Visit Landmark Souvenirs!)
# ==============================================================================
def build_keep_box_parcel():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_KEEP_BOX_PARCEL_V01", None)
    bpy.context.scene.collection.objects.link(root)
    add_obj("ParcelBox", mk_box(0.42, 0.34, 0.28, 0.035, 3), m["kraft"], loc=(0, 0, 0.14), parent=root)
    add_obj("RibbonX", mk_box(0.44, 0.075, 0.30, 0.014, 2), m["box_blue"], loc=(0, 0, 0.145), parent=root)
    add_obj("RibbonY", mk_box(0.075, 0.36, 0.30, 0.014, 2), m["box_blue"], loc=(0, 0, 0.145), parent=root)
    # Sculpted ribbon bow + wax seal + postcard tucked in!
    add_obj("BowKnot", mk_sphere(0.048, 14, 10), m["box_blue"], loc=(0, 0, 0.31), parent=root)
    add_obj("BowL", mk_sphere(0.08, 14, 10, sx=1.25, sy=0.55, sz=0.65), m["box_blue"], loc=(-0.085, 0, 0.32), rot=(0, 0.25, 0), parent=root)
    add_obj("BowR", mk_sphere(0.08, 14, 10, sx=1.25, sy=0.55, sz=0.65), m["box_blue"], loc=(0.085, 0, 0.32), rot=(0, -0.25, 0), parent=root)
    add_obj("Postcard", mk_box(0.22, 0.02, 0.16, 0.005, 2), m["porcelain"], loc=(0.11, -0.08, 0.34), rot=(-0.22, 0.18, -0.25), parent=root)
    add_obj("WaxSeal", mk_cyl(0.042, 0.042, 0.022, 16, 0.006), m["wax_red"], loc=(0.0, -0.175, 0.14), rot=(math.pi * 0.5, 0, 0), parent=root, grad=False)
    return ground_and_export("PIKU_KEEP_BOX_PARCEL_V01", ICONS_DIR, "keep_box_parcel", cam_mult=2.35, cam_elev=0.65)


def build_keep_pinecone_acorn():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_KEEP_PINECONE_ACORN_V01", None)
    bpy.context.scene.collection.objects.link(root)
    add_obj("AcornStand", mk_cyl(0.18, 0.15, 0.06, 20, 0.015), m["cedar"], loc=(0, 0, 0.03), parent=root)
    add_obj("AcornCrystal", mk_sphere(0.17, 10, 8, sx=0.92, sy=0.92, sz=1.28), m["memory_violet"], loc=(0, 0, 0.24), parent=root, grad=False)
    add_obj("AcornInner", mk_sphere(0.11, 10, 8, sx=0.9, sy=0.9, sz=1.2), m["pine_glow"], loc=(0, 0, 0.24), parent=root, grad=False)
    add_obj("AcornCap", mk_sphere(0.19, 18, 12, sx=1.0, sy=1.0, sz=0.62), m["brass"], loc=(0, 0, 0.42), parent=root)
    add_obj("AcornStem", mk_cyl(0.028, 0.022, 0.11, 10, 0.006), m["oak_dark"], loc=(0, 0, 0.55), rot=(0.18, 0.12, 0), parent=root)
    for i in range(6):
        ang = (i / 6) * math.tau
        add_obj(f"ScalePetal_{i}", mk_sphere(0.055, 10, 8, sx=1.0, sy=0.6, sz=1.2), m["pine_indigo"], loc=(math.cos(ang) * 0.15, math.sin(ang) * 0.15, 0.37), rot=(0.35, 0, ang), parent=root)
    return ground_and_export("PIKU_KEEP_PINECONE_ACORN_V01", ICONS_DIR, "keep_pinecone_acorn", cam_mult=2.40, cam_elev=0.58)


def build_keep_deepgram_mic():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_KEEP_DEEPGRAM_MIC_V01", None)
    bpy.context.scene.collection.objects.link(root)
    add_obj("MicBase", mk_cyl(0.18, 0.16, 0.06, 24, 0.015), m["obsidian"], loc=(0, 0, 0.03), parent=root)
    add_obj("MicBaseGlow", mk_torus(0.165, 0.014, 24, 10), m["dg_glow"], loc=(0, 0, 0.06), parent=root, grad=False)
    add_obj("MicStem", mk_cyl(0.032, 0.028, 0.22, 14, 0.006), m["silver"], loc=(0, 0, 0.16), parent=root)
    add_obj("MicYoke", mk_torus(0.145, 0.020, 22, 10, arc_start=math.pi, arc_end=math.tau), m["dg_teal"], loc=(0, 0, 0.36), rot=(math.pi * 0.5, 0, 0), parent=root)
    add_obj("MicCapsule", mk_sphere(0.125, 22, 16, sx=0.86, sy=0.86, sz=1.35), m["silver"], loc=(0, 0, 0.40), parent=root)
    for rz in (0.33, 0.40, 0.47):
        add_obj(f"MicGrille_{rz}", mk_torus(0.108, 0.011, 22, 8), m["dg_glow"] if rz == 0.40 else m["obsidian"], loc=(0, 0, rz), parent=root, grad=False)
    return ground_and_export("PIKU_KEEP_DEEPGRAM_MIC_V01", ICONS_DIR, "keep_deepgram_mic", cam_mult=2.40, cam_elev=0.52)


def build_keep_flyio_balloon():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_KEEP_FLYIO_BALLOON_V01", None)
    bpy.context.scene.collection.objects.link(root)
    add_obj("FigBase", mk_cyl(0.20, 0.18, 0.07, 24, 0.016), m["brass"], loc=(0, 0, 0.035), parent=root)
    # Fluffy sculpted cloud cluster at base
    for cx, cy, cr in [(-0.09, -0.04, 0.085), (0.09, -0.03, 0.080), (0.0, 0.06, 0.090), (0.0, -0.06, 0.075)]:
        add_obj(f"Cloud_{cx}_{cy}", mk_sphere(cr, 16, 12, sx=1.15, sy=1.1, sz=0.72), m["porcelain"], loc=(cx, cy, 0.11), parent=root)
    add_obj("BrassRod", mk_cyl(0.014, 0.014, 0.16, 10, 0.0), m["brass"], loc=(0, 0, 0.18), parent=root)
    build_sculpted_flyio_balloon(root, m["fly_purple"], m["fly_lavender"], m["brass"], m["cedar"], loc=(0, 0, 0.36), scale=0.55, prefix="KeepFly")
    return ground_and_export("PIKU_KEEP_FLYIO_BALLOON_V01", ICONS_DIR, "keep_flyio_balloon", cam_mult=2.45, cam_elev=0.50)


def build_keep_workos_compass():
    clear_scene()
    m = make_partner_materials()
    root = bpy.data.objects.new("PIKU_KEEP_WORKOS_COMPASS_V01", None)
    bpy.context.scene.collection.objects.link(root)
    # Ornate tilted pocket compass resting upright on its hinged brass base
    add_obj("CompFoot", mk_cyl(0.18, 0.16, 0.05, 22, 0.012), m["oak_dark"], loc=(0, 0, 0.025), parent=root)
    comp = bpy.data.objects.new("CompBody", None)
    bpy.context.scene.collection.objects.link(comp)
    comp.location = Vector((0, 0, 0.25))
    comp.rotation_euler = Euler((math.radians(62), 0, 0))
    comp.parent = root
    add_obj("CompCase", mk_cyl(0.22, 0.22, 0.08, 28, 0.020), m["brass"], loc=(0, 0, 0), parent=comp)
    add_obj("CompDial", mk_cyl(0.185, 0.185, 0.02, 24, 0.005), m["porcelain"], loc=(0, 0, 0.038), parent=comp)
    add_obj("CompBezel", mk_torus(0.20, 0.024, 28, 10), m["brass"], loc=(0, 0, 0.044), parent=comp)
    # Spinning indigo & gold prism needle inside dial!
    add_obj("NeedleN", mk_cyl(0.032, 0.004, 0.14, 6, 0.002), m["wos_indigo"], loc=(0, 0.065, 0.056), rot=(-math.pi * 0.5, 0, 0), parent=comp, grad=False)
    add_obj("NeedleS", mk_cyl(0.032, 0.004, 0.14, 6, 0.002), m["wax_red"], loc=(0, -0.065, 0.056), rot=(math.pi * 0.5, 0, 0), parent=comp, grad=False)
    add_obj("NeedlePin", mk_sphere(0.028, 12, 10), m["brass"], loc=(0, 0, 0.062), parent=comp, grad=False)
    add_obj("CrownLoop", mk_torus(0.055, 0.014, 18, 8), m["brass"], loc=(0, 0.255, 0.0), parent=comp)
    return ground_and_export("PIKU_KEEP_WORKOS_COMPASS_V01", ICONS_DIR, "keep_workos_compass", cam_mult=2.35, cam_elev=0.52)


def build_all():
    results = []
    builders = [
        build_bldg_box_post,
        build_bldg_pinecone_library,
        build_bldg_deepgram_radio,
        build_bldg_flyio_skyport,
        build_bldg_workos_gatehouse,
        build_logo_box,
        build_logo_pinecone,
        build_logo_deepgram,
        build_logo_flyio,
        build_logo_workos,
        build_keep_box_parcel,
        build_keep_pinecone_acorn,
        build_keep_deepgram_mic,
        build_keep_flyio_balloon,
        build_keep_workos_compass,
    ]
    for fn in builders:
        results.append(fn())
    print("ALL 15 PARTNER PACK ASSETS BUILT:", len(results), flush=True)
    return results


if __name__ == "__main__":
    build_all()
