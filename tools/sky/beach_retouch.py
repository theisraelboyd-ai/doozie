# Retouch the baked beach panorama's far coast (12-21 overnight polish): takes the faint upright light streaks out
# of the headlands and gives their plain grey cliffs strata, cracks and a warmer stone colour.
# Run once on the 4k picture beach_encode.py wrote: python beach_retouch.py docs/models/beach  (writes 4k and 2k)
import sys, numpy as np
from PIL import Image, ImageFilter
d = sys.argv[1]; im = Image.open(d + '/sky_4k.jpg').convert('RGB'); W, H = im.size
Y0, Y1 = 955, 1028                      # the rows that hold land, down to the waterline
a = np.asarray(im.crop((0, Y0, W, Y1))).astype(np.float32); n, rng = Y1 - Y0, np.random.default_rng(7)
def smooth(v, r):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
    return np.convolve(np.pad(v, 3 * r, mode='wrap'), k, 'valid')
sat = (a.max(2) - a.min(2)) / (a.max(2) + 1); rows = np.arange(n)[:, None] + Y0; xs = np.arange(W)[None, :]
coast = (xs < 640) | (xs > 3330)
green = (a[..., 1] > a[..., 2] * 1.25) & coast
cliff = (sat < 0.24) & (rows > 1000) & (rows < 1027) & coast & (np.cumsum(green, 0) > 3)
land = green | cliff
# streaks: whatever one column has over its neighbours, averaged down the land
lum = a.mean(2); cnt = land.sum(0); col = np.where(cnt > 4, (lum * land).sum(0) / np.maximum(cnt, 1), 0); ok = (cnt > 4).astype(float)
base = smooth(col * ok, 14) / np.maximum(smooth(ok, 14), 1e-3); streak = np.clip((col - base) * ok, 0, 40)
a -= (streak[None, :] * land)[..., None] * np.array([1.0, 0.95, 0.7], np.float32)
def noise(sx, sy):                       # soft noise, sx by sy pixels to a blob
    g = Image.fromarray((rng.random((max(2, int(n / sy) + 2), int(W / sx) + 2)) * 255).astype(np.uint8)).resize((W, n), Image.BICUBIC)
    return np.asarray(g).astype(np.float32) / 255 - 0.5
m = np.asarray(Image.fromarray((cliff * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255
rock = 0.97 + 0.26 * noise(5, 14) + 0.24 * noise(38, 2.2) + 0.2 * noise(17, 9) + 0.14 * noise(2, 3)
stone = a * np.clip(rock, 0.5, 1.5)[..., None] * np.array([1.1, 1.0, 0.86], np.float32)
a = a * (1 - m[..., None]) + stone * m[..., None]
im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, Y0))
im.save(d + '/sky_4k.jpg', quality=90, subsampling=0); im.resize((2048, 1024), Image.LANCZOS).save(d + '/sky_2k.jpg', quality=90)
