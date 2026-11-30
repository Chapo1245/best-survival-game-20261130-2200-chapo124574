# EMBERFALL — Survive the Ashen Wilds

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Chapo1245/best-survival-game-20261130-2200-chapo124574/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Chapo1245/best-survival-game-20261130-2200-chapo124574/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![Stars](https://img.shields.io/github/stars/Chapo1245/best-survival-game-20261130-2200-chapo124574?style=flat-square)](https://github.com/Chapo1245/best-survival-game-20261130-2200-chapo124574)
[![License: MIT](https://img.shields.io/github/license/Chapo1245/best-survival-game-20261130-2200-chapo124574?style=flat-square)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/Chapo1245/best-survival-game-20261130-2200-chapo124574?style=flat-square)](https://github.com/Chapo1245/best-survival-game-20261130-2200-chapo124574/commits/main)

A survival game built for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

You wake at the edge of an ashen forest with nothing but your hands. Five nights stand between you and the rescue ship. Gather wood, stone, fiber and food by day, keep the campfire burning, raise a Signal Beacon, light it — and live to see dawn after night five.

## Play it

Open `game/index.html` in a desktop browser. No install, no network, no account — the whole game is static files.

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse click / Space | Gather a node, swing at a wolf |
| 1–5 | Hotbar: axe, torch, berries, cooked meal, bandage |
| E | Use selected item / light the beacon |
| B or C | Craft menu |
| Shift | Sprint |
| P / Esc | Pause |
| M | Mute |

## The loop

**Gather** — chop trees for wood, mine rocks for stone, pick berries and moonherb, pull fiber from tall grass. Resources regrow, so the map never runs dry.

**Craft & build** — press B to open the craft menu:

- **Campfire** (6 wood, 4 stone) — warmth, light, and the only place you can cook. Wisps burn in its light.
- **Wooden Wall** (5 wood) — wolves chew through it instead of you.
- **Signal Beacon** (10 wood, 6 stone, 4 fiber) — stack it high and light it with a torch. This is the win.
- **Torch** (2 wood, 2 fiber) — carry light into the night.
- **Stone Axe** (3 wood, 2 stone) — gather wood and stone twice as fast.
- **Cooked Meal** (2 berry, 1 meat, needs a lit campfire) — +38 hunger, +6 health.
- **Roast Meat** (1 meat, needs a lit campfire) — plain but filling.
- **Bandage** (2 fiber, 1 moonherb) — +30 health when used.

**Survive** — Health, Hunger, Warmth and Stamina are always ticking. Hunger drains by day, warmth drains at night and faster in the rain; stand by a fire or light your torch to warm up. Eat berries or cooked meals before hunger hits zero.

**Threats** — grey wolves hunt by day and night, chase you down and bite, but drop raw meat when you drive them off. At night the wisps come: pale flames that drift until they see you, then close in. Firelight burns them — keep a campfire or a torch between you and the dark. Rain storms roll through, chill you, and lightning splits the sky.

**Win** — build the Signal Beacon, light it with a torch, and survive until dawn after night 5. The ship sees the smoke and comes for you.

## Day and night

Days last 85 seconds, nights 55. The world changes with the clock: wolves are bolder after dark, wisps only hunt at night, and the cold bites hardest in the rain. A pond on the map slows you and chills you — cross it only when you must.

## Screenshots

| | |
| --- | --- |
| ![Cover](screenshots/1-cover.jpg) | ![Night](screenshots/2-night.jpg) |
| ![Craft](screenshots/3-craft.jpg) | ![Rescue](screenshots/4-rescue.jpg) |

## Tech

Pure JavaScript, no libraries, no build step: a 2D canvas renderer with seeded world generation (the same seed always grows the same forest), synthesized WebAudio sound effects, and a fixed-step simulation. The screenshots in `screenshots/` are real renders of the game running in headless Chrome, played forward by an autopilot that follows the same rules a player does.

## License

MIT — see [LICENSE](LICENSE).
