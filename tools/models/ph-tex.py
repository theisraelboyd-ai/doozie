# usage: ph-tex.py <outroot> <res> id... ; Poly Haven textures (diff, nor_gl, rough, arm, disp) or hdri:<id>
import json, sys, os, urllib.request
root, res, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'doozie-asset-fetch/1.0'}), timeout=120) as r: return r.read()
for i in ids:
    if i.startswith('hdri:'):
        i = i[5:]; d = json.loads(get('https://api.polyhaven.com/files/' + i)); u = d['hdri'][res]['hdr']['url']
        os.makedirs(os.path.join(root, 'hdri'), exist_ok=True); p = os.path.join(root, 'hdri', os.path.basename(u))
        open(p, 'wb').write(get(u)); print(p, os.path.getsize(p) // 1000, 'KB'); continue
    d = json.loads(get('https://api.polyhaven.com/files/' + i)); out = os.path.join(root, 'tex', i); os.makedirs(out, exist_ok=True)
    for k in ('Diffuse', 'nor_gl', 'Rough', 'arm', 'Displacement'):
        if k in d and res in d[k]:
            u = d[k][res]['jpg']['url'] if 'jpg' in d[k][res] else d[k][res]['png']['url']
            p = os.path.join(out, os.path.basename(u)); open(p, 'wb').write(get(u))
    print(i, os.listdir(out))
