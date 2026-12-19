import json, struct, sys
for f in sys.argv[1:]:
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    imgs = sorted(((j['bufferViews'][i['bufferView']]['byteLength'] // 1024, i.get('name', '?')) for i in j.get('images', [])), reverse=True)
    tri = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'] if 'indices' in p)
    print(f.split('/')[-1], len(b) // 1024, 'KB', 'meshes', len(j['meshes']), 'mats', len(j.get('materials', [])), 'tris', tri, 'imgKB', sum(i[0] for i in imgs), imgs[:6])
