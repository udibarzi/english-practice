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
  assert.strictEqual(WM.playGain({ right: 8, won: true }), 8 * WM.PLAY.perRight + WM.PLAY.win);
  assert.strictEqual(WM.playGain({ right: 3, won: false }), 3 * WM.PLAY.perRight);
  assert.strictEqual(WM.playGain({ right: 20, rate: 3 }), 60);
  const p = WM.newPlayer('a', 'female');
  p.play = 0;
  assert.strictEqual(WM.earnPlay(p, 50), 50);
  assert.strictEqual(p.play, 50);
  assert.strictEqual(WM.earnPlay(p, 99999), WM.PLAY.cap - 50);
  assert.strictEqual(p.play, WM.PLAY.cap);
  assert.strictEqual(WM.earnPlay(p, -5), 0);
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
