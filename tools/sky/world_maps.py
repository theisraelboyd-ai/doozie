# The big nearby world's surface maps (Starport): continents, seas, deserts, forests, ice, clouds and city lights,
# made from Blender noise on a sphere and saved as equirectangular maps in the game's axes (u = 0.5 + atan2(z,x)/2pi).
# Trick: the camera sits inside a sphere whose inside glows with the map, so a panorama render IS the map.
#   blender-python tools/sky/world_maps.py <outdir> <width> <samples>
import bpy, sys, math
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[-3:]
outd, W, SPP = a[0], int(a[1]), int(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = False
sc.cycles.max_bounces = 0; sc.render.resolution_x = W; sc.render.resolution_y = W // 2
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.exr_codec = 'ZIP'; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
sc.world = bpy.data.worlds.new('w')
bpy.ops.mesh.primitive_uv_sphere_add(radius=10, segments=256, ring_count=128); sph = bpy.context.object
bpy.ops.object.shade_smooth()
m = bpy.data.materials.new('map'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear(); sph.data.materials.append(m)
outn = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], outn.inputs[0])
def S(v): return v if isinstance(v, bpy.types.NodeSocket) else None
def M(op, x, y=None, clamp=False):
    n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((x, y)):
        if v is None: continue
        if S(v): L.new(v, n.inputs[i])
        else: n.inputs[i].default_value = v
    return n.outputs[0]
def V(op, x, y=None, sc_=None):
    n = N.new('ShaderNodeVectorMath'); n.operation = op; L.new(x, n.inputs[0])
    if y is not None:
        if S(y): L.new(y, n.inputs[1])
        else: n.inputs[1].default_value = y
    if sc_ is not None: n.inputs['Scale'].default_value = sc_
    return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else n.outputs['Vector']
def nz(vec, s, det=10, rough=0.55, dist=0.0, lac=2.0, out='Fac'):
    n = N.new('ShaderNodeTexNoise'); L.new(vec, n.inputs['Vector']); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = det
    n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; n.inputs['Lacunarity'].default_value = lac; return n.outputs[out]
def SM(x, e0, e1):
    n = N.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(x, n.inputs['Value']); n.inputs['From Min'].default_value = e0; n.inputs['From Max'].default_value = e1; return n.outputs['Result']
def RAMP(x, stops):
    n = N.new('ShaderNodeValToRGB'); L.new(x, n.inputs[0]); e = n.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    return n.outputs['Color']
def MIX(f, x, y):
    n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'
    for s_, v in ((0, f), (6, x), (7, y)):
        if S(v): L.new(v, n.inputs[s_])
        elif isinstance(v, (int, float)): n.inputs[s_].default_value = v
        else: n.inputs[s_].default_value = (*v, 1)
    return n.outputs[2]
tc = N.new('ShaderNodeTexCoord'); p = V('NORMALIZE', tc.outputs['Object'])          # a point on the unit sphere (Blender axes)
lat = M('ABSOLUTE', V('DOT_PRODUCT', p, (0, 0, 1)))                                    # 0 equator .. 1 pole (Blender z = game y)
wn = N.new('ShaderNodeTexNoise'); L.new(p, wn.inputs['Vector']); wn.inputs['Scale'].default_value = 1.2; wn.inputs['Detail'].default_value = 3
pw = V('ADD', p, V('SCALE', V('SUBTRACT', wn.outputs['Color'], (0.5, 0.5, 0.5)), sc_=0.6))
# height: continents + mountain ridges
cont = nz(pw, 1.5, 12, 0.58, 0.25)
ridge = M('POWER', M('SUBTRACT', 1.0, M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', nz(V('ADD', pw, (4, 2, 1)), 4.5, 10, 0.55), 2.0), 1.0))), 4.0)
hgt = M('ADD', cont, M('MULTIPLY', ridge, M('MULTIPLY', SM(cont, 0.5, 0.65), 0.12)))
SEA = 0.535
land = SM(hgt, SEA, SEA + 0.004)
# climate: moisture noise + latitude bands (deserts in the subtropics, forests at the equator and mid latitudes)
moist = M('ADD', nz(V('ADD', pw, (9, 1, 5)), 2.5, 8, 0.55), M('MULTIPLY', M('SUBTRACT', M('ABSOLUTE', M('SUBTRACT', lat, 0.38)), 0.15), 0.9))
elev = SM(hgt, SEA + 0.01, 0.78)
veg = RAMP(moist, [(0.30, (0.62, 0.48, 0.30)), (0.42, (0.50, 0.42, 0.26)), (0.52, (0.24, 0.30, 0.13)), (0.66, (0.08, 0.18, 0.07))])
rock = RAMP(elev, [(0.0, (0, 0, 0)), (0.35, (0.36, 0.32, 0.27)), (0.75, (0.48, 0.45, 0.42))])
landc = MIX(SM(elev, 0.25, 0.6), veg, rock)
landc = MIX(M('MULTIPLY', SM(nz(V('ADD', pw, (2, 8, 3)), 40, 6, 0.6), 0.3, 0.75), 0.25), landc, (0.18, 0.15, 0.11))   # fine variation
depth = SM(hgt, SEA - 0.12, SEA)
sea = RAMP(depth, [(0.0, (0.004, 0.018, 0.06)), (0.7, (0.012, 0.05, 0.12)), (0.97, (0.05, 0.16, 0.22)), (1.0, (0.12, 0.26, 0.28))])
ice = M('MAXIMUM', SM(M('ADD', lat, M('MULTIPLY', M('SUBTRACT', nz(V('ADD', pw, (1, 1, 7)), 6, 8, 0.6), 0.5), 0.25)), 0.93, 0.955),
        M('MULTIPLY', land, SM(elev, 0.8, 0.9)))
alb = MIX(ice, MIX(land, sea, landc), (0.86, 0.89, 0.93))
# clouds: storm swirls and long bands
cw = nz(V('ADD', pw, (3, 3, 3)), 1.0, 2, 0.5, out='Color')
pc = V('ADD', p, V('SCALE', V('SUBTRACT', cw, (0.5, 0.5, 0.5)), sc_=1.1))
cl = M('ADD', nz(pc, 3.0, 12, 0.62, 0.9), M('MULTIPLY', nz(V('ADD', pc, (7, 1, 2)), 14, 8, 0.6), 0.25))
clouds = M('MULTIPLY', SM(cl, 0.53, 0.86), M('SUBTRACT', 1.0, M('MULTIPLY', SM(M('ABSOLUTE', M('SUBTRACT', lat, 0.3)), 0.0, 0.08), 0.0)))
# cities: clusters on coasts and lowlands, linked by faint threads
coast = M('MULTIPLY', land, M('SUBTRACT', 1.0, SM(hgt, SEA + 0.02, SEA + 0.09)))
clus = SM(nz(V('ADD', p, (5, 9, 1)), 18, 5, 0.55), 0.5, 0.68)
dots = SM(nz(V('ADD', p, (1, 5, 9)), 260, 2, 0.5), 0.52, 0.66)
city = M('MULTIPLY', M('MULTIPLY', coast, M('SUBTRACT', 1.0, ice)), M('ADD', M('MULTIPLY', clus, dots), M('MULTIPLY', M('MULTIPLY', clus, 0.15), land)))
spec = M('MULTIPLY', M('SUBTRACT', 1.0, land), M('SUBTRACT', 1.0, ice))
def comb(r, g, b):
    n = N.new('ShaderNodeCombineColor'); L.new(r, n.inputs[0]); L.new(g, n.inputs[1]); L.new(b, n.inputs[2]); return n.outputs[0]
for name, col in (('albedo', alb), ('aux', comb(spec, clouds, city))):
    L.new(col, em.inputs['Color']); sc.render.filepath = f'{outd}/world_{name}.exr'; bpy.ops.render.render(write_still=True); print('wrote', name)
