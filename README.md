# best-maze-game-20261212-1200

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Erica-Chan/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Erica-Chan/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Tideglass Maze** — a tidal maze where the route rewrites itself. You are the lantern keeper of a reef maze: collect **3 sun keys** to unlock the **EXIT beacon**, while cyan **A-gates** and coral **B-gates** flip open and shut with the tide every few seconds — dash through a closing gate or reroute the long way. Your **reef map fills in as you explore**, every run is **timed and every step counted**, and wandering crabs pinch away hearts and seconds. Deeper levels grow bigger reefs, more crabs and a faster tide.

Controls: WASD / arrow keys to walk, click any corridor cell to plot a route there (the tide may shut it mid-walk), P pause, R restart, M mute, N next level. Mouse and keyboard both play the whole game; it runs offline from static files with no network requests.

## Run it

```sh
node serve.ts
```
(then open http://localhost:8080 — add `?seed=42` to share a maze)

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=96p1ekwa&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
