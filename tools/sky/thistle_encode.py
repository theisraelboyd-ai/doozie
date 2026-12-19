# Thistlebridge sky: EXR render (tools/sky/thistle_sky.py) -> the JPGs the game loads (docs/models/thistle/).
# Scales the light so the far haze just below the horizon has the brightness the track's fog had (TARGET),
# then stores t = x / (1 + x) per channel (no sRGB curve): the game turns it back with x = t / (1 - t).
#   python tools/sky/thistle_encode.py <in.exr> <out dir> [sizes, e.g. 8192,4096,2048] [--preview out.png]
#   (run with Blender's Python, or any Python with bpy + numpy + Pillow)
import bpy, sys, os, numpy as np
from PIL import Image
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out = a[0], a[1]; sizes = [int(s) for s in (a[2] if len(a) > 2 and not a[2].startswith('--') else '8192,4096,2048').split(',')]
TARGET = 0.62
im = bpy.data.images.load(src); w, h = im.size
px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
px = np.nan_to_num(np.maximum(px, 0), posinf=6e4)
band = px[h // 2 + max(1, h // 1024): h // 2 + max(2, h // 340)].reshape(-1, 3)  # the far haze, ~0.2-0.5 deg below the horizon
lum = float((band @ np.array([0.2126, 0.7152, 0.0722])).mean()); k = TARGET / lum
x = px * k; t = x / (1 + x)
img = Image.fromarray(np.clip(t * 255 + 0.5, 0, 255).astype(np.uint8))
os.makedirs(out, exist_ok=True)
names = {8192: '8k', 6144: '8k', 4096: '4k', 2048: '2k'}
for s in sizes:
    if s > w: s2 = w
    else: s2 = s
    name = names.get(s, f'{s}')
    (img if s2 == w else img.resize((s2, s2 // 2), Image.LANCZOS)).save(f'{out}/sky_{name}.jpg', quality=90 if s2 <= 4096 else 86, subsampling=0, optimize=True)
    print('wrote', f'{out}/sky_{name}.jpg', s2, os.path.getsize(f'{out}/sky_{name}.jpg') // 1024, 'KB')
if '--preview' in a:
    pv = a[a.index('--preview') + 1]; y = x * 0.95; y = y * (2.51 * y + 0.03) / (y * (2.43 * y + 0.59) + 0.14)
    y = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(np.clip(y, 0, 1), 1 / 2.4) - 0.055)
    Image.fromarray(np.clip(y * 255 + 0.5, 0, 255).astype(np.uint8)).save(pv)
print('scale', k, 'haze', (band.mean(0) * k).tolist())
