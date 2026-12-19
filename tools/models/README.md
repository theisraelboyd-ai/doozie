# 3D models: how the game's real props are made

The game loads `.glb` models from `docs/models/<track>/` in the background (`src/36-models.js`).
Only these light game copies go in git. Keep the full-detail downloads and Blender files outside the repo:
`.git` keeps every version of a binary forever.

## Tools

- Blender 5, or Blender as a Python module (`python3.11 -m venv bpyenv && bpyenv/bin/pip install bpy pillow numpy`).
- Asset folder: `$DOOZIE_ASSETS`, default `~/doozie-assets`.

## Steps

1. **Download** the free CC0 scans from Poly Haven (polyhaven.com):
   - `python3 ph-get.py $DOOZIE_ASSETS/ph 2k <model ids…>` for models.
   - `python3 ph-tex.py $DOOZIE_ASSETS/ph 2k <texture ids…> hdri:<id>` for textures and HDRI skies.
2. **Bake colours** into plain textures with `bpyenv/bin/python prep_tex.py`. This covers tints and the awning stripes, because glTF can't carry shader maths.
3. **Hero pieces** are built and laid out in `scene.py`.
   - Still: `bpyenv/bin/python scene.py out.png <samples> hero|game|close [w h]`.
   - Game copy: run it with `EXPORT=<dir>` set and it writes `market_stall.glb` instead of rendering.
4. **Single props**: `bpyenv/bin/python export_props.py <dir>`. This decimates each prop to a triangle budget, shrinks its textures and exports a glb.
5. **Check sizes** with `python3 glbinfo.py <dir>/*.glb`.
6. **Install**: copy the glbs into `docs/models/<track>/`.

## Budgets for the TV box (K16)

- A hero piece: up to about 25k triangles and 1.5 MB.
- A small prop: up to about 2k triangles and 50 to 150 KB.
- About 3 to 5 MB per track.

## Timing

A 1600×900 Cycles still at 128 samples takes 4.4 minutes on a 4-core cloud box.
