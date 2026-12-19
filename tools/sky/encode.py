# Turn an HDR render (EXR) into what the game loads: a JPG holding t = (x / (1 + x)) ^ (1 / 2.2) per channel,
# which the game turns back into light (r = t ^ 2.2, x = r / (1 - r)), so bright stars still bloom and the
# faint Milky Way keeps enough steps not to band.
#   blender-python tools/sky/encode.py <in.exr> <out.jpg> [width] [quality] [--preview out.png exposure]
import bpy, sys, numpy as np
from PIL import Image
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, dst = a[0], a[1]; W = int(a[2]) if len(a) > 2 and a[2].isdigit() else 0; Q = int(a[3]) if len(a) > 3 and a[3].isdigit() else 90
im = bpy.data.images.load(src); w, h = im.size
px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1, :, :3]
px = np.maximum(px, 0)
t = np.power(px / (1 + px), 1 / 2.2)
img = Image.fromarray(np.clip(t * 255 + 0.5, 0, 255).astype(np.uint8))
if W and W != w: img = img.resize((W, W * h // w), Image.LANCZOS)
img.save(dst, quality=Q, subsampling=0 if Q >= 90 else 2, optimize=True)
if '--preview' in a:
    i = a.index('--preview'); pv, ex = a[i + 1], float(a[i + 2])
    x = px * ex; x = x / (1 + x); x = np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)
    Image.fromarray(np.clip(x * 255 + 0.5, 0, 255).astype(np.uint8)).save(pv)
print('max', float(px.max()), 'mean', float(px.mean()), dst)
