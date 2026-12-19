# Magical Forest sky panoramas (Blender / Cycles). A real photographed sky (Poly Haven "pure sky" HDRI, CC0)
# lights two rings of distant land drawn in Blender: far snowy peaks and nearer wooded hills, with aerial haze
# taken from the sky itself so they melt into the horizon. Rendered as a 360 equirect panorama (Radiance .hdr) that
# tools/sky/forest_encode.py grades into the JPGs the game loads (src/39-forest-sky.js).
#   python forest_sky.py <sky.hdr> <out.hdr> [width] [samples] [tod]
#   tod: morning | midday | dusk | night (night darkens the land and lifts the snow a little)
# Panorama axes (same as the Starport sky): u = 0.5 + atan2(z, x) / 2pi in three.js, top row = +y.
import sys, math
import numpy as np
import bpy

hdr, out = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 4096
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 48
TOD = sys.argv[5] if len(sys.argv) > 5 else 'midday'
rng = np.random.default_rng(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SPP
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.resolution_x, sc.render.resolution_y = W, W // 2
sc.render.image_settings.file_format = 'HDR'

sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'

# ---------- world: the photographed sky ----------
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(hdr)
bg = nt.nodes.new('ShaderNodeBackground'); wo = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(env.outputs['Color'], bg.inputs['Color']); nt.links.new(bg.outputs['Background'], wo.inputs['Surface'])

# ---------- camera: 360 panorama, looking along +X (Blender), z up ----------
cam_d = bpy.data.cameras.new('pano'); cam_d.type = 'PANO'; cam_d.clip_start = 1; cam_d.clip_end = 200000
try: cam_d.panorama_type = 'EQUIRECTANGULAR'
except Exception: cam_d.cycles.panorama_type = 'EQUIRECTANGULAR'
cam = bpy.data.objects.new('pano', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, 0, 14); cam.rotation_euler = (math.radians(90), 0, math.radians(-90))

# ---------- the land rings: 2D ridged fractal noise on a polar grid round the camera ----------
LAT = rng.uniform(-1, 1, (4, 256, 256, 2))
def vnoise(x, y, oc):
    # gradient noise on a 256 lattice (wraps), smooth steps
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
    G = LAT[oc % 4]
    def g(ix, iy, dx, dy):
        v = G[ix & 255, iy & 255]; return v[..., 0] * dx + v[..., 1] * dy
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); w = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a = g(xi, yi, fx, fy); b = g(xi + 1, yi, fx - 1, fy); c = g(xi, yi + 1, fx, fy - 1); d = g(xi + 1, yi + 1, fx - 1, fy - 1)
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * w
def ridged(x, y, oct=8, f0=1.0):
    v = np.zeros_like(x); amp = 1.0; f = f0; wgt = np.ones_like(x); tot = 0
    for o in range(oct):
        n = 1 - np.abs(vnoise(x * f + o * 17.3, y * f - o * 9.1, o) * 1.6)
        n = n * n * wgt; wgt = np.clip(n * 1.6, 0, 1)
        v += n * amp; tot += amp; amp *= 0.5; f *= 2.1
    return v / tot
def fbm2(x, y, oct=6, f0=1.0):
    v = np.zeros_like(x); amp = 1.0; f = f0; tot = 0
    for o in range(oct):
        v += vnoise(x * f + o * 5.1, y * f + o * 3.3, o + 1) * amp; tot += amp; amp *= 0.5; f *= 2.0
    return v / tot

def ring(name, r0, r1, nA, nR, hfun):
    A = np.linspace(0, 2 * math.pi, nA, endpoint=False)[:, None]
    R = (np.linspace(0, 1, nR) ** 1.3)[None, :]
    rr = r0 + (r1 - r0) * R
    X, Y = np.cos(A) * rr, np.sin(A) * rr
    H = hfun(X, Y, R)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    i = np.arange(nA)[:, None]; j = np.arange(nR - 1)[None, :]; i2 = (i + 1) % nA
    faces = np.stack([i * nR + j, i2 * nR + j, i2 * nR + j + 1, i * nR + j + 1], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    me.shade_smooth() if hasattr(me, 'shade_smooth') else [setattr(p, 'use_smooth', True) for p in me.polygons]
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob, me, H

def peaks(X, Y, R):
    s = 1 / 2600.0
    big = np.clip(0.5 + 0.9 * fbm2(X * s * 0.35, Y * s * 0.35, 3), 0.15, 1.2)   # where the high massifs are
    h = ridged(X * s, Y * s, 8) ** 1.5
    prof = np.clip(np.sin(np.clip(R * 1.15, 0, 1) * math.pi * 0.5) * 1.2, 0, 1) * np.clip((1 - R) * 4, 0, 1) ** 0.5
    return (120 + 3200 * h * big) * prof - 60

def hills(X, Y, R):
    s = 1 / 700.0
    h = 0.5 + 0.5 * fbm2(X * s, Y * s, 6)
    prof = np.sin(np.clip(R, 0, 1) * math.pi) ** 0.5
    return (60 + 420 * h) * prof - 30

far, farM, farH = ring('peaks', 7000, 15000, 2048, 140, peaks)
mid, midM, midH = ring('hills', 3000, 5200, 2048, 48, hills)

# vertex colours: forest low down, rock above the tree line, snow on top (and less on the steep faces)
def paint(me, H, kind):
    col = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    nA, nR = H.shape
    nz = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('normal', nz); nz = nz.reshape(nA, nR, 3)[..., 2]
    n = rng.uniform(-1, 1, (nA, nR)) * 0.5 + fbm2(*np.meshgrid(np.arange(nA) * 0.05, np.arange(nR) * 0.2, indexing="ij"), 4)
    forest = np.array([0.030, 0.062, 0.028]); forest2 = np.array([0.060, 0.090, 0.035])
    rock = np.array([0.075, 0.07, 0.065]); rock2 = np.array([0.15, 0.135, 0.12]); snow = np.array([0.82, 0.85, 0.90])
    t = np.clip(0.5 + n, 0, 1)[..., None]
    c = forest + (forest2 - forest) * t
    if kind == 'peaks':
        tree = 650 + 220 * n; snowl = 1900 + 350 * n
        rk = rock + (rock2 - rock) * t
        k = np.clip((H - tree) / 200, 0, 1)[..., None]; c = c + (rk - c) * k
        steep = np.clip((nz - 0.62) / 0.15, 0, 1)
        k = (np.clip((H - snowl) / 180, 0, 1) * steep)[..., None]; c = c + (snow - c) * k
    else:
        # meadows on the gentler tops
        k = (np.clip((nz - 0.93) / 0.05, 0, 1) * np.clip(H / 300, 0, 1) * 0.5)[..., None]; c = c + (np.array([0.11, 0.14, 0.05]) - c) * k
    out = np.concatenate([c, np.ones((nA, nR, 1))], -1).astype(np.float32)
    col.data.foreach_set('color', out.reshape(-1))

paint(farM, farH, 'peaks'); paint(midM, midH, 'hills')

def land_mat(name, haze_k, bump_scale):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial')
    at = t.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'col'
    pr = t.nodes.new('ShaderNodeBsdfPrincipled'); pr.inputs['Roughness'].default_value = 0.92
    t.links.new(at.outputs['Color'], pr.inputs['Base Color'])
    # tree-canopy / rock bump
    tc = t.nodes.new('ShaderNodeTexCoord'); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump_scale; nz.inputs['Detail'].default_value = 8
    t.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.6
    t.links.new(nz.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs['Normal'], pr.inputs['Normal'])
    # aerial haze: the sky's own colour just above the horizon in the direction we look
    ge = t.nodes.new('ShaderNodeNewGeometry'); neg = t.nodes.new('ShaderNodeVectorMath'); neg.operation = 'SCALE'; neg.inputs['Scale'].default_value = -1
    t.links.new(ge.outputs['Incoming'], neg.inputs[0])
    sep = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(neg.outputs['Vector'], sep.inputs[0])
    com = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(sep.outputs['X'], com.inputs['X']); t.links.new(sep.outputs['Y'], com.inputs['Y']); com.inputs['Z'].default_value = 0.035
    nrm = t.nodes.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'; t.links.new(com.outputs['Vector'], nrm.inputs[0])
    he = t.nodes.new('ShaderNodeTexEnvironment'); he.image = env.image; t.links.new(nrm.outputs['Vector'], he.inputs['Vector'])
    em = t.nodes.new('ShaderNodeEmission'); t.links.new(he.outputs['Color'], em.inputs['Color'])
    lp = t.nodes.new('ShaderNodeLightPath')
    # fac = 1 - exp(-len / k), plus extra haze low down (valley mist)
    mul = t.nodes.new('ShaderNodeMath'); mul.operation = 'DIVIDE'; t.links.new(lp.outputs['Ray Length'], mul.inputs[0]); mul.inputs[1].default_value = -haze_k
    ex = t.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; t.links.new(mul.outputs[0], ex.inputs[0])
    inv = t.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; t.links.new(ex.outputs[0], inv.inputs[1])
    gp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(ge.outputs['Position'], gp.inputs[0])
    low = t.nodes.new('ShaderNodeMapRange'); t.links.new(gp.outputs['Z'], low.inputs['Value']); low.inputs['From Min'].default_value = 0; low.inputs['From Max'].default_value = 420; low.inputs['To Min'].default_value = 0.22; low.inputs['To Max'].default_value = 0
    add = t.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; add.use_clamp = True; t.links.new(inv.outputs[0], add.inputs[0]); t.links.new(low.outputs[0], add.inputs[1])
    mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(add.outputs[0], mx.inputs['Fac']); t.links.new(pr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], o.inputs['Surface'])
    return m

hk = {'morning': 16000, 'midday': 26000, 'dusk': 16000, 'night': 30000}.get(TOD, 15000)
far.data.materials.append(land_mat('peaks', hk, 0.004)); mid.data.materials.append(land_mat('hills', hk * 0.9, 0.02))

# the ground under the horizon: haze-coloured, so the bottom of the panorama is the colour of the fog
bpy.ops.mesh.primitive_circle_add(vertices=64, radius=30000, fill_type='NGON', location=(0, 0, -30))
gnd = bpy.context.active_object; gm = land_mat('ground', 1, 0.01); gnd.data.materials.append(gm)

sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('wrote', out)
