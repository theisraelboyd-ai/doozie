# A proper car wheel for the game: rubber tyre with a sidewall bulge and tread blocks, a five-spoke alloy rim,
# a brake disc and calliper. Radius 1, width 1 along X (the game scales it per car), axle on X.
# usage: bpyenv/bin/python wheel.py <out.glb> [render.png]
import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lighten.py')).read())
out = sys.argv[1]; shot = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat(name, col, rough, metal=0.0, cc=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if cc: b.inputs['Coat Weight'].default_value = cc
    m.use_backface_culling = True
    return m
rubber = mat('tyre rubber', (0.025, 0.025, 0.027), 0.82)
alloy = mat('rim alloy', (0.62, 0.63, 0.65), 0.28, 1.0)
dark = mat('rim dark', (0.08, 0.08, 0.09), 0.45, 0.6)
disc = mat('brake disc', (0.35, 0.34, 0.33), 0.5, 1.0)
red = mat('calliper', (0.55, 0.05, 0.04), 0.35, 0.2, 0.6)

def revolve(name, prof, segs, m):
    """prof: list of (x along axle, r) points; revolved round the X axis."""
    bm = bmesh.new(); rings = []
    for i in range(segs):
        a = 2 * math.pi * i / segs; ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((x, r * ca, r * sa)) for x, r in prof])
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % segs]
        for j in range(len(prof) - 1): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o

# tyre: section with a rounded shoulder, sidewall bulge and a bead that tucks into the rim
W = 0.5
tyre_prof = [(-W * 0.86, 0.66), (-W * 0.98, 0.74), (-W * 1.0, 0.84), (-W * 0.93, 0.93), (-W * 0.78, 0.975), (-W * 0.5, 0.985),
             (0, 0.988), (W * 0.5, 0.985), (W * 0.78, 0.975), (W * 0.93, 0.93), (W * 1.0, 0.84), (W * 0.98, 0.74), (W * 0.86, 0.66)]
tyre = revolve('tyre', tyre_prof, 56, rubber)
# tread blocks: two staggered rows of chunky lugs plus a centre rib
bm = bmesh.new()
def lug(a, x0, x1, h, wid):
    c, s = math.cos(a), math.sin(a); t = Vector((0, -s, c)); n = Vector((0, c, s))
    r0, r1 = 0.975, 0.975 + h
    pts = []
    for r in (r0, r1):
        for x in (x0, x1):
            for d in (-wid, wid): pts.append(bm.verts.new(Vector((x, 0, 0)) + n * r + t * d))
    v = pts
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): bm.faces.new([v[i] for i in f])
NL = int(os.environ.get('LUGS', 46)); LH = float(os.environ.get('LUG_H', 0.016))   # road tyre; LUGS=26 LUG_H=0.04 for off-road
for i in range(NL):
    a = 2 * math.pi * i / NL
    lug(a, -W * 0.8, -W * 0.12, LH, 0.042)
    lug(a + math.pi / NL, W * 0.12, W * 0.8, LH, 0.042)
me = bpy.data.meshes.new('tread'); bm.to_mesh(me); bm.free()
tread = bpy.data.objects.new('tread', me); sc.collection.objects.link(tread); me.materials.append(rubber)

# rim: barrel and lip, a hub cap, five spokes
rim_prof = [(-W * 0.86, 0.66), (-W * 0.9, 0.7), (-W * 0.84, 0.72), (-W * 0.7, 0.64), (W * 0.7, 0.64), (W * 0.84, 0.72), (W * 0.9, 0.7), (W * 0.86, 0.66)]
rim = revolve('rim', rim_prof, 48, alloy)
face = revolve('rim face', [(W * 0.62, 0.64), (W * 0.66, 0.6), (W * 0.62, 0.56)], 48, alloy)
hub = revolve('hub', [(W * 0.3, 0.0), (W * 0.62, 0.0), (W * 0.66, 0.12), (W * 0.6, 0.2), (W * 0.45, 0.24), (W * 0.3, 0.24)], 24, alloy)
cap = revolve('cap', [(W * 0.6, 0.0), (W * 0.67, 0.0), (W * 0.665, 0.08), (W * 0.62, 0.1)], 16, dark)
inner = revolve('rim inner', [(-W * 0.7, 0.62), (W * 0.62, 0.62)], 48, dark)
for i in range(5):
    a = 2 * math.pi * i / 5
    bpy.ops.mesh.primitive_cube_add(size=1)
    s = bpy.context.object; s.name = f'spoke{i}'
    s.scale = (0.11, 0.17, 0.38); bpy.ops.object.transform_apply(scale=True)
    for v in s.data.vertices:   # taper towards the rim and dish the spoke inwards
        t = v.co.z / 0.38 + 0.5
        v.co.y *= 1.0 - 0.35 * t
        v.co.x -= 0.05 * t * t
        v.co.z += 0.41
    bev = s.modifiers.new('b', 'BEVEL'); bev.width = 0.02; bev.segments = 2
    s.location = (W * 0.5, 0, 0); s.rotation_euler = (a, 0, 0)
    s.data.materials.append(alloy)
    for p in s.data.polygons: p.use_smooth = True
# brake disc and calliper, inside the rim
dsc = revolve('disc', [(-W * 0.12, 0.2), (-W * 0.12, 0.52), (W * 0.06, 0.52), (W * 0.06, 0.2)], 32, disc)
bpy.ops.mesh.primitive_cube_add(size=1); cal = bpy.context.object; cal.name = 'calliper'
cal.scale = (0.2, 0.14, 0.26); bpy.ops.object.transform_apply(scale=True)
cal.location = (-W * 0.03, -0.32, 0.36); cal.rotation_euler = (0.7, 0, 0)
b2 = cal.modifiers.new('b', 'BEVEL'); b2.width = 0.03; b2.segments = 2; cal.data.materials.append(red)

objs = [o for o in sc.objects if o.type == 'MESH']
for o in objs:   # every face pointing outwards (the game draws one side only)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
if shot:
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1)
    for e, rot in ((5, (0.7, 0.2, 0.6)), (2, (1.2, 0, -2.2))):
        L = bpy.data.lights.new('l', 'SUN'); L.energy = e; lo = bpy.data.objects.new('l', L); sc.collection.objects.link(lo); lo.rotation_euler = rot
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (3.2, -2.0, 1.2); cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cd.lens = 60
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 600; sc.view_settings.view_transform = 'AgX'
    sc.render.filepath = shot; bpy.ops.render.render(write_still=True)
# two draw calls per wheel: all the rubber in one material, every metal part in one vertex-coloured metal
metal = bpy.data.materials.new('wheel metal'); metal.use_nodes = True; metal.use_backface_culling = True
mb = metal.node_tree.nodes['Principled BSDF']; mb.inputs['Roughness'].default_value = 0.32; mb.inputs['Metallic'].default_value = 0.9
ca = metal.node_tree.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; metal.node_tree.links.new(ca.outputs['Color'], mb.inputs['Base Color'])
for o in objs:
    m = o.data.materials[0]
    col = m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
    at = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for d in at.data: d.color = (1, 1, 1, 1) if m is rubber else (col[0], col[1], col[2], 1)
    if m is not rubber: o.data.materials[0] = metal
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
out_glb(out, export_vertex_color='ACTIVE')
print('TRIS', tris(bpy.context.view_layer.objects.active))
