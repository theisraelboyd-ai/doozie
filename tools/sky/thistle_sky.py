# Thistlebridge's sky panorama, rendered in Blender (Cycles): a summer-afternoon physical sky (multiple
# scattering), real volumetric cumulus clouds lit by the sun, and rolling English countryside out to the
# horizon (patchwork fields, hedgerows, woods, a hazy distance). Saved as an equirectangular HDR image in the
# game's sky axes (three.js y up; image u = 0.5 + atan2(z, x) / 2pi, top row = +y), like tools/sky/sky.py.
# The game's own ground fades into the same haze colour (HAZE below), so near and far meet without a seam.
#   blender -b --python tools/sky/thistle_sky.py -- <out.exr> <width> <samples> [gpu|cpu] [parts]
#   parts: any of clouds,land (default both)
import bpy, sys, math, random
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT, W, SPP = a[0], int(a[1]), int(a[2]); DEV = a[3] if len(a) > 3 else 'cpu'
PARTS = set((a[4] if len(a) > 4 else 'clouds,land').split(','))
HAZE = (0.62, 0.74, 0.90)
CLOUDGLOW = 11.0  # see the cumulus below  # (linear, before the sun's strength) the far haze; the game reads it back from the image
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
    sc.cycles.device = 'GPU'; print('device', pr.compute_device_type, [d.name for d in pr.devices if d.use])
sc.render.resolution_x = W; sc.render.resolution_y = W // 2; sc.render.resolution_percentage = 100
sc.cycles.max_bounces = 4; sc.cycles.volume_bounces = 1 if DEV == 'cpu' else 3; sc.cycles.volume_step_rate = 8.0; sc.cycles.volume_max_steps = 64
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.exr_codec = 'ZIP'
sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_end = 1e6
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.rotation_euler = (math.pi / 2, 0, -math.pi / 2); co.location = (0, 0, 40)
def t2b(x, y, z): return Vector((x, -z, y))
SUN = t2b(-70, 72, 40).normalized()   # the game's sun (src/02-renderer-scene.js SUN_OFF)
elev = math.asin(SUN.z); azim = math.atan2(SUN.x, SUN.y)
# ---- the sky ----
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes; L = nt.links
sky = N.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_elevation = elev; sky.sun_rotation = azim; sky.altitude = 60; sky.air_density = 1.0; sky.aerosol_density = 1.6; sky.ozone_density = 1.0
sky.sun_disc = True; sky.sun_size = math.radians(0.6); sky.sun_intensity = 1.0
L.new(sky.outputs[0], N['Background'].inputs['Color']); N['Background'].inputs['Strength'].default_value = 1.0
# the sun lamp (lights the clouds and the land; the sky texture's disc is what you see)
# the sun lamp lights the clouds and the land (the sky texture's disc is only what you see); its strength is
# matched to the sky's brightness (SUNK: irradiance in the sky's units)
SUNK = float(a[6]) if len(a) > 6 else 160.0
ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = SUNK; ld.angle = math.radians(0.8); ld.color = (1.0, 0.93, 0.82)
so = bpy.data.objects.new('sun', ld); sc.collection.objects.link(so); so.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, m.node_tree.nodes, m.node_tree.links
rnd = random.Random(7)
# ---- cumulus: puffy towers of noise-shaped volume, flat bases at ~1.4 km, scattered round the whole sky ----
if 'clouds' in PARTS:
    m, n, l = mat('cloud')
    out = n.new('ShaderNodeOutputMaterial'); vol = n.new('ShaderNodeVolumePrincipled'); l.new(vol.outputs[0], out.inputs['Volume'])
    vol.inputs['Color'].default_value = (1, 1, 1, 1); vol.inputs['Anisotropy'].default_value = 0.25
    tc = n.new('ShaderNodeTexCoord'); ob = tc.outputs['Object']
    # shape: distance from the centre, squashed flat underneath
    sep = n.new('ShaderNodeSeparateXYZ'); l.new(ob, sep.inputs[0])
    flat = n.new('ShaderNodeMath'); flat.operation = 'MAXIMUM'; l.new(sep.outputs['Z'], flat.inputs[0]); flat.inputs[1].default_value = -0.35
    cmb = n.new('ShaderNodeCombineXYZ'); l.new(sep.outputs['X'], cmb.inputs['X']); l.new(sep.outputs['Y'], cmb.inputs['Y'])
    sh = n.new('ShaderNodeMath'); sh.operation = 'MULTIPLY'; l.new(flat.outputs[0], sh.inputs[0]); sh.inputs[1].default_value = 1.15; l.new(sh.outputs[0], cmb.inputs['Z'])
    ln = n.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; l.new(cmb.outputs[0], ln.inputs[0])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.7; nz.inputs['Detail'].default_value = 10; nz.inputs['Roughness'].default_value = 0.62; nz.inputs['Distortion'].default_value = 0.35
    l.new(ob, nz.inputs['Vector'])
    nz2 = n.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 9; nz2.inputs['Detail'].default_value = 4
    l.new(ob, nz2.inputs['Vector'])
    # density = noise dominated, inside a soft ellipsoid, with a flat base: v = 3(n - .5) + 2.2(.7 - L) + .6(n2 - .5)
    def M(op, a_, b_=None, c_=None):
        m_ = n.new('ShaderNodeMath'); m_.operation = op
        for i_, v_ in enumerate((a_, b_, c_)):
            if v_ is None: continue
            if isinstance(v_, (int, float)): m_.inputs[i_].default_value = v_
            else: l.new(v_, m_.inputs[i_])
        return m_.outputs[0]
    v1 = M('MULTIPLY_ADD', nz.outputs['Fac'], 3.0, -1.5)
    v2 = M('MULTIPLY_ADD', ln.outputs['Value'], -2.2, 1.54)
    v3 = M('MULTIPLY_ADD', nz2.outputs['Fac'], 0.6, -0.3)
    v = M('ADD', M('ADD', v1, v2), v3)
    base = n.new('ShaderNodeMapRange'); base.inputs['From Min'].default_value = -0.5; base.inputs['From Max'].default_value = -0.38; l.new(sep.outputs['Z'], base.inputs['Value'])
    rp = n.new('ShaderNodeMapRange'); rp.inputs['From Min'].default_value = 0.0; rp.inputs['From Max'].default_value = 0.22; l.new(v, rp.inputs['Value'])
    dk = n.new('ShaderNodeMath'); dk.operation = 'MULTIPLY'; l.new(rp.outputs[0], dk.inputs[0]); dk.inputs[1].default_value = 0.025
    dk2 = n.new('ShaderNodeMath'); dk2.operation = 'MULTIPLY'; l.new(dk.outputs[0], dk2.inputs[0]); l.new(base.outputs[0], dk2.inputs[1]); dk = dk2
    l.new(dk.outputs[0], vol.inputs['Density'])
    # (cheap stand-in for the light bouncing around inside a cloud, which keeps real cumulus white even in shade:
    # a faint glow in proportion to density, saturating at ~CLOUDGLOW x the sky's brightness)
    eg = n.new('ShaderNodeMath'); eg.operation = 'MULTIPLY'; l.new(dk.outputs[0], eg.inputs[0]); eg.inputs[1].default_value = CLOUDGLOW
    l.new(eg.outputs[0], vol.inputs['Emission Strength']); vol.inputs['Emission Color'].default_value = (0.92, 0.95, 1.0, 1)
    for i in range(110):
        ang = rnd.random() * math.tau; r = 1800 + (rnd.random() ** 0.7) * 16000
        x, y = math.cos(ang) * r, math.sin(ang) * r
        # keep the patch of sky round the sun clear-ish, and a few big ones near the horizon
        d = Vector((x, y, 1600 - 40)).normalized()
        if d.dot(SUN) > 0.93: continue
        s = 300 + rnd.random() ** 2 * 1100 * (0.6 + r / 16000)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(x, y, 1500 + s * 0.45 + rnd.random() * 250))
        o = bpy.context.active_object; o.scale = (s * (1.2 + rnd.random() * 1.2), s * (0.9 + rnd.random() * 0.8), s * (0.45 + rnd.random() * 0.45))
        o.rotation_euler = (0, 0, rnd.random() * 6.28); o.data.materials.append(m)
        o.visible_shadow = True
# ---- high, thin cirrus streaks: a cheap lit sheet at 7 km (alpha from stretched noise) ----
if 'clouds' in PARTS:
    bpy.ops.mesh.primitive_plane_add(size=120000, location=(0, 0, 7000)); ci = bpy.context.active_object
    m, n, l = mat('cirrus'); out = n.new('ShaderNodeOutputMaterial')
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 16000.0, 1 / 4000.0, 1); mp.inputs['Rotation'].default_value = (0, 0, 0.6)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.65; nz.inputs['Distortion'].default_value = 0.6; l.new(mp.outputs[0], nz.inputs['Vector'])
    rp = n.new('ShaderNodeMapRange'); rp.inputs['From Min'].default_value = 0.6; rp.inputs['From Max'].default_value = 0.85; rp.inputs['To Max'].default_value = 0.18; l.new(nz.outputs['Fac'], rp.inputs['Value'])
    tr = n.new('ShaderNodeBsdfTransparent'); df = n.new('ShaderNodeBsdfTranslucent'); df.inputs['Color'].default_value = (0.9, 0.92, 0.95, 1)
    mx = n.new('ShaderNodeMixShader'); l.new(rp.outputs[0], mx.inputs['Fac']); l.new(tr.outputs[0], mx.inputs[1]); l.new(df.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs['Surface'])
    ci.data.materials.append(m); ci.visible_shadow = False
# ---- the land: rolling downs from ~1 km out (the game's own ground covers nearer) to the horizon ----
if 'land' in PARTS:
    R0, R1, NR, NA = 20.0, 30000.0, 260, 900
    rs = R0 * (R1 / R0) ** (np.arange(NR) / (NR - 1)); an = np.arange(NA) / NA * math.tau
    RR, AA = np.meshgrid(rs, an, indexing='ij'); X = np.cos(AA) * RR; Y = np.sin(AA) * RR
    def fbm(x, y, seed):
        g = np.random.default_rng(seed); h = np.zeros_like(x); amp = 1.0; f = 1 / 2600.0
        for o in range(5):
            ph = g.random(4) * 100; k = g.random() * 6.28
            xr, yr = x * math.cos(k) - y * math.sin(k), x * math.sin(k) + y * math.cos(k)
            h += amp * (np.sin(xr * f + ph[0]) * np.cos(yr * f * 1.3 + ph[1]) + 0.5 * np.sin((xr + yr) * f * 0.7 + ph[2]))
            amp *= 0.5; f *= 2.1
        return h
    H = fbm(X, Y, 3) * 150 + 280 * np.clip((RR - 4000) / 9000, 0, 1) * (1 + fbm(X, Y, 9) * 0.7)
    H = H * np.clip((RR - 900) / 1600, 0, 1) ** 1.5 - 6
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    faces = []
    for i in range(NR - 1):
        for j in range(NA):
            a0 = i * NA + j; a1 = i * NA + (j + 1) % NA; b0 = a0 + NA; b1 = a1 + NA
            faces.append((a0, b0, b1, a1))  # (wound so the land faces up)
    me = bpy.data.meshes.new('land'); me.from_pydata(verts.tolist(), [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    lo = bpy.data.objects.new('land', me); sc.collection.objects.link(lo)
    m, n, l = mat('land')
    out = n.new('ShaderNodeOutputMaterial'); bs = n.new('ShaderNodeBsdfPrincipled'); bs.inputs['Roughness'].default_value = 0.95
    tc = n.new('ShaderNodeTexCoord'); pos = tc.outputs['Object']
    vo = n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 1 / 260.0; l.new(pos, vo.inputs['Vector'])
    vo.feature = 'F1'
    cr = n.new('ShaderNodeValToRGB'); l.new(vo.outputs['Color'], cr.inputs['Fac'])
    # (a ramp over the cell's random colour: grass greens, a few gold wheat fields and pale hay meadows)
    E = cr.color_ramp; E.interpolation = 'CONSTANT'
    cols = [(0.0, (0.16, 0.30, 0.07)), (0.2, (0.22, 0.36, 0.09)), (0.38, (0.13, 0.25, 0.06)), (0.55, (0.42, 0.38, 0.14)), (0.66, (0.28, 0.40, 0.11)), (0.8, (0.19, 0.33, 0.08)), (0.9, (0.48, 0.42, 0.20))]
    E.elements[0].position = cols[0][0]; E.elements[0].color = (*cols[0][1], 1)
    E.elements[1].position = cols[1][0]; E.elements[1].color = (*cols[1][1], 1)
    for p, c in cols[2:]: el = E.elements.new(p); el.color = (*c, 1)
    # hedgerows on the cell edges, and woods
    ve = n.new('ShaderNodeTexVoronoi'); ve.feature = 'DISTANCE_TO_EDGE'; ve.inputs['Scale'].default_value = 1 / 260.0; l.new(pos, ve.inputs['Vector'])
    he = n.new('ShaderNodeMapRange'); he.inputs['From Min'].default_value = 0.012; he.inputs['From Max'].default_value = 0.03; l.new(ve.outputs['Distance'], he.inputs['Value'])
    wn = n.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = 1 / 900.0; wn.inputs['Detail'].default_value = 6; l.new(pos, wn.inputs['Vector'])
    wd = n.new('ShaderNodeMapRange'); wd.inputs['From Min'].default_value = 0.56; wd.inputs['From Max'].default_value = 0.6; l.new(wn.outputs['Fac'], wd.inputs['Value'])
    tree = (0.05, 0.12, 0.03, 1)
    m1 = n.new('ShaderNodeMix'); m1.data_type = 'RGBA'; l.new(he.outputs[0], m1.inputs['Factor']); m1.inputs['A'].default_value = tree; l.new(cr.outputs['Color'], m1.inputs['B'])
    m2 = n.new('ShaderNodeMix'); m2.data_type = 'RGBA'; l.new(wd.outputs[0], m2.inputs['Factor']); l.new(m1.outputs['Result'], m2.inputs['A']); m2.inputs['B'].default_value = tree
    # small-scale texture so close fields aren't flat
    gn = n.new('ShaderNodeTexNoise'); gn.inputs['Scale'].default_value = 1 / 30.0; gn.inputs['Detail'].default_value = 4; l.new(pos, gn.inputs['Vector'])
    gm = n.new('ShaderNodeMapRange'); gm.inputs['To Min'].default_value = 0.75; gm.inputs['To Max'].default_value = 1.2; l.new(gn.outputs['Fac'], gm.inputs['Value'])
    m3 = n.new('ShaderNodeMix'); m3.data_type = 'RGBA'; m3.blend_type = 'MULTIPLY'; m3.inputs['Factor'].default_value = 1; l.new(m2.outputs['Result'], m3.inputs['A'])
    cg = n.new('ShaderNodeCombineColor'); l.new(gm.outputs[0], cg.inputs[0]); l.new(gm.outputs[0], cg.inputs[1]); l.new(gm.outputs[0], cg.inputs[2]); l.new(cg.outputs[0], m3.inputs['B'])
    l.new(m3.outputs['Result'], bs.inputs['Base Color'])
    bm = n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.6; l.new(wn.outputs['Fac'], bm.inputs['Height']); l.new(bm.outputs[0], bs.inputs['Normal'])
    # aerial haze by distance (camera rays only: shading stays physical)
    lp = n.new('ShaderNodeLightPath'); cd = n.new('ShaderNodeMath'); cd.operation = 'MULTIPLY'; l.new(lp.outputs['Ray Length'], cd.inputs[0]); cd.inputs[1].default_value = -1 / 5200.0
    ex = n.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; l.new(cd.outputs[0], ex.inputs[0])
    inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; l.new(ex.outputs[0], inv.inputs[1])
    hz = n.new('ShaderNodeEmission'); hz.inputs['Color'].default_value = (*HAZE, 1); hz.inputs['Strength'].default_value = 1.0
    mx = n.new('ShaderNodeMixShader'); l.new(inv.outputs[0], mx.inputs['Fac']); l.new(bs.outputs[0], mx.inputs[1]); l.new(hz.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], out.inputs['Surface'])
    # the haze's brightness is matched to the sky later (encode step); here it only needs to be the right hue
    hz.inputs['Strength'].default_value = float(a[5]) if len(a) > 5 else 15.0
    lo.data.materials.append(m)
bpy.ops.render.render(write_still=False)
img = bpy.data.images['Render Result']; img.save_render(OUT)
print('saved', OUT)
