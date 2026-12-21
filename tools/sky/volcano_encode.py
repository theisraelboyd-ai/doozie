# Volcano Run sky: turns the Blender render (tools/sky/volcano_sky.py) into the game's files.
#   python3 tools/sky/volcano_encode.py <render dir> docs/models/volcano [sunAz]
# Writes sky_4k.jpg (4096 x 2048), sky_2k.jpg and sky.json: 64 horizon colours round the compass (sRGB 0-255,
# from image u = 0; the game's fog takes the one the camera faces) and the sun's bearing.
import sys, json, os
import numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; sun_az = float(sys.argv[3]) if len(sys.argv) > 3 else 150.0
os.makedirs(out, exist_ok=True)
im = Image.open(f'{src}/volcano_dusk.png').convert('RGB')
a = np.asarray(im).astype(np.float32)
h, w = a.shape[:2]
a = np.clip(a + np.random.default_rng(1).uniform(-0.6, 0.6, a.shape), 0, 255).astype(np.uint8)   # (against banding)
im = Image.fromarray(a)
for tag, ww in (('4k', 4096), ('2k', 2048)):
    (im if im.size[0] == ww else im.resize((ww, ww // 2), Image.LANCZOS)).save(f'{out}/sky_{tag}.jpg', quality=88, optimize=True, progressive=True, subsampling=0)
r0, r1 = int(h * (0.5 - 2.0 / 180)), int(h * (0.5 - 0.6 / 180))
band = a[r0:r1].astype(np.float32).mean(0)            # w x 3
hor = [[int(round(v)) for v in band[int(i * w / 64):int((i + 1) * w / 64)].mean(0)] for i in range(64)]
json.dump({'sunAz': sun_az, 'horizon': hor}, open(f'{out}/sky.json', 'w'))
print('horizon', hor[:4], '...', {t: os.path.getsize(f'{out}/sky_{t}.jpg') // 1024 for t in ('4k', '2k')}, 'KB')
