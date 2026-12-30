"""
PIKU - All 7 Truly Distinct 90m x 90m Hand-Painted 2.5D Open-World Destinations
Each world has its OWN unmistakable identity (all unified by our hand-painted 2.5D reference texture style):
  1. Whisker Café     - THE ONLY world with the open-counter COFFEE Shop + Pip Barista NPC, Paw Bakery Cottage & outdoor café tables!
  2. Starlight Arcade - TRUE twilight neon-pastel Arcade Plaza with sculpted Arcade Cabinets, Claw Machines, Star Archways & Lounge Benches (ZERO park grass / ZERO coffee!)
  3. Mosslight Forest - Pure enchanted woodland with 2 crossable arched bridges, giant spotted mushrooms, Lantern Oaks, pines, picnic grove & Ranger Cabin!
  4. Tideglass Beach  - Pure sunlit tropical beach with walkable ocean pier, scalloped umbrellas & loungers, sandcastles, coconut palms & cliff tiki gazebo!
  5. Lantern Plaza    - Grand cobblestone town square with Central Stone Fountain, storybook townhouses, bell tower, plaza benches & streetlamps!
  6. Sunbeam Park     - Sunlit meadow & playground park with wooden Slide, Swing Set, pond bridge, picnic tables, park benches & shade oaks!
  7. Bramble Market   - Bustling artisan marketplace with Fruit, Flower, Bakery & Trinket stalls (ZERO coffee stands!), barrels, benches & Guild Hall!

Also emits EXACT authoritative OBB & circle solid colliders + clean non-clipping seats + bridge decks to:
  apps/web/src/lib/worldLandmarks.ts
"""
import json
import math
import os
import sys
import bpy
import bmesh
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import piku_stylized_world_lib as sty

PREVIEWS_DIR = home_lib.PREVIEWS_DIR
os.makedirs(PREVIEWS_DIR, exist_ok=True)
LANDMARKS_TS_PATH = "/Users/user/.gemini/antigravity/scratch/piku/apps/web/src/lib/worldLandmarks.ts"

WORLD_RADIUS = 110.0  # MASSIVE 220m x 220m open world with wide breathable avenues!


def bl_to_three(bx, by):
    return [round(float(bx), 2), round(float(-by), 2)]


def make_handpainted_ground(name, kind, col, parent, size=1024):
    """Build a crisp 1024x1024 smooth hand-painted stylized 180m x 180m ground plane tailored uniquely to each world."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    wx = (x / (size - 1) - 0.5) * (WORLD_RADIUS * 2.0)
    wy = (y / (size - 1) - 0.5) * (WORLD_RADIUS * 2.0)
    dist = np.sqrt(wx * wx + wy * wy)
    u = x / size
    v = y / size
    n = sty.fbm_painterly(u * 4.0, v * 4.0)
    n2 = sty.fbm_painterly(u * 9.0 + 0.3, v * 9.0 - 0.2)

    if kind == "arcade":
        # TRUE STARLIGHT ARCADE 180m FLOOR: deep twilight-indigo star carpet with glowing cyan/gold lanes & multiple arena rings!
        base = sty.lerp_rgb((0.12, 0.11, 0.26), (0.20, 0.16, 0.38), np.clip(0.5 + 0.35 * n + 0.15 * n2, 0.0, 1.0))
        gx = (wx * 0.30) % 1.0
        gy = (wy * 0.30) % 1.0
        grid = 1.0 - sty.smoothstep(0.02, 0.06, np.minimum(np.minimum(gx, 1.0 - gx), np.minimum(gy, 1.0 - gy)))
        ring_glow1 = 1.0 - sty.smoothstep(0.35, 0.95, np.abs(dist - 10.5))
        ring_glow2 = 1.0 - sty.smoothstep(0.35, 0.95, np.abs(dist - 28.0))
        ring_glow3 = 1.0 - sty.smoothstep(0.45, 1.15, np.abs(dist - 54.0))
        lane_x = 1.0 - sty.smoothstep(2.2, 3.2, np.abs(wx))
        lane_y = 1.0 - sty.smoothstep(2.2, 3.2, np.abs(wy))
        carpet_lane = np.clip(np.maximum(lane_x, lane_y) * (1.0 - sty.smoothstep(58.0, 76.0, dist)), 0.0, 1.0)
        col_rgb = sty.lerp_rgb(base, (0.28, 0.20, 0.52), carpet_lane * 0.78)
        col_rgb = sty.lerp_rgb(col_rgb, (0.34, 0.68, 0.96), grid * 0.24)
        col_rgb = sty.lerp_rgb(col_rgb, (0.98, 0.76, 0.30), np.clip(ring_glow1 + ring_glow3, 0.0, 1.0) * 0.74)
        r, g, b = sty.lerp_rgb(col_rgb, (0.32, 0.88, 0.98), ring_glow2 * 0.68)

    elif kind == "forest":
        grass = sty.lerp_rgb((0.18, 0.52, 0.18), (0.42, 0.76, 0.22), np.clip(0.50 + 0.35 * n + 0.15 * n2, 0.0, 1.0))
        stream_y = 8.4 + 2.8 * np.sin(wx * 0.11)
        s_dist = np.abs(wy - stream_y)
        water_m = 1.0 - sty.smoothstep(2.0, 2.9, s_dist)
        foam_m = sty.smoothstep(1.7, 2.1, s_dist) * (1.0 - sty.smoothstep(2.1, 2.7, s_dist))
        path_d = np.minimum(
            np.minimum(np.abs(wx - 2.4 * np.sin(wy * 0.07)), np.abs(wy + 3.6 - 2.6 * np.cos(wx * 0.06))),
            np.minimum(np.abs(dist - 24.0 + 2.2 * n), np.abs(dist - 52.0 + 2.8 * n)),
        )
        path_m = np.maximum(1.0 - sty.smoothstep(2.6, 4.2, path_d + 0.8 * n), 1.0 - sty.smoothstep(4.2, 6.2, dist))
        sand = sty.lerp_rgb((0.84, 0.70, 0.48), (0.95, 0.84, 0.62), np.clip(0.5 + 0.35 * n2, 0.0, 1.0))
        col_rgb = sty.lerp_rgb(grass, sand, path_m * (1.0 - water_m))
        water_col = sty.lerp_rgb((0.14, 0.60, 0.86), (0.34, 0.84, 0.96), np.clip(0.5 + 0.4 * n2, 0.0, 1.0))
        col_rgb = sty.lerp_rgb(col_rgb, water_col, water_m)
        r, g, b = sty.lerp_rgb(col_rgb, (0.92, 0.98, 1.0), foam_m * 0.75)

    elif kind == "beach":
        sand = sty.lerp_rgb((0.90, 0.76, 0.52), (0.99, 0.89, 0.67), np.clip(0.50 + 0.35 * n + 0.15 * n2, 0.0, 1.0))
        shore_y = 8.2 + 2.6 * np.sin(wx * 0.09) + 0.8 * n
        wet = sty.smoothstep(shore_y - 3.6, shore_y, wy)
        water_m = sty.smoothstep(shore_y - 0.4, shore_y + 1.6, wy)
        deep_m = sty.smoothstep(shore_y + 6.5, shore_y + 28.0, wy)
        foam1 = np.exp(-((wy - (shore_y + 0.3)) ** 2) * 1.8)
        foam2 = np.exp(-((wy - (shore_y + 3.4)) ** 2) * 2.4) * 0.55
        col_rgb = sty.lerp_rgb(sand, (0.76, 0.60, 0.40), wet * 0.45 * (1.0 - water_m))
        ocean = sty.lerp_rgb((0.20, 0.80, 0.90), (0.08, 0.46, 0.84), np.clip(deep_m + 0.15 * n2, 0.0, 1.0))
        col_rgb = sty.lerp_rgb(col_rgb, ocean, water_m)
        r, g, b = sty.lerp_rgb(col_rgb, (0.95, 0.99, 1.0), np.clip(foam1 + foam2, 0.0, 0.92))

    elif kind == "plaza":
        # Grand 180m radial cobblestone European town square + outer boulevard avenues!
        grass = sty.lerp_rgb((0.22, 0.56, 0.22), (0.42, 0.74, 0.26), np.clip(0.5 + 0.35 * n, 0.0, 1.0))
        sq_m = 1.0 - sty.smoothstep(38.0, 42.0, dist + 1.5 * n)
        ring_blvd = 1.0 - sty.smoothstep(3.0, 4.8, np.abs(dist - 58.0))
        ang = np.arctan2(wy, wx)
        spokes = np.abs(np.sin(ang * 2.0))
        spoke_m = (1.0 - sty.smoothstep(0.11, 0.19, spokes)) * (1.0 - sty.smoothstep(34.0, 78.0, dist))
        pave_m = np.clip(sq_m + spoke_m * 0.90 + ring_blvd * 0.88, 0.0, 1.0)
        cx = (wx * 0.42) % 1.0
        cy_g = (wy * 0.42) % 1.0
        edge = np.minimum(np.minimum(cx, 1.0 - cx), np.minimum(cy_g, 1.0 - cy_g))
        grout = 1.0 - sty.smoothstep(0.03, 0.10, edge)
        ring_inlay = np.clip((1.0 - sty.smoothstep(0.45, 1.0, np.abs(dist - 9.5))) + (1.0 - sty.smoothstep(0.45, 1.0, np.abs(dist - 30.0))), 0.0, 1.0)
        base_c = sty.lerp_rgb((0.80, 0.74, 0.72), (0.92, 0.87, 0.82), np.clip(0.5 + 0.35 * n2, 0.0, 1.0))
        pave = sty.lerp_rgb(base_c, (0.58, 0.52, 0.56), grout * 0.45)
        pave = sty.lerp_rgb(pave, (0.86, 0.66, 0.42), ring_inlay * 0.55)
        r, g, b = sty.lerp_rgb(grass, pave, pave_m)

    elif kind == "market":
        # Huge bustling 180m cobblestone marketplace square + 4 grand shopping avenues!
        grass = sty.lerp_rgb((0.24, 0.56, 0.20), (0.46, 0.78, 0.24), np.clip(0.5 + 0.35 * n, 0.0, 1.0))
        sq_m = 1.0 - sty.smoothstep(42.0, 47.0, dist + 1.8 * n)
        ang = np.arctan2(wy, wx)
        spokes = np.abs(np.sin(ang * 2.0))
        spoke_m = (1.0 - sty.smoothstep(0.11, 0.19, spokes)) * (1.0 - sty.smoothstep(38.0, 76.0, dist))
        pave_m = np.clip(sq_m + spoke_m * 0.90, 0.0, 1.0)
        cx = (wx * 0.44) % 1.0
        cy_g = (wy * 0.44) % 1.0
        edge = np.minimum(np.minimum(cx, 1.0 - cx), np.minimum(cy_g, 1.0 - cy_g))
        grout = 1.0 - sty.smoothstep(0.03, 0.10, edge)
        base_c = sty.lerp_rgb((0.84, 0.72, 0.52), (0.95, 0.84, 0.64), np.clip(0.5 + 0.35 * n2, 0.0, 1.0))
        pave = sty.lerp_rgb(base_c, (0.60, 0.48, 0.36), grout * 0.45)
        r, g, b = sty.lerp_rgb(grass, pave, pave_m)

    elif kind == "cafe":
        grass = sty.lerp_rgb((0.22, 0.58, 0.20), (0.46, 0.80, 0.24), np.clip(0.50 + 0.35 * n + 0.15 * n2, 0.0, 1.0))
        sq_m = 1.0 - sty.smoothstep(22.0, 27.0, dist + 1.8 * n)
        ring_lane = 1.0 - sty.smoothstep(2.6, 4.4, np.abs(dist - 48.0))
        ang = np.arctan2(wy, wx)
        spokes = np.abs(np.sin(ang * 2.0))
        spoke_m = (1.0 - sty.smoothstep(0.10, 0.18, spokes)) * (1.0 - sty.smoothstep(20.0, 76.0, dist))
        pave_m = np.clip(sq_m + spoke_m * 0.85 + ring_lane * 0.85, 0.0, 1.0)
        pave = sty.lerp_rgb((0.89, 0.76, 0.56), (0.97, 0.88, 0.70), np.clip(0.5 + 0.35 * n2, 0.0, 1.0))
        r, g, b = sty.lerp_rgb(grass, pave, pave_m)

    else:  # park
        grass = sty.lerp_rgb((0.22, 0.60, 0.20), (0.48, 0.84, 0.24), np.clip(0.50 + 0.35 * n + 0.15 * n2, 0.0, 1.0))
        ring1 = 1.0 - sty.smoothstep(2.2, 3.8, np.abs(dist - 18.0))
        ring2 = 1.0 - sty.smoothstep(2.4, 4.2, np.abs(dist - 44.0))
        ring3 = 1.0 - sty.smoothstep(2.6, 4.4, np.abs(dist - 66.0))
        cross_d = np.minimum(np.abs(wx), np.abs(wy))
        path_m = np.clip(ring1 + ring2 * 0.85 + ring3 * 0.75 + (1.0 - sty.smoothstep(2.0, 3.6, cross_d)) * (1.0 - sty.smoothstep(20.0, 76.0, dist)) + (1.0 - sty.smoothstep(3.8, 5.8, dist)), 0.0, 1.0)
        sand = sty.lerp_rgb((0.88, 0.75, 0.54), (0.97, 0.88, 0.68), np.clip(0.5 + 0.35 * n2, 0.0, 1.0))
        pond_d = np.sqrt(((wx - 8.2) * 0.68) ** 2 + ((wy - 8.0) * 0.90) ** 2)
        water_m = 1.0 - sty.smoothstep(3.8, 4.8, pond_d + 0.6 * n)
        foam_m = sty.smoothstep(3.4, 4.0, pond_d) * (1.0 - sty.smoothstep(4.0, 4.6, pond_d))
        col_rgb = sty.lerp_rgb(grass, sand, path_m * (1.0 - water_m))
        water_col = sty.lerp_rgb((0.15, 0.64, 0.88), (0.36, 0.86, 0.96), np.clip(0.5 + 0.4 * n2, 0.0, 1.0))
        col_rgb = sty.lerp_rgb(col_rgb, water_col, water_m)
        r, g, b = sty.lerp_rgb(col_rgb, (0.93, 0.99, 1.0), foam_m * 0.72)

    mat = sty._create_image_mat(f"Ground_{name}", r, g, b, roughness=0.86, metallic=0.0, use_vcol=False)

    bm = bmesh.new()
    grid_n = 56
    verts_grid = []
    for iy in range(grid_n + 1):
        row = []
        for ix in range(grid_n + 1):
            gx = (ix / grid_n - 0.5) * (WORLD_RADIUS * 2.0)
            gy = (iy / grid_n - 0.5) * (WORLD_RADIUS * 2.0)
            rd = math.hypot(gx, gy)
            gz = 0.0
            if kind not in ("beach", "arcade") and rd > 98.0:
                h_fac = min(1.0, (rd - 98.0) / 12.0)
                gz = (h_fac * h_fac) * (5.6 + 2.4 * math.sin(gx * 0.10) * math.cos(gy * 0.10))
            row.append(bm.verts.new((gx, gy, gz)))
        verts_grid.append(row)
    for iy in range(grid_n):
        for ix in range(grid_n):
            bm.faces.new((verts_grid[iy][ix], verts_grid[iy][ix + 1], verts_grid[iy + 1][ix + 1], verts_grid[iy + 1][ix]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f"{name}_GroundMe")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(f"{name}_Ground", me)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    uv_layer = obj.data.uv_layers.new(name="UVMap").data
    for poly in obj.data.polygons:
        for li in poly.loop_indices:
            co = obj.data.vertices[obj.data.loops[li].vertex_index].co
            uv_layer[li].uv = ((co.x / (WORLD_RADIUS * 2.0)) + 0.5, (co.y / (WORLD_RADIUS * 2.0)) + 0.5)
    home_lib.link_to_col(obj, col, parent)
    return obj


def add_perimeter_clouds(name, pal, col, parent):
    for i, (cx, cy, cz, sc) in enumerate((
        (-44.0, 62.0, 22.0, 2.8), (18.0, 68.0, 24.5, 3.1),
        (58.0, 42.0, 21.0, 2.7), (-60.0, 14.0, 23.0, 2.8),
        (0.0, -58.0, 22.0, 2.9), (-42.0, -52.0, 20.5, 2.5),
    )):
        sty.build_fluffy_cloud(f"{name}_Cloud_{i}", (cx, cy, cz), pal, col, parent, scale=sc)


# ==================== AUTHORITATIVE COLLIDER + INTERACTIVE LANDMARK REGISTRY ====================
WORLD_LANDMARKS = {}


def init_dest_landmarks(dest_key):
    WORLD_LANDMARKS[dest_key] = {
        "bridges": [],
        "baristas": [],
        "interactables": [],
        "colliders": [],
        "waterZones": [],
        "fountains": [],
    }
    return WORLD_LANDMARKS[dest_key]


def reg_running_fountain(lm, fid, bx, by, scale, label, text):
    """Register a sculpted 3-tier fountain with solid collider, Wishing interaction & live animated Three.js running water jets!"""
    tx, tz = bl_to_three(bx, by)
    add_circle_col(lm, bx, by, round(3.25 * scale, 2))
    lm["fountains"].append({
        "id": fid,
        "pos": [tx, tz],
        "scale": round(float(scale), 2),
    })
    lm["interactables"].append({
        "id": fid,
        "kind": "landmark",
        "label": label,
        "emoji": "⛲",
        "pos": [tx, tz],
        "radius": round(4.4 * scale, 2),
        "text": text,
    })


def infer_icon_key(item):
    iid = (item.get("id") or "").lower()
    kind = (item.get("kind") or "").lower()
    lbl = (item.get("label") or "").lower()
    if "popsicle" in iid or "popsicle" in lbl:
        return "popsicle_stand"
    if kind == "coffee_shop" or "coffee" in iid:
        return "coffee_stand"
    if kind == "locked_house":
        return "locked_house"
    if kind == "mushroom":
        return "mushroom"
    if kind == "signpost":
        return "signpost"
    if "palm" in iid or "palm" in lbl:
        return "palm"
    if kind == "tree":
        return "oak"
    if "chair" in iid or "cozy" in lbl:
        return "cozy_chair"
    if "picnic" in iid or "picnic" in lbl:
        return "picnic_table"
    if "stool" in iid or "table" in lbl:
        return "round_table"
    if "lounger" in iid or "lounger" in lbl:
        return "lounger"
    if kind == "seat":
        return "bench"
    if "cab" in iid or "arcade" in lbl:
        return "arcade_cabinet"
    if "claw" in iid or "claw" in lbl:
        return "claw_machine"
    if "prizestage" in iid or "prize" in lbl:
        return "prize_stage"
    if "fountain" in iid or "fountain" in lbl:
        return "fountain"
    if "slide" in iid or "slide" in lbl:
        return "slide"
    if "swing" in iid or "swing" in lbl:
        return "swing_set"
    if "castle" in iid or "sandcastle" in lbl:
        return "sandcastle"
    if "fruit" in iid or "fruit" in lbl:
        return "fruit_stall"
    if "flower" in iid or "flower" in lbl:
        return "flower_stall"
    if "bakery" in iid or "bakery" in lbl:
        return "bakery_stall"
    if "trinket" in iid or "trinket" in lbl:
        return "trinket_stall"
    if "tower" in iid or "tower" in lbl or "lifeguard" in lbl:
        return "watchtower"
    return "signpost"


def add_box_col(lm, bx, by, hx, hz, rot_z=0.0):
    """Exact oriented 2D solid box collider in Three.js XZ space (prevents passing through ANY building/table/stall/bench!)."""
    tx, tz = bl_to_three(bx, by)
    lm["colliders"].append({
        "kind": "box",
        "cx": tx,
        "cz": tz,
        "hx": round(float(hx), 2),
        "hz": round(float(hz), 2),
        "yaw": round(float(rot_z), 4),
    })


def add_circle_col(lm, bx, by, r):
    tx, tz = bl_to_three(bx, by)
    lm["colliders"].append({
        "kind": "circle",
        "cx": tx,
        "cz": tz,
        "r": round(float(r), 2),
    })


def reg_bridge(lm, bid, bx, by, rot_z, scale=1.18):
    tx, tz = bl_to_three(bx, by)
    lm["bridges"].append({
        "id": bid,
        "pos": [tx, tz],
        "dir": [round(math.cos(rot_z), 4), round(-math.sin(rot_z), 4)],
        "halfLen": round(2.45 * scale, 2),
        "halfWidth": round(0.95 * scale, 2),
        "archHeight": round(0.56 * scale + 0.12, 2),
    })


def reg_picnic_table(lm, pid, bx, by, rot_z, scale=1.05):
    """Register solid collider for the picnic table AND clean non-clipping sit spots ON TOP of the outer edge of each bench!"""
    add_box_col(lm, bx, by, 1.08 * scale, 1.06 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    for side_idx, ly in enumerate((-0.94 * scale, 0.94 * scale)):
        wx = bx - ly * sa
        wy = by + ly * ca
        tx, tz = bl_to_three(wx, wy)
        # Sit facing OUTWARD cleanly over the front of the bench plank so feet dangle cleanly outside the wood!
        out_tx, out_tz = (wx - bx), -(wy - by)
        yaw = round(math.atan2(out_tx, out_tz), 3)
        lm["interactables"].append({
            "id": f"{pid}_seat_{side_idx}",
            "kind": "seat",
            "label": "Sit at Picnic Table",
            "emoji": "🪑",
            "pos": [tx, tz],
            "seatY": round(0.47 * scale, 2),
            "seatYaw": yaw,
            "radius": 2.4,
            "text": "Taking a cozy breather on the sunny timber picnic bench!",
        })


def reg_park_bench(lm, bid, bx, by, rot_z, scale=1.0, label="Sit on Wooden Bench"):
    """Register solid bench collider + clean forward-facing seat right on top of the bench cushion!"""
    add_box_col(lm, bx, by, 1.00 * scale, 0.38 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    # Bench faces local -Y -> Three.js dir (sa, ca)
    wx = bx - (-0.08 * scale) * sa
    wy = by + (-0.08 * scale) * ca
    tx, tz = bl_to_three(wx, wy)
    yaw = round(math.atan2(sa, ca), 3)
    lm["interactables"].append({
        "id": f"{bid}_seat",
        "kind": "seat",
        "label": label,
        "emoji": "🪑",
        "pos": [tx, tz],
        "seatY": round(0.49 * scale, 2),
        "seatYaw": yaw,
        "radius": 2.3,
        "text": "Relaxing comfortably on the bench, taking in the view~",
    })


def reg_cozy_chair(lm, cid, bx, by, rot_z, scale=1.0, label="Sit in Cozy Arcade Chair"):
    """Register solid Cozy Gaming Chair collider + plush forward-facing seat right on top of the cushion!"""
    add_box_col(lm, bx, by, 0.72 * scale, 0.64 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    wx = bx - (-0.10 * scale) * sa
    wy = by + (-0.10 * scale) * ca
    tx, tz = bl_to_three(wx, wy)
    yaw = round(math.atan2(sa, ca), 3)
    lm["interactables"].append({
        "id": f"{cid}_seat",
        "kind": "seat",
        "label": label,
        "emoji": "🛋️",
        "pos": [tx, tz],
        "seatY": round(0.50 * scale, 2),
        "seatYaw": yaw,
        "radius": 2.3,
        "text": "Sinking right into the plush neon-pastel Arcade lounge chair~",
    })


def reg_popsicle_stand(lm, pid, bx, by, rot_z, scale, attendant_name, attendant_species, seat_bl_pos, seat_yaw):
    """Register Starlight Arcade's open-counter Popsicle Stand with 100% VISIBLE attendant!"""
    add_box_col(lm, bx, by, 1.80 * scale, 1.05 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    bar_x = bx - (0.20 * scale) * sa
    bar_y = by + (0.20 * scale) * ca
    bar_tx, bar_tz = bl_to_three(bar_x, bar_y)
    bar_yaw = round(math.atan2(sa, ca), 3)

    cust_x = bx - (-1.78 * scale) * sa
    cust_y = by + (-1.78 * scale) * ca
    cust_tx, cust_tz = bl_to_three(cust_x, cust_y)
    cust_yaw = round(math.atan2(-sa, -ca), 3)

    sbx, sby = seat_bl_pos
    seat_tx, seat_tz = bl_to_three(sbx, sby)

    lm["baristas"].append({
        "id": f"{pid}_barista",
        "name": attendant_name,
        "speciesSlug": attendant_species,
        "pos": [bar_tx, bar_tz],
        "y": round(0.24 * scale, 2),
        "yaw": bar_yaw,
        "shopLabel": "Starlight Popsicles",
        "drinkName": "Starlight Berry Popsicle",
    })
    lm["interactables"].append({
        "id": f"{pid}_order",
        "kind": "coffee_shop",
        "label": "Order Starlight Popsicle",
        "emoji": "🍧",
        "pos": [cust_tx, cust_tz],
        "baristaId": f"{pid}_barista",
        "baristaName": attendant_name,
        "drinkName": "Starlight Berry Popsicle",
        "customerYaw": cust_yaw,
        "seatPos": [seat_tx, seat_tz],
        "seatY": 0.50,
        "seatYaw": round(seat_yaw, 3),
        "radius": 3.5,
        "text": f"{attendant_name}: \"Hey gamer! Here's a frosty Starlight Berry Popsicle - grab a cozy chair and chill!\"",
    })


def reg_round_table(lm, tid, bx, by, scale=1.0):
    """Register solid collider for the round wooden table + clean non-clipping sit spots ON TOP of each stool!"""
    add_circle_col(lm, bx, by, 1.50 * scale)
    for i in range(4):
        a = (i / 4.0) * math.pi * 2.0 + 0.85
        sx = bx + math.cos(a) * 1.82 * scale
        sy = by + math.sin(a) * 1.82 * scale
        add_circle_col(lm, sx, sy, 0.30 * scale)
        tx, tz = bl_to_three(sx, sy)
        # Sit facing cleanly toward the tabletop edge, centered right on the stool!
        yaw = round(math.atan2(bx - sx, -(by - sy)), 3)
        lm["interactables"].append({
            "id": f"{tid}_stool_{i}",
            "kind": "seat",
            "label": "Sit at Wooden Table",
            "emoji": "🪑",
            "pos": [tx, tz],
            "seatY": round(0.51 * scale, 2),
            "seatYaw": yaw,
            "radius": 2.3,
            "text": "Hopped cleanly onto the wooden café stool!",
        })


def reg_lounger_seat(lm, lid, bx, by, rot_z):
    add_box_col(lm, bx, by, 0.82, 1.10, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    lx, ly = 0.0, -0.32
    wx = bx + lx * ca - ly * sa
    wy = by + lx * sa + ly * ca
    tx, tz = bl_to_three(wx, wy)
    yaw = round(math.atan2(sa, ca), 3)
    lm["interactables"].append({
        "id": f"{lid}_seat",
        "kind": "seat",
        "label": "Relax on Beach Lounger",
        "emoji": "⛱️",
        "pos": [tx, tz],
        "seatY": 0.45,
        "seatYaw": yaw,
        "radius": 2.6,
        "text": "Lounging under the scalloped beach umbrella listening to the waves~",
    })


def reg_coffee_shop(lm, cid, bx, by, rot_z, scale, barista_name, barista_species, shop_label, drink_name, table_bl_pos, table_center_bl):
    """Register open-counter Coffee Shop (exclusively Whisker Café!) with 100% VISIBLE Barista standing in the open lane!"""
    add_box_col(lm, bx, by, 1.82 * scale, 1.06 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    # Barista stands in the OPEN lane behind the low front counter at local (0, +0.20*scale) on the 0.24m wooden step deck!
    bar_x = bx - (0.20 * scale) * sa
    bar_y = by + (0.20 * scale) * ca
    bar_tx, bar_tz = bl_to_three(bar_x, bar_y)
    bar_yaw = round(math.atan2(sa, ca), 3)

    # Customer stands in front of counter at local (0, -1.78*scale)
    cust_x = bx - (-1.78 * scale) * sa
    cust_y = by + (-1.78 * scale) * ca
    cust_tx, cust_tz = bl_to_three(cust_x, cust_y)
    cust_yaw = round(math.atan2(-sa, -ca), 3)

    tbx, tby = table_bl_pos
    tcx, tcy = table_center_bl
    seat_tx, seat_tz = bl_to_three(tbx, tby)
    seat_yaw = round(math.atan2(tcx - tbx, -(tcy - tby)), 3)

    lm["baristas"].append({
        "id": f"{cid}_barista",
        "name": barista_name,
        "speciesSlug": barista_species,
        "pos": [bar_tx, bar_tz],
        "y": round(0.24 * scale, 2),
        "yaw": bar_yaw,
        "shopLabel": shop_label,
        "drinkName": drink_name,
    })
    lm["interactables"].append({
        "id": f"{cid}_order",
        "kind": "coffee_shop",
        "label": f"Order {drink_name}",
        "emoji": "☕",
        "pos": [cust_tx, cust_tz],
        "baristaId": f"{cid}_barista",
        "baristaName": barista_name,
        "drinkName": drink_name,
        "customerYaw": cust_yaw,
        "seatPos": [seat_tx, seat_tz],
        "seatY": 0.51,
        "seatYaw": seat_yaw,
        "radius": 3.4,
        "text": f"{barista_name}: \"Welcome to {shop_label}! Fresh {drink_name} coming right up - have a seat and enjoy!\"",
    })


def reg_cottage(lm, hid, bx, by, rot_z, scale, house_name):
    add_box_col(lm, bx, by, 2.68 * scale, 2.22 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    dx = bx - (-2.95 * scale) * sa
    dy = by + (-2.95 * scale) * ca
    tx, tz = bl_to_three(dx, dy)
    lm["interactables"].append({
        "id": f"{hid}_door",
        "kind": "locked_house",
        "label": f"Check {house_name} Door",
        "emoji": "🔒",
        "pos": [tx, tz],
        "radius": 3.0,
        "text": f"Knock, knock... {house_name}'s wooden door is locked tight! Warm light glows inside - maybe the neighbor is out exploring.",
    })


def reg_market_stall(lm, sid, bx, by, rot_z, scale, label, emoji, text, keeper_name=None, keeper_species=None, shop_label=None):
    """Register an open-counter Artisan Market Stall with solid collider + OPTIONAL live 3D Shopkeeper Pet standing behind the counter!"""
    add_box_col(lm, bx, by, 1.76 * scale, 0.88 * scale, rot_z)
    ca, sa = math.cos(rot_z), math.sin(rot_z)
    fx = bx - (-1.65 * scale) * sa
    fy = by + (-1.65 * scale) * ca
    tx, tz = bl_to_three(fx, fy)
    barista_id = None
    if keeper_name and keeper_species:
        barista_id = f"{sid}_keeper"
        kx = bx - (0.34 * scale) * sa
        ky = by + (0.34 * scale) * ca
        ktx, ktz = bl_to_three(kx, ky)
        kyaw = round(math.atan2(sa, ca), 3)
        lm["baristas"].append({
            "id": barista_id,
            "name": keeper_name,
            "speciesSlug": keeper_species,
            "pos": [ktx, ktz],
            "y": round(0.24 * scale, 2),
            "yaw": kyaw,
            "shopLabel": shop_label or label,
            "drinkName": shop_label or label,
        })
    entry = {
        "id": sid,
        "kind": "landmark",
        "label": label,
        "emoji": emoji,
        "pos": [tx, tz],
        "radius": 2.9,
        "text": text,
    }
    if barista_id:
        entry["baristaId"] = barista_id
        entry["baristaName"] = keeper_name
    lm["interactables"].append(entry)


def reg_inspect(lm, iid, kind, label, emoji, bx, by, radius, text, game_type=None):
    tx, tz = bl_to_three(bx, by)
    entry = {
        "id": iid,
        "kind": kind,
        "label": label,
        "emoji": emoji,
        "pos": [tx, tz],
        "radius": radius,
        "text": text,
    }
    if game_type:
        entry["gameType"] = game_type
    lm["interactables"].append(entry)


SKIP_UNCHANGED_GLB = False


def finalize_world(aid, title, col, root, cam_loc=(0.0, -14.5, 5.2), target_z=1.5):
    if SKIP_UNCHANGED_GLB and aid != "PIKU_ENV_STARLIGHT_ARCADE_V01":
        return {"asset_id": aid, "runtime_export_bytes": 0, "skipped": True}
    return home_lib.finalize_and_export(
        aid, title, "ENVIRONMENT", col, root,
        cam_loc=cam_loc, target_z=target_z,
        intended_use=f"Massive 90m x 90m distinct interactive hand-painted 2.5D destination: {title}.",
    )


# ==================== 1. WHISKER CAFE (THE Coffee Shop Village!) ====================
def build_whisker_cafe():
    home_lib.clear_scene()
    aid = "PIKU_ENV_WHISKER_CAFE_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("cafe")
    make_handpainted_ground("Cafe", "cafe", col, root)

    sty.build_paw_cottage("Cafe_PawCottage", (-5.8, 9.8, 0.0), pal, col, root, rot_z=math.radians(8), scale=1.08, roof_key="roof_coral")
    reg_cottage(lm, "Cafe_PawCottage", -5.8, 9.8, math.radians(8), 1.08, "Paw Bakery Cottage")

    # Signature OPEN-COUNTER Coffee Shop staffed by Pip the Honey Red-Panda Barista!
    sty.build_coffee_stall("Cafe_CoffeeStand", (5.8, 6.8, 0.0), pal, col, root, rot_z=math.radians(-18), scale=1.06, awning_key="awning_red")
    sty.build_round_tavern_table("Cafe_RoundTable1", (4.2, -3.4, 0.0), pal, col, root, scale=1.0)
    reg_round_table(lm, "Cafe_RoundTable1", 4.2, -3.4, 1.0)
    reg_coffee_shop(
        lm, "Cafe_CoffeeStand", 5.8, 6.8, math.radians(-18), 1.06,
        barista_name="Pip", barista_species="honey_panda",
        shop_label="Whisker Coffee", drink_name="Honey-Berry Latte",
        table_bl_pos=(4.2 + math.cos(0.85) * 1.82, -3.4 + math.sin(0.85) * 1.82),
        table_center_bl=(4.2, -3.4),
    )

    sty.build_round_tavern_table("Cafe_RoundTable2", (-8.2, -6.2, 0.0), pal, col, root, scale=0.98)
    reg_round_table(lm, "Cafe_RoundTable2", -8.2, -6.2, 0.98)

    sty.build_round_tavern_table("Cafe_RoundTable3", (14.5, -10.5, 0.0), pal, col, root, scale=1.0)
    reg_round_table(lm, "Cafe_RoundTable3", 14.5, -10.5, 1.0)

    sty.build_park_bench("Cafe_Bench1", (-2.0, -14.5, 0.0), pal, col, root, rot_z=math.radians(180))
    reg_park_bench(lm, "Cafe_Bench1", -2.0, -14.5, math.radians(180), label="Sit on Café Bench")

    sty.build_hero_lantern_oak("Cafe_HeroOak", (-12.0, 4.4, 0.0), pal, col, root, scale=1.24, rot_z=math.radians(24), with_lanterns=True, with_plaques=True)
    add_circle_col(lm, -12.0, 4.4, 1.35)
    reg_inspect(lm, "Cafe_HeroOak", "tree", "Inspect Lantern Oak", "🌳", -12.0, 4.4, 3.6,
                "Ancient Lantern Oak shading Whisker Café! Carved paw plaques hang on its warm twisting bark.")

    sty.build_watchtower("Cafe_Watchtower", (14.2, 13.5, 0.0), pal, col, root, rot_z=math.radians(-22), scale=1.08)
    add_box_col(lm, 14.2, 13.5, 1.45, 1.45, math.radians(-22))
    reg_inspect(lm, "Cafe_Watchtower", "landmark", "Inspect Lookout Tower", "🚩", 14.2, 13.5, 3.6,
                "Timber café lookout tower with a fluttering red flag overlooking the waterfall!")

    sty.build_paw_cottage("Cafe_WestCottage", (-23.0, 12.5, 0.0), pal, col, root, rot_z=math.radians(38), scale=0.98, roof_key="roof_coral")
    reg_cottage(lm, "Cafe_WestCottage", -23.0, 12.5, math.radians(38), 0.98, "West Roastery House")

    sty.build_paw_cottage("Cafe_SouthCottage", (-19.0, -21.0, 0.0), pal, col, root, rot_z=math.radians(145), scale=1.0, roof_key="roof_teal")
    reg_cottage(lm, "Cafe_SouthCottage", -19.0, -21.0, math.radians(145), 1.0, "Garden Tea House")

    sty.build_picnic_table("Cafe_OuterPicnic", (19.5, -18.5, 0.0), pal, col, root, rot_z=math.radians(24), scale=1.05)
    reg_picnic_table(lm, "Cafe_OuterPicnic", 19.5, -18.5, math.radians(24), 1.05)

    sty.build_arrow_signpost("Cafe_Sign", (-1.5, -10.5, 0.0), pal, col, root, rot_z=0.18)
    add_circle_col(lm, -1.5, -10.5, 0.35)
    reg_inspect(lm, "Cafe_Sign", "signpost", "Read Café Signpost", "🪧", -1.5, -10.5, 2.5,
                "Carved wooden arrows: 'Whisker Coffee ↑ · Paw Bakery ↖ · Waterfall Ridge ↑'.")

    for idx, (px, py, sc, rz) in enumerate(((2.4, 12.8, 1.05, 0.4), (11.8, 4.5, 1.0, 2.2), (18.2, -3.5, 1.12, 1.1), (-16.5, -6.2, 1.05, -0.7), (26.5, -6.0, 1.15, 0.9))):
        sty.build_stylized_palm(f"Cafe_Palm_{idx}", (px, py, 0.0), pal, col, root, scale=sc, rot_z=rz)
        add_circle_col(lm, px, py, 0.48)

    for idx, (tx, ty, sc) in enumerate(((-28.0, 3.5, 1.3), (-26.0, -26.0, 1.35), (27.5, -24.0, 1.3), (14.5, -31.0, 1.25), (-10.5, -32.0, 1.3), (-27.0, 24.5, 1.35), (26.5, 23.0, 1.3))):
        sty.build_stylized_pine(f"Cafe_Pine_{idx}", (tx, ty, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, tx, ty, 0.72 * sc)

    for idx, (fx, fy, rz, pn) in enumerate(((-12.5, -0.8, 0.15, 2), (12.2, 0.8, -0.25, 3), (-0.5, 14.5, 0.0, 3), (-11.2, -13.2, 0.35, 3))):
        sty.build_split_fence(f"Cafe_Fence_{idx}", (fx, fy, 0.0), pal, col, root, rot_z=rz, panels=pn)
        add_box_col(lm, fx, fy, 0.75 * pn, 0.22, rz)

    for idx, (lx, ly, rz) in enumerate(((9.8, 2.4, -0.4), (-6.8, 1.8, 0.6), (7.5, -10.5, 2.2), (-11.0, -10.2, 0.9))):
        sty.build_lantern_post(f"Cafe_LanPost_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.32)

    for idx, (bx, by) in enumerate(((-8.6, 3.6), (-1.5, 6.2), (8.8, 4.4), (9.4, 3.9))):
        sty.build_wood_barrel(f"Cafe_Barrel_{idx}", (bx, by, 0.0), pal, col, root, scale=0.95)
        add_circle_col(lm, bx, by, 0.44)

    for idx, (rx, ry, sc) in enumerate(((-9.2, 2.4, (1.15, 0.95, 0.72)), (13.2, -5.2, (1.3, 1.05, 0.82)), (-14.4, -12.6, (1.25, 1.0, 0.78)))):
        sty.build_stylized_boulder(f"Cafe_Rock_{idx}", (rx, ry, 0.0), pal, col, root, scale=sc, rot_z=idx * 1.1)
        add_circle_col(lm, rx, ry, max(sc[0], sc[1]) * 0.85)

    for idx, (bx, by, sc) in enumerate(((-8.2, 5.6, 1.0), (9.4, 7.2, 1.05), (13.2, 1.8, 1.15), (-14.5, 1.2, 1.1), (-5.5, -14.2, 1.1), (5.2, -14.4, 1.05))):
        sty.build_lush_bush(f"Cafe_Bush_{idx}", (bx, by, 0.0), pal, col, root, scale=sc, with_flowers=True)
        add_circle_col(lm, bx, by, 0.75 * sc)

    sty.build_stepping_stones("Cafe_Steps", [(-4.8, 4.8, 0.68, 0.48, 0.2), (-3.4, 3.2, 0.58, 0.44, -0.3), (-1.6, 2.4, 0.65, 0.48, 0.1), (0.6, 2.2, 0.62, 0.44, -0.2), (2.6, 2.8, 0.70, 0.48, 0.3)], pal, col, root)

    # Charming Courtyard Running Fountain in Whisker Café's North Promenade!
    sty.build_stone_fountain("Cafe_Fountain", (-1.0, 24.0, 0.0), pal, col, root, scale=1.06)
    reg_running_fountain(lm, "Cafe_Fountain", -1.0, 24.0, 1.06, "Make a Wish at Café Fountain",
                         "Cool sparkling water arcs down Whisker Café's courtyard fountain beneath the mountain breeze!")

    # ===== 220m SPACIOUS OUTER WHISKER CAFE VILLAGE DISTRICTS =====
    for cname, cx, cy, rz, sc, rk, lbl in (
        ("Cafe_WestPatisserie", -46.0,  28.0, math.radians(38),  1.06, "roof_coral", "Croissant Patisserie"),
        ("Cafe_EastRoastery",    48.0,  26.0, math.radians(-42), 1.08, "roof_teal",  "Sunbean Roastery House"),
        ("Cafe_SouthBistro",     44.0, -44.0, math.radians(-135),1.04, "roof_coral", "Honeycomb Tea Villa"),
        ("Cafe_WestVilla",      -50.0, -42.0, math.radians(125), 1.04, "roof_teal",  "Berry Blossom Cottage"),
        ("Cafe_NorthLodge",     -34.0,  64.0, math.radians(15),  1.08, "roof_coral", "Waterfall View Lodge"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=sc, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, sc, lbl)

    for idx, (tx, ty) in enumerate(((-38.0, 8.0), (42.0, -6.0), (0.0, -44.0), (-32.0, -60.0), (40.0, 52.0))):
        sty.build_round_tavern_table(f"Cafe_OuterTable_{idx}", (tx, ty, 0.0), pal, col, root, scale=1.0)
        reg_round_table(lm, f"Cafe_OuterTable_{idx}", tx, ty, 1.0)

    for idx, (px, py, rz) in enumerate(((-62.0, -12.0, 0.2), (62.0, 14.0, -0.4), (22.0, -66.0, 0.15), (-22.0, 48.0, -0.25))):
        sty.build_picnic_table(f"Cafe_GardenPic_{idx}", (px, py, 0.0), pal, col, root, rot_z=rz, scale=1.05)
        reg_picnic_table(lm, f"Cafe_GardenPic_{idx}", px, py, rz, 1.05)

    for idx, (bx, by, rz) in enumerate(((30.0, 26.0, math.radians(-120)), (-30.0, -30.0, math.radians(45)), (0.0, 40.0, 0.0), (56.0, -24.0, math.radians(90)), (-58.0, 32.0, math.radians(-70)))):
        sty.build_park_bench(f"Cafe_OuterBench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Cafe_OuterBench_{idx}", bx, by, rz, label="Sit on Café Garden Bench")

    for idx, (ox, oy, sc, rz) in enumerate((
        (-58.0, 6.0, 1.34, 0.4), (60.0, -18.0, 1.30, -0.8), (-16.0, -66.0, 1.32, 1.2),
        (30.0, 64.0, 1.28, -0.5), (-68.0, -56.0, 1.36, 0.9), (68.0, 48.0, 1.32, -1.2), (62.0, -64.0, 1.30, 2.0),
    )):
        sty.build_hero_lantern_oak(f"Cafe_OuterOak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True)
        add_circle_col(lm, ox, oy, 1.25 * sc)
        if idx < 4:
            reg_inspect(lm, f"Cafe_OuterOak_{idx}", "tree", "Inspect Garden Lantern Oak", "🌳", ox, oy, 3.6,
                        "A sunlit Lantern Oak shading Whisker Café's outer tea gardens!")

    for idx, (px, py, sc) in enumerate((
        (-78.0, 22.0, 1.48), (-74.0, -30.0, 1.44), (78.0, 28.0, 1.48), (76.0, -34.0, 1.44),
        (-44.0, -80.0, 1.44), (44.0, -80.0, 1.42), (-64.0, 72.0, 1.48), (64.0, 72.0, 1.44), (0.0, -82.0, 1.44),
    )):
        sty.build_stylized_pine(f"Cafe_OuterPine_{idx}", (px, py, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, px, py, 0.78 * sc)

    for idx, (lx, ly, rz) in enumerate(((-36.0, 20.0, 0.4), (36.0, 20.0, -0.4), (-36.0, -36.0, 0.8), (36.0, -36.0, -0.8), (0.0, -58.0, 0.0), (0.0, 54.0, 3.14))):
        sty.build_lantern_post(f"Cafe_OuterLan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.34)

    sty.build_waterfall_backdrop("Cafe_Waterfall", (4.0, 92.0, 0.0), pal, col, root, rot_z=0.0, scale=2.45)
    add_perimeter_clouds("Cafe", pal, col, root)
    return finalize_world(aid, "Whisker Café", col, root, cam_loc=(0.6, -13.8, 4.6), target_z=1.7)


# ==================== 2. STARLIGHT ARCADE (TRUE Neon-Pastel Game House - Popsicle Stand + Cozy Chairs, ZERO Cottage/Coffee/Benches!) ====================
def build_starlight_arcade():
    home_lib.clear_scene()
    aid = "PIKU_ENV_STARLIGHT_ARCADE_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("arcade")
    make_handpainted_ground("Arcade", "arcade", col, root)

    # Grand Glowing Star Entrance Archway framing the main Arcade Plaza!
    sty.build_star_archway("Arc_MainArch", (0.0, 9.2, 0.0), pal, col, root, rot_z=0.0, scale=1.25)
    add_box_col(lm, -3.0, 9.2, 0.55, 0.55, 0.0)
    add_box_col(lm,  3.0, 9.2, 0.55, 0.55, 0.0)

    # Grand Neon-Pastel Starlight Prize Stage & Token Booth (ZERO rustic cottage!)
    sty.build_arcade_prize_stage("Arc_PrizeStage", (0.0, 20.5, 0.0), pal, col, root, rot_z=0.0, scale=1.18)
    add_box_col(lm, 0.0, 20.5, 4.15, 2.65, 0.0)
    reg_inspect(lm, "Arc_PrizeStage", "landmark", "Inspect Prize Stage", "🏆", 0.0, 16.5, 3.8,
                "Starlight Prize Counter! Shelves of pastel plushies, golden trophies & star tokens glitter beneath the neon marquee!")

    # Open-Counter Starlight Popsicle Stand (with Breezy Cloud Puppy clearly visible behind the frosty counter!)
    sty.build_popsicle_stand("Arc_PopsicleStand", (9.2, 9.6, 0.0), pal, col, root, rot_z=math.radians(-28), scale=1.06)
    # Closest Cozy Chair to sit & chill with your frosty Starlight Berry Popsicle!
    pop_chair_x, pop_chair_y, pop_chair_rz = 4.6, 4.2, math.radians(-22)
    reg_popsicle_stand(
        lm, "Arc_PopsicleStand", 9.2, 9.6, math.radians(-28), 1.06,
        attendant_name="Breezy", attendant_species="cloud_pup",
        seat_bl_pos=(pop_chair_x - (-0.10) * math.sin(pop_chair_rz), pop_chair_y + (-0.10) * math.cos(pop_chair_rz)),
        seat_yaw=math.atan2(math.sin(pop_chair_rz), math.cos(pop_chair_rz)),
    )

    # Rows of REAL Sculpted Hand-Painted Arcade Cabinets - SPACIOUS layout & 6 DISTINCT PLAYABLE ARCADE GAMES!
    cab_rows = [
        ("Arc_Cab1",  -8.2,  6.2, math.radians(24),  "arcade_cab_red", "Word Scramble Arcade",  "word_puzzle",   "🔤", "Unscramble glowing fantasy words to win Starlight Tokens!"),
        ("Arc_Cab2", -11.2,  2.4, math.radians(42),  "arcade_cab_blu", "Neon Brick Breaker",    "brick_breaker", "🧱", "Bounce the neon energy orb to shatter pastel star bricks!"),
        ("Arc_Cab3", -12.6, -2.4, math.radians(66),  "arcade_cab_pur", "Moonlight Rhythm Simon","simon_rhythm",  "🎵", "Watch the glowing neon pads flash and repeat the rhythm pattern!"),
        ("Arc_Cab4",   9.6,  3.8, math.radians(-32), "arcade_cab_blu", "Pixel Neon Snake",      "neon_snake",    "🐍", "Guide your glowing pixel snake to eat golden arcade berries!"),
        ("Arc_Cab5",  11.8, -0.8, math.radians(-52), "arcade_cab_pur", "Starlight Memory Match","memory_match",  "🧩", "Flip glowing cards and match all adorable PIKU pairs!"),
        ("Arc_Cab6",  12.4, -5.6, math.radians(-70), "arcade_cab_red", "Star Hopper Catcher",   "star_catcher",  "⭐", "Catch falling golden stars & gems while dodging meteors!"),
        # Mid-Wing Spacious Arcade Cabinets!
        ("Arc_Cab7", -24.0, 14.0, math.radians(22),  "arcade_cab_pur", "Fantasy Word Quest",    "word_puzzle",   "🔤", "Spell magical PIKU words before time runs out!"),
        ("Arc_Cab8", -27.5,  9.0, math.radians(34),  "arcade_cab_red", "Cosmic Brick Smash",    "brick_breaker", "🧱", "Classic retro paddle-and-ball brick breaking action!"),
        ("Arc_Cab9",  24.0, 14.0, math.radians(-22), "arcade_cab_red", "Galaxy Memory Flip",    "memory_match",  "🧩", "Test your memory with glowing starlight cards!"),
        ("Arc_Cab10", 27.5,  9.0, math.radians(-34), "arcade_cab_blu", "Turbo Neon Snake",      "neon_snake",    "🐍", "Classic arcade snake on a glowing twilight grid!"),
    ]
    for cid, cx, cy, rz, ckey, label, gtype, em, txt in cab_rows:
        sty.build_arcade_cabinet(cid, (cx, cy, 0.0), pal, col, root, rot_z=rz, cab_key=ckey, scale=1.18)
        add_box_col(lm, cx, cy, 0.78, 0.72, rz)
        ca, sa = math.cos(rz), math.sin(rz)
        fx, fy = cx - (-1.45) * sa, cy + (-1.45) * ca
        reg_inspect(lm, cid, "landmark", f"Play {label}", em, fx, fy, 2.5, txt, game_type=gtype)

    # 4 Spacious Inner Plushie Claw Machines!
    for idx, (mx, my, rz, lbl) in enumerate((
        (-7.8, -11.5, math.radians(150), "Plushie Claw Machine"),
        ( 7.8, -11.5, math.radians(-150),"Starlight Claw Machine"),
        (-22.0, -18.0, math.radians(130),"Rare Prize Claw Machine"),
        ( 22.0, -18.0, math.radians(-130),"Jumbo Toy Claw Machine"),
    )):
        sty.build_claw_machine(f"Arc_Claw_{idx}", (mx, my, 0.0), pal, col, root, rot_z=rz, scale=1.15)
        add_box_col(lm, mx, my, 0.90, 0.86, rz)
        reg_inspect(lm, f"Arc_Claw_{idx}", "landmark", f"Try {lbl}", "🧸", mx, my, 2.8,
                    f"Ooh! Look at all the pastel plushies piled inside {lbl} - line up the brass claw and grab a prize!")

    # Secondary Neon Star Archways framing wide 220m Arcade Hallways!
    for idx, (ax, ay, rz) in enumerate(((-20.0, 2.0, math.radians(90)), (20.0, 2.0, math.radians(-90)), (0.0, -22.0, math.radians(180)))):
        sty.build_star_archway(f"Arc_SideArch_{idx}", (ax, ay, 0.0), pal, col, root, rot_z=rz, scale=1.18)
        ca, sa = math.cos(rz), math.sin(rz)
        add_box_col(lm, ax - 2.8 * ca, ay - 2.8 * sa, 0.52, 0.52, rz)
        add_box_col(lm, ax + 2.8 * ca, ay + 2.8 * sa, 0.52, 0.52, rz)

    # 6 Plush Cozy Gaming Lounge Chairs (Spaced cleanly with wide walking aisles - ZERO benches!)
    for idx, (bx, by, rz, ckey) in enumerate((
        (pop_chair_x, pop_chair_y, pop_chair_rz, "arcade_cab_red"),
        (-5.8,  5.2, math.radians(22),  "arcade_cab_blu"),
        (-6.0, -5.2, math.radians(-24), "arcade_cab_pur"),
        ( 6.0, -5.2, math.radians(24),  "arcade_cab_red"),
        ( 0.0, -14.5, math.radians(180),"arcade_cab_blu"),
        (-16.5, -7.2, math.radians(72), "arcade_cab_pur"),
    )):
        sty.build_cozy_chair(f"Arc_Chair_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz, scale=1.08, cushion_key=ckey)
        reg_cozy_chair(lm, f"Arc_Chair_{idx}", bx, by, rz, scale=1.08, label="Sit in Cozy Arcade Chair")

    # Glowing Arcade Lantern Towers along the perimeter
    for idx, (lx, ly, rz) in enumerate(((-12.5, 16.5, 0.4), (12.5, 16.5, -0.4), (-14.5, -18.5, 1.0), (14.5, -18.5, -1.0), (-28.0, 0.0, 0.0), (28.0, 0.0, 3.14))):
        sty.build_lantern_post(f"Arc_Lan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.34)

    # ===== 220m SPACIOUS OUTER STARLIGHT ARCADE GAME WINGS (All 6 Game Types Distributed!) =====
    outer_cabs = [
        ("Arc_Cab11", -44.0,  20.0, math.radians(16),  "arcade_cab_blu", "Starlight Word Master",  "word_puzzle",   "🔤", "Master-level fantasy word puzzles for bonus Starlight Tokens!"),
        ("Arc_Cab12", -48.0,  14.0, math.radians(28),  "arcade_cab_red", "Astro Brick Breaker",    "brick_breaker", "🧱", "Shatter rows of glowing star bricks with smooth paddle rebounds!"),
        ("Arc_Cab13", -50.5,   7.5, math.radians(42),  "arcade_cab_pur", "Rhythm Beat Simon DX",   "simon_rhythm",  "🎵", "Fast glowing pad memory rhythm challenge!"),
        ("Arc_Cab14",  44.0,  20.0, math.radians(-16), "arcade_cab_pur", "Dragon Word Riddle",     "word_puzzle",   "🔤", "Unscramble dragon & realm words to claim Star Tokens!"),
        ("Arc_Cab15",  48.0,  14.0, math.radians(-28), "arcade_cab_blu", "Cosmic Snake Pro",       "neon_snake",    "🐍", "Slither across the neon arena eating starlight berries!"),
        ("Arc_Cab16",  50.5,   7.5, math.radians(-42), "arcade_cab_red", "Crystal Pair Match",     "memory_match",  "🧩", "Match shining crystal & creature cards in record turns!"),
        ("Arc_Cab17", -36.0, -44.0, math.radians(145), "arcade_cab_red", "Hyper Brick Smash",      "brick_breaker", "🧱", "Classic neon arcade brick-breaker cabinet!"),
        ("Arc_Cab18", -30.0, -48.0, math.radians(160), "arcade_cab_blu", "Star Pop Word Puzzle",   "word_puzzle",   "🔤", "Cozy word-scramble arcade machine!"),
        ("Arc_Cab19",  36.0, -44.0, math.radians(-145),"arcade_cab_pur", "Galactic Rhythm Simon",  "simon_rhythm",  "🎵", "Follow the neon synth-beat light sequence!"),
        ("Arc_Cab20",  30.0, -48.0, math.radians(-160),"arcade_cab_red", "Super Star Catcher",     "star_catcher",  "⭐", "Tap falling stars and diamonds at warp speed!"),
        ("Arc_Cab21", -18.0,  58.0, math.radians(12),  "arcade_cab_blu", "Championship Snake",     "neon_snake",    "🐍", "North Arena tournament Pixel Snake machine!"),
        ("Arc_Cab22",  18.0,  58.0, math.radians(-12), "arcade_cab_pur", "Grand Memory Arena",     "memory_match",  "🧩", "North Arena championship Card Memory machine!"),
    ]
    for cid, cx, cy, rz, ckey, label, gtype, em, txt in outer_cabs:
        sty.build_arcade_cabinet(cid, (cx, cy, 0.0), pal, col, root, rot_z=rz, cab_key=ckey, scale=1.18)
        add_box_col(lm, cx, cy, 0.78, 0.72, rz)
        ca, sa = math.cos(rz), math.sin(rz)
        fx, fy = cx - (-1.45) * sa, cy + (-1.45) * ca
        reg_inspect(lm, cid, "landmark", f"Play {label}", em, fx, fy, 2.5, txt, game_type=gtype)

    # 4 More Outer Wing Claw Machines (Wide open spacing!)
    for idx, (mx, my, rz, lbl) in enumerate((
        (-56.0, -22.0, math.radians(110), "West Wing Mega Claw"),
        ( 56.0, -22.0, math.radians(-110),"East Wing Mega Claw"),
        (  0.0, -58.0, math.radians(180), "South Grand Plushie Claw"),
        ( 34.0,  46.0, math.radians(-35), "VIP Starlight Claw"),
    )):
        sty.build_claw_machine(f"Arc_OuterClaw_{idx}", (mx, my, 0.0), pal, col, root, rot_z=rz, scale=1.18)
        add_box_col(lm, mx, my, 0.92, 0.88, rz)
        reg_inspect(lm, f"Arc_OuterClaw_{idx}", "landmark", f"Try {lbl}", "🧸", mx, my, 2.8,
                    f"Rare giant pastel plushies sparkle behind the glass of {lbl}!")

    # Second Popsicle Stand in the South Arcade Lounge (staffed by Mochi Elf Fawn!)
    sty.build_popsicle_stand("Arc_SouthPopsicle", (-36.0, -18.0, 0.0), pal, col, root, rot_z=math.radians(55), scale=1.06)
    reg_popsicle_stand(
        lm, "Arc_SouthPopsicle", -36.0, -18.0, math.radians(55), 1.06,
        attendant_name="Mochi", attendant_species="elf_fawn",
        seat_bl_pos=(-28.5, -21.0), seat_yaw=math.radians(65),
    )

    # 6 More Plush Cozy Gaming Chairs in the Outer Wings (ZERO benches!)
    for idx, (bx, by, rz, ckey) in enumerate((
        (-28.5, -21.0, math.radians(65),  "arcade_cab_red"),
        ( 36.0, -10.0, math.radians(-70), "arcade_cab_blu"),
        (-46.0,  36.0, math.radians(35),  "arcade_cab_pur"),
        ( 46.0,  36.0, math.radians(-35), "arcade_cab_red"),
        (-14.0, -48.0, math.radians(160), "arcade_cab_blu"),
        ( 14.0, -48.0, math.radians(-160),"arcade_cab_pur"),
    )):
        sty.build_cozy_chair(f"Arc_OuterChair_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz, scale=1.08, cushion_key=ckey)
        reg_cozy_chair(lm, f"Arc_OuterChair_{idx}", bx, by, rz, scale=1.08, label="Sit in Cozy Arcade Chair")

    # 4 Grand Outer Star Archways framing the 220m Arcade Hallways!
    for idx, (ax, ay, rz) in enumerate(((-58.0, 0.0, math.radians(90)), (58.0, 0.0, math.radians(-90)), (0.0, 50.0, 0.0), (0.0, -66.0, math.radians(180)))):
        sty.build_star_archway(f"Arc_OuterArch_{idx}", (ax, ay, 0.0), pal, col, root, rot_z=rz, scale=1.24)
        ca, sa = math.cos(rz), math.sin(rz)
        add_box_col(lm, ax - 2.95 * ca, ay - 2.95 * sa, 0.56, 0.56, rz)
        add_box_col(lm, ax + 2.95 * ca, ay + 2.95 * sa, 0.56, 0.56, rz)

    # Second Neon Prize Pavilion in the far North Arena!
    sty.build_arcade_prize_stage("Arc_NorthStage", (0.0, 76.0, 0.0), pal, col, root, rot_z=0.0, scale=1.28)
    add_box_col(lm, 0.0, 76.0, 4.5, 2.9, 0.0)
    reg_inspect(lm, "Arc_NorthStage", "landmark", "Inspect Championship Stage", "🏆", 0.0, 71.0, 4.2,
                "Grand Starlight Championship Stage - glowing star spotlights shine down on the tournament arena!")

    for idx, (lx, ly, rz) in enumerate(((-46.0, -46.0, 0.6), (46.0, -46.0, -0.6), (-52.0, 46.0, 0.3), (52.0, 46.0, -0.3), (-72.0, 0.0, 0.0), (72.0, 0.0, 3.14))):
        sty.build_lantern_post(f"Arc_OuterLan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.34)

    return finalize_world(aid, "Starlight Arcade", col, root, cam_loc=(0.0, -13.5, 4.8), target_z=1.8)


# ==================== 3. MOSSLIGHT FOREST (Pure Deep Woodland - ZERO Coffee!) ====================
def build_mosslight_forest():
    home_lib.clear_scene()
    aid = "PIKU_ENV_MOSSLIGHT_FOREST_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("forest")
    make_handpainted_ground("Forest", "forest", col, root)
    # No walking on the turquoise forest stream (crossable cleanly via the 2 arched wooden bridges!)
    lm["waterZones"].append({"kind": "stream", "baseY": 8.4, "amp": 2.8, "freq": 0.11, "halfWidth": 2.15})

    sty.build_arched_bridge("For_BridgeMain", (0.2, 8.4, 0.0), pal, col, root, rot_z=math.radians(90), scale=1.22)
    reg_bridge(lm, "For_BridgeMain", 0.2, 8.4, math.radians(90), 1.22)

    sty.build_arched_bridge("For_BridgeWest", (-18.2, 5.8, 0.0), pal, col, root, rot_z=math.radians(84), scale=1.18)
    reg_bridge(lm, "For_BridgeWest", -18.2, 5.8, math.radians(84), 1.18)

    for idx, (mx, my, sc, rz, baby, txt) in enumerate((
        (-5.2, 4.4, 1.38, 0.35, True, "Whoa, this giant spotted toadstool feels bouncy and smells like fresh pine needles and rain!"),
        (11.8, 3.6, 1.18, -0.6, True, "Twin red-and-cream forest toadstools! Tiny sparkles of morning dew sit right on their caps."),
        (-13.8, -9.5, 1.30, 1.2, True, "A huge cozy toadstool cluster tucked in the mossy clearing - big enough to shelter from rain!"),
        (14.5, -14.2, 1.15, 2.1, True, "Another storybook mushroom patch! The cream spots look hand-painted."),
        (-6.8, 22.5, 1.32, -0.8, True, "Across the stream! Giant woodland mushrooms thrive on this sunny northern bank."),
    )):
        sty.build_giant_mushroom(f"For_Mush_{idx}", (mx, my, 0.0), pal, col, root, scale=sc, rot_z=rz, with_baby=baby)
        add_circle_col(lm, mx, my, 0.92 * sc)
        reg_inspect(lm, f"For_Mush_{idx}", "mushroom", "Inspect Giant Mushroom", "🍄", mx, my, 3.0, txt)

    for idx, (ox, oy, sc, rz, plq, txt) in enumerate((
        (8.2, 10.6, 1.28, -0.45, True, "A massive ancient Lantern Oak beside the stream! Warm amber lanterns hang from its curving limbs."),
        (-14.5, 14.5, 1.22, 0.8, False, "Towering woodland oak across the west bridge - soft mossy roots grip the meadow."),
        (-12.5, -18.5, 1.24, 1.9, False, "Old Southern Oak with deep warm cinnamon bark and sunlit emerald leaves."),
        (18.5, -9.5, 1.20, -1.3, False, "Sunbeams filter right through the layered canopy of this tall forest oak."),
        (16.5, 22.0, 1.24, 0.4, True, "Northern Ridge Oak - a carved paw marker shows explorers have visited here before!"),
    )):
        sty.build_hero_lantern_oak(f"For_Oak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True, with_plaques=plq)
        add_circle_col(lm, ox, oy, 1.15 * sc)
        reg_inspect(lm, f"For_Oak_{idx}", "tree", "Inspect Lantern Oak", "🌳", ox, oy, 3.5, txt)

    sty.build_paw_cottage("For_RangerCabin", (12.5, 18.8, 0.0), pal, col, root, rot_z=math.radians(-24), scale=1.02, roof_key="roof_coral")
    reg_cottage(lm, "For_RangerCabin", 12.5, 18.8, math.radians(-24), 1.02, "Woodland Ranger Cabin")

    sty.build_picnic_table("For_Picnic1", (6.0, -3.0, 0.0), pal, col, root, rot_z=math.radians(-16), scale=1.06)
    reg_picnic_table(lm, "For_Picnic1", 6.0, -3.0, math.radians(-16), 1.06)

    sty.build_picnic_table("For_Picnic2", (-7.5, -14.2, 0.0), pal, col, root, rot_z=math.radians(22), scale=1.04)
    reg_picnic_table(lm, "For_Picnic2", -7.5, -14.2, math.radians(22), 1.04)

    sty.build_picnic_table("For_PicnicNorth", (-1.8, 17.5, 0.0), pal, col, root, rot_z=math.radians(8), scale=1.05)
    reg_picnic_table(lm, "For_PicnicNorth", -1.8, 17.5, math.radians(8), 1.05)

    sty.build_arrow_signpost("For_Sign1", (5.0, 2.4, 0.0), pal, col, root, rot_z=math.radians(-24))
    add_circle_col(lm, 5.0, 2.4, 0.34)
    reg_inspect(lm, "For_Sign1", "signpost", "Read Forest Signpost", "🪧", 5.0, 2.4, 2.5,
                "Carved woodland arrows: 'Stream Bridge ↑ · Ranger Cabin ↗ · Mushroom Grove ←'.")

    sty.build_arrow_signpost("For_Sign2", (-14.5, 0.2, 0.0), pal, col, root, rot_z=math.radians(32))
    add_circle_col(lm, -14.5, 0.2, 0.34)
    reg_inspect(lm, "For_Sign2", "signpost", "Read West Trail Sign", "🪧", -14.5, 0.2, 2.5,
                "Wooden trail marker: 'West Bridge ↑ · Deep Mushroom Glade ↓'.")

    for idx, (px, py, sc) in enumerate((
        (-7.2, 16.5, 1.38), (-2.4, 24.5, 1.32), (5.8, 25.5, 1.35), (22.0, 18.0, 1.35),
        (-26.5, 8.5, 1.38), (-25.8, -4.5, 1.30), (25.2, 4.8, 1.34), (26.5, -5.5, 1.28),
        (-22.2, -20.0, 1.35), (-3.5, -27.8, 1.38), (9.8, -26.5, 1.32), (24.5, -22.0, 1.35),
    )):
        sty.build_stylized_pine(f"For_Pine_{idx}", (px, py, 0.0), pal, col, root, scale=sc, rot_z=idx * 0.7)
        add_circle_col(lm, px, py, 0.75 * sc)

    for idx, (fx, fy, rz, pn) in enumerate(((-8.2, 6.2, 0.12, 2), (12.2, 6.8, -0.18, 2), (-1.8, -14.5, 0.08, 3))):
        sty.build_split_fence(f"For_Fence_{idx}", (fx, fy, 0.0), pal, col, root, rot_z=rz, panels=pn)
        add_box_col(lm, fx, fy, 0.75 * pn, 0.22, rz)

    for idx, (lx, ly, rz) in enumerate(((-3.0, 5.0, 0.4), (3.8, 5.4, -0.5), (-4.2, -6.6, 1.0), (10.6, -6.8, -0.8), (1.8, 13.8, 0.2))):
        sty.build_lantern_post(f"For_Lan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.32)

    for idx, (rx, ry, sc) in enumerate(((-3.5, 3.2, (1.15, 0.95, 0.78)), (3.4, 4.2, (1.05, 0.90, 0.70)), (-10.8, 2.4, (1.35, 1.10, 0.85)), (12.2, -2.6, (1.25, 1.0, 0.78)), (-8.5, -18.8, (1.35, 1.08, 0.84)))):
        sty.build_stylized_boulder(f"For_Rock_{idx}", (rx, ry, 0.0), pal, col, root, scale=sc, rot_z=idx * 1.2)
        add_circle_col(lm, rx, ry, max(sc[0], sc[1]) * 0.85)

    for idx, (bx, by, sc) in enumerate(((-6.8, 3.8, 1.05), (-2.8, 6.4, 0.95), (3.8, 6.6, 1.0), (9.4, 6.2, 1.12), (-11.6, -4.5, 1.10), (9.6, -6.8, 1.05))):
        sty.build_lush_bush(f"For_Bush_{idx}", (bx, by, 0.0), pal, col, root, scale=sc, with_flowers=True)
        add_circle_col(lm, bx, by, 0.72 * sc)

    sty.build_stepping_stones("For_Steps", [(0.2, 4.4, 0.74, 0.52, 0.1), (0.6, 2.7, 0.64, 0.46, -0.2), (1.3, 1.2, 0.70, 0.48, 0.3), (1.8, -0.4, 0.66, 0.45, -0.1), (2.2, -2.2, 0.72, 0.50, 0.2), (0.2, 12.6, 0.72, 0.52, 0.0)], pal, col, root)

    # ===== 180m OUTER MOSSLIGHT FOREST (2 More Stream Bridges, Giant Mushroom Groves, Deep Ranger Huts, Ancient Oaks & Pine Woods!) =====
    for bname, bx, by, rz in (("For_BridgeEast", 26.5, 8.4 + 2.8 * math.sin(26.5 * 0.11), math.radians(96)), ("For_BridgeFarWest", -48.0, 8.4 + 2.8 * math.sin(-48.0 * 0.11), math.radians(82))):
        sty.build_arched_bridge(bname, (bx, by, 0.0), pal, col, root, rot_z=rz, scale=1.22)
        reg_bridge(lm, bname, bx, by, rz, 1.22)

    for cname, cx, cy, rz, rk, lbl in (
        ("For_HerbHut",   -42.0, -28.0, math.radians(120), "roof_teal",  "Woodland Herbalist Hut"),
        ("For_EastLodge",  46.0,  34.0, math.radians(-35), "roof_coral", "Deep Forest Lookout Cabin"),
        ("For_NorthHut",  -32.0,  52.0, math.radians(24),  "roof_teal",  "Mossy Fern Retreat"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=1.04, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, 1.04, lbl)

    for idx, (mx, my, sc, rz) in enumerate((
        (-36.0, -6.0, 1.48, 0.5), (38.0, -14.0, 1.42, -0.7), (-22.0, -44.0, 1.50, 1.1),
        (26.0, -48.0, 1.38, -1.4), (-48.0, 32.0, 1.44, 0.8), (44.0, 22.0, 1.40, -0.5),
        (8.0, 48.0, 1.52, 0.2), (-54.0, -44.0, 1.36, 1.8), (56.0, -38.0, 1.45, -1.0),
    )):
        sty.build_giant_mushroom(f"For_DeepMush_{idx}", (mx, my, 0.0), pal, col, root, scale=sc, rot_z=rz, with_baby=True)
        add_circle_col(lm, mx, my, 0.94 * sc)
        reg_inspect(lm, f"For_DeepMush_{idx}", "mushroom", "Inspect Giant Woodland Mushroom", "🍄", mx, my, 3.2,
                    "A towering hand-painted toadstool glowing softly with woodland spore dust!")

    for idx, (px, py, rz) in enumerate(((-30.0, -20.0, 0.35), (34.0, -24.0, -0.25), (14.0, 36.0, 0.12), (-16.0, -52.0, -0.18))):
        sty.build_picnic_table(f"For_OuterPic_{idx}", (px, py, 0.0), pal, col, root, rot_z=rz, scale=1.06)
        reg_picnic_table(lm, f"For_OuterPic_{idx}", px, py, rz, 1.06)

    for idx, (ox, oy, sc, rz) in enumerate((
        (-38.0, 24.0, 1.36, 0.4), (36.0, 26.0, 1.32, -0.7), (-46.0, -14.0, 1.35, 1.2),
        (48.0, -6.0, 1.30, -1.1), (-8.0, -48.0, 1.38, 0.6), (42.0, -52.0, 1.32, -0.4),
        (-24.0, 44.0, 1.34, 1.6), (26.0, 52.0, 1.35, -0.9),
    )):
        sty.build_hero_lantern_oak(f"For_DeepOak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True)
        add_circle_col(lm, ox, oy, 1.25 * sc)
        if idx < 4:
            reg_inspect(lm, f"For_DeepOak_{idx}", "tree", "Inspect Ancient Forest Oak", "🌳", ox, oy, 3.6,
                        "Golden lanterns sway from the ancient oak branches deep in Mosslight Forest.")

    for idx, (px, py, sc) in enumerate((
        (-62.0, 28.0, 1.48), (-64.0, -10.0, 1.42), (-58.0, -52.0, 1.45), (-26.0, -66.0, 1.40),
        (16.0, -64.0, 1.45), (56.0, -54.0, 1.42), (64.0, -16.0, 1.48), (62.0, 24.0, 1.44),
        (54.0, 56.0, 1.46), (12.0, 66.0, 1.42), (-38.0, 64.0, 1.48), (-56.0, 46.0, 1.40),
        (36.0, -34.0, 1.36), (-36.0, -36.0, 1.38),
    )):
        sty.build_stylized_pine(f"For_DeepPine_{idx}", (px, py, 0.0), pal, col, root, scale=sc, rot_z=idx * 0.6)
        add_circle_col(lm, px, py, 0.78 * sc)

    sty.build_waterfall_backdrop("For_Waterfall", (-24.0, 74.0, 0.0), pal, col, root, rot_z=math.radians(16), scale=2.15)
    sty.build_waterfall_backdrop("For_Waterfall2", (38.0, 72.0, 0.0), pal, col, root, rot_z=math.radians(-18), scale=1.85)
    add_perimeter_clouds("For", pal, col, root)
    return finalize_world(aid, "Mosslight Forest", col, root, cam_loc=(0.5, -11.8, 4.0), target_z=1.5)


# ==================== 4. TIDEGLASS BEACH (Pure Tropical Beach - ZERO Coffee!) ====================
def build_tideglass_beach():
    home_lib.clear_scene()
    aid = "PIKU_ENV_TIDEGLASS_BEACH_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("beach")
    make_handpainted_ground("Beach", "beach", col, root)
    # No walking into the turquoise ocean (only walkable over water via the wooden Ocean Pier!)
    lm["waterZones"].append({"kind": "ocean", "baseY": 8.0, "amp": 2.6, "freq": 0.09})

    sty.build_ocean_pier("Beach_Pier", (-0.8, 6.8, 0.0), pal, col, root, rot_z=math.radians(4))
    lm["bridges"].append({
        "id": "Beach_Pier_Deck",
        "pos": bl_to_three(-0.8 - 3.6 * math.sin(math.radians(4)), 6.8 + 3.6 * math.cos(math.radians(4))),
        "dir": [round(-math.sin(math.radians(4)), 4), round(-math.cos(math.radians(4)), 4)],
        "halfLen": 4.0,
        "halfWidth": 1.15,
        "archHeight": 0.76,
        "flatDeck": True,
    })

    for idx, (lx, ly, rz) in enumerate(((-6.2, -1.8, math.radians(-24)), (6.8, -3.6, math.radians(22)), (-15.5, -9.8, math.radians(-12)), (16.8, -11.2, math.radians(18)))):
        sty.build_beach_lounger_set(f"Beach_Lounger_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        reg_lounger_seat(lm, f"Beach_Lounger_{idx}", lx, ly, rz)

    sty.build_sandcastle("Beach_Sandcastle", (2.8, -4.8, 0.0), pal, col, root, scale=1.18)
    add_circle_col(lm, 2.8, -4.8, 0.95)
    reg_inspect(lm, "Beach_Sandcastle", "landmark", "Inspect Sandcastle", "🏰", 2.8, -4.8, 2.7,
                "A four-turret fairytale sandcastle with a tiny fluttering red flag and striped beach ball beside it!")

    sty.build_sandcastle("Beach_Sandcastle2", (-17.2, -1.5, 0.0), pal, col, root, scale=1.08)
    add_circle_col(lm, -17.2, -1.5, 0.90)
    reg_inspect(lm, "Beach_Sandcastle2", "landmark", "Inspect West Sandcastle", "🏰", -17.2, -1.5, 2.7,
                "Someone sculpted a secret royal sandcastle down on the quiet west cove!")

    sty.build_mossy_cliff_gazebo("Beach_CliffGazebo", (16.8, 8.8, 0.0), pal, col, root, rot_z=math.radians(-24), scale=1.22)
    add_box_col(lm, 16.8, 8.8, 4.6, 3.6, math.radians(-24))

    sty.build_paw_cottage("Beach_SurfHouse", (-21.5, -15.5, 0.0), pal, col, root, rot_z=math.radians(135), scale=1.0, roof_key="roof_teal")
    reg_cottage(lm, "Beach_SurfHouse", -21.5, -15.5, math.radians(135), 1.0, "Tideglass Surf Cabin")

    sty.build_picnic_table("Beach_Picnic", (-2.6, -15.5, 0.0), pal, col, root, rot_z=0.12, scale=1.05)
    reg_picnic_table(lm, "Beach_Picnic", -2.6, -15.5, 0.12, 1.05)

    sty.build_park_bench("Beach_BoardwalkBench", (-10.5, 2.5, 0.0), pal, col, root, rot_z=math.radians(200))
    reg_park_bench(lm, "Beach_BoardwalkBench", -10.5, 2.5, math.radians(200), label="Sit on Ocean Bench")

    sty.build_watchtower("Beach_LifeguardTower", (23.5, -2.5, 0.0), pal, col, root, rot_z=math.radians(-35), scale=1.05)
    add_box_col(lm, 23.5, -2.5, 1.45, 1.45, math.radians(-35))
    reg_inspect(lm, "Beach_LifeguardTower", "landmark", "Inspect Lifeguard Tower", "🚩", 23.5, -2.5, 3.5,
                "Tall coastal lookout tower watching over the turquoise cove - red flag waving in the sea breeze!")

    for idx, (px, py, sc, rz, ln) in enumerate((
        (-9.6, 1.8, 1.25, -0.35, 0.95), (10.8, 2.4, 1.18, 2.5, 0.85), (20.6, 5.8, 1.22, 2.8, 0.90),
        (-21.5, -4.5, 1.22, 0.4, 0.85), (21.2, -13.5, 1.20, 2.1, 0.92), (-8.2, -23.5, 1.25, 0.9, 0.80), (7.5, -24.2, 1.18, 1.8, 0.85),
    )):
        sty.build_stylized_palm(f"Beach_Palm_{idx}", (px, py, 0.0), pal, col, root, scale=sc, rot_z=rz, lean=ln)
        add_circle_col(lm, px, py, 0.50)
        if idx < 3:
            reg_inspect(lm, f"Beach_Palm_{idx}", "tree", "Inspect Coconut Palm", "🌴", px, py, 3.0,
                        "Tall swaying tropical palm! Three chunky coconuts are nestled snugly under the sunlit fronds.")

    for idx, (rx, ry, sc) in enumerate(((11.2, 5.8, (1.65, 1.35, 1.15)), (13.5, 1.2, (1.45, 1.15, 0.95)), (-11.8, 6.5, (1.55, 1.25, 1.05)), (-20.2, -12.5, (1.45, 1.2, 0.92)))):
        sty.build_stylized_boulder(f"Beach_Rock_{idx}", (rx, ry, 0.0), pal, col, root, scale=sc, rot_z=idx * 0.9)
        add_circle_col(lm, rx, ry, max(sc[0], sc[1]) * 0.88)

    sty.build_arrow_signpost("Beach_Sign", (-5.2, 3.2, 0.0), pal, col, root, rot_z=0.35)
    add_circle_col(lm, -5.2, 3.2, 0.34)
    reg_inspect(lm, "Beach_Sign", "signpost", "Read Beach Signpost", "🪧", -5.2, 3.2, 2.5,
                "Driftwood trail arrows: 'Ocean Pier ↑ · West Cove Sandcastle ← · Lifeguard Tower →'.")

    # ===== 180m OUTER TIDEGLASS BEACH (Second Ocean Pier, Cabana Bays, Sandcastle Village, Palm Groves & Surf Houses!) =====
    sty.build_ocean_pier("Beach_PierEast", (36.0, 6.2, 0.0), pal, col, root, rot_z=math.radians(-6))
    lm["bridges"].append({
        "id": "Beach_PierEast_Deck",
        "pos": bl_to_three(36.0 - 3.6 * math.sin(math.radians(-6)), 6.2 + 3.6 * math.cos(math.radians(-6))),
        "dir": [round(-math.sin(math.radians(-6)), 4), round(-math.cos(math.radians(-6)), 4)],
        "halfLen": 4.0,
        "halfWidth": 1.15,
        "archHeight": 0.76,
        "flatDeck": True,
    })

    for idx, (lx, ly, rz) in enumerate((
        (-34.0, -4.5, math.radians(-18)), (32.0, -6.5, math.radians(16)),
        (-48.0, -14.0, math.radians(-12)), (48.0, -14.0, math.radians(14)),
        (-22.0, -36.0, math.radians(-22)), (22.0, -36.0, math.radians(20)),
    )):
        sty.build_beach_lounger_set(f"Beach_OuterLounger_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        reg_lounger_seat(lm, f"Beach_OuterLounger_{idx}", lx, ly, rz)

    for idx, (sx, sy, sc, lbl) in enumerate((
        (26.5, -2.5, 1.24, "East Pier Sandcastle"), (-38.0, -10.0, 1.18, "Sunset Cove Sandcastle"),
        ( 12.0, -32.0, 1.28, "Grand Dune Fortress"), (-12.0, -42.0, 1.15, "Starfish Sandcastle"),
        ( 46.0, -28.0, 1.22, "Coral Bay Sandcastle"), (-48.0, -32.0, 1.20, "Tidepool Sandcastle"),
    )):
        sty.build_sandcastle(f"Beach_OuterCastle_{idx}", (sx, sy, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, sx, sy, 0.95 * sc)
        reg_inspect(lm, f"Beach_OuterCastle_{idx}", "landmark", f"Inspect {lbl}", "🏰", sx, sy, 2.8,
                    f"{lbl} sparkles in the warm golden sand with seashells pressed into its towers!")

    for cname, cx, cy, rz, rk, lbl in (
        ("Beach_EastVilla",  44.0, -38.0, math.radians(-135), "roof_coral", "Seashell Beach Villa"),
        ("Beach_SouthHut",    0.0, -52.0, math.radians(180),  "roof_teal",  "Boardwalk Surf Shack"),
        ("Beach_WestVilla", -46.0, -42.0, math.radians(138),  "roof_coral", "Coral Cove Boathouse"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=1.04, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, 1.04, lbl)

    sty.build_mossy_cliff_gazebo("Beach_WestGazebo", (-54.0, 4.0, 0.0), pal, col, root, rot_z=math.radians(22), scale=1.28)
    add_box_col(lm, -54.0, 4.0, 4.8, 3.8, math.radians(22))

    sty.build_watchtower("Beach_WestTower", (-38.0, -20.0, 0.0), pal, col, root, rot_z=math.radians(28), scale=1.08)
    add_box_col(lm, -38.0, -20.0, 1.48, 1.48, math.radians(28))
    reg_inspect(lm, "Beach_WestTower", "landmark", "Inspect West Lifeguard Tower", "🚩", -38.0, -20.0, 3.6,
                "West Cove's tall driftwood lookout watches over the turquoise bay!")

    for idx, (px, py, rz) in enumerate(((24.0, -22.0, -0.2), (-28.0, -24.0, 0.25), (0.0, -34.0, 0.0))):
        sty.build_picnic_table(f"Beach_OuterPic_{idx}", (px, py, 0.0), pal, col, root, rot_z=rz, scale=1.05)
        reg_picnic_table(lm, f"Beach_OuterPic_{idx}", px, py, rz, 1.05)

    for idx, (px, py, sc, rz, ln) in enumerate((
        (-32.0, 0.5, 1.28, -0.3, 0.9), (28.0, 2.0, 1.24, 2.4, 0.85), (-46.0, -22.0, 1.30, 0.5, 0.9),
        (52.0, -4.0, 1.26, 2.7, 0.92), (-18.0, -48.0, 1.28, 1.0, 0.82), (18.0, -48.0, 1.25, 1.8, 0.86),
        (-60.0, -26.0, 1.32, 0.2, 0.95), (60.0, -24.0, 1.30, 2.2, 0.90), (0.0, -64.0, 1.28, 1.4, 0.80),
        (-36.0, -58.0, 1.26, 0.7, 0.85), (36.0, -58.0, 1.28, 2.1, 0.88), (-56.0, -52.0, 1.30, 0.9, 0.90),
    )):
        sty.build_stylized_palm(f"Beach_OuterPalm_{idx}", (px, py, 0.0), pal, col, root, scale=sc, rot_z=rz, lean=ln)
        add_circle_col(lm, px, py, 0.52)

    add_perimeter_clouds("Beach", pal, col, root)
    return finalize_world(aid, "Tideglass Beach", col, root, cam_loc=(-0.8, -12.5, 4.0), target_z=1.5)


# ==================== 5. LANTERN PLAZA (Grand Cobblestone Town Square - Central Fountain, ZERO Coffee!) ====================
def build_lantern_plaza():
    home_lib.clear_scene()
    aid = "PIKU_ENV_LANTERN_PLAZA_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("city")
    make_handpainted_ground("Plaza", "plaza", col, root)

    # GRAND CENTRAL RUNNING STONE FOUNTAIN (landmark centerpiece of Lantern Plaza!)
    sty.build_stone_fountain("Plz_Fountain", (0.0, 8.0, 0.0), pal, col, root, scale=1.22)
    reg_running_fountain(lm, "Plz_Fountain", 0.0, 8.0, 1.22, "Make a Wish at Plaza Fountain",
                         "Sparkling turquoise water arcs gracefully down Lantern Plaza's central stone fountain - toss a coin and make a wish!")

    # Storybook Townhouses & Shops ringing the cobblestone square (Locked Doors!)
    for cname, cx, cy, rz, sc, rk, label in (
        ("Plz_TownHall",   0.0,  19.5, 0.0,               1.18, "roof_coral", "Lantern Town Hall"),
        ("Plz_Bookshop", -15.5,   9.5, math.radians(48),  1.06, "roof_teal",  "Cobblestone Bookshop"),
        ("Plz_Inn",       15.5,   9.5, math.radians(-48), 1.06, "roof_coral", "Golden Lantern Inn"),
        ("Plz_HouseSW",  -19.5, -13.5, math.radians(130), 1.02, "roof_coral", "West Terrace Home"),
        ("Plz_HouseSE",   19.5, -13.5, math.radians(-130),1.02, "roof_teal",  "East Terrace Home"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=sc, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, sc, label)

    sty.build_watchtower("Plz_ClockTower", (11.5, 19.8, 0.0), pal, col, root, rot_z=math.radians(-18), scale=1.16)
    add_box_col(lm, 11.5, 19.8, 1.55, 1.55, math.radians(-18))
    reg_inspect(lm, "Plz_ClockTower", "landmark", "Inspect Bell Tower", "🚩", 11.5, 19.8, 3.8,
                "Lantern Plaza's tall timber bell tower chimes warmly across the square.")

    # 6 Plaza Wooden Benches ringing the fountain & square (All Sit-able!)
    for idx, (bx, by, rz) in enumerate((
        (-6.2, 6.5, math.radians(-90)), (6.2, 6.5, math.radians(90)),
        (-5.2, -3.5, math.radians(-145)), (5.2, -3.5, math.radians(145)),
        (-8.8, -12.5, math.radians(160)), (8.8, -12.5, math.radians(-160)),
    )):
        sty.build_park_bench(f"Plz_Bench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Plz_Bench_{idx}", bx, by, rz, label="Sit on Plaza Bench")

    for idx, (ox, oy, sc, rz) in enumerate(((-12.5, 18.5, 1.24, 0.5), (21.5, -1.5, 1.18, -0.9), (-21.5, -1.5, 1.18, 1.2), (0.0, -23.5, 1.22, 0.2))):
        sty.build_hero_lantern_oak(f"Plz_Oak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True, with_plaques=(idx == 0))
        add_circle_col(lm, ox, oy, 1.18 * sc)
        reg_inspect(lm, f"Plz_Oak_{idx}", "tree", "Inspect Plaza Lantern Oak", "🌳", ox, oy, 3.5,
                    "A grand town-square Lantern Oak strung with warm glowing amber lanterns!")

    for idx, (lx, ly, rz) in enumerate(((-5.2, 12.2, 0.4), (5.2, 12.2, -0.4), (-9.2, 1.2, 1.2), (9.2, 1.2, -1.2), (-4.5, -9.2, 0.5), (4.5, -9.2, -0.5))):
        sty.build_lantern_post(f"Plz_Lan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.32)

    sty.build_arrow_signpost("Plz_Sign", (0.0, -7.8, 0.0), pal, col, root, rot_z=0.0)
    add_circle_col(lm, 0.0, -7.8, 0.34)
    reg_inspect(lm, "Plz_Sign", "signpost", "Read Plaza Directory", "🪧", 0.0, -7.8, 2.5,
                "Town Directory: 'Central Fountain & Town Hall ↑ · Bookshop ← · Lantern Inn →'.")

    # ===== 180m OUTER LANTERN PLAZA AVENUES (Grand Townhouses, Outer Fountain, Bell Tower, Benches & Boulevard Oaks!) =====
    for cname, cx, cy, rz, sc, rk, lbl in (
        ("Plz_Library",     -36.0,  26.0, math.radians(38),   1.12, "roof_teal",  "Starlight Public Library"),
        ("Plz_Museum",       36.0,  26.0, math.radians(-38),  1.12, "roof_coral", "Curiosity Town Museum"),
        ("Plz_ArtStudio",   -44.0,  -4.0, math.radians(88),   1.06, "roof_coral", "Lantern Art Studio"),
        ("Plz_MusicHall",    44.0,  -4.0, math.radians(-88),  1.06, "roof_teal",  "Evening Music Conservatory"),
        ("Plz_SouthHall",     0.0, -44.0, math.radians(180),  1.16, "roof_coral", "South Gate Guildhouse"),
        ("Plz_VillaNW",     -34.0, -34.0, math.radians(135),  1.04, "roof_teal",  "Cobblestone Corner Home"),
        ("Plz_VillaNE",      34.0, -34.0, math.radians(-135), 1.04, "roof_coral", "Lantern Terrace Home"),
        ("Plz_NorthManor",  -20.0,  52.0, math.radians(15),   1.08, "roof_coral", "North Square Manor"),
        ("Plz_NorthShop",    20.0,  52.0, math.radians(-15),  1.08, "roof_teal",  "Clockmaker Workshop"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=sc, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, sc, lbl)

    sty.build_stone_fountain("Plz_SouthFountain", (0.0, -34.0, 0.0), pal, col, root, scale=1.02)
    reg_running_fountain(lm, "Plz_SouthFountain", 0.0, -34.0, 1.02, "Make a Wish at South Fountain",
                         "A charming twilight running fountain glittering along South Lantern Avenue!")

    sty.build_watchtower("Plz_WestTower", (-46.0, 44.0, 0.0), pal, col, root, rot_z=math.radians(24), scale=1.18)
    add_box_col(lm, -46.0, 44.0, 1.58, 1.58, math.radians(24))
    reg_inspect(lm, "Plz_WestTower", "landmark", "Inspect West Watchtower", "🚩", -46.0, 44.0, 3.8,
                "A lantern-lit lookout tower guarding the cobblestone boulevard.")

    for idx, (bx, by, rz) in enumerate((
        (-28.0, 8.0, math.radians(90)), (28.0, 8.0, math.radians(-90)),
        (-24.0, -22.0, math.radians(135)), (24.0, -22.0, math.radians(-135)),
        (-10.0, 36.0, 0.0), (10.0, 36.0, 0.0),
    )):
        sty.build_park_bench(f"Plz_OuterBench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Plz_OuterBench_{idx}", bx, by, rz, label="Sit on Avenue Bench")

    for idx, (ox, oy, sc, rz) in enumerate((
        (-52.0, 20.0, 1.28, 0.5), (52.0, 20.0, 1.28, -0.5), (-52.0, -26.0, 1.26, 1.1),
        (52.0, -26.0, 1.26, -1.1), (-28.0, -56.0, 1.30, 0.8), (28.0, -56.0, 1.30, -0.8),
        (0.0, 62.0, 1.34, 0.2), (-58.0, 52.0, 1.28, 0.6), (58.0, 52.0, 1.28, -0.6),
    )):
        sty.build_hero_lantern_oak(f"Plz_OuterOak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True)
        add_circle_col(lm, ox, oy, 1.22 * sc)

    for idx, (lx, ly, rz) in enumerate(((-22.0, 22.0, 0.4), (22.0, 22.0, -0.4), (-22.0, -28.0, 1.0), (22.0, -28.0, -1.0), (-36.0, 0.0, 0.0), (36.0, 0.0, 3.14), (0.0, 36.0, 0.0), (0.0, -36.0, 3.14))):
        sty.build_lantern_post(f"Plz_OuterLan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.34)

    add_perimeter_clouds("Plaza", pal, col, root)
    return finalize_world(aid, "Lantern Plaza", col, root, cam_loc=(0.0, -14.5, 4.8), target_z=1.8)


# ==================== 6. SUNBEAM PARK (Playground, Slide, Swings, Pond Bridge - ZERO Coffee!) ====================
def build_sunbeam_park():
    home_lib.clear_scene()
    aid = "PIKU_ENV_SUNBEAM_PARK_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("park")
    make_handpainted_ground("Park", "park", col, root)
    # No walking on Sunbeam Park's sparkling oval pond (crossable cleanly via the arched Pond Bridge!)
    lm["waterZones"].append({"kind": "oval_pond", "cx": 8.2, "cz": -8.0, "rx": 5.65, "rz": 4.25})

    sty.build_arched_bridge("Park_Bridge", (8.2, 8.0, 0.0), pal, col, root, rot_z=math.radians(38), scale=1.22)
    reg_bridge(lm, "Park_Bridge", 8.2, 8.0, math.radians(38), 1.22)

    # PLAYGROUND CENTERPIECE: Wooden Slide + Swing Set!
    sty.build_wooden_slide("Park_Slide", (-6.2, 6.2, 0.0), pal, col, root, rot_z=math.radians(24), scale=1.18)
    add_box_col(lm, -6.2, 6.2, 1.15, 2.45, math.radians(24))
    reg_inspect(lm, "Park_Slide", "landmark", "Check Wooden Slide", "🛝", -6.2, 6.2, 3.2,
                "Wheee!! A chunky hand-painted wooden playground slide with a red tiled tower roof!")

    sty.build_swing_set("Park_Swings", (-13.5, 2.5, 0.0), pal, col, root, rot_z=math.radians(38), scale=1.15)
    add_box_col(lm, -13.5, 2.5, 2.45, 0.95, math.radians(38))
    reg_inspect(lm, "Park_Swings", "landmark", "Try Park Swings", "🎠", -13.5, 2.5, 3.4,
                "Two sturdy wooden park swings swaying gently in the sunlit meadow breeze!")

    sty.build_paw_cottage("Park_Pavilion", (-10.5, 16.5, 0.0), pal, col, root, rot_z=math.radians(25), scale=1.02, roof_key="roof_coral")
    reg_cottage(lm, "Park_Pavilion", -10.5, 16.5, math.radians(25), 1.02, "Sunbeam Park Lodge")

    sty.build_picnic_table("Park_Pic1", (-5.5, -5.2, 0.0), pal, col, root, rot_z=math.radians(18), scale=1.06)
    reg_picnic_table(lm, "Park_Pic1", -5.5, -5.2, math.radians(18), 1.06)

    sty.build_picnic_table("Park_Pic2", (7.8, -7.2, 0.0), pal, col, root, rot_z=math.radians(-22), scale=1.06)
    reg_picnic_table(lm, "Park_Pic2", 7.8, -7.2, math.radians(-22), 1.06)

    for idx, (bx, by, rz) in enumerate(((2.5, 2.2, math.radians(-140)), (-1.5, -13.5, math.radians(180)), (15.5, -1.5, math.radians(80)))):
        sty.build_park_bench(f"Park_Bench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Park_Bench_{idx}", bx, by, rz, label="Sit on Park Bench")

    for idx, (ox, oy, sc, rz) in enumerate(((-16.2, -8.5, 1.24, 0.3), (18.4, 3.8, 1.22, -0.8), (1.2, 18.5, 1.24, 1.4), (-10.6, -18.4, 1.20, 2.2), (16.5, -19.5, 1.22, -0.5))):
        sty.build_hero_lantern_oak(f"Park_Oak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True, with_plaques=(idx == 0))
        add_circle_col(lm, ox, oy, 1.15 * sc)
        if idx < 3:
            reg_inspect(lm, f"Park_Oak_{idx}", "tree", "Inspect Park Oak", "🌳", ox, oy, 3.5,
                        "Big shady meadow oak rustling warmly in the afternoon sun.")

    for idx, (px, py, sc) in enumerate(((-25.5, 16.5, 1.35), (26.5, 16.2, 1.38), (-26.2, -9.5, 1.30), (26.0, -9.8, 1.32), (10.2, -28.2, 1.3), (-8.2, -28.8, 1.35))):
        sty.build_stylized_pine(f"Park_Pine_{idx}", (px, py, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, px, py, 0.72 * sc)

    sty.build_arrow_signpost("Park_Sign", (-1.8, 3.8, 0.0), pal, col, root, rot_z=0.15)
    add_circle_col(lm, -1.8, 3.8, 0.34)
    reg_inspect(lm, "Park_Sign", "signpost", "Read Park Signpost", "🪧", -1.8, 3.8, 2.5,
                "Park guide: 'Playground Slide & Swings ← · Duck Pond Bridge → · Picnic Lawn ↓'.")

    # Sunbeam Park Rose Garden Running Fountain!
    sty.build_stone_fountain("Park_Fountain", (-24.0, -18.0, 0.0), pal, col, root, scale=1.08)
    reg_running_fountain(lm, "Park_Fountain", -24.0, -18.0, 1.08, "Make a Wish at Meadow Fountain",
                         "Sparkling water dances in the afternoon sunlight at Sunbeam Park's garden fountain!")

    # ===== 220m SPACIOUS OUTER SUNBEAM PARK =====
    for sname, sx, sy, rz in (("Park_EastSlide", 34.0, -14.0, math.radians(-35)), ("Park_NorthSlide", -24.0, 42.0, math.radians(18))):
        sty.build_wooden_slide(sname, (sx, sy, 0.0), pal, col, root, rot_z=rz, scale=1.18)
        add_box_col(lm, sx, sy, 1.15, 2.05, rz)
        reg_inspect(lm, sname, "landmark", "Ride Park Slide", "🛝", sx, sy, 3.2,
                    "Wheee!! Climb up the sunny wooden ladder and whoosh right down the meadow slide!")

    for sname, sx, sy, rz in (("Park_SouthSwings", 18.0, -36.0, math.radians(-145)), ("Park_WestSwings", -42.0, -16.0, math.radians(65))):
        sty.build_swing_set(sname, (sx, sy, 0.0), pal, col, root, rot_z=rz, scale=1.15)
        add_box_col(lm, sx, sy, 2.45, 0.95, rz)
        reg_inspect(lm, sname, "landmark", "Ride Park Swings", "🎠", sx, sy, 3.4,
                    "Pump your paws and swing high up toward the fluffy meadow clouds!")

    for cname, cx, cy, rz, rk, lbl in (
        ("Park_EastLodge",  42.0,  28.0, math.radians(-42),  "roof_teal",  "Meadow Greenhouse Lodge"),
        ("Park_SouthLodge",-34.0, -42.0, math.radians(138),  "roof_coral", "Sunbeam Picnic Pavilion"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=1.04, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, 1.04, lbl)

    for idx, (px, py, rz) in enumerate((
        (-28.0, 18.0, 0.2), (28.0, 20.0, -0.3), (-18.0, -34.0, 0.15),
        (36.0, -34.0, -0.25), (0.0, 48.0, 0.0), (0.0, -48.0, 0.1),
    )):
        sty.build_picnic_table(f"Park_OuterPic_{idx}", (px, py, 0.0), pal, col, root, rot_z=rz, scale=1.06)
        reg_picnic_table(lm, f"Park_OuterPic_{idx}", px, py, rz, 1.06)

    for idx, (bx, by, rz) in enumerate((
        (-34.0, 0.0, math.radians(90)), (34.0, 0.0, math.radians(-90)),
        (-16.0, 32.0, math.radians(15)), (16.0, 32.0, math.radians(-15)),
        (-24.0, -20.0, math.radians(140)), (24.0, -20.0, math.radians(-140)), (0.0, -30.0, math.radians(180)),
    )):
        sty.build_park_bench(f"Park_OuterBench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Park_OuterBench_{idx}", bx, by, rz, label="Sit on Meadow Bench")

    for idx, (mx, my, sc) in enumerate(((-48.0, 26.0, 1.35), (48.0, -24.0, 1.32), (-10.0, 56.0, 1.38), (34.0, -52.0, 1.30))):
        sty.build_giant_mushroom(f"Park_Mush_{idx}", (mx, my, 0.0), pal, col, root, scale=sc, rot_z=idx * 0.9, with_baby=True)
        add_circle_col(lm, mx, my, 0.90 * sc)
        reg_inspect(lm, f"Park_Mush_{idx}", "mushroom", "Inspect Meadow Toadstool", "🍄", mx, my, 3.0,
                    "A cheerful red-spotted toadstool sprouting beside the sunlit park trail!")

    for idx, (ox, oy, sc, rz) in enumerate((
        (-48.0, 6.0, 1.34, 0.4), (50.0, 8.0, 1.32, -0.6), (-42.0, -34.0, 1.30, 1.2),
        (46.0, -40.0, 1.34, -1.1), (-16.0, -58.0, 1.32, 0.8), (18.0, -58.0, 1.30, -0.7),
        (-36.0, 52.0, 1.36, 0.3), (36.0, 52.0, 1.32, -0.5),
    )):
        sty.build_hero_lantern_oak(f"Park_OuterOak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True)
        add_circle_col(lm, ox, oy, 1.20 * sc)

    for idx, (px, py, sc) in enumerate((
        (-64.0, 22.0, 1.44), (64.0, 22.0, 1.44), (-64.0, -22.0, 1.42), (64.0, -22.0, 1.42),
        (-48.0, -60.0, 1.40), (48.0, -60.0, 1.40), (-56.0, 58.0, 1.45), (56.0, 58.0, 1.45),
    )):
        sty.build_stylized_pine(f"Park_OuterPine_{idx}", (px, py, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, px, py, 0.78 * sc)

    sty.build_waterfall_backdrop("Park_Waterfall", (28.0, 74.0, 0.0), pal, col, root, rot_z=math.radians(-20), scale=2.15)
    add_perimeter_clouds("Park", pal, col, root)
    return finalize_world(aid, "Sunbeam Park", col, root, cam_loc=(-0.5, -13.5, 4.5), target_z=1.6)


# ==================== 7. BRAMBLE MARKET (220m Spacious Marketplace - Running Fountain + 14 Stalls + 8 LIVE Shopkeepers + 6 Shops!) ====================
def build_bramble_market():
    home_lib.clear_scene()
    aid = "PIKU_ENV_BRAMBLE_MARKET_V01"
    col, root = home_lib.create_asset_root(aid)
    pal = sty.make_palette()
    lm = init_dest_landmarks("marketplace")
    make_handpainted_ground("Market", "market", col, root)

    # Grand Historic Running Fountain right in the heart of Bramble Market Square!
    sty.build_stone_fountain("Mkt_CentralFountain", (0.0, 12.0, 0.0), pal, col, root, scale=1.12)
    reg_running_fountain(lm, "Mkt_CentralFountain", 0.0, 12.0, 1.12, "Make a Wish at Market Fountain",
                         "Merchants and travelers toss lucky coins into Bramble Market's running cobblestone fountain!")

    # 6 Storybook Market Shops & Guild Buildings generously spaced along the outer cobblestone avenues!
    for cname, cx, cy, rz, sc, rk, lbl in (
        ("Mkt_GuildHall",    -20.0,  30.0, math.radians(16),   1.14, "roof_coral", "Bramble Guild Hall"),
        ("Mkt_Storehouse",    40.0, -32.0, math.radians(-130), 1.08, "roof_teal",  "Merchant Storehouse"),
        ("Mkt_TailorShop",   -46.0,  22.0, math.radians(48),   1.08, "roof_teal",  "Stitch & Ribbon Tailor"),
        ("Mkt_BakeryHouse",   46.0,  24.0, math.radians(-46),  1.10, "roof_coral", "Golden Crust Bakery"),
        ("Mkt_CurioShop",    -44.0, -36.0, math.radians(132),  1.08, "roof_coral", "Starlight Curio Boutique"),
        ("Mkt_NorthHall",     12.0,  62.0, math.radians(-8),   1.16, "roof_teal",  "Grand Harvest Exchange"),
    ):
        sty.build_paw_cottage(cname, (cx, cy, 0.0), pal, col, root, rot_z=rz, scale=sc, roof_key=rk)
        reg_cottage(lm, cname, cx, cy, rz, sc, lbl)

    # 14 SPACIOUS ARTISAN MARKET STALLS (>= 10m walking aisles between stalls!) - 8 STAFFED BY LIVE 3D SHOPKEEPER PETS!
    stalls = [
        ("Mkt_Fruit",     10.5,  16.5, math.radians(-22), "awning_red",   "fruit",    "Visit Orchard Fruit Stall",  "🍎", "Clover: \"Fresh crisp apples & golden pears picked at sunrise! Take a bite~\"",      "Clover", "easter_bunny",    "Orchard Fruit"),
        ("Mkt_Flowers",   18.5,   4.0, math.radians(-72), "awning_teal",  "flowers",  "Visit Valley Flower Stall",  "💐", "Mochi: \"Hand-tied valley bouquets & blooming terracotta pots! Smell these~\"",       "Mochi",  "elf_fawn",        "Valley Blooms"),
        ("Mkt_Bakery",   -18.5,   4.0, math.radians( 72), "awning_amber", "bakery",   "Visit Warm Bakery Stall",    "🥐", "Pip: \"Warm flaky croissants & honey buns fresh out of the stone oven!\"",           "Pip",    "honey_panda",     "Warm Bakery"),
        ("Mkt_Trinkets",  14.5, -13.5, math.radians(-132),"awning_teal",  "trinkets", "Visit Starlight Trinkets",   "🧪", "Luna: \"Glowing elixir bottles, lucky charms & sparkling curiosities!\"",            "Luna",   "galaxy_cat",      "Starlight Trinkets"),
        ("Mkt_Berries",  -14.5, -13.5, math.radians( 132),"awning_red",   "fruit",    "Visit Woodland Berry Stand", "🍓", "Maple: \"Sweet woodland berries & honey-glazed orchard treats!\"",                   "Maple",  "moss_bear",       "Berry Stand"),
        ("Mkt_Herbs",      0.0, -24.5, math.radians( 180),"awning_amber", "flowers",  "Visit Herb & Tea Stall",     "🌿", "Breezy: \"Soothing lavender bunches & starry chamomile blends!\"",                   "Breezy", "cloud_pup",       "Herb & Tea"),
        # Outer Market Avenues (Spaciously arranged with wide promenades!)
        ("Mkt_Gems",      34.0,  14.0, math.radians(-38), "awning_teal",  "trinkets", "Visit Crystal Gem Stall",    "💎", "Pebble: \"Rare crystal shards and polished river gems from across PIKU!\"",          "Pebble", "ocean_otter",     "Crystal Gems"),
        ("Mkt_Pies",     -34.0,  14.0, math.radians( 38), "awning_red",   "bakery",   "Visit Sweet Pie Stall",      "🥧", "Frost: \"Warm berry tarts and spiced apple pies cooling on oak trays!\"",            "Frost",  "diamond_fox",     "Sweet Pies"),
        ("Mkt_Citrus",    36.0,  -8.0, math.radians(-92), "awning_amber", "fruit",    "Browse Citrus Basket Stall", "🍊", "Sun-ripened oranges, lemons, and sweet peaches stacked in tidy timber crates!",      None,     None,              "Citrus Stand"),
        ("Mkt_Bouquet",  -36.0,  -8.0, math.radians( 92), "awning_teal",  "flowers",  "Browse Ribbon & Bloom Stall","🌸", "Pastel blossoms and gift ribbons arranged for special companion surprises!",         None,     None,              "Ribbon Blooms"),
        ("Mkt_Loaves",    20.0, -44.0, math.radians(-155),"awning_red",   "bakery",   "Browse Pretzel & Loaf Stall","🥨", "Twisted golden pretzels and warm hearth bread wrapped in gingham cloth!",            None,     None,              "Hearth Loaves"),
        ("Mkt_Potions",  -20.0, -44.0, math.radians( 155),"awning_teal",  "trinkets", "Browse Potion & Charm Stall","✨", "Twinkling star-glass bottles and brass compasses lined across the shelf!",           None,     None,              "Potion Stall"),
        ("Mkt_NorthFru", -16.0,  46.0, math.radians( 22), "awning_amber", "fruit",    "Browse North Harvest Stall", "🍇", "Plump vineyard grapes and sweet golden honeydews from the north ridge!",             None,     None,              "North Harvest"),
        ("Mkt_NorthCur",  22.0,  46.0, math.radians(-22), "awning_red",   "trinkets", "Browse Lantern Craft Stall", "🏮", "Handcrafted brass trail lanterns and painted ceramic keepsakes!",                    None,     None,              "Lantern Craft"),
    ]
    for sid, sx, sy, rz, awk, goods, lbl, em, txt, kname, ksp, slbl in stalls:
        sty.build_artisan_stall(sid, (sx, sy, 0.0), pal, col, root, rot_z=rz, scale=1.04, awning_key=awk, goods=goods)
        reg_market_stall(lm, sid, sx, sy, rz, 1.04, lbl, em, txt, keeper_name=kname, keeper_species=ksp, shop_label=slbl)

    # Market benches & communal resting tables across the 180m marketplace
    for idx, (bx, by, rz) in enumerate((
        (-4.8, 3.8, math.radians(35)), (4.8, 3.8, math.radians(-35)),
        (-20.0, -18.0, math.radians(125)), (20.0, -18.0, math.radians(-125)),
        (0.0, 26.0, 0.0), (-36.0, -2.0, math.radians(90)), (36.0, -2.0, math.radians(-90)),
    )):
        sty.build_park_bench(f"Mkt_Bench_{idx}", (bx, by, 0.0), pal, col, root, rot_z=rz)
        reg_park_bench(lm, f"Mkt_Bench_{idx}", bx, by, rz, label="Sit on Market Bench")

    for idx, (px, py, rz) in enumerate(((0.0, -11.2, 0.0), (-18.0, 24.0, 0.2), (18.0, -40.0, -0.2), (-22.0, -40.0, 0.25))):
        sty.build_picnic_table(f"Mkt_Picnic_{idx}", (px, py, 0.0), pal, col, root, rot_z=rz, scale=1.04)
        reg_picnic_table(lm, f"Mkt_Picnic_{idx}", px, py, rz, 1.04)

    for idx, (ox, oy, sc, rz) in enumerate((
        (16.5, 13.8, 1.26, -0.6), (-46.0, 24.0, 1.30, 0.5), (46.0, 24.0, 1.28, -0.5),
        (-48.0, -24.0, 1.32, 1.1), (48.0, -24.0, 1.30, -1.1), (0.0, -54.0, 1.34, 0.2), (-28.0, 52.0, 1.28, 0.7), (32.0, 52.0, 1.28, -0.7),
    )):
        sty.build_hero_lantern_oak(f"Mkt_Oak_{idx}", (ox, oy, 0.0), pal, col, root, scale=sc, rot_z=rz, with_lanterns=True, with_plaques=(idx == 0))
        add_circle_col(lm, ox, oy, 1.25 * sc)
        if idx == 0:
            reg_inspect(lm, f"Mkt_Oak_{idx}", "tree", "Inspect Market Oak", "🌳", ox, oy, 3.6,
                        "The old Market Oak shades the busy artisan square with glowing lanterns overhead.")

    for idx, (bx, by) in enumerate((
        (-9.8, 6.5), (-10.4, 5.8), (9.4, 7.0), (10.0, 6.2), (-6.2, -11.5), (6.2, -11.5),
        (-22.0, 4.0), (22.0, 4.0), (-20.0, -28.0), (20.0, -28.0), (-8.0, 30.0), (12.0, 30.0),
    )):
        sty.build_wood_barrel(f"Mkt_Barrel_{idx}", (bx, by, 0.0), pal, col, root, scale=0.96)
        add_circle_col(lm, bx, by, 0.44)

    for idx, (lx, ly, rz) in enumerate((
        (-4.6, 8.2, 0.4), (7.8, 5.4, -0.5), (-7.8, -2.8, 0.8), (7.8, -2.8, -0.8),
        (-20.0, 16.0, 0.3), (20.0, 16.0, -0.3), (-20.0, -20.0, 0.9), (20.0, -20.0, -0.9),
        (0.0, 36.0, 0.0), (0.0, -36.0, 3.14),
    )):
        sty.build_lantern_post(f"Mkt_Lan_{idx}", (lx, ly, 0.0), pal, col, root, rot_z=rz)
        add_circle_col(lm, lx, ly, 0.32)

    sty.build_arrow_signpost("Mkt_Sign", (-4.8, -2.2, 0.0), pal, col, root, rot_z=0.3)
    add_circle_col(lm, -4.8, -2.2, 0.34)
    reg_inspect(lm, "Mkt_Sign", "signpost", "Read Market Guide", "🪧", -4.8, -2.2, 2.5,
                "Bramble Market: 'Fruit & Pies ↑ · Flowers & Gems → · Bakery & Tailor ← · Trinkets & Herbs ↓'.")

    for idx, (px, py, sc) in enumerate((
        (-56.0, 34.0, 1.42), (56.0, 34.0, 1.42), (-58.0, -34.0, 1.40), (58.0, -34.0, 1.40),
        (-34.0, -60.0, 1.40), (34.0, -60.0, 1.40), (-42.0, 62.0, 1.44), (42.0, 62.0, 1.44),
    )):
        sty.build_stylized_pine(f"Mkt_Pine_{idx}", (px, py, 0.0), pal, col, root, scale=sc)
        add_circle_col(lm, px, py, 0.78 * sc)

    add_perimeter_clouds("Market", pal, col, root)
    return finalize_world(aid, "Bramble Market", col, root, cam_loc=(0.0, -14.2, 4.8), target_z=1.7)


def write_landmarks_ts():
    for dest_data in WORLD_LANDMARKS.values():
        for it in dest_data.get("interactables", []):
            it["iconKey"] = infer_icon_key(it)

    ts = """// AUTO-GENERATED by scripts/build_explore_destinations.py - exact Three.js coordinates, water boundaries & solid colliders for all 7 distinct 90m x 90m worlds!
export interface WorldBridgeSpec {
  id: string;
  pos: [number, number];
  dir: [number, number];
  halfLen: number;
  halfWidth: number;
  archHeight: number;
  flatDeck?: boolean;
}

export interface WorldBaristaSpec {
  id: string;
  name: string;
  speciesSlug: string;
  pos: [number, number];
  y: number;
  yaw: number;
  shopLabel: string;
  drinkName: string;
}

export interface WorldInteractableSpec {
  id: string;
  kind: 'seat' | 'coffee_shop' | 'locked_house' | 'mushroom' | 'tree' | 'signpost' | 'landmark';
  iconKey?: string;
  gameType?: 'word_puzzle' | 'memory_match' | 'simon_rhythm' | 'brick_breaker' | 'neon_snake' | 'star_catcher';
  label: string;
  emoji: string;
  pos: [number, number];
  radius: number;
  text: string;
  seatY?: number;
  seatYaw?: number;
  baristaId?: string;
  baristaName?: string;
  drinkName?: string;
  customerYaw?: number;
  seatPos?: [number, number];
}

export type WorldColliderSpec =
  | { kind: 'circle'; cx: number; cz: number; r: number }
  | { kind: 'box'; cx: number; cz: number; hx: number; hz: number; yaw: number };

export type WorldWaterZoneSpec =
  | { kind: 'stream'; baseY: number; amp: number; freq: number; halfWidth: number }
  | { kind: 'ocean'; baseY: number; amp: number; freq: number }
  | { kind: 'oval_pond'; cx: number; cz: number; rx: number; rz: number };

export interface WorldFountainSpec {
  id: string;
  pos: [number, number];
  scale: number;
}

export interface DestinationLandmarks {
  bridges: WorldBridgeSpec[];
  baristas: WorldBaristaSpec[];
  interactables: WorldInteractableSpec[];
  colliders: WorldColliderSpec[];
  waterZones: WorldWaterZoneSpec[];
  fountains: WorldFountainSpec[];
}

export const WORLD_LANDMARKS: Record<string, DestinationLandmarks> = """ + json.dumps(WORLD_LANDMARKS, indent=2) + """;
"""
    with open(LANDMARKS_TS_PATH, "w") as f:
        f.write(ts)
    print(f"Wrote exact landmarks + waterZones + authoritative colliders to {LANDMARKS_TS_PATH}!")


def main():
    global SKIP_UNCHANGED_GLB
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    SKIP_UNCHANGED_GLB = "--arcade-only-glb" in argv

    builders = [
        build_whisker_cafe,
        build_starlight_arcade,
        build_mosslight_forest,
        build_tideglass_beach,
        build_lantern_plaza,
        build_sunbeam_park,
        build_bramble_market,
    ]
    results = []
    for fn in builders:
        res = fn()
        results.append(res)
        print("BUILT DISTINCT 90m WORLD:", res.get("asset_id"), "glb_mb:", round(res.get("runtime_export_bytes", 0) / (1024 * 1024), 2))
    write_landmarks_ts()
    print(f"ALL {len(results)} DISTINCT 90m INTERACTIVE WORLDS COMPLETE!")


if __name__ == "__main__":
    main()
