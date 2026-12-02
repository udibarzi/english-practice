/**
 * engine.js — the rules of Word Monsters (pure logic, no DOM).
 *
 * Builds the questions of a battle from a stage's words and sentences, runs
 * the battle state (monster HP, hearts, combo), and keeps per-item stats so
 * missed words come back. Browser: window.WM. Node: module.exports.
 *
 * Old iPads: no `??`, no `?.`, no object spread in this file.
 */
(function () {
  'use strict';

  // ---------- random ----------
  function hash(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  function slug(en) {
    return String(en).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  }
  const low = s => String(s).toLowerCase();
  const bare = s => low(s).replace(/[^a-z0-9']/g, '');

  // ---------- content ----------
  /** Male learners see `heM` where a sentence has one. */
  function localize(content, gender) {
    if (gender !== 'male') return content;
    const swap = list => list.map(it => it.heM ? Object.assign({}, it, { he: it.heM }) : it);
    return {
      worlds: content.worlds.map(w => Object.assign({}, w, {
        stages: w.stages.map(s => Object.assign({}, s, { words: swap(s.words), sentences: swap(s.sentences) })),
      })),
    };
  }
  /** Every item of a stage as {item, sent, sid}. */
  function stagePool(stage) {
    const sid = stage.id;
    return stage.words.map(item => ({ item, sent: false, sid: item._sid || sid }))
      .concat(stage.sentences.map(item => ({ item, sent: true, sid: item._sid || sid })));
  }
  /** One big stage made of several: a boss, blitz, or the "escaped words" hunt. */
  function mergeStages(id, name, stages, keep) {
    const out = { id, name, icon: '👑', words: [], sentences: [], merged: true };
    for (const s of stages) {
      for (const k of ['words', 'sentences']) {
        for (const it of s[k]) {
          if (keep && !keep(s.id, it)) continue;
          out[k].push(Object.assign({}, it, { _sid: s.id }));
        }
      }
    }
    return out;
  }

  // ---------- stats ----------
  // Spaced repetition: each right answer moves an item one box up; it comes back after that many days.
  const BOX_DAYS = [0, 1, 3, 7, 16, 35];
  const DAY_MS = 86400000;
  function needsWork(s) { return !!s && (s.last === 0 || s.w > s.r); }
  /** Missed, or its review day has come. `now` missing = only missed items. */
  function isDue(s, now) { return needsWork(s) || (!!s && now != null && typeof s.due === 'number' && s.due <= now); }
  function statOf(stats, sid, en) { return (stats && stats[sid] && stats[sid][en]) || null; }
  function recordStat(stats, sid, en, ok, now) {
    if (!stats[sid]) stats[sid] = {};
    const s = stats[sid][en] || { r: 0, w: 0, last: 0, t: 0 };
    if (ok) s.r++; else s.w++;
    s.last = ok ? 1 : 0;
    s.t = now;
    s.box = ok ? Math.min(BOX_DAYS.length - 1, (Number(s.box) || 0) + 1) : 0;
    s.due = now + BOX_DAYS[s.box] * DAY_MS;
    stats[sid][en] = s;
    return s;
  }
  function stageProgress(stage, stats) {
    const pool = stagePool(stage);
    let known = 0, weak = 0;
    for (const e of pool) {
      const s = statOf(stats, e.sid, e.item.en);
      if (!s) continue;
      if (needsWork(s)) weak++; else known++;
    }
    return { total: pool.length, known, weak };
  }
  /** Weighted pick without repeats: missed ×4, new ×2, known ×1. */
  function pickEntries(pool, stats, n, rnd) {
    const left = pool.map(e => {
      const s = statOf(stats, e.sid, e.item.en);
      return { e, w: !s ? 2 : (needsWork(s) ? 4 : 1) };
    });
    const out = [];
    while (out.length < n && left.length) {
      let total = 0;
      for (const x of left) total += x.w;
      let r = rnd() * total, i = 0;
      for (; i < left.length - 1; i++) { r -= left[i].w; if (r < 0) break; }
      out.push(left.splice(i, 1)[0].e);
    }
    return out;
  }

  // ---------- questions ----------
  const KINDS = {
    word: [null, ['pick-he', 'pick-he', 'listen', 'pick-en'], ['pick-en', 'pick-en', 'listen', 'spell'], ['spell', 'spell', 'pick-en', 'say']],
    sent: [null, ['sent-he', 'cloze', 'cloze'], ['cloze', 'build', 'build'], ['build', 'build', 'cloze', 'say']],
  };
  const TIME = {
    'pick-he': [0, 22, 16, 12], 'listen': [0, 24, 18, 14], 'pick-en': [0, 22, 16, 12], 'sent-he': [0, 30, 22, 16],
    'cloze': [0, 30, 22, 16], 'build': [0, 40, 30, 24], 'spell': [0, 35, 26, 20], 'pairs': [0, 45, 35, 28], 'say': [0, 40, 40, 40],
  };
  const tokens = en => String(en).trim().split(/\s+/);
  function hasBlank(item) { return !!item.blank && low(item.en).indexOf(low(item.blank)) >= 0; }
  function spellMode(item) {
    const t = tokens(item.en);
    if (t.length >= 2) return t.length <= 7 ? 'words' : null;
    return (item.en.length >= 2 && item.en.length <= 12) ? 'letters' : null;
  }
  function canDo(entry, kind) {
    const it = entry.item;
    if (kind === 'cloze') return entry.sent && hasBlank(it);
    if (kind === 'build') { const n = tokens(it.en).length; return entry.sent && n >= 3 && n <= 12; }
    if (kind === 'spell') return !entry.sent && !!spellMode(it);
    if (kind === 'sent-he') return entry.sent;
    if (kind === 'say') return it.en.length <= 70;
    return !entry.sent;
  }
  /** opts.say: speaking questions are allowed (the player's setting). */
  function kindsFor(entry, tier, opts) {
    const say = !!(opts && opts.say);
    const list = KINDS[entry.sent ? 'sent' : 'word'][tier].filter(k => canDo(entry, k) && (k !== 'say' || say));
    return list.length ? list : [entry.sent ? 'sent-he' : 'pick-en'];
  }
  /** n different values of `field` from `list`, not equal to the item's own; same group first. */
  function distractors(item, list, field, n, rnd) {
    const own = low(item[field]);
    const seen = {}; seen[own] = true;
    const same = [], other = [];
    for (const x of shuffle(list, rnd)) {
      const v = low(x[field]);
      if (seen[v] || x.en === item.en) continue;
      seen[v] = true;
      (item.group && x.group === item.group ? same : other).push(x[field]);
    }
    return same.concat(other).slice(0, n);
  }
  function withOptions(q, right, wrong, rnd) {
    const opts = shuffle([right].concat(wrong), rnd);
    q.options = opts;
    q.correct = opts.indexOf(right);
    return q;
  }
  function clozeText(item) {
    const i = low(item.en).indexOf(low(item.blank));
    return { before: item.en.slice(0, i), after: item.en.slice(i + item.blank.length), blank: item.en.slice(i, i + item.blank.length) };
  }
  function tileSet(answer, extra, rnd) {
    const all = answer.map(t => ({ t, ok: true })).concat(extra.map(t => ({ t, ok: false })));
    let sh = shuffle(all, rnd);
    // never hand over the answer already in order
    if (answer.length > 1 && sh.slice(0, answer.length).every((x, i) => x.t === answer[i])) sh = sh.slice(1).concat(sh.slice(0, 1));
    return sh.map((x, id) => ({ id, t: x.t }));
  }
  function extraWords(answer, sources, n, rnd) {
    const used = {};
    answer.forEach(t => { used[bare(t)] = true; });
    const out = [];
    for (const src of shuffle(sources, rnd)) {
      for (const t of shuffle(tokens(src), rnd)) {
        const b = bare(t);
        if (!b || used[b]) continue;
        used[b] = true;
        out.push(low(t).replace(/[.,!?]/g, ''));
        break;
      }
      if (out.length >= n) break;
    }
    return out;
  }

  /** stage = the stage (or merged stage) the entry came from. */
  function buildQuestion(entry, kind, stage, tier, rnd) {
    const it = entry.item;
    const q = { kind, entry, tier, limit: TIME[kind][tier] };
    const words = stage.allWords || stage.words, sents = stage.allSentences || stage.sentences;
    if (kind === 'pick-he' || kind === 'listen') {
      q.prompt = it.en; q.promptLang = 'en'; q.optLang = 'he'; q.hidePrompt = kind === 'listen';
      return withOptions(q, it.he, distractors(it, words, 'he', 3, rnd), rnd);
    }
    if (kind === 'pick-en') {
      q.prompt = it.he; q.promptLang = 'he'; q.optLang = 'en';
      return withOptions(q, it.en, distractors(it, words, 'en', 3, rnd), rnd);
    }
    if (kind === 'sent-he') {
      q.prompt = it.en; q.promptLang = 'en'; q.optLang = 'he';
      return withOptions(q, it.he, distractors(it, sents, 'he', 3, rnd), rnd);
    }
    if (kind === 'cloze') {
      const c = clozeText(it);
      q.cloze = c; q.hint = it.he; q.optLang = 'en';
      const own = low(c.blank);
      const seen = {}; seen[own] = true;
      const wrong = [];
      const add = v => {
        const l = low(v);
        if (wrong.length >= 3 || seen[l] || low(it.en).indexOf(l) >= 0) return;
        seen[l] = true; wrong.push(v);
      };
      (it.choices || []).forEach(add);
      const n = tokens(c.blank).length;
      const blanks = shuffle(sents.filter(s => s.blank && s.en !== it.en).map(s => s.blank), rnd);
      blanks.filter(b => tokens(b).length === n).forEach(add);
      blanks.forEach(add);
      shuffle(words.map(w => w.en), rnd).forEach(add);
      return withOptions(q, c.blank, wrong, rnd);
    }
    if (kind === 'build') {
      const ans = tokens(it.en);
      const extra = tier >= 3 ? extraWords(ans, sents.filter(s => s.en !== it.en).map(s => s.en), 2, rnd) : [];
      q.prompt = it.he; q.promptLang = 'he'; q.answer = ans; q.sep = ' ';
      q.tiles = tileSet(ans, extra, rnd);
      q.limit += ans.length * 2;
      return q;
    }
    if (kind === 'spell') {
      const mode = spellMode(it);
      q.prompt = it.he; q.promptLang = 'he'; q.mode = mode;
      if (mode === 'words') {
        const ans = tokens(it.en);
        const same = words.filter(w => w.en !== it.en && it.group && w.group === it.group).map(w => w.en);
        const rest = words.filter(w => w.en !== it.en).map(w => w.en);
        let extra = extraWords(ans, same, tier >= 3 ? 3 : 2, rnd);
        if (extra.length < 2) extra = extra.concat(extraWords(ans.concat(extra), rest, 2 - extra.length, rnd));
        q.answer = ans; q.sep = ' ';
        q.tiles = tileSet(ans, extra, rnd);
      } else {
        const ans = it.en.split('');
        const abc = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(ch => low(it.en).indexOf(ch) < 0);
        const extra = tier >= 3 ? shuffle(abc, rnd).slice(0, 2) : [];
        q.answer = ans; q.sep = '';
        q.tiles = tileSet(ans, extra, rnd);
      }
      q.limit += q.answer.length;
      return q;
    }
    if (kind === 'say') { q.prompt = it.he; q.promptLang = 'he'; return q; }
    throw new Error('unknown kind ' + kind);
  }
  function buildPairs(entries, tier) {
    return { kind: 'pairs', entries, tier, limit: TIME.pairs[tier], entry: entries[0] };
  }
  /** Tiles the player tapped, in order → is it the answer? Equal tiles are interchangeable. */
  function checkTiles(q, chosen) {
    return chosen.length === q.answer.length && chosen.every((t, i) => t === q.answer[i]);
  }

  // ---------- battle ----------
  const BASE_HIT = 10;
  function damage(combo, fast) {
    return Math.round(BASE_HIT * (1 + Math.min(combo, 10) * 0.05) * (fast ? 1.5 : 1));
  }
  /**
   * opts: {stage, tier, stats, rnd, boss, hearts}. The monster has 100 HP
   * (a boss 220), so a battle is about 8–10 right answers.
   */
  function createBattle(opts) {
    const b = {
      stage: opts.stage, tier: opts.tier, stats: opts.stats || {}, rnd: opts.rnd, boss: !!opts.boss,
      maxHp: opts.boss ? 220 : 100, hp: 0, hearts: opts.hearts || 3, maxHearts: opts.hearts || 3,
      say: !!opts.say, combo: 0, bestCombo: 0, right: 0, wrong: 0, asked: 0, queue: [], lastKinds: [], pairsLeft: 0, done: false, won: false,
    };
    b.hp = b.maxHp;
    b.pool = stagePool(opts.stage);
    b.pairsLeft = (opts.tier < 3 && opts.stage.words.length >= 8) ? (opts.boss ? 2 : 1) : 0;
    return b;
  }
  function refill(b) {
    b.queue = pickEntries(b.pool, b.stats, 12, b.rnd);
  }
  function nextQuestion(b) {
    if (!b.queue.length) refill(b);
    b.asked++;
    if (b.pairsLeft > 0 && b.asked % 4 === 3) {
      const ws = pickEntries(b.pool.filter(e => !e.sent), b.stats, 12, b.rnd);
      const seenHe = {}, four = [];
      for (const e of ws) {
        if (seenHe[e.item.he]) continue;
        seenHe[e.item.he] = true; four.push(e);
        if (four.length === 4) break;
      }
      if (four.length === 4) { b.pairsLeft--; return buildPairs(four, b.tier); }
    }
    const entry = b.queue.shift();
    let kinds = kindsFor(entry, b.tier, { say: b.say });
    const n = b.lastKinds.length;
    if (n >= 2 && b.lastKinds[n - 1] === b.lastKinds[n - 2]) {
      const other = kinds.filter(k => k !== b.lastKinds[n - 1]);
      if (other.length) kinds = other;
    }
    const kind = kinds[Math.floor(b.rnd() * kinds.length)];
    b.lastKinds.push(kind);
    return buildQuestion(entry, kind, b.stage, b.tier, b.rnd);
  }
  /**
   * opts: {fast, scale (pairs = 0.5), noHeart, entry}. A wrong answer costs a
   * heart, and the item comes back three questions later.
   */
  function applyAnswer(b, q, ok, opts) {
    const o = opts || {};
    const res = { dmg: 0, crit: false, heartLost: false, done: false, won: false };
    if (b.done) return res;
    if (ok) {
      b.right++; b.combo++;
      if (b.combo > b.bestCombo) b.bestCombo = b.combo;
      res.crit = !!o.fast;
      res.dmg = Math.max(1, Math.round(damage(b.combo - 1, o.fast) * (o.scale || 1)));
      b.hp = Math.max(0, b.hp - res.dmg);
      if (b.hp === 0) { b.done = true; b.won = true; }
    } else {
      b.wrong++; b.combo = 0;
      if (!o.noHeart) { b.hearts--; res.heartLost = true; }
      const entry = o.entry || q.entry;
      if (q.kind !== 'pairs' && entry) b.queue.splice(Math.min(2, b.queue.length), 0, entry);
      if (b.hearts <= 0) { b.done = true; b.won = false; }
    }
    res.done = b.done; res.won = b.won;
    return res;
  }
  function rewards(b) {
    const xp = b.right * 2 + (b.won ? 15 * b.tier + (b.boss ? 30 : 0) : 0);
    const coins = b.won ? 8 * b.tier + 2 * b.hearts + (b.boss ? 20 : 0) : 2;
    return { xp, coins, stars: b.won ? b.tier : 0, flawless: b.won && b.hearts === b.maxHearts };
  }

  // ---------- arcade: play time and the wardrobe ----------
  /** Seconds of arcade time. Only English practice earns them. */
  const PLAY = { start: 90, rate: 8, perRight: 0, win: 0, chest: 0, gate: 0, cap: 600, overtime: 40 };
  /**
   * The exchange rate: about `n` minutes of practice pay one minute of play.
   * It assumes about five right answers a minute, a win every two minutes and one chest a day.
   */
  function setRate(n) {
    const r = Math.max(2, Math.min(20, Number(n) || 8));
    PLAY.rate = r; PLAY.perRight = 9 / r; PLAY.win = 24 / r; PLAY.chest = Math.round(160 / r); PLAY.gate = Math.max(2, Math.round(24 / r));
    return PLAY;
  }
  setRate(8);
  /** o = {right, won, weight}: weight < 1 for quick-fire modes such as blitz. */
  function playGain(o) { return Math.round(Math.max(0, Number(o.right) || 0) * PLAY.perRight * (o.weight || 1) + (o.won ? PLAY.win : 0)); }
  /** Adds play time up to the cap; returns the seconds really added. */
  function earnPlay(player, sec) {
    const have = Number(player.play) || 0;
    const add = Math.max(0, Math.min(Number(sec) || 0, PLAY.cap - have));
    player.play = have + add;
    return add;
  }
  function spendPlay(player, sec) { player.play = Math.max(0, (Number(player.play) || 0) - Math.max(0, Number(sec) || 0)); return player.play; }
  const WARDROBE = [
    { id: 'mint', slot: 'skin', price: 0, name: 'מנטה', color: '#46d9a0' },
    { id: 'coral', slot: 'skin', price: 40, name: 'אלמוג', color: '#ff6b5e' },
    { id: 'sky', slot: 'skin', price: 40, name: 'שמיים', color: '#5cb8ff' },
    { id: 'lilac', slot: 'skin', price: 60, name: 'לילך', color: '#b08cff' },
    { id: 'lemon', slot: 'skin', price: 60, name: 'לימון', color: '#ffd84d' },
    { id: 'pink', slot: 'skin', price: 80, name: 'מסטיק', color: '#ff8fc7' },
    { id: 'galaxy', slot: 'skin', price: 180, name: 'גלקסיה', color: '#3b2a7a' },
    { id: 'gold', slot: 'skin', price: 300, name: 'זהב', color: '#f2b705' },
    { id: 'bow', slot: 'hat', price: 40, name: 'פפיון' },
    { id: 'party', slot: 'hat', price: 50, name: 'כובע מסיבה' },
    { id: 'flower', slot: 'hat', price: 60, name: 'פרח' },
    { id: 'ears', slot: 'hat', price: 70, name: 'אוזני חתול' },
    { id: 'phones', slot: 'hat', price: 90, name: 'אוזניות' },
    { id: 'crown', slot: 'hat', price: 150, name: 'כתר' },
    { id: 'halo', slot: 'hat', price: 200, name: 'הילה' },
    { id: 'spark', slot: 'trail', price: 60, name: 'נצנצים' },
    { id: 'hearts', slot: 'trail', price: 100, name: 'לבבות' },
    { id: 'rainbow', slot: 'trail', price: 160, name: 'קשת' },
  ];
  function wardrobeItem(id) { for (const it of WARDROBE) if (it.id === id) return it; return null; }
  /** Tap on a wardrobe item: buy it, put it on, or take it off. → 'bought' | 'worn' | 'off' | 'poor' | 'none' */
  function wear(player, id) {
    const it = wardrobeItem(id), a = player.arcade;
    if (!it) return 'none';
    const mine = it.price === 0 || a.owned[id];
    if (!mine) {
      if (player.coins < it.price) return 'poor';
      player.coins -= it.price; a.owned[id] = 1; a[it.slot] = id;
      return 'bought';
    }
    if (a[it.slot] === id && it.slot !== 'skin') { a[it.slot] = ''; return 'off'; }
    a[it.slot] = id;
    return 'worn';
  }
  /** Things that change how a game plays. Bought once with coins. */
  const UPGRADES = [
    { id: 'run_magnet', game: 'run', price: 100, name: 'מגנט חזק', desc: 'המגנט מחזיק פי שניים זמן' },
    { id: 'run_shield', game: 'run', price: 120, name: 'מגן בהתחלה', desc: 'כל ריצה מתחילה עם מגן' },
    { id: 'run_double', game: 'run', price: 200, name: 'כוכבים כפולים', desc: 'כל כוכב שווה פי שניים' },
    { id: 'hop_wide', game: 'hop', price: 90, name: 'במות רחבות', desc: 'כל הבמות קצת יותר גדולות' },
    { id: 'hop_net', game: 'hop', price: 120, name: 'רשת ביטחון', desc: 'פספוס אחד בכל משחק לא נחשב' },
    { id: 'jump_double', game: 'jump', price: 100, name: 'קפיצה כפולה', desc: 'עוד קפיצה באוויר' },
    { id: 'jump_glide', game: 'jump', price: 130, name: 'מטרייה', desc: 'להחזיק קפיצה באוויר כדי לרחף לאט' },
    { id: 'jump_giant', game: 'jump', price: 160, name: 'ענק', desc: 'כפתור שהופך אותך לענק שמרסק הכול' },
    { id: 'jump_zone', game: 'jump', price: 220, name: 'שער תלת־ממד', desc: 'שערים סודיים לגשר קשת בתלת־ממד' },
    { id: 'food_steady', game: 'food', price: 90, name: 'יד יציבה', desc: 'המרכיב זז לאט יותר' },
    { id: 'food_pancake', game: 'food', price: 150, name: 'מגדל פנקייקים', desc: 'הזמנות חדשות: פנקייקים עם תוספות' },
    { id: 'food_gold', game: 'food', price: 200, name: 'צלחת זהב', desc: 'כל מנה שווה פי שניים נקודות' },
  ];
  function upgradeItem(id) { for (const it of UPGRADES) if (it.id === id) return it; return null; }
  /** → 'bought' | 'have' | 'poor' | 'none' */
  function buyUpgrade(player, id) {
    const it = upgradeItem(id), a = player.arcade;
    if (!it) return 'none';
    if (a.up[id]) return 'have';
    if (player.coins < it.price) return 'poor';
    player.coins -= it.price; a.up[id] = 1;
    return 'bought';
  }
  function reviveCost(n) { return 15 + 15 * (Number(n) || 0); }
  /** A mini question for the games: a Hebrew word and three short English options. */
  function wordGate(world, rnd) {
    const pool = [];
    world.stages.forEach(s => (s.words || []).forEach(w => { if (w.en && w.he && w.en.length <= 12 && w.en.indexOf(' ') < 0) pool.push(w); }));
    const pick = shuffle(pool, rnd);
    const right = pick[0], options = [right.en], hes = [right.he];
    for (let i = 1; i < pick.length && options.length < 3; i++) {
      if (options.indexOf(pick[i].en) < 0 && hes.indexOf(pick[i].he) < 0) { options.push(pick[i].en); hes.push(pick[i].he); }
    }
    const mixed = shuffle(options, rnd);
    return { he: right.he, en: right.en, options: mixed, correct: mixed.indexOf(right.en) };
  }

  // ---------- player progress ----------
  function levelInfo(xp) {
    let level = 1, need = 40, left = Math.max(0, Number(xp) || 0);
    while (left >= need) { left -= need; level++; need = 40 + 20 * (level - 1); }
    return { level, into: left, need };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /** streak = {last: 'YYYY-MM-DD', n}. Playing on the next day adds one; a gap starts over. */
  function bumpStreak(streak, now) {
    const today = dayKey(now);
    const s = streak && streak.last ? streak : { last: '', n: 0 };
    if (s.last === today) return { last: today, n: s.n || 1 };
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return { last: today, n: s.last === dayKey(y) ? (s.n || 0) + 1 : 1 };
  }
  function newPlayer(name, gender) {
    return {
      name, gender: gender === 'male' ? 'male' : 'female', coins: 30, xp: 0,
      items: { fifty: 1, freeze: 1, heart: 1 }, stages: {}, bosses: {}, stats: {}, blitz: {},
      streak: { last: '', n: 0 }, world: '', sound: true, relaxed: false, mic: true,
      scenes: {}, daily: { day: '', done: {}, claimed: false },
      play: PLAY.start, arcade: { skin: 'mint', hat: '', trail: '', owned: {}, best: {}, up: {}, jump: { lvl: 0, gems: {} } },
    };
  }
  /** Anything read from storage → a whole player; junk becomes defaults. */
  function cleanPlayer(raw, name, gender) {
    const p = newPlayer(name, gender);
    if (!raw || typeof raw !== 'object') return p;
    if (raw.gender === 'male' || raw.gender === 'female') p.gender = raw.gender;
    if (Number(raw.coins) >= 0) p.coins = Math.floor(Number(raw.coins));
    if (Number(raw.xp) >= 0) p.xp = Math.floor(Number(raw.xp));
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : null;
    if (obj(raw.items)) for (const k of Object.keys(p.items)) if (Number(raw.items[k]) >= 0) p.items[k] = Math.floor(Number(raw.items[k]));
    for (const k of ['stages', 'bosses', 'stats', 'blitz', 'scenes']) if (obj(raw[k])) p[k] = raw[k];
    if (obj(raw.streak) && typeof raw.streak.last === 'string') p.streak = { last: raw.streak.last, n: Number(raw.streak.n) || 0 };
    if (typeof raw.world === 'string') p.world = raw.world;
    if (raw.sound === false) p.sound = false;
    if (raw.relaxed === true) p.relaxed = true;
    if (raw.mic === false) p.mic = false;
    if (obj(raw.daily) && typeof raw.daily.day === 'string' && obj(raw.daily.done)) p.daily = { day: raw.daily.day, done: raw.daily.done, claimed: !!raw.daily.claimed };
    if (raw.play !== undefined && raw.play !== null && Number(raw.play) >= 0) p.play = Math.min(PLAY.cap, Number(raw.play));
    const a = obj(raw.arcade);
    if (a) {
      const owned = obj(a.owned) || {};
      for (const slot of ['skin', 'hat', 'trail']) {
        const it = wardrobeItem(a[slot]);
        if (it && it.slot === slot && (it.price === 0 || owned[it.id])) p.arcade[slot] = it.id;
      }
      for (const k of Object.keys(owned)) if (wardrobeItem(k) && owned[k]) p.arcade.owned[k] = 1;
      const up = obj(a.up) || {};
      for (const k of Object.keys(up)) if (upgradeItem(k) && up[k]) p.arcade.up[k] = 1;
      const best = obj(a.best) || {};
      for (const k of Object.keys(best)) if (Number(best[k]) > 0) p.arcade.best[k] = Math.floor(Number(best[k]));
      // the platform game: furthest level, and the big diamonds found in each level (3 bits)
      const j = obj(a.jump);
      if (j) {
        if (Number(j.lvl) > 0) p.arcade.jump.lvl = Math.min(999, Math.floor(Number(j.lvl)));
        const gems = obj(j.gems) || {};
        for (const k of Object.keys(gems)) if (/^\d{1,3}$/.test(k) && (Number(gems[k]) & 7)) p.arcade.jump.gems[k] = Number(gems[k]) & 7;
      }
    }
    return p;
  }
  function stageStars(player, sid) {
    const s = player.stages[sid];
    return s && Number(s.stars) > 0 ? Math.min(3, Number(s.stars)) : 0;
  }
  function worldStars(player, world) {
    let got = 0;
    for (const s of world.stages) got += stageStars(player, s.id);
    return { got, total: world.stages.length * 3, bossOpen: world.stages.every(s => stageStars(player, s.id) > 0) };
  }
  /** Every item the player currently gets wrong, as one merged stage. */
  function escapedStage(content, stats, now) {
    const all = [];
    content.worlds.forEach(w => w.stages.forEach(s => all.push(s)));
    const weak = mergeStages('escaped', 'המילים שברחו', all, (sid, it) => isDue(statOf(stats, sid, it.en), now));
    // wrong options need company: they come from the whole of each stage that has a weak item
    const touched = {};
    weak.words.concat(weak.sentences).forEach(it => { touched[it._sid] = true; });
    const full = mergeStages('escaped-all', '', all.filter(s => touched[s.id]));
    weak.allWords = full.words.length >= 4 ? full.words : mergeStages('x', '', all).words;
    weak.allSentences = full.sentences.length >= 4 ? full.sentences : mergeStages('x', '', all).sentences;
    weak.icon = '👻';
    return weak;
  }

  // ---------- speaking ----------
  const CONTRACT = { "i'm": 'i am', "can't": 'can not', cannot: 'can not', "won't": 'will not', "let's": 'let us', gonna: 'going to', wanna: 'want to', ok: 'okay' };
  function speechWords(s) {
    const out = [];
    for (let w of low(s).replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/)) {
      if (!w) continue;
      if (CONTRACT[w]) w = CONTRACT[w];
      else w = w.replace(/n't$/, ' not').replace(/'ll$/, ' will').replace(/'ve$/, ' have').replace(/'re$/, ' are').replace(/'d$/, ' would').replace(/'s$/, ' is');
      w.replace(/'/g, '').split(' ').forEach(x => { if (x) out.push(x); });
    }
    return out;
  }
  function lcs(a, b) {
    const row = [];
    for (let j = 0; j <= b.length; j++) row.push(0);
    for (let i = 1; i <= a.length; i++) {
      let prev = 0;
      for (let j = 1; j <= b.length; j++) {
        const keep = row[j];
        row[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(row[j], row[j - 1]);
        prev = keep;
      }
    }
    return row[b.length];
  }
  /**
   * Did the learner say the target? heard = what the phone's recogniser
   * offered (several guesses). Short phrases must be exact; longer ones may
   * lose a word, because recognisers drop small words.
   */
  function speechMatch(target, heard) {
    const t = speechWords(target);
    let best = 0;
    for (const h of (heard || [])) {
      const hw = speechWords(h);
      if (!hw.length) continue;
      best = Math.max(best, lcs(t, hw) / t.length);
    }
    const need = t.length <= 2 ? 1 : t.length === 3 ? 0.66 : 0.75;
    return { ok: t.length > 0 && best >= need, score: best };
  }

  // ---------- scenes ----------
  function sceneBand(worldId) {
    if (worldId === 'A1' || worldId === 'A2' || worldId === 'g5') return 1;
    if (worldId === 'B1' || worldId === 'g8') return 2;
    return 3;
  }
  /**
   * The steps of a scene. Tier 1: hear it all, then questions. Tier 2: on my
   * lines (speaker B) choose the reply. Tier 3: on my lines say it.
   */
  function sceneScript(scene, tier, rnd) {
    const steps = [];
    const mine = scene.lines.filter(l => l.w === 'B').map(l => l.en);
    scene.lines.forEach((l, i) => {
      if (l.w !== 'B' || tier === 1) { steps.push({ type: 'hear', i }); return; }
      if (tier === 3) { steps.push({ type: 'say', i }); return; }
      const wrong = [];
      (l.wrong || []).concat(shuffle(mine, rnd)).forEach(x => { if (wrong.length < 2 && x !== l.en && wrong.indexOf(x) < 0) wrong.push(x); });
      const options = shuffle([l.en].concat(wrong), rnd);
      steps.push({ type: 'choose', i, options, correct: options.indexOf(l.en) });
    });
    if (tier === 1) (scene.quiz || []).forEach((q, k) => steps.push({ type: 'quiz', k }));
    return steps;
  }
  function sceneStars(player, id) {
    const s = player.scenes && player.scenes[id];
    return s && Number(s.stars) > 0 ? Math.min(3, Number(s.stars)) : 0;
  }

  // ---------- daily mission ----------
  function todayOf(player, now) {
    const day = dayKey(now);
    if (!player.daily || player.daily.day !== day) player.daily = { day, done: {}, claimed: false };
    return player.daily;
  }
  /** Three small steps a day: bring words back, one scene, one battle. */
  function dailyPlan(player, content, scenes, now) {
    const d = todayOf(player, now);
    const due = escapedStage(content, player.stats, now.getTime());
    const review = { id: 'review', done: !!d.done.review, kind: (due.words.length + due.sentences.length) >= 4 ? 'review' : 'blitz' };
    const band = sceneBand(player.world);
    const order = (scenes || []).filter(s => s.band === band).concat((scenes || []).filter(s => s.band !== band));
    const sc = order.filter(s => sceneStars(player, s.id) < 3)[0] || order[0] || null;
    const scene = { id: 'scene', done: !!d.done.scene, sceneId: sc ? sc.id : '', tier: sc ? Math.min(3, sceneStars(player, sc.id) + 1) : 1 };
    const world = content.worlds.filter(w => w.id === player.world)[0] || content.worlds[0];
    const st = world.stages.filter(s => stageStars(player, s.id) < 3)[0] || world.stages[0];
    const battle = { id: 'battle', done: !!d.done.battle, stageId: st.id, tier: Math.min(3, stageStars(player, st.id) + 1) };
    const steps = [review, scene, battle];
    return { day: d.day, steps, allDone: steps.every(s => s.done), claimed: d.claimed };
  }
  /** Marks a step done. True exactly once per day: when the third step lands — time for the chest. */
  function markDaily(player, id, now) {
    const d = todayOf(player, now);
    d.done[id] = true;
    if (d.done.review && d.done.scene && d.done.battle && !d.claimed) { d.claimed = true; return true; }
    return false;
  }

  const SHOP = { fifty: 15, freeze: 15, heart: 25 };

  const api = {
    hash, rng, shuffle, slug, localize, stagePool, mergeStages, needsWork, statOf, recordStat, stageProgress,
    pickEntries, kindsFor, canDo, buildQuestion, buildPairs, checkTiles, clozeText, damage, createBattle,
    nextQuestion, applyAnswer, rewards, levelInfo, dayKey, bumpStreak, newPlayer, cleanPlayer, stageStars,
    worldStars, escapedStage, SHOP, TIME, isDue, speechMatch, sceneBand, sceneScript, sceneStars, dailyPlan, markDaily,
    PLAY, setRate, UPGRADES, upgradeItem, buyUpgrade, playGain, earnPlay, spendPlay, WARDROBE, wardrobeItem, wear, reviveCost, wordGate,
  };
  if (typeof window !== 'undefined') window.WM = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
