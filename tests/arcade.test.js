const test = require('node:test');
const assert = require('node:assert');
const WM = require('../js/engine.js');

test('a new player starts with a taste of play time; an old save gets it too', () => {
  assert.strictEqual(WM.newPlayer('a', 'female').play, WM.PLAY.start);
  assert.strictEqual(WM.cleanPlayer({ coins: 5 }, 'a', 'female').play, WM.PLAY.start);
  assert.strictEqual(WM.cleanPlayer({ play: 0 }, 'a', 'female').play, 0);
  assert.strictEqual(WM.cleanPlayer({ play: 'x' }, 'a', 'female').play, WM.PLAY.start);
});

test('practice earns play time: per right answer, more for a win, never past the cap', () => {
  assert.strictEqual(WM.playGain({ right: 8, won: true }), Math.round(8 * WM.PLAY.perRight + WM.PLAY.win));
  assert.strictEqual(WM.playGain({ right: 4, won: false }), Math.round(4 * WM.PLAY.perRight));
  assert.ok(WM.playGain({ right: 20, weight: 0.4 }) < WM.playGain({ right: 20 }));
  const p = WM.newPlayer('a', 'female');
  p.play = 0;
  assert.strictEqual(WM.earnPlay(p, 50), 50);
  assert.strictEqual(p.play, 50);
  assert.strictEqual(WM.earnPlay(p, 99999), WM.PLAY.cap - 50);
  assert.strictEqual(p.play, WM.PLAY.cap);
  assert.strictEqual(WM.earnPlay(p, -5), 0);
});

test('the exchange rate: 15 minutes of practice pay about 15/n minutes of play', () => {
  // 15 minutes: about 75 right answers, 7 wins and the daily chest
  const earn = () => 7 * WM.playGain({ right: 75 / 7, won: true }) + WM.PLAY.chest;
  WM.setRate(8);
  assert.ok(earn() > 100 && earn() < 135, 'rate 8: ' + earn());
  WM.setRate(4);
  assert.ok(earn() > 200 && earn() < 270, 'rate 4: ' + earn());
  assert.strictEqual(WM.setRate('junk').rate, 8);
  assert.strictEqual(WM.setRate(1).rate, 2);
  WM.setRate(8);
});

test('platform game: the furthest level and the diamonds survive a reload, junk does not', () => {
  const p = WM.newPlayer('a', 'female');
  assert.deepStrictEqual(p.arcade.jump, { lvl: 0, gems: {} });
  const q = WM.cleanPlayer({ arcade: { jump: { lvl: 7.9, gems: { 0: 7, 3: 9, x: 1, 5: 0, 2: 'junk' } } } }, 'a', 'female');
  assert.deepStrictEqual(q.arcade.jump, { lvl: 7, gems: { 0: 7, 3: 1 } });
  assert.deepStrictEqual(WM.cleanPlayer({ arcade: { jump: 'junk' } }, 'a', 'female').arcade.jump, { lvl: 0, gems: {} });
  assert.ok(WM.UPGRADES.some(u => u.id === 'jump_glide' && u.game === 'jump'));
});

test('upgrades: bought once with coins, kept after a reload', () => {
  const p = WM.newPlayer('a', 'female');
  const u = WM.UPGRADES[0];
  p.coins = u.price - 1;
  assert.strictEqual(WM.buyUpgrade(p, u.id), 'poor');
  p.coins = u.price + 3;
  assert.strictEqual(WM.buyUpgrade(p, u.id), 'bought');
  assert.strictEqual(p.coins, 3);
  assert.strictEqual(WM.buyUpgrade(p, u.id), 'have');
  assert.strictEqual(WM.buyUpgrade(p, 'nope'), 'none');
  const q = WM.cleanPlayer(JSON.parse(JSON.stringify(p)), 'a', 'female');
  assert.deepStrictEqual(q.arcade.up, { [u.id]: 1 });
  assert.deepStrictEqual(WM.cleanPlayer({ arcade: { up: { zzz: 1 } } }, 'a', 'female').arcade.up, {});
});

test('playing spends the time and it never goes below zero', () => {
  const p = WM.newPlayer('a', 'female');
  p.play = 10;
  WM.spendPlay(p, 4.5);
  assert.strictEqual(p.play, 5.5);
  WM.spendPlay(p, 30);
  assert.strictEqual(p.play, 0);
});

test('wardrobe: buying costs coins once, wearing is free, junk is refused', () => {
  const p = WM.newPlayer('a', 'female');
  const hat = WM.WARDROBE.filter(x => x.slot === 'hat' && x.price > 0)[0];
  p.coins = hat.price - 1;
  assert.strictEqual(WM.wear(p, hat.id), 'poor');
  assert.strictEqual(p.arcade.hat, '');
  p.coins = hat.price + 7;
  assert.strictEqual(WM.wear(p, hat.id), 'bought');
  assert.strictEqual(p.coins, 7);
  assert.strictEqual(p.arcade.hat, hat.id);
  assert.strictEqual(WM.wear(p, hat.id), 'off');
  assert.strictEqual(p.arcade.hat, '');
  assert.strictEqual(WM.wear(p, hat.id), 'worn');
  assert.strictEqual(p.coins, 7);
  assert.strictEqual(WM.wear(p, 'nope'), 'none');
  const skin = WM.WARDROBE.filter(x => x.slot === 'skin' && x.price === 0)[0];
  assert.strictEqual(WM.wear(p, skin.id), 'worn');
  assert.strictEqual(WM.wear(p, skin.id), 'worn', 'a skin cannot be taken off');
});

test('arcade data survives a reload, and junk in it becomes defaults', () => {
  const p = WM.newPlayer('a', 'female');
  p.coins = 500;
  const hat = WM.WARDROBE.filter(x => x.slot === 'hat')[0];
  WM.wear(p, hat.id);
  p.arcade.best.run = 321;
  const q = WM.cleanPlayer(JSON.parse(JSON.stringify(p)), 'a', 'female');
  assert.strictEqual(q.arcade.hat, hat.id);
  assert.strictEqual(q.arcade.best.run, 321);
  assert.ok(q.arcade.owned[hat.id]);
  const j = WM.cleanPlayer({ arcade: { skin: 'zzz', hat: 5, owned: [], best: 'x' } }, 'a', 'female');
  assert.deepStrictEqual(j.arcade, WM.newPlayer('a', 'female').arcade);
});

test('a revive costs coins and gets dearer each time in a run', () => {
  assert.ok(WM.reviveCost(0) > 0);
  assert.ok(WM.reviveCost(1) > WM.reviveCost(0));
});

test('word gate: three different English options, one is right, from the player world', () => {
  const content = require('../data/content.json');
  const w = content.worlds[0];
  const rnd = WM.rng(5);
  for (let i = 0; i < 50; i++) {
    const g = WM.wordGate(w, rnd);
    assert.strictEqual(g.options.length, 3);
    assert.strictEqual(new Set(g.options).size, 3);
    assert.ok(g.options[g.correct] === g.en && g.he);
    assert.ok(g.options.every(o => o.length <= 12), g.options.join('|'));
  }
});
