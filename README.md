# DOOZIE!

A shared-screen toy-car knockout party game that runs in the browser. Inspired by the PS2 classic *Mashed*: one camera follows the whole pack, and **if you fall off the screen, you're out**. Last car standing wins the round; first to the target score wins the match.

**Play:** https://theisraelboyd-ai.github.io/doozie/

## Controls

| Player | Drive | Boost | Fire |
| --- | --- | --- | --- |
| Controller (Xbox-style) | Left stick or D-pad · RT accelerate · LT brake / reverse | X | A (hold to throw ahead) |
| Red (keyboard) | W A S D | Q | E |
| Blue (keyboard) | Arrow keys | Right Shift | / |
| Green (keyboard) | I J K L | U | O |
| Gold (keyboard) | T F G H | R | Y |
| Phone as controller | Scan the QR code, choose **Player**; ◀ ▶ GO / BRAKE buttons | BOOST | FIRE |
| Phone as viewer | Scan the QR code, choose **Viewer**: emoji cheers, *Rocket the leader*, *Boost the back car*, **Bigfoot**, **Ghost car** | — | — |
| Phone as the screen | Tap **📱 Play on this phone** (turn it sideways) | BOOST | FIRE |
| Rocket player | Mouse: click the track to fire; click near a car to lock on | — | — |

- **Controllers:** press **A** on the start screen to join (cars are taken in order Red, Blue, Green, Gold), **B** to leave, **Start** to begin or pause.
- **Keyboard:** click a car on the start screen to switch it between Keyboard, Computer and Empty.
- **Phones:** the start screen shows a QR code and a 4-letter room code. Scan it and your phone becomes a controller (it needs internet; phones and screen don't need to be on the same Wi-Fi, but it's quickest if they are). Press START on any phone to begin. A green dot on the phone means it's connected; if the link drops it reconnects by itself and keeps your car (the computer drives it meanwhile, for up to 30 seconds).
- **Creatures:** Bigfoot wanders through the Magical Forest by himself every 30–45 seconds. Set Creatures to *Anywhere* and he and the Ghost car visit every track, or *Off*. During a race **B** calls Bigfoot and **Z** the Ghost car.
- **Esc / P** pauses, **V** switches Fancy / Simple graphics. The camera is a steady chase cam on every track.
- **Auto-accelerate** (start screen) makes cars drive forward on their own, so younger players only need to steer.

## Weapons

The weapons sit on the road as themselves (no mystery crates): drive through one with empty hands to pick it up, and it rides on your roof until you press FIRE. Road pickups change to suit the car coming at them, so cars at the back get the strong ones. The best weapons hide inside smashable props by the road on every track: drive into them or blast them open. Turn weapons off on the start screen for pure racing.

| Item | What it does |
| --- | --- |
| 🛢️ Oil slick | Drops a slick behind you; cars that hit it lose grip and spin |
| 💣 Mines ×2 | Drops a mine that arms after a second and blows up on contact |
| 🚀 Missile | Fires straight ahead; blast throws cars about |
| 🎯 Homing missile | Locks on to the nearest car ahead |
| 🔫 Machine gun | A short burst of tracers that nudges the car in front |
| 🔥 Flamethrower | Burns the car behind you, slowing it down |
| ☄️ Mortar ×3 | Lobbed shells that land where the car ahead is heading |
| 🧨 Drum bomb | Rolls out behind you and explodes on contact |
| 💥 Shockwave | Shoves every nearby car away from you |
| 🛡️ Shield | Blocks the next hit (10 seconds) |
| 🐏 Ram boost | Speed burst; cars you hit go flying, you barely slow |

## Tracks

| Track | What it is |
| --- | --- |
| Tsunami Beach | Seaside town; clues build up to a giant wave mid-race. Mansion roof jumps, a lighthouse you can knock down |
| Starport Loop | Flat out round a giant halo in space, always falling, with ship jumps and a jump to a second halo |
| Volcano Run | Spiral road round a volcano that wakes up more each lap and blows when the pack is on the bottom straight |
| Sunfall Dunes | Desert with three roads over and round a pyramid, jumps, a day clock and hideouts |
| Thistlebridge | Medieval castle town with a big courtyard, soft walls, loot carts and a bell |
| Magical Forest | Bouncy mushrooms, deer herds, the Magic Mushroom and a season per lap |
| Test Hill | For testing driving and the camera (`test: true`, left out of Random) |

Pick a track (or Random) on the start screen, or add `?track=beach|starport|volcano|dunes|thistle|forest|test` to the address. Each track is pushed onto `TRACKS` by its own kit file (see the code map below).

## Project layout

```
src/                  game source, split by system (loaded in filename order)
index.template.html   page shell, styles and menus
vendor/               three.js bundle (r159 + post-processing add-ons), PeerJS + QR code bundle
build.mjs             joins everything into one self-contained file (build number from CHANGELOG.md)
docs/index.html       the built game (served by GitHub Pages)
tools/dev-server.mjs  local dev server with live reload
tests/                automatic tests (one per track and system), run by npm test
tools/                dev server, screenshot tools, Blender sky scripts, lint
```

### Code map (src/)

Files load in name order into one scope, so a later file can wrap an earlier one (`const base = KITS.beach; KITS.beach = def => { base(def); ... }`). New files take a number that keeps load order right.

| Area | Files |
| --- | --- |
| Settings, tuning | `01-settings.js`, `01b-tuning.js` (every tunable number lives in `TUNING`) |
| Renderer, track core | `02-renderer-scene.js`, `03-a-tracks-data.js` (path format), `03-track.js` (road build, `KITS.harbour` for the Feel Lab), `03-b-boost-strip.js`, `03-c-turbo.js`, `03-z-first-track.js`, `08-track-queries.js` |
| Cars, driving | `04-cars.js`, `09-physics.js`, `09b-body.js` (signed off: don't change the feel) |
| Input, menus, HUD | `05-input.js`, `11-ui.js`, `11b-pad-menu.js`, `10b-car-preview.js`, `22-badge.js` |
| Game rules | `10-game-state.js`, `15-main-loop.js`, `19-modes.js`, `17-creatures.js` |
| Camera | `14-camera.js`, `32-cam-rail.js` |
| Weapons | `18-weapons.js`, `12-mouse-rocket-launcher.js`, `38b-styled-fx.js`, `38c-styled-weapons.js`, `38d-weapon-moments.js` |
| Car looks | `37-car-models.js`, `38-styled-cars.js`, `39-headlight-wash.js`, `13-fancy-graphics.js`, `07-particles.js` |
| Sound, music, voices | `06-audio.js`, `20-sound.js`, `20-t-music.js`, `20-u-stems.js`, `20-v-voices.js` |
| Phones, guests, network | `00-controller.js`, `16-phones.js`, `21-net.js`, `26-chopper.js`, `24-flag.js`, `25-vote.js` |
| Dev tools | `23-dev.js`, `30-feel-test.js`, `31-feel-lab.js`, `33-track-fun.js` |
| Shared look tools | `34-look.js`, `34b-look-hd.js`, `36-models.js` |
| Tsunami Beach | `03-w-kit-beach.js`, `27-tsunami.js`, `29-beach-smash.js`, `29-b-beach-roofs.js`, `29-c-beach-sign.js`, `29-d-beach-shanties.js` |
| Starport Loop | `03-x-kit-starport.js`, `28-starport.js`, `35-look-starport.js`, `38-starport-sky.js` |
| Volcano Run | `03-x-kit-volcano.js`, `28-volcano.js` |
| Sunfall Dunes | `03-x-kit-dunes.js`, `28-dunes.js`, `35-look-dunes.js`, `39-dunes-sky.js` |
| Thistlebridge | `03-x-kit-thistle.js`, `28-thistle.js`, `35-look-thistle.js` |
| Magical Forest | `03-x-kit-forest.js`, `28-forest.js`, `35-look-forest.js`, `39-forest-sky.js` |
| Test Hill | `03-v-kit-test.js` |

For each track the `03-*-kit` file builds the road and scenery, `28-*` runs what happens during a race, `35-look-*` adds the detailed props and `38/39-*-sky` the Blender sky.

## Building

```bash
node build.mjs
```

This writes `docs/index.html`, a single file with no outside dependencies. It can be opened straight from disk or served by GitHub Pages (Settings → Pages → Deploy from branch → `main` / `docs`).

## Dev builds and live

- **Live** (what guests get): https://theisraelboyd-ai.github.io/doozie/ , served from `main` `/docs`. Only Quentin promotes a build to live, by merging `dev` into `main`.
- **Dev** (for testing on the TV): https://theisraelboyd-ai.github.io/doozie/dev/ , served from the `dev` branch. Since 2026-12-19 `main` and `dev` always hold the same build; the dev address keeps the build tag, ⟳ Update and ⛶ Full screen buttons.
- Every dev build has a number and one change, from the top line of `CHANGELOG.md` (`- B12 · 2026-12-16 · Grip curve`). The red tag in the top-left corner shows it on every address except the live one (`?live` hides it, `?dev` shows it).

### Local dev server (the K16)

```bash
npm install          # once: Playwright and the local PeerServer for the tests
npm run dev          # http://localhost:8080 (phones on the same Wi-Fi: the address it prints)
```

Saving any file in `src/`, `assets/`, `index.template.html` or `CHANGELOG.md` rebuilds the game and reloads the page. Mid-race, the same cars come back on the same track exactly where they were. A pad may need one button press after a reload before the browser hands it back.

### Hidden dev menu

On the lobby or the pause screen: hold **LB + RB** and press **Y** on a pad (or **Ctrl+Shift+D** on a keyboard). Pick two or three of Jo's questions for the day, and **Copy today's votes** for a block of text to paste into the chat with Claude. D-pad moves, A picks, B closes. Code: `src/23-dev.js` (`devQuestionsToday()` and `devSaveVote()` are for the vote screen).

### Tests (run before every push)

```bash
npm test             # build, then every test in tests/ (driving, guests, smoke, network, each track, weapons, sound ...)
npm run lint         # names used but never defined, and leftovers nobody uses
```

- `tests/smoke.mjs`: the menu loads, four computer cars play a full round, the dev menu works, no dev tag on live, no console errors.
- `tests/net-join.mjs`: a host and two laptops join by room code through a local PeerServer, play a round and leave.
- One test per track (`beach-*.mjs`, `tsunami.mjs`, `starport.mjs`, `volcano.mjs`, `dunes.mjs`, `thistle.mjs`, `forest.mjs`) and per system (`weapons.mjs`, `chopper.mjs`, `sound.mjs`, `pad.mjs` ...).

They run headless and need no internet. If Playwright can't find its browser, set `PW_CHROMIUM` to a Chromium path.

## Install as an app

Doozie! is an installable web app. On a phone open the site and choose **Add to Home Screen** (iPhone: Share › Add to Home Screen; Android/Chrome: menu › Install app). It gets the badge icon, opens full-screen without the browser bars, and the last version opened also starts without internet.

The badge (lobby logo and icons) is drawn by `tools/make-badge.py`; `python3 tools/make-badge.py --icons` rebuilds `assets/badge.svg` and the PNG icons in `docs/icons/`.

## Network play (laptops and phones)

Play across several laptops or phones, on the same Wi-Fi or anywhere on the internet.

1. The host screen shows its **room code** (top of the lobby). It stays the same each time you open the game on that device.
2. Press **Share link to play** and send the link: tapping it joins straight away. Or, on the other device, press **Join a game**, enter your name and the code.
3. Each player takes the next free car and the host sees "*Jo* joined – driving BLUE". Anyone joining mid-race is told to wait and the host sees "*Jo* is waiting". They drop in next match.
4. Laptops drive with their keyboard (WASD or arrows, boost Q/Shift, fire E or / or F, drift Space or .) or a controller; phones get on-screen buttons under the picture, in portrait.
5. Anyone can press START. The host picks the track and mode.

The host runs the game; others draw what the host sends about 30 times a second. Switching apps on a phone pauses the page; coming back reconnects. Company networks sometimes block the direct link: if a join hangs, try a phone hotspot.

## Game modes

Pick with the **Mode** button on the menu.

| Mode | How it works |
|---|---|
| Knockout | The classic. Stay on screen; last car left wins the round (+2), second +1, first out −1. |
| Teams | Red & Gold (Team Hot) vs Blue & Green (Team Cool). Last team with a car on screen wins the round. Missiles and mines don't lock on to your teammate (explosions still hurt everyone). |
| Lap Race | First to finish 3 laps. Fall off or get left behind and you come back at the back of the pack a moment later, blinking and see-through. |
| Hold the Flag | Grab the chequered flag and keep it for 20 seconds. Ram the holder to steal it; a spin-out or a hit drops it on the road. |

## Cars

Click the car name on a player's slot (or press **LB/RB** on a controller in the menu) to change body. Every body keeps its player's colour.

| Car | Handling |
|---|---|
| 🚗 Classic | All-rounder |
| 🏎️ Racer | Highest top speed, slides more in corners |
| 🛻 Buggy | Quickest off the line, turns sharpest, easy to knock around |
| 🚙 Monster | Slow, but heavy: shoves everyone and barely moves when hit |
| 🚐 Van | Heavy and steady |
| 🎲 Random | A different body each match |

## Sound

Effects and engines are synthesised in the browser. Music is Quentin's recorded tracks (`docs/music/`, played as stems by `src/20-u-stems.js`), with the synth band as a fallback, and character voices and some effects are recorded files (`docs/sfx/`).

- **Sound** button on the menu: Music + effects, Effects only, or Off (remembered on that computer).
- Every car has its own engine note: it rises through fake gear changes with speed and pans left or right by where the car is on screen. Monster growls low, Buggy buzzes high.
- Tyre screech when sliding, a whoosh on boost, a crowd cheer at the end of each round.

## Performance

- **Graphics** (button or **V**): *Fancy* (shadows, bloom, depth of field, real lantern lights), *Simple* (no post effects or shadows), *Low* (lower resolution, no fog banks) for weak laptops and phones.
- **N** shows an FPS counter (or add `?fps` to the address): frames per second, worst frame and draw calls.
- Still scenery is merged into a few big chunks per area when a track loads, and tree batches are split by area so off-screen woods are skipped.
