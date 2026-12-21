# Grade the Tsunami Beach sky HDR (tools/sky/beach_sky.py) into the game's JPGs + horizon colours for the fog.
#   python beach_encode.py <in.hdr> <outBase> <exposure> [sat]
#   writes <outBase>_4k.jpg, _2k.jpg and prints JSON: horizon (the sky ~4 degrees up, clear of the far hills) and sea (1-2 degrees below),
#   64 each round the compass, sRGB 0..255. Unlike the forest, the sea stays in the picture below the horizon:
#   the game's own sea fades into it, so the horizon line is the real one from the render.
import sys, json
import numpy as np, cv2
src, base, exp = sys.argv[1], sys.argv[2], float(sys.argv[3])
sat = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
a = cv2.imread(src, cv2.IMREAD_UNCHANGED)[..., :3][..., ::-1].astype(np.float32)
a = np.nan_to_num(a) * exp
lum = (a * [0.2126, 0.7152, 0.0722]).sum(2, keepdims=True)
a = np.maximum(lum + (a - lum) * sat, 0)
# the sea below the horizon: a little bluer and richer, closer to the game's own turquoise bay
H0 = a.shape[0]; below = np.clip((np.arange(H0) - H0 / 2) / (H0 * 0.01), 0, 1)[:, None, None]
lum = (a * [0.2126, 0.7152, 0.0722]).sum(2, keepdims=True)
sea = np.maximum(lum + (a - lum) * 1.35, 0) * np.array([0.86, 1.04, 1.14]) * 1.08
a = a + (sea - a) * below
x = a * 0.6
t = np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
srgb = np.where(t <= 0.0031308, 12.92 * t, 1.055 * np.power(t, 1 / 2.4) - 0.055)
img = (np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)
h, w = img.shape[:2]
bgr = img[..., ::-1]
for tag, ww in (('4k', 4096), ('2k', 2048)):
    im = cv2.resize(bgr, (ww, ww // 2), interpolation=cv2.INTER_AREA) if ww != w else bgr
    cv2.imwrite(f'{base}_{tag}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
hz = h // 2
def ring(r0, r1):
    row = cv2.GaussianBlur(img[r0:r1].astype(np.float32).mean(0, keepdims=True), (0, 0), sigmaX=w / 300)[0]
    return [row[int((i + 0.5) / 64 * w)].round().astype(int).tolist() for i in range(64)]
print(json.dumps({'horizon': ring(hz - h // 40, hz - h // 52), 'sea': ring(hz + h // 180, hz + h // 90)}))
