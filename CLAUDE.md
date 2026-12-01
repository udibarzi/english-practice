# Word Monsters (מפלצות המילים)

A fun game version of the English practice in the `tirgul` repo, for the same family: two girls (grades 5 and 8) and a parent. Live at https://udibarzi.github.io/english-practice/ (GitHub Pages, branch main).

## Rules of the house
- Vanilla static site, no build step. Old iPads: no `??`, no `?.` in `js/` (a test checks it).
- Hebrew RTL UI. English only inside `dir="ltr"` via `en()` / `esc()`. No Hebrew inside parentheses.
- UI text is gender-neutral; content uses `heM` for boys (`WM.localize`).
- Every localStorage access is guarded. Tracking must never break the game.
- No sheet URL or keys in the repo. Store only a first name.

## Files
- `js/engine.js` — pure rules (questions, battle, stats, rewards). Tested in `tests/engine.test.js`.
- `js/game.js` — all screens. `js/monsters.js` — SVG monsters from a seed. `js/sfx.js` — sounds and recordings.
- `js/tracker.js` — copied from tirgul `app/tracker.js`, unchanged. Both sites share one origin, so the
  learners, the sheet setup and the outbox are shared: game minutes count toward the weekly goal.
  A stage reports under its tirgul topic id; answers use kind `game-<kind>`.
- `data/content.json`, `audio/en/` — built by `node tools/build_content.js ../tirgul`. Never edit by hand; add content in tirgul and rebuild.
- Game data per player: `wm_player__<name>`; players list `wm_players`. Never write tirgul's keys.

## After changing js or css
Bump `?v=` in `index.html`. Run `node --test 'tests/*.test.js'` and the e2e (`tests/e2e.js`).
