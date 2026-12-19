# Same as thistle_encode.py but needs nothing beyond Blender itself (for the K16):
#   blender -b --python tools/sky/thistle_encode_bpy.py -- <in.exr> <out dir>
# writes sky_4k.jpg (the render's own size, 4096 wide) and sky_2k.jpg into <out dir>, and prints the scale and haze.
import bpy, sys, os, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]; TARGET = 0.62
im = bpy.data.images.load(src); w, h = im.size
px = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)  # (bottom row first)
rgb = np.nan_to_num(np.maximum(px[:, :, :3], 0), posinf=6e4)
top = rgb[::-1]
band = top[h // 2 + max(1, h // 1024): h // 2 + max(2, h // 340)].reshape(-1, 3)
k = TARGET / float((band @ np.array([0.2126, 0.7152, 0.0722])).mean())
x = rgb * k; t = x / (1 + x)
os.makedirs(out, exist_ok=True)
def save(name, W):
    o = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False); o.colorspace_settings.name = 'Non-Color'
    q = np.concatenate([t, np.ones((h, w, 1), np.float32)], 2).ravel(); o.pixels.foreach_set(q)
    if W != w: o.scale(W, W // 2)
    o.file_format = 'JPEG'; path = os.path.join(out, name)
    o.save(filepath=path, quality=90); print('wrote', path, os.path.getsize(path) // 1024, 'KB')
save('sky_4k.jpg', min(4096, w)); save('sky_2k.jpg', 2048)
print('scale', k, 'haze', (band.mean(0) * k).tolist())
