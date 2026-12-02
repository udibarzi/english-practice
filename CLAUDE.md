# Word Monsters (מפלצות המילים)

A fun game version of the English practice in the `tirgul` repo, for the same family: two girls (grades 5 and 8) and a parent. Live at https://udibarzi.github.io/english-practice/ (GitHub Pages, branch main).

## Rules of the house
- Vanilla static site, no build step. Old iPads: no `??`, no `?.` in `js/` (a test checks it).
- Hebrew RTL UI. English only inside `dir="ltr"` via `en()` / `esc()`. No Hebrew inside parentheses.
- UI text is gender-neutral; content uses `heM` for boys (`WM.localize`).
- Every localStorage access is guarded. Tracking must never break the game.
- No sheet URL or keys in the repo. Store only a first name.

## Look
"Sticker" style: paper background, ink outlines (2.5px `--ink`), hard shadows, flat colour, Fredoka font (self-hosted in `fonts/`, OFL).
No emoji in the UI — use the drawn icons in `I` (game.js). Emoji only come from content (stage and scene icons). No gradients, glass or glow.
The world's colour comes from `--hue`.

## Files
- `js/engine.js` — pure rules (questions, battle, stats, rewards). Tested in `tests/engine.test.js`.
- `js/game.js` — all screens. `js/monsters.js` — SVG monsters from a seed. `js/sfx.js` — sounds and recordings.
- `js/tracker.js` — copied from tirgul `app/tracker.js`, unchanged. Both sites share one origin, so the
  learners, the sheet setup and the outbox are shared: game minutes count toward the weekly goal.
  A stage reports under its tirgul topic id; answers use kind `game-<kind>`.
- `data/content.json`, `audio/en/` — built by `node tools/build_content.js ../tirgul`. Never edit by hand; add content in tirgul and rebuild.
- Game data per player: `wm_player__<name>`; players list `wm_players`. Never write tirgul's keys.

## Scenes, speaking, daily mission
- Scenes are written by hand in `tools/scenes_src.js` → `node tools/scenes_src.js` → `data/scenes.json`; then record with
  `~/.cache/explain-skill/venv/bin/python -I tools/build_scene_audio.py` (Kokoro; `audio/scenes/<voice>-<slug>.mp3`, the player's lines as `f-` and `m-`).
  The player is always speaker B. Each B line needs two `wrong` replies: what a Hebrew speaker might say by mistake.
- Speaking: `Mic` in `js/sfx.js` wraps the browser recogniser; `WM.speechMatch` judges. Any device failure falls back to say-then-self-check. The real microphone was never tested on a phone by Claude — only with a fake recogniser in `tests/e2e.js`.
- Spaced repetition: `recordStat` keeps `box` and `due`; the review tab holds missed and due items (`escapedStage(content, stats, now)`).
- Daily mission: `WM.dailyPlan` / `WM.markDaily`; state in `player.daily`.
- Goal the owner gave (2026-12-01): get the family to come back daily, and to speak and understand everyday English better. Measure: days played per week in the parent report. Not built yet: a family league (needs a `Code.gs` change in tirgul that the parent must republish).

## After changing js or css
Bump `?v=` in `index.html`. Run `node --test 'tests/*.test.js'` and the e2e (`tests/e2e.js`).

## Arcade (play time)

Added 2026-12-02 at the parent's request: practice pays for real games.
- Two currencies. **Play time** (`player.play`, seconds) is earned only by English: `WM.PLAY` in `engine.js` (6 s per right answer, +20 s for a win, blitz 3 s per answer, daily chest 2 min, cap 20 min, new players start with 90 s). **Coins** buy power-ups, wardrobe items and revives. The games never give coins.
- `arcade.html` + `js/arcade.js` (shell: bank, 3D lobby, wardrobe, HUD, pause, game over, revive, input) + one file per game registering in `window.ArcadeGames`: `arcade-run.js` (three-lane runner), `arcade-hop.js` (bounce from pad to pad, drag to steer). Three.js r149 is vendored in `vendor/three.min.js` (MIT; this build has no `??`/`?.`).
- The clock runs only while a run is really running (not paused, not on the game-over sheet). At 0 the current run may finish ("סיבוב אחרון", at most `PLAY.overtime` seconds); no new run starts without practice.
- Word gates: both games sometimes show a Hebrew word and three English options (`WM.wordGate`, words of the player's world). The right one adds `PLAY.gate` seconds; a wrong one costs nothing.
- A game is `create(ctx)` → `{update(dt), score(), revive(), swipe(dir)?, drag(dx)?, tap()?, bot(), resize(aspect)?, sun}`. `bot()` plays by itself; the browser test uses it to play minutes of game time.
- Wardrobe: `WM.WARDROBE` (skins, hats, trails), `WM.wear`. Pictures of the items are rendered once from the real model.
- Arcade time is tracked under topic `menu`, so it never counts toward the practice goal.
- Tests: `tests/arcade.test.js`, and `NODE_PATH=<playwright dir> node tests/arcade.e2e.js` (needs WebGL; uses SwiftShader flags).
- Both games are original designs in a known genre. Do not copy a specific existing game's name, characters, art or levels.

### Arcade, second round (2026-12-02)

- **Exchange rate.** `WM.setRate(n)`: about `n` minutes of practice pay one minute of play. Default 8, which is the parent's request: 15 minutes of practice ≈ 2 minutes of play. The parent changes it per device by opening `index.html#rate=N` once (stored in `wm_rate`, 2–20). A test checks the 15-minute sum. The numbers in the first arcade section above (6 s per answer and so on) are the old rate.
- **Upgrades.** `WM.UPGRADES` / `WM.buyUpgrade`, kept in `player.arcade.up`. They change how a game plays; a game reads them with `ctx.has(id)`. Tapping a game card opens a sheet with "play" and that game's upgrades. The wardrobe stays cosmetic.
- **Four games now.** `arcade-jump.js`: side-scrolling platform game on a column grid, on-screen buttons (`def.pad`, the shell calls `game.key(name, down)`), upgrades: double jump, giant button, gates to a 3D rainbow bridge where the camera swings behind the character. `arcade-food.js`: build the dish on an English order ticket; pick the ingredient by reading the word, then drop it on the stack. It is the "realistic" one: PMREM environment map, ACES tone mapping, detailed ingredient models. No bacon and no cheese on the burger, on purpose.
- **Colours.** `THREE.ColorManagement.legacyMode = false` is set in `arcade.js`, so hex colours look on screen as written. Without it everything is pale.
- The shell resets tone mapping when a game starts and when the menu opens; a game that changes renderer settings must not rely on them staying.

### Arcade, third round (2026-12-02)

- **WebGL start.** A parent's Android phone showed "cannot show 3D". `initGL` in `arcade.js` now tries four ways (best picture → no antialias → WebGL 1 asked for by hand → WebGL 1 without a see-through canvas), each on a fresh canvas. If all fail, the menu shows what to try, a retry button, and one small technical line (`A.glWhy`, browser, Android version) the parent can send back. The cause on that phone was not confirmed. `tests/arcade.e2e.js` fakes the three failure kinds.
- **Jump Land was reworked** after "so-so": three hearts instead of one-hit death (a pit costs a heart and puts you back on the last safe ground), levels with a rainbow finish gate and a new look per level, more enemies (jumping slime, bat), moving and crumbling clouds, speed arrows, power-ups in gift boxes (bubble shield, star magnet, heart), a points multiplier for bouncing on several enemies without landing, squash and stretch. It plays best with the phone turned sideways; the game sheet says so.
- **Pit bug (fixed).** In Jump Land a pit column (`h = 0`) counted as solid below zero, so a fall ended on an invisible floor with no way out. `solid()` now treats `h = 0` as empty all the way down. The e2e test walks into a pit on purpose. `game.peek()` shows what is around the player; `soak` runs of the bot (no stall longer than a few seconds over 200 game seconds) are how impassable spots were ruled out.

### Arcade, fourth round (2026-12-02): Jump Land becomes an adventure
The user asked for "more worlds, more graphics, going up and down, more than the basic jump, addictive".
- **Worlds.** `WORLDS` in `js/arcade-jump.js`: 8 worlds × 3 levels (`PER`); the third level ends with a boss room (`arena()`), whose door opens when the boss is beaten. After world 8 the levels go round again, harder. Each world has colours, far shapes, floating dust, a chunk `table` and one rule: jelly domes (`bouncy`), caves with a roof that go down, ice (slippery, goes up), sea (`water`: tap jump to swim), lava pits with fireballs, clouds (winds, vines, cannons), space (`grav: 0.6`).
- **A level is the same every time**: `beginLevel()` seeds `lr` from the level number, and all layout choices use `lr` (looks use `rnd`). Keep it so; the three big diamonds per level (`secret()`) only make sense in a level that can be learned.
- **Progress** is in `player.arcade.jump = { lvl, gems: { level: 3-bit mask } }` (cleaned in `engine.js`). The shell gives a game `ctx.mem` (= `player.arcade[id]`), `ctx.opt` (what the sheet chose) and `ctx.save()`. A game may export `pick(player)` → the sheet shows world chips; `padDown: true` adds the down button.
- **Moves**: wall kick (two walls, 3 apart; one wall alone cannot be climbed, by design: `P.lock = 0.28`), slam (`down` in the air; breaks `cracks` tiles, sweeps enemies), vines (hold jump), lifts (`ride` with `ay`), winds (`drafts`), cannons, glide (upgrade `jump_glide`).
- **Columns**: `pit` is a flag now (heights can be negative; levels really go up and down), `roof`, `wall` (boss door), `kill` (the height under which a fall counts). Crumbled clouds grow back after 2 s, so a missed bridge can be tried again.
- **Checking levels**: the bot (`game.bot()`) knows every move; `hints` tell it where a chimney or a lift is. A soak of all 24 levels, with and without upgrades, must end each level with no stall. `game.warp(x)` and `game.peek()` are for tests. Not checked by the bot: reaching the big diamonds (one vault was stepped through by script).
- **Parent's test link**: `arcade.html#time=10` adds 10 minutes of play (up to the cap of 10) to the current player; `arcade.html#time=10&worlds` also opens all eight worlds of Jump Land. Read in `boot()` of `js/arcade.js`, then removed from the address bar.

### Arcade, fifth round (2026-12-02): Jump Land, things that work together
The user found round four "too simplistic and boring" and pasted a long spec of why Super Mario is fun. Its core point: few mechanics, many interactions. Built from it, as original designs (no names, characters or art of that game):
- **Roller** (`kind: 'roller'`): jump on it and it curls up; touch the ball and it rolls (`ballStep`), knocks enemies over with rising points, goes through bricks, opens a box in its way, bounces off walls and can hit you on the way back.
- **Bricks** (`c.bricks`): broken from below, by a slam, by a rolling ball, by the giant. **Magic button** (`switches`, `swT`): for 8 s all bricks near it are stars; they never come back on top of the player.
- **Boxes** hold more: many stars (`multi`: keep hitting), a spark flower, a heart that runs away, a vine up to a road of clouds (`sky`), the egg of the hopper. Some boxes are invisible (`inv`) with a lone star under them as the clue. Items now drop to the ground: before this round an item stayed on top of its box, out of reach without the double jump.
- **Spark flower** (`P.power = 'fire'`): an orange button throws bouncing sparks (`shots`). A hit takes the power, not a heart. **Hopper** (`P.pet`, from the first box of each level): flutters in the air, gulps small enemies, takes one hit and runs off; catch it to ride again.
- **Burrows**: stand on one and press down → a room of stars, built far away on the same row of columns (index 60000+). `AX` is the player's place in the main land while inside; use `AX`, not `P.x`, for anything that removes far objects.
- **Crusher**: a sleeping stone that falls when you walk under it.
- **No game over**: out of hearts → back to the last flag (level start or the mid-level checkpoint) with full hearts. Play time is the only cost. `ctx.over()` is no longer called by this game.
- **Goal pole** with stairs: the higher you touch it, the bigger the prize. **Triple jump**: three quick jumps on level ground. A small tune per world (`music`), faster in a boss fight.
- A box may be at height 0: test `opt.box !== undefined`, never `if (opt.box)`.
- Not built from the spec: slopes, carrying objects, doors/keys, alternate exits, a world map with paths, multiplayer, more than one power-up kind.
