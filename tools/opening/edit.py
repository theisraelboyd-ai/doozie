#!/usr/bin/env python3
"""Cuts the opening together: shots on the beat, wide bars that open at the drop, titles, the tune and sound effects.
   python3 tools/opening/edit.py <work dir> <out.mp4> [--still]
<work dir> holds one folder of frames per shot (film.mjs), f-logo and titles (logo.mjs) and snd (sounds.mjs).
--still writes a contact sheet (one frame every half second) next to <out.mp4> instead of the film."""
import os, re, subprocess, sys
W, OUT = sys.argv[1], sys.argv[2]; STILL = '--still' in sys.argv
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPS, BEAT, T0, TAIL = 60, 0.5714, 0.75, 1.6
SHOTS = [(m[0], int(m[1])) for m in re.findall(r"S\('([\w-]+)', '\w+', (\d+)", open(f'{ROOT}/tools/opening/shots.mjs').read())]
# running order: [name, first frame, frames]
cuts, t = [], 0.0
for k, (name, beats) in enumerate(SHOTS):
    end = (T0 if k == 0 else 0) + t + beats * BEAT
    cuts.append((name, round(t * FPS), round(end * FPS) - round(t * FPS))); t = end
LOGO = t; cuts.append(('f-logo', round(t * FPS), round((t + 8 * BEAT + TAIL) * FPS) - round(t * FPS)))
at = {n: f / FPS for n, f, _ in cuts}; TOTAL = (cuts[-1][1] + cuts[-1][2]) / FPS
seq = f'{W}/seq'; os.makedirs(seq, exist_ok=True)
for f in os.listdir(seq): os.unlink(f'{seq}/{f}')
n = 0
for name, _, count in cuts:
    fs = sorted(os.listdir(f'{W}/{name}'))
    if len(fs) < count: print(f'{name}: {len(fs)} of {count} frames, holding the last')
    for i in range(count): os.symlink(os.path.abspath(f'{W}/{name}/{fs[min(i, len(fs) - 1)]}'), f'{seq}/{n:05d}.jpg'); n += 1

DROP = at['c1-launch']; BAR = 132
inp = ['-framerate', str(FPS), '-i', f'{seq}/%05d.jpg', '-f', 'lavfi', '-i', f'color=black:s=1920x{BAR}:r={FPS}', '-f', 'lavfi', '-i', f'color=white:s=1920x1080:r={FPS}']
titles = [n for n, _, _ in cuts if n.startswith('a')]
for n_ in titles: inp += ['-loop', '1', '-t', '3', '-framerate', str(FPS), '-i', f'{W}/titles/{n_}.png']
rng = lambda n_: f"between(t,{at[n_]:.4f},{at[n_] + dict((a, c / FPS) for a, _, c in cuts)[n_] - 0.001:.4f})"
v = [f"[0]eq=gamma=1.06:enable='{rng('a5-volcano')}+{rng('c5-volcano')}',eq=gamma=1.08:enable='{rng('a1-starport')}+{rng('c3-starport')}',fade=in:st=0.1:d=1.1[g]"]
slide = f"if(lt(t,{DROP}),0,{BAR}*(1-pow(1-min((t-{DROP})/0.4,1),3)))" # the bars slide away on the drop
v += ['[1]split[b1][b2]', f"[g][b1]overlay=0:'-({slide})':eval=frame:shortest=1[g1]", f"[g1][b2]overlay=0:'{1080 - BAR}+({slide})':eval=frame:shortest=1[t0]"]
for k, n_ in enumerate(titles):
    a = at[n_] + (0.95 if k == 0 else 0.22); e = at[n_] + dict((x, c / FPS) for x, _, c in cuts)[n_]
    v += [f"[{3 + k}]format=rgba,trim=0:{e - a:.3f},fade=in:st=0:d=0.28:alpha=1,fade=out:st={e - a - 0.24:.3f}:d=0.22:alpha=1,setpts=PTS+{a:.3f}/TB[p{k}]",
          f"[t{k}][p{k}]overlay=x='110-46*pow(1-min(max((t-{a:.3f})/0.5,0),1),3)+(t-{a:.3f})*8':y={1080 - BAR - 150}:eval=frame:eof_action=pass:enable='between(t,{a:.3f},{e:.3f})'[t{k + 1}]"]
# white: a pop on the drop, and the wave breaking over the picture
v += ['[2]split[w1][w2]', f"[w1]trim=0:0.25,format=yuva420p,colorchannelmixer=aa=0.6,fade=out:st=0:d=0.22:alpha=1,setpts=PTS+{DROP}/TB[f1]", f"[w2]trim=0:0.5,format=yuva420p,fade=in:st=0:d=0.4:alpha=1,setpts=PTS+{LOGO - 0.42:.3f}/TB[f2]",
      f"[t{len(titles)}][f1]overlay=eof_action=pass:enable='between(t,{DROP},{DROP + 0.25})'[x1]", f"[x1][f2]overlay=eof_action=pass:enable='between(t,{LOGO - 0.42:.3f},{LOGO - 0.001:.3f})'[x3]", "[x3]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[x2]"]
if STILL:
    v += ["[x2]fps=2,scale=480:-1,tile=8x10[v]"]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(v), '-map', '[v]', '-frames:v', '1', os.path.splitext(OUT)[0] + '-sheet.jpg'], check=True); sys.exit()

# ----- sound: [file, when, loudness, extra filters] -----
FX, SN = f'{ROOT}/docs/sfx/fx', f'{W}/snd'
B = lambda n_, beats=0: at[n_] + beats * BEAT
snd = [
    (f'{FX}/ship.flyby-1.mp3', 0.5, 0.35, ''), (f'{SN}/engines-hard.wav', 0.6, 0.07, 'lowpass=f=900,atrim=0:11,afade=in:d=1.5,afade=out:st=9.6:d=1.4,'), (f'{SN}/engines-idle.wav', B('b-grid', -0.8), 0.30, 'atrim=0:2.7,afade=in:d=0.5,afade=out:st=2.45:d=0.25,'),
    (f'{FX}/volcano.erupt-2.mp3', B('a5-volcano'), 0.16, 'lowpass=f=1200,'),
    # the dragon's roar and the beat of its wings
    (f'{FX}/volcano.erupt-1.mp3', B('a3-thistle', 1.2), 0.2, 'atrim=0:2,asetrate=36000,aresample=48000,lowpass=f=1500,afade=in:d=0.15,afade=out:st=1.0:d=0.6,'),
    *[(f'{FX}/tsunami.hit-1.mp3', at['a3-thistle'] + w, 0.16, 'atrim=0:0.6,lowpass=f=500,afade=in:d=0.2,afade=out:st=0.3:d=0.3,') for w in (0.35, 1.7)],
    # the hush: two revs, then three-two-one on the beat
    (f'{SN}/engines-hard.wav', B('b-grid', 0.35), 0.42, 'atrim=0:0.55,asetrate=39000,aresample=48000,afade=in:d=0.12,afade=out:st=0.25:d=0.38,'),
    (f'{SN}/engines-hard.wav', B('b-grid', 1.9), 0.55, 'atrim=1:1.8,asetpts=PTS-STARTPTS,asetrate=47000,aresample=48000,afade=in:d=0.15,afade=out:st=0.4:d=0.35,'),
    *[(f'{SN}/count.tick.wav', B('b-grid', k), 0.55, '') for k in (1, 2, 3)], (f'{SN}/count.go.wav', DROP, 0.6, ''),
    (f'{FX}/boost-1.mp3', DROP, 0.2, ''), (f'{SN}/engines-hard.wav', DROP, 0.16, 'atrim=0:12,afade=in:d=0.05,afade=out:st=10.5:d=1.2,'),
    (f'{SN}/jump.launch.wav', B('c2-dunes'), 1.2, ''), (f'{SN}/jump.land.wav', B('c2-dunes', 1.8), 0.4, ''), (f'{FX}/ship.flyby-2.mp3', B('c3-starport', -0.2), 0.6, ''),
    (f'{SN}/jump.launch.wav', B('c4-forest', 0.5), 1.2, ''), (f'{FX}/fire.flame-1.mp3', B('c5-volcano'), 0.24, ''), (f'{FX}/boost-1.mp3', B('c6-thistle'), 0.11, ''),
    (f'{FX}/fire.missile-1.mp3', B('d1-missile', -0.1), 0.32, ''), (f'{FX}/explode-1.mp3', B('d1-missile', 0.75), 0.45, ''),
    (f'{SN}/veh.neigh.wav', B('d2-horse'), 1.1, ''), (f'{SN}/veh.kick.wav', B('d2-horse', 0.6), 1.0, ''), (f'{SN}/veh.beam.wav', B('d3-ufo'), 0.55, 'atrim=0:1.3,afade=out:st=1:d=0.3,'),
    (f'{FX}/explode.big-1.mp3', B('d4-nuke', 0.7), 0.55, ''), (f'{FX}/tsunami.hit-1.mp3', B('e-wave', 1), 0.45, 'afade=in:d=1.2,'), (f'{FX}/tsunami.hit-2.mp3', LOGO - 0.35, 0.65, ''),
    *[(f'{SN}/veh.kick.wav', LOGO + BEAT * (1 + k / 2), 0.32, f'asetrate={44100 * 2 ** (k / 12):.0f},aresample=48000,') for k in range(6)],
    (f'{FX}/explode-2.mp3', LOGO + BEAT * 4, 0.28, ''), (f'{SN}/engines-hard.wav', LOGO + BEAT * 3.5, 0.3, 'atrim=2:3.4,asetpts=PTS-STARTPTS,afade=in:d=0.25,afade=out:st=0.6:d=0.8,'),
]
base = len(inp) and sum(1 for x in inp if x == '-i')
inp += ['-i', f'{ROOT}/docs/music/lobby/mix.m4a']; a = [f"[{base}:a]aresample=48000,atrim=0:{TOTAL:.3f},volume=MUSIC[m]"]; names = ['[m]']
for k, (f, when, vol, flt) in enumerate(snd):
    inp += ['-i', f]; a.append(f"[{base + 1 + k}:a]aformat=channel_layouts=stereo,aresample=48000,{flt}volume={vol},adelay={max(0, round(when * 1000))}:all=1[s{k}]"); names.append(f'[s{k}]')
# (as loud as the game plays the lobby tune, so nothing jumps when the lobby takes over)
a = [x.replace('MUSIC', '0.9') for x in a] + [f"{''.join(names)}amix=inputs={len(names)}:normalize=0:duration=first,volume=1.25,alimiter=limit=0.92:attack=4:release=120:level=0[a]"]
if '--sound' in sys.argv: # only the sound changed: keep the picture
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-i', OUT, '-filter_complex', ';'.join(a), '-map', f'{base + 1 + len(snd)}:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', OUT + '.new.mp4'], check=True)
    os.replace(OUT + '.new.mp4', OUT)
else:
    subprocess.run(['ffmpeg', '-v', 'error', '-stats', '-y', *inp, '-filter_complex', ';'.join(v + a), '-map', '[x2]', '-map', '[a]', '-t', f'{TOTAL:.3f}', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '8M', '-bufsize', '16M', '-pix_fmt', 'yuv420p',
                    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', OUT], check=True)
print(f'{OUT}: {TOTAL:.2f} s, {os.path.getsize(OUT) / 1e6:.1f} MB; the lobby takes over at {LOGO + 8 * BEAT:.2f} s')
