# usage: ph-get.py <outroot> <res> id... ; downloads Poly Haven gltf files (CC0)
import json, sys, os, urllib.request, hashlib
root, res, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'doozie-asset-fetch/1.0'}), timeout=60) as r: return r.read()
for i in ids:
    d = json.loads(get('https://api.polyhaven.com/files/' + i))
    g = d['gltf'][res]['gltf']; out = os.path.join(root, i, res); os.makedirs(out, exist_ok=True)
    files = [(os.path.basename(g['url']), g['url'], g['md5'])] + [(k, v['url'], v['md5']) for k, v in g['include'].items()]
    tot = 0
    for name, url, md5 in files:
        p = os.path.join(out, name); os.makedirs(os.path.dirname(p), exist_ok=True)
        if not os.path.exists(p):
            b = get(url); assert hashlib.md5(b).hexdigest() == md5, name; open(p, 'wb').write(b)
        tot += os.path.getsize(p)
    print(i, res, round(tot / 1e6, 1), 'MB')
