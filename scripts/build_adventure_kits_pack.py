"""
PIKU: Hand-Painted 2.5D Adventure Kits & Equipment Pack (16 Models + 16 Transparent 3D Icons)
Uses the exact approved hand-painted 2.5D storybook texture system (`piku_stylized_world_lib.py`).
No hand-socketing: containers & tools are displayed live on the interactive Adventure Kit Dock,
deployable camp/beach/picnic props spawn directly as 3D models in the world, and bags/baskets
visibly collect items and unpack with a celebration animation back into Inventory!

Models built (16 total):
  Kit 1 (Forest Explorer):
    - PIKU_KIT_EXPLORER_PACK_V01.glb
    - PIKU_KIT_BRASS_LANTERN_V01.glb
    - PIKU_KIT_MAGNIFYING_GLASS_V01.glb
    - PIKU_KIT_EXPLORER_COMPASS_V01.glb
  Kit 2 (Tideglass Beach):
    - PIKU_KIT_SHELL_BASKET_V01.glb
    - PIKU_KIT_BEACH_SHOVEL_V01.glb
    - PIKU_KIT_BEACH_UMBRELLA_V01.glb  (deployable full-scale 3D world prop)
    - PIKU_KIT_SPECIMEN_JAR_V01.glb
  Kit 3 (Cozy Picnic & Campout):
    - PIKU_KIT_PICNIC_BASKET_V01.glb
    - PIKU_KIT_CAMPING_TENT_V01.glb    (deployable full-scale 3D world prop)
    - PIKU_KIT_THERMOS_V01.glb
    - PIKU_KIT_PICNIC_BLANKET_V01.glb  (deployable full-scale 3D world prop)
  Kit 4 (Field Sketching & Photography):
    - PIKU_KIT_ARTIST_SATCHEL_V01.glb
    - PIKU_KIT_FIELD_CAMERA_V01.glb
    - PIKU_KIT_SKETCHBOOK_V01.glb
    - PIKU_KIT_BRASS_SPYGLASS_V01.glb
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

sys.path.insert(0, os.path.dirname(__file__))
import piku_stylized_world_lib as sw

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku"
EXPORTS_DIR = os.path.join(BASE_DIR, "assets", "blender", "exports")
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "kit-icons")
QC_DIR = os.path.join(BASE_DIR, "assets", "blender", "previews", "adventure_kits_qc")
os.makedirs(EXPORTS_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)
os.makedirs(QC_DIR, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)


def add_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), uv_scale=1.2, grad=True, bot_tint=(0.78, 0.74, 0.80), top_tint=(1.08, 1.06, 0.99)):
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
        sw.apply_vertex_gradient(obj, bot_tint=bot_tint, top_tint=top_tint)
    return obj


def mk_box(sx, sy, sz, bevel=0.025, segs=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0 and len(bm.edges) > 0:
        b = min(bevel, min(sx, sy, sz) * 0.36)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type="OFFSET", segments=segs, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def mk_cyl(r_bot, r_top, h, segs=24, bevel=0.012):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h)
    if bevel > 0:
        end_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        if end_edges:
            b = min(bevel, min(r_bot, r_top, h * 0.35) * 0.42)
            if b > 0.001:
                bmesh.ops.bevel(bm, geom=end_edges, offset=b, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def mk_sphere(r, u=24, v=16, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def mk_torus(major_r, minor_r, maj_segs=28, min_segs=14, arc=2.0 * math.pi, start_ang=0.0):
    bm = bmesh.new()
    rings = []
    closed = abs(arc - 2.0 * math.pi) < 1e-3
    steps = maj_segs if closed else maj_segs + 1
    for i in range(steps):
        a = start_ang + (i / maj_segs) * arc
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_segs):
            b = (j / min_segs) * 2.0 * math.pi
            cb, sb = math.cos(b), math.sin(b)
            r = major_r + minor_r * cb
            ring.append(bm.verts.new((r * ca, r * sa, minor_r * sb)))
        rings.append(ring)
    n_rings = len(rings)
    for i in range(n_rings if closed else n_rings - 1):
        r0 = rings[i]
        r1 = rings[(i + 1) % n_rings]
        for j in range(min_segs):
            jn = (j + 1) % min_segs
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return bm


def make_kit_materials():
    """Shared hand-painted 2.5D PBR palette matching PIKU's stylized worlds & homes."""
    m = {}
    m["wood"] = sw.make_stylized_mat("KitWood", "painted_wood", (0.48, 0.27, 0.14), (0.68, 0.42, 0.22), (0.86, 0.65, 0.42), roughness=0.72)
    m["wood_dark"] = sw.make_stylized_mat("KitWoodDark", "painted_wood", (0.28, 0.15, 0.09), (0.42, 0.24, 0.14), (0.58, 0.36, 0.22), roughness=0.74)
    m["wicker"] = sw.make_stylized_mat("KitWicker", "painted_thatch", (0.62, 0.42, 0.20), (0.82, 0.62, 0.34), (0.94, 0.80, 0.54), roughness=0.78)
    m["sage"] = sw.make_stylized_mat("KitSage", "painted_foliage", (0.30, 0.48, 0.32), (0.44, 0.64, 0.43), (0.62, 0.78, 0.56), roughness=0.82)
    m["cream"] = sw.make_stylized_mat("KitCream", "painted_rock", (0.84, 0.77, 0.65), (0.94, 0.89, 0.79), (0.98, 0.95, 0.88), roughness=0.80)
    m["leather"] = sw.make_stylized_mat("KitLeather", "painted_wood", (0.46, 0.22, 0.11), (0.64, 0.33, 0.16), (0.78, 0.48, 0.26), roughness=0.64)
    m["terracotta"] = sw.make_stylized_mat("KitTerra", "painted_rock", (0.68, 0.28, 0.18), (0.82, 0.39, 0.24), (0.92, 0.54, 0.36), roughness=0.66)
    m["coral"] = sw.make_stylized_mat("KitCoral", "painted_rock", (0.82, 0.28, 0.24), (0.94, 0.42, 0.34), (0.98, 0.62, 0.50), roughness=0.58)
    m["mint"] = sw.make_stylized_mat("KitMint", "painted_rock", (0.34, 0.72, 0.66), (0.52, 0.84, 0.78), (0.74, 0.94, 0.88), roughness=0.48)
    m["sky"] = sw.make_stylized_mat("KitSky", "painted_rock", (0.28, 0.56, 0.82), (0.46, 0.72, 0.92), (0.70, 0.86, 0.98), roughness=0.52)
    m["brass"] = sw.make_stylized_mat("KitBrass", "painted_rock", (0.74, 0.54, 0.18), (0.92, 0.74, 0.30), (1.00, 0.88, 0.52), roughness=0.30, metallic=0.82)
    m["iron"] = sw.make_stylized_mat("KitIron", "painted_rock", (0.18, 0.20, 0.24), (0.28, 0.31, 0.36), (0.42, 0.46, 0.52), roughness=0.45, metallic=0.70)
    m["glow_warm"] = sw.make_stylized_mat("KitGlowWarm", "painted_rock", (0.98, 0.68, 0.22), (1.0, 0.84, 0.42), (1.0, 0.94, 0.72), roughness=0.22, emission=(1.0, 0.74, 0.26), emission_strength=0.68)
    m["glass_aqua"] = sw.make_stylized_mat("KitGlassAqua", "painted_waterfall", (0.24, 0.66, 0.84), (0.46, 0.82, 0.94), (0.78, 0.94, 0.99), roughness=0.14, metallic=0.06, emission=(0.24, 0.68, 0.88), emission_strength=0.14)
    m["berry"] = sw.make_stylized_mat("KitBerry", "painted_rock", (0.58, 0.12, 0.24), (0.78, 0.20, 0.34), (0.94, 0.38, 0.50), roughness=0.38)
    m["gold_yellow"] = sw.make_stylized_mat("KitGoldYellow", "painted_rock", (0.86, 0.68, 0.18), (0.98, 0.82, 0.30), (1.0, 0.92, 0.56), roughness=0.60)
    m["gingham"] = sw.make_stylized_mat("KitGingham", "painted_terracotta", (0.86, 0.26, 0.26), (0.96, 0.88, 0.82), (0.98, 0.96, 0.92), roughness=0.82)
    m["cork"] = sw.make_stylized_mat("KitCork", "painted_bark", (0.58, 0.40, 0.22), (0.74, 0.54, 0.32), (0.86, 0.68, 0.44), roughness=0.88)
    return m


# =============================================================================
# KIT 1: FOREST EXPLORER KIT
# =============================================================================

def build_explorer_pack(m):
    # Chunky sage canvas backpack with open top rim, leather straps, brass buckles & rolled bedroll!
    add_obj("Pack_Body", mk_box(0.56, 0.36, 0.64, bevel=0.08, segs=4), m["sage"], loc=(0, 0, 0.36))
    # Dark cozy recessed open interior top well
    add_obj("Pack_Interior", mk_box(0.42, 0.24, 0.16, bevel=0.03), m["wood_dark"], loc=(0, 0, 0.64))
    # Open rolled-back leather flap tilted behind opening so treasures peek out cleanly
    add_obj("Pack_Flap", mk_box(0.50, 0.32, 0.08, bevel=0.03), m["leather"], loc=(0, 0.14, 0.72), rot=(0.55, 0, 0))
    # Front chunky pocket + brass turn-clasp
    add_obj("Pack_FrontPocket", mk_box(0.42, 0.14, 0.26, bevel=0.045), m["sage"], loc=(0, -0.21, 0.24))
    add_obj("Pack_PocketFlap", mk_box(0.44, 0.15, 0.06, bevel=0.025), m["leather"], loc=(0, -0.21, 0.38))
    add_obj("Pack_Clasp", mk_cyl(0.038, 0.038, 0.03, segs=16), m["brass"], loc=(0, -0.285, 0.35), rot=(math.pi / 2, 0, 0))
    # Two vertical caramel leather straps + brass buckles
    for sx in (-0.15, 0.15):
        add_obj(f"Pack_Strap_{sx}", mk_box(0.065, 0.40, 0.54, bevel=0.015), m["leather"], loc=(sx, -0.01, 0.38))
        add_obj(f"Pack_Buckle_{sx}", mk_box(0.085, 0.05, 0.08, bevel=0.014), m["brass"], loc=(sx, -0.20, 0.52))
    # Side pockets
    for sx in (-0.31, 0.31):
        add_obj(f"Pack_SidePocket_{sx}", mk_box(0.11, 0.22, 0.24, bevel=0.035), m["cream"], loc=(sx, 0, 0.26))
    # Cozy rolled cream sleeping mat strapped under bottom!
    add_obj("Pack_Bedroll", mk_cyl(0.095, 0.095, 0.62, segs=20), m["cream"], loc=(0, -0.03, 0.095), rot=(0, math.pi / 2, 0))
    for sx in (-0.18, 0.18):
        add_obj(f"Pack_BedStrap_{sx}", mk_torus(0.10, 0.016, 20, 10), m["leather"], loc=(sx, -0.03, 0.095), rot=(0, math.pi / 2, 0))
    # Top carrying handle
    add_obj("Pack_Handle", mk_torus(0.11, 0.022, 20, 10, arc=math.pi), m["leather"], loc=(0, 0.08, 0.72), rot=(math.pi / 2, 0, 0))


def build_brass_lantern(m):
    # Chunky warm glowing storybook camping lantern
    add_obj("Lantern_Base", mk_cyl(0.24, 0.20, 0.12, segs=24), m["brass"], loc=(0, 0, 0.06))
    add_obj("Lantern_BaseRim", mk_torus(0.21, 0.024, 24, 12), m["wood_dark"], loc=(0, 0, 0.12))
    # Glowing golden glass chamber
    add_obj("Lantern_Glass", mk_cyl(0.15, 0.17, 0.36, segs=24, bevel=0.02), m["glow_warm"], loc=(0, 0, 0.30))
    # Inner flame core
    add_obj("Lantern_Flame", mk_sphere(0.065, sx=0.8, sy=0.8, sz=1.5), m["coral"], loc=(0, 0, 0.28))
    # 4 protective curved brass guard ribs
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        add_obj(f"Lantern_Rib_{k}", mk_cyl(0.018, 0.018, 0.40, segs=12), m["brass"], loc=(0.185 * math.cos(a), 0.185 * math.sin(a), 0.31))
    # Stepped brass dome roof & chimney cap
    add_obj("Lantern_Hood", mk_cyl(0.24, 0.12, 0.14, segs=24), m["brass"], loc=(0, 0, 0.54))
    add_obj("Lantern_Chimney", mk_cyl(0.10, 0.08, 0.10, segs=20), m["terracotta"], loc=(0, 0, 0.64))
    add_obj("Lantern_Cap", mk_cyl(0.11, 0.04, 0.05, segs=20), m["brass"], loc=(0, 0, 0.71))
    # Arched hanging handle
    add_obj("Lantern_Handle", mk_torus(0.18, 0.018, 24, 10, arc=math.pi), m["brass"], loc=(0, 0, 0.64), rot=(math.pi / 2, 0, 0))


def build_magnifying_glass(m):
    # Chunky tilted carved-wood & brass magnifying glass (display pose)
    rot_tilt = (0.35, 0.0, -0.45)
    # Turned wooden handle
    add_obj("Mag_Handle", mk_cyl(0.055, 0.042, 0.44, segs=20, bevel=0.018), m["wood"], loc=(0, 0, 0.22))
    add_obj("Mag_Pommel", mk_sphere(0.062), m["brass"], loc=(0, 0, 0.045))
    add_obj("Mag_Ferrule", mk_cyl(0.052, 0.058, 0.08, segs=20), m["brass"], loc=(0, 0, 0.44))
    # Thick beveled brass frame ring
    add_obj("Mag_Ring", mk_torus(0.22, 0.036, 32, 16), m["brass"], loc=(0, 0, 0.68), rot=(math.pi / 2, 0, 0))
    # Sparkling crystal lens
    add_obj("Mag_Lens", mk_sphere(0.20, sx=1.0, sy=0.22, sz=1.0), m["glass_aqua"], loc=(0, 0, 0.68))
    # Specular sparkle glint pill
    add_obj("Mag_Glint", mk_sphere(0.045, sx=1.4, sy=0.4, sz=0.6), m["cream"], loc=(-0.08, -0.045, 0.76), rot=(0, 0.5, 0))
    # Tilt whole group subtly for hero silhouette? Keep upright with slight yaw for iconic look


def build_explorer_compass(m):
    # Open-lid ornate brass pocket compass
    add_obj("Comp_Base", mk_cyl(0.28, 0.29, 0.11, segs=32, bevel=0.02), m["brass"], loc=(0, 0, 0.06))
    add_obj("Comp_Dial", mk_cyl(0.24, 0.24, 0.025, segs=32, bevel=0.005), m["cream"], loc=(0, 0, 0.115))
    # Cardinal brass pips (N/S/E/W)
    for k in range(4):
        a = k * math.pi / 2
        add_obj(f"Comp_Pip_{k}", mk_box(0.035, 0.07, 0.025, bevel=0.008), m["coral"] if k == 1 else m["wood_dark"], loc=(0.18 * math.cos(a), 0.18 * math.sin(a), 0.132), rot=(0, 0, a))
    # Two-tone compass needle
    add_obj("Comp_NeedleN", mk_cyl(0.035, 0.005, 0.17, segs=8, bevel=0.0), m["coral"], loc=(0, -0.08, 0.15), rot=(math.pi / 2, 0, 0))
    add_obj("Comp_NeedleS", mk_cyl(0.035, 0.005, 0.17, segs=8, bevel=0.0), m["sky"], loc=(0, 0.08, 0.15), rot=(-math.pi / 2, 0, 0))
    add_obj("Comp_Pin", mk_sphere(0.036), m["brass"], loc=(0, 0, 0.155))
    # Hinged open brass lid tilted up at 110 deg
    add_obj("Comp_Lid", mk_cyl(0.27, 0.25, 0.045, segs=32, bevel=0.015), m["brass"], loc=(0, 0.24, 0.34), rot=(1.28, 0, 0))
    add_obj("Comp_LidEmblem", mk_sphere(0.075, sx=1.0, sy=1.0, sz=0.35), m["mint"], loc=(0, 0.23, 0.34), rot=(1.28, 0, 0))
    # Pocket loop ring
    add_obj("Comp_Loop", mk_torus(0.08, 0.018, 20, 10), m["brass"], loc=(0, -0.33, 0.08))


# =============================================================================
# KIT 2: TIDEGLASS BEACH KIT
# =============================================================================

def build_shell_basket(m):
    # Hand-painted open woven wicker foraging basket with pastel aqua scalloped liner
    add_obj("Basket_Body", mk_cyl(0.24, 0.34, 0.34, segs=24, bevel=0.025), m["wicker"], loc=(0, 0, 0.17))
    # Recessed interior basin
    add_obj("Basket_Inside", mk_cyl(0.21, 0.29, 0.10, segs=24), m["wood_dark"], loc=(0, 0, 0.31))
    # Braided wicker top rim + decorative aqua liner drape
    add_obj("Basket_Rim", mk_torus(0.33, 0.042, 28, 12), m["wicker"], loc=(0, 0, 0.34))
    add_obj("Basket_Liner", mk_torus(0.32, 0.048, 24, 12), m["mint"], loc=(0, 0, 0.335), scale=(1.02, 1.02, 0.72))
    # Arched woven carrying handle
    add_obj("Basket_Handle", mk_torus(0.32, 0.032, 28, 12, arc=math.pi), m["wood"], loc=(0, 0, 0.34), rot=(math.pi / 2, 0, 0))
    # Cute decorative coral seashell charm pinned on the front!
    add_obj("Basket_ShellCharm", mk_sphere(0.08, sx=1.15, sy=0.45, sz=0.95), m["coral"], loc=(0, -0.33, 0.22))


def build_beach_shovel(m):
    # Chunky painted coral-enamel sand shovel with connected ergonomic oak D-handle
    add_obj("Shovel_Blade", mk_box(0.26, 0.055, 0.32, bevel=0.024, segs=3), m["coral"], loc=(0, 0, 0.18))
    add_obj("Shovel_ScoopTip", mk_cyl(0.13, 0.04, 0.10, segs=16, bevel=0.01), m["coral"], loc=(0, 0, 0.04), scale=(1.0, 0.35, 1.0))
    add_obj("Shovel_Neck", mk_cyl(0.038, 0.032, 0.14, segs=16), m["brass"], loc=(0, 0, 0.36))
    add_obj("Shovel_Shaft", mk_cyl(0.032, 0.032, 0.40, segs=16), m["wood"], loc=(0, 0, 0.58))
    # Properly connected U-bracket curving UP from top of shaft + oak top bar!
    add_obj("Shovel_GripArc", mk_torus(0.095, 0.025, 20, 10, arc=math.pi), m["mint"], loc=(0, 0, 0.87), rot=(-math.pi / 2, 0, 0))
    add_obj("Shovel_GripBar", mk_cyl(0.028, 0.028, 0.22, segs=14), m["wood"], loc=(0, 0, 0.875), rot=(0, math.pi / 2, 0))


def build_beach_umbrella(m):
    # FULL-SCALE DEPLOYABLE 3D WORLD PROP (~1.95m tall!)
    # Sand-mound wooden anchor stand + rolled beach towel at base
    add_obj("Umb_Base", mk_cyl(0.36, 0.24, 0.12, segs=20, bevel=0.025), m["wood"], loc=(0, 0, 0.06))
    add_obj("Umb_Pole", mk_cyl(0.048, 0.044, 1.88, segs=16), m["wood"], loc=(0, 0, 0.96))
    add_obj("Umb_Finial", mk_sphere(0.085), m["brass"], loc=(0, 0, 1.98))
    # 8 alternating coral & cream chunky scalloped canopy petals!
    n_panels = 8
    for k in range(n_panels):
        a = (k / n_panels) * 2.0 * math.pi
        mat_p = m["coral"] if k % 2 == 0 else m["cream"]
        # Tapered wedge panel radiating outward and downward from apex
        bm = bmesh.new()
        r_out = 1.18
        a0 = a - math.pi / n_panels
        a1 = a + math.pi / n_panels
        v_top = bm.verts.new((0, 0, 1.92))
        v_m0 = bm.verts.new((0.68 * math.cos(a0), 0.68 * math.sin(a0), 1.66))
        v_m1 = bm.verts.new((0.68 * math.cos(a1), 0.68 * math.sin(a1), 1.66))
        v_e0 = bm.verts.new((r_out * math.cos(a0), r_out * math.sin(a0), 1.38))
        v_e1 = bm.verts.new((r_out * math.cos(a1), r_out * math.sin(a1), 1.38))
        v_f0 = bm.verts.new((r_out * 1.01 * math.cos(a0), r_out * 1.01 * math.sin(a0), 1.24))
        v_f1 = bm.verts.new((r_out * 1.01 * math.cos(a1), r_out * 1.01 * math.sin(a1), 1.24))
        bm.faces.new((v_top, v_m0, v_m1))
        bm.faces.new((v_m0, v_e0, v_e1, v_m1))
        bm.faces.new((v_e0, v_f0, v_f1, v_e1))
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.045)
        add_obj(f"Umb_Panel_{k}", bm, mat_p, uv_scale=0.8)
    # Cozy rolled aqua beach towel resting beside the umbrella stand
    add_obj("Umb_Towel", mk_cyl(0.11, 0.11, 0.56, segs=18), m["mint"], loc=(0.48, -0.22, 0.11), rot=(0, math.pi / 2, 0.45))


def build_specimen_jar(m):
    # Chunky glass tidepool apothecary jar with cork stopper, glowing sea-glass & brass tag
    add_obj("Jar_Body", mk_cyl(0.22, 0.21, 0.40, segs=24, bevel=0.05), m["glass_aqua"], loc=(0, 0, 0.21))
    add_obj("Jar_Neck", mk_cyl(0.14, 0.16, 0.09, segs=24, bevel=0.02), m["glass_aqua"], loc=(0, 0, 0.43))
    add_obj("Jar_Cork", mk_cyl(0.115, 0.135, 0.13, segs=20, bevel=0.02), m["cork"], loc=(0, 0, 0.52))
    # Twine collar & brass specimen tag
    add_obj("Jar_Twine", mk_torus(0.145, 0.020, 24, 10), m["wicker"], loc=(0, 0, 0.43))
    add_obj("Jar_Tag", mk_box(0.11, 0.025, 0.14, bevel=0.008), m["brass"], loc=(0.06, -0.18, 0.34), rot=(0.18, 0.2, 0))
    # Tiny glowing treasure gems & starfish nestled inside bottom of jar
    add_obj("Jar_Gem1", mk_sphere(0.065), m["glow_warm"], loc=(-0.06, -0.04, 0.11))
    add_obj("Jar_Gem2", mk_sphere(0.055), m["coral"], loc=(0.07, 0.02, 0.10))
    add_obj("Jar_Gem3", mk_sphere(0.050), m["mint"], loc=(0.0, 0.07, 0.10))


# =============================================================================
# KIT 3: COZY PICNIC & CAMPOUT KIT
# =============================================================================

def build_picnic_basket(m):
    # Classic checkered-lined wicker picnic hamper with arched handle & leather straps
    add_obj("Picnic_Base", mk_box(0.62, 0.42, 0.36, bevel=0.06, segs=3), m["wicker"], loc=(0, 0, 0.19))
    add_obj("Picnic_Inside", mk_box(0.50, 0.30, 0.10, bevel=0.02), m["wood_dark"], loc=(0, 0, 0.34))
    # Gingham red-and-cream cloth liner draped over edges
    add_obj("Picnic_Liner", mk_box(0.66, 0.46, 0.08, bevel=0.03), m["gingham"], loc=(0, 0, 0.37))
    # Slightly propped-open dual lids inviting treasures in!
    add_obj("Picnic_LidL", mk_box(0.28, 0.44, 0.055, bevel=0.02), m["wicker"], loc=(-0.21, 0, 0.46), rot=(0, -0.45, 0))
    add_obj("Picnic_LidR", mk_box(0.28, 0.44, 0.055, bevel=0.02), m["wicker"], loc=(0.21, 0, 0.46), rot=(0, 0.45, 0))
    # Front leather straps + brass clasps
    for sx in (-0.18, 0.18):
        add_obj(f"Picnic_Strap_{sx}", mk_box(0.055, 0.04, 0.24, bevel=0.01), m["leather"], loc=(sx, -0.22, 0.24))
        add_obj(f"Picnic_Buckle_{sx}", mk_box(0.075, 0.05, 0.06, bevel=0.01), m["brass"], loc=(sx, -0.23, 0.28))
    # Arched wicker handle
    add_obj("Picnic_Handle", mk_torus(0.26, 0.030, 24, 12, arc=math.pi), m["wood"], loc=(0, 0, 0.39), rot=(math.pi / 2, 0, 0))


def build_camping_tent(m):
    # FULL-SCALE DEPLOYABLE 3D WORLD PROP (~1.9m wide x 1.7m tall!)
    # Warm timber floor deck + quilted cream mat + coral pillow inside
    add_obj("Tent_GroundSheet", mk_box(1.92, 2.05, 0.07, bevel=0.03), m["wood"], loc=(0, 0, 0.035))
    add_obj("Tent_SleepMat", mk_box(1.15, 1.50, 0.09, bevel=0.04), m["cream"], loc=(0, 0.12, 0.11))
    add_obj("Tent_Pillow", mk_box(0.68, 0.36, 0.14, bevel=0.06), m["coral"], loc=(0, 0.62, 0.20))

    # A-frame sculpted sage canvas walls (open front entrance!)
    bm = bmesh.new()
    w, d, h = 0.92, 0.98, 1.62
    v_fl = bm.verts.new((-w, -d, 0.06))
    v_fr = bm.verts.new(( w, -d, 0.06))
    v_ft = bm.verts.new(( 0, -d, h))
    v_bl = bm.verts.new((-w,  d, 0.06))
    v_br = bm.verts.new(( w,  d, 0.06))
    v_bt = bm.verts.new(( 0,  d, h))
    # Left slope, right slope, back wall
    bm.faces.new((v_fl, v_bl, v_bt, v_ft))
    bm.faces.new((v_fr, v_ft, v_bt, v_br))
    bm.faces.new((v_bl, v_br, v_bt))
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.065)
    add_obj("Tent_Canvas", bm, m["sage"], uv_scale=0.65)

    # Cream stripe canopy trim along front gable & rolled-back coral door flaps
    add_obj("Tent_FlapL", mk_cyl(0.085, 0.075, 1.48, segs=14), m["coral"], loc=(-0.56, -0.96, 0.78), rot=(0, 0.50, 0))
    add_obj("Tent_FlapR", mk_cyl(0.085, 0.075, 1.48, segs=14), m["coral"], loc=(0.56, -0.96, 0.78), rot=(0, -0.50, 0))

    # Carved oak ridge beam + front/back upright poles + ground pegs
    add_obj("Tent_RidgePole", mk_cyl(0.048, 0.048, 2.28, segs=14), m["wood"], loc=(0, 0, h + 0.02), rot=(math.pi / 2, 0, 0))
    add_obj("Tent_FrontPole", mk_cyl(0.042, 0.042, h + 0.16, segs=14), m["wood"], loc=(0, -1.04, (h + 0.16) / 2))
    add_obj("Tent_BackPole", mk_cyl(0.042, 0.042, h + 0.16, segs=14), m["wood"], loc=(0, 1.04, (h + 0.16) / 2))
    for px, py in ((-1.12, -0.82), (1.12, -0.82), (-1.12, 0.82), (1.12, 0.82)):
        add_obj(f"Tent_Peg_{px}_{py}", mk_cyl(0.032, 0.018, 0.24, segs=10), m["wood_dark"], loc=(px, py, 0.10), rot=(0, 0.28 if px > 0 else -0.28, 0))

    # Festive bunting flags along top ridge!
    flag_mats = [m["coral"], m["gold_yellow"], m["mint"], m["sky"], m["coral"]]
    for idx, fmat in enumerate(flag_mats):
        fy = -0.82 + idx * 0.41
        add_obj(f"Tent_Flag_{idx}", mk_cyl(0.11, 0.01, 0.18, segs=3, bevel=0.005), fmat, loc=(0, fy, h + 0.14), rot=(0, math.pi / 2, 0))

    # Warm glowing mini camp lantern hanging right at the entrance peak!
    add_obj("Tent_Lantern", mk_cyl(0.08, 0.09, 0.16, segs=16), m["glow_warm"], loc=(0, -1.06, 1.38))
    add_obj("Tent_LanternCap", mk_cyl(0.11, 0.04, 0.07, segs=16), m["brass"], loc=(0, -1.06, 1.49))


def build_thermos(m):
    # Retro pastel mint & cream thermos flask + cozy ceramic cup beside it
    add_obj("Therm_Body", mk_cyl(0.15, 0.15, 0.46, segs=24, bevel=0.03), m["mint"], loc=(-0.09, 0, 0.24))
    add_obj("Therm_Band", mk_cyl(0.158, 0.158, 0.11, segs=24, bevel=0.01), m["cream"], loc=(-0.09, 0, 0.30))
    add_obj("Therm_Emblem", mk_sphere(0.042, sx=1.0, sy=0.35, sz=1.0), m["gold_yellow"], loc=(-0.09, -0.155, 0.30))
    add_obj("Therm_Shoulder", mk_cyl(0.15, 0.10, 0.08, segs=24), m["brass"], loc=(-0.09, 0, 0.50))
    add_obj("Therm_Cap", mk_cyl(0.105, 0.11, 0.11, segs=24, bevel=0.02), m["wood"], loc=(-0.09, 0, 0.58))
    # Detachable warm-tea sipping cup beside thermos
    add_obj("Therm_Cup", mk_cyl(0.095, 0.11, 0.16, segs=20, bevel=0.018), m["cream"], loc=(0.20, -0.04, 0.085))
    add_obj("Therm_Tea", mk_cyl(0.092, 0.092, 0.02, segs=20), m["terracotta"], loc=(0.20, -0.04, 0.152))
    add_obj("Therm_CupHandle", mk_torus(0.055, 0.016, 16, 10, arc=math.pi), m["coral"], loc=(0.295, -0.04, 0.088), rot=(math.pi / 2, math.pi / 2, 0))


def build_picnic_blanket(m):
    # FULL-SCALE DEPLOYABLE 3D WORLD PROP (~2.1m x 1.9m!)
    add_obj("Blanket_Cloth", mk_box(2.05, 1.85, 0.045, bevel=0.02), m["gingham"], loc=(0, 0, 0.025))
    add_obj("Blanket_Border", mk_box(2.14, 1.94, 0.032, bevel=0.015), m["cream"], loc=(0, 0, 0.018))
    # Cozy wooden serving tray + golden berry tart + 2 tea cups + mini basket accent!
    add_obj("Blanket_Tray", mk_box(0.68, 0.46, 0.045, bevel=0.018), m["wood"], loc=(0, 0.05, 0.07))
    add_obj("Blanket_TartCrust", mk_cyl(0.18, 0.20, 0.08, segs=20, bevel=0.018), m["wicker"], loc=(-0.10, 0.05, 0.13))
    add_obj("Blanket_TartFill", mk_cyl(0.16, 0.16, 0.035, segs=20), m["berry"], loc=(-0.10, 0.05, 0.165))
    for cy in (-0.12, 0.16):
        add_obj(f"Blanket_Cup_{cy}", mk_cyl(0.065, 0.078, 0.11, segs=18, bevel=0.012), m["mint"], loc=(0.20, cy, 0.145))
    # Two plush corner pillows to lounge on
    add_obj("Blanket_Cushion1", mk_box(0.46, 0.42, 0.14, bevel=0.06), m["gold_yellow"], loc=(-0.64, 0.56, 0.10), rot=(0, 0, 0.35))
    add_obj("Blanket_Cushion2", mk_box(0.46, 0.42, 0.14, bevel=0.06), m["sky"], loc=(0.64, 0.52, 0.10), rot=(0, 0, -0.32))


# =============================================================================
# KIT 4: FIELD SKETCHING & PHOTOGRAPHY KIT
# =============================================================================

def build_artist_satchel(m):
    # Warm terracotta & cognac leather artist messenger satchel with brush loops & rolled paper!
    add_obj("Satchel_Body", mk_box(0.62, 0.26, 0.48, bevel=0.06, segs=4), m["terracotta"], loc=(0, 0, 0.26))
    add_obj("Satchel_Inside", mk_box(0.50, 0.16, 0.10, bevel=0.02), m["wood_dark"], loc=(0, 0, 0.47))
    # Open leather flap folded back + brass turn-lock
    add_obj("Satchel_Flap", mk_box(0.58, 0.24, 0.055, bevel=0.024), m["leather"], loc=(0, 0.12, 0.55), rot=(0.55, 0, 0))
    add_obj("Satchel_Trim", mk_box(0.64, 0.28, 0.07, bevel=0.02), m["leather"], loc=(0, 0, 0.06))
    add_obj("Satchel_Lock", mk_box(0.09, 0.05, 0.10, bevel=0.015), m["brass"], loc=(0, -0.14, 0.28))
    # Rolled cream sketch scroll peeking out of top pocket!
    add_obj("Satchel_Scroll", mk_cyl(0.055, 0.055, 0.34, segs=18), m["cream"], loc=(-0.14, 0.02, 0.55), rot=(0.15, 0.35, 0))
    # Paintbrush peeking cleanly out of right side along exact aligned axis!
    b_rot = (0.08, 0.26, 0.0)
    b_dir = Vector((0, 0, 1))
    b_dir.rotate(Euler(b_rot))
    b_base = Vector((0.18, 0.0, 0.52))
    add_obj("Satchel_BrushStick", mk_cyl(0.018, 0.022, 0.34, segs=12), m["sky"], loc=b_base, rot=b_rot)
    add_obj("Satchel_BrushFerrule", mk_cyl(0.023, 0.023, 0.055, segs=12), m["brass"], loc=b_base + b_dir * 0.185, rot=b_rot)
    add_obj("Satchel_BrushTip", mk_cyl(0.026, 0.005, 0.085, segs=12, bevel=0.0), m["coral"], loc=b_base + b_dir * 0.25, rot=b_rot)
    # Arched shoulder strap loop
    add_obj("Satchel_Strap", mk_torus(0.32, 0.024, 24, 10, arc=math.pi), m["leather"], loc=(0, 0, 0.46), rot=(math.pi / 2, 0, 0))


def build_field_camera(m):
    # Chunky retro mint-and-cream rangefinder camera with stepped brass lens & flash
    add_obj("Cam_Body", mk_box(0.56, 0.24, 0.34, bevel=0.055, segs=4), m["mint"], loc=(0, 0, 0.20))
    add_obj("Cam_TopDeck", mk_box(0.56, 0.23, 0.09, bevel=0.03), m["cream"], loc=(0, 0, 0.37))
    add_obj("Cam_Grip", mk_box(0.14, 0.26, 0.26, bevel=0.04), m["leather"], loc=(-0.21, -0.01, 0.19))
    # Stepped brass & iron telescopic lens barrel
    add_obj("Cam_LensBase", mk_cyl(0.14, 0.13, 0.12, segs=28, bevel=0.018), m["brass"], loc=(0.02, -0.15, 0.19), rot=(math.pi / 2, 0, 0))
    add_obj("Cam_LensMid", mk_cyl(0.115, 0.105, 0.11, segs=28, bevel=0.014), m["iron"], loc=(0.02, -0.23, 0.19), rot=(math.pi / 2, 0, 0))
    add_obj("Cam_LensGlass", mk_sphere(0.095, sx=1.0, sy=0.38, sz=1.0), m["glass_aqua"], loc=(0.02, -0.285, 0.19))
    # Top viewfinder, shutter button & warm flash lamp
    add_obj("Cam_Finder", mk_box(0.12, 0.10, 0.07, bevel=0.02), m["brass"], loc=(-0.14, -0.02, 0.44))
    add_obj("Cam_Shutter", mk_cyl(0.038, 0.038, 0.055, segs=16), m["coral"], loc=(0.18, -0.02, 0.44))
    add_obj("Cam_Flash", mk_box(0.10, 0.08, 0.06, bevel=0.015), m["glow_warm"], loc=(0.17, -0.11, 0.36))


def build_sketchbook(m):
    # Open leather-bound watercolor sketchbook with painted dots & sky-blue paintbrush
    add_obj("Book_Cover", mk_box(0.68, 0.48, 0.045, bevel=0.018), m["leather"], loc=(0, 0, 0.04))
    add_obj("Book_PageL", mk_box(0.30, 0.42, 0.055, bevel=0.015), m["cream"], loc=(-0.16, 0, 0.085), rot=(0, 0.08, 0))
    add_obj("Book_PageR", mk_box(0.30, 0.42, 0.055, bevel=0.015), m["cream"], loc=( 0.16, 0, 0.085), rot=(0, -0.08, 0))
    # Mini painted hill & sun vignette on left page
    add_obj("Book_Hill", mk_sphere(0.10, sx=1.1, sy=0.7, sz=0.18), m["sage"], loc=(-0.16, -0.06, 0.115))
    add_obj("Book_Sun", mk_sphere(0.045, sx=1.0, sy=1.0, sz=0.20), m["gold_yellow"], loc=(-0.22, 0.09, 0.12))
    # 4 paint palette dabs on right page corner
    for idx, pmat in enumerate((m["coral"], m["gold_yellow"], m["mint"], m["sky"])):
        add_obj(f"Book_Paint_{idx}", mk_sphere(0.032, sx=1.0, sy=1.0, sz=0.35), pmat, loc=(0.08 + idx * 0.058, 0.12, 0.12))
    # Sky-blue wooden paintbrush resting diagonally across right page along exact aligned axis!
    p_rot = (math.pi / 2, 0.0, -0.52)
    p_dir = Vector((0, 0, 1))
    p_dir.rotate(Euler(p_rot))
    p_mid = Vector((0.14, -0.02, 0.145))
    add_obj("Book_BrushHandle", mk_cyl(0.018, 0.024, 0.36, segs=14), m["sky"], loc=p_mid, rot=p_rot)
    add_obj("Book_BrushFerrule", mk_cyl(0.024, 0.024, 0.06, segs=14), m["brass"], loc=p_mid + p_dir * 0.205, rot=p_rot)
    add_obj("Book_BrushTip", mk_cyl(0.026, 0.005, 0.085, segs=14, bevel=0.0), m["coral"], loc=p_mid + p_dir * 0.275, rot=p_rot)


def build_brass_spyglass(m):
    # Extended 3-tier telescoping brass & stitched-leather stargazing spyglass angled cleanly sideways for iconic silhouette!
    tilt = (math.pi / 2 - 0.28, 0.0, -1.15)
    def seg(name, r1, r2, h, offset_along, mat):
        d = Vector((0, 0, 1))
        d.rotate(Euler(tilt))
        c = Vector((0, 0, 0.28)) + d * offset_along
        add_obj(name, mk_cyl(r1, r2, h, segs=24, bevel=0.012), mat, loc=c, rot=tilt)

    seg("Spy_EyeCup", 0.056, 0.046, 0.06, -0.36, m["brass"])
    seg("Spy_Tier1", 0.052, 0.064, 0.22, -0.22, m["brass"])
    seg("Spy_Tier2", 0.072, 0.086, 0.24, -0.01, m["brass"])
    seg("Spy_LeatherGrip", 0.096, 0.108, 0.28, 0.22, m["leather"])
    seg("Spy_FrontRim", 0.116, 0.124, 0.07, 0.38, m["brass"])
    seg("Spy_Lens", 0.104, 0.104, 0.03, 0.41, m["glass_aqua"])


KIT_SPECS = [
    # (asset_id, icon_slug, build_fn, cam_dist, cam_z_ratio)
    ("PIKU_KIT_EXPLORER_PACK_V01",    "explorer_pack",    build_explorer_pack,    1.45, 0.55),
    ("PIKU_KIT_BRASS_LANTERN_V01",    "brass_lantern",    build_brass_lantern,    1.45, 0.55),
    ("PIKU_KIT_MAGNIFYING_GLASS_V01", "magnifying_glass", build_magnifying_glass, 1.55, 0.55),
    ("PIKU_KIT_EXPLORER_COMPASS_V01", "explorer_compass", build_explorer_compass, 1.25, 0.60),
    ("PIKU_KIT_SHELL_BASKET_V01",     "shell_basket",     build_shell_basket,     1.40, 0.58),
    ("PIKU_KIT_BEACH_SHOVEL_V01",     "beach_shovel",     build_beach_shovel,     1.65, 0.55),
    ("PIKU_KIT_BEACH_UMBRELLA_V01",   "beach_umbrella",   build_beach_umbrella,   3.60, 0.58),
    ("PIKU_KIT_SPECIMEN_JAR_V01",     "specimen_jar",     build_specimen_jar,     1.20, 0.56),
    ("PIKU_KIT_PICNIC_BASKET_V01",    "picnic_basket",    build_picnic_basket,    1.45, 0.58),
    ("PIKU_KIT_CAMPING_TENT_V01",     "camping_tent",     build_camping_tent,     3.60, 0.54),
    ("PIKU_KIT_THERMOS_V01",          "thermos",          build_thermos,          1.28, 0.55),
    ("PIKU_KIT_PICNIC_BLANKET_V01",   "picnic_blanket",   build_picnic_blanket,   3.10, 0.72),
    ("PIKU_KIT_ARTIST_SATCHEL_V01",   "artist_satchel",   build_artist_satchel,   1.50, 0.55),
    ("PIKU_KIT_FIELD_CAMERA_V01",     "field_camera",     build_field_camera,     1.25, 0.55),
    ("PIKU_KIT_SKETCHBOOK_V01",       "sketchbook",       build_sketchbook,       1.30, 0.75),
    ("PIKU_KIT_BRASS_SPYGLASS_V01",   "brass_spyglass",   build_brass_spyglass,   1.40, 0.58),
]


def setup_studio_render(objs, cam_dist, cam_z_ratio):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"

    # Compute bounding box center of meshes
    pts = []
    for o in objs:
        if o.type == "MESH":
            for v in o.bound_box:
                pts.append(o.matrix_world @ Vector(v))
    if pts:
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        center = (mn + mx) * 0.5
        span = max((mx - mn).length, 0.35)
    else:
        center = Vector((0, 0, 0.3))
        span = 0.8

    # Camera framed cleanly at iconic 3/4 cozy angle
    cam_data = bpy.data.cameras.new("KitCam")
    cam_data.lens = 52
    cam = bpy.data.objects.new("KitCam", cam_data)
    scene.collection.objects.link(cam)
    dist = max(cam_dist, span * 1.48)
    cam_pos = center + Vector((dist * 0.52, -dist * 0.82, dist * cam_z_ratio))
    cam.location = cam_pos
    cam.rotation_euler = (center - cam_pos).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    # Warm storybook 3-point studio lighting
    lights = []
    for lname, ltype, energy, color, loc, rot in (
        ("KeySun", "SUN", 3.4, (1.0, 0.96, 0.88), (3, -3, 5), (0.75, 0.15, 0.65)),
        ("FillSun", "SUN", 1.5, (0.85, 0.92, 1.0), (-3, -2, 3), (0.95, -0.2, -0.85)),
        ("RimSun", "SUN", 1.2, (1.0, 0.90, 0.72), (0, 4, 3), (-0.85, 0.0, 0.0)),
    ):
        ld = bpy.data.lights.new(lname, type=ltype)
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(lname, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = Euler(rot)
        lights.append(lo)

    if scene.world is None:
        scene.world = bpy.data.worlds.new("KitWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.96, 0.93, 0.88, 1.0)
        bg.inputs[1].default_value = 0.65

    return cam, lights


def ctx_override(active_obj, sel_objs):
    wm = bpy.context.window_manager
    win = wm.windows[0] if wm.windows else None
    area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), None) if win else None
    region = next((r for r in area.regions if r.type == "WINDOW"), None) if area else None
    kw = {"active_object": active_obj, "object": active_obj, "selected_objects": sel_objs, "selected_editable_objects": sel_objs}
    if win:
        kw["window"] = win
        kw["screen"] = win.screen
    if area:
        kw["area"] = area
    if region:
        kw["region"] = region
    return bpy.context.temp_override(**kw)


def build_all_kits():
    exported = []
    for asset_id, slug, build_fn, cam_dist, cam_z_ratio in KIT_SPECS:
        clear_scene()
        mats = make_kit_materials()
        build_fn(mats)
        mesh_objs = [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]
        bpy.context.view_layer.update()

        # 1. Export clean glTF .glb (meshes only, no camera/lights)
        glb_path = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
        bpy.ops.object.select_all(action="DESELECT")
        for o in mesh_objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = mesh_objs[0]
        with ctx_override(mesh_objs[0], mesh_objs):
            bpy.ops.export_scene.gltf(
                filepath=glb_path,
                export_format="GLB",
                use_selection=True,
                export_apply=True,
                export_yup=True,
                export_image_format="WEBP",
                export_image_quality=88,
            )

        # 2. Render crisp 512x512 transparent 3D icon for the Adventure Kit Dock!
        cam, lights = setup_studio_render(mesh_objs, cam_dist, cam_z_ratio)
        icon_path = os.path.join(ICONS_DIR, f"{slug}.png")
        bpy.context.scene.render.filepath = icon_path
        bpy.ops.render.render(write_still=True)

        exported.append({
            "asset_id": asset_id,
            "slug": slug,
            "glb_kb": round(os.path.getsize(glb_path) / 1024.0, 1),
            "icon": icon_path,
        })

    # 3. Compose a 4x4 QC contact sheet using PIL/numpy so we can visually verify ALL 16 models in one glance!
    try:
        from PIL import Image, ImageDraw
        tile = 256
        sheet = Image.new("RGBA", (tile * 4, tile * 4), (248, 241, 228, 255))
        draw = ImageDraw.Draw(sheet)
        for idx, item in enumerate(exported):
            im = Image.open(item["icon"]).convert("RGBA").resize((tile - 16, tile - 28), Image.Resampling.LANCZOS)
            gx = (idx % 4) * tile
            gy = (idx // 4) * tile
            sheet.paste(im, (gx + 8, gy + 4), im)
            draw.text((gx + 10, gy + tile - 22), item["slug"].replace("_", " ").title(), fill=(42, 34, 28, 255))
        sheet_path = os.path.join(QC_DIR, "adventure_kits_16_sheet.png")
        sheet.save(sheet_path)
    except Exception as e:
        sheet_path = f"sheet_error:{e}"

    return {"count": len(exported), "items": exported, "sheet": sheet_path}
