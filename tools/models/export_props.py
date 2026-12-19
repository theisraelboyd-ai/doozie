# Light game copies of single Poly Haven props. usage: export_props.py <outdir>
import os
ASSETS = os.environ.get('DOOZIE_ASSETS', os.path.expanduser('~/doozie-assets'))
import bpy, sys, glob, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lighten.py')).read())
OUT = sys.argv[1]
PROPS = [  # name, asset, keep, max tris per mesh, texture size
    ('crate', 'wooden_crate_02', None, 1500, 256),
    ('barrel', 'wooden_barrels_01', ['barrel01'], 1500, 256),
    ('clay_pot', 'planter_pot_clay', None, 1000, 256),
    ('boulder', 'namaqualand_boulder_02', None, 2500, 512),
    ('quiver_tree', 'quiver_tree_02', None, 5000, 512),
    ('bush', 'wild_rooibos_bush', ['bush_a', 'bush_b', 'bush_c'], 2000, 512),
]
for name, asset, keep, mt, tex in PROPS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glob.glob(f'{ASSETS}/ph/{asset}/2k/*.gltf')[0])
    for o in list(bpy.data.objects):
        if keep and o.type == 'MESH' and not any(k in o.name for k in keep): bpy.data.objects.remove(o, do_unlink=True)
    objs = list(bpy.data.objects)
    if name == 'barrel':
        for o in objs: o.location = (0, 0, 0)
    lighten(objs, mt, tex)
    for o in objs: o.select_set(True)
    out_glb(f'{OUT}/{name}.glb')

# the sand yard the corner stands on, with a low sandstone wall at the back (x along the road, -y away from it)
import math, random
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
B = ASSETS + '/baked'
def mat(name, tex, scale, res):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; bsdf = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, 1); L.new(tc.outputs['UV'], mp.inputs['Vector'])
    def tx(k, nc):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{B}/{tex}/{k}_1024.jpg')
        if nc: t.image.colorspace_settings.name = 'Non-Color'
        t.image.scale(res, res); L.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    L.new(tx('diff', False).outputs['Color'], bsdf.inputs['Base Color'])
    sp = N.new('ShaderNodeSeparateColor'); L.new(tx('arm', True).outputs['Color'], sp.inputs['Color']); L.new(sp.outputs['Green'], bsdf.inputs['Roughness'])
    nm = N.new('ShaderNodeNormalMap'); L.new(tx('nor', True).outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    m.use_backface_culling = True
    return m
sand = mat('yard sand', 'sand', 6, 512); stone = mat('yard wall', 'wall_stone', 1, 512)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=60, y_subdivisions=30, size=1)
g = bpy.context.object; g.scale = (30, 15, 1); bpy.ops.object.transform_apply(scale=True)
for v in g.data.vertices:  # flat where the stall stands, softly heaped towards the back and edges
    x, y = v.co.x, v.co.y
    e = max(abs(x) / 15, (7.5 - y) / 15)
    v.co.y -= 7.5
    v.co.z = 0.9 * max(0, e - 0.6) ** 1.5 * 4 * (0.6 + 0.4 * math.sin(x * 0.7) * math.cos(y * 0.5)) - 0.04
for p in g.data.polygons: p.use_smooth = True
g.data.materials.append(sand)
objs = [g]
for i in range(8):
    bpy.ops.mesh.primitive_cube_add(location=(-11.2 + i * 3.2, -13.2 + random.uniform(-0.1, 0.1), 0.5))
    o = bpy.context.object; o.scale = (1.55, 0.35, 0.5 + random.uniform(-0.12, 0.1)); o.rotation_euler.z = random.uniform(-0.03, 0.03)
    bpy.ops.object.transform_apply(scale=True)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.04; bv.segments = 2
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=1.2); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.materials.append(stone); objs.append(o)
for o in objs: o.select_set(True)
out_glb(f'{OUT}/market_yard.glb')
