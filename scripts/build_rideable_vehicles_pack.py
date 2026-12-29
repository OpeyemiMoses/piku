"""
PIKU Section 5C-1: Hand-Painted 2.5D Rideable Vehicles Pack (3 Full-Scale Vehicles + 3 Icons + QC Renders)
Uses the exact approved hand-painted 2.5D storybook texture system (`piku_stylized_world_lib.py`).
All vehicles face Blender -Y so Three.js glTF (+Z forward at rotation.y = 0) aligns with zero yaw offset!

Models built:
  1. PIKU_VEH_SCOOTER_V01.glb  - Pastel Mint & Cream Vespa Scooter (spinning wheels + steerable handlebar)
  2. PIKU_VEH_ROWBOAT_V01.glb  - Painted Cedar & Seafoam Wooden Rowboat (animated left/right oars + bow lantern)
  3. PIKU_VEH_BALLOON_V01.glb  - Storybook Wicker & Pastel Striped Hot-Air Balloon (wicker basket + glowing burner)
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
WEB_MODELS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "models")
ICONS_DIR = os.path.join(BASE_DIR, "apps", "web", "public", "vehicle-icons")
QC_DIR = os.path.join(BASE_DIR, "assets", "blender", "previews", "vehicles_qc")
for d in (EXPORTS_DIR, WEB_MODELS_DIR, ICONS_DIR, QC_DIR):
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
    bot_tint=(0.80, 0.76, 0.82),
    top_tint=(1.08, 1.06, 0.99),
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


def mk_box(sx, sy, sz, bevel=0.03, segs=3):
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


def mk_cyl(r_bot, r_top, h, segs=24, bevel=0.015):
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


def mk_sphere(r, u=22, v=14, sx=1.0, sy=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    if (sx, sy, sz) != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return bm


def mk_torus(major_r, minor_r, maj_segs=28, min_segs=14):
    bm = bmesh.new()
    rings = []
    for i in range(maj_segs):
        a = (i / maj_segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_segs):
            b = (j / min_segs) * math.tau
            cb, sb = math.cos(b), math.sin(b)
            r = major_r + minor_r * cb
            v = bm.verts.new((r * ca, r * sa, minor_r * sb))
            ring.append(v)
        rings.append(ring)
    for i in range(maj_segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % maj_segs]
        for j in range(min_segs):
            jn = (j + 1) % min_segs
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    return bm


def mk_tube_path(points, radius, segs=12):
    """Build a smooth rounded tube along a list of 3D Vector points."""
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
            pt = p + (u * math.cos(ang) + v * math.sin(ang)) * radius
            ring.append(bm.verts.new(pt))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def make_vehicle_materials():
    """Consistent hand-painted 2.5D storybook material palette matching PIKU's stylized worlds & kits."""
    m = {}
    m["mint_enamel"] = sw.make_stylized_mat(
        "Veh_MintEnamel", "painted_rock", (0.30, 0.68, 0.60), (0.48, 0.82, 0.74), (0.72, 0.93, 0.87), roughness=0.34
    )
    m["cream_enamel"] = sw.make_stylized_mat(
        "Veh_CreamEnamel", "painted_rock", (0.85, 0.79, 0.67), (0.95, 0.91, 0.81), (0.99, 0.96, 0.90), roughness=0.38
    )
    m["coral_paint"] = sw.make_stylized_mat(
        "Veh_CoralPaint", "painted_rock", (0.78, 0.28, 0.23), (0.94, 0.43, 0.35), (0.99, 0.66, 0.54), roughness=0.52
    )
    m["butter_fabric"] = sw.make_stylized_mat(
        "Veh_ButterFabric", "painted_rock", (0.84, 0.67, 0.22), (0.97, 0.85, 0.44), (1.00, 0.94, 0.68), roughness=0.58
    )
    m["sky_fabric"] = sw.make_stylized_mat(
        "Veh_SkyFabric", "painted_rock", (0.28, 0.56, 0.82), (0.46, 0.74, 0.93), (0.72, 0.88, 0.98), roughness=0.56
    )
    m["lavender_fabric"] = sw.make_stylized_mat(
        "Veh_LavenderFabric", "painted_rock", (0.56, 0.42, 0.76), (0.74, 0.60, 0.90), (0.88, 0.78, 0.97), roughness=0.58
    )
    m["honey_leather"] = sw.make_stylized_mat(
        "Veh_HoneyLeather", "painted_wood", (0.44, 0.22, 0.10), (0.64, 0.35, 0.17), (0.80, 0.50, 0.27), roughness=0.54
    )
    m["dark_rubber"] = sw.make_stylized_mat(
        "Veh_DarkRubber", "painted_rock", (0.11, 0.11, 0.14), (0.18, 0.19, 0.22), (0.28, 0.30, 0.34), roughness=0.74
    )
    m["whitewall"] = sw.make_stylized_mat(
        "Veh_Whitewall", "painted_rock", (0.84, 0.81, 0.74), (0.94, 0.92, 0.86), (0.98, 0.97, 0.93), roughness=0.52
    )
    m["brass"] = sw.make_stylized_mat(
        "Veh_Brass", "painted_rock", (0.72, 0.52, 0.16), (0.91, 0.72, 0.28), (1.00, 0.87, 0.50), roughness=0.28, metallic=0.78
    )
    m["chrome"] = sw.make_stylized_mat(
        "Veh_Chrome", "painted_rock", (0.64, 0.69, 0.75), (0.84, 0.88, 0.92), (0.96, 0.98, 1.00), roughness=0.22, metallic=0.80
    )
    m["cedar_wood"] = sw.make_stylized_mat(
        "Veh_CedarWood", "painted_wood", (0.46, 0.26, 0.13), (0.66, 0.41, 0.22), (0.84, 0.62, 0.40), roughness=0.62
    )
    m["oak_trim"] = sw.make_stylized_mat(
        "Veh_OakTrim", "painted_wood", (0.28, 0.15, 0.08), (0.44, 0.26, 0.14), (0.60, 0.38, 0.22), roughness=0.66
    )
    m["wicker"] = sw.make_stylized_mat(
        "Veh_Wicker", "painted_thatch", (0.58, 0.39, 0.18), (0.78, 0.58, 0.31), (0.92, 0.76, 0.48), roughness=0.78
    )
    m["rope"] = sw.make_stylized_mat(
        "Veh_Rope", "painted_thatch", (0.62, 0.51, 0.32), (0.80, 0.69, 0.47), (0.92, 0.84, 0.64), roughness=0.82
    )
    m["seafoam_hull"] = sw.make_stylized_mat(
        "Veh_SeafoamHull", "painted_wood", (0.18, 0.52, 0.54), (0.30, 0.72, 0.70), (0.52, 0.86, 0.84), roughness=0.48
    )
    m["glow_lamp"] = sw.make_stylized_mat(
        "Veh_GlowLamp",
        "painted_rock",
        (0.98, 0.72, 0.26),
        (1.00, 0.88, 0.50),
        (1.00, 0.96, 0.78),
        roughness=0.22,
        emission=(1.0, 0.80, 0.34),
        emission_strength=0.95,
    )
    m["tail_red"] = sw.make_stylized_mat(
        "Veh_TailRed",
        "painted_rock",
        (0.76, 0.14, 0.14),
        (0.95, 0.24, 0.20),
        (1.00, 0.46, 0.40),
        roughness=0.28,
        emission=(0.95, 0.20, 0.16),
        emission_strength=0.55,
    )
    m["burner_flame"] = sw.make_stylized_mat(
        "Veh_BurnerFlame",
        "painted_rock",
        (0.96, 0.40, 0.10),
        (1.00, 0.68, 0.18),
        (1.00, 0.90, 0.48),
        roughness=0.22,
        emission=(1.0, 0.56, 0.14),
        emission_strength=1.75,
    )
    return m


# ==============================================================================
# 1. PASTEL VESPA SCOOTER (Facing -Y in Blender -> +Z forward in Three.js)
# ==============================================================================
def build_scooter(mats):
    # --- WHEELS (named Wheel_Front & Wheel_Rear so Three.js spins them!) ---
    def make_wheel(wname, y_pos):
        parent = bpy.data.objects.new(wname, None)
        bpy.context.scene.collection.objects.link(parent)
        parent.location = Vector((0.0, y_pos, 0.23))
        # Outer rubber tire (torus rotated so axle is along X)
        add_obj(f"{wname}_Tire", mk_torus(0.17, 0.062, 28, 14), mats["dark_rubber"], rot=(0, math.pi / 2, 0), parent=parent, grad=False)
        # Retro whitewall ring
        add_obj(f"{wname}_Whitewall", mk_torus(0.125, 0.032, 24, 10), mats["whitewall"], rot=(0, math.pi / 2, 0), parent=parent, grad=False)
        # Chrome hubcap & axle nut
        add_obj(f"{wname}_Hub", mk_cyl(0.09, 0.09, 0.10, 18, 0.012), mats["chrome"], rot=(0, math.pi / 2, 0), parent=parent, grad=False)
        add_obj(f"{wname}_Nut", mk_cyl(0.035, 0.035, 0.13, 12, 0.006), mats["brass"], rot=(0, math.pi / 2, 0), parent=parent, grad=False)
        return parent

    make_wheel("Wheel_Front", -0.64)
    make_wheel("Wheel_Rear", 0.54)

    # --- LOWER FLOORBOARD DECK (feet rest comfortably here) ---
    add_obj("Scooter_Deck", mk_box(0.52, 0.88, 0.09, 0.032, 3), mats["cream_enamel"], loc=(0.0, -0.08, 0.21))
    # Dark non-slip rubber floor ribs
    for rx in (-0.15, -0.05, 0.05, 0.15):
        add_obj(f"Scooter_Rib_{rx:.2f}", mk_box(0.028, 0.56, 0.02, 0.008, 2), mats["dark_rubber"], loc=(rx, -0.10, 0.26), grad=False)

    # --- CURVED FRONT LEG-SHIELD & RETRO FENDER ---
    # Sculpted curved apron rising cleanly in front of deck
    add_obj("Scooter_ShieldMain", mk_box(0.54, 0.14, 0.68, 0.055, 4), mats["mint_enamel"], loc=(0.0, -0.50, 0.56), rot=(-0.22, 0, 0))
    # Cream front racing stripe + brass horn grille
    add_obj("Scooter_FrontStripe", mk_box(0.16, 0.155, 0.62, 0.04, 3), mats["cream_enamel"], loc=(0.0, -0.508, 0.57), rot=(-0.22, 0, 0))
    add_obj("Scooter_HornBadge", mk_cyl(0.055, 0.055, 0.04, 18, 0.01), mats["brass"], loc=(0.0, -0.59, 0.64), rot=(math.pi / 2 - 0.22, 0, 0), grad=False)
    # Front mudguard / rounded fender arching cleanly above front whitewall tire
    add_obj("Scooter_FrontFender", mk_sphere(0.24, 20, 14, sx=0.68, sy=1.12, sz=0.62), mats["mint_enamel"], loc=(0.0, -0.64, 0.40))
    # Front fork column
    add_obj("Scooter_Fork", mk_cyl(0.042, 0.046, 0.64, 14, 0.008), mats["chrome"], loc=(0.0, -0.58, 0.52), rot=(-0.22, 0, 0), grad=False)

    # --- HANDLEBAR & HEADLIGHT ASSEMBLY (steerable group) ---
    hb = bpy.data.objects.new("Handlebar_Steer", None)
    bpy.context.scene.collection.objects.link(hb)
    hb.location = Vector((0.0, -0.44, 0.90))
    # Headlight cowl
    add_obj("Scooter_HeadCowl", mk_sphere(0.15, 20, 14, sx=1.25, sy=1.15, sz=0.88), mats["mint_enamel"], loc=(0.0, -0.02, 0.02), parent=hb)
    # Brass headlight bezel + warm glowing lens
    add_obj("Scooter_LampRim", mk_torus(0.105, 0.022, 22, 10), mats["brass"], loc=(0.0, -0.15, 0.03), rot=(math.pi / 2, 0, 0), parent=hb, grad=False)
    add_obj("Scooter_LampLens", mk_sphere(0.098, 18, 12, sx=1.0, sy=0.45, sz=1.0), mats["glow_lamp"], loc=(0.0, -0.16, 0.03), parent=hb, grad=False)
    # Speedometer dial on top of cowl
    add_obj("Scooter_Speedo", mk_cyl(0.068, 0.068, 0.03, 18, 0.008), mats["cream_enamel"], loc=(0.0, 0.02, 0.13), rot=(0.24, 0, 0), parent=hb, grad=False)
    # Chrome handlebar tube + honey leather grips + round chrome mirrors
    pts_bar = [
        Vector((-0.38, 0.06, 0.02)),
        Vector((-0.20, 0.01, 0.02)),
        Vector((0.0, 0.0, 0.02)),
        Vector((0.20, 0.01, 0.02)),
        Vector((0.38, 0.06, 0.02)),
    ]
    add_obj("Scooter_BarTube", mk_tube_path(pts_bar, 0.024, 12), mats["chrome"], parent=hb, grad=False)
    for side in (-1, 1):
        add_obj(f"Scooter_Grip_{side}", mk_cyl(0.034, 0.034, 0.15, 14, 0.012), mats["honey_leather"], loc=(side * 0.34, 0.055, 0.02), rot=(0, math.pi / 2, -side * 0.25), parent=hb, grad=False)
        # Side mirrors
        add_obj(f"Scooter_MirrorStem_{side}", mk_cyl(0.010, 0.010, 0.17, 10, 0.002), mats["chrome"], loc=(side * 0.23, 0.01, 0.11), rot=(0, side * 0.22, 0), parent=hb, grad=False)
        add_obj(f"Scooter_MirrorHead_{side}", mk_cyl(0.065, 0.065, 0.026, 18, 0.009), mats["chrome"], loc=(side * 0.25, 0.01, 0.20), rot=(math.pi / 2, 0, side * 0.18), parent=hb, grad=False)

    # --- ROUNDED VESPA REAR BODY COWL & SIDE PANELS ---
    add_obj("Scooter_RearCore", mk_box(0.46, 0.72, 0.34, 0.12, 4), mats["mint_enamel"], loc=(0.0, 0.44, 0.38))
    # Iconic bulbous Vespa side cowls (left & right teardrops!)
    for side in (-1, 1):
        add_obj(f"Scooter_Cowl_{side}", mk_sphere(0.28, 22, 14, sx=0.56, sy=1.38, sz=0.76), mats["mint_enamel"], loc=(side * 0.21, 0.48, 0.36))
        add_obj(f"Scooter_CowlTrim_{side}", mk_box(0.03, 0.42, 0.04, 0.012, 2), mats["cream_enamel"], loc=(side * 0.35, 0.48, 0.38), grad=False)

    # --- QUILTED HONEY-LEATHER SADDLE SEAT (top at z = 0.56m) ---
    add_obj("Scooter_SeatBase", mk_box(0.40, 0.54, 0.12, 0.055, 4), mats["honey_leather"], loc=(0.0, 0.24, 0.52))
    add_obj("Scooter_SeatCushion", mk_sphere(0.25, 20, 12, sx=0.84, sy=1.08, sz=0.32), mats["honey_leather"], loc=(0.0, 0.24, 0.56))
    # Brass seat rivets
    for side in (-1, 1):
        for ry in (0.06, 0.24, 0.42):
            add_obj(f"Scooter_Rivet_{side}_{ry:.2f}", mk_sphere(0.014, 10, 8), mats["brass"], loc=(side * 0.195, ry, 0.53), grad=False)

    # --- REAR WICKER BASKET & TAIL LIGHT & CHROME EXHAUST ---
    add_obj("Scooter_Rack", mk_box(0.36, 0.32, 0.035, 0.01, 2), mats["chrome"], loc=(0.0, 0.72, 0.55), grad=False)
    add_obj("Scooter_Basket", mk_box(0.34, 0.28, 0.22, 0.038, 3), mats["wicker"], loc=(0.0, 0.73, 0.67))
    add_obj("Scooter_BasketLid", mk_box(0.36, 0.30, 0.055, 0.022, 3), mats["wicker"], loc=(0.0, 0.73, 0.79))
    add_obj("Scooter_BasketClasp", mk_box(0.06, 0.03, 0.09, 0.01, 2), mats["honey_leather"], loc=(0.0, 0.875, 0.76), grad=False)
    # Tail light & license plate
    add_obj("Scooter_TailLight", mk_box(0.11, 0.06, 0.09, 0.022, 3), mats["tail_red"], loc=(0.0, 0.86, 0.44), grad=False)
    add_obj("Scooter_Plate", mk_box(0.18, 0.025, 0.12, 0.008, 2), mats["cream_enamel"], loc=(0.0, 0.85, 0.30), rot=(0.15, 0, 0), grad=False)
    # Chrome exhaust muffler
    add_obj("Scooter_Exhaust", mk_cyl(0.042, 0.052, 0.42, 16, 0.012), mats["chrome"], loc=(0.24, 0.62, 0.18), rot=(math.pi / 2 + 0.12, 0, 0), grad=False)


# ==============================================================================
# 2. PAINTED WOODEN ROWBOAT (Facing -Y in Blender -> +Z forward in Three.js)
# ==============================================================================
def build_rowboat(mats):
    # --- SCULPTED HOLLOW BOAT HULL (true open interior so companion sits INSIDE!) ---
    def make_hull_bm(outer=True, z_min=0.0, z_max=0.56, inset=0.0):
        bm = bmesh.new()
        n_y = 20
        n_u = 18  # across cross-section from port gunwale -> keel -> starboard gunwale
        grid = []
        half_len = 1.44 - inset
        for iy in range(n_y + 1):
            ty = -1.0 + 2.0 * (iy / n_y)  # -1 = bow (-Y), +1 = stern (+Y)
            y = ty * half_len
            # Pointed bow (-1), wide midship (0), softly tapered stern (+1)
            if ty < 0:
                width_factor = math.pow(max(0.0, 1.0 - abs(ty) ** 1.75), 0.55)
            else:
                width_factor = math.pow(max(0.0, 1.0 - (ty * 0.88) ** 2.1), 0.52)
            beam = max(0.04, (0.68 - inset) * width_factor)
            # Graceful sheer rise at bow and stern
            sheer = 0.14 * (ty * ty) + (0.06 if ty < 0 else 0.02) * abs(ty)
            keel_rise = 0.11 * (abs(ty) ** 2.4)
            row = []
            for iu in range(n_u + 1):
                s = -1.0 + 2.0 * (iu / n_u)  # -1 port, 0 keel, +1 starboard
                # Smooth U-shaped cozy rowboat cross section
                x = s * beam * (0.86 + 0.14 * abs(s))
                z_frac = abs(s) ** 1.85
                z = (z_min + keel_rise) + z_frac * ((z_max + sheer) - (z_min + keel_rise))
                row.append(bm.verts.new((x, y, z)))
            grid.append(row)
        for iy in range(n_y):
            for iu in range(n_u):
                v00 = grid[iy][iu]
                v10 = grid[iy + 1][iu]
                v11 = grid[iy + 1][iu + 1]
                v01 = grid[iy][iu + 1]
                if outer:
                    bm.faces.new((v00, v01, v11, v10))
                else:
                    bm.faces.new((v00, v10, v11, v01))
        return bm, grid

    # Build thick double-walled open hull in one clean welded bmesh
    bm_hull = bmesh.new()
    n_y = 20
    n_u = 16
    wall = 0.065

    def hull_pt(ty, s, is_inner):
        ins = wall if is_inner else 0.0
        half_len = 1.44 - ins * 1.15
        y = ty * half_len
        if ty < 0:
            wf = math.pow(max(0.0, 1.0 - abs(ty) ** 1.75), 0.56)
        else:
            wf = math.pow(max(0.0, 1.0 - (ty * 0.86) ** 2.1), 0.52)
        beam = max(0.035, (0.69 - ins) * wf)
        # Smooth curved keel & swept storybook prow/stern
        sheer = 0.14 * (ty * ty) + (0.06 if ty < 0 else 0.02) * abs(ty)
        keel_rise = 0.22 * (abs(ty) ** 2.6)
        z_bot = (0.06 if is_inner else 0.0) + keel_rise
        z_top = 0.56 + sheer
        x = s * beam * (0.88 + 0.12 * abs(s))
        z = z_bot + (abs(s) ** 1.95) * (z_top - z_bot)
        return Vector((x, y, z))

    outer_grid = []
    inner_grid = []
    for iy in range(n_y + 1):
        ty = -1.0 + 2.0 * (iy / n_y)
        o_row, i_row = [], []
        for iu in range(n_u + 1):
            s = -1.0 + 2.0 * (iu / n_u)
            o_row.append(bm_hull.verts.new(hull_pt(ty, s, False)))
            i_row.append(bm_hull.verts.new(hull_pt(ty, s, True)))
        outer_grid.append(o_row)
        inner_grid.append(i_row)

    for iy in range(n_y):
        for iu in range(n_u):
            # Outer planks
            bm_hull.faces.new((outer_grid[iy][iu], outer_grid[iy][iu + 1], outer_grid[iy + 1][iu + 1], outer_grid[iy + 1][iu]))
            # Inner planks
            bm_hull.faces.new((inner_grid[iy][iu], inner_grid[iy + 1][iu], inner_grid[iy + 1][iu + 1], inner_grid[iy][iu + 1]))
        # Stitch port & starboard gunwale rim top cleanly
        bm_hull.faces.new((outer_grid[iy][0], outer_grid[iy + 1][0], inner_grid[iy + 1][0], inner_grid[iy][0]))
        bm_hull.faces.new((outer_grid[iy][n_u], inner_grid[iy][n_u], inner_grid[iy + 1][n_u], outer_grid[iy + 1][n_u]))

    # Close bow & stern caps between outer and inner edges
    for iu in range(n_u):
        bm_hull.faces.new((outer_grid[0][iu], inner_grid[0][iu], inner_grid[0][iu + 1], outer_grid[0][iu + 1]))
        bm_hull.faces.new((outer_grid[n_y][iu], outer_grid[n_y][iu + 1], inner_grid[n_y][iu + 1], inner_grid[n_y][iu]))

    add_obj("Rowboat_Hull", bm_hull, mats["cedar_wood"], uv_scale=0.85)

    # --- SEAFOAM PAINTED GUNWALE RUB-RAIL & ACCENT STRIPE ---
    for side in (-1, 1):
        pts_rail = [hull_pt(-0.96 + 1.92 * (i / 18), side * 1.01, False) + Vector((0, 0, 0.012)) for i in range(19)]
        add_obj(f"Rowboat_Gunwale_{side}", mk_tube_path(pts_rail, 0.044, 12), mats["oak_trim"])
        pts_stripe = [hull_pt(-0.94 + 1.88 * (i / 18), side * 0.96, False) + Vector((side * 0.015, 0, -0.09)) for i in range(19)]
        add_obj(f"Rowboat_Stripe_{side}", mk_tube_path(pts_stripe, 0.042, 10), mats["seafoam_hull"])
        pts_cream = [hull_pt(-0.92 + 1.84 * (i / 18), side * 0.93, False) + Vector((side * 0.014, 0, -0.15)) for i in range(19)]
        add_obj(f"Rowboat_CreamLine_{side}", mk_tube_path(pts_cream, 0.022, 10), mats["cream_enamel"])

    # --- INTERIOR FLOORBOARDS (tucked cleanly inside curved hull) ---
    for fx in (-0.21, -0.07, 0.07, 0.21):
        add_obj(f"Rowboat_Floor_{fx:.2f}", mk_box(0.115, 1.24, 0.028, 0.008, 2), mats["oak_trim"], loc=(fx, 0.06, 0.145))

    # --- CENTER ROWING BENCH WITH COZY STRIPED CUSHION (seat top at z = 0.34m) ---
    add_obj("Rowboat_MidBench", mk_box(1.16, 0.34, 0.055, 0.018, 3), mats["cedar_wood"], loc=(0.0, 0.06, 0.30))
    add_obj("Rowboat_SeatCushion", mk_box(0.68, 0.30, 0.075, 0.032, 3), mats["coral_paint"], loc=(0.0, 0.06, 0.35))
    add_obj("Rowboat_CushionStripe", mk_box(0.22, 0.31, 0.078, 0.03, 3), mats["cream_enamel"], loc=(0.0, 0.06, 0.35))
    # Rear passenger bench + bow triangular deck
    add_obj("Rowboat_SternBench", mk_box(0.92, 0.32, 0.055, 0.018, 3), mats["cedar_wood"], loc=(0.0, 0.88, 0.33))
    add_obj("Rowboat_BowDeck", mk_box(0.62, 0.42, 0.055, 0.02, 3), mats["cedar_wood"], loc=(0.0, -1.00, 0.48))

    # --- GLOWING BRASS BOW LANTERN & MOORING RING ---
    add_obj("Rowboat_BowPost", mk_cyl(0.038, 0.034, 0.24, 12, 0.008), mats["oak_trim"], loc=(0.0, -1.24, 0.62))
    add_obj("Rowboat_LanternBase", mk_cyl(0.075, 0.065, 0.05, 16, 0.01), mats["brass"], loc=(0.0, -1.24, 0.76), grad=False)
    add_obj("Rowboat_LanternGlow", mk_cyl(0.058, 0.064, 0.12, 16, 0.008), mats["glow_lamp"], loc=(0.0, -1.24, 0.84), grad=False)
    add_obj("Rowboat_LanternCap", mk_cyl(0.088, 0.025, 0.07, 16, 0.01), mats["brass"], loc=(0.0, -1.24, 0.93), grad=False)
    add_obj("Rowboat_MoorRing", mk_torus(0.055, 0.014, 18, 8), mats["brass"], loc=(0.0, -1.44, 0.56), rot=(0, math.pi / 2, 0), grad=False)

    # --- TWO ARTICULATED WOODEN OARS (named Oar_Left & Oar_Right so Three.js animates rowing!) ---
    for side, oname in ((-1, "Oar_Left"), (1, "Oar_Right")):
        # Brass oarlock U-post on gunwale
        add_obj(f"{oname}_Lock", mk_cyl(0.024, 0.024, 0.09, 12, 0.006), mats["brass"], loc=(side * 0.65, -0.05, 0.60), grad=False)
        oar_piv = bpy.data.objects.new(oname, None)
        bpy.context.scene.collection.objects.link(oar_piv)
        oar_piv.location = Vector((side * 0.65, -0.05, 0.63))
        # Oar shaft extends inward to grip and outward down toward water
        pts_oar = [
            Vector((-side * 0.36, 0.0, 0.04)),
            Vector((0.0, 0.0, 0.0)),
            Vector((side * 0.86, 0.16, -0.34)),
        ]
        add_obj(f"{oname}_Shaft", mk_tube_path(pts_oar, 0.024, 10), mats["cedar_wood"], parent=oar_piv)
        # Painted oar blade dipped out to the side
        add_obj(
            f"{oname}_Blade",
            mk_box(0.42, 0.14, 0.026, 0.012, 3),
            mats["seafoam_hull"],
            loc=(side * 0.96, 0.18, -0.39),
            rot=(0.35, side * 0.38, side * 0.18),
            parent=oar_piv,
        )
        add_obj(
            f"{oname}_Grip",
            mk_cyl(0.028, 0.028, 0.14, 12, 0.008),
            mats["honey_leather"],
            loc=(-side * 0.34, 0.0, 0.036),
            rot=(0, math.pi / 2, 0),
            parent=oar_piv,
            grad=False,
        )


# ==============================================================================
# 3. STORYBOOK HOT-AIR BALLOON (Open Wicker Basket + Glowing Burner + Striped Envelope)
# ==============================================================================
def build_balloon(mats):
    # --- OPEN WOVEN WICKER GONDOLA BASKET (interior floor at z=0.06, rim at z=0.78) ---
    # Solid woven floor
    add_obj("Balloon_BasketFloor", mk_box(1.16, 1.16, 0.09, 0.03, 3), mats["oak_trim"], loc=(0.0, 0.0, 0.045))
    # 4 sturdy woven wicker walls forming a roomy open basket
    wt = 0.095
    wh = 0.72
    wz = 0.42
    add_obj("Balloon_WallN", mk_box(1.18, wt, wh, 0.03, 3), mats["wicker"], loc=(0.0, -0.56, wz))
    add_obj("Balloon_WallS", mk_box(1.18, wt, wh, 0.03, 3), mats["wicker"], loc=(0.0, 0.56, wz))
    add_obj("Balloon_WallW", mk_box(wt, 1.06, wh, 0.03, 3), mats["wicker"], loc=(-0.56, 0.0, wz))
    add_obj("Balloon_WallE", mk_box(wt, 1.06, wh, 0.03, 3), mats["wicker"], loc=(0.56, 0.0, wz))
    # Horizontal woven basket bands for storybook handcrafted texture
    for bz in (0.20, 0.44, 0.68):
        add_obj(f"Balloon_BandN_{bz:.2f}", mk_box(1.24, 0.04, 0.055, 0.015, 2), mats["oak_trim"], loc=(0.0, -0.60, bz))
        add_obj(f"Balloon_BandS_{bz:.2f}", mk_box(1.24, 0.04, 0.055, 0.015, 2), mats["oak_trim"], loc=(0.0, 0.60, bz))
        add_obj(f"Balloon_BandW_{bz:.2f}", mk_box(0.04, 1.24, 0.055, 0.015, 2), mats["oak_trim"], loc=(-0.60, 0.0, bz))
        add_obj(f"Balloon_BandE_{bz:.2f}", mk_box(0.04, 1.24, 0.055, 0.015, 2), mats["oak_trim"], loc=(0.60, 0.0, bz))
    # Plush padded honey-leather top rim around all 4 sides
    add_obj("Balloon_RimN", mk_box(1.28, 0.14, 0.11, 0.048, 3), mats["honey_leather"], loc=(0.0, -0.56, 0.79))
    add_obj("Balloon_RimS", mk_box(1.28, 0.14, 0.11, 0.048, 3), mats["honey_leather"], loc=(0.0, 0.56, 0.79))
    add_obj("Balloon_RimW", mk_box(0.14, 1.18, 0.11, 0.048, 3), mats["honey_leather"], loc=(-0.56, 0.0, 0.79))
    add_obj("Balloon_RimE", mk_box(0.14, 1.18, 0.11, 0.048, 3), mats["honey_leather"], loc=(0.56, 0.0, 0.79))
    # Cute hanging sandbags tied to the 4 outer corners!
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_obj(
                f"Balloon_Sandbag_{sx}_{sy}",
                mk_sphere(0.11, 14, 10, sx=0.85, sy=0.85, sz=1.22),
                mats["rope"],
                loc=(sx * 0.65, sy * 0.44, 0.58),
            )
            add_obj(
                f"Balloon_SandTie_{sx}_{sy}",
                mk_torus(0.055, 0.015, 14, 8),
                mats["honey_leather"],
                loc=(sx * 0.65, sy * 0.44, 0.69),
                grad=False,
            )

    # --- 4 CORNER SUSPENSION POSTS & BRAIDED ROPES UP TO ENVELOPE ---
    for sx in (-1, 1):
        for sy in (-1, 1):
            pts_rope = [
                Vector((sx * 0.54, sy * 0.54, 0.78)),
                Vector((sx * 0.46, sy * 0.46, 1.75)),
                Vector((sx * 0.52, sy * 0.52, 2.38)),
            ]
            add_obj(f"Balloon_Rope_{sx}_{sy}", mk_tube_path(pts_rope, 0.026, 10), mats["rope"])

    # --- BRASS BURNER RING & GLOWING WARM FLAME (named Balloon_Flame so Three.js pulses it!) ---
    add_obj("Balloon_BurnerFrame", mk_box(0.84, 0.84, 0.06, 0.02, 2), mats["brass"], loc=(0.0, 0.0, 1.88), grad=False)
    add_obj("Balloon_BurnerNozzle", mk_cyl(0.16, 0.12, 0.18, 18, 0.015), mats["chrome"], loc=(0.0, 0.0, 1.96), grad=False)
    add_obj("Balloon_Flame", mk_sphere(0.18, 16, 12, sx=0.85, sy=0.85, sz=1.55), mats["burner_flame"], loc=(0.0, 0.0, 2.22), grad=False)

    # --- GRAND RIBBED STORYBOOK PASTEL ENVELOPE (12 alternating coral / cream / sky / butter gores!) ---
    gore_mats = [mats["coral_paint"], mats["cream_enamel"], mats["sky_fabric"], mats["butter_fabric"]]
    n_gores = 12
    n_lat = 18
    # Smooth C1-continuous classic plump storybook hot-air balloon bulb (z from 2.30m skirt to 6.18m crown)
    def env_profile(t):
        # Parametric smooth teardrop-bulb silhouette
        z = 2.30 + t * 3.88
        if t < 0.58:
            # Smooth lower cone swelling gently into round belly (zero sharp corner!)
            u = t / 0.58
            r = 0.56 + 1.48 * (0.5 - 0.5 * math.cos(u * math.pi)) ** 0.78
        else:
            # Round spherical upper dome smoothly tangent to equator at t=0.58
            u = (t - 0.58) / 0.42
            r = max(0.02, 2.04 * math.sqrt(max(0.0, 1.0 - u * u)))
        return r, z

    for g in range(n_gores):
        bm_g = bmesh.new()
        a0 = (g / n_gores) * math.tau
        a1 = ((g + 1) / n_gores) * math.tau
        sub_a = 4
        grid = []
        for il in range(n_lat + 1):
            t = il / n_lat
            r_base, z = env_profile(t)
            row = []
            for ia in range(sub_a + 1):
                u = ia / sub_a
                ang = a0 + (a1 - a0) * u
                # Subtle puffy quilted rib bulge in the middle of each fabric panel!
                puff = 1.0 + 0.048 * math.sin(u * math.pi) * math.sin(t * math.pi)
                r = r_base * puff
                row.append(bm_g.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
            grid.append(row)
        for il in range(n_lat):
            for ia in range(sub_a):
                bm_g.faces.new((grid[il][ia], grid[il][ia + 1], grid[il + 1][ia + 1], grid[il + 1][ia]))
        add_obj(f"Balloon_Gore_{g:02d}", bm_g, gore_mats[g % len(gore_mats)], uv_scale=0.65)

    # Throat brass/leather collar + top finial crown + festive equatorial bunting!
    add_obj("Balloon_ThroatRim", mk_torus(0.60, 0.055, 24, 10), mats["honey_leather"], loc=(0.0, 0.0, 2.32))
    add_obj("Balloon_CrownCap", mk_sphere(0.28, 18, 12, sx=1.0, sy=1.0, sz=0.55), mats["brass"], loc=(0.0, 0.0, 6.16))
    # Scalloped festive pennant flags ringing the balloon equator (standing cleanly outside envelope)
    r_eq, z_eq = env_profile(0.56)
    flag_mats = [mats["butter_fabric"], mats["coral_paint"], mats["sky_fabric"], mats["lavender_fabric"]]
    add_obj("Balloon_EquatorialRope", mk_torus(r_eq + 0.08, 0.032, 36, 10), mats["brass"], loc=(0.0, 0.0, z_eq + 0.08), grad=False)
    for fi in range(18):
        ang = (fi / 18) * math.tau
        fx = math.cos(ang) * (r_eq + 0.12)
        fy = math.sin(ang) * (r_eq + 0.12)
        bm_f = bmesh.new()
        v0 = bm_f.verts.new((-0.16, 0.0, 0.08))
        v1 = bm_f.verts.new((0.16, 0.0, 0.08))
        v2 = bm_f.verts.new((0.0, 0.03, -0.26))
        bm_f.faces.new((v0, v1, v2))
        bmesh.ops.solidify(bm_f, geom=list(bm_f.faces), thickness=0.03)
        add_obj(
            f"Balloon_Flag_{fi:02d}",
            bm_f,
            flag_mats[fi % len(flag_mats)],
            loc=(fx, fy, z_eq),
            rot=(0.0, 0.0, ang + math.pi / 2),
            grad=False,
        )


VEHICLE_SPECS = [
    ("PIKU_VEH_SCOOTER_V01", "scooter", build_scooter, 2.85, 0.44),
    ("PIKU_VEH_ROWBOAT_V01", "rowboat", build_rowboat, 4.35, 0.42),
    ("PIKU_VEH_BALLOON_V01", "balloon", build_balloon, 8.90, 0.49),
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

    # Compute combined world bbox
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in mesh_objs:
        for co in o.bound_box:
            wc = o.matrix_world @ Vector(co)
            mn.x, mn.y, mn.z = min(mn.x, wc.x), min(mn.y, wc.y), min(mn.z, wc.z)
            mx.x, mx.y, mx.z = max(mx.x, wc.x), max(mx.y, wc.y), max(mx.z, wc.z)
    ctr = (mn + mx) * 0.5
    ctr.z = mn.z + (mx.z - mn.z) * cam_z_ratio

    # Hero 3/4 front-left studio angle (vehicles face -Y!)
    cam_data = bpy.data.cameras.new("VehCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("VehCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = ctr + Vector((cam_dist * 0.68, -cam_dist * 0.78, cam_dist * 0.34))
    direction = ctr - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    for lname, ltype, energy, color, loc, rot in [
        ("KeySun", "SUN", 3.4, (1.0, 0.96, 0.88), (4, -5, 7), (0.65, 0.15, -0.55)),
        ("FillArea", "AREA", 95.0, (0.85, 0.93, 1.0), (-4, -3, 4), (1.05, 0.0, -0.78)),
        ("RimArea", "AREA", 110.0, (1.0, 0.92, 0.78), (2, 5, 5), (0.95, 0.0, 2.75)),
    ]:
        ld = bpy.data.lights.new(lname, ltype)
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(lname, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = Euler(rot)

    if scene.world is None:
        scene.world = bpy.data.worlds.new("VehWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.96, 0.94, 0.90, 1.0)
        bg.inputs[1].default_value = 0.65


def ctx_override(active_obj, sel_objs):
    wm = bpy.context.window_manager
    win = wm.windows[0] if wm.windows else None
    area = next((a for a in win.screen.areas if a.type == "VIEW_3D"), None) if win else None
    region = next((r for r in area.regions if r.type == "WINDOW"), None) if area else None
    kw = {
        "active_object": active_obj,
        "object": active_obj,
        "selected_objects": sel_objs,
        "selected_editable_objects": sel_objs,
    }
    if win:
        kw["window"] = win
        kw["screen"] = win.screen
    if area:
        kw["area"] = area
    if region:
        kw["region"] = region
    return bpy.context.temp_override(**kw)


def build_all_vehicles():
    exported = []
    for asset_id, slug, build_fn, cam_dist, cam_z_ratio in VEHICLE_SPECS:
        clear_scene()
        mats = make_vehicle_materials()
        build_fn(mats)
        all_objs = [o for o in bpy.context.scene.collection.objects if o.type in ("MESH", "EMPTY")]
        mesh_objs = [o for o in all_objs if o.type == "MESH"]
        bpy.context.view_layer.update()

        # Export glTF .glb BEFORE adding camera/lights so ONLY vehicle meshes & animation pivot empties are exported!
        # (apps/web/public/models is a symlink to assets/blender/exports, so exporting here publishes directly!)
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

        # Render crisp 640x640 transparent PNG icon & studio QC preview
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

    # Compose 3-up QC contact sheet on warm cream studio backdrop
    sheet_path = os.path.join(QC_DIR, "rideable_vehicles_3up_qc.png")
    try:
        from PIL import Image, ImageDraw
        tile = 512
        sheet = Image.new("RGBA", (tile * 3, tile + 48), (247, 241, 229, 255))
        draw = ImageDraw.Draw(sheet)
        for idx, item in enumerate(exported):
            im = Image.open(item["icon"]).convert("RGBA").resize((tile - 24, tile - 24), Image.Resampling.LANCZOS)
            sheet.paste(im, (idx * tile + 12, 12), im)
            draw.text((idx * tile + 24, tile + 12), f"{item['asset_id']} ({item['glb_kb']} KB)", fill=(38, 32, 26, 255))
        sheet.save(sheet_path)
    except Exception as e:
        sheet_path = f"sheet_error:{e}"

    return {"count": len(exported), "items": exported, "sheet": sheet_path}


if __name__ == "__main__":
    print(build_all_vehicles())
