# Starport nebulae as real 3D gas: Cycles volumes (emission, absorption and starlight scattering inside),
# rendered from the middle as an equirectangular panorama on a transparent film, in the game's sky axes.
#   blender-python tools/sky/volneb.py <out.exr> <width> <samples> [step_rate]
import bpy, sys, math, random
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[-4:]
out, W, SPP = args[0], int(args[1]), int(args[2]); STEP = float(args[3]) if len(args) > 3 else 1.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP
sc.cycles.use_denoising = False; sc.render.resolution_x = W; sc.render.resolution_y = W // 2
sc.render.film_transparent = True; sc.cycles.volume_step_rate = STEP; sc.cycles.volume_bounces = 1; sc.cycles.max_bounces = 2
sc.cycles.volume_max_steps = 256
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '32'
sc.view_settings.view_transform = 'Standard'
cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; cam.clip_end = 1e5
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
def t2b(x, y, z): return (x, -z, y)

def nebula(name, centre, size, cols, dens, emis, seed, stars):
    bpy.ops.mesh.primitive_cube_add(size=1, location=t2b(*centre)); o = bpy.context.object; o.name = name
    o.scale = (size[0], size[2], size[1]); o.rotation_euler = (seed * 0.7, seed * 1.3, seed * 0.4)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    outn = N.new('ShaderNodeOutputMaterial'); pv = N.new('ShaderNodeVolumePrincipled'); L.new(pv.outputs[0], outn.inputs['Volume'])
    tc = N.new('ShaderNodeTexCoord'); gen = tc.outputs['Object']                      # -0.5..0.5 inside the box (unit cube, scaled)
    def nz(vec, s, det, rough, dist, off):
        mp = N.new('ShaderNodeVectorMath'); mp.operation = 'ADD'; L.new(vec, mp.inputs[0]); mp.inputs[1].default_value = off
        n = N.new('ShaderNodeTexNoise'); L.new(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = s
        n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; return n
    def M(op, a, b=None, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    # warp, then a soft-edged blob broken up by noise
    wn = nz(gen, 1.5, 3, 0.5, 0.0, (seed, seed, seed))
    wv = N.new('ShaderNodeVectorMath'); wv.operation = 'SUBTRACT'; L.new(wn.outputs['Color'], wv.inputs[0]); wv.inputs[1].default_value = (0.5, 0.5, 0.5)
    ws = N.new('ShaderNodeVectorMath'); ws.operation = 'SCALE'; L.new(wv.outputs[0], ws.inputs[0]); ws.inputs['Scale'].default_value = 0.35
    p = N.new('ShaderNodeVectorMath'); p.operation = 'ADD'; L.new(gen, p.inputs[0]); L.new(ws.outputs[0], p.inputs[1]); p = p.outputs[0]
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(p, ln.inputs[0])
    fall = M('SUBTRACT', 1.0, M('MULTIPLY', ln.outputs['Value'], 2.1), True)          # 1 in the middle, 0 at the edge
    fall = M('POWER', fall, 0.8)
    big = nz(p, 2.4, 10, 0.6, 0.8, (seed * 3, 0, 0)).outputs['Fac']
    mid = nz(p, 7.0, 12, 0.62, 1.2, (0, seed * 2, 0)).outputs['Fac']
    fine = nz(p, 20.0, 10, 0.6, 1.0, (seed, 0, 1)).outputs['Fac']
    rid = M('POWER', M('SUBTRACT', 1.0, M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', mid, 2.0), 1.0))), 6.0)    # bright sheets and filaments
    rid2 = M('POWER', M('SUBTRACT', 1.0, M('ABSOLUTE', M('SUBTRACT', M('MULTIPLY', fine, 2.0), 1.0))), 8.0)
    mr = N.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
    L.new(M('ADD', M('ADD', M('MULTIPLY', big, 0.8), M('MULTIPLY', mid, 0.45)), M('MULTIPLY', fall, 0.45)), mr.inputs['Value']); mr.inputs['From Min'].default_value = 0.78; mr.inputs['From Max'].default_value = 1.15
    f = M('MULTIPLY', M('MULTIPLY', mr.outputs['Result'], M('ADD', 0.12, M('ADD', M('MULTIPLY', rid, 1.4), M('MULTIPLY', rid2, 0.8)))), M('POWER', fall, 0.4))
    L.new(M('MULTIPLY', f, dens), pv.inputs['Density'])
    d = f
    hue = nz(p, 1.4, 4, 0.5, 0.0, (0, 0, seed * 5)).outputs['Fac']
    cr = N.new('ShaderNodeValToRGB'); L.new(hue, cr.inputs[0]); e = cr.color_ramp.elements
    while len(e) < len(cols): e.new(0.5)
    for el, (pp, c) in zip(e, cols): el.position = pp; el.color = (*c, 1)
    L.new(cr.outputs[0], pv.inputs['Emission Color']); L.new(M('MULTIPLY', d, emis), pv.inputs['Emission Strength'])
    pv.inputs['Color'].default_value = (0.25, 0.35, 0.8, 1); pv.inputs['Absorption Color'].default_value = (0.05, 0.03, 0.02, 1)
    pv.inputs['Anisotropy'].default_value = 0.3
    o.data.materials.append(m)
    # young stars buried in the gas: they light it from inside
    rnd = random.Random(seed)
    for i in range(stars):
        lo = [centre[j] + (rnd.random() - 0.5) * size[j] * 0.45 for j in range(3)]
        ld = bpy.data.lights.new(f'{name}s{i}', 'POINT'); ld.energy = rnd.uniform(0.6, 2.0) * 6e5 * (size[0] / 500) ** 2; ld.shadow_soft_size = 2
        ld.color = rnd.choice([(0.7, 0.8, 1.0), (1.0, 0.95, 0.9), (0.6, 0.7, 1.0)])
        lo_ = bpy.data.objects.new(f'{name}s{i}', ld); lo_.location = t2b(*lo); sc.collection.objects.link(lo_)
    return o

def nrm(x, y, z, r): l = math.sqrt(x*x+y*y+z*z); return (x/l*r, y/l*r, z/l*r)
nebula('veilA', nrm(-0.45, 0.70, 0.55, 1100), (2200, 1500, 1900), [(0.25, (0.10, 0.30, 1.0)), (0.5, (0.55, 0.16, 0.95)), (0.75, (1.0, 0.20, 0.40))], 0.002, 0.003, 1.0, 4)
nebula('emberB', nrm(0.60, -0.15, -0.78, 1100), (2000, 1400, 1700), [(0.3, (1.0, 0.40, 0.10)), (0.55, (0.95, 0.12, 0.20)), (0.8, (0.20, 0.80, 0.90))], 0.002, 0.003, 7.3, 3)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('wrote', out)
