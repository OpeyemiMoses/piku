"""
Upgrade all 24 sculpted 3D collectible world items (PIKU_ITEM_*_V01.blend/.glb)
with the unified PIKU hand-painted 2.5D stylized PBR material & vertex-color gradient style
matching the user's reference art!
"""
import glob
import os
import sys
import bpy

sys.path.insert(0, os.path.dirname(__file__))
import build_home_sanctuary_pack as home_lib
import piku_stylized_world_lib as sty

SOURCES_DIR = home_lib.SOURCES_DIR
EXPORTS_DIR = home_lib.EXPORTS_DIR


def stylize_material(mat):
    """Convert any solid PBR material into a rich hand-painted 2.5D stylized texture with vertex-color shading."""
    if not mat or not mat.use_nodes:
        return mat
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        return mat
    # Skip if already converted to an image texture
    if any(n.type == "TEX_IMAGE" for n in mat.node_tree.nodes):
        return mat

    base = bsdf.inputs["Base Color"].default_value
    c = (float(base[0]), float(base[1]), float(base[2]))
    rough = float(bsdf.inputs["Roughness"].default_value)
    metal = float(bsdf.inputs["Metallic"].default_value)
    em_col = None
    em_str = 0.0
    if "Emission Strength" in bsdf.inputs and bsdf.inputs["Emission Strength"].default_value > 0.01:
        ec = bsdf.inputs["Emission Color"].default_value
        em_col = (float(ec[0]), float(ec[1]), float(ec[2]))
        em_str = float(bsdf.inputs["Emission Strength"].default_value)

    lname = mat.name.lower()
    c_dark = (max(0.0, c[0] * 0.72), max(0.0, c[1] * 0.68), max(0.0, c[2] * 0.66))
    c_hi   = (min(1.0, c[0] * 1.18 + 0.06), min(1.0, c[1] * 1.15 + 0.05), min(1.0, c[2] * 1.10 + 0.03))

    if any(k in lname for k in ("wood", "handle", "cork", "bark", "stick")):
        pat = "painted_wood"
        rough = max(0.66, rough)
    elif any(k in lname for k in ("gold", "brass", "coin", "ring", "crown", "bell", "key", "buckle", "metal", "silver", "steel", "trim")):
        pat = "painted_stucco"
        rough = min(0.36, max(0.22, rough))
        metal = max(0.65, metal)
    elif any(k in lname for k in ("diamond", "ruby", "gem", "crystal", "glass", "lens", "potion", "elixir", "glow")):
        pat = "painted_stucco"
        rough = min(0.24, rough)
    elif any(k in lname for k in ("stone", "rock", "shell", "pearl")):
        pat = "painted_rock"
        rough = max(0.45, rough)
    else:
        # Leather, fabric, parchment, ceramic, fruit, pastry -> warm hand-painted matte/satin brushwork!
        pat = "painted_stucco"
        rough = max(0.54, min(0.84, rough))

    new_mat = sty.make_stylized_mat(
        f"{mat.name}_HandPainted",
        pat,
        c_dark,
        c,
        c_hi,
        roughness=rough,
        metallic=metal,
        emission=em_col,
        emission_strength=em_str,
        size=256,
        use_vcol=True,
    )
    return new_mat


def upgrade_item_blend(blend_path):
    aid = os.path.splitext(os.path.basename(blend_path))[0]
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    col = next((c for c in bpy.data.collections if c.name == aid), None)
    if col is None:
        col = bpy.context.scene.collection

    mat_cache = {}
    for obj in list(col.objects):
        if obj.type != "MESH":
            continue
        for p in obj.data.polygons:
            p.use_smooth = True
        sty.auto_uv_box(obj, scale=2.4)
        sty.apply_vertex_gradient(obj, bot_tint=(0.76, 0.72, 0.78), top_tint=(1.10, 1.08, 1.00))
        for i, m in enumerate(list(obj.data.materials)):
            if not m:
                continue
            if m.name not in mat_cache:
                mat_cache[m.name] = stylize_material(m)
            obj.data.materials[i] = mat_cache[m.name]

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
    blends = sorted(glob.glob(os.path.join(SOURCES_DIR, "PIKU_ITEM_*_V01.blend")))
    print(f"Upgrading {len(blends)} collectible world items to hand-painted 2.5D style...")
    for idx, bp in enumerate(blends):
        res = upgrade_item_blend(bp)
        print(f"  [{idx+1}/{len(blends)}] {res}")
    print("ALL 24 COLLECTIBLE WORLD ITEMS UPGRADED!")


if __name__ == "__main__":
    main()
