# Same as encode.py, but with nothing beyond Blender itself (for the K16):
#   blender -b --python tools/sky/encode_bpy.py -- <in.exr> <outdir> [quality]
# writes sky_8k.jpg, sky_4k.jpg and sky_2k.jpg (t = (x / (1 + x)) ^ (1 / 2.2), see encode.py)
import bpy, sys, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, outd = a[0], a[1]; Q = int(a[2]) if len(a) > 2 else 90
im = bpy.data.images.load(src); w, h = im.size
px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)
rgb = np.maximum(px[:, :, :3], 0); t = np.power(rgb / (1 + rgb), 1 / 2.2)
sc = bpy.context.scene; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = Q
for k in (8, 4, 2):
    W = 1024 * k
    if W > w: continue
    f = w // W; tt = t if f == 1 else t.reshape(h // f, f, w // f, f, 3).mean(axis=(1, 3))
    hh, ww = tt.shape[:2]
    o = bpy.data.images.new(f'o{k}', ww, hh, float_buffer=True); o.colorspace_settings.name = 'Non-Color'
    buf = np.ones((hh, ww, 4), np.float32); buf[:, :, :3] = tt; o.pixels.foreach_set(buf.ravel())
    o.filepath_raw = f'{outd}/sky_{k}k.jpg'; o.file_format = 'JPEG'; o.save()
    print('wrote', o.filepath_raw)
