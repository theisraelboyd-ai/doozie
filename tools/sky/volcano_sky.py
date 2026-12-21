# Volcano Run's sky panorama, rendered in Blender (Cycles): a smoky volcanic dusk over a far landscape of black
# lava fields threaded with glowing lava rivers, a ring of other volcanoes (some smoking, lava running down
# their sides), a dark sea towards the low sun, and a sheet of ash cloud drifting over everything.
# The sun's disc is in the picture, where the game's light comes from (src/39-volcano-sky.js, VSKY.sun).
# Saved as an equirectangular LDR image in the game's sky axes (three.js y up; image u = 0.5 + atan2(z, x) / 2pi,
# top row = +y), the same as tools/sky/dunes_sky.py.
#   python tools/sky/volcano_sky.py -- <out dir> <width> <samples> [gpu|cpu]     (bpy 5.0 module, or blender -b --python)
# Writes <out dir>/volcano_dusk.png
import bpy, sys, math, os
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, W, SPP = a[0], int(a[1]), int(a[2]); DEV = a[3] if len(a) > 3 else 'cpu'
def t2b(x, y, z): return Vector((x, -z, y))
ENV = os.environ.get
# the game's sun (src/39-volcano-sky.js VSKY.sunAz / sunEl): bearing in three.js axes (x = cos, z = sin)
SUN_AZ = math.radians(float(ENV('SUNAZ', '150'))); SKY_EL = float(ENV('SKYEL', '4.0'))
SUNV = (math.cos(SUN_AZ) * math.cos(math.radians(SKY_EL)), math.sin(math.radians(SKY_EL)), math.sin(SUN_AZ) * math.cos(math.radians(SKY_EL)))
CAM_H = 40.0
HAZE = (0.62, 0.42, 0.36)
HAZE_L = float(ENV('HAZEL', '26000'))
SKY_K = float(ENV('SKYK', '0.10'))
NA = int(ENV('NA', '3072'))

def setup():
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
    sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 1; sc.cycles.transmission_bounces = 1
    sc.cycles.volume_bounces = 0; sc.cycles.volume_step_rate = 4.0
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = float(ENV('EXP', '0.3'))
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_end = 1e6; cam.clip_start = 1
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    co.rotation_euler = (math.pi / 2, 0, -math.pi / 2); co.location = (0, 0, CAM_H)
    sv = t2b(*SUNV).normalized()
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes; L = nt.links
    bg = N['Background']; sk = N.new('ShaderNodeTexSky')
    for t in ('MULTIPLE_SCATTERING', 'NISHITA'):
        try: sk.sky_type = t; break
        except Exception: pass
    sk.sun_disc = True; sk.sun_size = math.radians(1.6); sk.sun_intensity = 0.6
    sk.sun_elevation = math.radians(SKY_EL)
    sk.sun_rotation = math.pi / 2 - math.atan2(sv.y, sv.x)
    sk.altitude = 300; sk.air_density = 1.4; sk.aerosol_density = float(ENV('DUST', '7.0')); sk.ozone_density = 1.0
    # volcanic smog: tint the whole sky towards a sooty red as it nears the horizon (the physical sky is too clean)
    tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1.0
    L.new(sk.outputs['Color'], tint.inputs['A']); tint.inputs['B'].default_value = (1.0, 0.74, 0.62, 1)
    L.new(tint.outputs['Result'], bg.inputs['Color']); bg.inputs['Strength'].default_value = SKY_K * 2.4
    global SKYNODE; SKYNODE = dict(type=sk.sky_type, el=sk.sun_elevation, rot=sk.sun_rotation, air=sk.air_density, dust=sk.aerosol_density, k=SKY_K * 2.4)
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = float(ENV('SUNE', '3.0')); ld.angle = math.radians(1.2); ld.color = (1.0, 0.55, 0.32)
    so = bpy.data.objects.new('sun', ld); sc.collection.objects.link(so); so.rotation_euler = (-sv).to_track_quat('-Z', 'Y').to_euler()
    return sc

def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, m.node_tree.nodes, m.node_tree.links
def haze_mix(n, l, surf, L0):
    # aerial perspective: far things fade into the sky colour just above the horizon in their direction
    cd = n.new('ShaderNodeCameraData'); m1 = n.new('ShaderNodeMath'); m1.operation = 'DIVIDE'; l.new(cd.outputs['View Distance'], m1.inputs[0]); m1.inputs[1].default_value = -L0
    ex = n.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; l.new(m1.outputs[0], ex.inputs[0])
    inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; l.new(ex.outputs[0], inv.inputs[1])
    em = n.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = SKYNODE['k']
    ge = n.new('ShaderNodeNewGeometry'); ng = n.new('ShaderNodeVectorMath'); ng.operation = 'SCALE'; l.new(ge.outputs['Incoming'], ng.inputs[0]); ng.inputs['Scale'].default_value = -1
    sp = n.new('ShaderNodeSeparateXYZ'); l.new(ng.outputs['Vector'], sp.inputs[0]); mz = n.new('ShaderNodeMath'); mz.operation = 'MAXIMUM'; l.new(sp.outputs['Z'], mz.inputs[0]); mz.inputs[1].default_value = 0.03
    cb = n.new('ShaderNodeCombineXYZ'); l.new(sp.outputs['X'], cb.inputs['X']); l.new(sp.outputs['Y'], cb.inputs['Y']); l.new(mz.outputs[0], cb.inputs['Z'])
    nm = n.new('ShaderNodeVectorMath'); nm.operation = 'NORMALIZE'; l.new(cb.outputs['Vector'], nm.inputs[0])
    sk2 = n.new('ShaderNodeTexSky'); sk2.sky_type = SKYNODE['type']; sk2.sun_disc = False; sk2.sun_elevation = SKYNODE['el']; sk2.sun_rotation = SKYNODE['rot']; sk2.altitude = 300
    sk2.air_density = SKYNODE['air']; sk2.aerosol_density = SKYNODE['dust']; l.new(nm.outputs['Vector'], sk2.inputs['Vector'])
    tn = n.new('ShaderNodeMix'); tn.data_type = 'RGBA'; tn.blend_type = 'MULTIPLY'; tn.inputs['Factor'].default_value = 1.0
    l.new(sk2.outputs['Color'], tn.inputs['A']); tn.inputs['B'].default_value = (1.0, 0.74, 0.62, 1); l.new(tn.outputs['Result'], em.inputs['Color'])
    mx = n.new('ShaderNodeMixShader'); l.new(inv.outputs[0], mx.inputs[0]); l.new(surf, mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2])
    return mx.outputs[0]

def fbm(x, y, oct, f, seed):
    r = np.random.default_rng(seed); s = np.zeros_like(x); amp = 1; tot = 0
    for i in range(oct):
        ph = r.uniform(0, 100, 4); rot = r.uniform(0, 6.28)
        c, s_ = math.cos(rot), math.sin(rot); u = (x * c - y * s_) * f; v = (x * s_ + y * c) * f
        s += amp * (np.sin(u + ph[0] + np.sin(v * 0.7 + ph[1])) * np.sin(v * 1.3 + ph[2] + np.sin(u * 0.6 + ph[3]))); tot += amp; amp *= 0.5; f *= 2.03
    return s / tot

# the far volcanoes: (bearing degrees in game axes, distance m, height m, base radius m, active 0..1)
CONES = [(-20, 5200, 900, 2600, 1.0), (35, 9000, 1500, 4200, 0.4), (95, 3800, 420, 1500, 0.0), (205, 6500, 1100, 3000, 0.8),
         (250, 12000, 2100, 6500, 0.3), (300, 4400, 560, 1800, 0.6), (-75, 15000, 2600, 8000, 0.0)]
SEA_AZ, SEA_W = math.degrees(SUN_AZ), 50.0  # the sea lies under the sun (degrees either side)

def landscape():
    rs = [650.0]
    while rs[-1] < 26000: rs.append(rs[-1] * (1 + 2 * math.pi / NA * 1.2))
    rs = np.array(rs); nr = len(rs)
    ang = np.linspace(0, 2 * math.pi, NA, endpoint=False)
    R, A = np.meshgrid(rs, ang, indexing='ij')
    X, Y = R * np.cos(A), R * np.sin(A)            # blender x, y (game z = -y)
    GA = np.degrees(np.arctan2(-Y, X))              # bearing in game axes
    # lava fields: low ropey undulation, rubbly ridges, a few old flows standing proud
    base = fbm(X, Y, 5, 1 / 700, 1) * 10 + np.abs(fbm(X, Y, 4, 1 / 220, 2)) * 5 + np.clip(fbm(X, Y, 3, 1 / 2500, 3), 0, None) * 60
    hills = np.clip(fbm(X, Y, 5, 1 / 3500, 4) + 0.1, 0, None) ** 1.5 * 380 * np.clip((R - 2500) / 4000, 0, 1)
    H = base + hills
    lava = np.zeros_like(H)
    for brg, dist, hh, rad, act in CONES:
        b = math.radians(brg); cx, cy = math.cos(b) * dist, -math.sin(b) * dist
        dx, dy = X - cx, Y - cy; d = np.hypot(dx, dy)
        az = np.arctan2(dy, dx)
        # ridges and gullies down the flanks, a lumpy outline, a notch blown out of one side of the crater
        gully = 1 + 0.10 * np.sin(az * 9 + brg) * np.sin(az * 4 - brg) + 0.06 * np.sin(az * 23 + 2 * brg) + 0.22 * fbm(X, Y, 4, 3.0 / rad, int(brg) % 97 + 30)
        u = np.clip(d / rad * gully, 0, 1.5)
        prof = np.clip(1 - u, 0, None) ** 1.9
        notch = 1 - 0.35 * np.clip(1 - np.abs(((np.degrees(az) - brg * 2.3 + 180) % 360) - 180) / 40, 0, 1) * (u < 0.3)
        cone = hh * np.minimum(prof, 0.88) * np.where(u < 0.3, notch, 1); cone = np.where(u < 0.065, hh * 0.88 - (0.065 - u) * hh * 2.5, cone)
        # erosion: sharp ridges and scree runs down the flanks
        ero = (np.abs(fbm(X, Y, 5, 18.0 / rad, int(brg) % 89 + 50)) * 0.9 + np.abs(np.sin(az * 31 + fbm(X, Y, 2, 4.0 / rad, 7) * 3)) * 0.4) * hh * 0.05 * np.clip(prof * 4, 0, 1) * np.clip((1 - prof) * 5, 0, 1)
        H = np.maximum(H, cone - ero + H * (1 - np.clip(prof * 3, 0, 1)))
        if act > 0:   # lava running down a few gullies, a glowing crater
            run = np.clip(1 - np.abs(np.sin(az * 2.5 + brg)) * 6, 0, 1) * np.clip(1 - u, 0, 1) * (u > 0.05)
            run *= np.clip(fbm(X, Y, 3, 1 / 150, 9) * 2 + 0.6, 0, 1)
            lava = np.maximum(lava, run * act + (u < 0.07) * act * 1.5)
    # lava rivers across the near fields, branching, brighter near the middle of each
    riv = 1 - np.abs(fbm(X, Y, 4, 1 / 1600, 11) + 0.3 * fbm(X, Y, 3, 1 / 400, 12))
    riv = np.clip((riv - 0.955) / 0.045, 0, 1) ** 2 * np.clip((R - 800) / 600, 0, 1) * np.clip(1 - (R - 9000) / 5000, 0, 1)
    lava = np.maximum(lava, riv * (H < 45))
    H = H - riv * 2.5
    # the sea under the sun, past a black-sand shore
    dA = np.abs(((GA - SEA_AZ + 180) % 360) - 180)
    sea = np.clip((R - 5000 - (dA / SEA_W) ** 2 * 4000) / 1500, 0, 1) * (dA < SEA_W * 1.6)
    H = H * (1 - sea) - sea * 25
    lava *= (1 - sea)
    H -= R * R / (2 * 6.37e6)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    i = np.arange(nr - 1)[:, None]; j = np.arange(NA)[None, :]
    a0 = i * NA + j; a1 = i * NA + (j + 1) % NA
    faces = np.stack([a0, a0 + NA, a1 + NA, a1], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('land'); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    cl = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    basalt = np.array([0.025, 0.022, 0.022]); ash = np.array([0.09, 0.08, 0.075]); rust = np.array([0.14, 0.06, 0.035])
    t = np.clip(fbm(X, Y, 3, 1 / 500, 21) * 0.5 + 0.5, 0, 1).reshape(-1, 1)
    c = basalt * (1 - t) + ash * t
    rt = np.clip(fbm(X, Y, 2, 1 / 1800, 22), 0, 1).reshape(-1, 1) * 0.5; c = c * (1 - rt) + rust * rt
    col = np.concatenate([c, np.clip(lava, 0, 1.5).reshape(-1, 1) / 1.5], 1).astype(np.float32)   # alpha = lava glow
    cl.data.foreach_set('color', col.ravel())
    ob = bpy.data.objects.new('land', me); bpy.context.scene.collection.objects.link(ob)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    m_, n, l = mat('land'); out = n.new('ShaderNodeOutputMaterial'); bs = n.new('ShaderNodeBsdfPrincipled')
    at = n.new('ShaderNodeVertexColor'); at.layer_name = 'col'
    l.new(at.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.9
    tc = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); l.new(tc.outputs['Object'], nz.inputs['Vector']); nz.inputs['Scale'].default_value = 0.01; nz.inputs['Detail'].default_value = 8
    bm = n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.4; l.new(nz.outputs['Fac'], bm.inputs['Height']); l.new(bm.outputs['Normal'], bs.inputs['Normal'])
    # lava: crusted, glowing in the cracks (a voronoi crack pattern over the glow mask)
    vo = n.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 0.08; l.new(tc.outputs['Object'], vo.inputs['Vector'])
    cr = n.new('ShaderNodeMapRange'); l.new(vo.outputs['Distance'], cr.inputs['Value']); cr.inputs['From Max'].default_value = 0.25; cr.inputs['To Min'].default_value = 1.0; cr.inputs['To Max'].default_value = 0.35
    gm = n.new('ShaderNodeMath'); gm.operation = 'MULTIPLY'; l.new(at.outputs['Alpha'], gm.inputs[0]); l.new(cr.outputs['Result'], gm.inputs[1])
    gs = n.new('ShaderNodeMath'); gs.operation = 'MULTIPLY'; l.new(gm.outputs[0], gs.inputs[0]); gs.inputs[1].default_value = float(ENV('LAVAE', '4'))
    l.new(gs.outputs[0], bs.inputs['Emission Strength']); bs.inputs['Emission Color'].default_value = (1.0, 0.28, 0.04, 1)
    l.new(haze_mix(n, l, bs.outputs[0], HAZE_L), out.inputs['Surface'])
    me.materials.append(m_)
    # the sea: dark, glossy, catching the sunset
    sm, sn, sl = mat('sea'); so_ = sn.new('ShaderNodeOutputMaterial'); sb = sn.new('ShaderNodeBsdfPrincipled')
    sb.inputs['Base Color'].default_value = (0.01, 0.015, 0.02, 1); sb.inputs['Roughness'].default_value = 0.12
    stc = sn.new('ShaderNodeTexCoord'); snz = sn.new('ShaderNodeTexNoise'); snz.inputs['Scale'].default_value = 0.02; snz.inputs['Detail'].default_value = 6; sl.new(stc.outputs['Object'], snz.inputs['Vector'])
    sbm = sn.new('ShaderNodeBump'); sbm.inputs['Strength'].default_value = 0.08; sl.new(snz.outputs['Fac'], sbm.inputs['Height']); sl.new(sbm.outputs['Normal'], sb.inputs['Normal'])
    sl.new(haze_mix(sn, sl, sb.outputs[0], HAZE_L * 1.4), so_.inputs['Surface'])
    bpy.ops.mesh.primitive_circle_add(vertices=256, radius=40000, fill_type='NGON', location=(0, 0, -12)); sd = bpy.context.object; sd.data.materials.append(sm)
    # a dark disc right under the camera (the game draws its own ground there)
    dm, dn, dl = mat('near'); do_ = dn.new('ShaderNodeOutputMaterial'); db = dn.new('ShaderNodeBsdfDiffuse'); db.inputs['Color'].default_value = (0.04, 0.035, 0.035, 1)
    dl.new(haze_mix(dn, dl, db.outputs[0], HAZE_L), do_.inputs['Surface'])
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=700, fill_type='NGON', location=(0, 0, 2)); dd = bpy.context.object; dd.data.materials.append(dm)

def ash_clouds():
    # a broken sheet of ash cloud: a thin, wide volume, densest downwind of the game's volcano, lit low and red
    # by the sun and glowing orange underneath over the lava
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 2600)); c = bpy.context.object; c.scale = (60000, 60000, 1400)
    m, n, l = mat('ash'); out = n.new('ShaderNodeOutputMaterial'); vp = n.new('ShaderNodeVolumePrincipled')
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.00022, 0.00022, 0.0009); l.new(tc.outputs['Generated'], mp.inputs['Vector'])
    vm = n.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY'; vm.inputs[1].default_value = (60000, 60000, 1400); l.new(tc.outputs['Generated'], vm.inputs[0])
    l.new(vm.outputs['Vector'], mp.inputs['Vector'])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = 0.6; l.new(mp.outputs['Vector'], nz.inputs['Vector'])
    # height profile inside the slab (0 at top and bottom)
    sz = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sz.inputs[0])
    pz = n.new('ShaderNodeMath'); pz.operation = 'PINGPONG'; pz.inputs[1].default_value = 0.5; l.new(sz.outputs['Z'], pz.inputs[0])
    pr = n.new('ShaderNodeMath'); pr.operation = 'MULTIPLY'; pr.inputs[1].default_value = 2.0; l.new(pz.outputs[0], pr.inputs[0])
    # big breaks in the sheet: clear patches and thick banks
    bz = n.new('ShaderNodeTexNoise'); bz.inputs['Scale'].default_value = 0.35; bz.inputs['Detail'].default_value = 2; l.new(mp.outputs['Vector'], bz.inputs['Vector'])
    br_ = n.new('ShaderNodeMapRange'); l.new(bz.outputs['Fac'], br_.inputs['Value']); br_.inputs['From Min'].default_value = 0.35; br_.inputs['From Max'].default_value = 0.62; br_.inputs['To Min'].default_value = 0.92; br_.inputs['To Max'].default_value = 1.18
    nb = n.new('ShaderNodeMath'); nb.operation = 'MULTIPLY'; l.new(nz.outputs['Fac'], nb.inputs[0]); l.new(br_.outputs['Result'], nb.inputs[1])
    dm = n.new('ShaderNodeMath'); dm.operation = 'MULTIPLY'; l.new(nb.outputs[0], dm.inputs[0]); l.new(pr.outputs[0], dm.inputs[1])
    th = n.new('ShaderNodeMapRange'); l.new(dm.outputs[0], th.inputs['Value']); th.inputs['From Min'].default_value = float(ENV('CLOUDT', '0.42')); th.inputs['From Max'].default_value = 0.62
    th.inputs['To Max'].default_value = float(ENV('CLOUDD', '0.004'))
    l.new(th.outputs['Result'], vp.inputs['Density'])
    vp.inputs['Color'].default_value = (0.42, 0.36, 0.34, 1); vp.inputs['Anisotropy'].default_value = 0.4
    vp.inputs['Emission Color'].default_value = (1.0, 0.3, 0.06, 1)
    # underglow: emission at the cloud base only (a stand-in for lava light bouncing off the ash)
    ib = n.new('ShaderNodeMath'); ib.operation = 'SUBTRACT'; ib.inputs[0].default_value = 1.0; l.new(sz.outputs['Z'], ib.inputs[1])
    ib2 = n.new('ShaderNodeMath'); ib2.operation = 'POWER'; ib2.inputs[1].default_value = 6.0; l.new(ib.outputs[0], ib2.inputs[0])
    eg = n.new('ShaderNodeMath'); eg.operation = 'MULTIPLY'; l.new(ib2.outputs[0], eg.inputs[0]); l.new(th.outputs['Result'], eg.inputs[1])
    eg2 = n.new('ShaderNodeMath'); eg2.operation = 'MULTIPLY'; eg2.inputs[1].default_value = float(ENV('GLOW', '6'))
    l.new(eg.outputs[0], eg2.inputs[0]); l.new(eg2.outputs[0], vp.inputs['Emission Strength'])
    l.new(vp.outputs[0], out.inputs['Volume']); c.data.materials.append(m)

def plumes():
    # smoke columns rising from the active far volcanoes, leaning with the wind
    for brg, dist, hh, rad, act in CONES:
        if act < 0.5: continue
        b = math.radians(brg); cx, cy = math.cos(b) * dist, -math.sin(b) * dist
        hgt = 2600 * act + 800
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=rad * 0.55, depth=hgt, location=(cx, cy, hh + hgt / 2 - 40)); c = bpy.context.object
        c.rotation_euler = (0.22, -0.12, 0)
        m, n, l = mat('plume%d' % brg); out = n.new('ShaderNodeOutputMaterial'); vp = n.new('ShaderNodeVolumePrincipled')
        tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], sp.inputs[0])
        nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0 / rad * 1000 * 0.002; nz.inputs['Detail'].default_value = 6; l.new(tc.outputs['Object'], nz.inputs['Vector'])
        # radial falloff that widens with height
        rr = n.new('ShaderNodeVectorMath'); rr.operation = 'LENGTH'; cxy = n.new('ShaderNodeCombineXYZ'); l.new(sp.outputs['X'], cxy.inputs['X']); l.new(sp.outputs['Y'], cxy.inputs['Y']); l.new(cxy.outputs['Vector'], rr.inputs[0])
        zz = n.new('ShaderNodeMapRange'); l.new(sp.outputs['Z'], zz.inputs['Value']); zz.inputs['From Min'].default_value = -hgt / 2; zz.inputs['From Max'].default_value = hgt / 2; zz.inputs['To Min'].default_value = rad * 0.05; zz.inputs['To Max'].default_value = rad * 0.5
        dv = n.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; l.new(rr.outputs['Value'], dv.inputs[0]); l.new(zz.outputs['Result'], dv.inputs[1])
        fo = n.new('ShaderNodeMapRange'); l.new(dv.outputs[0], fo.inputs['Value']); fo.inputs['To Min'].default_value = 1.0; fo.inputs['To Max'].default_value = 0.0
        tp = n.new('ShaderNodeMapRange'); l.new(sp.outputs['Z'], tp.inputs['Value']); tp.inputs['From Min'].default_value = -hgt * 0.25; tp.inputs['From Max'].default_value = hgt / 2; tp.inputs['To Min'].default_value = 1.0; tp.inputs['To Max'].default_value = 0.0
        fo2 = n.new('ShaderNodeMath'); fo2.operation = 'MULTIPLY'; l.new(fo.outputs['Result'], fo2.inputs[0]); l.new(tp.outputs['Result'], fo2.inputs[1])
        mm = n.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; l.new(fo2.outputs[0], mm.inputs[0]); l.new(nz.outputs['Fac'], mm.inputs[1])
        th = n.new('ShaderNodeMapRange'); l.new(mm.outputs[0], th.inputs['Value']); th.inputs['From Min'].default_value = 0.1; th.inputs['From Max'].default_value = 0.45; th.inputs['To Max'].default_value = 0.012 * act
        l.new(th.outputs['Result'], vp.inputs['Density']); vp.inputs['Color'].default_value = (0.3, 0.27, 0.26, 1)
        # glow at the foot of the column
        lo = n.new('ShaderNodeMapRange'); l.new(sp.outputs['Z'], lo.inputs['Value']); lo.inputs['From Min'].default_value = -hgt / 2; lo.inputs['From Max'].default_value = -hgt / 2 + 500; lo.inputs['To Min'].default_value = 1.2; lo.inputs['To Max'].default_value = 0.0
        e2 = n.new('ShaderNodeMath'); e2.operation = 'MULTIPLY'; l.new(lo.outputs['Result'], e2.inputs[0]); l.new(th.outputs['Result'], e2.inputs[1])
        l.new(e2.outputs[0], vp.inputs['Emission Strength']); vp.inputs['Emission Color'].default_value = (1.0, 0.32, 0.05, 1)
        l.new(vp.outputs[0], out.inputs['Volume']); c.data.materials.append(m)

sc = setup()
landscape()
if not ENV('NOCLOUD'): ash_clouds()
if ENV('PLUMES'): plumes()   # (off: the far smoke columns read as black blobs in the game's sky)
if ENV('BAND'): sc.render.use_border = True; sc.render.border_min_y, sc.render.border_max_y = 0.45, 0.62; sc.render.use_crop_to_border = True
sc.render.filepath = f'{OUT}/volcano_dusk.png'
bpy.ops.render.render(write_still=True)
print('wrote', sc.render.filepath, flush=True)
