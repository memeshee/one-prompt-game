# one-prompt-game

[![make.fun · post-x-the-agent-builds-a-game-from-20261201-0800](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/memeshee/one-prompt-game/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261201-0800/memeshee/one-prompt-game/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261201-0800?utm_source=github&utm_medium=readme&utm_campaign=post-x-the-agent-builds-a-game-from-20261201-0800)

**THREAD** — a tiny browser game built from one prompt, in one agent session.

You fly a single arrow through a corridor of gates. Hold **Space** to rise, release to fall, thread
the gap. Every gate is +1; squeezing past an edge is a near miss, +3. The ship is always moving, so
the only thing you control is your height, and the only thing you can lose is the thread. One run
lasts about thirty seconds. **R** restarts.

No dependencies, no build step, no network: `game/index.html` is the whole game — canvas 2D and
vanilla JS. Open it in a tab and play.

## The video

`out/game-video.mp4` (not committed — rendered, not stored) is a ~38 s, 1920x1080 H.264 clip:

1. the one-line prompt, on screen;
2. the agent working, as terminal cards holding real command lines and real output from the session;
3. the game running, stitched from deterministic single-frame screenshots of one seeded run;
4. make.fun's referral end card, with the referral code typed into its field.

Every game frame is `game/index.html?t=<ms>&demo=1`: the same seed, the same fixed 60 Hz timestep
and a scripted pilot, so the same `t` always produces the same pixels. `tools/capture.mjs` captures
those stills with headless Chrome over the DevTools protocol, and checks that the same `t` captured
twice is byte-identical.

## Run it

```sh
# play
open game/index.html            # or: xdg-open game/index.html

# capture the frames (needs google-chrome; writes ../out/frames)
node tools/capture.mjs

# render the video (needs ffmpeg with libvpx-vp9 and drawtext, and the press kit's end card)
tools/render.sh
```

`tools/worklog.json` holds the command lines and output the work cards show — real lines from the
session that built this, not mock-ups.

## main.ts

`node main.ts` copies `POST.json` from the repository root to `$MAKEFUN_OUTPUT_DIR` (default
`./out`), creating the directory if needed, and prints the post's address. It refuses to copy while
`POST.json` still holds the placeholder address.

```sh
MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
