# The big world's maps for the game: world_albedo.jpg (sRGB colour) and world_aux.jpg (linear: R = sea shine,
# G = clouds, B = city lights, scaled up so they keep their steps), each at the sizes asked for.
#   blender-python tools/sky/world_encode.py <dir with world_albedo.exr, world_aux.exr> <outdir> 4096 2048
import bpy, sys, numpy as np
from PIL import Image
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out, sizes = a[0], a[1], [int(x) for x in a[2:]]
def ld(f):
    im = bpy.data.images.load(f); w, h = im.size; return np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, :3]
alb = ld(f'{src}/world_albedo.exr'); aux = ld(f'{src}/world_aux.exr')
srgb = np.where(alb <= 0.0031308, alb * 12.92, 1.055 * np.power(np.clip(alb, 0, 1), 1 / 2.4) - 0.055)
aux[:, :, 2] = np.clip(aux[:, :, 2] * 4.0, 0, 1)     # (game divides by 4 again)
for nm, arr in (('albedo', srgb), ('aux', aux)):
    img = Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8))
    for W in sizes:
        im2 = img if img.size[0] == W else img.resize((W, W // 2), Image.LANCZOS)
        im2.save(f'{out}/world_{nm}_{W // 1024}k.jpg', quality=88, optimize=True)
print('ok')
