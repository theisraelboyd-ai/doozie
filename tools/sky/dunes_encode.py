# Sunfall Dunes sky: turns the Blender renders (tools/sky/dunes_sky.py) into the game's files.
#   python3 tools/sky/dunes_encode.py <render dir> docs/models/dunes
# Writes sky_<key>_3k.jpg (3072 x 1536) and sky_<key>_2k.jpg for dawn, midday, sunset and night, and sky.json
# with each panorama's colour just above the horizon (the game's fog takes it, so the near desert melts into
# the far one).
import sys, json, os
import numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
info = {}
GRADE = {'sunset': (1.12, 0.97, 0.84), 'dawn': (1.08, 0.96, 0.92)}
for key in ('dawn', 'midday', 'sunset', 'night'):
    p = f'{src}/dunes_{key}.png'
    if not os.path.exists(p): print('missing', p); continue
    im = Image.open(p).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    # a warmer grade for dawn and sunset (the game's own colours there are rose and amber, and Quentin loves them)
    if key in GRADE:
        g = np.array(GRADE[key], np.float32); lum = (a * [0.299, 0.587, 0.114]).sum(-1, keepdims=True)
        a = np.clip((lum + (a - lum) * 1.18) * g, 0, 255)
    h, w = a.shape[:2]
    # a whisper of noise against banding in the smooth sky
    a = np.clip(a + np.random.default_rng(1).uniform(-0.6, 0.6, a.shape), 0, 255).astype(np.uint8)
    im = Image.fromarray(a)
    for tag, ww in (('3k', 3072), ('2k', 2048)):   # (3k, not 4k: four of them stay on the GPU, and the K16's Radeon 680M ran out with Starport's 8k)
        im.resize((ww, ww // 2), Image.LANCZOS).save(f'{out}/sky_{key}_{tag}.jpg', quality=90, optimize=True, progressive=True, subsampling=0)
    # horizon colour: rows from 0.6 to 2 degrees up, all the way round
    r0, r1 = int(h * (0.5 - 2.0 / 180)), int(h * (0.5 - 0.6 / 180))
    c = a[r0:r1].reshape(-1, 3).mean(0) / 255
    info[key] = {'horizon': [round(float(v), 4) for v in c]}
    print(key, info[key], os.path.getsize(f'{out}/sky_{key}_3k.jpg') // 1024, 'KB')
json.dump(info, open(f'{out}/sky.json', 'w'), indent=1)
