# Doozie! changelog

One line per dev build, newest at the top. Each build carries one change worth judging.
`node build.mjs` reads the top line: its number shows in the corner of dev builds (never on the live game).
Format: `- B<number> · <date> · <the one change, in plain English>`

- B54 · 2026-12-16 · Menus work from the pad: D-pad or stick moves a yellow highlight round the lobby, settings and pause screen; A presses it, LB/RB change car, track or mode, B closes settings
- B53 · 2026-12-16 · Starport Loop draws its giant ring far more cheaply: same look, about 1,200 objects down to 8 batches
- B52 · 2026-12-16 · New pad layout: right trigger goes, left trigger brakes and reverses, A fires, X boosts (B, RB and LB still work too)
- B51 · 2026-12-16 · Smoother on the big TV: draws at most 1080p, lowers detail by itself if a race drops under 45 fps, and warns (toast + dev tag) when the browser has graphics acceleration off
- B50 · 2026-12-16 · Dev builds move to GitHub: theisraelboyd-ai.github.io/doozie/dev/ installs as its own full-screen app, with an Update button and a Full screen button
- B49 · 2026-12-16 · Starport Loop: two long, fast, always-falling straights round a giant high-tech halo; the ring and the stars turn around you so it feels like riding round the ring (with its own camera shots)
- B48 · 2026-12-16 · Volcano Run redone to the pitch: spiral up inside the crater to the summit on laps 1 and 2; on lap 3 it erupts, a bridge rises out of the summit and you jump off the rim and race down the outside
- B47 · 2026-12-16 · Camera shots for the Starport halo (Launch crest to Home climb), and ready for the new Volcano Run
- B46 · 2026-12-16 · Starport Loop rebuilt as a rolling halo: an elliptical causeway inside a giant ring habitat in space, always climbing or dropping, with the land curving up into the sky
- B45 · 2026-12-16 · One level at a time: dev.html?track=volcano (or beach, starport, test) drops straight into a race on that track, and the dev address updates itself to each new build without losing your place
- B44 · 2026-12-16 · Controller choice on the player cards: click a car to cycle Keyboard, Controller, Computer, Empty; a Controller car waits for someone to press A
- B43 · 2026-12-16 · Controller check: the red dev tag shows how many controllers the browser can see
- B42 · 2026-12-16 · Spectators smash Tsunami Beach: the mouse gunner and chopper riders can smash beach huts (crates inside), blow up the boat ramp and topple the lighthouse across the road
- B41 · 2026-12-16 · Tsunami Beach looks like a sunny seaside: blue sky with clouds, turquoise shallows with foam, sandstone cliffs, bunting, deckchairs, café, kites, and a wrecked beach (seaweed, fallen palms, starfish) after the wave
- B40 · 2026-12-16 · Fast shots no longer pass through cars when the frame rate dips
- B39 · 2026-12-16 · Starport Loop: the jump ramps are launch pads, so a car that was bumped or spun just before a gap still flies it
- B38 · 2026-12-16 · New music and sound: every track has its own tune (the beach van tune warps then turns stormy after the wave), new engines, tyre squeal, crunchy knock-outs with a crowd 'ooh', boosts, countdown and win fanfares
- B37 · 2026-12-16 · Volcano Run: spiral up the volcano and home down the lava tube; every third lap it erupts, lava bombs rain from the crater and you plunge down the outside
- B36 · 2026-12-16 · Weapons look and land: machine gun rounds bend toward the car in front and a full burst spins it; flamethrower shoots a fire jet, ram boost grows a glowing plough, drum bomb beeps faster before it blows, shield bats cars away
- B35 · 2026-12-16 · Starport Loop, the space track: a floating road with a jump at every gap in low gravity, a cargo hauler you can land on and ride, a shuttle swarm that shoves you, and the mothership drops the crates (pick it in the lobby)
- B34 · 2026-12-16 · Crates: what you grab pops up big over your car, crates pop back with a bounce, and every other crate row has a glowing gold crate on the outside edge that always gives a big weapon
- B33 · 2026-12-16 · Homing missile shows a red laser lock and a spinning red reticle on its target; the mortar shows a red target on the road that fills as the shell falls
- B32 · 2026-12-16 · Explosions hit harder: white flash, shockwave ring over the road, scorch marks and a camera thump; missiles, oil, mines and blasts now sit on hills
- B31 · 2026-12-16 · Split shot locks onto the seabed shortcut: while cars are on the sand the camera frames the middle of the shortcut
- B30 · 2026-12-16 · Tsunami Beach: the seabed shortcut is a straight line across the sand with a river the boat ramp jumps; the trench by the cliff jump is now a sand bank with a slipway back up to the road
- B29 · 2026-12-16 · Split shot: when cars split between the sand shortcut and the road, the camera goes high and wide and aims at the middle of everyone
- B28 · 2026-12-16 · Tsunami Beach: no hard-cut scene, the wave just hits in the normal view with a building roar; the cliff jump lands on a straight so leaders stop flying into the sea
- B27 · 2026-12-16 · Snappier knock-outs: cars pop straight away with no slow-mo, computer cars stop firing the moment they reach a crate row, and spun computer cars turn round instead of reversing
- B26 · 2026-12-16 · Tsunami Beach: the seabed shortcut has its own boat-ramp jump and pays off, no more launches into the sky or unfair knock-outs on it, and the wave swells up gradually with a building roar
- B25 · 2026-12-16 · Shot picker: the 🎬 button opens a row of camera shots (keys 1-9 on the TV); your picks are recorded per part of the track, and 'Use my picks' makes them Director's cues
- B24 · 2026-12-16 · Jump cam fires again at the lifeguard cliff jump
- B23 · 2026-12-16 · Director track cues: long wide shots at set points on Tsunami Beach and Test Hill (Round the bay, Cliff top, Long straight), close-ups between, plus Wide, Close-up and Jump cam shots
- B22 · 2026-12-16 · Tsunami Beach stays wrecked after the wave (flooded prom, washed-out gap, loose huts); on dev the wave comes 20-40 s into every match; open beach, cliff jump, crates no longer sunk into hills
- B21 · 2026-12-16 · Director fixes: Duel shot only when two cars are left, Hurry up no longer punishes the leader, calmer shot changes
- B20 · 2026-12-16 · Tsunami Beach: the wave. Once a match, the gulls take off, the sea drains to bait you onto the seabed, then silence, a hard cut to the beach and the wave (dev: Shift+W)
- B19 · 2026-12-16 · Camera closer and tighter: never goes through the road, banks or floor, tilts up when a hill blocks the view, keeps more road ahead of the leader (new camera sliders in the Feel Lab)
- B18 · 2026-12-16 · Tsunami Beach, the first real track: a sunny seaside lap with beach huts, a lifeguard sand jump, cliff road, lighthouse and hairpins, and an ice-cream van tune (no wave yet)
- B17 · 2026-12-15 · Smoother helicopter camera: eased glides instead of snaps, no constant shaking (only big landings shake), Director holds each shot much longer
- B16 · 2026-12-15 · Helicopter camera: every style now flies (drifts, overshoots, leans into turns); Director plans shots for the moment (low fly-by, ground chase up climbs, crane over hairpins, crest reveal, duel for the last two)
- B15 · 2026-12-15 · Chopper riders: phone guests pick Chopper, ride a helicopter over the race, look out of the door and drop barrel bombs with a flashing target the drivers can dodge
- B14 · 2026-12-15 · Bold Director camera: lower angles and bigger swings, crosses sides on straights, punch-ins, low shots when cars jump, landing shake, speed rush; the road ahead of the leader always stays on screen
- B13 · 2026-12-15 · Helicopter camera: the new Director picks the shot from the road (low up climbs, high over drops, overhead round hairpins, out to the side on straights); switch styles mid-race with C, a right-stick click or the camera button
- B12 · 2026-12-15 · Hills feel real: climbs and descents pull on the car, fast crests launch it, tyres go light over the top
- B11 · 2026-12-15 · Test Hill is now the only track: hairpins, switchbacks and steep hills for testing driving and the camera (cars ride the hills, camera follows them)
- B10 · 2026-12-15 · Jo's tap-vote screen: after a match, today's questions open on her phone as big picture grids (dev menu: Ask Jo now)
- B9 · 2026-12-15 · Flag button: press Back on a pad to freeze the game, pick a tag, and the moment goes to the live agent
- B8 · 2026-12-15 · New tyres and steering: grip fades into a slide instead of snapping, steering ramps in and turns less at top speed (X in the Feel Lab compares with the old handling)
- B7 · 2026-12-15 · Feel Lab: practice track with hairpin, sweeper, S-bend and narrow bridge, live tuning panel, presets, ghost of your last lap (dev menu, LB+RB+X, Ctrl+Shift+L or ?lab)
- B6 · 2026-12-15 · Camera sits a touch lower at full speed on straights (and is ready to follow hills)
- B5 · 2026-12-15 · Automatic driving test track and report (?autotest to watch it)
- B4 · 2026-12-15 · Driving runs on a fixed clock: same feel at any frame rate
- B3 · 2026-12-15 · Camera: every spring and look-ahead number now lives in one tuning table (should feel exactly the same)
- B2 · 2026-12-15 · Phone and app icons are back (they were missing from the repo)
- B1 · 2026-12-15 · Dev builds: build number in the corner, hidden dev menu, live reload, automatic tests
