# Bakes tints and the awning stripes into plain texture files, so the same materials work in
# Blender and in the game (glTF has no shader maths). usage: prep_tex.py
import os
ASSETS = os.environ.get('DOOZIE_ASSETS', os.path.expanduser('~/doozie-assets'))
import os, numpy as np
from PIL import Image, ImageFilter
A = ASSETS + '/ph/tex'; O = ASSETS + '/baked'
def load(t, k): return Image.open(f'{A}/{t}/{t}_{k}_2k.jpg').convert('RGB')
def save(img, name, k, res):
    os.makedirs(f'{O}/{name}', exist_ok=True); img.resize((res, res), Image.LANCZOS).save(f'{O}/{name}/{k}_{res}.jpg', quality=88)
def tinted(t, name, tint, res=1024, contrast=1.0):
    d = np.asarray(load(t, 'diff')).astype(np.float32) / 255
    d = ((d - d.mean()) * contrast + d.mean()) * np.array(tint, np.float32)
    save(Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8)), name, 'diff', res)
    save(load(t, 'arm'), name, 'arm', res); save(load(t, 'nor_gl'), name, 'nor', res)

tinted('rough_wood', 'post_wood', (0.82, 0.70, 0.56), 512)
tinted('weathered_planks', 'table_planks', (0.95, 0.84, 0.70), 1024)
tinted('sandstone_blocks_08', 'wall_stone', (1.0, 0.88, 0.74), 1024)
tinted('sand_01', 'sand', (1.0, 0.84, 0.64), 1024)

# awning: the linen weave tiled 3x3 under hand-dyed stripes, a bit sun-faded, dusty at the hem
R = 2046
weave = np.asarray(load('rough_linen', 'diff').resize((R // 3, R // 3))).astype(np.float32) / 255
weave = np.tile(weave, (3, 3, 1))[:R, :R]
weave = weave / weave.mean() * 0.86                      # keep the weave's light and shade, drop its own colour
cols = np.array([(0.55, 0.17, 0.08), (0.78, 0.52, 0.16), (0.55, 0.17, 0.08), (0.80, 0.70, 0.52), (0.10, 0.30, 0.32), (0.80, 0.70, 0.52)], np.float32)
u = np.arange(R) / R
band = (u * 18).astype(int) % 6
edge = np.abs(((u * 18) % 1) - 0.5)                      # soft dye bleed at band edges
rng = np.random.default_rng(3)
wob = np.cumsum(rng.normal(0, 0.002, R))                 # hand-dyed: bands wander a little
stripe = cols[((u + wob) * 18).astype(int) % 6]
img = weave * stripe[None, :, :]
v = np.arange(R)[:, None] / R
fade = 1.0 + 0.10 * (1 - v)                               # sun-faded at the top
dust = np.clip((v - 0.86) / 0.14, 0, 1) * 0.35            # dusty hem
img = img * fade[..., None]
img = img * (1 - dust[..., None]) + np.array([0.72, 0.60, 0.45]) * dust[..., None]
blot = np.asarray(Image.fromarray((rng.random((64, 64)) * 255).astype(np.uint8)).resize((R, R), Image.BICUBIC)).astype(np.float32) / 255
img = img * (0.92 + 0.12 * blot[..., None])               # uneven dye
save(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)), 'awning', 'diff', 1024)
arm = np.asarray(load('rough_linen', 'arm').resize((R // 3, R // 3))); save(Image.fromarray(np.tile(arm, (3, 3, 1))[:R, :R]), 'awning', 'arm', 1024)
nor = np.asarray(load('rough_linen', 'nor_gl').resize((R // 3, R // 3))); save(Image.fromarray(np.tile(nor, (3, 3, 1))[:R, :R]), 'awning', 'nor', 1024)
print('baked', sorted(os.listdir(O)))
