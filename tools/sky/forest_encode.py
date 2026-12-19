# Grade a forest sky HDR (tools/sky/forest_sky.py) into the game's JPGs + the horizon colours for the fog.
#   python forest_encode.py <in.hdr> <outBase> <exposure> [sat] [r,g,b tint]
#   writes <outBase>_4k.jpg, _2k.jpg and prints a JSON line: horizon colours (64 round the compass, sRGB 0..255)
import os, sys, json

import numpy as np, cv2
src, base, exp = sys.argv[1], sys.argv[2], float(sys.argv[3])
sat = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
tint = np.array([float(v) for v in sys.argv[5].split(',')]) if len(sys.argv) > 5 else np.ones(3)
a = cv2.imread(src, cv2.IMREAD_UNCHANGED)[..., :3][..., ::-1].astype(np.float32)
a = np.nan_to_num(a) * exp * tint
lum = (a * [0.2126, 0.7152, 0.0722]).sum(2, keepdims=True)
a = lum + (a - lum) * sat
a = np.maximum(a, 0)
# ACES filmic (Narkowicz) then sRGB
x = a * 0.6
t = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
srgb = np.where(t <= 0.0031308, 12.92 * t, 1.055 * np.power(t, 1 / 2.4) - 0.055)
img = (np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)
h, w = img.shape[:2]
# below the horizon the game shows its own ground: fill it with the haze colour so the file stays small
hz = int(h * 0.5) + max(3, h // 300)
haze = cv2.GaussianBlur(img[hz - 2:hz].astype(np.float32).mean(0, keepdims=True), (0, 0), sigmaX=w / 400)
img[hz:] = np.clip(haze, 0, 255).astype(np.uint8)
bgr = img[..., ::-1]
for tag, ww in (('4k', 4096), ('2k', 2048)):
    im = cv2.resize(bgr, (ww, ww // 2), interpolation=cv2.INTER_AREA) if ww != w else bgr
    cv2.imwrite(f'{base}_{tag}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
# horizon colours just below the horizon line (the haze the fog must match), 64 round the compass
row = img[hz - 2: hz].astype(np.float32).mean(0)
cols = [row[int((i + 0.5) / 64 * w)].round().astype(int).tolist() for i in range(64)]
print(json.dumps({'horizon': cols}))
