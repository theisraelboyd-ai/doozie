# Starport's sky panorama, rendered in Blender (Cycles): the real Milky Way and stars (NASA SVS Deep Star Maps
# 2020, galactic, public domain: credit NASA/Goddard Space Flight Center Scientific Visualization Studio, Gaia
# DR2: ESA/Gaia/DPAC), our own 3D gas nebulae, three planets lit by the far sun (a ringed giant, an ice world,
# a small purple moon) and the sun itself. Saved as an equirectangular HDR image in the game's sky axes
# (three.js: x along the runs, y up, z the ring axis; image u = 0.5 + atan2(z, x) / 2pi, top row = +y).
#   blender -b --python tools/sky/sky.py -- <nasa dir> <out.exr> <width> <samples> [gpu|cpu] [parts]
#   parts: any of milky,stars,nebula,planets,sun (default all)
import bpy, sys, math, random
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
NASA, OUT, W, SPP = a[0], a[1], int(a[2]), int(a[3]); DEV = a[4] if len(a) > 4 else 'cpu'
PARTS = set((a[5] if len(a) > 5 else 'milky,stars,nebula,planets,sun').split(','))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = False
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
sc.cycles.max_bounces = 4; sc.cycles.volume_bounces = 1; sc.cycles.volume_step_rate = 1.0; sc.cycles.volume_max_steps = 256
sc.cycles.filter_width = 1.0
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.exr_codec = 'ZIP'; sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_end = 1e6
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
def t2b(x, y, z): return Vector((x, -z, y))
# ---- where the galaxy sits: its centre and its north pole, in the game's sky axes ----
GC = t2b(-0.35, 0.55, 0.75).normalized()                    # galactic centre: up and out past the rim
GN0 = t2b(0.85, 0.35, -0.25)
GN = (GN0 - GC * GN0.dot(GC)).normalized()                  # galactic north, square to the centre
# texture space (Blender env lookup): centre = +X, north = +Z.  world -> texture rotation for the Mapping node
Mw = Matrix((GC, GN.cross(GC), GN)).transposed()            # columns: where tex X, Y, Z go in the world
R = Mw.transposed()                                         # world -> texture
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes; L = nt.links
bg = N['Background']; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.vector_type = 'VECTOR'
mp.inputs['Rotation'].default_value = R.to_euler('XYZ'); L.new(tc.outputs['Generated'], mp.inputs['Vector'])
acc = None
def env(path, k):
    global acc
    t = N.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(path); t.interpolation = 'Cubic'; L.new(mp.outputs[0], t.inputs['Vector'])
    s = N.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; L.new(t.outputs[0], s.inputs[0]); s.inputs['Scale'].default_value = k
    if acc is None: acc = s.outputs['Vector']
    else:
        ad = N.new('ShaderNodeVectorMath'); ad.operation = 'ADD'; L.new(acc, ad.inputs[0]); L.new(s.outputs['Vector'], ad.inputs[1]); acc = ad.outputs['Vector']
if 'milky' in PARTS: env(f'{NASA}/milkyway_2020_8k_gal.exr', 1.0)
if 'stars' in PARTS: env(f'{NASA}/hiptyc_2020_8k_gal.exr', 1.0)
if acc is not None: L.new(acc, bg.inputs['Color'])
else: bg.inputs['Color'].default_value = (0, 0, 0, 1)
bg.inputs['Strength'].default_value = 1.0
# the world shines on the planets a little (starlight), but only the sun really lights them
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, m.node_tree.nodes, m.node_tree.links
SUN = t2b(-70, 72, 40).normalized()
if 'sun' in PARTS or 'planets' in PARTS:
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 4.0; ld.angle = math.radians(0.6); ld.color = (1.0, 0.95, 0.88)
    so = bpy.data.objects.new('sun', ld); sc.collection.objects.link(so)
    so.rotation_euler = (-SUN).to_track_quat('-Z', 'Y').to_euler()
if 'sun' in PARTS:   # the sun's disc, far out: very bright so it blooms in game (camera rays only)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=380, location=SUN * 40000); o = bpy.context.object
    m, n, l = mat('sundisc'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (1, 0.96, 0.9, 1); e.inputs[1].default_value = 400
    oo = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], oo.inputs[0]); o.data.materials.append(m); o.visible_shadow = False; o.visible_diffuse = False

def nz(n, l, vec, s, det=8, rough=0.55, dist=0.0, w=None):
    t = n.new('ShaderNodeTexNoise'); l.new(vec, t.inputs['Vector']); t.inputs['Scale'].default_value = s; t.inputs['Detail'].default_value = det
    t.inputs['Roughness'].default_value = rough; t.inputs['Distortion'].default_value = dist; return t
def ramp(n, l, x, stops):
    r = n.new('ShaderNodeValToRGB'); l.new(x, r.inputs[0]); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    return r.outputs['Color']
def planet(name, pos, r, kind, tilt=(0.3, 0.0, 0.35)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=192, ring_count=96, location=t2b(*pos)); o = bpy.context.object; o.name = name
    bpy.ops.object.shade_smooth(); o.rotation_euler = tilt
    m, n, l = mat(name); out = n.new('ShaderNodeOutputMaterial'); bs = n.new('ShaderNodeBsdfPrincipled'); l.new(bs.outputs[0], out.inputs['Surface'])
    tc_ = n.new('ShaderNodeTexCoord'); p = tc_.outputs['Object']
    if kind == 'giant':   # bands of cloud stretched round the planet, torn by storms
        sv = n.new('ShaderNodeVectorMath'); sv.operation = 'MULTIPLY'; l.new(p, sv.inputs[0]); sv.inputs[1].default_value = (0.18 / r, 0.18 / r, 3.2 / r)
        warp = nz(n, l, p, 3.0 / r * 1.0, 6, 0.6, 2.5)
        ad = n.new('ShaderNodeVectorMath'); ad.operation = 'ADD'; l.new(sv.outputs[0], ad.inputs[0]); l.new(warp.outputs['Color'], ad.inputs[1])
        band = nz(n, l, ad.outputs[0], 1.0, 14, 0.62, 0.4)
        col = ramp(n, l, band.outputs['Fac'], [(0.30, (0.45, 0.18, 0.06)), (0.42, (0.78, 0.45, 0.18)), (0.52, (0.92, 0.78, 0.55)), (0.62, (0.65, 0.30, 0.10)), (0.72, (0.35, 0.14, 0.05))])
        l.new(col, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.9
    elif kind == 'ice':   # pale blue ice world: long wandering cracks (warped ridged noise, never tiles) and frosted plains
        base = nz(n, l, p, 2.0 / r, 12, 0.62, 0.6)
        crk = nz(n, l, p, 3.5 / r, 10, 0.55, 2.2)
        ab = n.new('ShaderNodeMath'); ab.operation = 'SUBTRACT'; l.new(crk.outputs['Fac'], ab.inputs[0]); ab.inputs[1].default_value = 0.5
        ab2 = n.new('ShaderNodeMath'); ab2.operation = 'ABSOLUTE'; l.new(ab.outputs[0], ab2.inputs[0])
        cr = n.new('ShaderNodeMapRange'); l.new(ab2.outputs[0], cr.inputs['Value']); cr.inputs['From Min'].default_value = 0.0; cr.inputs['From Max'].default_value = 0.03; cr.inputs['To Min'].default_value = 0.0; cr.inputs['To Max'].default_value = 1.0
        mx = n.new('ShaderNodeMath'); mx.operation = 'MULTIPLY'; l.new(base.outputs['Fac'], mx.inputs[0]); l.new(cr.outputs['Result'], mx.inputs[1])
        col = ramp(n, l, mx.outputs[0], [(0.0, (0.12, 0.25, 0.40)), (0.3, (0.50, 0.70, 0.84)), (0.62, (0.84, 0.92, 0.97))])
        l.new(col, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.4; bs.inputs['Coat Weight'].default_value = 0.3
    else:                 # cratered purple moon
        vr = n.new('ShaderNodeTexVoronoi'); l.new(p, vr.inputs['Vector']); vr.inputs['Scale'].default_value = 9.0 / r
        c1 = nz(n, l, p, 4.0 / r, 12, 0.62, 0.2)
        mx = n.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs[0].default_value = 0.35; l.new(c1.outputs['Fac'], mx.inputs[2]); l.new(vr.outputs['Distance'], mx.inputs[3])
        col = ramp(n, l, mx.outputs[0], [(0.2, (0.38, 0.28, 0.50)), (0.5, (0.62, 0.50, 0.76)), (0.8, (0.86, 0.78, 0.94))])
        l.new(col, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.95
        bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.4; l.new(mx.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], bs.inputs['Normal'])
    o.data.materials.append(m)
    if kind in ('giant', 'ice'):   # air: a thin shell that scatters sunlight at the edge
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r * 1.025, segments=192, ring_count=96, location=o.location); at = bpy.context.object; bpy.ops.object.shade_smooth()
        m2, n2, l2 = mat(name + 'air'); o2 = n2.new('ShaderNodeOutputMaterial'); v = n2.new('ShaderNodeVolumeScatter')
        v.inputs['Color'].default_value = (0.55, 0.75, 1.0, 1) if kind == 'ice' else (1.0, 0.85, 0.65, 1); v.inputs['Density'].default_value = 1.2 / r
        l2.new(v.outputs[0], o2.inputs['Volume']); at.data.materials.append(m2)
    return o
def rings(pl, r, tilt):
    bpy.ops.mesh.primitive_circle_add(vertices=512, radius=r * 2.2, fill_type='NGON', location=pl.location); rg = bpy.context.object
    rg.rotation_euler = tilt
    m, n, l = mat('rings'); out = n.new('ShaderNodeOutputMaterial'); bs = n.new('ShaderNodeBsdfPrincipled'); tr = n.new('ShaderNodeBsdfTransparent'); mx = n.new('ShaderNodeMixShader')
    tc_ = n.new('ShaderNodeTexCoord'); ln = n.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; l.new(tc_.outputs['Object'], ln.inputs[0])
    rr = n.new('ShaderNodeMath'); rr.operation = 'DIVIDE'; l.new(ln.outputs['Value'], rr.inputs[0]); rr.inputs[1].default_value = r   # radius in planet radii
    nzb = n.new('ShaderNodeTexNoise'); nzb.noise_dimensions = '1D'; l.new(rr.outputs[0], nzb.inputs['W']); nzb.inputs['Scale'].default_value = 9; nzb.inputs['Detail'].default_value = 10; nzb.inputs['Roughness'].default_value = 0.7
    rmap = n.new('ShaderNodeMapRange'); l.new(rr.outputs[0], rmap.inputs['Value']); rmap.inputs['From Min'].default_value = 1.3; rmap.inputs['From Max'].default_value = 2.15
    dens = ramp(n, l, rmap.outputs['Result'], [((x - 1.3) / 0.85, (v, v, v)) for x, v in ((1.30, 0), (1.36, 0.5), (1.62, 0.9), (1.70, 0.15), (1.76, 0.8), (2.05, 0.6), (2.15, 0))])
    al = n.new('ShaderNodeMath'); al.operation = 'MULTIPLY'; l.new(dens, al.inputs[0]); l.new(nzb.outputs['Fac'], al.inputs[1])
    al2 = n.new('ShaderNodeMath'); al2.operation = 'MULTIPLY'; al2.use_clamp = True; l.new(al.outputs[0], al2.inputs[0]); al2.inputs[1].default_value = 1.6
    col = ramp(n, l, nzb.outputs['Fac'], [(0.3, (0.55, 0.45, 0.35)), (0.7, (0.88, 0.80, 0.68))])
    l.new(col, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 1.0
    l.new(al2.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); tl = n.new('ShaderNodeBsdfTranslucent'); l.new(col, tl.inputs['Color']); m2 = n.new('ShaderNodeMixShader'); m2.inputs[0].default_value = 0.55; l.new(bs.outputs[0], m2.inputs[1]); l.new(tl.outputs[0], m2.inputs[2])
    l.new(m2.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs['Surface'])
    rg.data.materials.append(m)
if 'planets' in PARTS:
    g = planet('giant', (1900, 2600, 2700), 600, 'giant', (0.25, 0.4, 0.3)); rings(g, 600, (1.25, 0.3, 0.2))
    planet('ice', (-2600, -1800, 2900), 500, 'ice')
    planet('moon', (3800, 300, 1500), 260, 'moon')

# ---- 3D gas nebulae (emission + dust, lit from inside by young stars) ----
def nebula(name, centre, size, cols, dens, emis, seed, stars):
    bpy.ops.mesh.primitive_cube_add(size=1, location=t2b(*centre)); o = bpy.context.object; o.name = name
    o.scale = (size[0], size[2], size[1]); o.rotation_euler = (seed * 0.7, seed * 1.3, seed * 0.4)
    m, n, l = mat(name); outn = n.new('ShaderNodeOutputMaterial'); pv = n.new('ShaderNodeVolumePrincipled'); l.new(pv.outputs[0], outn.inputs['Volume'])
    gen = n.new('ShaderNodeTexCoord').outputs['Object']
    def M(op, x, y=None, clamp=False):
        q = n.new('ShaderNodeMath'); q.operation = op; q.use_clamp = clamp
        for i, v in enumerate((x, y)):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): l.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def NZ(vec, s, det, rough, dist, off):
        ad = n.new('ShaderNodeVectorMath'); ad.operation = 'ADD'; l.new(vec, ad.inputs[0]); ad.inputs[1].default_value = off
        return nz(n, l, ad.outputs[0], s, det, rough, dist)
    wn = NZ(gen, 1.5, 3, 0.5, 0.0, (seed, seed, seed))
    wv = n.new('ShaderNodeVectorMath'); wv.operation = 'SUBTRACT'; l.new(wn.outputs['Color'], wv.inputs[0]); wv.inputs[1].default_value = (0.5, 0.5, 0.5)
    ws = n.new('ShaderNodeVectorMath'); ws.operation = 'SCALE'; l.new(wv.outputs[0], ws.inputs[0]); ws.inputs['Scale'].default_value = 0.35
    pp = n.new('ShaderNodeVectorMath'); pp.operation = 'ADD'; l.new(gen, pp.inputs[0]); l.new(ws.outputs[0], pp.inputs[1]); p = pp.outputs[0]
    ln = n.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; l.new(p, ln.inputs[0])
    fall = M('POWER', M('SUBTRACT', 1.0, M('MULTIPLY', ln.outputs['Value'], 2.1), True), 0.8)
    big = NZ(p, 2.4, 10, 0.6, 0.8, (seed * 3, 0, 0)).outputs['Fac']
    mid = NZ(p, 7.0, 12, 0.62, 1.2, (0, seed * 2, 0)).outputs['Fac']
    fine = NZ(p, 20.0, 10, 0.6, 1.0, (seed, 0, 1)).outputs['Fac']
    rid = M('POWER', M('SUBTRACT', 1.0, M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', mid, 2.0), 1.0))), 6.0)
    rid2 = M('POWER', M('SUBTRACT', 1.0, M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', fine, 2.0), 1.0))), 8.0)
    mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    l.new(M('ADD', M('ADD', M('MULTIPLY', big, 0.8), M('MULTIPLY', mid, 0.45)), M('MULTIPLY', fall, 0.45)), mr.inputs['Value']); mr.inputs['From Min'].default_value = 0.78; mr.inputs['From Max'].default_value = 1.15
    f = M('MULTIPLY', M('MULTIPLY', mr.outputs['Result'], M('ADD', 0.12, M('ADD', M('MULTIPLY', rid, 1.4), M('MULTIPLY', rid2, 0.8)))), M('POWER', fall, 0.4))
    l.new(M('MULTIPLY', f, dens), pv.inputs['Density'])
    hue = NZ(p, 1.4, 4, 0.5, 0.0, (0, 0, seed * 5)).outputs['Fac']
    l.new(ramp(n, l, hue, cols), pv.inputs['Emission Color']); l.new(M('MULTIPLY', f, emis), pv.inputs['Emission Strength'])
    pv.inputs['Color'].default_value = (0.25, 0.35, 0.8, 1); pv.inputs['Absorption Color'].default_value = (0.05, 0.03, 0.02, 1); pv.inputs['Anisotropy'].default_value = 0.3
    o.data.materials.append(m)
    rnd = random.Random(seed)
    for i in range(stars):
        lo = [centre[j] + (rnd.random() - 0.5) * size[j] * 0.45 for j in range(3)]
        lt = bpy.data.lights.new(f'{name}s{i}', 'POINT'); lt.energy = rnd.uniform(0.6, 2.0) * 1.2e5 * (size[0] / 500) ** 2; lt.shadow_soft_size = 40 * size[0] / 2000
        lt.color = rnd.choice([(0.7, 0.8, 1.0), (1.0, 0.95, 0.9), (0.6, 0.7, 1.0)])
        lo_ = bpy.data.objects.new(f'{name}s{i}', lt); lo_.location = t2b(*lo); sc.collection.objects.link(lo_)
def nrm(x, y, z, r): l_ = math.sqrt(x * x + y * y + z * z); return (x / l_ * r, y / l_ * r, z / l_ * r)
NK = 12.0  # the nebulae sit far behind the planets: everything about them scaled out by this
if 'nebula' in PARTS:
    nebula('veilA', nrm(0.15, 0.25, 0.95, 1100 * NK), (2200 * NK, 1500 * NK, 1900 * NK), [(0.25, (0.10, 0.30, 1.0)), (0.5, (0.55, 0.16, 0.95)), (0.75, (1.0, 0.20, 0.40))], 0.0012 / NK, 0.0006 / NK, 1.0, 3)
    nebula('emberB', nrm(0.60, -0.15, -0.78, 1100 * NK), (2000 * NK, 1400 * NK, 1700 * NK), [(0.3, (1.0, 0.40, 0.10)), (0.55, (0.95, 0.12, 0.20)), (0.8, (0.20, 0.80, 0.90))], 0.0012 / NK, 0.0005 / NK, 7.3, 2)
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('wrote', OUT)
