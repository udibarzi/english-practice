// Browser playthrough. Run: NODE_PATH=<dir with playwright> node tests/e2e.js [screenshot dir]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const shots = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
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
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/mp3|ERR_|play\(\)/.test(m.text())) errors.push(m.text()); });
  // recordings end at once, and the fake recogniser "hears" whatever window.__say holds (null = no microphone on this device)
  await page.addInitScript(() => {
    window.Audio = function () { this.play = () => { setTimeout(() => { if (this.onended) this.onended(); }, 20); return Promise.resolve(); }; this.pause = () => {}; };
    window.__say = null;
    const SR = function () {
      this.start = () => setTimeout(() => { if (this.onresult) this.onresult({ results: [[{ transcript: window.__say }]] }); }, 30);
      this.stop = () => {}; this.abort = () => {};
    };
    Object.defineProperty(window, 'webkitSpeechRecognition', { get: () => (window.__say === null ? undefined : SR) });
    Object.defineProperty(window, 'SpeechRecognition', { get: () => undefined });
  });
  const shot = async name => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };

  // answer the current question; right=true picks the answer, false a wrong one
  const answer = async right => {
    const kind = await page.evaluate(() => { const b = WMGame.battle(); return b && !b.lock ? b.q.kind : null; });
    if (!kind) { await page.waitForTimeout(120); return null; }
    if (kind === 'pairs') {
      for (let i = 0; i < 4; i++) {
        const still = await page.evaluate(() => { const b = WMGame.battle(); return !!b && b.q.kind === 'pairs' && !b.b.done; });
        if (!still) break;
        const en = page.locator('.pair.en:not(.done)').first();
        const idx = await en.getAttribute('data-i');
        await en.click();
        await page.locator('.pair[data-s="he"][data-i="' + (right ? idx : (Number(idx) + 1) % 4) + '"]').click();
        if (!right) break;
      }
    } else if (kind === 'say') {
      await page.click('#sayShow');
      await page.click(right ? '#sayYes' : '#sayNo');
    } else if (await page.locator('.opt').count()) {
      const c = await page.evaluate(() => WMGame.battle().q.correct);
      await page.locator('.opt').nth(right ? c : (c + 1) % 3).click();
    } else {
      const ids = await page.evaluate(r => {
        const q = WMGame.battle().q, used = {}, out = [];
        const ans = r ? q.answer : q.answer.slice().reverse();
        for (const a of ans) { const t = q.tiles.filter(x => x.t === a && !used[x.id])[0]; used[t.id] = true; out.push(t.id); }
        return out;
      }, right);
      for (const id of ids) await page.locator('#pool .tile[data-id="' + id + '"]').click();
      await page.locator('#check').click();
    }
    if (!right && await page.locator('#cont').count()) await page.locator('#cont').click();
    return kind;
  };
  const playOut = async right => {
    const kinds = {};
    for (let i = 0; i < 200 && !(await page.locator('.result').count()); i++) { const k = await answer(right); if (k) kinds[k] = 1; }
    return Object.keys(kinds);
  };

  await page.goto(url);
  await page.waitForSelector('#addPlayer');
  await shot('01-players');
  await page.click('#addPlayer');
  await page.fill('#npName', 'נועה');
  await page.click('[data-g="female"]');
  await page.waitForSelector('.path .node');
  ok(await page.locator('.node[data-sid]').count() === 3, 'new player lands on a map with the world stages');
  ok(await page.locator('#bossNode.locked').count() === 1, 'boss is locked at the start');
  ok(await page.locator('.dstep').count() === 3 && await page.locator('.dstep.done').count() === 0, 'the daily mission shows three open steps');
  await shot('02-map');

  await page.locator('.node[data-sid]').first().click();
  await page.waitForSelector('.tier-btn');
  await shot('03-stage');
  await page.click('.tier-btn[data-t="1"]');
  await page.waitForSelector('#qcard .q-label');
  await shot('04-battle');
  await page.evaluate(() => { WMGame.state.player.relaxed = true; });
  const k1 = await playOut(true);
  ok(await page.locator('.result.win').count() === 1, 'answering right wins the battle (kinds: ' + k1.join(', ') + ')');
  await shot('05-win');
  ok((await page.evaluate(() => WMGame.state.player.stages['ladder-a1-01'].stars)) === 1, 'easy win gives one star');
  ok((await page.evaluate(() => WMGame.state.player.play > WM.PLAY.start + 30)) && await page.locator('.loot .play-loot').count() === 1, 'a won battle pays play time for the arcade');
  ok(await page.locator('.play-btn[href^="arcade.html"]').count() === 1 && await page.locator('.tab[data-tab="arcade"]').count() === 0, 'the result offers to go and play');
  await page.click('#next');
  await page.waitForSelector('#qcard .q-label');
  const k2 = await playOut(true);
  ok(await page.locator('.result.win').count() === 1, 'medium tier can be won (kinds: ' + k2.join(', ') + ')');
  await page.click('#next');
  await page.waitForSelector('#qcard .q-label');
  for (let i = 0; i < 40; i++) {
    const k = await page.evaluate(() => { const b = WMGame.battle(); return !b ? 'over' : b.lock ? null : b.q.kind; });
    if (k === 'over') break;
    if (k === 'build' || k === 'spell') {
      await page.locator('#pool .tile[data-id]').first().click();
      await shot('06-tiles');
      await page.locator('#slots .tile').first().click();
      break;
    }
    await answer(true);
  }
  const k3 = await playOut(true);
  ok(await page.locator('.result.win').count() === 1, 'hard tier can be won (kinds: ' + k3.join(', ') + ')');
  ok((await page.evaluate(() => WMGame.state.player.stages['ladder-a1-01'].stars)) === 3, 'hard win gives three stars');
  await page.click('#home');

  // losing
  await page.locator('.node[data-sid]').nth(1).click();
  await page.click('.tier-btn[data-t="1"]');
  await page.waitForSelector('#qcard .q-label');
  await page.evaluate(() => { const b = WMGame.battle(); if (b.q.kind === 'pairs') b.b.pairsLeft = 0; });
  let lost = 0;
  for (let i = 0; i < 12 && !(await page.locator('.result').count()); i++) {
    const kind = await page.evaluate(() => { const b = WMGame.battle(); return b && !b.lock ? b.q.kind : null; });
    if (!kind) { await page.waitForTimeout(150); continue; }
    if (kind === 'pairs' || kind === 'say') { await answer(true); continue; }
    if (await page.locator('.opt').count()) {
      const c = await page.evaluate(() => WMGame.battle().q.correct);
      await page.locator('.opt').nth((c + 1) % 3).click();
      await page.waitForSelector('#cont');
      if (!lost) await shot('07-wrong');
      lost++;
      await page.click('#cont');
    } else await answer(false);
  }
  ok(await page.locator('.result.lose').count() === 1, 'three misses lose the battle');
  ok(await page.locator('.missed .study-row').count() >= 1, 'the missed words are listed after the battle');
  await shot('08-lose');
  await page.click('#home');
  ok(await page.locator('.tab[data-tab="escaped"] .badge').count() === 1, 'missed words show as a badge on the escaped tab');

  // the timer attacks
  await page.evaluate(() => { WMGame.state.player.relaxed = false; });
  await page.locator('.node[data-sid]').nth(2).click();
  await page.click('.tier-btn[data-t="1"]');
  await page.waitForSelector('#qcard .q-label');
  await page.evaluate(() => { WMGame.battle().q.limit = 0.3; });
  await page.waitForFunction(() => WMGame.battle() && WMGame.battle().b.hearts === 2, null, { timeout: 5000 });
  ok(true, 'running out of time costs a heart');
  if (await page.locator('#cont').count()) await page.click('#cont'); else await page.waitForTimeout(1000);
  const before = await page.evaluate(() => WMGame.state.player.items.heart);
  await page.click('.power[data-p="heart"]');
  ok((await page.evaluate(() => WMGame.battle().b.hearts)) === 3 && (await page.evaluate(() => WMGame.state.player.items.heart)) === before - 1, 'the heart power-up heals and is used up');
  await page.evaluate(() => { WMGame.state.player.relaxed = true; });
  for (let i = 0; i < 30; i++) { if (await page.locator('.opt').count() && await page.evaluate(() => !WMGame.battle().lock)) break; await answer(true); }
  await page.click('.power[data-p="fifty"]');
  ok(await page.locator('.opt.gone').count() >= 2, 'the hint removes wrong options');
  await playOut(true);
  await page.click('#home');

  // boss, album, shop, blitz
  await page.evaluate(() => { const p = WMGame.state.player; p.stages['ladder-a1-02'] = { stars: 1 }; p.coins = 100; WMGame.showMap(); });
  ok(await page.locator('#bossNode:not(.locked)').count() === 1, 'boss opens once every stage has a star');
  await page.click('#bossNode');
  await page.waitForSelector('#qcard .q-label');
  await shot('09-boss');
  await playOut(true);
  ok(await page.locator('.result.win').count() === 1 && await page.evaluate(() => WMGame.state.player.bosses.A1 === true), 'the boss can be beaten');
  await page.click('#home');
  await page.click('.tab[data-tab="album"]');
  ok(Number(await page.locator('#albumGot').textContent()) === 4, 'album counts the caught monsters');
  await shot('10-album');
  await page.click('#coins');
  await page.locator('.buy').first().click();
  ok((await page.evaluate(() => WMGame.state.player.coins)) < 200 && await page.locator('.shop-row').count() === 3, 'shop sells items');
  await shot('11-shop');
  await page.click('.tab[data-tab="blitz"]');
  await page.click('#go');
  await page.waitForSelector('.blitz .opt');
  for (let i = 0; i < 5; i++) { const c = await page.evaluate(() => WMGame.blitz().q.correct); await page.locator('.opt').nth(c).click(); await page.waitForTimeout(220); }
  await shot('12-blitz');
  await page.evaluate(() => { WMGame.blitz().left = 0.2; });
  await page.waitForSelector('.result');
  ok((await page.evaluate(() => WMGame.state.player.blitz.A1)) > 0, 'blitz saves the best score');
  await page.click('#home');

  ok(await page.locator('.dstep.done').count() === 2, 'a battle and a blitz tick two steps of the daily mission');

  // scenes: listen, choose, speak
  await page.click('.tab[data-tab="scenes"]');
  ok(await page.locator('.scene-card').count() === 18, 'the scenes list shows all scenes');
  await shot('13-scenes');
  await page.locator('.scene-card').first().click();
  await page.click('.tier-btn[data-t="1"]');
  await page.waitForSelector('.act-opts .opt', { timeout: 30000 });
  ok(await page.locator('.bub').count() === 8 && await page.locator('.bub.pending').count() === 0, 'tier 1 plays the whole dialogue before the questions');
  await page.locator('.bub-body').first().click();
  ok(await page.locator('.bub-he:not(.hidden)').count() === 1, 'tapping a bubble shows its translation');
  await shot('14-scene-listen');
  for (let i = 0; i < 3; i++) {
    const c = await page.evaluate(() => { const r = WMGame.scene(); return r.sc.quiz[r.steps[r.i].k].correct; });
    await page.locator('.act-opts .opt').nth(c).click();
    await page.waitForTimeout(750);
  }
  await page.waitForSelector('.result');
  ok((await page.evaluate(() => WMGame.state.player.scenes['new-friend'].stars)) === 1, 'finishing tier 1 gives the scene a star');
  await page.waitForSelector('#okChest');
  ok((await page.evaluate(() => WMGame.state.player.daily.claimed)) === true, 'the third daily step opens the chest');
  await shot('15-chest');
  await page.click('#okChest');
  await page.click('#next');
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.act-opts .opt[lang="en"]', { timeout: 15000 });
    if (i === 0) await shot('16-scene-choose');
    const c = await page.evaluate(() => { const r = WMGame.scene(); return r.steps[r.i].correct; });
    if (i === 0) { await page.locator('.act-opts .opt').nth((c + 1) % 3).click(); ok(await page.locator('.act-opts .opt.wrong').count() === 1, 'a wrong reply is marked and I can try again'); }
    await page.locator('.act-opts .opt').nth(c).click();
    await page.waitForFunction(() => !document.querySelector('.act-opts'));
  }
  await page.waitForSelector('.result');
  ok((await page.evaluate(() => WMGame.state.player.scenes['new-friend'].stars)) === 2, 'tier 2 gives two stars');
  await page.evaluate(() => { window.__say = ''; });
  await page.click('#next');
  // tier 3 with a microphone: first line said right, second said wrong twice then self-checked
  await page.waitForSelector('#micBtn', { timeout: 15000 });
  await shot('17-scene-say');
  await page.evaluate(() => { const r = WMGame.scene(); window.__say = r.sc.lines[r.steps[r.i].i].en.toLowerCase().replace(/[.,!?]/g, ''); });
  await page.click('#micBtn');
  await page.waitForFunction(() => document.querySelectorAll('.bub.me').length === 1);
  ok(true, 'saying the line into the microphone is accepted');
  await page.waitForSelector('#micBtn', { timeout: 15000 });
  await page.evaluate(() => { window.__say = 'banana banana'; });
  await page.click('#micBtn');
  await page.waitForFunction(() => /banana/.test(document.querySelector('#sayMsg') ? document.querySelector('#sayMsg').textContent : ''));
  await page.click('#micBtn');
  await page.waitForSelector('#sayShow');
  ok(true, 'two misses switch to say-then-check-yourself');
  await page.click('#sayShow');
  await page.click('#sayYes');
  for (let i = 0; i < 2; i++) {
    await page.waitForSelector('#micBtn', { timeout: 15000 });
    await page.click('#noMic');
    await page.click('#sayShow');
    await page.click('#sayYes');
  }
  await page.waitForSelector('.result');
  ok((await page.evaluate(() => WMGame.state.player.scenes['new-friend'].stars)) === 3, 'tier 3 gives three stars');
  await page.click('#home');
  await page.evaluate(() => { window.__say = null; });

  // reload keeps everything
  await page.reload();
  await page.waitForSelector('.path .node');
  ok((await page.evaluate(() => WMGame.state.player.stages['ladder-a1-01'].stars)) === 3, 'progress survives a reload');
  await page.click('#hudSet');
  await page.click('#sWho');
  await page.waitForSelector('#addPlayer');
  await page.click('#addPlayer');
  await page.fill('#npName', 'אבא');
  await page.click('[data-g="male"]');
  await page.waitForSelector('.path .node');
  ok((await page.evaluate(() => Object.keys(WMGame.state.player.stages).length)) === 0, 'a second player starts fresh');
  const heM = await page.evaluate(() => WMGame.state.content.worlds.some(w => w.stages.some(s => s.sentences.some(x => x.heM && x.he === x.heM))));
  ok(heM, 'a boy gets the masculine Hebrew');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));

  await browser.close();
  server.close();
  console.log(failed ? failed + ' of ' + n + ' failed' : 'all ' + n + ' passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
