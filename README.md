# DOOZIE!

A shared-screen toy-car knockout party game that runs in the browser. Inspired by the PS2 classic *Mashed*: one camera follows the whole pack, and **if you fall off the screen, you're out**. Last car standing wins the round; first to the target score wins the match.

**Play:** https://theisraelboyd-ai.github.io/doozie/

## Controls

| Player | Drive | Boost | Fire |
| --- | --- | --- | --- |
| Controller (Xbox-style) | Left stick or D-pad · RT / A accelerate · LT / B brake | Y or LB | X or RB |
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
- **Creatures:** Bigfoot roams Bigfoot Woods and the Ghost car haunts Haunted Hollow by themselves every 30–45 seconds. Set Creatures to *Anywhere* and he and the Ghost car visit every track, or *Off*. During a race **B** calls Bigfoot and **Z** the Ghost car.
- **Esc / P** pauses, **V** switches Fancy / Simple graphics, **C** changes the camera (Cinematic, Classic, Calm).
- **Auto-accelerate** (start screen) makes cars drive forward on their own, so younger players only need to steer.

## Weapons

Drive through the glowing **?** crates (three across the road at six spots a lap) with empty hands to get an item, then press FIRE. Cars at the back are more likely to get the nasty ones. Crates come back after 4 seconds. Turn weapons off on the start screen for pure racing.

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

| Track | Theme | Watch out for |
| --- | --- | --- |
| Harbour Dash | Harbour, containers, cranes, boats | Two narrow piers; fall in and you're out |
| Bigfoot Woods | Dirt trail through thick, foggy pine forest | Leave the road and the woods swallow you; tight squeezes, mud patches, Bigfoot crossing |
| Haunted Hollow | Night lane through dead woods: lanterns, weeping willows, abandoned houses, a ruined chapel and graveyard, drifting ghosts | Headlights on; leave the lane and the ghosts take you; the Ghost car haunts it by itself; owls, crows, wind, wails and screams |

Pick a track (or Random) on the start screen. Tracks are plain data in `src/03-a-tracks-data.js`: a loop of points the road passes through, tagged zones (`narrow`, `mud`) and a theme kit that dresses it. Adding a layout means adding an entry there.

## Project layout

```
src/                  game source, split by system (loaded in filename order)
index.template.html   page shell, styles and menus
vendor/               three.js bundle (r159 + post-processing add-ons), PeerJS + QR code bundle
build.mjs             joins everything into one self-contained file (build number from CHANGELOG.md)
docs/index.html       the built game (served by GitHub Pages)
tools/dev-server.mjs  local dev server with live reload
tests/                automatic smoke and network join tests
```

## Building

```bash
node build.mjs
```

This writes `docs/index.html`, a single file with no outside dependencies. It can be opened straight from disk or served by GitHub Pages (Settings → Pages → Deploy from branch → `main` / `docs`).

## Dev builds and live

- **Live** (what guests get): https://theisraelboyd-ai.github.io/doozie/ , served from `main` `/docs`. Only Quentin promotes a build to live, by merging `dev` into `main`.
- **Dev** (for testing on the TV): the `dev` branch. Open https://raw.githack.com/theisraelboyd-ai/doozie/dev/docs/dev.html : it asks GitHub for the newest dev commit and opens exactly that build (the plain branch address can be cached and show an old build).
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
npm test             # build, smoke test, network join test
```

- `tests/smoke.mjs`: the menu loads, four computer cars play a full round, the dev menu works, no dev tag on live, no console errors.
- `tests/net-join.mjs`: a host and two laptops join by room code through a local PeerServer, play a round and leave.

Both run headless and need no internet. If Playwright can't find its browser, set `PW_CHROMIUM` to a Chromium path.

## Install as an app

Doozie! is an installable web app. On a phone open the site and choose **Add to Home Screen** (iPhone: Share › Add to Home Screen; Android/Chrome: menu › Install app). It gets the badge icon, opens full-screen without the browser bars, and the last version opened also starts without internet.

The badge (lobby logo and icons) is drawn by `tools/make-badge.py`; `python3 tools/make-badge.py --icons` rebuilds `assets/badge.svg` and the PNG icons in `docs/icons/`.

## Network play (laptops and phones)

Play across several laptops or phones, on the same Wi-Fi or anywhere on the internet.

1. The host screen shows its **room code** (top of the lobby). It stays the same each time you open the game on that device.
2. Press **Share link to play** and send the link: tapping it joins straight away. Or, on the other device, press **Join a game**, enter your name and the code.
3. Each player takes the next free car and the host sees "*Jo* joined – driving BLUE". Anyone joining mid-race is told to wait and the host sees "*Jo* is waiting". They drop in next match.
4. Laptops drive with their keyboard (WASD or arrows, boost Q/Shift/Space, fire E or / or F) or a controller; phones get on-screen buttons under the picture, in portrait.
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

Everything is synthesised in the browser, with no audio files.

- **Sound** button on the menu: Music + effects, Effects only, or Off (remembered on that computer).
- Every car has its own engine note: it rises through fake gear changes with speed and pans left or right by where the car is on screen. Monster growls low, Buggy buzzes high.
- Tyre screech when sliding, a whoosh on boost, a crowd cheer at the end of each round.
- Music is written by the game: a loop per track mood (bright for the Harbour, folky for the Woods, minor and creepy for Haunted Hollow). It gets faster and adds a lead tune when it's tense: two cars left, the final lap, or a flag holder close to winning.

## Performance

- **Graphics** (button or **V**): *Fancy* (shadows, bloom, depth of field, real lantern lights), *Simple* (no post effects or shadows), *Low* (lower resolution, no fog banks) for weak laptops and phones.
- **N** shows an FPS counter (or add `?fps` to the address): frames per second, worst frame and draw calls.
- Still scenery is merged into a few big chunks per area when a track loads, and tree batches are split by area so off-screen woods are skipped.

## Roadmap

1. ✅ Core knockout loop, keyboard and mouse rockets, Fancy graphics
1b. ✅ Weapons and item crates (11 items), computer drivers use them too
2. ✅ Controller support
3. ✅ Swinging cinematic camera (Cinematic / Classic / Calm)
4. ✅ Track data format, theme kits, second track (Bigfoot Woods)
5. ✅ Phone controllers (QR join), touch play, viewers with cheers, Bigfoot and the Ghost car
6. Themed tracks (Haunted Harbour, Bigfoot Woods, Loch Road …)
7. Art polish: proper models, baked lighting, sound
8. Mini PC plug-and-play set-up
