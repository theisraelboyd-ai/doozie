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

## Tripo models (track scenery and backgrounds)

Quentin chose code-built cars and weapons, so realistic models go on the tracks and backgrounds instead.
The downloads are about 5 million triangles and 180 MB each. Keep them outside the repo: the importer only reads them.

1. Once: `npm install` in `tools/models`. Set `PW_CHROMIUM` to the path of Chrome if Playwright has no browser of its own.
2. Add an entry to `tripo.json` (the car and launcher there are worked examples, not used in the game). Positions are in the download's own units (longest side = 1, floor at y 0):
   - `source`, `out` (under `docs/models/`), `tris`, `texture` (pixels), `metres` (longest side in the game), `turn` (degrees).
   - `dropPieces`: loose pieces whose top is below `maxY` go. `cutBelow`: cuts off feet.
   - `erase`: balls where a badge is painted over. `glass`: a box for dark glass behind open windows.
   - `paint`: marks white parts for recolouring, in the red channel of the roughness texture. `not` lists balls to leave alone.
   - `farTris`: leave it out for scenery. With it, the file also holds `far` and `shadow` copies, which `src/36-models.js` does not switch between, so they would all be drawn at once.
3. `node tools/models/tripo-import.mjs <download folder> <name>` (about 45 s, needs about 4 GB of memory).
4. `node tools/models/look.mjs docs/models/<out> check.png` draws it from four sides.
5. Load it in `src/36-models.js` like the other models.

Ask Tripo for low-poly models with a face limit: smaller downloads, same steps.

### Bigfoot

- Quentin's Tripo model: `node tools/models/tripo-import.mjs <download folder> bigfoot`, then `node tools/models/bigfoot-rig.mjs docs/models/forest/bigfoot-tripo.glb` to give him joints.
- The code-sculpted one: `bpyenv/bin/python tools/models/bigfoot.py docs/models/forest/bigfoot.glb`.
- `TUNING.bigfoot.model` picks which one walks (`src/17-b-bigfoot.js`).

## Budgets for the TV box (K16)

- A hero piece: up to about 25k triangles and 1.5 MB.
- A small prop: up to about 2k triangles and 50 to 150 KB.
- About 3 to 5 MB per track.

## Timing

A 1600×900 Cycles still at 128 samples takes 4.4 minutes on a 4-core cloud box.
