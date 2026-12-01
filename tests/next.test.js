const test = require('node:test');
const assert = require('node:assert');
const WM = require('../js/engine.js');
const content = require('../data/content.json');
const DAY = 86400000;

test('speech: exact, contractions and punctuation match', () => {
  assert.ok(WM.speechMatch('Could I get a coffee, please?', ['could I get a coffee please']).ok);
  assert.ok(WM.speechMatch("I'm coming down with something.", ['I am coming down with something']).ok);
  assert.ok(WM.speechMatch("I don't know", ['i do not know']).ok);
});
test('speech: one slip in a long sentence passes, a different sentence fails', () => {
  assert.ok(WM.speechMatch('Would you mind turning the music down a little?', ['would you mind turning the music down little']).ok);
  assert.ok(!WM.speechMatch('Would you mind turning the music down a little?', ['what is the time now']).ok);
});
test('speech: short phrases must be exact; any of the heard alternatives may match', () => {
  assert.ok(!WM.speechMatch('turn off', ['turn on']).ok);
  assert.ok(WM.speechMatch('turn off', ['turn of', 'turn off']).ok);
  assert.ok(!WM.speechMatch('cat', []).ok);
  assert.ok(!WM.speechMatch('cat', ['']).ok);
});

test('spaced repetition: right answers push the next review further away, a miss brings it back now', () => {
  const st = {};
  let s = WM.recordStat(st, 's', 'cat', true, 1000);
  assert.strictEqual(s.box, 1);
  assert.strictEqual(s.due, 1000 + DAY);
  s = WM.recordStat(st, 's', 'cat', true, 2000);
  assert.strictEqual(s.due, 2000 + 3 * DAY);
  assert.ok(!WM.isDue(s, 2000 + DAY));
  assert.ok(WM.isDue(s, 2000 + 3 * DAY));
  s = WM.recordStat(st, 's', 'cat', false, 3000);
  assert.strictEqual(s.box, 0);
  assert.ok(WM.isDue(s, 3000));
  for (let i = 0; i < 10; i++) s = WM.recordStat(st, 's', 'cat', true, 4000);
  assert.strictEqual(s.box, 5);
});
test('the review pile holds missed items and items whose time has come', () => {
  const st = {};
  const a = content.worlds[0].stages[0].words;
  WM.recordStat(st, 'ladder-a1-01', a[0].en, true, 0);
  WM.recordStat(st, 'ladder-a1-01', a[1].en, true, 0);
  WM.recordStat(st, 'ladder-a1-01', a[1].en, true, 0);
  assert.strictEqual(WM.escapedStage(content, st, 0).words.length, 0);
  assert.strictEqual(WM.escapedStage(content, st, DAY).words.length, 1);
  assert.strictEqual(WM.escapedStage(content, st, 3 * DAY).words.length, 2);
});

const scene = {
  id: 't', band: 1, lines: [
    { w: 'A', en: 'Hi! What can I get you?', he: 'x' },
    { w: 'B', en: 'Can I have a juice, please?', he: 'x', wrong: ['I am juice.', 'Give juice.'] },
    { w: 'A', en: 'Sure. Anything else?', he: 'x' },
    { w: 'B', en: 'No, thank you.', he: 'x', wrong: ['Yes, I am.'] },
    { w: 'B', en: 'Bye!', he: 'x' },
  ], quiz: [{ q: 'q', options: ['a', 'b', 'c'], correct: 1 }],
};
test('scene tier 1: hear every line, then the questions', () => {
  const s = WM.sceneScript(scene, 1, WM.rng(1));
  assert.deepStrictEqual(s.map(x => x.type), ['hear', 'hear', 'hear', 'hear', 'hear', 'quiz']);
});
test('scene tier 2: on my lines I choose among three, the right one included once', () => {
  const s = WM.sceneScript(scene, 2, WM.rng(2));
  assert.deepStrictEqual(s.map(x => x.type), ['hear', 'choose', 'hear', 'choose', 'choose']);
  for (const x of s.filter(y => y.type === 'choose')) {
    assert.strictEqual(x.options.length, 3);
    assert.strictEqual(new Set(x.options).size, 3);
    assert.strictEqual(x.options[x.correct], scene.lines[x.i].en);
  }
});
test('scene tier 3: on my lines I speak', () => {
  assert.deepStrictEqual(WM.sceneScript(scene, 3, WM.rng(3)).map(x => x.type), ['hear', 'say', 'hear', 'say', 'say']);
});
test('scene band follows the world', () => {
  assert.strictEqual(WM.sceneBand('A1'), 1);
  assert.strictEqual(WM.sceneBand('g8'), 2);
  assert.strictEqual(WM.sceneBand('C1'), 3);
});

test('battles: the say kind appears only on the hard tier and only when speaking is on', () => {
  const s = content.worlds[0].stages[0];
  const e = WM.stagePool(s)[0];
  assert.ok(WM.kindsFor(e, 3, { say: true }).includes('say'));
  assert.ok(!WM.kindsFor(e, 3).includes('say'));
  assert.ok(!WM.kindsFor(e, 2, { say: true }).includes('say'));
  const q = WM.buildQuestion(e, 'say', s, 3, WM.rng(1));
  assert.strictEqual(q.prompt, e.item.he);
  assert.ok(q.limit > 0);
});

test('daily mission: three steps, a chest once when all are done, a new day starts over', () => {
  const p = WM.newPlayer('a', 'female');
  p.world = 'A1';
  const scenes = [{ id: 's1', band: 1 }, { id: 's2', band: 3 }];
  const now = new Date(2026, 11, 1, 10);
  let plan = WM.dailyPlan(p, content, scenes, now);
  assert.deepStrictEqual(plan.steps.map(s => s.id), ['review', 'scene', 'battle']);
  assert.strictEqual(plan.steps[0].kind, 'blitz');
  assert.strictEqual(plan.steps[1].sceneId, 's1');
  assert.strictEqual(plan.steps[1].tier, 1);
  assert.strictEqual(plan.steps[2].stageId, 'ladder-a1-01');
  assert.strictEqual(plan.steps[2].tier, 1);
  assert.ok(!WM.markDaily(p, 'review', now));
  assert.ok(!WM.markDaily(p, 'scene', now));
  assert.ok(WM.markDaily(p, 'battle', now), 'chest when the third step is done');
  assert.ok(!WM.markDaily(p, 'battle', now), 'only once');
  plan = WM.dailyPlan(p, content, scenes, now);
  assert.ok(plan.allDone && plan.steps.every(s => s.done));
  plan = WM.dailyPlan(p, content, scenes, new Date(2026, 11, 2, 10));
  assert.ok(!plan.allDone && plan.steps.every(s => !s.done));
});
test('daily mission: with enough words waiting, the first step is a review hunt; the next tier and scene follow progress', () => {
  const p = WM.newPlayer('a', 'female');
  p.world = 'A1';
  content.worlds[0].stages[0].words.slice(0, 5).forEach(w => WM.recordStat(p.stats, 'ladder-a1-01', w.en, false, 0));
  p.stages['ladder-a1-01'] = { stars: 3 };
  p.scenes = { s1: { stars: 1 } };
  const plan = WM.dailyPlan(p, content, [{ id: 's1', band: 1 }], new Date(2026, 11, 1));
  assert.strictEqual(plan.steps[0].kind, 'review');
  assert.strictEqual(plan.steps[1].tier, 2);
  assert.strictEqual(plan.steps[2].stageId, 'ladder-a1-02');
});

test('scenes file: every scene is playable and has its recordings', () => {
  const fs = require('fs'), path = require('path');
  const file = path.join(__dirname, '../data/scenes.json');
  const scenes = JSON.parse(fs.readFileSync(file, 'utf8')).scenes;
  assert.ok(scenes.length >= 15);
  const ids = new Set();
  for (const s of scenes) {
    assert.ok(!ids.has(s.id), s.id); ids.add(s.id);
    assert.ok([1, 2, 3].includes(s.band) && s.title && s.icon && s.cast.A.name && s.cast.A.voice, s.id);
    const mine = s.lines.filter(l => l.w === 'B');
    assert.ok(mine.length >= 3 && s.lines.length - mine.length >= 3, s.id + ' lines');
    for (const l of s.lines) {
      assert.ok((l.w === 'A' || l.w === 'B') && l.en && l.he, s.id);
      assert.ok(!/[()]/.test(l.he), 'no parentheses in Hebrew: ' + l.he);
      if (l.w === 'B') {
        assert.ok(Array.isArray(l.wrong) && l.wrong.length === 2 && !l.wrong.includes(l.en), s.id + ' wrong: ' + l.en);
        for (const v of ['f', 'm']) assert.ok(fs.existsSync(path.join(__dirname, '../audio/scenes', v + '-' + WM.slug(l.en) + '.mp3')), 'audio ' + l.en);
      } else assert.ok(fs.existsSync(path.join(__dirname, '../audio/scenes', s.cast.A.voice + '-' + WM.slug(l.en) + '.mp3')), 'audio ' + l.en);
    }
    assert.strictEqual(s.quiz.length, 3, s.id);
    for (const q of s.quiz) assert.ok(q.q && q.options.length === 3 && q.correct >= 0 && q.correct < 3, s.id);
    for (const t of [1, 2, 3]) assert.ok(WM.sceneScript(s, t, WM.rng(1)).length > 0);
  }
});
