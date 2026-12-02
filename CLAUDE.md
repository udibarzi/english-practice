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
