import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector, Euler, Matrix

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
SOURCES_DIR = os.path.join(BASE_DIR, "sources")
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")

HEADWEAR_SPECS = {
    "explorer_hat": {
        "asset_id": "PIKU_HEAD_EXPLORER_HAT_V01",
        "name": "Sun-Brimmed Explorer Hat",
        "target_width": 0.40,
        "yaw_deg": 0.0,
        "z_sink": -0.025,
    },
    "cozy_beanie": {
        "asset_id": "PIKU_HEAD_COZY_BEANIE_V01",
        "name": "Cozy Pom-Pom Beanie",
        "target_width": 0.30,
        "yaw_deg": 0.0,
        "z_sink": -0.028,
    },
    "baseball_cap": {
        "asset_id": "PIKU_HEAD_BASEBALL_CAP_V01",
        "name": "Street Baseball Cap",
        "target_width": 0.30,
        "yaw_deg": 28.0,  # sheet visor angled slightly left -> align dead-front (-Y)
        "z_sink": -0.024,
    },
    "bucket_hat": {
        "asset_id": "PIKU_HEAD_BUCKET_HAT_V01",
        "name": "Pastel Daisy Bucket Hat",
        "target_width": 0.39,
        "yaw_deg": 0.0,
        "z_sink": -0.026,
    },
    "star_crown": {
        "asset_id": "PIKU_HEAD_STAR_CROWN_V01",
        "name": "Starlight Mini Crown",
        "target_width": 0.25,
        "yaw_deg": 0.0,
        "z_sink": -0.015,
    },
    "flower_crown": {
        "asset_id": "PIKU_HEAD_FLOWER_CROWN_V01",
        "name": "Woodland Flower Crown",
        "target_width": 0.32,
        "yaw_deg": 0.0,
        "z_sink": -0.020,
    },
    "wizard_hat": {
        "asset_id": "PIKU_HEAD_WIZARD_HAT_V01",
        "name": "Midnight Star Wizard Hat",
        "target_width": 0.44,
        "yaw_deg": 0.0,
        "z_sink": -0.022,
    },
    "cozy_beret": {
        "asset_id": "PIKU_HEAD_COZY_BERET_V01",
        "name": "Terracotta Artist Beret",
        "target_width": 0.34,
        "yaw_deg": 0.0,
        "z_sink": -0.022,
    },
}


def clear_scene():
    if bpy.context.active_object and bpy.context.active_object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for db in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights, bpy.data.armatures, bpy.data.actions):
        for item in list(db):
            if item.users == 0:
                db.remove(item)


def setup_studio(scene, target_z=0.10, dist=0.68):
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"

    if not scene.world:
        scene.world = bpy.data.worlds.new("PIKU_StudioWorld")
    scene.world.use_nodes = True
    wn = scene.world.node_tree.nodes
    wn.clear()
    bg = wn.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.96, 0.91, 0.82, 1.0)
    bg.inputs["Strength"].default_value = 0.78
    wo = wn.new("ShaderNodeOutputWorld")
    scene.world.node_tree.links.new(bg.outputs["Background"], wo.inputs["Surface"])

    scol = bpy.data.collections.new("Studio")
    scene.collection.children.link(scol)

    def add_light(name, loc, energy, size, color=(1.0, 0.98, 0.95)):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scol.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, target_z)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    # Balanced soft lighting (no blown-out highlights!)
    add_light("KeyLight",  (0.90, -1.10, 1.05), 14.0, 1.1)
    add_light("FillLight", (-1.00, -0.75, 0.65), 7.0, 1.3, (0.92, 0.96, 1.0))
    add_light("RimLight",  (0.0, 1.10, 0.85), 9.0, 1.1, (1.0, 0.96, 0.90))

    cam_d = bpy.data.cameras.new("RenderCam")
    cam_d.lens = 52
    cam = bpy.data.objects.new("RenderCam", cam_d)
    scol.objects.link(cam)
    scene.camera = cam
    loc = Vector((dist * 0.28, -dist * 0.96, target_z + dist * 0.24))
    cam.location = loc
    cam.rotation_euler = (Vector((0, 0, target_z)) - loc).to_track_quat("-Z", "Y").to_euler()
    return scol, cam


def process_wearable(raw_glb, asset_id, name, category, slot, socket, target_width, yaw_deg=0.0, z_sink=-0.02, prev_subdir="headwear", target_decimate=0.45):
    prev_dir = os.path.join(BASE_DIR, "previews", prev_subdir)
    os.makedirs(prev_dir, exist_ok=True)
    blend_p = os.path.join(SOURCES_DIR, f"{asset_id}.blend")
    glb_p = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    prev_p = os.path.join(prev_dir, f"{asset_id.lower()}_preview.png")
    man_p = os.path.join(MANIFESTS_DIR, f"{asset_id}.json")

    clear_scene()
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=raw_glb)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    obj = meshes[0]
    bpy.context.view_layer.objects.active = obj
    if len(meshes) > 1:
        bpy.ops.object.join()

    col = bpy.data.collections.new(asset_id)
    scene.collection.children.link(col)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

    obj.name = f"{asset_id}_Mesh"
    obj.data.name = f"{asset_id}_MeshData"
    for idx, mat in enumerate(obj.data.materials):
        if mat:
            mat.name = f"{asset_id}_Mat_{idx:02d}"
            if mat.use_nodes:
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf and not bsdf.inputs["Roughness"].is_linked:
                    bsdf.inputs["Roughness"].default_value = 0.72

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Weld UV-split vertices, remove floating specks, recalc normals
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.verts.ensure_lookup_table()
    visited = set()
    islands = []
    for v in bm.verts:
        if v.index in visited:
            continue
        comp = []
        stack = [v]
        visited.add(v.index)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in visited:
                    visited.add(ov.index)
                    stack.append(ov)
        islands.append(comp)
    if len(islands) > 1:
        max_len = max(len(c) for c in islands)
        to_del = [v for c in islands if len(c) < min(200, max_len // 10) for v in c]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()

    # Gentle UV-preserving decimation so wearables are lightweight (~15k-18k tris) with 100% texture detail!
    if target_decimate < 0.99 and len(obj.data.polygons) > 18000:
        dec = obj.modifiers.new("Decimate", "DECIMATE")
        dec.ratio = target_decimate
        bpy.ops.object.modifier_apply(modifier="Decimate")

    bpy.ops.object.shade_smooth()

    # Apply yaw rotation first around Z
    if abs(yaw_deg) > 0.1:
        rot_m = Matrix.Rotation(math.radians(yaw_deg), 4, "Z")
        obj.data.transform(rot_m)

    # Normalize width (X span) to target_width, center X & Y, place bottom at z_sink
    verts = np.array([[v.co.x, v.co.y, v.co.z] for v in obj.data.vertices], dtype=np.float64)
    min_xyz = verts.min(axis=0)
    max_xyz = verts.max(axis=0)
    raw_w = max(max_xyz[0] - min_xyz[0], 1e-4)
    scale = target_width / raw_w
    mid_x = 0.5 * (min_xyz[0] + max_xyz[0])
    mid_y = 0.5 * (min_xyz[1] + max_xyz[1])

    for v in obj.data.vertices:
        v.co.x = (v.co.x - mid_x) * scale
        v.co.y = (v.co.y - mid_y) * scale
        v.co.z = (v.co.z - min_xyz[2]) * scale + z_sink
    obj.data.update()

    verts = np.array([[v.co.x, v.co.y, v.co.z] for v in obj.data.vertices], dtype=np.float64)
    dims = (verts.max(axis=0) - verts.min(axis=0)).tolist()
    tz = 0.5 * (float(verts[:, 2].min()) + float(verts[:, 2].max()))
    dist = max(dims[0], dims[1], dims[2]) * 1.95

    bpy.ops.file.pack_all()
    setup_studio(scene, target_z=tz, dist=dist)
    scene.render.filepath = prev_p
    bpy.ops.render.render(write_still=True)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_p,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_image_format="WEBP",
        export_image_quality=88,
    )
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)

    # Re-import verify
    prev_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_p)
    new_objs = [o for o in bpy.data.objects if o not in prev_objs]
    reimport_ok = len(new_objs) > 0
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    manifest = {
        "asset_id": asset_id,
        "asset_name": name,
        "category": category,
        "slot": slot,
        "attachment_socket": socket,
        "version": "V01",
        "blender_source": os.path.basename(blend_p),
        "runtime_export": os.path.basename(glb_p),
        "runtime_export_bytes": os.path.getsize(glb_p),
        "triangles": tris,
        "dimensions_m": {"x": round(dims[0], 3), "y": round(dims[1], 3), "z": round(dims[2], 3)},
        "reimport_ok": reimport_ok,
        "preview": prev_p,
    }
    with open(man_p, "w") as f:
        json.dump(manifest, f, indent=2)
    return manifest


def batch_process_headwear():
    out = {}
    for slug, spec in HEADWEAR_SPECS.items():
        raw_p = os.path.join(SOURCES_DIR, "raw", "headwear", f"piku_head_{slug}_v01_raw.glb")
        m = process_wearable(
            raw_glb=raw_p,
            asset_id=spec["asset_id"],
            name=spec["name"],
            category="HEADWEAR",
            slot="head",
            socket="socket_head",
            target_width=spec["target_width"],
            yaw_deg=spec["yaw_deg"],
            z_sink=spec["z_sink"],
            prev_subdir="headwear",
        )
        out[slug] = {
            "asset_id": m["asset_id"],
            "glb_kb": round(m["runtime_export_bytes"] / 1024, 1),
            "tris": m["triangles"],
            "dims": m["dimensions_m"],
            "reimport_ok": m["reimport_ok"],
        }
    return out
