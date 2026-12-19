# shared helpers: make game-light copies (decimate + small textures) and export a glb
import bpy, os
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def lighten(objs, max_tris=1500, tex=256, keep_tex=None):
    keep_tex = keep_tex or {}
    seen = set()
    for o in objs:
        if o.type != 'MESH': continue
        t = tris(o)
        if t > max_tris:
            d = o.modifiers.new('lod', 'DECIMATE'); d.ratio = max_tris / t; d.use_collapse_triangulate = True
        for ms in o.material_slots:
            m = ms.material
            if not m or not m.use_nodes: continue
            size = keep_tex.get(m.name, tex)
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and n.image.name not in seen:
                    seen.add(n.image.name)
                    if n.image.size[0] > size: n.image.scale(size, size)
def out_glb(path, **kw):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_image_format='JPEG', export_jpeg_quality=80, export_image_quality=80, **kw)
    print('GLB', path, os.path.getsize(path) // 1024, 'KB')
