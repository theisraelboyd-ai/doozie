# Bigfoot for the Magical Forest (src/17-b-bigfoot.js): sculpted here from soft blobs, one set per bone, then
# covered in tufts of fur that follow the body, and written as one light glb.
#   bpyenv/bin/pip install scikit-image
#   bpyenv/bin/python tools/models/bigfoot.py docs/models/forest/bigfoot.glb        (about 40 s)
# Units: he is 2.4 tall, feet at y 0, facing +z. The bones are only names and joints here (JOINTS); the game
# builds the same skeleton and moves it. Vertex colour alpha = how far along a hair a vertex is (tips sway).
import sys, json, struct
import numpy as np
from skimage import measure
from scipy.spatial import cKDTree
import bpy

rng = np.random.default_rng(7)
BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
JOINTS = {'pelvis': (0, 1.08, -.02), 'spine': (0, 1.28, 0), 'chest': (0, 1.52, 0), 'neck': (0, 1.92, .02), 'head': (0, 2.04, .07)}
for s, S in ((1, 'L'), (-1, 'R')):
    JOINTS.update({'uarm' + S: (s * .42, 1.80, -.01), 'farm' + S: (s * .60, 1.34, -.03), 'hand' + S: (s * .67, .92, .05),
                   'thigh' + S: (s * .16, 1.04, 0), 'shin' + S: (s * .17, .60, .05), 'foot' + S: (s * .17, .13, -.01)})

def ell(p, c, r):
    r = np.array(np.broadcast_to(r, 3), float); q = (p - np.array(c)) / r
    k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((q / r) ** 2).sum(-1))
    return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -r.min())
def cone(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); d = b - a
    h = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.sqrt((((p - a) - h[..., None] * d) ** 2).sum(-1)) - (ra + (rb - ra) * h)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25

# every bone's flesh: (shape, args..., softness)
def flesh():
    F = {b: [] for b in BONES}
    F['pelvis'] = [(ell, (0, 1.12, -.03), (.245, .21, .20), .08), (ell, (.11, 1.04, -.10), .16, .06), (ell, (-.11, 1.04, -.10), .16, .06)]
    F['spine'] = [(ell, (0, 1.36, .03), (.30, .29, .232), .1)]
    F['chest'] = [(ell, (0, 1.66, -.01), (.36, .27, .245), .1), (ell, (.14, 1.67, .12), (.17, .13, .11), .06), (ell, (-.14, 1.67, .12), (.17, .13, .11), .06), (ell, (0, 1.85, -.10), (.31, .16, .17), .1)]
    F['neck'] = [(cone, (0, 1.86, -.02), (0, 2.03, .06), .18, .135, .08), (cone, (.10, 1.99, 0), (.38, 1.85, -.02), .10, .11, .08), (cone, (-.10, 1.99, 0), (-.38, 1.85, -.02), .10, .11, .08)]
    H = [(ell, (0, 2.14, .09), (.128, .15, .145), .05), (cone, (0, 2.20, .06), (0, 2.31, .005), .10, .055, .06),
         (ell, (0, 2.045, .20), (.084, .07, .075), .03), (ell, (0, 1.985, .165), (.09, .058, .09), .03),
         (cone, (-.090, 2.137, .203), (0, 2.142, .222), .031, .031, .02), (cone, (.090, 2.137, .203), (0, 2.142, .222), .031, .031, .02),
         (cone, (0, 2.135, .218), (0, 2.092, .262), .020, .026, .015), (ell, (0, 2.078, .272), (.040, .024, .022), .012),
         (ell, (0, 2.036, .262), (.058, .016, .020), .012), (ell, (0, 2.000, .245), (.050, .018, .022), .012)]
    for s in (1, -1):
        H += [(ell, (s * .072, 2.075, .178), (.045, .045, .045), .03), (ell, (s * .028, 2.074, .275), (.016, .014, .016), .008)]
        H += [(ell, (s * .137, 2.09, .07), (.016, .036, .026), .015)]
    F['head'] = H
    for s, S in ((1, 'L'), (-1, 'R')):
        F['uarm' + S] = [(ell, (s * .40, 1.80, -.01), (.16, .15, .16), .09), (cone, (s * .43, 1.76, -.01), (s * .60, 1.34, -.03), .132, .092, .07)]
        F['farm' + S] = [(cone, (s * .60, 1.34, -.03), (s * .67, .92, .05), .092, .058, .05), (ell, (s * .62, 1.22, -.005), (.092, .14, .098), .06)]
        h = [(ell, (s * .682, .83, .07), (.036, .085, .058), .03), (cone, (s * .672, .86, .11), (s * .650, .755, .150), .024, .018, .02)]
        for i, (z, L) in enumerate(((.026, .11), (.055, .135), (.084, .14), (.112, .125))):
            h += [(cone, (s * .688, .775, z), (s * .690, .775 - L * .55, z + .006), .0185, .017, .008), (cone, (s * .690, .775 - L * .55, z + .006), (s * .668, .775 - L * 1.12, z + .012), .017, .0135, .008)]
        F['hand' + S] = h
        F['thigh' + S] = [(cone, (s * .155, 1.02, -.01), (s * .17, .60, .05), .178, .112, .06)]
        F['shin' + S] = [(cone, (s * .17, .60, .05), (s * .17, .16, -.01), .108, .068, .05), (ell, (s * .17, .43, -.025), (.095, .15, .092), .06)]
        f = [(ell, (s * .17, .062, -.055), (.068, .062, .072), .03), (cone, (s * .17, .10, -.01), (s * .182, .055, .20), .072, .050, .04), (ell, (s * .188, .042, .20), (.092, .040, .075), .03)]
        for i in range(5):
            r = (.034, .028, .026, .024, .021)[i]
            f += [(ell, (s * (.128 + i * .034), r, .285 - i * i * .0042), (r * .85, r, r * 1.25), .01)]
        F['foot' + S] = f
    return F
FLESH = flesh()
CARVE = [((s * .047, 2.105, .250), (.025, .0135, .026)) for s in (1, -1)] + [((0, 2.018, .285), (.060, .0055, .032))] + [((s * .016, 2.066, .293), (.007, .007, .012)) for s in (1, -1)]

def bones_sdf(p):
    out = []
    for b in BONES:
        d = None
        for it in FLESH[b]:
            v = it[0](p, *it[1:-1]); d = v if d is None else smin(d, v, it[-1])
        out.append(d)
    return np.stack(out, -1)
PAIR_K = {'head': .045, 'neck': .10}
def sdf(p, B=None):
    B = bones_sdf(p) if B is None else B
    d = B[..., 0]
    for i, b in enumerate(BONES[1:], 1):
        k = .035 if b[:4] in ('hand', 'foot') else .03 if b[:5] == 'thigh' else PAIR_K.get(b, .06)
        d = smin(d, B[..., i], k)
    for c, r in CARVE:
        d = -smin(-d, ell(p, c, r), .008)
    return d

# ----- the skin -----
def mc(lo, hi, h):
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    vol = np.empty([len(a) for a in ax], np.float32)
    yz = np.stack(np.meshgrid(ax[1], ax[2], indexing='ij'), -1)
    for i, x in enumerate(ax[0]):
        p = np.empty(yz.shape[:2] + (3,)); p[..., 0] = x; p[..., 1:] = yz; vol[i] = sdf(p)
    v, f, _, _ = measure.marching_cubes(vol, 0, spacing=(h, h, h))
    return v + np.array(lo), f[:, ::-1]
V, F = mc((-.86, -.02, -.36), (.86, 2.42, .40), .0095)
def normals(p, e=.004):
    g = np.stack([sdf(p + np.eye(3)[i] * e) - sdf(p - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
if (fn * normals(V[F].mean(1))).sum() < 0: F = F[:, ::-1]
print('sculpt', len(V), len(F))

def noise(p, s, seed=0):
    r = np.random.default_rng(seed); o = np.zeros(len(p))
    for k in range(5):
        d = r.normal(size=3); d /= np.linalg.norm(d); o += np.sin(p @ d * s * (1 + k * .37) + r.uniform(0, 6.28))
    return o / 5
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# bare skin (0 fur .. 1 skin): the face, palms, fingers and soles
def bare(p, n):
    face = 1 - smooth(.92, 1.12, np.sqrt(((p[:, 0]) / .098) ** 2 + ((p[:, 1] - 2.078) / .092) ** 2)); face *= smooth(.155, .185, p[:, 2])
    chin = smooth(1.965, 1.985, p[:, 1]); face *= chin
    ears = (1 - smooth(.028, .04, np.sqrt((np.abs(p[:, 0]) - .142) ** 2 + (p[:, 1] - 2.09) ** 2 * .5 + (p[:, 2] - .08) ** 2)))
    hand = (np.abs(p[:, 0]) > .6) * np.maximum(1 - smooth(.745, .80, p[:, 1]), (1 - smooth(.88, .93, p[:, 1])) * smooth(.2, .6, -np.sign(p[:, 0]) * n[:, 0]))
    foot = np.maximum(smooth(.20, .245, p[:, 2]) * (p[:, 1] < .1), (p[:, 1] < .022) * 1.)
    return np.clip(np.maximum.reduce([face, ears, hand, foot]), 0, 1)

def ao(p, n):
    o = np.zeros(len(p))
    for t, w in ((.03, 6), (.08, 3.2), (.18, 1.5)): o += w * np.maximum(0, t - sdf(p + n * t))
    return np.clip(1 - o, .22, 1)

def skin_w(p):
    B = bones_sdf(p); B = np.where(np.isfinite(B), B, 9)
    w = np.exp(-(B - B.min(1, keepdims=True)) / .028)
    ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); ww[ww < .02] = 0
    ww /= ww.sum(1, keepdims=True); q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    ix = np.where(q > 0, ix, 0)
    return ix.astype(np.uint8), q.astype(np.uint8)

def lin(h): c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
DEEP, FUR, RED, TIP, PALE = map(lin, (0x2b180d, 0x5a3a25, 0x74472a, 0xa3713f, 0xb98f62))
SKIN, SKIN2, LIP = map(lin, (0x5b4438, 0x7d6150, 0x3a2822))
def mix(a, b, t): return a + (b - a) * np.asarray(t)[..., None]

# light the triangles where nobody looks (they are under fur), keep them on the face, hands and feet
N0 = normals(V); keep = bare(V, N0)
me = bpy.data.meshes.new('b'); me.from_pydata(V.tolist(), [], F.tolist()); ob = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(ob)
vg = ob.vertex_groups.new(name='k')
for lvl in np.unique(np.round(keep, 1)):
    vg.add(np.nonzero(np.round(keep, 1) == lvl)[0].tolist(), float(1 - .93 * lvl), 'REPLACE')
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = 13000 / len(F); m.vertex_group = 'k'; m.vertex_group_factor = 1.0; m.use_symmetry = False
em = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); em.calc_loop_triangles()
v = np.array([x.co[:] for x in em.vertices]); f = np.array([t.vertices[:] for t in em.loop_triangles])
n = normals(v); b = bare(v, n); a = ao(v, n)
under = mix(DEEP, FUR, .35 + .2 * noise(v, 9)) * .8
sk = mix(SKIN, SKIN2, .45 + .5 * noise(v, 38, 3)); eye = np.minimum(np.linalg.norm((v - (.047, 2.105, .24)) , axis=1), np.linalg.norm((v - (-.047, 2.105, .24)), axis=1))
sk = mix(sk, LIP, .75 * (1 - smooth(.018, .045, eye))); sk = mix(sk, LIP, .7 * np.exp(-((v[:, 1] - 2.018) / .010) ** 2) * (np.abs(v[:, 0]) < .064) * (v[:, 2] > .24))
sk = mix(sk, SKIN2 * 1.25, .5 * np.exp(-((v[:, 1] - 2.148) / .02) ** 2) * (v[:, 2] > .2) * (np.abs(v[:, 0]) < .1))
col = mix(under, sk, b) * a[:, None] ** .8
print('skin', len(v), len(f))

# ----- the fur: thousands of flat pointed tufts lying along the body -----
tri = V[F]; area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2
pick = rng.choice(len(F), 80000, p=area / area.sum()); r1, r2 = np.sqrt(rng.random(80000)), rng.random(80000)
P = (1 - r1)[:, None] * tri[pick, 0] + (r1 * (1 - r2))[:, None] * tri[pick, 1] + (r1 * r2)[:, None] * tri[pick, 2]
Nn = normals(P); P = P[(bare(P, Nn) < .4)]; Nn = normals(P)
head = smooth(1.98, 2.06, P[:, 1]) * (np.abs(P[:, 0]) < .2); foot = (P[:, 1] < .13) * 1.; hand = (np.abs(P[:, 0]) > .6) * (P[:, 1] < .95) * 1.
small = np.maximum.reduce([head, foot, hand]); space = .0262 - .0095 * small
order = np.arange(len(P)); tree = cKDTree(P); alive = np.ones(len(P), bool); chosen = []
for i in order:
    if not alive[i]: continue
    chosen.append(i); alive[tree.query_ball_point(P[i], space[i])] = False
P, Nn, head, foot, hand, small = (x[chosen] for x in (P, Nn, head, foot, hand, small)); K = len(P)
ax = np.abs(P[:, 0]); arm = smooth(.42, .54, ax + (1.8 - P[:, 1]) * .12) * (P[:, 1] < 1.8) * (P[:, 1] > .7)
flow = np.tile([0., -1., 0.], (K, 1)); flow[:, 0] += np.sign(P[:, 0]) * .35 * smooth(1.75, 1.95, P[:, 1]) * (1 - head)
hv = np.stack([np.sign(P[:, 0]) * .35, -.55 - 0 * ax, np.full(K, -.75)], 1); flow = flow * (1 - head)[:, None] + hv * head[:, None]   # combed back off the brow
beard = head * smooth(.10, .16, P[:, 2]) * (P[:, 1] < 2.03); flow = flow * (1 - beard)[:, None] + np.array([0, -1, .25]) * beard[:, None]
flow = flow * (1 - foot)[:, None] + np.array([0, -.3, 1.]) * foot[:, None]
flow[:, 2] -= .35 * arm; flow += rng.normal(0, .17, (K, 3)) + .22 * np.stack([noise(P, 11, 5), 0 * ax, noise(P, 11, 6)], 1)
d = flow - (flow * Nn).sum(1, keepdims=True) * Nn; ln = np.linalg.norm(d, axis=1, keepdims=True)
back = np.array([0, 0, -1.]) - Nn * -Nn[:, 2:3]; d = np.where(ln > .15, d / np.maximum(ln, 1e-6), back / np.maximum(np.linalg.norm(back, axis=1, keepdims=True), 1e-6))
L = .125 + .05 * arm + .035 * smooth(1.65, 1.85, P[:, 1]) * (1 - head) + .03 * (P[:, 1] < .6) * (P[:, 1] > .2)
L = np.where(small > .5, .062, L) + .035 * beard; L = np.where(foot > 0, .045, L); L = np.where((hand > 0), .05, L); throat = (P[:, 1] > 1.84) * (P[:, 1] < 2.0) * (P[:, 2] > .04) * (np.abs(P[:, 0]) < .17); L = np.where(throat, .075, L); L *= rng.uniform(.68, 1.35, K)
W = np.where((small > .5) | throat, .024, .040) * rng.uniform(.8, 1.2, K); up = rng.uniform(.10, .30, K) * (1 - .45 * small)
side = np.cross(Nn, d); 
def at(t, o, h): return P + d * (L * t)[:, None] + side * (W * o)[:, None] + Nn * (h)[:, None]
g = np.array([0, -1., 0]); sag = (L * .22)[:, None] * g
q = [at(-.12, -.5, -.006 + 0 * L), at(-.12, 0, .010 + 0 * L), at(-.12, .5, -.006 + 0 * L),
     at(.5, -.44, L * up * .45), at(.5, 0, L * up * .45 + .013), at(.5, .44, L * up * .45), at(1, rng.uniform(-.3, .3, K), L * up) + sag * (1 - small)[:, None]]
TV = np.stack(q, 1)
def nn(x): return x / np.linalg.norm(x, axis=-1, keepdims=True)
TN = np.stack([nn(Nn - side * .55), Nn, nn(Nn + side * .55), nn(Nn - side * .55 + d * .15), nn(Nn + d * .15), nn(Nn + side * .55 + d * .15), nn(Nn + d * .3)], 1)
shade = np.clip(.5 + .55 * noise(P, 6, 9) + rng.normal(0, .22, K), 0, 1); body = mix(FUR, RED, shade)
sun = smooth(.25, .95, Nn[:, 1]) * .55 + .25 * smooth(1.6, 2.0, P[:, 1]) * (Nn[:, 2] < 0); tip = mix(mix(body, TIP, .55 + .3 * rng.random(K)), PALE, sun * .6)
occ = ao(P, Nn)[:, None]; root = mix(DEEP, body, .30) * occ; midc = mix(DEEP, body, .92) * (.45 + .55 * occ); tip = tip * (.45 + .55 * occ)
TC = np.stack([root, root * 1.25, root, midc * .86, midc * 1.08, midc * .86, tip], 1); TA = np.tile([0, 0, 0, .4, .4, .4, 1.], (K, 1))
ti = np.array([[0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4], [3, 4, 6], [4, 5, 6]]); 
c0 = np.cross(TV[0, 1] - TV[0, 0], TV[0, 4] - TV[0, 0]);
if c0 @ Nn[0] < 0: ti = ti[:, ::-1]
TF = (np.arange(K)[:, None, None] * 7 + ti).reshape(-1, 3) + len(v)
j0, w0 = skin_w(v); jt, wt = skin_w(P); print('fur', K, 'tufts', len(TF), 'tris')

pos = np.concatenate([v, TV.reshape(-1, 3)]).astype('<f4'); nor = np.concatenate([n, TN.reshape(-1, 3)])
C = np.concatenate([np.c_[col, np.zeros(len(v))], np.concatenate([TC, TA[..., None]], -1).reshape(-1, 4)])
J = np.concatenate([j0, np.repeat(jt, 7, 0)]); Wt = np.concatenate([w0, np.repeat(wt, 7, 0)]); I = np.concatenate([f, TF]).astype('<u4')
nb = np.zeros((len(nor), 4), np.int8); nb[:, :3] = np.round(np.clip(nor, -1, 1) * 127)
arr = [(pos, 5126, 'VEC3', False), (nb, 5120, 'VEC3', True), (np.round(np.clip(C, 0, 1) * 65535).astype('<u2'), 5123, 'VEC4', True), (J, 5121, 'VEC4', False), (Wt, 5121, 'VEC4', True), (I.reshape(-1), 5125, 'SCALAR', False)]
blob = b''; views = []; acc = []
for k, (x, ct, ty, nrm) in enumerate(arr):
    raw = x.tobytes(); bv = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), 'target': 34963 if k == 5 else 34962}
    if k == 1: bv['byteStride'] = 4
    views.append(bv); acc.append({'bufferView': k, 'componentType': ct, 'count': len(x), 'type': ty, **({'normalized': True} if nrm else {})}); blob += raw + b'\0' * (-len(raw) % 4)
acc[0].update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
js = {'asset': {'version': '2.0', 'generator': 'tools/models/bigfoot.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
      'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'bigfoot'}],
      'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2, 'JOINTS_0': 3, 'WEIGHTS_0': 4}, 'indices': 5}]}],
      'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(sys.argv[1], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print('glb', round((len(j) + len(blob)) / 1024), 'KB', len(pos), 'verts', len(I), 'tris')
