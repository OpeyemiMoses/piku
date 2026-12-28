"""
Upgrade ALL 12 Unique Species Home Rooms + ALL 12 Beds + ALL 12 Rugs + Bowl & Placeable Furniture
to the unified chunky hand-painted 2.5D storybook cottage texture & timber-beam aesthetic
matching the user's reference art!
Preserves each species' unique color theme & exact choreography coordinates (BED_POS, BOWL_REST_POS, CENTER_POS).
"""
import glob
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import piku_stylized_world_lib as sty

SOURCES_DIR = home_lib.SOURCES_DIR
EXPORTS_DIR = home_lib.EXPORTS_DIR
PREVIEWS_DIR = os.path.join(home_lib.BASE_DIR, "previews", "species_homes_v2")
os.makedirs(PREVIEWS_DIR, exist_ok=True)


def upgrade_material_handpainted(mat, role_hint=""):
    """Turn solid/flat room & furniture materials into lush hand-painted stylized textures with vertex-color AO."""
    if not mat or not mat.use_nodes:
        return mat
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        return mat
    lname = (mat.name + " " + role_hint).lower()

    # Keep custom wall art, woven rugs, window vistas, and glowing emissives intact (just make sure they look vibrant!)
    if any(k in lname for k in ("art", "rug", "winsky", "winorb", "glow", "gem", "lantern", "bulb", "flame", "berry", "berries")):
        return mat

    # If it already has an image texture (like floor planks or plaster wall), inject COLOR_0 multiply gradient for warm 2.5D depth!
    existing_tex = next((n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"), None)
    if existing_tex is not None:
        nt = mat.node_tree
        if not any(n.type == "VERTEX_COLOR" for n in nt.nodes):
            vcol = nt.nodes.new("ShaderNodeVertexColor")
            vcol.layer_name = "Col"
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            nt.links.new(existing_tex.outputs["Color"], mix.inputs["A"])
            nt.links.new(vcol.outputs["Color"], mix.inputs["B"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        return mat

    base = bsdf.inputs["Base Color"].default_value
    c = (float(base[0]), float(base[1]), float(base[2]))
    rough = float(bsdf.inputs["Roughness"].default_value)
    metal = float(bsdf.inputs["Metallic"].default_value)

    c_dark = (max(0.0, c[0] * 0.72), max(0.0, c[1] * 0.68), max(0.0, c[2] * 0.66))
    c_hi   = (min(1.0, c[0] * 1.18 + 0.05), min(1.0, c[1] * 1.15 + 0.04), min(1.0, c[2] * 1.10 + 0.03))

    if any(k in lname for k in ("trim", "rail", "base", "crown", "shelf", "win_", "wood", "wainscot", "frame", "leg", "post", "beam", "stool", "table")):
        pat = "painted_wood"
        rough = 0.70 if metal < 0.3 else rough
    elif any(k in lname for k in ("fern", "leaf", "plant", "moss")):
        pat = "painted_foliage"
        rough = 0.74
    elif any(k in lname for k in ("stone", "plinth", "marble", "pot", "ceramic", "bowl")):
        pat = "painted_rock" if "stone" in lname else "painted_stucco"
        rough = max(0.52, rough)
    elif any(k in lname for k in ("curtain", "bed", "rim", "inner", "mini", "pillow", "cushion", "shade", "fabric")):
        pat = "painted_fabric"
        rough = 0.84
    else:
        pat = "painted_stucco"
        rough = max(0.68, rough)

    return sty.make_stylized_mat(
        f"{mat.name}_Stylized25D",
        pat,
        c_dark,
        c,
        c_hi,
        roughness=rough,
        metallic=metal,
        size=256,
        use_vcol=True,
    )


def add_storybook_cottage_beams_and_lantern(aid, col, root):
    """Add chunky beveled exposed timber corner beams, ceiling rafters, wall brackets,
    carved wooden paw plaque & warm glowing hanging cottage lantern matching the top reference!"""
    # Cleanly replace any prior StyRoom_* objects on re-run
    for o in list(col.objects):
        if o.name.startswith("StyRoom_"):
            bpy.data.objects.remove(o, do_unlink=True)

    pal = sty.make_palette()
    # Chunky beveled exposed oak corner posts (with VERTICAL wood grain!) & horizontal ceiling beams!
    for pname, ploc, psize, is_vert in (
        ("StyRoom_CornerPost", (-1.84,  1.84, 1.24), (0.20, 0.20, 2.48), True),
        ("StyRoom_RightPost",  ( 1.90,  1.84, 1.24), (0.18, 0.18, 2.48), True),
        ("StyRoom_FrontPost",  (-1.84, -1.90, 1.24), (0.18, 0.18, 2.48), True),
        ("StyRoom_MidPostB",   ( 0.42,  1.86, 1.24), (0.15, 0.14, 2.48), True),
        ("StyRoom_MidPostL",   (-1.86, -0.82, 1.24), (0.14, 0.15, 2.48), True),
        # Overhead chunky timber rafters framing the cozy cottage ceiling edge
        ("StyRoom_TopBeamB",   ( 0.02,  1.82, 2.40), (4.06, 0.22, 0.18), False),
        ("StyRoom_TopBeamL",   (-1.82,  0.02, 2.40), (0.22, 4.06, 0.18), False),
        # Diagonal cottage knee-braces hugging flush from corner post up into the top rafters!
        ("StyRoom_BraceB",     (-1.54,  1.82, 2.12), (0.64, 0.12, 0.12), False),
        ("StyRoom_BraceL",     (-1.82,  1.54, 2.12), (0.12, 0.64, 0.12), False),
    ):
        rot = (0, 0, 0)
        if pname == "StyRoom_BraceB":
            rot = (0, math.radians(-42), 0)
        elif pname == "StyRoom_BraceL":
            rot = (math.radians(42), 0, 0)
        # Fix: BraceB goes from (-1.84, 1.82, 1.88) up-right to (-1.28, 1.82, 2.38) => rot_y = -42 deg (Wait: in Blender +Y rot pitches +X down, so -42 pitches +X UP!)
        # Wait: let's verify! For (-1.54, 1.82, 2.12):
        # At rot_y = -42: local (+0.32, 0, 0) -> world (+0.23, 0, +0.21) => (-1.31, 1.82, 2.33) TOP RIGHT!
        # local (-0.32, 0, 0) -> world (-0.23, 0, -0.21) => (-1.77, 1.82, 1.91) CORNER POST!
        # And for BraceL along Y from (-1.82, 1.84, 1.88) to (-1.82, 1.28, 2.38):
        # At rot_x = -42: local (0, -0.32, 0) -> world (0, -0.23, +0.21) => (-1.82, 1.31, 2.33) TOP FRONT!
        # local (0, +0.32, 0) -> world (0, +0.23, -0.21) => (-1.82, 1.77, 1.91) CORNER POST!
        if pname == "StyRoom_BraceL":
            rot = (math.radians(-42), 0, 0)
        obj = sty.add_bevel_box(pname, psize, ploc, pal["wood_warm"], col, root, rot=rot, bevel=0.028, uv_scale=0.55)
        if is_vert:
            # Swap U & V on vertical posts so wood grain runs smoothly VERTICALLY along the timber!
            uv_l = obj.data.uv_layers.active.data
            for li in range(len(uv_l)):
                u, v = uv_l[li].uv
                uv_l[li].uv = (v, u * 0.65)

    # Cozy carved wooden Paw Emblem plaque on the left wall beside the art frame!
    sty.add_emblem_disc("StyRoom_PawPlaque", 0.20, 0.05, (-1.85, -1.32, 1.48), pal["paw_emblem"], col, root, rot_z=math.radians(-90))

    # Warm glowing cottage hanging lantern suspended near the back-right corner (never blocks companion!)
    sty.build_hanging_lantern("StyRoom_Lantern", (1.42, 1.38, 2.02), pal, col, root, scale=0.72, cord_len=0.38)

    # Cute miniature potted fern bush tucked into the back-left wall corner!
    sty.add_tapered_cyl("StyRoom_CornerPot", 0.16, 0.20, 0.26, (-1.52, 1.50, 0.13), pal["roof_coral"], col, root, segs=12)
    sty.build_lush_bush("StyRoom_CornerPlant", (-1.52, 1.50, 0.22), pal, col, root, scale=0.42, with_flowers=True)


def upgrade_home_asset(blend_path, is_room=False, render_preview=False):
    aid = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    col = next((c for c in bpy.data.collections if c.name == aid), None)
    if col is None:
        col = bpy.context.scene.collection
    root = next((o for o in col.objects if o.type == "EMPTY" and o.parent is None), None)

    mat_cache = {}
    for obj in list(col.objects):
        if obj.type != "MESH":
            continue
        if obj.name.startswith("StyRoom_"):
            continue
        for p in obj.data.polygons:
            p.use_smooth = True
        if not obj.data.uv_layers:
            sty.auto_uv_box(obj, scale=0.75)
        # Warm cozy sunlit-top / soft-shadow-base vertex gradient on all room & furniture meshes!
        sty.apply_vertex_gradient(obj, bot_tint=(0.78, 0.75, 0.80), top_tint=(1.08, 1.06, 0.99))
        for i, m in enumerate(list(obj.data.materials)):
            if not m:
                continue
            key = f"{m.name}|{obj.name}"
            if m.name not in mat_cache:
                mat_cache[m.name] = upgrade_material_handpainted(m, role_hint=obj.name)
            obj.data.materials[i] = mat_cache[m.name]

    if is_room and root is not None:
        add_storybook_cottage_beams_and_lantern(aid, col, root)

    # Optional QC render for showcase inspection
    if render_preview:
        scene = bpy.context.scene
        cam = scene.camera
        if cam is None:
            cam_d = bpy.data.cameras.new("PreviewCam")
            cam = bpy.data.objects.new("PreviewCam", cam_d)
            scene.collection.objects.link(cam)
            scene.camera = cam
        cam.location = Vector((3.25, -3.35, 2.40))
        cam.rotation_euler = (Vector((-0.10, 0.0, 0.92)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.resolution_x = 768
        scene.render.resolution_y = 768
        out_p = os.path.join(PREVIEWS_DIR, f"{aid.lower()}_v2.png")
        scene.render.filepath = out_p
        bpy.ops.render.render(write_still=True)

    # Re-export WebP-88 GLB and save updated .blend
    glb_p = os.path.join(EXPORTS_DIR, f"{aid}.glb")
    bpy.ops.object.select_all(action="DESELECT")
    for o in col.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_p,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    return {"asset_id": aid, "kb": round(os.path.getsize(glb_p) / 1024, 1)}


def main():
    rooms = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_HOME_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_ROOM_*_V01.blend"))
    )
    furns = sorted(
        glob.glob(os.path.join(SOURCES_DIR, "PIKU_FURN_*_V01.blend"))
        + glob.glob(os.path.join(SOURCES_DIR, "PIKU_PROP_*_V01.blend"))
    )
    rooms_only = "--rooms-only" in sys.argv
    print(f"Upgrading {len(rooms)} species home rooms" + ("" if rooms_only else f" + {len(furns)} beds/rugs/furniture assets") + "...")
    for idx, bp in enumerate(rooms):
        res = upgrade_home_asset(bp, is_room=True, render_preview=(idx == 0))
        print(f"  [ROOM {idx+1}/{len(rooms)}] {res}")
    if not rooms_only:
        for idx, bp in enumerate(furns):
            res = upgrade_home_asset(bp, is_room=False, render_preview=False)
            print(f"  [FURN {idx+1}/{len(furns)}] {res}")
    print("ALL 12 SPECIES HOMES & FURNITURE UPGRADED TO HAND-PAINTED 2.5D STYLE!")


if __name__ == "__main__":
    main()
