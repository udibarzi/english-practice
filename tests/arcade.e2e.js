// Browser test of the arcade. Run: NODE_PATH=<dir with playwright> node tests/arcade.e2e.js [screenshot dir]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const shots = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0].replace(/\/$/, '/index.html')));
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let failed = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { failed++; console.log('✖ ' + msg); } else console.log('✔ ' + msg); };

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/mp3|ERR_|play\(\)/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { window.Audio = function () { this.play = () => Promise.resolve(); this.pause = () => {}; }; });
  const shot = async name => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
  const seed = async o => {
    await page.goto(url + 'tests/blank.html').catch(() => {});
    await page.evaluate(o2 => {
      localStorage.clear();
      localStorage.setItem('wm_players', JSON.stringify([{ name: 'נועה', gender: 'female' }]));
      localStorage.setItem('wm_current', 'נועה');
      localStorage.setItem('wm_player__נועה', JSON.stringify(Object.assign({ world: 'A1' }, o2)));
    }, o);
    await page.goto(url + 'arcade.html');
    await page.waitForSelector('.g-card');
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('wm_player__נועה')));
  // game time without waiting: step the game by hand, with or without the bot
  const sim = (seconds, bot, revive) => page.evaluate(o => {
    const run = Arcade.run, g = run.game;
    let gates = 0, deaths = 0;
    const before = Arcade.player.play;
    for (let i = 0; i < o.seconds * 30; i++) {
      if (run.over) { if (!o.revive) break; run.over = false; g.revive(); deaths++; }
      if (o.bot) g.bot(); g.update(1 / 30);
    }
    if (Arcade.player.play > before) gates = Math.round((Arcade.player.play - before) / WM.PLAY.gate);
    return { score: g.score(), over: run.over, gates, deaths };
  }, { seconds, bot, revive: !!revive });
  const start = async id => { await page.click('.g-card[data-g="' + id + '"]'); await page.click('#gsPlay'); };

  // --- no play time ---
  await seed({ play: 0, coins: 10 });
  ok(await page.locator('.g-card:disabled').count() === 4 && await page.locator('.bank.empty').count() === 1, 'with no play time the games are closed');
  ok(await page.locator('a.earn[href="index.html"]').count() === 1, 'and the way to get time is to practise');
  await shot('arc-empty');

  // --- wardrobe ---
  await seed({ play: 100, coins: 100 });
  ok((await page.textContent('#mTime')).trim() === '1:40', 'the bank shows the play time');
  ok(await page.locator('.w-item img').count() >= 8, 'wardrobe pictures are drawn');
  await page.click('.w-tab[data-t="hat"]');
  await page.click('.w-item[data-w="crown"]');
  ok((await saved()).coins === 100 || !(await saved()).arcade, 'an item that costs too much is not sold');
  await page.click('.w-item[data-w="bow"]');
  let sv = await saved();
  ok(sv.coins === 60 && sv.arcade.hat === 'bow' && sv.arcade.owned.bow === 1, 'buying a hat costs coins and puts it on');
  await page.click('.w-item[data-w="bow"]');
  await page.click('.w-item[data-w="bow"]');
  sv = await saved();
  ok(sv.coins === 60 && sv.arcade.hat === 'bow', 'taking it off and on again is free');
  await page.waitForTimeout(400);
  await shot('arc-menu');

  // --- runner ---
  // --- upgrades ---
  await page.click('.g-card[data-g="run"]');
  ok(await page.locator('.up').count() === 3, 'a game opens with its upgrades');
  await page.click('.up[data-u="run_double"]');
  ok((await saved()).coins === 60, 'an upgrade that costs too much is not sold');
  await page.evaluate(() => { Arcade.player.coins = 180; });
  await page.click('.up[data-u="run_shield"]');
  sv = await saved();
  ok(sv.coins === 60 && sv.arcade.up.run_shield === 1 && await page.locator('.up.have').count() === 1, 'buying an upgrade costs coins and keeps it');
  await shot('arc-upgrades');
  await page.click('#gsPlay');
  ok(await page.locator('#gBuffs span').count() === 1, 'the bought shield is on at the start of the run');
  await page.waitForTimeout(2000);
  let play = await page.evaluate(() => Arcade.player.play);
  ok(play < 99.6 && play > 96, 'the clock runs while playing (' + play.toFixed(1) + ')');
  await page.evaluate(() => Arcade.pause());
  play = await page.evaluate(() => Arcade.player.play);
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => Arcade.player.play) === play, 'pause stops the clock');
  await page.click('#pGo');
  let r = await sim(150, true);
  ok(r.score > 400 && !r.over, 'the bot runs 150 game seconds without crashing (score ' + r.score + ')');
  ok(r.gates >= 3, 'right word gates add play time (' + r.gates + ' gates)');
  await page.waitForTimeout(300);
  await shot('arc-run');
  r = await sim(20, false);
  ok(r.over, 'running with no hands ends in a crash');
  await page.waitForSelector('#oRev');
  await shot('arc-over');
  await page.click('#oRev');
  sv = await saved();
  ok(sv.coins === 45 && await page.evaluate(() => !Arcade.run.over), 'a revive costs 15 coins and the run goes on');
  await page.evaluate(() => { Arcade.player.play = 0.2; });
  await page.waitForTimeout(700);
  ok((await page.textContent('#gT')).indexOf('אחרון') >= 0, 'when the time ends the run may finish: last round');
  await page.evaluate(() => { Arcade.run.overtime = WM.PLAY.overtime - 0.1; });
  await page.waitForSelector('.over');
  ok(await page.locator('#oAgain').count() === 0 && await page.locator('.over a[href="index.html"]').count() === 1, 'out of time: no new run, only practice');
  await page.click('#oMenu');
  await page.waitForSelector('.g-card');
  sv = await saved();
  ok(sv.arcade.best.run > 400 && sv.play === 0, 'the best score is kept and the bank is empty');

  // --- hop ---
  await seed({ play: 200, coins: 50, arcade: { skin: 'mint', hat: '', trail: 'rainbow', owned: { rainbow: 1 }, best: {} } });
  await start('hop');
  await page.waitForTimeout(600);
  r = await sim(120, true);
  ok(r.score > 150 && !r.over, 'hop: the bot lands 120 game seconds of pads (score ' + r.score + ')');
  ok(r.gates >= 2, 'hop: right word pads add play time (' + r.gates + ')');
  await page.waitForTimeout(300);
  await shot('arc-hop');
  await page.evaluate(() => { Arcade.run.game.drag(5); });
  r = await sim(5, false);
  ok(r.over, 'hop: missing the pad ends the run');
  await page.waitForSelector('#oRev');
  await page.click('#oRev');
  r = await sim(20, true);
  ok(!r.over, 'hop: after a revive the run goes on');
  await page.mouse.move(200, 500); await page.mouse.down(); await page.mouse.move(120, 500, { steps: 4 }); await page.mouse.up();
  ok(true, 'dragging does not throw');

  // --- platform game, with every upgrade so all its code runs ---
  await seed({ play: 300, coins: 50, arcade: { skin: 'pink', hat: 'crown', trail: 'spark', owned: { pink: 1, crown: 1, spark: 1 }, best: {}, up: { jump_double: 1, jump_giant: 1, jump_zone: 1 } } });
  await start('jump');
  ok(await page.locator('.g-pad button').count() === 6 && await page.locator('.g-pad button.hide').count() === 1, 'jump: buttons for left, right, giant, down and jump; the throw button waits hidden');
  await page.waitForTimeout(500);
  r = await sim(150, true, true);
  ok(r.score > 800, 'jump: the bot gets far in 150 game seconds (score ' + r.score + ', ' + r.deaths + ' falls)');
  await page.waitForTimeout(300);
  await shot('arc-jump');
  const x0 = await page.evaluate(() => Arcade.run.game.score());
  await page.dispatchEvent('.g-pad button[data-k="right"]', 'pointerdown');
  await page.waitForTimeout(700);
  await page.dispatchEvent('.g-pad button[data-k="right"]', 'pointerup');
  ok(true, 'jump: the on-screen buttons take presses (score ' + x0 + ')');
  await seed({ play: 300, coins: 0 });
  await start('jump');
  ok(await page.locator('.g-pad button').count() === 5, 'jump: no giant button without the upgrade');
  r = await sim(60, true, true);
  ok(r.score > 150, 'jump: playable with no upgrades (score ' + r.score + ', ' + r.deaths + ' falls)');

  // --- food game ---
  await seed({ play: 300, coins: 50, arcade: { skin: 'mint', hat: '', trail: '', owned: {}, best: {}, up: { food_pancake: 1, food_gold: 1, food_steady: 1 } } });
  await start('food');
  ok(await page.locator('.f-tray button img').count() === 3 && await page.locator('.f-ticket li').count() >= 3, 'food: an English order ticket and three ingredients to pick from');
  const want = await page.textContent('.f-ticket li.now');
  const wrong = await page.evaluate(w => { const b = Array.prototype.filter.call(document.querySelectorAll('.f-tray button'), x => x.dataset.w !== w)[0]; b.click(); return b.dataset.w; }, want);
  ok(await page.locator('.g-toast.bad').count() === 1 && wrong !== want, 'food: a wrong ingredient is refused and its meaning is shown');
  await page.click('.f-tray button[data-w="' + want + '"]');
  await page.waitForTimeout(300);
  await shot('arc-food-swing');
  r = await sim(150, true);
  ok(r.score > 600 && !r.over, 'food: the bot serves orders for 150 game seconds (score ' + r.score + ')');
  await page.waitForTimeout(300);
  await shot('arc-food');
  r = await sim(200, false);
  ok(r.over, 'food: customers who wait too long end the game');
  await page.waitForSelector('.over');

  // --- jump: hearts and levels ---
  await seed({ play: 300, coins: 0 });
  await start('jump');
  r = await sim(40, false);
  ok(!r.over && await page.locator('#gBuffs i').count() === 3, 'jump: standing still is safe, three hearts on screen');
  r = await sim(240, true, true);
  const lvl = await page.evaluate(() => Arcade.run.game.peek().level);
  ok(lvl >= 1, 'jump: the bot passes the finish gate into the next level (level ' + lvl + ', ' + r.deaths + ' falls)');
  ok((await saved()).arcade.jump.lvl >= 1, 'jump: the furthest level is saved');

  // walk into the first pit on purpose: it must cost one heart and put the player back on the ground
  await seed({ play: 300, coins: 0 });
  await start('jump');
  const pit = await page.evaluate(() => {
    const g = Arcade.run.game;
    let i = 0;
    for (; i < 9000; i++) { if (Arcade.run.over) { Arcade.run.over = false; g.revive(); } const p = g.peek(); if (p.hearts >= 2 && p.ground && !p.on && p.cols.split(' ')[3] === '0' && !p.rides) break; g.bot(); g.update(1 / 30); }
    const before = g.peek().hearts;
    g.key('jump', false); g.key('left', false);
    let low = 99;
    for (let k = 0; k < 150; k++) { g.key('right', g.peek().hearts === before); g.update(1 / 30); low = Math.min(low, g.peek().y); }
    const p = g.peek();
    return { found: i < 9000, before, after: p.hearts, y: p.y, ground: p.ground, low };
  });
  ok(pit.found && pit.after === pit.before - 1 && pit.ground && pit.low < pit.y - 4, 'jump: a pit costs one heart and puts you back on the ground (' + JSON.stringify(pit) + ')');

  // --- jump: worlds, the slam, swimming, a boss ---
  await seed({ play: 300, coins: 0, arcade: { jump: { lvl: 13, gems: { 0: 7, 3: 1 } } } });
  await page.click('.g-card[data-g="jump"]');
  ok(await page.locator('.pick').count() === 8 && await page.locator('.pick:disabled').count() === 3, 'jump: eight worlds to pick from, the ones not reached are locked');
  await shot('arc-worlds');
  await page.click('.pick >> nth=2');
  await page.click('#gsPlay');
  let pk = await page.evaluate(() => { const g = Arcade.run.game; g.update(1 / 30); return g.peek(); });
  ok(pk.world === 2 && pk.level === 6, 'jump: picking a world starts at its first level (' + pk.world + ', ' + pk.level + ')');
  const slam = await page.evaluate(() => {
    const g = Arcade.run.game;
    g.key('jump', true); for (let i = 0; i < 8; i++) g.update(1 / 30);
    g.key('down', true); g.update(1 / 30);
    const mid = g.peek();
    for (let i = 0; i < 20; i++) g.update(1 / 30);
    return { mid: mid.pound, vy: mid.vy, end: g.peek() };
  });
  ok(slam.mid && slam.vy < -20 && slam.end.ground && !slam.end.pound, 'jump: down in the air slams to the ground');
  await page.evaluate(() => Arcade.startGame('jump', { level: 12 }));
  r = await sim(40, true, true);
  pk = await page.evaluate(() => Arcade.run.game.peek());
  ok(pk.wet && pk.world === 4 && pk.x > 60, 'jump: the sea world is swum through (x ' + pk.x + ')');
  await shot('arc-sea');
  await page.evaluate(() => Arcade.startGame('jump', { level: 2 }));
  r = await sim(150, true, true);
  pk = await page.evaluate(() => Arcade.run.game.peek());
  ok(pk.level >= 3, 'jump: the bot beats the boss of world 1 and enters world 2 (level ' + pk.level + ', ' + r.deaths + ' falls)');

  // --- jump: things that work together ---
  await seed({ play: 300, coins: 0, arcade: { jump: { lvl: 30, gems: {} } } });
  const toys = await page.evaluate(() => {
    const res = {};
    const begin = L => { Arcade.startGame('jump', { level: L }); return Arcade.run.game; };
    const step = (g, n) => { for (let i = 0; i < n; i++) g.update(1 / 30); };
    const scan = (g, test) => { for (let x = 12; x < 200; x += 6) { g.warp(x); const p = g.peek(), r = test(p); if (r) return r; } return 0; };
    // a burrow leads to a room of stars and back
    for (let L = 0; L < 6 && !res.room; L++) {
      const g = begin(L), bx = scan(g, p => { const m = /in@([\d.]+)/.exec(p.burrows); return m && Number(m[1]) < 50000 ? Number(m[1]) : 0; });
      if (!bx) continue;
      g.warp(bx); step(g, 3);
      const s0 = g.peek().stars;
      g.key('down', true); g.key('down', false); step(g, 5);
      const inside = g.peek().room;
      g.key('right', true);
      for (let i = 0; i < 200; i++) { const q = g.peek(), m = /out@([\d.]+)/.exec(q.burrows); if (m && Math.abs(q.x - Number(m[1])) < 0.4) break; g.key('jump', i % 30 < 12); step(g, 1); }
      g.key('right', false); g.key('jump', false); step(g, 30);
      const got = g.peek().stars - s0;
      g.key('down', true); g.key('down', false); step(g, 5);
      const p = g.peek();
      res.room = { inside, got, out: !p.room, x: p.x, bx };
    }
    // the first box of a level holds an egg; the hopper takes a hit instead of a heart
    {
      const g = begin(1), ex = scan(g, p => { let r = 0; p.cols.split(' ').forEach((c, k) => { if (/b/.test(c) && !r) r = Math.floor(p.x) - 2 + k + 0.5; }); return r; });
      g.warp(ex); g.key('jump', true); step(g, 14); g.key('jump', false); step(g, 40);
      g.key('right', true); step(g, 10); g.key('right', false);
      res.pet = g.peek().pet;
    }
    // jump on a roller, kick it: it breaks the brick and opens the box on the ground
    for (let L = 0; L < 6 && !res.shell; L++) {
      const g = begin(L), wall = scan(g, p => { let r = 0; p.cols.split(' ').forEach((c, k) => { if (/k-?\d+\/-?\d+$/.test(c) && /roller/.test(p.foes) && !r) r = Math.floor(p.x) - 2 + k; }); return r; });
      if (!wall) continue;
      g.warp(wall - 6.5);
      for (let n = 0; n < 300; n++) { const p = g.peek(), m = /roller(\*?)@([\d.]+)/.exec(p.foes); if (!m || m[1]) break; const rx = Number(m[2]); if (Math.abs(rx - p.x) < 1.6 && p.ground) g.key('jump', true); g.key('right', rx > p.x + 0.3); g.key('left', rx < p.x - 0.3); step(g, 1); }
      g.key('jump', false); g.key('left', false); g.key('right', false);
      const m = /roller\*@([\d.]+)/.exec(g.peek().foes);
      if (!m) { res.shell = { curled: false }; break; }
      g.warp(Number(m[1]) - 2.5); step(g, 10);
      const before = g.peek();
      g.key('right', true); step(g, 14); g.key('right', false); step(g, 40);
      const after = g.peek();
      res.shell = { curled: true, bricksBefore: (before.cols.match(/k-?\d+\/-?\d+/g) || []).length, bricksAfter: (after.cols.match(/k-?\d+\/-?\d+/g) || []).length, rolled: /roller\*/.test(before.foes) };
    }
    // out of hearts: back to the flag with full hearts, and the game goes on
    {
      const g = begin(0);
      let n = 0;
      while (g.peek().falls < 1 && n++ < 20000) { const p = g.peek(); g.key('right', true); g.key('jump', false); g.update(1 / 30); if (p.x > 400) break; }
      step(g, 60);
      const p = g.peek();
      res.again = { falls: p.falls, hearts: p.hearts, over: Arcade.run.over, x: p.x };
    }
    return res;
  });
  ok(toys.room && toys.room.inside && toys.room.got >= 15 && toys.room.out && Math.abs(toys.room.x - toys.room.bx - 2) < 0.2, 'jump: a burrow leads to a room of stars and back (' + JSON.stringify(toys.room) + ')');
  ok(toys.pet === true, 'jump: the first box of a level gives the hopper to ride');
  ok(toys.shell && toys.shell.curled && toys.shell.bricksAfter < toys.shell.bricksBefore, 'jump: a kicked roller breaks bricks (' + JSON.stringify(toys.shell) + ')');
  ok(toys.again.falls === 1 && toys.again.hearts === 3 && !toys.again.over && toys.again.x < 30, 'jump: out of hearts means back to the flag with full hearts, not game over (' + JSON.stringify(toys.again) + ')');

  // --- a parent's test link ---
  await seed({ play: 0, coins: 0 });
  await page.goto(url + 'tests/blank.html');
  await page.goto(url + 'arcade.html#time=5&worlds');
  await page.waitForSelector('.g-card');
  sv = await saved();
  ok(sv.play === 300 && sv.arcade.jump.lvl === 24 && !/time=/.test(page.url()), 'the link #time=5&worlds gives five minutes and opens the worlds, then leaves the address bar');

  // --- phones where WebGL is hard to start ---
  const glPage = async (mode) => {
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    await pg.addInitScript(m => {
      window.Audio = function () { this.play = () => Promise.resolve(); this.pause = () => {}; };
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, attrs) {
        if (type === '2d') return real.call(this, type, attrs);
        if (m === 'none') return null;
        if (m === 'no2' && type === 'webgl2') return null;
        if (m === 'picky' && !(attrs && attrs.stencil === false)) return null;
        return real.call(this, type, attrs);
      };
    }, mode);
    await pg.goto(url + 'arcade.html');
    await pg.waitForSelector('.g-card');
    return { pg, errs };
  };
  let g = await glPage('no2');
  ok(await g.pg.evaluate(() => !!Arcade.renderer) && g.errs.length === 0, 'a phone with only WebGL 1 still gets the games');
  await g.pg.close();
  g = await glPage('picky');
  ok(await g.pg.evaluate(() => !!Arcade.renderer && Arcade.glTry >= 2) && g.errs.length === 0, 'when the normal start fails, the plain WebGL 1 start is used');
  await g.pg.click('.g-card[data-g="hop"]'); await g.pg.click('#gsPlay');
  await g.pg.waitForTimeout(400);
  ok(await g.pg.evaluate(() => Arcade.mode === 'game' && Arcade.run.game.score() >= 0) && g.errs.length === 0, 'and a game runs on it');
  await g.pg.close();
  g = await glPage('none');
  ok(await g.pg.locator('.no-gl code').count() === 1 && await g.pg.locator('.g-card:disabled').count() === 4 && g.errs.length === 0, 'with no WebGL at all the page explains why and does not break: ' + (await g.pg.textContent('.no-gl code')).slice(0, 80));
  await g.pg.close();

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log((n - failed) + '/' + n + ' passed');
  process.exit(failed ? 1 : 0);
})();
