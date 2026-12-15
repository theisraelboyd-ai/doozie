# Live agent on the K16: watching the flag inbox

Quentin plays on the TV and presses **Back** on a pad (or `` ` `` on the keyboard, or 🚩 on a dev
phone controller) when something feels wrong or great. The game freezes, he picks a tag with the
d-pad, and the flag lands here in `feedback/inbox/`. You pick it up, reply on the TV within
minutes, and make the small fix.

## Start-up (once per play session, in the repo folder on the K16)

Run these two in the background so they keep going while you work:

```
npm run dev                          # the game on http://localhost:8080 with live reload
node tools/feedback-inbox.mjs        # the inbox on port 8090: flags in, your replies out to the TV
```

Open the game on the TV from `http://localhost:8080` (Chrome, full screen). The inbox prints a
line for every flag that arrives. If the inbox isn't running, the game keeps flags on the TV and
sends them the next time a flag gets through.

## The loop

1. Wait for a flag: `node tools/flag.mjs next` (run it in the background; it exits and prints the
   flag in plain English when one arrives, or after 30 minutes with nothing).
2. Reply straight away so Quentin knows you have it, in under ten words of plain English:
   `node tools/flag.mjs ack <flag id> "Got it: trying grip 1.2"`
   That line shows on the TV for five seconds and marks the flag handled.
3. Act on it:
   - **Small fixes and tuning changes** (a number in the TUNING table, a camera value): make the
     change, save. The dev server rebuilds and the TV reloads with the cars where they were.
     Say what changed on the TV: `node tools/flag.mjs say "Grip 1.2 is in: try the hairpin"`.
   - **Anything bigger** (a new feature, another lane's design, more than a few lines): don't
     start it. Ack with "Queued for the next brief", and add a line to `feedback/queue.md`
     (date, flag id, what Quentin felt, what you'd suggest).
4. Go back to step 1.

Other commands: `node tools/flag.mjs list` (flags not handled yet), `node tools/flag.mjs show <id>`.

## What's in a flag

`feedback/inbox/<id>.json`, with `<id>.jpg` the screenshot (open it to see the moment):

- `tag`: too-slidey, too-grippy, steering, camera, looks-wrong, bug, love-this (or null)
- `note`: words Quentin typed or dictated (Win+H), or sent from the phone's 📝 note box.
  A flag with `noteOnly: true` is a phone note on its own.
- `build`, `track`, `mode`, `camera`, `gfx`, `round`, `raceTime`
- `car`: colour, type, driver, position (x, z), heading, speed, and the car's `stats`
- `others`: the other cars at that moment
- `tuning`: the TUNING table at that moment (null until the Feel lane adds TUNING)
- `replay.inputs`: the last 10 seconds of the flagged car, one entry per frame:
  `t` (seconds before the flag), `thr`, `st`, `boost`, `fire`, and the pose `x`, `z`, `h`, `speed`.
  The first entry is the start pose.

## House rules that apply to you

- Edit only what the flag is about, and only tuning or small fixes. Lane files belong to their
  lanes; a change to another lane's design goes in the queue.
- Never break the guest path: pad joins, phone QR joins and online room codes.
- Work on the dev build only. Only Quentin moves a build to live.
- Talk to Quentin in plain English on the TV. No code words in acks.
- At the end of the day the PM commits `feedback/` (inbox, handled.txt, queue.md) so Claude can
  read the whole day's flags in one go.

## Jo's votes

Votes are not in this folder: they stay in the TV browser. Quentin uses the dev menu
(LB + RB + Y, or Ctrl+Shift+D) → "Copy today's votes" and pastes them to Claude.
