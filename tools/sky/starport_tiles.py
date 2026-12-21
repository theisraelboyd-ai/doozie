# Starport scenery tiles, baked in Blender (Cycles): the halo's floor seen from above, and the halo's rim
# wall seen face on. Both tile seamlessly (every piece is copied into the eight neighbouring tiles, so
# shadows and edges carry across the seams). The game draws them unlit (the lighting is in the picture).
#   python tools/sky/starport_tiles.py <out_dir> [floor|wall|both] [samples] [scale]
# needs bpy 5.0.1 (pip install bpy). Writes floor.png and wall.png (8-bit sRGB).
import bpy, bmesh, sys, math, random, os
from mathutils import Vector

out = sys.argv[1] if len(sys.argv) > 1 else 'tiles-out'
which = sys.argv[2] if len(sys.argv) > 2 else 'both'
SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 48
SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
os.makedirs(out, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '8'
    sc.render.film_transparent = False
    return sc

def mat(name, col, rough=0.5, metal=0.0, emit=None, estr=0.0, noise=0.0, panel=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    if noise or panel:
        # break the colour up: big blotches (noise) and plate-to-plate shade (a voronoi of plates)
        tc = nt.nodes.new('ShaderNodeTexCoord'); mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = 1
        mix.inputs['Color1'].default_value = (*col, 1)
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.08; nz.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeMapRange'); ramp.inputs['From Min'].default_value = 0.3; ramp.inputs['From Max'].default_value = 0.7
        ramp.inputs['To Min'].default_value = 1 - noise; ramp.inputs['To Max'].default_value = 1 + noise * 0.4
        nt.links.new(nz.outputs['Fac'], ramp.inputs['Value'])
        if panel:
            vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'F1'; vo.distance = 'CHEBYCHEV'; vo.inputs['Scale'].default_value = 0.35
            nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
            mr2 = nt.nodes.new('ShaderNodeMapRange'); mr2.inputs['To Min'].default_value = 1 - panel; mr2.inputs['To Max'].default_value = 1 + panel * 0.5
            nt.links.new(vo.outputs['Color'], mr2.inputs['Value'])
            mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
            nt.links.new(ramp.outputs['Result'], mul.inputs[0]); nt.links.new(mr2.outputs['Result'], mul.inputs[1])
            fac = mul.outputs['Value']
        else: fac = ramp.outputs['Result']
        cmb = nt.nodes.new('ShaderNodeCombineColor')
        for i in range(3): nt.links.new(fac, cmb.inputs[i])
        nt.links.new(cmb.outputs['Color'], mix.inputs['Color2'])
        nt.links.new(mix.outputs['Color'], b.inputs['Base Color'])
    return m

class Mesh:
    """one bmesh with material slots; boxes, cylinders and spheres added straight in"""
    def __init__(self, name, mats):
        self.bm = bmesh.new(); self.name = name; self.mats = mats
    def box(self, c, s, mi, rz=0.0):
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = r['verts']
        for v in vs:
            p = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
            if rz: p.rotate(__import__('mathutils').Euler((0, 0, rz)))
            v.co = p + Vector(c)
        for f in {f for v in vs for f in v.link_faces}: f.material_index = mi
    def cyl(self, c, r, h, mi, seg=16, r2=None):
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        for v in res['verts']: v.co += Vector(c)
        for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = mi
    def dome(self, c, r, mi, seg=16):
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=seg // 2, radius=r)
        kill = [v for v in res['verts'] if v.co.z < -0.01]
        for v in res['verts']: v.co += Vector(c)
        bmesh.ops.delete(self.bm, geom=kill, context='VERTS')
        for f in {f for v in res['verts'] if v.is_valid for f in v.link_faces}: f.material_index = mi
    def finish(self, bevel=0.0):
        me = bpy.data.meshes.new(self.name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        ob = bpy.data.objects.new(self.name, me)
        if bevel:
            md = ob.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 1; md.limit_method = 'ANGLE'
        return ob

def tile_copies(sc, obs, W, H, plane):
    """the tile's pieces into a collection, instanced into the 3 x 3 neighbourhood so everything wraps"""
    col = bpy.data.collections.new('tile')
    for o in obs: col.objects.link(o)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            e = bpy.data.objects.new(f'inst{i}{j}', None); e.instance_type = 'COLLECTION'; e.instance_collection = col
            e.location = (i * W, j * H, 0) if plane == 'xy' else (i * W, 0, j * H)
            sc.collection.objects.link(e)

def render(sc, path, res):
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = int(100 * SCALE)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('wrote', path, flush=True)

# ------------------------------------------------------------------------------------------------------------
# the floor: 200 m round the ring (x) by 100 m across it (y), seen from straight above
def floor():
    sc = reset(); rnd = random.Random(7); W, H = 200.0, 100.0
    M = [mat('plate', (0.08, 0.09, 0.12), 0.55, 0.6, noise=0.35, panel=0.25),          # 0 the floor plates
         mat('hull', (0.30, 0.33, 0.40), 0.4, 0.7, noise=0.25, panel=0.2),               # 1 light hull blocks
         mat('hull2', (0.12, 0.135, 0.17), 0.45, 0.7, noise=0.3, panel=0.2),             # 2 dark blocks
         mat('cyan', (0.1, 0.6, 0.8), 0.3, 0, (0.24, 0.9, 1.0), 6),                     # 3 cyan lights
         mat('pink', (0.8, 0.2, 0.4), 0.3, 0, (1.0, 0.31, 0.63), 5),                    # 4 pink lights
         mat('amber', (0.8, 0.5, 0.1), 0.3, 0, (1.0, 0.7, 0.3), 5),                     # 5 amber / windows
         mat('glass', (0.05, 0.15, 0.25), 0.08, 0.0, (0.25, 0.55, 0.9), 0.6),           # 6 lit glass domes
         mat('solar', (0.02, 0.04, 0.12), 0.15, 0.3, noise=0.15, panel=0.4),             # 7 solar / radiators
         mat('trench', (0.02, 0.022, 0.03), 0.7, 0.3),                                   # 8 dark channels
         mat('white', (0.55, 0.57, 0.62), 0.35, 0.5, noise=0.2),                         # 9 white hull
         mat('win', (0.9, 0.85, 0.7), 0.3, 0, (1.0, 0.9, 0.75), 3)]                      # 10 warm skylights
    ms = Mesh('floor', M)
    ms.box((W / 2, H / 2, -0.5), (W, H, 1), 0)
    # two deep channels running round the ring, light strips in their beds and along both lips
    chan = [H * 0.22, H * 0.74]
    for y in chan:
        ms.box((W / 2, y, -0.02), (W, 7, 0.06), 8)
        ms.box((W / 2, y, 0.02), (W, 0.6, 0.1), 3)
        for s in (-1, 1): ms.box((W / 2, y + s * 3.8, 0.15), (W, 0.25, 0.3), 4 if s > 0 else 3)
        for x in range(0, int(W), 8): ms.box((x + 2, y, 0.06), (1.2, 7, 0.12), 2)  # cross ribs over the channel
    # a cross street every 50 m with lamps
    for x0 in (25.0, 125.0):
        ms.box((x0, H / 2, 0.01), (5, H, 0.04), 8)
        for y in range(2, int(H), 6): ms.box((x0 - 2.6, y, 0.12), (0.35, 0.35, 0.25), 5); ms.box((x0 + 2.6, y + 3, 0.12), (0.35, 0.35, 0.25), 3)
    def free(x, y, w, h):
        for cy in chan:
            if abs(y - cy) < h / 2 + 5: return False
        for cx in (25.0, 125.0):
            for k in (-1, 0, 1):
                if abs(x - (cx + k * W)) < w / 2 + 3.5: return False
        return True
    # city blocks: plots on an 8 m grid, each filled with one to three modules and their roof gear
    def block(x, y, w, h):
        z = 0.8 + rnd.random() ** 1.6 * 7; mi = rnd.choice((1, 1, 2, 2, 9))
        ms.box((x, y, z / 2), (w, h, z), mi)
        if rnd.random() < 0.5:
            z2 = z + 0.8 + rnd.random() * 2.5; ms.box((x + rnd.uniform(-w, w) * 0.15, y + rnd.uniform(-h, h) * 0.15, (z + z2) / 2), (w * rnd.uniform(0.4, 0.7), h * rnd.uniform(0.4, 0.7), z2 - z), 2 if mi != 2 else 1); z = z2
        for _ in range(rnd.randint(1, 5)):   # vents, boxes
            bw = 0.4 + rnd.random() * 1.2; ms.box((x + rnd.uniform(-w / 3, w / 3), y + rnd.uniform(-h / 3, h / 3), z + 0.25), (bw, bw * rnd.uniform(0.6, 1.6), 0.5), 2 if rnd.random() < 0.6 else 9)
        if rnd.random() < 0.35: ms.box((x, y + h * 0.2, z + 0.05), (w * 0.6, 0.35, 0.1), 10)  # skylight strip
        if rnd.random() < 0.15: ms.box((x + w / 2 - 0.3, y + h / 2 - 0.3, z + 0.3), (0.3, 0.3, 0.3), 4 if rnd.random() < 0.5 else 3)
    for gx in range(0, int(W), 8):
        for gy in range(0, int(H), 8):
            x = gx + 4; y = gy + 4
            if not free(x, y, 7, 7) or rnd.random() < 0.06: continue
            kind = rnd.random()
            if kind < 0.64:
                n = rnd.choice((1, 1, 2, 2, 3))
                if n == 1: block(x, y, rnd.uniform(4.5, 7), rnd.uniform(4.5, 7))
                elif n == 2:
                    if rnd.random() < 0.5: block(x - 1.8, y, 3.0, rnd.uniform(4, 7)); block(x + 1.8, y, 3.0, rnd.uniform(4, 7))
                    else: block(x, y - 1.8, rnd.uniform(4, 7), 3.0); block(x, y + 1.8, rnd.uniform(4, 7), 3.0)
                else:
                    block(x - 1.8, y - 1.8, 3, 3); block(x + 1.8, y - 1.8, 3, 3); block(x, y + 1.8, 6.6, 3)
            elif kind < 0.72:   # glass dome on a ring base
                r = 3.2; ms.cyl((x, y, 0.3), r * 1.1, 0.6, 2, 24); ms.dome((x, y, 0.6), r, 6, 24)
                ms.cyl((x, y, 0.62), r * 1.12, 0.08, 3, 24)
            elif kind < 0.84:   # radiator / solar field: rows of thin panels
                for i in range(5): ms.box((x - 2.8 + i * 1.4, y, 0.7), (1.0, 6.6, 0.12), 7)
                ms.box((x, y, 0.3), (0.3, 6.6, 0.6), 2)
            elif kind < 0.9:    # landing pad
                r = 3.6; ms.cyl((x, y, 0.15), r, 0.3, 2, 8); ms.cyl((x, y, 0.31), r * 0.72, 0.03, 5, 32); ms.cyl((x, y, 0.32), r * 0.64, 0.04, 2, 32)
                ms.box((x, y, 0.34), (r * 0.55, 0.35, 0.05), 5); ms.box((x, y, 0.34), (0.35, r * 0.8, 0.05), 5)
            else:               # tanks
                for i in range(2):
                    for j in range(2):
                        ms.cyl((x - 1.7 + i * 3.4, y - 1.7 + j * 3.4, 1.4), 1.4, 2.8, 9 if (i + j) % 2 else 1, 20); ms.cyl((x - 1.7 + i * 3.4, y - 1.7 + j * 3.4, 2.85), 1.0, 0.1, 4 if j else 3, 20)
    # pipes along the plot rows
    for gy in range(0, int(H), 24):
        y = gy + 0.8
        if not free(W / 2, y, 1, 1): continue
        ms.box((W / 2, y, 0.35), (W, 0.6, 0.6), 9); ms.box((W / 2, y + 1.0, 0.25), (W, 0.4, 0.4), 2)
    ob = ms.finish(bevel=0.06)
    for p in ob.data.polygons: p.use_smooth = False
    tile_copies(sc, [ob], W, H, 'xy')
    # light: a low far sun, cool fill
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2.4; sun.data.angle = math.radians(1.5); sun.data.color = (1.0, 0.95, 0.88)
    sun.rotation_euler = (math.radians(34), 0, math.radians(35)); sc.collection.objects.link(sun)
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs['Color'].default_value = (0.02, 0.03, 0.07, 1); wd.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0; sc.world = wd
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = W
    cam.location = (W / 2, H / 2, 60); cam.rotation_euler = (0, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    render(sc, os.path.join(out, 'floor.png'), (2048, 1024))

# ------------------------------------------------------------------------------------------------------------
# the rim wall: 120 m along the ring (x) by 68 m tall (z, 0 = 30 m below the floor, 30 = the floor, 68 = the top)
def wall():
    sc = reset(); rnd = random.Random(11); W, H, F = 120.0, 68.0, 30.0
    M = [mat('wall', (0.10, 0.115, 0.15), 0.5, 0.65, noise=0.3, panel=0.3),     # 0 wall plating
         mat('hull', (0.32, 0.35, 0.42), 0.4, 0.7, noise=0.25, panel=0.2),      # 1 light ribs / balconies
         mat('dark', (0.03, 0.035, 0.05), 0.6, 0.3),                            # 2 recesses
         mat('cyan', (0.1, 0.6, 0.8), 0.3, 0, (0.24, 0.9, 1.0), 7),             # 3
         mat('pink', (0.8, 0.2, 0.4), 0.3, 0, (1.0, 0.31, 0.63), 6),            # 4
         mat('warm', (0.9, 0.8, 0.6), 0.3, 0, (1.0, 0.82, 0.6), 2.2),             # 5 warm windows
         mat('cool', (0.6, 0.8, 0.9), 0.3, 0, (0.75, 0.92, 1.0), 1.8),            # 6 cool windows
         mat('glass', (0.02, 0.04, 0.07), 0.1, 0.2),                             # 7 dark (unlit) glass
         mat('amber', (0.9, 0.6, 0.1), 0.3, 0, (1.0, 0.7, 0.25), 1.5)]           # 8 hangar light
    ms = Mesh('wall', M)
    ms.box((W / 2, 0.5, H / 2), (W, 1, H), 0)    # the wall face sits at y 0..1, seen from -y
    BAYS = [rnd.choice(('win', 'win', 'win', 'curtain', 'plate')) for _ in range(int(W // 12) + 1)]
    for b, kind in enumerate(BAYS):   # plated bays: raised panels, vents and a service light
        if kind != 'plate': continue
        x0 = b * 12 + 7.2
        for j in range(5): ms.box((x0, -0.4, F + 4 + j * 6.5), (8.6, 0.8, 5.6), 1 if j % 2 else 0)
        for j in range(8): ms.box((x0 - 3 + (j % 4) * 2, -0.9, F + 6 + (j // 4) * 13), (1.4, 0.3, 1.0), 2)
        ms.box((x0, -0.95, F + 19), (6, 0.1, 0.3), 8)
    # floors of windows: a band every 4.2 m from the floor line up, broken by ribs every 12 m
    for lv in range(int((H - F - 3) / 4.2)):
        z = F + 2.5 + lv * 4.2
        ms.box((W / 2, -0.25, z - 1.7), (W, 0.5, 0.35), 1)                       # slab edge
        for i in range(int(W / 2.0)):
            x = 1 + i * 2.0
            if x % 12 < 2.4: continue
            bay = BAYS[int(x // 12)]
            if bay == 'plate': continue
            if bay == 'curtain': ms.box((x, -0.02, z), (2.0, 0.1, 3.4), 6 if rnd.random() < 0.35 else 7); continue
            on = rnd.random(); mi = 5 if on < 0.3 else (6 if on < 0.5 else 7)
            ms.box((x, -0.02, z), (1.6, 0.1, 2.2), mi)
    # vertical ribs, a balcony walk every third floor
    for x in range(0, int(W), 12):
        ms.box((x + 1.2, -1.0, H / 2), (1.8, 2.0, H), 1)
        ms.box((x + 1.2, -2.05, H / 2), (0.3, 0.1, H), 3 if (x // 12) % 2 else 4)
    for lv in range(0, int((H - F - 3) / 4.2), 3):
        z = F + 0.6 + lv * 4.2
        ms.box((W / 2, -1.4, z), (W, 2.6, 0.3), 1); ms.box((W / 2, -2.65, z + 0.6), (W, 0.08, 1.2), 2)
        ms.box((W / 2, -2.7, z + 1.2), (W, 0.12, 0.12), 3)
    # two big hangar mouths at floor level, lit inside
    for x0 in (30.0, 90.0):
        ms.box((x0, -0.3, F + 5), (18, 0.8, 10), 2)
        ms.box((x0, -0.75, F + 5), (16, 0.2, 8.5), 8)
        for i in range(5): ms.box((x0 - 7 + i * 3.5, -0.8, F + 9.6), (2.6, 0.4, 0.3), 5)
        for s in (-1, 1): ms.box((x0 + s * 9.5, -0.8, F + 5), (0.5, 0.6, 10), 4 if s > 0 else 3)
    # the top: a deep cap with a light strip along its lip
    ms.box((W / 2, -3, H - 1.5), (W, 6, 3), 1); ms.box((W / 2, -6.05, H - 0.8), (W, 0.1, 0.6), 3)
    ms.box((W / 2, -6.05, H - 2.2), (W, 0.1, 0.25), 4)
    # pipes running along under the cap
    for z in (H - 4.6, H - 5.5): ms.box((W / 2, -1.2, z), (W, 0.7, 0.7), 2 if z > H - 5 else 1)
    ob = ms.finish(bevel=0.05)
    tile_copies(sc, [ob], W, H, 'xz')
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2.2; sun.data.color = (1.0, 0.95, 0.88)
    sun.rotation_euler = (math.radians(35), math.radians(-40), 0); sc.collection.objects.link(sun)
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs['Color'].default_value = (0.02, 0.03, 0.07, 1); sc.world = wd
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = W
    cam.location = (W / 2, -60, H / 2); cam.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    render(sc, os.path.join(out, 'wall.png'), (2048, int(2048 * H / W)))

if which in ('floor', 'both'): floor()
if which in ('wall', 'both'): wall()
