"""
PIKU Section 5C-2: Hand-Painted 2.5D Social World Props Pack (3 Full-Scale Interactive Props + Icons)
Uses the exact approved hand-painted 2.5D storybook texture system (`piku_stylized_world_lib.py`).
All props face Blender -Y so Three.js glTF (+Z forward at rotation.y = 0) aligns cleanly!

Models built:
  1. PIKU_SOCIAL_PHOTOBOOTH_V01.glb  - Vintage Storybook Photo Booth (pastel coral & cream wood, velvet curtain, glowing bulbs, stool)
  2. PIKU_SOCIAL_CAMPFIRE_V01.glb    - Shared Cozy Campfire Ring (river stones, cedar logs, animated flames, 3 sitting logs)
  3. PIKU_SOCIAL_NOTICEBOARD_V01.glb - Village Community Noticeboard (timber roof, terracotta tiles, corkboard, pinned notes, brass lantern)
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
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "social-icons")
for d in (EXPORTS_DIR, ICONS_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)


def add_obj(
    name,
    bm,
    mat,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    scale=(1, 1, 1),
    uv_scale=1.1,
    grad=True,
    bot_tint=(0.82, 0.78, 0.84),
    top_tint=(1.07, 1.05, 0.99),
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
        sw.apply_vertex_gradient(obj, bot_tint=(0.95, 0.94, 0.92), top_tint=(1.04, 1.03, 1.00))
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


def mk_cyl(r_bot, r_top, h, segs=22, bevel=0.014):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r_bot, radius2=r_top, depth=h
    )
    if bevel > 0:
        end_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        if end_edges:
            b = min(bevel, min(r_bot, r_top, h * 0.35) * 0.42)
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


def mk_sphere(r, u=20, v=14, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def make_social_materials():
    m = {}
    m["cedar"] = sw.make_stylized_mat("Soc_Cedar", "painted_wood", (0.46, 0.26, 0.13), (0.66, 0.41, 0.22), (0.84, 0.62, 0.40), roughness=0.62)
    m["oak_dark"] = sw.make_stylized_mat("Soc_OakDark", "painted_wood", (0.28, 0.15, 0.08), (0.44, 0.26, 0.14), (0.60, 0.38, 0.22), roughness=0.66)
    m["bark"] = sw.make_stylized_mat("Soc_Bark", "painted_bark", (0.28, 0.18, 0.11), (0.44, 0.30, 0.19), (0.58, 0.42, 0.28), roughness=0.82)
    m["cream"] = sw.make_stylized_mat("Soc_Cream", "painted_rock", (0.85, 0.79, 0.68), (0.95, 0.91, 0.82), (0.99, 0.96, 0.90), roughness=0.48)
    m["coral"] = sw.make_stylized_mat("Soc_Coral", "painted_rock", (0.76, 0.26, 0.22), (0.92, 0.42, 0.34), (0.98, 0.64, 0.52), roughness=0.46)
    m["velvet"] = sw.make_stylized_mat("Soc_Velvet", "painted_rock", (0.56, 0.14, 0.20), (0.76, 0.22, 0.28), (0.90, 0.38, 0.42), roughness=0.72)
    m["mint"] = sw.make_stylized_mat("Soc_Mint", "painted_rock", (0.30, 0.66, 0.58), (0.48, 0.80, 0.72), (0.72, 0.92, 0.86), roughness=0.46)
    m["sky"] = sw.make_stylized_mat("Soc_Sky", "painted_rock", (0.28, 0.56, 0.82), (0.46, 0.74, 0.93), (0.72, 0.88, 0.98), roughness=0.50)
    m["butter"] = sw.make_stylized_mat("Soc_Butter", "painted_rock", (0.84, 0.67, 0.22), (0.97, 0.85, 0.44), (1.00, 0.94, 0.68), roughness=0.52)
    m["terracotta"] = sw.make_stylized_mat("Soc_TerraRoof", "painted_terracotta", (0.64, 0.24, 0.16), (0.82, 0.36, 0.22), (0.94, 0.52, 0.34), roughness=0.64)
    m["cork"] = sw.make_stylized_mat("Soc_Cork", "painted_thatch", (0.58, 0.40, 0.20), (0.76, 0.56, 0.31), (0.88, 0.72, 0.46), roughness=0.84)
    m["stone"] = sw.make_stylized_mat("Soc_Stone", "painted_rock", (0.38, 0.38, 0.40), (0.56, 0.56, 0.58), (0.76, 0.75, 0.74), roughness=0.78)
    m["moss_stone"] = sw.make_stylized_mat("Soc_MossStone", "painted_foliage", (0.34, 0.46, 0.30), (0.48, 0.60, 0.40), (0.64, 0.74, 0.54), roughness=0.80)
    m["ash"] = sw.make_stylized_mat("Soc_Ash", "painted_rock", (0.14, 0.12, 0.12), (0.24, 0.20, 0.19), (0.38, 0.32, 0.30), roughness=0.90)
    m["brass"] = sw.make_stylized_mat("Soc_Brass", "painted_rock", (0.72, 0.52, 0.16), (0.91, 0.72, 0.28), (1.00, 0.87, 0.50), roughness=0.28, metallic=0.76)
    m["glass_lens"] = sw.make_stylized_mat("Soc_Lens", "painted_waterfall", (0.18, 0.42, 0.62), (0.34, 0.66, 0.86), (0.72, 0.90, 0.98), roughness=0.14, metallic=0.22)
    m["glow_warm"] = sw.make_stylized_mat("Soc_GlowWarm", "painted_rock", (0.98, 0.74, 0.26), (1.00, 0.88, 0.50), (1.00, 0.96, 0.78), roughness=0.20, emission=(1.0, 0.82, 0.38), emission_strength=1.15)
    m["flame_outer"] = sw.make_stylized_mat("Soc_FlameOuter", "painted_rock", (0.90, 0.20, 0.04), (0.98, 0.42, 0.07), (1.00, 0.64, 0.14), roughness=0.28, emission=(0.98, 0.32, 0.05), emission_strength=0.82)
    m["flame_inner"] = sw.make_stylized_mat("Soc_FlameInner", "painted_rock", (1.00, 0.64, 0.08), (1.00, 0.82, 0.18), (1.00, 0.94, 0.46), roughness=0.22, emission=(1.0, 0.72, 0.12), emission_strength=1.18)
    m["ember"] = sw.make_stylized_mat("Soc_Ember", "painted_rock", (0.58, 0.10, 0.03), (0.88, 0.22, 0.05), (0.98, 0.42, 0.08), roughness=0.45, emission=(0.92, 0.20, 0.04), emission_strength=0.72)
    return m


# ==============================================================================
# 1. STORYBOOK VINTAGE PHOTO BOOTH (Facing -Y -> Three.js +Z forward!)
# ==============================================================================
def build_photobooth(m):
    # Plinth wooden floor & rear/side walls forming an open cozy booth interior
    add_obj("Booth_Floor", mk_box(1.72, 1.48, 0.12, 0.03, 3), m["oak_dark"], loc=(0.0, 0.0, 0.06))
    # Back wall & right wall (solid pastel coral & cream paneling)
    add_obj("Booth_BackWall", mk_box(1.66, 0.12, 2.22, 0.032, 3), m["cream"], loc=(0.0, 0.66, 1.18))
    add_obj("Booth_BackTrim", mk_box(1.70, 0.15, 0.62, 0.03, 3), m["coral"], loc=(0.0, 0.66, 0.42))
    add_obj("Booth_RightWall", mk_box(0.12, 1.38, 2.22, 0.032, 3), m["cream"], loc=(0.78, 0.0, 1.18))
    add_obj("Booth_RightTrim", mk_box(0.15, 1.42, 0.62, 0.03, 3), m["coral"], loc=(0.78, 0.0, 0.42))
    # Left pillar + open curtain entrance on the front-left so companion steps right in!
    add_obj("Booth_LeftPostFront", mk_box(0.14, 0.16, 2.22, 0.03, 3), m["coral"], loc=(-0.78, -0.62, 1.18))
    add_obj("Booth_LeftPostBack", mk_box(0.14, 0.16, 2.22, 0.03, 3), m["coral"], loc=(-0.78, 0.62, 1.18))
    add_obj("Booth_FrontPostRight", mk_box(0.16, 0.16, 2.22, 0.03, 3), m["coral"], loc=(0.78, -0.62, 1.18))

    # Scalloped pastel mint awning canopy + vintage cream & brass marquee crown on top!
    add_obj("Booth_RoofBase", mk_box(1.88, 1.66, 0.16, 0.04, 3), m["mint"], loc=(0.0, 0.0, 2.34))
    add_obj("Booth_RoofCrown", mk_box(1.56, 1.36, 0.18, 0.05, 3), m["coral"], loc=(0.0, 0.0, 2.48))
    # Marquee front header box + glowing vintage marquee bulbs!
    add_obj("Booth_Marquee", mk_box(1.52, 0.18, 0.36, 0.035, 3), m["cream"], loc=(0.0, -0.74, 2.52))
    add_obj("Booth_MarqueeFrame", mk_box(1.58, 0.14, 0.42, 0.032, 3), m["brass"], loc=(0.0, -0.71, 2.52), grad=False)
    for bi in range(7):
        bx = -0.60 + bi * 0.20
        add_obj(f"Booth_BulbTop_{bi}", mk_sphere(0.048, 14, 10), m["glow_warm"], loc=(bx, -0.83, 2.66), grad=False)
        add_obj(f"Booth_BulbBot_{bi}", mk_sphere(0.048, 14, 10), m["glow_warm"], loc=(bx, -0.83, 2.38), grad=False)
    # Cute vintage camera sculpture perched right on top of the marquee!
    add_obj("Booth_TopCamBody", mk_box(0.46, 0.26, 0.28, 0.04, 3), m["mint"], loc=(0.0, -0.42, 2.74))
    add_obj("Booth_TopCamLensRim", mk_cyl(0.11, 0.11, 0.12, 18, 0.015), m["brass"], loc=(0.0, -0.57, 2.74), rot=(math.pi / 2, 0, 0), grad=False)
    add_obj("Booth_TopCamLens", mk_sphere(0.095, 16, 12, sx=1.0, sy=0.45, sz=1.0), m["glass_lens"], loc=(0.0, -0.62, 2.74), grad=False)
    add_obj("Booth_TopFlash", mk_box(0.16, 0.12, 0.10, 0.02, 2), m["glow_warm"], loc=(0.14, -0.44, 2.91), grad=False)

    # Draped velvet curtains along the left opening (gently tied back so the interior is visible!)
    for ci in range(4):
        cy = -0.48 + ci * 0.16
        add_obj(f"Booth_CurtainL_{ci}", mk_cyl(0.075, 0.065, 1.98, 14, 0.015), m["velvet"], loc=(-0.78, cy, 1.24))
    # Front velvet valance & side drape
    for fx in (-0.58, -0.42, 0.42, 0.58):
        add_obj(f"Booth_CurtainF_{fx:.2f}", mk_cyl(0.078, 0.068, 1.98, 14, 0.015), m["velvet"], loc=(fx, -0.64, 1.24))
    add_obj("Booth_CurtainRod", mk_cyl(0.028, 0.028, 1.56, 14, 0.008), m["brass"], loc=(0.0, -0.64, 2.22), rot=(0, math.pi / 2, 0), grad=False)

    # Cozy round brass-and-coral swivel stool inside the booth + interior flash lens!
    add_obj("Booth_StoolBase", mk_cyl(0.24, 0.14, 0.08, 18, 0.012), m["brass"], loc=(0.0, 0.12, 0.16), grad=False)
    add_obj("Booth_StoolStem", mk_cyl(0.055, 0.055, 0.34, 14, 0.008), m["brass"], loc=(0.0, 0.12, 0.34), grad=False)
    add_obj("Booth_StoolTop", mk_cyl(0.25, 0.25, 0.10, 20, 0.032), m["coral"], loc=(0.0, 0.12, 0.52))
    # Interior glossy photo backdrop banner & side postcard dispenser tray!
    add_obj("Booth_Backdrop", mk_box(1.36, 0.04, 1.52, 0.015, 2), m["sky"], loc=(0.0, 0.57, 1.38))
    add_obj("Booth_DispenserBox", mk_box(0.16, 0.46, 0.58, 0.03, 3), m["mint"], loc=(0.91, -0.10, 0.96))
    add_obj("Booth_SampleStrip", mk_box(0.03, 0.14, 0.34, 0.008, 2), m["butter"], loc=(0.99, -0.10, 1.00), grad=False)


# ==============================================================================
# 2. SHARED COZY CAMPFIRE RING (Animated Flames + River Stones + 3 Cedar Sitting Logs)
# ==============================================================================
def build_campfire(m):
    # Warm circular ash & glowing ember bed in center
    add_obj("Campfire_AshBed", mk_cyl(0.92, 0.86, 0.08, 22, 0.02), m["ash"], loc=(0.0, 0.0, 0.04))
    add_obj("Campfire_EmberBed", mk_sphere(0.56, 18, 12, sx=1.0, sy=1.0, sz=0.22), m["ember"], loc=(0.0, 0.0, 0.09), grad=False)

    # Ring of 12 organic rounded hand-painted river stones around the fire pit
    for i in range(12):
        ang = (i / 12) * math.tau
        rad = 0.88 + (0.04 if i % 2 == 0 else -0.03)
        sx = 0.24 + (i % 3) * 0.035
        sy = 0.20 + ((i + 1) % 3) * 0.03
        sz = 0.16 + (i % 2) * 0.035
        mat_s = m["moss_stone"] if i % 4 == 0 else m["stone"]
        add_obj(
            f"Campfire_Stone_{i:02d}",
            mk_sphere(1.0, 14, 10, sx=sx, sy=sy, sz=sz),
            mat_s,
            loc=(math.cos(ang) * rad, math.sin(ang) * rad, sz * 0.65),
            rot=(0.08 * (i % 3), 0.06 * (i % 2), ang),
        )

    # 5 crossed cedar firewood logs stacked teepee-style over the embers
    for li in range(5):
        ang = (li / 5) * math.tau + 0.25
        add_obj(
            f"Campfire_FireLog_{li}",
            mk_cyl(0.085, 0.075, 0.92, 12, 0.015),
            m["bark"],
            loc=(math.cos(ang) * 0.22, math.sin(ang) * 0.22, 0.22),
            rot=(math.pi * 0.36, 0.0, ang + math.pi / 2),
        )

    # Tapered storybook flame teardrop helper (pointed dancing tip + curved S-flicker!)
    def mk_flame(r, h, curve_x=0.0):
        bm = bmesh.new()
        n_v = 12
        n_u = 14
        rings = []
        for iv in range(n_v):
            t = iv / n_v  # 0 at base -> 1 near tip
            z = t * h
            # Plump base tapering smoothly to a crisp flame tip
            rad = r * math.sin(min(1.0, t * 1.15) * math.pi * 0.5) * ((1.0 - t) ** 0.78)
            rad = max(0.015, rad)
            cx = curve_x * (t * t)
            ring = []
            for iu in range(n_u):
                a = (iu / n_u) * math.tau
                ring.append(bm.verts.new((cx + math.cos(a) * rad, math.sin(a) * rad, z)))
            rings.append(ring)
        tip = bm.verts.new((curve_x * 1.15, 0.0, h))
        for iv in range(n_v - 1):
            r0, r1 = rings[iv], rings[iv + 1]
            for iu in range(n_u):
                iun = (iu + 1) % n_u
                bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))
        top_r = rings[-1]
        for iu in range(n_u):
            bm.faces.new((top_r[iu], top_r[(iu + 1) % n_u], tip))
        bm.faces.new(list(reversed(rings[0])))
        return bm

    # Sculpted dancing stylized flames (named Campfire_Flame_Outer & Campfire_Flame_Inner so Three.js animates them!)
    fl_outer = bpy.data.objects.new("Campfire_Flame_Outer", None)
    bpy.context.scene.collection.objects.link(fl_outer)
    fl_outer.location = Vector((0.0, 0.0, 0.18))
    add_obj("Campfire_FlameMain", mk_flame(0.36, 0.96, 0.10), m["flame_outer"], loc=(0.0, 0.0, 0.0), parent=fl_outer, grad=False)
    for fi in range(4):
        fa = (fi / 4) * math.tau + 0.35
        add_obj(
            f"Campfire_FlameTongue_{fi}",
            mk_flame(0.22, 0.68, 0.14),
            m["flame_outer"],
            loc=(math.cos(fa) * 0.18, math.sin(fa) * 0.18, 0.0),
            rot=(0.0, 0.0, fa),
            parent=fl_outer,
            grad=False,
        )

    fl_inner = bpy.data.objects.new("Campfire_Flame_Inner", None)
    bpy.context.scene.collection.objects.link(fl_inner)
    fl_inner.location = Vector((0.0, 0.0, 0.18))
    add_obj("Campfire_FlameCore", mk_flame(0.22, 0.62, -0.07), m["flame_inner"], loc=(0.0, 0.0, 0.04), parent=fl_inner, grad=False)

    # 3 Cozy carved cedar sitting logs placed cleanly in a semicircle around the fire (radius 1.85m)
    # Front-most sitting log at angle -90deg (Blender -Y / Three.js +Z) so companion sits right in front facing the fire!
    for si, ang_deg in enumerate((-90, 35, 145)):
        ang = math.radians(ang_deg)
        lx = math.cos(ang) * 1.88
        ly = math.sin(ang) * 1.88
        # Horizontal rounded log seat (height 0.42m!)
        add_obj(
            f"Campfire_SeatLog_{si}",
            mk_cyl(0.21, 0.20, 1.38, 16, 0.025),
            m["bark"],
            loc=(lx, ly, 0.22),
            rot=(math.pi / 2, 0.0, ang),
        )
        # Cut cream/cedar log end-grain caps + cozy folded blanket cushion on top!
        add_obj(
            f"Campfire_LogCushion_{si}",
            mk_box(0.56, 0.34, 0.08, 0.032, 3),
            m["coral"] if si == 0 else (m["mint"] if si == 1 else m["butter"]),
            loc=(lx, ly, 0.43),
            rot=(0.0, 0.0, ang + math.pi / 2),
        )

    # Marshmallow roasting stick leaning neatly beside the front stone ring!
    add_obj("Campfire_RoastStick", mk_cyl(0.016, 0.012, 1.05, 10, 0.004), m["cedar"], loc=(0.82, -1.18, 0.34), rot=(0.95, 0.12, -0.55))
    add_obj("Campfire_Marshmallow", mk_cyl(0.052, 0.052, 0.09, 14, 0.02), m["cream"], loc=(0.56, -0.82, 0.56), rot=(0.95, 0.12, -0.55), grad=False)


# ==============================================================================
# 3. VILLAGE COMMUNITY NOTICEBOARD (Facing -Y -> Three.js +Z forward!)
# ==============================================================================
def build_noticeboard(m):
    # Sturdy timber posts with decorative base plinths & corner braces
    for side in (-1, 1):
        add_obj(f"Board_PostBase_{side}", mk_box(0.24, 0.26, 0.18, 0.03, 3), m["stone"], loc=(side * 0.96, 0.0, 0.09))
        add_obj(f"Board_Post_{side}", mk_box(0.15, 0.15, 2.32, 0.025, 3), m["oak_dark"], loc=(side * 0.96, 0.0, 1.24))
        add_obj(f"Board_Brace_{side}", mk_box(0.10, 0.10, 0.42, 0.018, 2), m["oak_dark"], loc=(side * 0.78, 0.0, 2.12), rot=(0, side * 0.72, 0))

    # Main carved cedar frame + warm corkboard backing
    add_obj("Board_FrameOuter", mk_box(2.04, 0.14, 1.26, 0.032, 3), m["cedar"], loc=(0.0, 0.0, 1.48))
    add_obj("Board_CorkFace", mk_box(1.82, 0.16, 1.04, 0.015, 2), m["cork"], loc=(0.0, -0.01, 1.48))
    # Lower wooden flowerbox / ledge beneath the corkboard with bright meadow blooms!
    add_obj("Board_Ledge", mk_box(1.94, 0.28, 0.12, 0.025, 3), m["oak_dark"], loc=(0.0, -0.10, 0.84))

    # Pinned colorful parchment notes, mini adventure map, postcards & gleaming brass thumbtacks!
    notes = [
        (-0.58, 1.66, 0.38, 0.34, 0.08, m["cream"]),
        (-0.08, 1.68, 0.44, 0.36, -0.05, m["butter"]),
        (0.48, 1.64, 0.42, 0.38, 0.06, m["sky"]),
        (-0.48, 1.24, 0.42, 0.32, -0.07, m["coral"]),
        (0.06, 1.24, 0.46, 0.34, 0.04, m["cream"]),
        (0.56, 1.22, 0.34, 0.32, -0.09, m["mint"]),
    ]
    for ni, (nx, nz, nw, nh, nrot, nmat) in enumerate(notes):
        add_obj(f"Board_Note_{ni}", mk_box(nw, 0.025, nh, 0.006, 2), nmat, loc=(nx, -0.10, nz), rot=(0.0, nrot, 0.0), grad=False)
        add_obj(f"Board_Pin_{ni}", mk_sphere(0.026, 12, 8), m["brass"], loc=(nx, -0.122, nz + nh * 0.36), grad=False)

    # Pitched storybook A-frame terracotta shingled roof overhead!
    add_obj("Board_RoofL", mk_box(2.42, 0.62, 0.12, 0.03, 3), m["terracotta"], loc=(0.0, -0.24, 2.42), rot=(-0.44, 0, 0))
    add_obj("Board_RoofR", mk_box(2.42, 0.62, 0.12, 0.03, 3), m["terracotta"], loc=(0.0, 0.24, 2.42), rot=(0.44, 0, 0))
    add_obj("Board_RidgeBeam", mk_cyl(0.07, 0.07, 2.48, 14, 0.015), m["oak_dark"], loc=(0.0, 0.0, 2.57), rot=(0, math.pi / 2, 0))

    # Warm glowing brass hanging lantern dangling from the right eave!
    add_obj("Board_LanternArm", mk_box(0.36, 0.05, 0.05, 0.012, 2), m["brass"], loc=(1.12, -0.28, 2.24), grad=False)
    add_obj("Board_LanternCap", mk_cyl(0.11, 0.03, 0.09, 14, 0.012), m["brass"], loc=(1.26, -0.28, 2.12), grad=False)
    add_obj("Board_LanternGlow", mk_cyl(0.075, 0.085, 0.16, 14, 0.01), m["glow_warm"], loc=(1.26, -0.28, 2.00), grad=False)
    add_obj("Board_LanternBot", mk_cyl(0.09, 0.07, 0.05, 14, 0.01), m["brass"], loc=(1.26, -0.28, 1.90), grad=False)


SOCIAL_PROP_SPECS = [
    ("PIKU_SOCIAL_PHOTOBOOTH_V01", "photobooth", build_photobooth, 4.4, 0.48),
    ("PIKU_SOCIAL_CAMPFIRE_V01", "campfire", build_campfire, 4.8, 0.34),
    ("PIKU_SOCIAL_NOTICEBOARD_V01", "noticeboard", build_noticeboard, 4.3, 0.50),
]


def setup_studio_render(mesh_objs, cam_dist, cam_z_ratio):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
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

    cam_data = bpy.data.cameras.new("SocCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("SocCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = ctr + Vector((cam_dist * 0.58, -cam_dist * 0.84, cam_dist * 0.32))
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
        scene.world = bpy.data.worlds.new("SocWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.96, 0.94, 0.90, 1.0)
        bg.inputs[1].default_value = 0.65


def build_all_social_props():
    exported = []
    for asset_id, slug, build_fn, cam_dist, cam_z_ratio in SOCIAL_PROP_SPECS:
        clear_scene()
        mats = make_social_materials()
        build_fn(mats)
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
        assert os.path.exists(glb_path) and os.path.getsize(glb_path) > 4096, f"GLB export failed for {asset_id}"

        setup_studio_render(mesh_objs, cam_dist, cam_z_ratio)
        icon_path = os.path.join(ICONS_DIR, f"{slug}.png")
        bpy.context.scene.render.filepath = icon_path
        bpy.ops.render.render(write_still=True)

        exported.append({
            "asset_id": asset_id,
            "slug": slug,
            "glb_kb": round(os.path.getsize(glb_path) / 1024.0, 1),
            "icon": icon_path,
        })
    return {"count": len(exported), "items": exported}


if __name__ == "__main__":
    print(build_all_social_props())
