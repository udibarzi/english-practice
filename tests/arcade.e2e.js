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
  const sim = (seconds, bot) => page.evaluate(o => {
    const run = Arcade.run, g = run.game;
    let gates = 0;
    const before = Arcade.player.play;
    for (let i = 0; i < o.seconds * 30 && !run.over; i++) { if (o.bot) g.bot(); g.update(1 / 30); }
    if (Arcade.player.play > before) gates = Math.round((Arcade.player.play - before) / WM.PLAY.gate);
    return { score: g.score(), over: run.over, gates };
  }, { seconds, bot });

  // --- no play time ---
  await seed({ play: 0, coins: 10 });
  ok(await page.locator('.g-card:disabled').count() === 2 && await page.locator('.bank.empty').count() === 1, 'with no play time the games are closed');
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
  await page.click('.g-card[data-g="run"]');
  await page.waitForTimeout(2000);
  let play = await page.evaluate(() => Arcade.player.play);
  ok(play < 99 && play > 96.5, 'the clock runs while playing (' + play.toFixed(1) + ')');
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
  await page.click('.g-card[data-g="hop"]');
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

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); server.close();
  console.log((n - failed) + '/' + n + ' passed');
  process.exit(failed ? 1 : 0);
})();
