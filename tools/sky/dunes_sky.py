# Sunfall Dunes' sky panoramas, rendered in Blender (Cycles): a physical desert sky (Nishita, extra dust) over
# a far landscape of dune seas, red sandstone mesas and buttes, and the three great pyramids on the skyline.
# One panorama per time of day (dawn, midday, sunset, night), matching the sun of each in 28-dunes.js
# (DUNES_TOD). The sun's disc is left out: the game draws it (it moves smoothly between the four).
# Saved as an equirectangular LDR image in the game's sky axes (three.js y up; image u = 0.5 + atan2(z, x) / 2pi,
# top row = +y), same as tools/sky/sky.py for Starport.
#   blender -b --python tools/sky/dunes_sky.py -- <out dir> <width> <samples> [gpu|cpu] [keys]
#   keys: any of dawn,midday,sunset,night (default all). Writes <out dir>/dunes_<key>.png
import bpy, sys, math, random
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, W, SPP = a[0], int(a[1]), int(a[2]); DEV = a[3] if len(a) > 3 else 'cpu'
KEYS = (a[4] if len(a) > 4 else 'dawn,midday,sunset,night').split(',')
def t2b(x, y, z): return Vector((x, -z, y))

# the game's four times of day: sun direction (three.js axes, towards the sun) and the haze colour far off
TOD = {
    'dawn':   dict(skyEl=2.5, k=2.6, sun=(0.85, 0.2, -0.4),  haze=(1.00, 0.80, 0.68), sunE=3.2, dust=4.0, air=1.0, exp=0.0),
    'midday': dict(sun=(0.25, 0.95, 0.2),  haze=(0.97, 0.93, 0.84), sunE=4.5, dust=3.0, air=1.0, exp=-0.6),
    'sunset': dict(skyEl=1.5, k=2.8, sun=(-0.78, 0.26, 0.57), haze=(1.00, 0.76, 0.52), sunE=3.6, dust=5.0, air=1.1, exp=0.0),
    'night':  dict(skyEl=-3.5, k=5.0, moon=1, sun=(-0.35, 0.75, -0.55), haze=(0.13, 0.17, 0.30), sunE=0.35, dust=1.0, air=1.0, exp=0.0),
}
CAM_H = 30.0
HAZE_L = float(__import__('os').environ.get('HAZEL', '15000'))
SKY_K = float(__import__('os').environ.get('SKYK', '0.12'))   # the physical sky is sun-bright: scaled to the game's exposure
# the game's three horizon pyramids stood at this angle from the track centre (x = cos a, z = sin a)
PYR_A = 2.4

def setup(key):
    T = TOD[key]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    if DEV == 'gpu':
        pr = bpy.context.preferences.addons['cycles'].preferences
        for t in ('HIP', 'ONEAPI', 'CUDA', 'OPTIX'):
            try:
                pr.compute_device_type = t; pr.get_devices()
                if any(d.type != 'CPU' for d in pr.devices): break
            except Exception: pass
        for d in pr.devices: d.use = d.type != 'CPU'
        sc.cycles.device = 'GPU'
    sc.render.resolution_x = W; sc.render.resolution_y = W // 2; sc.render.resolution_percentage = 100
    sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 1; sc.cycles.transmission_bounces = 0
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = T['exp']
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_end = 1e6; cam.clip_start = 1
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    co.rotation_euler = (math.pi / 2, 0, -math.pi / 2); co.location = (0, 0, CAM_H)
    # ---- sky ----
    sv = t2b(*T['sun']).normalized()
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes; L = nt.links
    bg = N['Background']; sk = N.new('ShaderNodeTexSky')
    for t in ('MULTIPLE_SCATTERING', 'NISHITA'):   # (Blender 5 renamed Nishita)
        try: sk.sky_type = t; break
        except Exception: pass
    sk.sun_disc = bool(__import__('os').environ.get('SUNDISC'))
    sk.sun_elevation = math.radians(T['skyEl']) if 'skyEl' in T else math.asin(max(-1, min(1, sv.z)))  # (low sun colours the sky; the game draws the disc where it really is)
    sk.sun_rotation = math.pi / 2 - math.atan2(sv.y, sv.x)  # (checked against a render with the disc on)
    sk.altitude = 200; sk.air_density = T['air']; sk.aerosol_density = T['dust']; sk.ozone_density = 1.0
    L.new(sk.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = SKY_K * T.get('k', 1)
    global SKYNODE; SKYNODE = dict(type=sk.sky_type, el=sk.sun_elevation, rot=sk.sun_rotation, air=sk.air_density, dust=sk.aerosol_density, k=SKY_K * T.get('k', 1))
    # the sun light for the landscape, from the same direction
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = T['sunE']; ld.angle = math.radians(0.8)
    el = max(0.02, sv.z); ld.color = (0.55, 0.68, 1.0) if T.get('moon') else (1.0, 0.62 + 0.38 * min(1, el * 2.2), 0.40 + 0.55 * min(1, el * 2.2))
    so = bpy.data.objects.new('sun', ld); sc.collection.objects.link(so); so.rotation_euler = (-sv).to_track_quat('-Z', 'Y').to_euler()
    return sc, T

def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, m.node_tree.nodes, m.node_tree.links
def haze_mix(n, l, surf, haze, L0):
    # aerial perspective: far things fade into the haze of the hour (cheaper than a volume over 20 km)
    cd = n.new('ShaderNodeCameraData'); m1 = n.new('ShaderNodeMath'); m1.operation = 'DIVIDE'; l.new(cd.outputs['View Distance'], m1.inputs[0]); m1.inputs[1].default_value = -L0
    ex = n.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; l.new(m1.outputs[0], ex.inputs[0])
    inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; l.new(ex.outputs[0], inv.inputs[1])
    em = n.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = SKYNODE['k']
    ge = n.new('ShaderNodeNewGeometry'); ng = n.new('ShaderNodeVectorMath'); ng.operation = 'SCALE'; l.new(ge.outputs['Incoming'], ng.inputs[0]); ng.inputs['Scale'].default_value = -1
    sp = n.new('ShaderNodeSeparateXYZ'); l.new(ng.outputs['Vector'], sp.inputs[0]); mz = n.new('ShaderNodeMath'); mz.operation = 'MAXIMUM'; l.new(sp.outputs['Z'], mz.inputs[0]); mz.inputs[1].default_value = 0.03
    cb = n.new('ShaderNodeCombineXYZ'); l.new(sp.outputs['X'], cb.inputs['X']); l.new(sp.outputs['Y'], cb.inputs['Y']); l.new(mz.outputs[0], cb.inputs['Z'])
    nm = n.new('ShaderNodeVectorMath'); nm.operation = 'NORMALIZE'; l.new(cb.outputs['Vector'], nm.inputs[0])
    sk2 = n.new('ShaderNodeTexSky'); sk2.sky_type = SKYNODE['type']; sk2.sun_disc = False; sk2.sun_elevation = SKYNODE['el']; sk2.sun_rotation = SKYNODE['rot']; sk2.altitude = 200
    sk2.air_density = SKYNODE['air']; sk2.aerosol_density = SKYNODE['dust']; l.new(nm.outputs['Vector'], sk2.inputs['Vector']); l.new(sk2.outputs['Color'], em.inputs['Color'])
    mx = n.new('ShaderNodeMixShader'); l.new(inv.outputs[0], mx.inputs[0]); l.new(surf, mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2])
    return mx.outputs[0]

def landscape(T, key):
    # ---- the far landscape: one ring mesh round the camera, 700 m to 24 km, heights from numpy ----
    rng = np.random.default_rng(7)
    na = int(__import__('os').environ.get('NA', '3072'))
    rs = [700.0]
    while rs[-1] < 24000: rs.append(rs[-1] * (1 + 2 * math.pi / na * 1.2))
    rs = np.array(rs); nr = len(rs)
    ang = np.linspace(0, 2 * math.pi, na, endpoint=False)
    R, A = np.meshgrid(rs, ang, indexing='ij')
    X, Y = R * np.cos(A), R * np.sin(A)           # blender x, y
    def fbm(x, y, oct, f, seed):
        r = np.random.default_rng(seed); s = np.zeros_like(x); amp = 1; tot = 0
        for i in range(oct):
            ph = r.uniform(0, 100, 4); rot = r.uniform(0, 6.28)
            c, s_ = math.cos(rot), math.sin(rot); u = (x * c - y * s_) * f; v = (x * s_ + y * c) * f
            s += amp * (np.sin(u + ph[0] + np.sin(v * 0.7 + ph[1])) * np.sin(v * 1.3 + ph[2] + np.sin(u * 0.6 + ph[3]))); tot += amp; amp *= 0.5; f *= 2.03
        return s / tot
    # dune seas: long sharp-crested ridges (abs of a warped wave), bigger with distance
    warp = fbm(X, Y, 3, 1 / 900, 1) * 400
    ridge = 1 - np.abs(np.sin((X * 0.8 + Y * 0.6 + warp) / 260))
    ridge = ridge ** 2.2
    dunes = ridge * (18 + 60 * np.clip((R - 700) / 5000, 0, 1)) + fbm(X, Y, 4, 1 / 300, 2) * 8
    # mesas and buttes: flat tops with steep layered cliffs, in a few ranges
    m = fbm(X, Y, 4, 1 / 2600, 3) + 0.25 * fbm(X, Y, 2, 1 / 700, 4) + 0.06 * fbm(X, Y, 3, 1 / 160, 8)
    rangeMask = np.clip((R - 1400) / 1600, 0, 1)
    plate = np.clip((m - 0.18) / 0.05, 0, 1)
    plate = plate * plate * (3 - 2 * plate)
    steps = np.floor(plate * 4) / 4 * 0.25 + plate * 0.75
    talus = np.clip((m - 0.12) / 0.08, 0, 1) ** 2 * 0.18   # scree slopes at the cliffs' feet
    steps = np.maximum(steps, talus)
    mesa = steps * (150 + 330 * np.clip((R - 2000) / 9000, 0, 1)) * rangeMask * (0.75 + 0.5 * (fbm(X, Y, 2, 1 / 1500, 6) * 0.5 + 0.5))
    # far mountains on the very edge
    mtn = np.clip(fbm(X, Y, 5, 1 / 4000, 5) + 0.2, 0, None) ** 1.6 * 900 * np.clip((R - 7000) / 5000, 0, 1)
    H = dunes + mesa + mtn - 12
    # curvature of the earth so the far edge sinks under the horizon softly
    H -= R * R / (2 * 6.37e6)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    faces = []
    for i in range(nr - 1):
        for j in range(na):
            a0 = i * na + j; a1 = i * na + (j + 1) % na; b0 = a0 + na; b1 = a1 + na
            faces.append((a0, b0, b1, a1))
    me = bpy.data.meshes.new('land'); me.from_pydata(verts.tolist(), [], faces); me.update()
    # colour: sand, darker troughs, red rock on the mesas' cliffs, pale tops
    cl = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    sand = np.array([0.86, 0.46, 0.19]); sandL = np.array([0.95, 0.62, 0.32]); rock = np.array([0.55, 0.22, 0.11]); rockL = np.array([0.72, 0.36, 0.18])
    t = ridge.reshape(-1, 1); c = sand * (1 - t * 0.6) + sandL * t * 0.6
    band = (np.sin(H.reshape(-1, 1) * 0.12) * 0.5 + 0.5)
    rk = rock * (1 - band) + rockL * band
    pm = (plate * rangeMask).reshape(-1, 1)
    c = c * (1 - pm) + rk * pm
    mt = np.clip(mtn / 300, 0, 1).reshape(-1, 1); c = c * (1 - mt) + np.array([0.48, 0.30, 0.22]) * mt
    col = np.concatenate([c, pm], 1).astype(np.float32)   # (alpha: how much is rock, for the strata in the shader)
    cl.data.foreach_set('color', col.ravel())
    ob = bpy.data.objects.new('land', me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    m_, n, l = mat('land'); out = n.new('ShaderNodeOutputMaterial'); bs = n.new('ShaderNodeBsdfPrincipled')
    at = n.new('ShaderNodeVertexColor'); at.layer_name = 'col'
    # sandstone strata on the cliffs: wavy bands up the rock, light and dark
    tc0 = n.new('ShaderNodeTexCoord'); wv = n.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 0.0035
    wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 6; wv.inputs['Detail Scale'].default_value = 2; l.new(tc0.outputs['Object'], wv.inputs['Vector'])
    br = n.new('ShaderNodeMapRange'); l.new(wv.outputs['Fac'], br.inputs['Value']); br.inputs['To Min'].default_value = 0.62; br.inputs['To Max'].default_value = 1.25
    mk = n.new('ShaderNodeMix'); mk.data_type = 'FLOAT'; l.new(at.outputs['Alpha'], mk.inputs['Factor']); mk.inputs['A'].default_value = 1.0; l.new(br.outputs['Result'], mk.inputs['B'])
    mc = n.new('ShaderNodeVectorMath'); mc.operation = 'SCALE'; l.new(at.outputs['Color'], mc.inputs[0]); l.new(mk.outputs['Result'], mc.inputs['Scale'])
    l.new(mc.outputs['Vector'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.95
    # fine ripples and grain in the shading
    tc = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); l.new(tc.outputs['Object'], nz.inputs['Vector']); nz.inputs['Scale'].default_value = 0.004; nz.inputs['Detail'].default_value = 8
    bm = n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.3; l.new(nz.outputs['Fac'], bm.inputs['Height']); l.new(bm.outputs['Normal'], bs.inputs['Normal'])
    l.new(haze_mix(n, l, bs.outputs[0], T['haze'], HAZE_L if key != 'night' else HAZE_L * 0.7), out.inputs['Surface'])
    me.materials.append(m_)
    bpy.ops.mesh.primitive_circle_add(vertices=256, radius=900, fill_type='NGON', location=(0, 0, -9)); dk = bpy.context.object; dk.data.materials.append(m_)
    dc = dk.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); dc.data.foreach_set('color', np.tile(np.array([0.80, 0.52, 0.27, 1], np.float32), len(dk.data.vertices)))
    # ---- the three great pyramids on the skyline (where the game used to put its own) ----
    pm_, pn, pl = mat('pyr'); po = pn.new('ShaderNodeOutputMaterial'); pb = pn.new('ShaderNodeBsdfPrincipled')
    pb.inputs['Base Color'].default_value = (0.86, 0.66, 0.42, 1); pb.inputs['Roughness'].default_value = 0.9
    ptc = pn.new('ShaderNodeTexCoord'); pw = pn.new('ShaderNodeTexWave'); pw.wave_type = 'BANDS'; pw.bands_direction = 'Z'; pw.inputs['Scale'].default_value = 0.06
    pl.new(ptc.outputs['Object'], pw.inputs['Vector']); pbm = pn.new('ShaderNodeBump'); pbm.inputs['Strength'].default_value = 0.25; pl.new(pw.outputs['Fac'], pbm.inputs['Height']); pl.new(pbm.outputs['Normal'], pb.inputs['Normal'])
    pl.new(haze_mix(pn, pl, pb.outputs[0], T['haze'], HAZE_L if key != 'night' else HAZE_L * 0.7), po.inputs['Surface'])
    for da, dist, h in ((0.0, 1700, 170), (0.09, 2100, 140), (-0.075, 2400, 110)):
        aa = PYR_A + da; d = t2b(math.cos(aa), 0, math.sin(aa))
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=h * 1.12, depth=h, location=(d.x * dist, d.y * dist, h / 2 - 6)); o = bpy.context.object
        o.rotation_euler = (0, 0, aa + math.pi / 4); o.data.materials.append(pm_)
        # a gilded capstone
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=h * 0.08, depth=h * 0.07, location=(d.x * dist, d.y * dist, h - 6 - h * 0.035)); c2 = bpy.context.object
        c2.rotation_euler = (0, 0, aa + math.pi / 4)
        gm, gn, gl = mat('gold'); go = gn.new('ShaderNodeOutputMaterial'); gb = gn.new('ShaderNodeBsdfPrincipled'); gb.inputs['Base Color'].default_value = (1, 0.75, 0.3, 1); gb.inputs['Metallic'].default_value = 1; gb.inputs['Roughness'].default_value = 0.3
        gl.new(gb.outputs[0], go.inputs['Surface']); c2.data.materials.append(gm)

for key in KEYS:
    sc, T = setup(key)
    landscape(T, key)
    print('objects', [(o.name, len(o.data.vertices) if o.type == 'MESH' else 0) for o in sc.objects], flush=True)
    sc.render.filepath = f'{OUT}/dunes_{key}.png'
    bpy.ops.render.render(write_still=True)
    print('wrote', sc.render.filepath, flush=True)
