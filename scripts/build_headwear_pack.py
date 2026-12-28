import bpy
import bmesh
import json
import math
import os
import numpy as np
from mathutils import Vector, Matrix, Euler

BASE_DIR = "/Users/user/.gemini/antigravity/scratch/piku/assets/blender"
SOURCES_DIR = os.path.join(BASE_DIR, "sources")
EXPORTS_DIR = os.path.join(BASE_DIR, "exports")
PREVIEWS_DIR = os.path.join(BASE_DIR, "previews", "headwear")
MANIFESTS_DIR = os.path.join(BASE_DIR, "manifests")
for d in (SOURCES_DIR, EXPORTS_DIR, PREVIEWS_DIR, MANIFESTS_DIR):
    os.makedirs(d, exist_ok=True)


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


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b), 1.0)


def make_pbr_mat(name, hex_color, roughness=0.78, metallic=0.0, bump_scale=35.0, bump_strength=0.06, sheen=0.25, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if emission_hex and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if bump_strength > 0:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.65
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.004
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_striped_knit_mat(name, hex_a, hex_b, stripes=5.0, roughness=0.88):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = 0.45
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = stripes
    wave.inputs["Distortion"].default_value = 0.6
    wave.inputs["Detail"].default_value = 3.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = hex_to_linear(hex_a)
    ramp.color_ramp.elements[1].position = 0.48
    ramp.color_ramp.elements[1].color = hex_to_linear(hex_b)
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    # Knit bump
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 55.0
    noise.inputs["Detail"].default_value = 8.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def setup_studio(scene, target_z=0.10, dist=0.72):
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
    bg.inputs["Strength"].default_value = 0.80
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

    add_light("KeyLight", (0.75, -0.95, 0.95), 26.0, 0.9)
    add_light("FillLight", (-0.85, -0.65, 0.60), 14.0, 1.1, (0.92, 0.96, 1.0))
    add_light("RimLight", (0.0, 0.95, 0.75), 16.0, 0.9, (1.0, 0.96, 0.90))

    cam_d = bpy.data.cameras.new("RenderCam")
    cam_d.lens = 52
    cam = bpy.data.objects.new("RenderCam", cam_d)
    scol.objects.link(cam)
    scene.camera = cam
    loc = Vector((dist * 0.42, -dist * 0.90, target_z + dist * 0.34))
    cam.location = loc
    cam.rotation_euler = (Vector((0, 0, target_z)) - loc).to_track_quat("-Z", "Y").to_euler()
    return scol, cam


def link_to_col(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def smooth_shade(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_uv_box(obj):
    if obj.type != "MESH" or not obj.data.polygons:
        return
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * 2.5 + 0.5, co.y * 2.5 + 0.5)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * 2.5 + 0.5, co.z * 2.5 + 0.5)
            else:
                loop[uv_layer].uv = (co.x * 2.5 + 0.5, co.z * 2.5 + 0.5)
    bm.to_mesh(obj.data)
    bm.free()


def make_lathe_mesh(name, profile_rz, segs=48, deform_fn=None):
    """Build a revolved mesh from (r, z) profile points with optional angle-dependent deformation."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            rr, zz = r, z
            dx = dy = 0.0
            if deform_fn:
                rr, zz, dx, dy = deform_fn(r, z, ang)
            v = bm.verts.new((rr * math.cos(ang) + dx, rr * math.sin(ang) + dy, zz))
            ring.append(v)
        rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    # Cap top if last r > 0.002
    if profile_rz[-1][0] > 0.002:
        top_c = bm.verts.new((0.0, 0.0, profile_rz[-1][1]))
        r_last = rings[-1]
        for i in range(segs):
            bm.faces.new((r_last[i], r_last[(i + 1) % segs], top_c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Data")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    smooth_shade(obj)
    return obj


def make_star_mesh(name, points=5, outer_r=0.042, inner_r=0.019, thickness=0.012):
    bm = bmesh.new()
    front_ring = []
    back_ring = []
    for i in range(points * 2):
        ang = math.pi / 2.0 + i * math.pi / points
        r = outer_r if i % 2 == 0 else inner_r
        x = r * math.cos(ang)
        z = r * math.sin(ang)
        front_ring.append(bm.verts.new((x, -thickness * 0.5, z)))
        back_ring.append(bm.verts.new((x, thickness * 0.5, z)))
    fc = bm.verts.new((0.0, -thickness * 0.85, 0.0))
    bc = bm.verts.new((0.0, thickness * 0.5, 0.0))
    n = len(front_ring)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((front_ring[i], front_ring[ni], fc))
        bm.faces.new((back_ring[ni], back_ring[i], bc))
        bm.faces.new((front_ring[i], back_ring[i], back_ring[ni], front_ring[ni]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Data")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    smooth_shade(obj)
    return obj


def make_daisy(name, col, mat_petal, mat_center, scale=1.0):
    objs = []
    # Center dome
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.012 * scale)
    c = bpy.context.active_object
    c.name = f"{name}_Center"
    c.scale = (1.0, 0.55, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    c.data.materials.append(mat_center)
    smooth_shade(c)
    link_to_col(c, col)
    objs.append(c)

    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.011 * scale)
        p = bpy.context.active_object
        p.name = f"{name}_Petal_{i}"
        p.scale = (0.72, 0.35, 1.45)
        bpy.ops.object.transform_apply(scale=True)
        p.location = (math.cos(ang) * 0.020 * scale, 0.0, math.sin(ang) * 0.020 * scale)
        p.rotation_euler = (0.0, -(ang - math.pi / 2.0), 0.0)
        p.data.materials.append(mat_petal)
        smooth_shade(p)
        link_to_col(p, col)
        objs.append(p)
    return objs


def make_flower(name, col, mat_petal, mat_center, petals=7, scale=1.0):
    objs = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.015 * scale)
    c = bpy.context.active_object
    c.name = f"{name}_Center"
    c.scale = (1.0, 0.60, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    c.data.materials.append(mat_center)
    smooth_shade(c)
    link_to_col(c, col)
    objs.append(c)
    for i in range(petals):
        ang = 2.0 * math.pi * i / petals
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=0.014 * scale)
        p = bpy.context.active_object
        p.name = f"{name}_Petal_{i}"
        p.scale = (0.80, 0.32, 1.55)
        bpy.ops.object.transform_apply(scale=True)
        p.location = (math.cos(ang) * 0.025 * scale, 0.004 * scale, math.sin(ang) * 0.025 * scale)
        p.rotation_euler = (0.12, -(ang - math.pi / 2.0), 0.0)
        p.data.materials.append(mat_petal)
        smooth_shade(p)
        link_to_col(p, col)
        objs.append(p)
    return objs


def join_and_finalize(col, asset_id, name, render_dist=0.72, target_z=0.10):
    meshes = [o for o in col.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    root = meshes[0]
    bpy.context.view_layer.objects.active = root
    if len(meshes) > 1:
        bpy.ops.object.join()
    root.name = f"{asset_id}_Mesh"
    root.data.name = f"{asset_id}_MeshData"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    add_uv_box(root)

    # Recalc normals
    bm = bmesh.new()
    bm.from_mesh(root.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(root.data)
    bm.free()
    root.data.update()

    # Save blend & export GLB
    blend_p = os.path.join(SOURCES_DIR, f"{asset_id}.blend")
    glb_p = os.path.join(EXPORTS_DIR, f"{asset_id}.glb")
    prev_p = os.path.join(PREVIEWS_DIR, f"{asset_id.lower()}_preview.png")
    man_p = os.path.join(MANIFESTS_DIR, f"{asset_id}.json")

    scene = bpy.context.scene
    scol, cam = setup_studio(scene, target_z=target_z, dist=render_dist)
    scene.render.filepath = prev_p
    bpy.ops.render.render(write_still=True)

    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_p,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
    )
    bpy.ops.wm.save_as_mainfile(filepath=blend_p)

    # Re-import verify
    prev_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_p)
    new_objs = [o for o in bpy.data.objects if o not in prev_objs]
    reimport_ok = len(new_objs) > 0
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)

    tris = sum(len(p.vertices) - 2 for p in root.data.polygons)
    pts = [Vector(c) for c in root.bound_box]
    dims = [
        round(max(p.x for p in pts) - min(p.x for p in pts), 3),
        round(max(p.y for p in pts) - min(p.y for p in pts), 3),
        round(max(p.z for p in pts) - min(p.z for p in pts), 3),
    ]
    manifest = {
        "asset_id": asset_id,
        "asset_name": name,
        "category": "HEADWEAR",
        "slot": "head",
        "attachment_socket": "socket_head",
        "version": "V01",
        "blender_source": os.path.basename(blend_p),
        "runtime_export": os.path.basename(glb_p),
        "runtime_export_bytes": os.path.getsize(glb_p),
        "triangles": tris,
        "dimensions_m": {"x": dims[0], "y": dims[1], "z": dims[2]},
        "reimport_ok": reimport_ok,
        "preview": prev_p,
    }
    with open(man_p, "w") as f:
        json.dump(manifest, f, indent=2)
    return manifest


# ==============================================================================
# 1. EXPLORER HAT (PIKU_HEAD_EXPLORER_HAT_V01)
# ==============================================================================
def build_explorer_hat():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_EXPLORER_HAT_V01")
    bpy.context.scene.collection.children.link(col)

    mat_canvas = make_pbr_mat("ExplorerCanvas", "#C89F72", roughness=0.84, bump_scale=65.0, bump_strength=0.09)
    mat_under = make_pbr_mat("ExplorerUnder", "#9B7349", roughness=0.88, bump_scale=55.0, bump_strength=0.07)
    mat_leather = make_pbr_mat("ExplorerLeather", "#6D4C3D", roughness=0.62, bump_scale=40.0, bump_strength=0.06)
    mat_stitch = make_pbr_mat("ExplorerStitch", "#F7EFE4", roughness=0.75, bump_strength=0.0)
    mat_brass = make_pbr_mat("ExplorerBrass", "#E2B659", roughness=0.32, metallic=0.82, bump_strength=0.02)
    mat_dial = make_pbr_mat("ExplorerDial", "#4A594B", roughness=0.55, bump_strength=0.0)

    # Wavy brim + rounded creased crown
    profile = [
        (0.132, 0.005), (0.145, 0.002), (0.195, 0.000), (0.242, 0.016),
        (0.248, 0.024), (0.240, 0.030), (0.190, 0.015), (0.150, 0.022),
        (0.148, 0.055), (0.142, 0.105), (0.125, 0.140), (0.092, 0.156), (0.045, 0.152), (0.003, 0.148)
    ]
    def deform_brim(r, z, ang):
        # Classic explorer wave: front/back dip gently, sides curl up!
        wave = 0.018 * math.cos(2.0 * ang) if r > 0.16 else 0.0
        # Slight front-to-back elongation
        rx = r * (1.06 if r > 0.16 else 1.0)
        # Crown subtle center crease at top
        crease = -0.008 * math.exp(-((r * math.cos(ang)) / 0.045) ** 2) if z > 0.135 else 0.0
        return rx, z + wave + crease, 0.0, 0.0

    hat = make_lathe_mesh("ExplorerHat_Body", profile, segs=64, deform_fn=deform_brim)
    hat.data.materials.append(mat_canvas)
    link_to_col(hat, col)

    # Cream dashed stitches around brim edge
    for i in range(44):
        ang = 2.0 * math.pi * i / 44.0
        r = 0.228 * 1.06
        z = 0.026 + 0.018 * math.cos(2.0 * ang)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(r * math.cos(ang), r * math.sin(ang), z))
        st = bpy.context.active_object
        st.scale = (0.004, 0.012, 0.003)
        st.rotation_euler = (0.0, 0.0, ang)
        bpy.ops.object.transform_apply(scale=True)
        st.data.materials.append(mat_stitch)
        link_to_col(st, col)

    # 3D Braided leather hatband (two intertwined sinusoidal rings of beads/strands)
    segs_b = 72
    for strand in (0, 1):
        bm = bmesh.new()
        rings = []
        for i in range(segs_b):
            ang = 2.0 * math.pi * i / segs_b
            phase = 14.0 * ang + strand * math.pi
            rc = 0.154 + 0.006 * math.cos(phase)
            zc = 0.044 + 0.009 * math.sin(phase)
            tx = -math.sin(ang)
            ty = math.cos(ang)
            nx = math.cos(ang)
            ny = math.sin(ang)
            ring = []
            for j in range(10):
                b_ang = 2.0 * math.pi * j / 10.0
                rad = 0.010
                px = rc * nx + rad * math.cos(b_ang) * nx
                py = rc * ny + rad * math.cos(b_ang) * ny
                pz = zc + rad * math.sin(b_ang)
                ring.append(bm.verts.new((px, py, pz)))
            rings.append(ring)
        for i in range(segs_b):
            r0, r1 = rings[i], rings[(i + 1) % segs_b]
            for j in range(10):
                nj = (j + 1) % 10
                bm.faces.new((r0[j], r0[nj], r1[nj], r1[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"Braid_{strand}")
        bm.to_mesh(me)
        bm.free()
        bo = bpy.data.objects.new(f"Braid_{strand}", me)
        smooth_shade(bo)
        bo.data.materials.append(mat_leather)
        link_to_col(bo, col)

    # Brass compass pin on front-right (-Y, +X)
    pin_ang = -math.pi * 0.36
    px = 0.164 * math.cos(pin_ang)
    py = 0.164 * math.sin(pin_ang)
    pz = 0.056
    rot_pin = Euler((math.pi * 0.5, 0.0, pin_ang + math.pi * 0.5), "XYZ")

    bpy.ops.mesh.primitive_torus_add(major_radius=0.032, minor_radius=0.0065, major_segments=32, minor_segments=14, location=(px, py, pz), rotation=rot_pin)
    bezel = bpy.context.active_object
    bezel.data.materials.append(mat_brass)
    smooth_shade(bezel)
    link_to_col(bezel, col)

    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.029, depth=0.009, location=(px, py, pz), rotation=rot_pin)
    dial = bpy.context.active_object
    dial.data.materials.append(mat_dial)
    smooth_shade(dial)
    link_to_col(dial, col)

    # Compass top loop
    bpy.ops.mesh.primitive_torus_add(major_radius=0.008, minor_radius=0.0025, major_segments=16, minor_segments=8, location=(px, py, pz + 0.038), rotation=rot_pin)
    loop_o = bpy.context.active_object
    loop_o.data.materials.append(mat_brass)
    smooth_shade(loop_o)
    link_to_col(loop_o, col)

    # 4-point brass star inside compass
    star = make_star_mesh("CompassStar", points=4, outer_r=0.023, inner_r=0.007, thickness=0.006)
    star.location = (px + 0.005 * math.cos(pin_ang), py + 0.005 * math.sin(pin_ang), pz)
    star.rotation_euler = (0.0, 0.0, pin_ang + math.pi * 0.5)
    star.data.materials.append(mat_brass)
    link_to_col(star, col)

    return join_and_finalize(col, "PIKU_HEAD_EXPLORER_HAT_V01", "Sun-Brimmed Explorer Hat", render_dist=0.72, target_z=0.08)


# ==============================================================================
# 2. POM-POM BEANIE (PIKU_HEAD_COZY_BEANIE_V01)
# ==============================================================================
def build_pom_beanie():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_COZY_BEANIE_V01")
    bpy.context.scene.collection.children.link(col)

    mat_cuff = make_pbr_mat("BeanieCuffSage", "#579B74", roughness=0.90, bump_scale=65.0, bump_strength=0.14, sheen=0.5)
    mat_stripes = make_striped_knit_mat("BeanieStripes", "#579B74", "#F7EFE4", stripes=6.5, roughness=0.90)
    mat_pom = make_pbr_mat("BeaniePomCream", "#FAF2E3", roughness=0.92, bump_scale=55.0, bump_strength=0.12, sheen=0.6)

    # Thick ribbed fold-over cuff with 24 sculpted vertical knit ribs!
    cuff_profile = [
        (0.132, 0.005), (0.148, 0.000), (0.164, 0.012), (0.168, 0.045),
        (0.164, 0.072), (0.150, 0.082), (0.136, 0.075)
    ]
    def deform_rib(r, z, ang):
        rib = 0.0065 * math.cos(24.0 * ang) if r > 0.145 else 0.0
        return r + rib, z, 0.0, 0.0

    cuff = make_lathe_mesh("Beanie_Cuff", cuff_profile, segs=96, deform_fn=deform_rib)
    cuff.data.materials.append(mat_cuff)
    link_to_col(cuff, col)

    # Striped knitted dome above cuff
    dome_profile = []
    for i in range(16):
        t = i / 15.0
        phi = t * math.pi * 0.5
        r = 0.150 * math.cos(phi)
        z = 0.070 + 0.140 * math.sin(phi)
        dome_profile.append((max(0.003, r), z))
    def deform_dome(r, z, ang):
        rib = 0.0028 * math.cos(28.0 * ang) * (r / 0.15)
        return r + rib, z, 0.0, 0.0

    dome = make_lathe_mesh("Beanie_Dome", dome_profile, segs=72, deform_fn=deform_dome)
    dome.data.materials.append(mat_stripes)
    link_to_col(dome, col)

    # Plush multi-puff yarn pom-pom on top (Fibonacci sphere of 30 plump yarn tufts!)
    pom_center = Vector((0.0, 0.0, 0.242))
    golden = math.pi * (3.0 - math.sqrt(5.0))
    n_puffs = 32
    for i in range(n_puffs):
        y_u = 1.0 - (i / float(n_puffs - 1)) * 2.0
        rad_u = math.sqrt(max(0.0, 1.0 - y_u * y_u))
        theta = golden * i
        offset = Vector((math.cos(theta) * rad_u, math.sin(theta) * rad_u, y_u)) * 0.044
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.025, location=pom_center + offset)
        pf = bpy.context.active_object
        pf.scale = (1.0, 0.85, 1.15)
        pf.rotation_euler = offset.to_track_quat("Z", "Y").to_euler()
        bpy.ops.object.transform_apply(scale=True)
        pf.data.materials.append(mat_pom)
        smooth_shade(pf)
        link_to_col(pf, col)

    return join_and_finalize(col, "PIKU_HEAD_COZY_BEANIE_V01", "Cozy Pom-Pom Beanie", render_dist=0.72, target_z=0.14)


# ==============================================================================
# 3. BASEBALL CAP (PIKU_HEAD_BASEBALL_CAP_V01)
# ==============================================================================
def build_baseball_cap():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_BASEBALL_CAP_V01")
    bpy.context.scene.collection.children.link(col)

    mat_blue = make_pbr_mat("CapCobaltBlue", "#3B75C4", roughness=0.80, bump_scale=60.0, bump_strength=0.07)
    mat_cream = make_pbr_mat("CapCreamFront", "#FAF4EA", roughness=0.82, bump_scale=65.0, bump_strength=0.08)
    mat_gold = make_pbr_mat("CapGoldStar", "#F4C95D", roughness=0.68, bump_scale=45.0, bump_strength=0.06)
    mat_stitch = make_pbr_mat("CapStitchWhite", "#F7F3EA", roughness=0.75, bump_strength=0.0)

    # Cap dome with 2-material split (front cream panels facing -Y, cobalt sides/back)
    dome_profile = [(0.140, 0.006), (0.152, 0.000)]
    for i in range(1, 16):
        t = i / 15.0
        phi = t * math.pi * 0.5
        r = 0.156 * math.cos(phi)
        z = 0.005 + 0.155 * math.sin(phi)
        dome_profile.append((max(0.003, r), z))

    dome = make_lathe_mesh("Cap_Dome", dome_profile, segs=64)
    dome.data.materials.append(mat_blue)   # idx 0
    dome.data.materials.append(mat_cream)  # idx 1
    # Assign front 120° arc (-Y facing: y < -0.25 * r) to cream panel!
    for poly in dome.data.polygons:
        c = poly.center
        if c.y < -0.025 and abs(c.x) < 0.125 and c.z > 0.008:
            poly.material_index = 1
    link_to_col(dome, col)

    # Sculpted curved visor brim projecting forward along -Y
    bm = bmesh.new()
    rows = 12
    cols = 28
    grid = []
    for r_i in range(rows):
        u = r_i / (rows - 1)  # 0=crown rim, 1=visor tip
        row = []
        for c_i in range(cols):
            v = -1.0 + 2.0 * (c_i / (cols - 1))  # -1..+1 left to right
            ang = -math.pi * 0.5 + v * math.pi * 0.37
            base_r = 0.154
            ext = 0.135 * u * math.cos(v * math.pi * 0.44)
            rr = base_r + ext
            x = rr * math.cos(ang)
            y = rr * math.sin(ang)
            # Curved arch across front & gentle downward slope
            arch = -0.028 * (v * v) * u
            slope = -0.018 * u + 0.008 * math.sin(u * math.pi)
            z = 0.016 + arch + slope
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for r_i in range(rows - 1):
        for c_i in range(cols - 1):
            bm.faces.new((grid[r_i][c_i], grid[r_i][c_i+1], grid[r_i+1][c_i+1], grid[r_i+1][c_i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Cap_Brim_Data")
    bm.to_mesh(me)
    bm.free()
    brim = bpy.data.objects.new("Cap_Brim", me)
    brim.data.materials.append(mat_blue)
    smooth_shade(brim)
    link_to_col(brim, col)
    # Give visor crisp thickness via Solidify modifier
    sol = brim.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = 0.012
    sol.offset = 0.0
    bpy.context.view_layer.objects.active = brim
    bpy.ops.object.modifier_apply(modifier="Solidify")

    # Top squatchee button
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.016, location=(0.0, 0.0, 0.162))
    btn = bpy.context.active_object
    btn.scale = (1.0, 1.0, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    btn.data.materials.append(mat_blue)
    smooth_shade(btn)
    link_to_col(btn, col)

    # Plump 3D embroidered golden star patch on front cream panel!
    star = make_star_mesh("Cap_Star", points=5, outer_r=0.052, inner_r=0.025, thickness=0.016)
    star.location = (0.0, -0.142, 0.088)
    star.rotation_euler = (math.radians(-24.0), 0.0, 0.0)
    star.data.materials.append(mat_gold)
    link_to_col(star, col)

    return join_and_finalize(col, "PIKU_HEAD_BASEBALL_CAP_V01", "Street Baseball Cap", render_dist=0.72, target_z=0.08)


# ==============================================================================
# 4. BUCKET HAT (PIKU_HEAD_BUCKET_HAT_V01)
# ==============================================================================
def build_bucket_hat():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_BUCKET_HAT_V01")
    bpy.context.scene.collection.children.link(col)

    mat_yellow = make_pbr_mat("BucketYellow", "#FCE494", roughness=0.84, bump_scale=65.0, bump_strength=0.08)
    mat_mint = make_pbr_mat("BucketMint", "#A8E0C2", roughness=0.80, bump_scale=60.0, bump_strength=0.07)
    mat_petal = make_pbr_mat("DaisyWhite", "#FAF4EA", roughness=0.78, bump_strength=0.03)
    mat_coral = make_pbr_mat("DaisyCoral", "#F27D6D", roughness=0.68, bump_strength=0.03)

    # Soft sloped bucket hat with quilted horizontal brim ridges & mint underside!
    profile = [
        (0.145, 0.055), (0.215, 0.008), (0.242, 0.000), (0.246, 0.007),
        (0.222, 0.024), (0.195, 0.044), (0.168, 0.068),
        (0.156, 0.080), (0.150, 0.115), (0.140, 0.158), (0.120, 0.172), (0.065, 0.174), (0.003, 0.173)
    ]
    def deform_bucket(r, z, ang):
        # Gentle soft cloth wobble on brim + concentric quilt lines
        wobble = 0.005 * math.sin(3.0 * ang + 0.5) if r > 0.18 else 0.0
        quilt = 0.002 * math.sin(r * 140.0) if (r > 0.165 and z < 0.065) else 0.0
        return r, z + wobble + quilt, 0.0, 0.0

    hat = make_lathe_mesh("Bucket_Body", profile, segs=64, deform_fn=deform_bucket)
    hat.data.materials.append(mat_yellow)  # 0
    hat.data.materials.append(mat_mint)    # 1
    # Mint underside + mint brim trim!
    for poly in hat.data.polygons:
        if poly.normal.z < -0.35 or poly.center.z < 0.011:
            poly.material_index = 1
    link_to_col(hat, col)

    # Mint fabric ribbon band around lower crown
    band_prof = [(0.156, 0.068), (0.163, 0.072), (0.159, 0.104), (0.151, 0.106)]
    band = make_lathe_mesh("Bucket_MintBand", band_prof, segs=64)
    band.data.materials.append(mat_mint)
    link_to_col(band, col)

    # Two cute 3D daisies perched on front-right of crown!
    for idx, (ang, z_off, sc) in enumerate([(-math.pi * 0.43, 0.118, 1.15), (-math.pi * 0.27, 0.095, 0.92)]):
        r = 0.158
        objs = make_daisy(f"Daisy_{idx}", col, mat_petal, mat_coral, scale=sc)
        rot = Euler((math.radians(-12.0), 0.0, ang + math.pi * 0.5), "XYZ").to_matrix().to_4x4()
        loc = Vector((r * math.cos(ang), r * math.sin(ang), z_off))
        for o in objs:
            o.matrix_world = Matrix.Translation(loc) @ rot @ o.matrix_world

    return join_and_finalize(col, "PIKU_HEAD_BUCKET_HAT_V01", "Pastel Daisy Bucket Hat", render_dist=0.72, target_z=0.09)


# ==============================================================================
# 5. STARLIGHT MINI CROWN (PIKU_HEAD_STAR_CROWN_V01)
# ==============================================================================
def build_starlight_crown():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_STAR_CROWN_V01")
    bpy.context.scene.collection.children.link(col)

    mat_gold = make_pbr_mat("CrownRoseGold", "#E8B878", roughness=0.28, metallic=0.86, bump_strength=0.02)
    mat_amethyst = make_pbr_mat("CrownAmethyst", "#7B45A8", roughness=0.14, metallic=0.05, bump_strength=0.0, emission_hex="#6D35A0", emission_strength=0.28)
    mat_turq = make_pbr_mat("CrownTurquoise", "#45D4C8", roughness=0.14, metallic=0.05, bump_strength=0.0, emission_hex="#45D4C8", emission_strength=0.35)

    # Sculpted 5-spire flared royal mini crown (hollow ring!)
    segs = 80
    rows = 12
    bm = bmesh.new()
    grid_out = []
    grid_in = []
    for r_i in range(rows):
        u = r_i / (rows - 1)
        row_o = []
        row_i = []
        for s_i in range(segs):
            ang = 2.0 * math.pi * s_i / segs
            # 5 spires, tallest at front (-pi/2)
            rel_a = ang + math.pi * 0.5
            spire_wave = (0.5 + 0.5 * math.cos(5.0 * rel_a)) ** 2.2
            front_boost = 1.0 + 0.25 * math.cos(rel_a)
            top_z = 0.068 + 0.082 * spire_wave * front_boost
            z = u * top_z
            r_outer = 0.118 + 0.036 * (u ** 1.15)
            # Lower rolled lip
            if u < 0.18:
                r_outer += 0.008 * math.sin((u / 0.18) * math.pi)
            thick = 0.015
            row_o.append(bm.verts.new((r_outer * math.cos(ang), r_outer * math.sin(ang), z)))
            row_i.append(bm.verts.new(((r_outer - thick) * math.cos(ang), (r_outer - thick) * math.sin(ang), z)))
        grid_out.append(row_o)
        grid_in.append(row_i)

    for r_i in range(rows - 1):
        for s_i in range(segs):
            ns = (s_i + 1) % segs
            bm.faces.new((grid_out[r_i][s_i], grid_out[r_i][ns], grid_out[r_i+1][ns], grid_out[r_i+1][s_i]))
            bm.faces.new((grid_in[r_i][ns], grid_in[r_i][s_i], grid_in[r_i+1][s_i], grid_in[r_i+1][ns]))
    # Top & bottom rims
    for s_i in range(segs):
        ns = (s_i + 1) % segs
        bm.faces.new((grid_out[-1][s_i], grid_out[-1][ns], grid_in[-1][ns], grid_in[-1][s_i]))
        bm.faces.new((grid_in[0][s_i], grid_in[0][ns], grid_out[0][ns], grid_out[0][s_i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Crown_Band_Data")
    bm.to_mesh(me)
    bm.free()
    crown = bpy.data.objects.new("Crown_Band", me)
    crown.data.materials.append(mat_gold)
    smooth_shade(crown)
    link_to_col(crown, col)

    # 5 gold tip orbs + 5 alternating faceted diamond gemstones!
    for k in range(5):
        ang = -math.pi * 0.5 + 2.0 * math.pi * k / 5.0
        rel_a = ang + math.pi * 0.5
        front_boost = 1.0 + 0.25 * math.cos(rel_a)
        tip_z = 0.068 + 0.082 * front_boost + 0.012
        r_tip = 0.148
        orb_r = 0.017 if k == 0 else 0.014
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=orb_r, location=(r_tip * math.cos(ang), r_tip * math.sin(ang), tip_z))
        orb = bpy.context.active_object
        orb.data.materials.append(mat_gold)
        smooth_shade(orb)
        link_to_col(orb, col)

        # Faceted diamond gem centered on each spire!
        gem_z = 0.056 + (0.012 if k == 0 else 0.0)
        gem_r = 0.138
        gem_scale = (0.022, 0.014, 0.032) if k == 0 else (0.017, 0.012, 0.025)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0, location=(gem_r * math.cos(ang), gem_r * math.sin(ang), gem_z))
        gem = bpy.context.active_object
        gem.scale = gem_scale
        gem.rotation_euler = (0.0, 0.0, ang + math.pi * 0.5)
        bpy.ops.object.transform_apply(scale=True)
        gem.data.materials.append(mat_amethyst if k % 2 == 0 else mat_turq)
        # Keep gems crisp flat-shaded!
        for p in gem.data.polygons:
            p.use_smooth = False
        link_to_col(gem, col)

        # Small round gem in each valley between spires
        vang = ang + math.pi / 5.0
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.010, location=(0.130 * math.cos(vang), 0.130 * math.sin(vang), 0.036))
        vgem = bpy.context.active_object
        vgem.data.materials.append(mat_turq if k % 2 == 0 else mat_amethyst)
        link_to_col(vgem, col)

    return join_and_finalize(col, "PIKU_HEAD_STAR_CROWN_V01", "Starlight Mini Crown", render_dist=0.58, target_z=0.08)


# ==============================================================================
# 6. WOODLAND FLOWER CROWN (PIKU_HEAD_FLOWER_CROWN_V01)
# ==============================================================================
def build_flower_crown():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_FLOWER_CROWN_V01")
    bpy.context.scene.collection.children.link(col)

    mat_vine = make_pbr_mat("FlowerVine", "#557A42", roughness=0.82, bump_scale=50.0, bump_strength=0.10)
    mat_leaf = make_pbr_mat("FlowerLeaf", "#7EB05B", roughness=0.76, bump_scale=45.0, bump_strength=0.07)
    mat_peach = make_pbr_mat("FlowerPeach", "#F7A68E", roughness=0.74, bump_strength=0.03)
    mat_cream = make_pbr_mat("FlowerCream", "#FAF2E3", roughness=0.76, bump_strength=0.03)
    mat_blue = make_pbr_mat("FlowerSkyBlue", "#9BCDF0", roughness=0.74, bump_strength=0.03)
    mat_center = make_pbr_mat("FlowerGoldCenter", "#F5B841", roughness=0.70, bump_scale=70.0, bump_strength=0.12)

    # Braided 3-strand vine ring!
    segs = 72
    for strand in range(3):
        bm = bmesh.new()
        rings = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            phase = 8.0 * ang + strand * 2.0 * math.pi / 3.0
            rc = 0.148 + 0.011 * math.cos(phase)
            zc = 0.036 + 0.011 * math.sin(phase)
            nx, ny = math.cos(ang), math.sin(ang)
            ring = []
            for j in range(8):
                ba = 2.0 * math.pi * j / 8.0
                rad = 0.010
                ring.append(bm.verts.new((rc * nx + rad * math.cos(ba) * nx, rc * ny + rad * math.cos(ba) * ny, zc + rad * math.sin(ba))))
            rings.append(ring)
        for i in range(segs):
            r0, r1 = rings[i], rings[(i + 1) % segs]
            for j in range(8):
                nj = (j + 1) % 8
                bm.faces.new((r0[j], r0[nj], r1[nj], r1[j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"Vine_{strand}")
        bm.to_mesh(me)
        bm.free()
        vo = bpy.data.objects.new(f"Vine_{strand}", me)
        smooth_shade(vo)
        vo.data.materials.append(mat_vine)
        link_to_col(vo, col)

    # 16 sculpted leaves tucked around the vine circlet
    for i in range(16):
        ang = 2.0 * math.pi * i / 16.0
        r = 0.156
        z = 0.042 + 0.016 * (1 if i % 2 == 0 else -1)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.022, location=(r * math.cos(ang), r * math.sin(ang), z))
        lf = bpy.context.active_object
        lf.scale = (0.55, 0.22, 1.35)
        bpy.ops.object.transform_apply(scale=True)
        lf.rotation_euler = (math.radians(35.0 if i % 2 == 0 else -25.0), math.radians(25.0 if i % 2 == 0 else -25.0), ang + math.pi * 0.5)
        lf.data.materials.append(mat_leaf)
        smooth_shade(lf)
        link_to_col(lf, col)

    # 8 plump sculpted blossoms around crown (peach, cream, sky-blue alternating!)
    mats_fl = [mat_cream, mat_peach, mat_blue, mat_cream, mat_peach, mat_blue, mat_peach, mat_cream]
    for i in range(8):
        ang = -math.pi * 0.5 + 2.0 * math.pi * i / 8.0
        r = 0.164
        z = 0.048 + 0.010 * math.sin(i * 1.7)
        sc = 1.25 if i in (0, 1, 7) else 1.05
        objs = make_flower(f"Blossom_{i}", col, mats_fl[i], mat_center, petals=7, scale=sc)
        rot = Euler((math.radians(-18.0), 0.0, ang + math.pi * 0.5), "XYZ").to_matrix().to_4x4()
        loc = Vector((r * math.cos(ang), r * math.sin(ang), z))
        for o in objs:
            o.matrix_world = Matrix.Translation(loc) @ rot @ o.matrix_world

    return join_and_finalize(col, "PIKU_HEAD_FLOWER_CROWN_V01", "Woodland Flower Crown", render_dist=0.62, target_z=0.05)


# ==============================================================================
# 7. WIZARD HAT (PIKU_HEAD_WIZARD_HAT_V01)
# ==============================================================================
def build_wizard_hat():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_WIZARD_HAT_V01")
    bpy.context.scene.collection.children.link(col)

    mat_indigo = make_pbr_mat("WizardIndigoVelvet", "#2A2557", roughness=0.85, bump_scale=60.0, bump_strength=0.08, sheen=0.55)
    mat_under = make_pbr_mat("WizardVioletUnder", "#4E347A", roughness=0.86, bump_scale=55.0, bump_strength=0.07, sheen=0.45)
    mat_gold = make_pbr_mat("WizardGoldBand", "#F4C95D", roughness=0.42, metallic=0.55, bump_strength=0.02)
    mat_star = make_pbr_mat("WizardGoldStar", "#F7D469", roughness=0.32, metallic=0.68, bump_strength=0.02, emission_hex="#F7D469", emission_strength=0.18)

    # Wide wavy brim + tall bent & curled plush wizard cone!
    segs = 64
    profile_brim = [
        (0.132, 0.008), (0.155, 0.004), (0.220, 0.000), (0.285, 0.012),
        (0.292, 0.020), (0.282, 0.026), (0.220, 0.018), (0.160, 0.030), (0.146, 0.044)
    ]
    def deform_wbrim(r, z, ang):
        wave = 0.022 * math.sin(2.0 * ang + 0.6) + 0.010 * math.cos(3.0 * ang) if r > 0.165 else 0.0
        return r, z + wave, 0.0, 0.0

    brim = make_lathe_mesh("Wizard_Brim", profile_brim, segs=segs, deform_fn=deform_wbrim)
    brim.data.materials.append(mat_indigo)
    brim.data.materials.append(mat_under)
    for poly in brim.data.polygons:
        if poly.normal.z < -0.35:
            poly.material_index = 1
    link_to_col(brim, col)

    # Tall curved-tip wizard cone built along a playful S-curve spine!
    bm = bmesh.new()
    rings = []
    n_steps = 26
    for k in range(n_steps):
        u = k / (n_steps - 1)  # 0=base, 1=curled tip
        # Spine leans gracefully to +X and curls playfully at tip!
        if u < 0.72:
            s = u / 0.72
            cx = 0.085 * (s ** 1.9)
            cy = 0.025 * (s ** 1.5)
            cz = 0.036 + 0.285 * s
        else:
            s = (u - 0.72) / 0.28
            cx = 0.085 + 0.105 * s + 0.025 * math.sin(s * math.pi)
            cy = 0.025 + 0.015 * s
            cz = 0.321 - 0.085 * (s ** 1.4) + 0.022 * math.sin(s * math.pi * 1.3)
        rad = max(0.004, 0.148 * ((1.0 - u) ** 0.92))
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            # Soft cloth wrinkle folds
            fold = 1.0 + 0.035 * math.sin(5.0 * ang + u * 4.0) * math.sin(u * math.pi)
            ring.append(bm.verts.new((cx + rad * fold * math.cos(ang), cy + rad * fold * math.sin(ang), cz)))
        rings.append(ring)
    for k in range(n_steps - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Wizard_Cone_Data")
    bm.to_mesh(me)
    bm.free()
    cone = bpy.data.objects.new("Wizard_Cone", me)
    cone.data.materials.append(mat_indigo)
    smooth_shade(cone)
    link_to_col(cone, col)

    # Gold ribbon band around base of cone
    band = make_lathe_mesh("Wizard_GoldBand", [(0.146, 0.044), (0.153, 0.048), (0.145, 0.086), (0.138, 0.088)], segs=64)
    band.data.materials.append(mat_gold)
    link_to_col(band, col)

    # 3D Gold Buckle at front (-Y)
    for bx, bz, sx, sz in [(-0.024, 0.066, 0.010, 0.056), (0.024, 0.066, 0.010, 0.056), (0.0, 0.090, 0.056, 0.010), (0.0, 0.042, 0.056, 0.010)]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(bx, -0.153, bz))
        bar = bpy.context.active_object
        bar.scale = (sx, 0.014, sz)
        bpy.ops.object.transform_apply(scale=True)
        bar.data.materials.append(mat_gold)
        link_to_col(bar, col)

    # 3D Gold Crescent Moon on front of cone!
    bm_m = bmesh.new()
    m_pts = 18
    for i in range(m_pts):
        t = i / (m_pts - 1)
        a_out = math.radians(-110 + 220 * t)
        r_out = 0.042
        r_in = 0.024 + 0.018 * abs(2.0 * t - 1.0)
        xo, zo = r_out * math.cos(a_out), r_out * math.sin(a_out)
        xi, zi = (r_out - r_in * 0.7) * math.cos(a_out) + 0.014, (r_out - r_in * 0.7) * math.sin(a_out)
        if i == 0:
            prev = (bm_m.verts.new((xo, -0.008, zo)), bm_m.verts.new((xo, 0.008, zo)))
        else:
            cur = (bm_m.verts.new((xo, -0.008, zo)), bm_m.verts.new((xo, 0.008, zo)))
            bm_m.faces.new((prev[0], cur[0], cur[1], prev[1]))
            prev = cur
    bm_m.free()
    # Cleaner crescent via curved tube arc
    bm_c = bmesh.new()
    c_rings = []
    for i in range(17):
        t = i / 16.0
        a = math.radians(40 + 235 * t)
        rad = 0.011 * math.sin(t * math.pi) ** 0.65 + 0.0015
        cx = 0.032 * math.cos(a)
        cz = 0.032 * math.sin(a)
        ring = []
        for j in range(10):
            ba = 2.0 * math.pi * j / 10.0
            ring.append(bm_c.verts.new((cx + rad * math.cos(ba) * math.cos(a), rad * math.sin(ba), cz + rad * math.cos(ba) * math.sin(a))))
        c_rings.append(ring)
    for i in range(16):
        for j in range(10):
            nj = (j + 1) % 10
            bm_c.faces.new((c_rings[i][j], c_rings[i][nj], c_rings[i+1][nj], c_rings[i+1][j]))
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    me_c = bpy.data.meshes.new("Wizard_Crescent_Data")
    bm_c.to_mesh(me_c)
    bm_c.free()
    cresc = bpy.data.objects.new("Wizard_Crescent", me_c)
    cresc.location = (-0.010, -0.102, 0.175)
    cresc.rotation_euler = (math.radians(-22.0), 0.0, 0.0)
    cresc.data.materials.append(mat_star)
    smooth_shade(cresc)
    link_to_col(cresc, col)

    # 6 golden 4-point stars on cone & brim
    star_spots = [
        (0.068, -0.075, 0.215, -24, 30, 0.022),
        (-0.072, -0.088, 0.135, -20, -35, 0.019),
        (0.075, -0.095, 0.130, -22, 35, 0.020),
        (-0.085, -0.215, 0.022, -78, -20, 0.020),
        (0.095, -0.205, 0.024, -76, 20, 0.018),
        (0.025, 0.085, 0.195, 22, 180, 0.020),
    ]
    for idx, (sx, sy, sz, rx, rz, sr) in enumerate(star_spots):
        st = make_star_mesh(f"WizStar_{idx}", points=4, outer_r=sr, inner_r=sr * 0.36, thickness=0.008)
        st.location = (sx, sy, sz)
        st.rotation_euler = (math.radians(rx), 0.0, math.radians(rz))
        st.data.materials.append(mat_star)
        link_to_col(st, col)

    return join_and_finalize(col, "PIKU_HEAD_WIZARD_HAT_V01", "Midnight Star Wizard Hat", render_dist=0.82, target_z=0.14)


# ==============================================================================
# 8. ARTIST BERET (PIKU_HEAD_COZY_BERET_V01)
# ==============================================================================
def build_artist_beret():
    clear_scene()
    col = bpy.data.collections.new("PIKU_HEAD_COZY_BERET_V01")
    bpy.context.scene.collection.children.link(col)

    mat_velvet = make_pbr_mat("BeretCrimsonVelvet", "#C43D42", roughness=0.88, bump_scale=75.0, bump_strength=0.10, sheen=0.65)
    mat_band = make_pbr_mat("BeretInnerBand", "#9A2C30", roughness=0.90, bump_scale=65.0, bump_strength=0.08)
    mat_gold = make_pbr_mat("BeretGoldLeaf", "#F2BE54", roughness=0.30, metallic=0.78, bump_strength=0.03)

    # Plump tucked velvet beret with soft natural radial folds & subtle slouch!
    profile = [
        (0.128, 0.005), (0.142, 0.000), (0.148, 0.024),
        (0.198, 0.036), (0.214, 0.068), (0.200, 0.108),
        (0.155, 0.138), (0.090, 0.150), (0.025, 0.152), (0.003, 0.150)
    ]
    def deform_beret(r, z, ang):
        # Natural cloth puff folds around circumference + cozy artistic slouch to side
        fold = 0.009 * math.sin(5.0 * ang + 0.4) * (r / 0.21) if z > 0.03 else 0.0
        slouch_x = 0.016 * (z / 0.15)
        slouch_z = -0.012 * math.cos(ang - 0.3) * (r / 0.21) if z > 0.03 else 0.0
        return r + fold, z + slouch_z, slouch_x, 0.0

    beret = make_lathe_mesh("Beret_Body", profile, segs=72, deform_fn=deform_beret)
    beret.data.materials.append(mat_velvet)
    beret.data.materials.append(mat_band)
    for poly in beret.data.polygons:
        if poly.center.z < 0.026:
            poly.material_index = 1
    link_to_col(beret, col)

    # Cute curved velvet stem on top
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.011, depth=0.042, location=(0.018, 0.0, 0.165), rotation=(0.15, 0.28, 0.0))
    stem = bpy.context.active_object
    stem.data.materials.append(mat_velvet)
    smooth_shade(stem)
    link_to_col(stem, col)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.013, location=(0.024, -0.003, 0.184))
    tip = bpy.context.active_object
    tip.data.materials.append(mat_velvet)
    smooth_shade(tip)
    link_to_col(tip, col)

    # Sculpted 3D Golden Autumn-Leaf Enamel Pin on front-right!
    pin_ang = -math.pi * 0.34
    pin_loc = Vector((0.198 * math.cos(pin_ang) + 0.008, 0.198 * math.sin(pin_ang), 0.058))
    pin_rot = Euler((math.radians(-18.0), 0.0, pin_ang + math.pi * 0.5), "XYZ").to_matrix().to_4x4()
    # 5 overlapping sculpted leaf lobes
    lobe_specs = [
        (0.0, 0.018, 0.0, 0.013, 0.032),
        (-0.016, 0.006, 38.0, 0.011, 0.025),
        (0.016, 0.006, -38.0, 0.011, 0.025),
        (-0.014, -0.010, 75.0, 0.008, 0.017),
        (0.014, -0.010, -75.0, 0.008, 0.017),
    ]
    for idx, (lx, lz, lrot, rx, rz) in enumerate(lobe_specs):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1.0)
        lb = bpy.context.active_object
        lb.scale = (rx, 0.006, rz)
        bpy.ops.object.transform_apply(scale=True)
        local_m = Matrix.Translation(Vector((lx, 0.0, lz))) @ Euler((0.0, math.radians(lrot), 0.0), "XYZ").to_matrix().to_4x4()
        lb.matrix_world = Matrix.Translation(pin_loc) @ pin_rot @ local_m
        lb.data.materials.append(mat_gold)
        smooth_shade(lb)
        link_to_col(lb, col)

    return join_and_finalize(col, "PIKU_HEAD_COZY_BERET_V01", "Terracotta Artist Beret", render_dist=0.68, target_z=0.08)


BUILDERS = {
    "explorer_hat": build_explorer_hat,
    "cozy_beanie": build_pom_beanie,
    "baseball_cap": build_baseball_cap,
    "bucket_hat": build_bucket_hat,
    "star_crown": build_starlight_crown,
    "flower_crown": build_flower_crown,
    "wizard_hat": build_wizard_hat,
    "cozy_beret": build_artist_beret,
}
