# Tsunami Beach sky panorama (Blender / Cycles). A real photographed holiday sky (Poly Haven "sunflowers" pure sky
# HDRI, CC0) over an open sea drawn in Blender, which reflects it all the way to a crisp horizon, with a few rocky
# islands out to sea, a long green coast of hills and chalk cliffs behind the town (to the west), a far headland and
# some distant sails. Aerial haze comes from the sky itself, so far land melts into the horizon. Rendered as a 360
# equirect panorama (Radiance .hdr) that tools/sky/beach_encode.py grades into the JPGs the game loads
# (src/39-beach-sky.js).
#   python beach_sky.py <sky.hdr> <out.hdr> [width] [samples]
# Axes (same as the other skies): three.js (x, y, z) = Blender (x, -z, y); panorama u = 0.5 + atan2(z, x) / 2pi in
# three.js, top row = +y. The game's sun (SUN_OFF, src/02) is (-70, 72, 40) in three.js: the HDRI is turned so its
# sun sits there. On the beach the sea is to the north (three -z), east and south; the land is to the west (-x).
import sys, math
import numpy as np
import bpy

hdr, out = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 4096
SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 32
rng = np.random.default_rng(11)
HDRI_SUN_U = 0.6001   # where the sun is across the HDRI (brightest spot), Blender's equirect convention
ROT_FIX = math.pi   # (checked by a test render: puts the sun at the game's u = 0.917)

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

# ---------- world: the photographed sky, turned so its sun matches the game's ----------
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(hdr)
bg = nt.nodes.new('ShaderNodeBackground'); wo = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], bg.inputs['Color']); nt.links.new(bg.outputs['Background'], wo.inputs['Surface'])
az_hdri = (HDRI_SUN_U - 0.5) * 2 * math.pi           # Blender equirect: u = atan2(d.y, -d.x) / 2pi + 0.5
az_target = math.atan2(-40, 70)                       # the game sun in Blender (x, y) = (-70, -40), as atan2(y, -x)
mp.inputs['Rotation'].default_value = (0, 0, az_target - az_hdri + ROT_FIX)
SUN = np.array([-70.0, -40.0, 72.0]); SUN /= np.linalg.norm(SUN)

# ---------- camera: 360 panorama, looking along +X (Blender), z up ----------
cam_d = bpy.data.cameras.new('pano'); cam_d.type = 'PANO'; cam_d.clip_start = 1; cam_d.clip_end = 200000
try: cam_d.panorama_type = 'EQUIRECTANGULAR'
except Exception: cam_d.cycles.panorama_type = 'EQUIRECTANGULAR'
cam = bpy.data.objects.new('pano', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, 0, 12); cam.rotation_euler = (math.radians(90), 0, math.radians(-90))

# ---------- noise ----------
LAT = rng.uniform(-1, 1, (4, 256, 256, 2))
def vnoise(x, y, oc):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
    G = LAT[oc % 4]
    def g(ix, iy, dx, dy):
        v = G[ix & 255, iy & 255]; return v[..., 0] * dx + v[..., 1] * dy
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); w = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a = g(xi, yi, fx, fy); b = g(xi + 1, yi, fx - 1, fy); c = g(xi, yi + 1, fx, fy - 1); d = g(xi + 1, yi + 1, fx - 1, fy - 1)
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * w
def fbm2(x, y, oct=6, f0=1.0):
    v = np.zeros_like(x); amp = 1.0; f = f0; tot = 0
    for o in range(oct):
        v += vnoise(x * f + o * 5.1, y * f + o * 3.3, o + 1) * amp; tot += amp; amp *= 0.5; f *= 2.0
    return v / tot

# ---------- materials ----------
def haze_mix(t, surf, haze_k, low_mist=0.05):
    """mix a surface shader with the sky's horizon colour by distance (aerial haze)"""
    ge = t.nodes.new('ShaderNodeNewGeometry'); neg = t.nodes.new('ShaderNodeVectorMath'); neg.operation = 'SCALE'; neg.inputs['Scale'].default_value = -1
    t.links.new(ge.outputs['Incoming'], neg.inputs[0])
    sep = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(neg.outputs['Vector'], sep.inputs[0])
    com = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(sep.outputs['X'], com.inputs['X']); t.links.new(sep.outputs['Y'], com.inputs['Y']); com.inputs['Z'].default_value = 0.03
    nrm = t.nodes.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'; t.links.new(com.outputs['Vector'], nrm.inputs[0])
    mp2 = t.nodes.new('ShaderNodeMapping'); mp2.inputs['Rotation'].default_value = mp.inputs['Rotation'].default_value; t.links.new(nrm.outputs['Vector'], mp2.inputs['Vector'])
    he = t.nodes.new('ShaderNodeTexEnvironment'); he.image = env.image; t.links.new(mp2.outputs['Vector'], he.inputs['Vector'])
    em = t.nodes.new('ShaderNodeEmission'); t.links.new(he.outputs['Color'], em.inputs['Color'])
    lp = t.nodes.new('ShaderNodeLightPath')
    mul = t.nodes.new('ShaderNodeMath'); mul.operation = 'DIVIDE'; t.links.new(lp.outputs['Ray Length'], mul.inputs[0]); mul.inputs[1].default_value = -haze_k
    ex = t.nodes.new('ShaderNodeMath'); ex.operation = 'EXPONENT'; t.links.new(mul.outputs[0], ex.inputs[0])
    inv = t.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; t.links.new(ex.outputs[0], inv.inputs[1])
    gp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(ge.outputs['Position'], gp.inputs[0])
    low = t.nodes.new('ShaderNodeMapRange'); t.links.new(gp.outputs['Z'], low.inputs['Value']); low.inputs['From Min'].default_value = 0; low.inputs['From Max'].default_value = 120; low.inputs['To Min'].default_value = low_mist; low.inputs['To Max'].default_value = 0
    add = t.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; add.use_clamp = True; t.links.new(inv.outputs[0], add.inputs[0]); t.links.new(low.outputs[0], add.inputs[1])
    mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(add.outputs[0], mx.inputs['Fac']); t.links.new(surf, mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2])
    return mx.outputs[0]

def land_mat(name, haze_k, bump_scale):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial')
    at = t.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'col'
    pr = t.nodes.new('ShaderNodeBsdfPrincipled'); pr.inputs['Roughness'].default_value = 0.9
    t.links.new(at.outputs['Color'], pr.inputs['Base Color'])
    tc2 = t.nodes.new('ShaderNodeTexCoord'); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump_scale; nz.inputs['Detail'].default_value = 8
    t.links.new(tc2.outputs['Object'], nz.inputs['Vector'])
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.5
    t.links.new(nz.outputs['Fac'], bu.inputs['Height']); t.links.new(bu.outputs['Normal'], pr.inputs['Normal'])
    t.links.new(haze_mix(t, pr.outputs[0], haze_k), o.inputs['Surface'])
    return m

def sea_mat():
    m = bpy.data.materials.new('sea'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new('ShaderNodeOutputMaterial')
    pr = t.nodes.new('ShaderNodeBsdfPrincipled')
    pr.inputs['Base Color'].default_value = (0.006, 0.05, 0.075, 1); pr.inputs['Roughness'].default_value = 0.09; pr.inputs['IOR'].default_value = 1.33
    tc2 = t.nodes.new('ShaderNodeTexCoord')
    # wind-blown chop: long swells and fine ripples, both stretched across the wind
    mpw = t.nodes.new('ShaderNodeMapping'); mpw.inputs['Scale'].default_value = (1, 2.2, 1); t.links.new(tc2.outputs['Object'], mpw.inputs['Vector'])
    n1 = t.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 0.02; n1.inputs['Detail'].default_value = 6; n1.inputs['Roughness'].default_value = 0.6
    n2 = t.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.9; n2.inputs['Detail'].default_value = 4
    t.links.new(mpw.outputs['Vector'], n1.inputs['Vector']); t.links.new(mpw.outputs['Vector'], n2.inputs['Vector'])
    ad = t.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; t.links.new(n1.outputs['Fac'], ad.inputs[0]); t.links.new(n2.outputs['Fac'], ad.inputs[1])
    bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.6; bu.inputs['Distance'].default_value = 0.35
    t.links.new(ad.outputs[0], bu.inputs['Height']); t.links.new(bu.outputs['Normal'], pr.inputs['Normal'])
    t.links.new(haze_mix(t, pr.outputs[0], 60000, 0.0), o.inputs['Surface'])
    return m

# ---------- the sea, to the horizon ----------
bpy.ops.mesh.primitive_circle_add(vertices=128, radius=60000, fill_type='NGON', location=(0, 0, 0))
seaO = bpy.context.active_object; seaO.data.materials.append(sea_mat())

# ---------- land: a heightfield on a polar patch (azimuth a0..a1, radius r0..r1) ----------
def patch(name, a0, a1, r0, r1, nA, nR, hfun):
    A = np.linspace(a0, a1, nA)[:, None]
    R = np.linspace(0, 1, nR)[None, :]
    rr = r0 + (r1 - r0) * R
    X, Y = np.cos(A) * rr, np.sin(A) * rr
    H = hfun(X, Y, (A - a0) / (a1 - a0), R)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    i = np.arange(nA - 1)[:, None]; j = np.arange(nR - 1)[None, :]
    faces = np.stack([i * nR + j, (i + 1) * nR + j, (i + 1) * nR + j + 1, i * nR + j + 1], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob, me, H, X, Y

def paint(me, H, kind, X, Y):
    col = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    nA, nR = H.shape
    # how upright the ground is, from the height grid (Blender's own vertex normals aren't ready here)
    dA = np.gradient(H, axis=0) / np.maximum(np.hypot(np.gradient(X, axis=0), np.gradient(Y, axis=0)), 1e-3)
    dR = np.gradient(H, axis=1) / np.maximum(np.hypot(np.gradient(X, axis=1), np.gradient(Y, axis=1)), 1e-3)
    nz = 1 / np.sqrt(1 + dA * dA + dR * dR)
    # noise in world metres (not grid steps): grid-space noise came out as tall vertical streaks on the far coast
    gx, gy = X / 420.0, Y / 420.0
    n = fbm2(gx, gy, 4) + rng.uniform(-1, 1, (nA, nR)) * 0.06
    t = np.clip(0.5 + n * 1.5, 0, 1)[..., None]
    grass = np.array([0.055, 0.12, 0.03]); grass2 = np.array([0.12, 0.16, 0.05]); wood = np.array([0.025, 0.055, 0.02])
    chalk = np.array([0.62, 0.6, 0.52]); rock = np.array([0.16, 0.14, 0.11]); sand = np.array([0.55, 0.45, 0.28])
    c = grass + (grass2 - grass) * t
    # fields (a patchwork of greens and gold) on the gentle land, woods in the hollows
    if kind == 'coast':
        fx = np.floor(gx * 2.2 + fbm2(gx * 0.5, gy * 0.5, 2) * 1.5); fy = np.floor(gy * 2.6 + fbm2(gy * 0.5, gx * 0.5, 2) * 1.5)
        cell = (np.sin(fx * 12.9898 + fy * 78.233) * 43758.5453) % 1
        fld = np.where(cell[..., None] < 0.25, np.array([0.30, 0.25, 0.08]), np.where(cell[..., None] < 0.55, grass2 * 1.25, grass))
        flat = np.clip((nz - 0.9) / 0.06, 0, 1)[..., None]
        c = c + (fld - c) * flat * 0.8
        c = c + (wood - c) * (np.clip(-n * 3, 0, 1) * (1 - flat[..., 0]))[..., None]
    steep = np.clip((0.75 - nz) / 0.2, 0, 1)[..., None]
    c = c + ((chalk if kind == 'coast' else rock) - c) * steep
    low = np.clip(1 - H / 6, 0, 1)[..., None]
    c = c + (sand - c) * low * (1 - steep[..., 0:1])
    out = np.concatenate([c, np.ones((nA, nR, 1))], -1).astype(np.float32)
    col.data.foreach_set('color', out.reshape(-1))

def coast_h(X, Y, A, R):
    # rolling downs behind the town, falling to white cliffs at the sea at either end of the coast
    s = 1 / 900.0
    h = 0.5 + 0.6 * fbm2(X * s, Y * s, 4)
    big = 0.6 + 0.6 * fbm2(X / 4000.0, Y / 4000.0, 2)
    ends = np.clip(np.minimum(A, 1 - A) / 0.18, 0, 1) ** 0.7     # the coast ends in cliffs, not a wall
    near = np.clip(R / 0.05, 0, 1) ** 0.5                         # the shore edge drops into the sea
    return (40 + 560 * h * big) * ends * near - 8

# the west coast (Blender -x), from the north-west round to the south-west
coast, coastM, coastH, cX, cY = patch('coast', math.radians(118), math.radians(250), 2600, 11000, 1400, 260, coast_h)
paint(coastM, coastH, 'coast', cX, cY); coast.data.materials.append(land_mat('coast', 38000, 0.01))

def headland_h(X, Y, A, R):
    s = 1 / 700.0
    h = 0.5 + 0.6 * fbm2(X * s + 40, Y * s, 4)
    prof = np.sin(np.clip(A, 0, 1) * math.pi) ** 0.6 * np.clip(R / 0.08, 0, 1) ** 0.5 * np.clip((1 - R) / 0.4, 0, 1)
    return (20 + 210 * h) * prof - 6
# a far headland across the water to the south-east
head, headM, headH, hX, hY = patch('headland', math.radians(-80), math.radians(-38), 9000, 16000, 260, 50, headland_h)
paint(headM, headH, 'coast', hX, hY); head.data.materials.append(land_mat('headland', 30000, 0.01))

# ---------- islands out to sea (north and east) ----------
def island(name, az_deg, dist, rad, hgt, seed):
    a = math.radians(az_deg); cx, cy = math.cos(a) * dist, math.sin(a) * dist
    nA, nR = 160, 40
    A = np.linspace(0, 2 * math.pi, nA, endpoint=False)[:, None]; R = np.linspace(0, 1, nR)[None, :]
    wob = 1 + 0.25 * np.sin(A * 3 + seed) + 0.12 * np.sin(A * 7 + seed * 2)
    rr = R * rad * wob
    X, Y = cx + np.cos(A) * rr, cy + np.sin(A) * rr * 0.65
    n = fbm2((X - cx) / 260 + seed * 10, (Y - cy) / 260, 6)
    prof = (1 - R ** 2.2)
    H = hgt * prof * (0.75 + 0.5 * n) + hgt * 0.45 * np.clip((R - 0.82) * -6, -1, 0) - 4   # a cliff ring at the shore
    H = np.maximum(H, -6)
    verts = np.stack([X, Y, H], -1).reshape(-1, 3)
    i = np.arange(nA)[:, None]; j = np.arange(nR - 1)[None, :]; i2 = (i + 1) % nA
    faces = np.stack([i * nR + j, i2 * nR + j, i2 * nR + j + 1, i * nR + j + 1], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], faces.tolist()); me.update()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    paint(me, H, 'island', X, Y); ob.data.materials.append(land_mat(name, 34000, 0.02))

# (Blender azimuth: +y = three's north = out to sea from the bay)
island('isl1', 72, 3800, 520, 120, 1)
island('isl2', 103, 6200, 900, 210, 2)
island('isl3', 38, 5200, 380, 70, 3)
island('isl4', 12, 9000, 1200, 160, 4)
island('isl5', -20, 7000, 300, 55, 5)

# ---------- distant sails ----------
sail_m = bpy.data.materials.new('sail'); sail_m.use_nodes = True; st = sail_m.node_tree; st.nodes.clear()
so = st.nodes.new('ShaderNodeOutputMaterial'); sp = st.nodes.new('ShaderNodeBsdfPrincipled'); sp.inputs['Base Color'].default_value = (0.85, 0.85, 0.82, 1); sp.inputs['Roughness'].default_value = 0.7
st.links.new(haze_mix(st, sp.outputs[0], 30000, 0.0), so.inputs['Surface'])
for k, (az, d) in enumerate([(55, 1800), (84, 2600), (20, 3100), (128, 3900), (-5, 2300), (64, 5200), (-48, 4200)]):
    a = math.radians(az); x, y = math.cos(a) * d, math.sin(a) * d
    hgt = 9 + (k % 3) * 2
    me = bpy.data.meshes.new('sail%d' % k)
    me.from_pydata([(x, y, 1.2), (x + 3.5 * math.sin(a), y - 3.5 * math.cos(a), 1.2), (x + 0.3 * math.sin(a), y - 0.3 * math.cos(a), hgt),
                    (x - 2, y, 0.2), (x + 6 * math.sin(a) - 2, y - 6 * math.cos(a), 0.2), (x + 6 * math.sin(a) - 2, y - 6 * math.cos(a), 1.6), (x - 2, y, 1.6)],
                   [], [(0, 1, 2), (3, 4, 5, 6)])
    ob = bpy.data.objects.new('sail%d' % k, me); sc.collection.objects.link(ob); ob.data.materials.append(sail_m)

sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('wrote', out)
