# Blender scene for the Test Hill render test: a desert market corner.
# usage: bpyenv/bin/python scene.py <out.png> <samples> <shot> [w h]
import os
ASSETS = os.environ.get('DOOZIE_ASSETS', os.path.expanduser('~/doozie-assets'))
import bpy, sys, math, random, time, os, glob
from mathutils import Vector, Euler

A = ASSETS + '/ph'
out, samples, shot = sys.argv[1], int(sys.argv[2]), sys.argv[3]
W, H = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1600, 900)
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- materials ----------
def img(path, non_color=False):
    im = bpy.data.images.load(path, check_existing=True)
    if non_color: im.colorspace_settings.name = 'Non-Color'
    return im

B = ASSETS + '/baked'
def pbr(name, tex, scale=1.0, res=1024):
    """Baked texture set (diff / arm / normal) -> Principled BSDF, in a shape the glTF exporter keeps."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, 1)
    L.new(tc.outputs['UV'], mp.inputs['Vector'])
    def tx(k, nc):
        t = N.new('ShaderNodeTexImage'); t.image = img(f'{B}/{tex}/{k}_{res}.jpg', nc); L.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    L.new(tx('diff', False).outputs['Color'], bsdf.inputs['Base Color'])
    sp = N.new('ShaderNodeSeparateColor'); L.new(tx('arm', True).outputs['Color'], sp.inputs['Color'])
    L.new(sp.outputs['Green'], bsdf.inputs['Roughness']); L.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
    nmap = N.new('ShaderNodeNormalMap'); L.new(tx('nor', True).outputs['Color'], nmap.inputs['Color']); L.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
    return m

def link(o):
    sc.collection.objects.link(o); return o

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True

def uv_box(o, size=1.0):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=size); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)

# ---------- import Poly Haven models ----------
def ph(asset, loc, rot=0.0, s=1.0, keep=None, tilt=(0, 0)):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(f'{A}/{asset}/2k/*.gltf')[0])
    new = [o for o in bpy.data.objects if o not in before]
    names = [o.name for o in new if o.parent is None]
    for o in new:
        if keep and o.type == 'MESH' and not any(k in o.name for k in keep): bpy.data.objects.remove(o, do_unlink=True)
    roots = [bpy.data.objects[n] for n in names if n in bpy.data.objects]
    for r in roots:
        r.location = Vector(loc) + r.location * s; r.rotation_euler = Euler((tilt[0], tilt[1], rot)); r.scale = (s, s, s)
    return roots

# ---------- ground: soft sand with wind ripples ----------
bpy.ops.mesh.primitive_grid_add(x_subdivisions=300, y_subdivisions=300, size=80)
g = bpy.context.object; g.name = 'sand'
tex = bpy.data.textures.new('dune', 'CLOUDS'); tex.noise_scale = 9; tex.noise_depth = 2
md = g.modifiers.new('dune', 'DISPLACE'); md.texture = tex; md.strength = 1.1; md.mid_level = 0.5
rip = bpy.data.textures.new('ripple', 'WOOD'); rip.wood_type = 'BANDNOISE'; rip.noise_scale = 0.35; rip.turbulence = 3
md2 = g.modifiers.new('ripple', 'DISPLACE'); md2.texture = rip; md2.strength = 0.025; md2.texture_coords = 'GLOBAL'
smooth(g)
g.data.materials.append(pbr('sand', 'sand', scale=14))

# flattened market floor (packed sand) round the stall
def ground_z(x, y): return 0.0

G0 = set(bpy.data.objects)
# ---------- hero: market stall ----------
wood = pbr('post wood', 'post_wood', 1.0, 512)
planks = pbr('table planks', 'table_planks', 0.6)
cloth = pbr('awning', 'awning', 1.0)
cloth.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = 0.4
stone = pbr('wall stone', 'wall_stone', 1.0)

SX, SY = 3.6, 2.2   # stall footprint
def post(x, y, h, r=0.055):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=r, depth=h, location=(x, y, h / 2))
    o = bpy.context.object
    o.rotation_euler = (random.uniform(-0.02, 0.02), random.uniform(-0.02, 0.02), random.uniform(0, 3))
    bev = o.modifiers.new('b', 'BEVEL'); bev.width = 0.01; bev.segments = 2
    uv_box(o, 0.6); o.data.materials.append(wood); smooth(o); return o
def beam(a, b, r=0.045):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    uv_box(o, 0.6); o.data.materials.append(wood); smooth(o); return o

front, back = 2.15, 2.6
for x in (-SX / 2, SX / 2):
    post(x, -SY / 2, front); post(x, SY / 2, back)
    beam((x, -SY / 2, front - 0.05), (x, SY / 2, back - 0.05))
beam((-SX / 2, -SY / 2, front - 0.05), (SX / 2, -SY / 2, front - 0.05))
beam((-SX / 2, SY / 2, back - 0.05), (SX / 2, SY / 2, back - 0.05))

# table: plank top on trestles
def box(name, loc, dim, mat, bevel=0.01, uv=0.5, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot); o = bpy.context.object; o.name = name
    o.scale = (dim[0] / 2, dim[1] / 2, dim[2] / 2); bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 2
    uv_box(o, uv); o.data.materials.append(mat); return o
for i in range(5):  # five loose planks with small gaps and offsets
    box(f'plank{i}', (random.uniform(-0.03, 0.03), -0.55 + i * 0.205, 0.86 + random.uniform(-0.004, 0.004)),
        (3.2 + random.uniform(-0.05, 0.05), 0.195, 0.035), planks, 0.006, 0.8, (0, 0, random.uniform(-0.006, 0.006)))
for x in (-1.25, 1.25):
    for s in (-1, 1):
        box('leg', (x, s * 0.35, 0.42), (0.07, 0.07, 0.86), wood, 0.008, 0.5, (s * 0.25, 0, 0))
    box('rail', (x, 0, 0.78), (0.06, 1.0, 0.07), wood, 0.008)

# awning: striped linen that sags between the beams and hangs in a scalloped valance at the front
bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=50, size=1)
aw = bpy.context.object; aw.name = 'awning'
for v in aw.data.vertices:
    u, w = v.co.x + 0.5, v.co.y + 0.5
    x = (u - 0.5) * (SX + 0.25); y = -SY / 2 - 0.12 + w * (SY + 0.24)
    z = front + 0.02 + w * (back - front) - 0.16 * math.sin(math.pi * w) * (0.6 + 0.4 * math.sin(math.pi * u)) \
        - 0.05 * abs(math.sin(u * math.pi * 3))  # dips between the three rafter spans
    v.co = (x, y, z)
aw.data.materials.append(cloth)
so = aw.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.008
aw.modifiers.new('sub', 'SUBSURF').levels = 1
smooth(aw)
# valance flap
bpy.ops.mesh.primitive_grid_add(x_subdivisions=120, y_subdivisions=8, size=1)
va = bpy.context.object; va.name = 'valance'
for v in va.data.vertices:
    u, w = v.co.x + 0.5, v.co.y + 0.5
    drop = 0.32 + 0.07 * math.cos(u * math.pi * 2 * 9)   # scallops
    x = (u - 0.5) * (SX + 0.25); z = front + 0.02 - (1 - w) * drop
    y = -SY / 2 - 0.12 - 0.02 * (1 - w) + 0.01 * math.sin(u * 37)
    v.co = (x, y, z)
    if (1 - w) * drop > 0.25 + 0.07 * math.cos(u * math.pi * 2 * 9): pass
va.data.materials.append(cloth); va.modifiers.new('s', 'SOLIDIFY').thickness = 0.006; smooth(va)

# guy ropes to stakes
rope = bpy.data.materials.new('rope'); rope.use_nodes = True
rb = rope.node_tree.nodes['Principled BSDF']; rb.inputs['Base Color'].default_value = (0.30, 0.22, 0.13, 1); rb.inputs['Roughness'].default_value = 0.9
def rope_line(a, b, sag=0.08):
    cu = bpy.data.curves.new('rope', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.008; cu.bevel_resolution = 2
    sp = cu.splines.new('POLY'); n = 12; sp.points.add(n - 1)
    for i in range(n):
        t = i / (n - 1); p = Vector(a).lerp(Vector(b), t); p.z -= sag * math.sin(math.pi * t)
        sp.points[i].co = (*p, 1)
    o = link(bpy.data.objects.new('rope', cu)); o.data.materials.append(rope); return o
for x in (-SX / 2, SX / 2):
    sx = x * 1.45
    rope_line((x, -SY / 2, front - 0.05), (sx, -SY / 2 - 1.1, 0.05))
    box('stake', (sx, -SY / 2 - 1.1, 0.1), (0.04, 0.04, 0.3), wood, 0.004, 0.5, (0.4, 0, 0))

# ---------- display: wares on the table ----------
top = 0.86 + 0.018
WARES = []   # everything that goes in the stall's game model
def ware(*a, **k): r = ph(*a, **k); WARES.extend(r); return r
ware('brass_pot_01', (-1.2, -0.3, top), 0.4)
ware('brass_pot_01', (-0.85, 0.0, top), 2.0, 0.8)
ware('brass_goblets', (-0.5, -0.35, top), 0.3)
ware('metal_jug', (-0.12, -0.05, top), 1.0)
ware('jug_01', (0.15, -0.38, top), 2.6)
ware('ceramic_vase_02', (0.4, 0.12, top), 2.2, 1.1)
ware('wooden_bowl_02', (0.55, -0.35, top), 0.5, 1.3)
ware('wicker_basket_02', (0.95, -0.2, top), 0.3, keep=['base'])
ware('wicker_basket_01', (1.3, 0.2, top), 1.9)
# big clay storage pots on the sand in front
ware('planter_pot_clay', (-1.55, -1.3, 0), 0.0, 2.4)
ware('planter_pot_clay', (-1.0, -1.5, 0), 1.1, 1.8)
ware('ceramic_pot', (-0.35, -1.45, 0), 0.6, 1.0)
ware('brass_pot_01', (0.15, -1.55, 0), 0.9, 1.3)

STALL = [o for o in bpy.data.objects if o not in G0]
# ---------- supporting: crates and barrels ----------
ph('wooden_crate_02', (2.35, -0.6, 0), 1.65, keep=['crate'])
ph('wooden_crate_02', (2.45, -0.55, 0.46), 1.5)
ph('wooden_barrels_01', (2.6, 1.7, 0), 0.9, keep=['barrel01'])
ph('wooden_barrels_01', (3.4, 1.2, 0), 2.1, keep=['barrel02'])

# low sandstone wall behind
for i in range(6):
    box(f'wall{i}', (-4.0 + i * 1.6, 3.6 + random.uniform(-0.05, 0.05), 0.45 + random.uniform(-0.05, 0.05)),
        (1.55, 0.55, 0.9 + random.uniform(-0.15, 0.1)), stone, 0.03, 1.2, (0, 0, random.uniform(-0.03, 0.03)))

# ---------- background: desert plants and rocks ----------
ph('namaqualand_boulder_02', (-6.5, 5.5, -0.2), 0.7, 1.8)
ph('namaqualand_boulder_02', (7.5, 7.0, -0.3), 2.4, 2.6)
ph('quiver_tree_02', (-4.6, 6.2, 0), 0.4, 3.2)
ph('quiver_tree_02', (5.2, 4.6, 0), 2.0, 2.4)
for i, (x, y) in enumerate([(-3.0, 4.6), (1.2, 4.5), (3.8, 3.4), (-5.6, 2.4), (6.4, 2.0), (-7.4, 0.5)]):
    ph('wild_rooibos_bush', (x, y, 0), random.uniform(0, 6), random.uniform(1.0, 1.6))

# ---------- light: desert sky + low sun ----------
wd = bpy.data.worlds.new('sky'); sc.world = wd; wd.use_nodes = True
en = wd.node_tree.nodes.new('ShaderNodeTexEnvironment'); en.image = img(f'{A}/hdri/goegap_road_2k.hdr')
bg = wd.node_tree.nodes['Background']; bg.inputs['Strength'].default_value = 1.0
mapn = wd.node_tree.nodes.new('ShaderNodeMapping'); tcw = wd.node_tree.nodes.new('ShaderNodeTexCoord')
mapn.inputs['Rotation'].default_value = (0, 0, math.radians(200))
wd.node_tree.links.new(tcw.outputs['Generated'], mapn.inputs['Vector']); wd.node_tree.links.new(mapn.outputs['Vector'], en.inputs['Vector'])
wd.node_tree.links.new(en.outputs['Color'], bg.inputs['Color'])
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.5; sun.angle = math.radians(0.8); sun.color = (1.0, 0.9, 0.76)
so_ = link(bpy.data.objects.new('sun', sun)); so_.rotation_euler = Euler((math.radians(58), 0, math.radians(-35)))

# ---------- camera ----------
cd = bpy.data.cameras.new('cam'); cam = link(bpy.data.objects.new('cam', cd)); sc.camera = cam
shots = {
    'hero':  ((-3.4, -6.6, 1.55), (0.2, 0.2, 1.0), 40, 6.8),   # eye level, photo
    'game':  ((-9.0, -17.0, 9.0), (0.4, 0.5, 0.6), 35, 0),     # roughly the game's chase-cam height and distance
    'close': ((-1.3, -2.2, 1.25), (-0.6, -0.2, 0.95), 50, 1.9),
}
p, t, lens, focus = shots[shot]
cam.location = p; cd.lens = lens
cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
if focus:
    cd.dof.use_dof = True; cd.dof.focus_distance = focus; cd.dof.aperture_fstop = 4.0

# ---------- export the stall as a light game model ----------
if os.environ.get('EXPORT'):
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lighten.py')).read())
    for o in list(STALL):
        if o.type == 'CURVE':   # ropes -> thin meshes
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            o.data.bevel_resolution = 0; bpy.ops.object.convert(target='MESH')
    for o in (aw, va):
        for md_ in list(o.modifiers): o.modifiers.remove(md_)
    for im in bpy.data.images:
        if im.filepath.startswith(B + '/awning/') and not 'diff' in im.filepath: im.scale(512, 512)
    lighten([o for o in STALL if o.name in bpy.data.objects], max_tris=1200, tex=256, keep_tex={'awning': 1024, 'table planks': 512, 'post wood': 256})
    bpy.ops.object.select_all(action='DESELECT')
    for o in STALL:
        if o.name in bpy.data.objects: o.select_set(True)
    out_glb(os.environ['EXPORT'] + '/market_stall.glb')
    sys.exit(0)

# ---------- render ----------
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = out
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=os.environ['SAVE_BLEND'])
t0 = time.time(); bpy.ops.render.render(write_still=True)
print('RENDER_SECONDS', round(time.time() - t0, 1), shot, W, H, samples)
