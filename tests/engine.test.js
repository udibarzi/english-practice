const test = require('node:test');
const assert = require('node:assert');
const WM = require('../js/engine.js');
const content = require('../data/content.json');

const stage = (id) => {
  for (const w of content.worlds) for (const s of w.stages) if (s.id === id) return s;
  throw new Error('no stage ' + id);
};

test('rng is repeatable for the same seed', () => {
  const a = WM.rng(WM.hash('x')), b = WM.rng(WM.hash('x'));
  assert.deepStrictEqual([a(), a(), a()], [b(), b(), b()]);
});

test('every question of every stage, tier and kind is answerable', () => {
  let n = 0;
  for (const w of content.worlds) {
    for (const s of w.stages) {
      const rnd = WM.rng(WM.hash(s.id));
      for (const e of WM.stagePool(s)) {
        for (const tier of [1, 2, 3]) {
          for (const kind of new Set(WM.kindsFor(e, tier, { say: true }))) {
            const q = WM.buildQuestion(e, kind, s, tier, rnd);
            n++;
            const where = s.id + ' / ' + kind + ' / ' + e.item.en;
            if (q.options) {
              assert.ok(q.options.length >= 3, 'at least 3 options: ' + where);
              assert.strictEqual(new Set(q.options.map(o => o.toLowerCase())).size, q.options.length, 'options differ: ' + where);
              const right = kind === 'cloze' ? q.cloze.blank : (q.optLang === 'he' ? e.item.he : e.item.en);
              assert.strictEqual(q.options[q.correct], right, 'right option: ' + where);
            } else if (kind === 'say') {
              assert.strictEqual(q.prompt, e.item.he);
            } else {
              const texts = q.tiles.map(t => t.t);
              for (const a of q.answer) assert.ok(texts.includes(a), 'tile for ' + a + ': ' + where);
              assert.ok(WM.checkTiles(q, q.answer), where);
              assert.strictEqual(q.answer.join(q.sep), e.item.en, where);
              if (new Set(q.answer).size > 1) assert.notStrictEqual(texts.slice(0, q.answer.length).join('|'), q.answer.join('|'), 'not pre-sorted: ' + where);
            }
            assert.ok(q.limit > 0);
          }
        }
      }
    }
  }
  assert.ok(n > 5000);
});

test('cloze splits the sentence around the blank', () => {
  const c = WM.clozeText({ en: 'I make a decision.', blank: 'make' });
  assert.deepStrictEqual(c, { before: 'I ', after: ' a decision.', blank: 'make' });
});

test('tiles: wrong order or a wrong tile is not the answer', () => {
  const q = { answer: ['turn', 'off', 'the', 'light'] };
  assert.ok(WM.checkTiles(q, ['turn', 'off', 'the', 'light']));
  assert.ok(!WM.checkTiles(q, ['off', 'turn', 'the', 'light']));
  assert.ok(!WM.checkTiles(q, ['close', 'off', 'the', 'light']));
  assert.ok(!WM.checkTiles(q, ['turn', 'off', 'the']));
});

test('hard tier adds wrong tiles; phrases are built from words', () => {
  const s = stage('ladder-c1-04');
  const e = WM.stagePool(s).find(x => x.item.en === 'turn off the light');
  const q = WM.buildQuestion(e, 'spell', s, 3, WM.rng(1));
  assert.strictEqual(q.mode, 'words');
  assert.ok(q.tiles.length > q.answer.length);
});

test('damage grows with the combo and a fast answer is a critical hit', () => {
  assert.strictEqual(WM.damage(0, false), 10);
  assert.strictEqual(WM.damage(4, false), 12);
  assert.strictEqual(WM.damage(0, true), 15);
  assert.strictEqual(WM.damage(50, false), WM.damage(10, false));
});

test('a battle is won when the monster runs out of HP', () => {
  const b = WM.createBattle({ stage: stage('ladder-a1-01'), tier: 1, stats: {}, rnd: WM.rng(7) });
  let rounds = 0;
  while (!b.done) {
    const q = WM.nextQuestion(b);
    if (q.kind === 'pairs') { for (let i = 0; i < 4; i++) WM.applyAnswer(b, q, true, { scale: 0.5 }); } else WM.applyAnswer(b, q, true);
    if (++rounds > 50) break;
  }
  assert.ok(b.won);
  assert.ok(rounds >= 6 && rounds <= 10, 'rounds ' + rounds);
  const r = WM.rewards(b);
  assert.strictEqual(r.stars, 1);
  assert.ok(r.flawless);
});

test('three wrong answers lose the battle, and a missed item comes back soon', () => {
  const b = WM.createBattle({ stage: stage('ladder-a1-01'), tier: 3, stats: {}, rnd: WM.rng(3) });
  const q1 = WM.nextQuestion(b);
  const r1 = WM.applyAnswer(b, q1, false);
  assert.ok(r1.heartLost);
  assert.strictEqual(b.combo, 0);
  const next = [WM.nextQuestion(b), WM.nextQuestion(b), WM.nextQuestion(b)];
  assert.ok(next.some(q => q.entry.item.en === q1.entry.item.en), 'missed item returns');
  WM.applyAnswer(b, next[0], false);
  const r3 = WM.applyAnswer(b, next[1], false);
  assert.ok(r3.done && !r3.won);
  assert.strictEqual(WM.rewards(b).stars, 0);
});

test('a pairs mistake with noHeart keeps the hearts', () => {
  const b = WM.createBattle({ stage: stage('ladder-a1-01'), tier: 1, stats: {}, rnd: WM.rng(3) });
  WM.applyAnswer(b, { kind: 'pairs' }, false, { noHeart: true });
  assert.strictEqual(b.hearts, 3);
});

test('missed items are picked far more often than known ones', () => {
  const s = stage('ladder-a1-01');
  const pool = WM.stagePool(s);
  const stats = {};
  pool.forEach((e, i) => WM.recordStat(stats, e.sid, e.item.en, i !== 0, 1));
  let hits = 0;
  const rnd = WM.rng(11);
  for (let i = 0; i < 200; i++) if (WM.pickEntries(pool, stats, 5, rnd).some(e => e === pool[0])) hits++;
  assert.ok(hits > 50, 'hits ' + hits);
});

test('stats: needs work after a miss, fine again after a right answer unless wrong outnumbers right', () => {
  const st = {};
  WM.recordStat(st, 's', 'cat', false, 5);
  assert.ok(WM.needsWork(st.s.cat));
  WM.recordStat(st, 's', 'cat', true, 6);
  assert.ok(!WM.needsWork(st.s.cat));
  assert.strictEqual(st.s.cat.t, 6);
  WM.recordStat(st, 's', 'cat', false, 7);
  WM.recordStat(st, 's', 'cat', false, 8);
  WM.recordStat(st, 's', 'cat', true, 9);
  assert.ok(WM.needsWork(st.s.cat), 'more wrong than right still needs work');
});

test('escaped words: only items that need work, each keeping its own stage', () => {
  const st = {};
  WM.recordStat(st, 'ladder-a1-01', stage('ladder-a1-01').words[0].en, false, 1);
  WM.recordStat(st, 'ladder-a1-02', stage('ladder-a1-02').words[0].en, true, 1);
  const e = WM.escapedStage(content, st);
  assert.strictEqual(e.words.length, 1);
  assert.strictEqual(e.words[0]._sid, 'ladder-a1-01');
  assert.strictEqual(WM.stagePool(e)[0].sid, 'ladder-a1-01');
});

test('levels need more xp each time', () => {
  assert.deepStrictEqual(WM.levelInfo(0), { level: 1, into: 0, need: 40 });
  assert.deepStrictEqual(WM.levelInfo(40), { level: 2, into: 0, need: 60 });
  assert.deepStrictEqual(WM.levelInfo(105), { level: 3, into: 5, need: 80 });
});

test('streak: next day adds one, same day stays, a gap starts over', () => {
  const d = (day) => new Date(2026, 11, day, 12);
  let s = WM.bumpStreak(null, d(1));
  assert.deepStrictEqual(s, { last: '2026-12-01', n: 1 });
  s = WM.bumpStreak(s, d(1));
  assert.strictEqual(s.n, 1);
  s = WM.bumpStreak(s, d(2));
  assert.strictEqual(s.n, 2);
  s = WM.bumpStreak(s, d(5));
  assert.strictEqual(s.n, 1);
});

test('male learners get the masculine Hebrew', () => {
  const m = WM.localize(content, 'male');
  let swapped = 0;
  content.worlds.forEach((w, wi) => w.stages.forEach((s, si) => s.sentences.forEach((x, i) => {
    if (x.heM) { swapped++; assert.strictEqual(m.worlds[wi].stages[si].sentences[i].he, x.heM); }
  })));
  assert.ok(swapped > 50);
  assert.strictEqual(WM.localize(content, 'female'), content);
});

test('a saved player with junk in it still loads', () => {
  const p = WM.cleanPlayer({ coins: 'x', xp: 12, items: { fifty: -1, heart: 4 }, stages: [], streak: 5 }, 'נועה', 'female');
  assert.strictEqual(p.coins, 30);
  assert.strictEqual(p.xp, 12);
  assert.strictEqual(p.items.fifty, 1);
  assert.strictEqual(p.items.heart, 4);
  assert.deepStrictEqual(p.stages, {});
  assert.strictEqual(WM.cleanPlayer(null, 'a', 'male').gender, 'male');
});

test('the boss opens when every stage of the world has a star', () => {
  const w = content.worlds[0];
  const p = WM.newPlayer('a', 'female');
  assert.ok(!WM.worldStars(p, w).bossOpen);
  w.stages.forEach(s => { p.stages[s.id] = { stars: 2 }; });
  const ws = WM.worldStars(p, w);
  assert.ok(ws.bossOpen);
  assert.strictEqual(ws.got, w.stages.length * 2);
});

test('old iPads: no ?? or ?. in the scripts', () => {
  const fs = require('fs'), path = require('path');
  for (const f of ['engine.js', 'monsters.js', 'sfx.js', 'game.js', 'arcade.js', 'arcade-run.js', 'arcade-hop.js', 'arcade-jump.js', 'arcade-food.js']) {
    const p = path.join(__dirname, '../js', f);
    if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, 'utf8').replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/`(?:[^`\\]|\\.)*`/g, '``');
    assert.ok(!/\?\?|\?\.(?!\d)/.test(src), f);
  }
});
