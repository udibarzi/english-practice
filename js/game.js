/**
 * game.js — the screens of Word Monsters: players, map, battle, blitz,
 * album, shop. All rules live in engine.js; this file only draws and listens.
 *
 * English text always goes through en() (dir="ltr"); everything is escaped.
 * Old iPads: no `??`, no `?.`. Storage and tracking must never break a game.
 */
(function () {
  'use strict';
  const WM = window.WM, Monsters = window.Monsters, Sfx = window.Sfx, Mic = window.Mic;
  const Tracker = window.Tracker || null;
  const app = document.getElementById('app');

  // ---------- small helpers ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const en = (s, cls) => '<span dir="ltr" lang="en" class="en' + (cls ? ' ' + cls : '') + '">' + esc(s) + '</span>';
  const $ = (sel, root) => (root || app).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || app).querySelectorAll(sel));
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* keep playing */ } },
    json(k) { try { return JSON.parse(store.get(k)); } catch (e) { return null; } },
  };
  const track = fn => { try { if (Tracker && state.trackOn) fn(Tracker); } catch (e) { /* never break the game */ } };
  const stars = (n, of) => { let s = ''; for (let i = 1; i <= (of || 3); i++) s += '<i class="' + (i <= n ? 'on' : '') + '">★</i>'; return '<span class="stars">' + s + '</span>'; };

  const state = { raw: null, content: null, rawScenes: [], scenes: [], player: null, world: null, trackOn: false, timers: [], chest: '' };
  let B = null;       // the running battle
  let Z = null;       // the running blitz
  let SC = null;      // the running scene

  function later(fn, ms) { const id = setTimeout(fn, ms); state.timers.push(id); return id; }
  function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }

  // ---------- players ----------
  function trackerProfiles() { try { return Tracker ? Tracker.getProfiles() : []; } catch (e) { return []; } }
  function loadPlayers() {
    let list = store.json('wm_players');
    if (!Array.isArray(list)) list = [];
    list = list.filter(p => p && typeof p.name === 'string' && p.name);
    const tp = trackerProfiles();
    for (const p of tp) {
      const mine = list.filter(x => x.name === p.name)[0];
      if (mine) mine.gender = p.gender; else list.push({ name: p.name, gender: p.gender });
    }
    store.set('wm_players', JSON.stringify(list));
    return list;
  }
  function savePlayer() { store.set('wm_player__' + state.player.name, JSON.stringify(state.player)); }

  function selectPlayer(p) {
    const pl = WM.cleanPlayer(store.json('wm_player__' + p.name), p.name, p.gender);
    pl.gender = p.gender === 'male' ? 'male' : 'female';
    state.player = pl;
    state.content = WM.localize(state.raw, pl.gender);
    state.scenes = pl.gender !== 'male' ? state.rawScenes : state.rawScenes.map(sc => Object.assign({}, sc, { lines: sc.lines.map(l => l.heM ? Object.assign({}, l, { he: l.heM }) : l) }));
    Sfx.on = pl.sound;
    store.set('wm_current', p.name);
    const prof = trackerProfiles().filter(x => x.name === p.name)[0];
    state.trackOn = !!prof;
    track(T => { T.setCurrent(p.name); T.setPage({ topic: 'menu' }); });
    let wid = pl.world;
    if (!worldById(wid)) {
      const pos = store.json('tirgul_ladder__' + p.name);
      if (pos && worldById(pos.level)) wid = pos.level;
      else if (prof && worldById('g' + prof.grade)) wid = 'g' + prof.grade;
      else wid = state.content.worlds[0].id;
    }
    state.world = worldById(wid);
    pl.world = wid;
    showMap();
  }
  function worldById(id) { return state.content.worlds.filter(w => w.id === id)[0] || null; }
  function stageById(id) {
    for (const w of state.content.worlds) for (const s of w.stages) if (s.id === id) return { stage: s, world: w };
    return null;
  }
  function monsterOf(stage) {
    let i = 0;
    for (const w of state.raw.worlds) for (const s of w.stages) { if (s.id === stage.id) return { seed: s.id, name: Monsters.NAMES[i % Monsters.NAMES.length] }; i++; }
    return { seed: stage.id, name: 'רוח המילים' };
  }
  function bossOf(world) {
    const i = state.raw.worlds.map(w => w.id).indexOf(world.id);
    return { seed: 'boss-' + world.id, name: Monsters.BOSSES[i % Monsters.BOSSES.length] };
  }

  function showPlayers() {
    clearTimers();
    const list = loadPlayers();
    app.innerHTML = '<div class="screen players"><div class="logo">' + Monsters.svg('logo-1', { tier: 2 }) + '</div>' +
      '<h1 class="title">מפלצות המילים</h1><p class="sub">המפלצות חטפו את המילים באנגלית. מי מחזיר אותן?</p>' +
      '<div class="who-list">' + list.map((p, i) => {
        const pl = WM.cleanPlayer(store.json('wm_player__' + p.name), p.name, p.gender);
        return '<button class="who-card" data-i="' + i + '"><span class="avatar">' + esc(p.name.slice(0, 1)) + '</span><span class="who-name">' + esc(p.name) +
          '</span><span class="who-lvl">רמה ' + WM.levelInfo(pl.xp).level + '</span></button>';
      }).join('') + '<button class="who-card add" id="addPlayer"><span class="avatar">+</span><span class="who-name">שחקן חדש</span></button></div>' +
      '<form id="newPlayer" class="new-player hidden"><input id="npName" maxlength="20" placeholder="שם פרטי" autocomplete="off">' +
      '<div class="row"><button type="button" class="btn" data-g="female">👧 בת</button><button type="button" class="btn" data-g="male">👦 בן</button></div></form></div>';
    $$('.who-card[data-i]').forEach(b => b.onclick = () => { Sfx.unlock(); Sfx.tap(); selectPlayer(list[Number(b.dataset.i)]); });
    $('#addPlayer').onclick = () => { $('#newPlayer').classList.remove('hidden'); $('#npName').focus(); };
    $('#newPlayer').onsubmit = e => e.preventDefault();
    $$('#newPlayer [data-g]').forEach(b => b.onclick = () => {
      const name = $('#npName').value.trim().slice(0, 20);
      if (!name) { $('#npName').focus(); return; }
      const all = loadPlayers().filter(x => x.name !== name);
      const p = { name, gender: b.dataset.g };
      all.push(p);
      store.set('wm_players', JSON.stringify(all));
      Sfx.unlock();
      selectPlayer(p);
    });
  }

  // ---------- map ----------
  function hud() {
    const p = state.player, lv = WM.levelInfo(p.xp);
    return '<header class="hud"><button class="who" id="hudWho"><span class="avatar sm">' + esc(p.name.slice(0, 1)) + '</span></button>' +
      '<div class="lvl"><b>רמה ' + lv.level + '</b><div class="bar"><i style="width:' + Math.round(100 * lv.into / lv.need) + '%"></i></div></div>' +
      '<span class="chip" title="ימים ברצף">🔥 ' + (p.streak.n || 0) + '</span><button class="chip" id="coins">🪙 ' + p.coins + '</button>' +
      '<button class="icon-btn" id="hudSet" aria-label="הגדרות">⚙️</button></header>';
  }
  function tabs(active) {
    const weak = WM.escapedStage(state.content, state.player.stats, Date.now());
    const n = weak.words.length + weak.sentences.length;
    const t = (id, icon, label, badge) => '<button class="tab' + (active === id ? ' on' : '') + '" data-tab="' + id + '"><span class="tab-i">' + icon + '</span>' + label + (badge ? '<b class="badge">' + badge + '</b>' : '') + '</button>';
    return '<nav class="tabs">' + t('map', '🗺️', 'מפה') + t('scenes', '🎬', 'סצנות') + t('blitz', '⚡', 'בליץ') + t('escaped', '👻', 'חזרה', n > 30 ? '30+' : (n || '')) + t('album', '📖', 'אלבום') + '</nav>';
  }
  function bindChrome() {
    const w = $('#hudWho'); if (w) w.onclick = showPlayers;
    const s = $('#hudSet'); if (s) s.onclick = showSettings;
    const c = $('#coins'); if (c) c.onclick = showShop;
    $$('.tab').forEach(b => b.onclick = () => {
      Sfx.tap();
      const t = b.dataset.tab;
      if (t === 'map') showMap(); else if (t === 'scenes') showScenes(); else if (t === 'blitz') showBlitzIntro(); else if (t === 'escaped') showEscaped(); else if (t === 'album') showAlbum(); else showShop();
    });
  }
  function setHue() { document.documentElement.style.setProperty('--hue', state.world.hue); }

  function showMap() {
    clearTimers(); B = null; Z = null; SC = null;
    Sfx.stopSay(); Mic.stop();
    track(T => T.setPage({ topic: 'menu' }));
    const p = state.player, w = state.world;
    setHue();
    const ws = WM.worldStars(p, w);
    const boss = bossOf(w);
    const nodes = w.stages.map((s, i) => {
      const st = WM.stageStars(p, s.id);
      const m = monsterOf(s);
      return '<button class="node z' + (i % 4) + (st ? ' won' : '') + '" data-sid="' + s.id + '"><span class="node-mon">' + Monsters.svg(m.seed, { tier: Math.max(1, st) }) +
        '</span><span class="node-name">' + s.icon + ' ' + esc(s.name) + '</span>' + stars(st) + '</button>';
    }).join('');
    const bossNode = '<button class="node boss z' + (w.stages.length % 4) + (ws.bossOpen ? '' : ' locked') + (p.bosses[w.id] ? ' won' : '') + '" id="bossNode"><span class="node-mon">' +
      Monsters.svg(boss.seed, { tier: 3, boss: true, silhouette: !ws.bossOpen }) + '</span><span class="node-name">' + (p.bosses[w.id] ? '👑 ' : ws.bossOpen ? '⚔️ ' : '🔒 ') + esc(boss.name) + '</span>' +
      '<span class="node-hint">' + (ws.bossOpen ? 'קרב הבוס!' : 'נפתח אחרי כוכב בכל שלב') + '</span></button>';
    app.innerHTML = '<div class="screen map">' + hud() +
      '<nav class="worlds">' + state.content.worlds.map(x => '<button class="world-chip' + (x.id === w.id ? ' on' : '') + '" data-w="' + x.id + '">' + x.icon + ' ' + esc(x.name) + '</button>').join('') + '</nav>' +
      '<div class="world-head"><h1>' + w.icon + ' ' + esc(w.name) + '</h1><p>' + esc(w.desc) + '</p><div class="world-stars">⭐ ' + ws.got + ' / ' + ws.total + '</div></div>' +
      dailyCard() + '<div class="path">' + nodes + bossNode + '</div>' + tabs('map') + '</div>';
    bindChrome();
    bindDaily();
    $$('.world-chip').forEach(b => b.onclick = () => { Sfx.tap(); state.world = worldById(b.dataset.w); p.world = state.world.id; savePlayer(); showMap(); });
    $$('.node[data-sid]').forEach(b => b.onclick = () => { Sfx.tap(); openStage(stageById(b.dataset.sid).stage); });
    $('#bossNode').onclick = () => {
      if (!ws.bossOpen) { toast('קודם צריך כוכב אחד בכל שלב בעולם הזה'); return; }
      Sfx.tap();
      startBattle({ mode: 'boss', stage: WM.mergeStages('boss-' + w.id, boss.name, w.stages), tier: 2, boss: true, seed: boss.seed, name: boss.name, wid: w.id });
    };
    const on = $('.world-chip.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  // ---------- daily mission ----------
  function dailyCard() {
    const plan = WM.dailyPlan(state.player, state.content, state.scenes, new Date());
    const txt = { review: plan.steps[0].kind === 'review' ? ['👻', 'להחזיר מילים'] : ['⚡', 'סיבוב בליץ'], scene: ['🎬', 'סצנה אחת'], battle: ['⚔️', 'קרב אחד'] };
    return '<div class="daily' + (plan.allDone ? ' all' : '') + '"><div class="daily-h"><b>🎯 המשימה של היום</b><span>' + (plan.allDone ? 'הושלמה! 🎁' : '3 צעדים קטנים ← תיבת אוצר') + '</span></div><div class="daily-steps">' +
      plan.steps.map(s => '<button class="dstep' + (s.done ? ' done' : '') + '" data-d="' + s.id + '"><i>' + (s.done ? '✓' : txt[s.id][0]) + '</i>' + txt[s.id][1] + '</button>').join('') + '</div></div>';
  }
  function bindDaily() {
    const p = state.player;
    const plan = WM.dailyPlan(p, state.content, state.scenes, new Date());
    $$('.dstep').forEach(b => b.onclick = () => {
      Sfx.unlock(); Sfx.tap();
      const st = plan.steps.filter(x => x.id === b.dataset.d)[0];
      if (st.id === 'review') { if (st.kind === 'review') showEscaped(); else startBlitz(); }
      else if (st.id === 'scene') { const sc = state.scenes.filter(x => x.id === st.sceneId)[0]; if (sc) playScene(sc, st.tier); else showScenes(); }
      else { const f = stageById(st.stageId); const m = monsterOf(f.stage); startBattle({ mode: 'stage', stage: f.stage, tier: st.tier, seed: m.seed, name: m.name }); }
    });
  }
  /** Ticks a step of today's mission; the third one opens the chest. */
  function daily(id) {
    const p = state.player;
    if (!WM.markDaily(p, id, new Date())) return;
    const k = ['fifty', 'freeze', 'heart'][Math.floor(Math.random() * 3)];
    p.coins += 30; p.items[k]++;
    state.chest = k;
  }
  function showChest() {
    if (!state.chest) return;
    const icon = { fifty: '✂️ רמז', freeze: '🧊 הקפאה', heart: '❤️ לב' }[state.chest];
    state.chest = '';
    Sfx.win();
    const sh = sheet('<div class="chest">🎁</div><h2>המשימה של היום הושלמה!</h2><p class="sheet-sub">בתיבה: 🪙 30 ועוד ' + icon + '. מחר מחכה משימה חדשה.</p><button class="btn big primary" id="okChest">יש!</button>');
    $('#okChest', sh.el).onclick = sh.close;
  }

  // ---------- speaking ----------
  /**
   * "Say it in English". With a working microphone the phone checks it; two
   * misses, or no microphone, switch to: say it aloud, see the answer, judge
   * yourself. play() plays the model recording. done(ok) is called once.
   */
  function sayWidget(box, target, play, done) {
    let tries = 0, over = false;
    const fin = ok => { if (over) return; over = true; Mic.stop(); done(ok); };
    function drawSelf(note) {
      box.innerHTML = '<div class="say">' + (note ? '<div class="say-note">' + note + '</div>' : '') + '<div class="say-msg">אומרים בקול רם באנגלית, ואז בודקים</div><button class="btn big primary" id="sayShow">👀 להראות את התשובה</button></div>';
      $('#sayShow', box).onclick = () => {
        box.innerHTML = '<div class="say"><div class="say-ans">' + en(target) + ' <button class="spk-in" id="sayPlay">🔊</button></div><div class="row"><button class="btn" id="sayNo">✗ עוד לא</button><button class="btn good" id="sayYes">✓ אמרתי נכון</button></div></div>';
        play();
        $('#sayPlay', box).onclick = play;
        $('#sayYes', box).onclick = () => fin(true);
        $('#sayNo', box).onclick = () => fin(false);
      };
    }
    function drawMic(msg) {
      box.innerHTML = '<div class="say"><button class="mic" id="micBtn" aria-label="מיקרופון">🎤</button><div class="say-msg" id="sayMsg">' + (msg || 'לוחצים ואומרים באנגלית') + '</div><button class="link-btn" id="noMic">בלי מיקרופון</button></div>';
      $('#noMic', box).onclick = () => { Mic.stop(); drawSelf(); };
      $('#micBtn', box).onclick = () => {
        const btn = $('#micBtn', box);
        if (!btn || btn.classList.contains('on')) return;
        Sfx.stopSay();
        btn.classList.add('on');
        $('#sayMsg', box).textContent = 'מקשיב…';
        Mic.listen(heard => {
          if (over) return;
          const m = WM.speechMatch(target, heard);
          const first = heard.filter(h => h)[0] || '';
          if (m.ok) { box.innerHTML = '<div class="say"><div class="say-ok">✓ ' + en(first) + '</div></div>'; fin(true); return; }
          tries++;
          const h = first ? 'שמעתי: ' + en('“' + first + '”') : 'לא שמעתי';
          if (tries >= 2) drawSelf(h + ' — בודקים לבד'); else drawMic(h + '. עוד ניסיון');
        }, () => {
          if (over) return;
          if (Mic.broken) drawSelf('המיקרופון לא זמין כאן — בודקים לבד'); else drawMic('לא שמעתי. עוד ניסיון');
        });
      };
    }
    if (Mic.usable()) drawMic(); else drawSelf();
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 2200);
  }
  function sheet(html) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = '<div class="sheet">' + html + '</div>';
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    function close() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    document.body.appendChild(wrap);
    return { el: wrap, close };
  }

  const TIERS = [null,
    { label: 'קל', what: 'מזהים את המילה' },
    { label: 'בינוני', what: 'משלימים ובונים משפטים' },
    { label: 'קשה', what: 'בונים לבד מעברית' }];

  function openStage(stage) {
    const p = state.player, m = monsterOf(stage), st = WM.stageStars(p, stage.id), pr = WM.stageProgress(stage, p.stats);
    const sh = sheet('<button class="sheet-x" aria-label="סגירה">✕</button><div class="sheet-mon">' + Monsters.svg(m.seed, { tier: Math.max(1, st) }) + '</div>' +
      '<h2>' + esc(m.name) + '</h2><p class="sheet-sub">שומר על: ' + stage.icon + ' ' + esc(stage.name) + '</p>' +
      '<div class="prog"><div class="bar"><i style="width:' + Math.round(100 * pr.known / pr.total) + '%"></i></div><span>' + pr.known + ' / ' + pr.total + ' מילים ומשפטים הוחזרו</span></div>' +
      '<div class="tiers">' + [1, 2, 3].map(t => '<button class="tier-btn t' + t + (st >= t ? ' done' : '') + '" data-t="' + t + '">' + stars(t) + '<b>' + TIERS[t].label + '</b><span>' + TIERS[t].what + '</span>' + (st >= t ? '<em>✓</em>' : '') + '</button>').join('') + '</div>' +
      '<button class="link-btn" id="study">📖 להציץ במילים לפני הקרב</button>');
    $('.sheet-x', sh.el).onclick = sh.close;
    $$('.tier-btn', sh.el).forEach(b => b.onclick = () => { sh.close(); Sfx.unlock(); startBattle({ mode: 'stage', stage, tier: Number(b.dataset.t), seed: m.seed, name: m.name }); });
    $('#study', sh.el).onclick = () => { sh.close(); showStudy(stage); };
  }

  function showStudy(stage) {
    clearTimers();
    const p = state.player;
    track(T => T.setPage({ topic: stage.id, level: 'game', mode: 'study' }));
    const row = (it, sent) => {
      const s = WM.statOf(p.stats, stage.id, it.en);
      const dot = !s ? 'new' : WM.needsWork(s) ? 'weak' : 'ok';
      return '<button class="study-row' + (sent ? ' sent' : '') + '" data-en="' + esc(it.en) + '"><i class="dot ' + dot + '"></i>' + en(it.en) + '<span class="he">' + esc(it.he) + '</span><span class="spk">🔊</span></button>';
    };
    app.innerHTML = '<div class="screen study"><header class="subhead"><button class="back" id="back">→</button><h1>' + stage.icon + ' ' + esc(stage.name) + '</h1></header>' +
      '<p class="hint">נוגעים בשורה כדי לשמוע. 🟢 הוחזרה · 🔴 ברחה · ⚪ חדשה</p>' +
      (stage.words.length ? '<h2>מילים</h2>' + stage.words.map(w => row(w, false)).join('') : '') +
      (stage.sentences.length ? '<h2>משפטים</h2>' + stage.sentences.map(w => row(w, true)).join('') : '') +
      '<button class="btn big primary" id="fight">⚔️ לקרב!</button></div>';
    $('#back').onclick = showMap;
    $('#fight').onclick = () => { showMap(); openStage(stage); };
    $$('.study-row').forEach(b => b.onclick = () => Sfx.say(b.dataset.en));
    window.scrollTo(0, 0);
  }

  // ---------- battle ----------
  const LABEL = {
    'pick-he': 'מה הפירוש?', 'listen': 'מה שומעים?', 'pick-en': 'איך אומרים באנגלית?', 'sent-he': 'מה פירוש המשפט?',
    'cloze': 'מה חסר?', 'build': 'בנו את המשפט באנגלית', 'pairs': 'מצאו את הזוגות',
  };

  function startBattle(cfg) {
    clearTimers();
    Sfx.stopSay();
    const p = state.player;
    const b = WM.createBattle({ stage: cfg.stage, tier: cfg.tier, stats: p.stats, rnd: WM.rng((Date.now() ^ WM.hash(cfg.seed)) >>> 0), boss: cfg.boss, say: p.mic });
    B = { cfg, b, q: null, missed: [], elapsed: 0, frozen: false, running: false, lock: false, startXp: p.xp };
    track(T => { T.setPage({ topic: cfg.mode === 'stage' ? cfg.stage.id : 'game-' + cfg.mode, level: 'game', mode: 'tier' + cfg.tier }); T.session(); });
    app.innerHTML = '<div class="screen battle' + (cfg.boss ? ' is-boss' : '') + '"><header class="bhud"><button class="icon-btn" id="quit" aria-label="יציאה">✕</button>' +
      '<div id="hearts" class="hearts"></div><div id="combo" class="combo"></div></header>' +
      '<div class="arena"><div class="mon-name">' + esc(cfg.name) + ' ' + stars(cfg.tier, cfg.tier) + '</div>' +
      '<div class="hpbar"><i id="hp"></i><span id="hpTxt"></span></div>' +
      '<div class="mon" id="mon">' + Monsters.svg(cfg.seed, { tier: cfg.tier, boss: cfg.boss }) + '</div>' +
      '<div class="charge' + (p.relaxed ? ' off' : '') + '"><i id="charge"></i></div></div>' +
      '<div class="qcard" id="qcard"></div><div class="answers" id="answers"></div><div class="powers" id="powers"></div></div>';
    $('#quit').onclick = () => {
      B.running = false;
      const sh = sheet('<h2>לצאת מהקרב?</h2><p class="sheet-sub">המפלצת תברח והקרב לא ייספר.</p><div class="row"><button class="btn" id="stay">להמשיך בקרב</button><button class="btn danger" id="leave">לצאת</button></div>');
      $('#stay', sh.el).onclick = () => { sh.close(); if (B && !B.lock) B.running = true; };
      $('#leave', sh.el).onclick = () => { sh.close(); showMap(); };
    };
    drawHud();
    nextQ();
  }
  function tick() {
    if (!B) return;
    if (!B.running || B.frozen || state.player.relaxed || document.hidden) return;
    B.elapsed += 0.1;
    const c = $('#charge');
    if (!c) return;
    const f = Math.min(1, B.elapsed / B.q.limit);
    c.style.width = (f * 100) + '%';
    c.parentNode.classList.toggle('hot', f > 0.7);
    if (f >= 1) timeUp();
  }
  function drawHud() {
    const b = B.b;
    let h = '';
    for (let i = 0; i < b.maxHearts; i++) h += '<i class="' + (i < b.hearts ? 'on' : '') + '">❤️</i>';
    $('#hearts').innerHTML = h;
    $('#combo').innerHTML = b.combo >= 2 ? '<b>🔥 ×' + b.combo + '</b>' : '';
    $('#hp').style.width = (100 * b.hp / b.maxHp) + '%';
    $('#hpTxt').textContent = b.hp + ' / ' + b.maxHp;
    const it = state.player.items;
    const pw = (k, icon, label) => '<button class="power" data-p="' + k + '"' + (it[k] > 0 ? '' : ' disabled') + '><span>' + icon + '</span>' + label + '<b>' + it[k] + '</b></button>';
    $('#powers').innerHTML = pw('fifty', '✂️', 'רמז') + pw('freeze', '🧊', 'הקפאה') + pw('heart', '❤️', 'לב');
    $$('.power').forEach(x => x.onclick = () => usePower(x.dataset.p));
  }
  function monAnim(cls, mood) {
    const m = $('#mon');
    if (!m) return;
    if (mood) m.innerHTML = Monsters.svg(B.cfg.seed, { tier: B.cfg.tier, boss: B.cfg.boss, mood });
    m.classList.remove('hurt', 'attack', 'dead');
    void m.offsetWidth;
    m.classList.add(cls);
    if (mood && cls !== 'dead') later(() => { if (B && $('#mon')) $('#mon').innerHTML = Monsters.svg(B.cfg.seed, { tier: B.cfg.tier, boss: B.cfg.boss }); }, 550);
  }
  function floatText(text, cls) {
    const a = $('.arena');
    if (!a) return;
    const d = document.createElement('div');
    d.className = 'float ' + (cls || '');
    d.textContent = text;
    a.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 900);
  }

  function nextQ() {
    if (!B) return;
    const q = B.q = WM.nextQuestion(B.b);
    B.elapsed = 0; B.frozen = false; B.lock = false; B.running = true; B.chosen = []; B.pairMiss = 0; B.pairSel = null; B.pairLeft = 4;
    const ch = $('#charge'); ch.style.width = '0%'; ch.parentNode.classList.remove('hot', 'frozen');
    drawHud();
    const card = $('#qcard'), ans = $('#answers');
    card.className = 'qcard k-' + q.kind;
    if (q.kind === 'pairs') { drawPairs(q); return; }
    const it = q.entry.item;
    if (q.kind === 'say') {
      B.frozen = true; ch.parentNode.classList.add('frozen');
      card.innerHTML = '<div class="q-label">🎤 קריאת קרב — אומרים באנגלית, והמכה חזקה יותר</div><div class="q-he">' + esc(q.prompt) + '</div>';
      ans.className = 'answers';
      ans.innerHTML = '<div id="sayBox"></div>';
      sayWidget($('#sayBox'), it.en, () => Sfx.say(it.en), ok => resolve(ok));
      return;
    }
    if (q.options) {
      let body;
      if (q.kind === 'cloze') body = '<div class="q-en" dir="ltr" lang="en">' + esc(q.cloze.before) + '<span class="gap">?</span>' + esc(q.cloze.after) + '</div><div class="q-hint">' + esc(q.hint) + '</div>';
      else if (q.kind === 'listen') body = '<button class="big-spk" id="spk">🔊</button>';
      else if (q.promptLang === 'en') body = '<div class="q-en" dir="ltr" lang="en">' + esc(q.prompt) + ' <button class="spk-in" id="spk">🔊</button></div>';
      else body = '<div class="q-he">' + esc(q.prompt) + '</div>';
      card.innerHTML = '<div class="q-label">' + LABEL[q.kind] + '</div>' + body;
      const long = q.options.some(o => o.length > 16);
      ans.className = 'answers opts' + (long ? ' col' : '');
      ans.innerHTML = q.options.map((o, i) => '<button class="opt" data-i="' + i + '"' + (q.optLang === 'en' ? ' dir="ltr" lang="en"' : '') + '>' + esc(o) + '</button>').join('');
      $$('.opt').forEach(x => x.onclick = () => {
        if (B.lock) return;
        const i = Number(x.dataset.i);
        x.classList.add(i === q.correct ? 'right' : 'wrong');
        if (i !== q.correct) $$('.opt')[q.correct].classList.add('right');
        resolve(i === q.correct);
      });
      const spk = $('#spk');
      if (spk) spk.onclick = () => Sfx.say(it.en);
      if (q.kind === 'listen') Sfx.say(it.en);
    } else {
      const label = q.kind === 'build' ? LABEL.build : (q.mode === 'words' ? 'בנו את הביטוי באנגלית' : 'אייתו באנגלית');
      card.innerHTML = '<div class="q-label">' + label + '</div><div class="q-he">' + esc(q.prompt) + '</div>';
      ans.className = 'answers tiles' + (q.sep === '' ? ' letters' : '');
      ans.innerHTML = '<div class="slots" id="slots" dir="ltr" lang="en"></div><div class="pool" id="pool" dir="ltr" lang="en"></div><button class="btn primary check" id="check" disabled>בדיקה ✔</button>';
      drawTiles();
      $('#check').onclick = () => {
        if (B.lock) return;
        const ok = WM.checkTiles(q, B.chosen.map(id => q.tiles[id].t));
        $('#slots').classList.add(ok ? 'right' : 'wrong');
        resolve(ok);
      };
    }
  }
  function drawTiles() {
    const q = B.q;
    const tile = (id, where) => '<button class="tile" data-id="' + id + '" data-w="' + where + '">' + esc(q.tiles[id].t) + '</button>';
    $('#slots').innerHTML = B.chosen.map(id => tile(id, 's')).join('') || '<span class="slots-empty">…</span>';
    $('#pool').innerHTML = q.tiles.map(t => B.chosen.indexOf(t.id) >= 0 ? '<span class="tile ghost">' + esc(t.t) + '</span>' : tile(t.id, 'p')).join('');
    $('#check').disabled = B.chosen.length !== q.answer.length;
    $$('#answers .tile[data-id]').forEach(x => x.onclick = () => {
      if (B.lock) return;
      const id = Number(x.dataset.id);
      if (x.dataset.w === 'p') B.chosen.push(id); else B.chosen = B.chosen.filter(y => y !== id);
      Sfx.tap();
      drawTiles();
    });
  }
  function drawPairs(q) {
    $('#qcard').innerHTML = '<div class="q-label">' + LABEL.pairs + '</div>';
    const rnd = B.b.rnd;
    const left = WM.shuffle(q.entries.map((e, i) => i), rnd), right = WM.shuffle(q.entries.map((e, i) => i), rnd);
    const ans = $('#answers');
    ans.className = 'answers pairs';
    ans.innerHTML = '<div class="pcol" dir="ltr">' + left.map(i => '<button class="pair en" lang="en" data-s="en" data-i="' + i + '">' + esc(q.entries[i].item.en) + '</button>').join('') + '</div>' +
      '<div class="pcol">' + right.map(i => '<button class="pair" data-s="he" data-i="' + i + '">' + esc(q.entries[i].item.he) + '</button>').join('') + '</div>';
    $$('.pair').forEach(x => x.onclick = () => pairTap(x));
  }
  function pairTap(x) {
    if (!B || B.lock || x.classList.contains('done')) return;
    const q = B.q, sel = B.pairSel;
    if (!sel || sel.dataset.s === x.dataset.s) {
      if (sel) sel.classList.remove('sel');
      B.pairSel = x; x.classList.add('sel'); Sfx.tap();
      return;
    }
    B.pairSel = null; sel.classList.remove('sel');
    const ok = sel.dataset.i === x.dataset.i;
    const enBtn = sel.dataset.s === 'en' ? sel : x;
    const entry = q.entries[Number(enBtn.dataset.i)];
    if (ok) {
      sel.classList.add('done'); x.classList.add('done');
      B.pairLeft--;
      hitMonster(entry, { scale: 0.5, fast: false, pair: true });
      if (B.b.done) return finishSoon();
      if (B.pairLeft === 0) { B.lock = true; B.running = false; later(nextQ, 500); }
    } else {
      [sel, x].forEach(el => { el.classList.add('bad'); setTimeout(() => el.classList.remove('bad'), 400); });
      const res = WM.applyAnswer(B.b, q, false, { noHeart: B.pairMiss > 0, entry });
      B.pairMiss++;
      record(entry, false, 'pairs');
      if (B.missed.indexOf(entry.item) < 0) B.missed.push(entry.item);
      Sfx.wrong(); Sfx.buzz(80);
      if (res.heartLost) { monAnim('attack'); flashHurt(); }
      drawHud();
      if (res.done) finishSoon();
    }
  }

  function record(entry, ok, kind) {
    WM.recordStat(state.player.stats, entry.sid, entry.item.en, ok, Date.now());
    track(T => T.answer({ kind: 'game-' + kind, item: entry.item.en, correct: ok }));
  }
  function flashHurt() {
    const s = $('.screen');
    if (!s) return;
    s.classList.remove('ouch'); void s.offsetWidth; s.classList.add('ouch');
  }
  function hitMonster(entry, o) {
    const q = B.q;
    const res = WM.applyAnswer(B.b, q, true, { fast: o.fast, scale: o.scale });
    if (!o.noStat) record(entry, true, q.kind);
    if (res.crit) { Sfx.crit(); Sfx.buzz(60); } else if (o.pair) Sfx.pair(); else { Sfx.hit(); Sfx.buzz(30); }
    floatText('-' + res.dmg + (res.crit ? ' ⚡' : ''), res.crit ? 'crit' : '');
    monAnim(res.won ? 'dead' : 'hurt', 'hurt');
    drawHud();
    return res;
  }
  function resolve(ok) {
    if (!B || B.lock) return;
    B.lock = true; B.running = false;
    const q = B.q, entry = q.entry, it = entry.item, p = state.player;
    const sentence = entry.sent;
    if (ok) {
      const fast = !p.relaxed && !B.frozen && B.elapsed < 0.4 * q.limit;
      const res = hitMonster(entry, { fast, scale: q.kind === 'say' ? 1.5 : 1 });
      if (q.kind === 'cloze') { const g = $('.gap'); if (g) { g.textContent = q.cloze.blank; g.classList.add('filled'); } }
      let n = 0;
      const go = () => { if (++n === 2) { if (res.done) finish(); else nextQ(); } };
      later(go, res.done ? 900 : 650);
      Sfx.say(it.en, go, sentence ? 3200 : 1800);
    } else {
      const res = WM.applyAnswer(B.b, q, false);
      record(entry, false, q.kind);
      if (B.missed.indexOf(it) < 0) B.missed.push(it);
      Sfx.wrong(); Sfx.buzz(120);
      monAnim('attack'); flashHurt();
      drawHud();
      if (q.kind === 'say') later(() => { if (res.done) finish(); else nextQ(); }, 700); else reveal(it, res.done);
    }
  }
  function reveal(it, done) {
    const ans = $('#answers');
    const box = document.createElement('div');
    box.className = 'reveal';
    box.innerHTML = '<div class="reveal-t">התשובה הנכונה</div><div class="reveal-en">' + en(it.en) + ' <button class="spk-in" id="rspk">🔊</button></div><div class="reveal-he">' + esc(it.he) + '</div><button class="btn primary" id="cont">' + (done ? 'סיום' : 'הבנתי, ממשיכים ←') + '</button>';
    ans.appendChild(box);
    $('#powers').innerHTML = '';
    Sfx.say(it.en);
    $('#rspk').onclick = () => Sfx.say(it.en);
    $('#cont').onclick = () => { Sfx.stopSay(); if (done) finish(); else nextQ(); };
    if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
  }
  function timeUp() {
    if (!B || B.lock) return;
    const q = B.q;
    if (q.kind === 'pairs') {
      B.lock = true; B.running = false;
      const res = WM.applyAnswer(B.b, q, false, { noHeart: B.pairMiss > 0 });
      Sfx.wrong(); monAnim('attack'); flashHurt(); drawHud();
      floatText('נגמר הזמן!', 'bad');
      if (res.done) finishSoon(); else later(nextQ, 900);
      return;
    }
    floatText('נגמר הזמן!', 'bad');
    if (q.options) $$('.opt')[q.correct].classList.add('right');
    resolve(false);
  }
  function usePower(k) {
    const p = state.player, q = B.q, b = B.b;
    if (!B || B.lock || !(p.items[k] > 0)) return;
    if (k === 'heart') { if (b.hearts >= b.maxHearts) { toast('הלבבות מלאים'); return; } b.hearts++; }
    else if (k === 'freeze') { if (p.relaxed || B.frozen) return; B.frozen = true; $('.charge').classList.add('frozen'); }
    else if (q.kind === 'say') return;
    else if (q.options) {
      const wrong = $$('.opt').filter(x => Number(x.dataset.i) !== q.correct && !x.disabled);
      if (wrong.length < 2) return;
      WM.shuffle(wrong, b.rnd).slice(0, wrong.length - 1).forEach(x => { x.disabled = true; x.classList.add('gone'); });
    } else if (q.kind === 'pairs') {
      const open = $$('.pair.en').filter(x => !x.classList.contains('done'))[0];
      if (!open) return;
      const mate = $$('.pair').filter(x => x.dataset.s === 'he' && x.dataset.i === open.dataset.i)[0];
      open.classList.add('done'); mate.classList.add('done');
      B.pairLeft--;
      hitMonster(q.entries[Number(open.dataset.i)], { scale: 0.5, pair: true, noStat: true });
      if (b.done) finishSoon(); else if (B.pairLeft === 0) { B.lock = true; B.running = false; later(nextQ, 500); }
    } else {
      let i = 0;
      while (i < B.chosen.length && q.tiles[B.chosen[i]].t === q.answer[i]) i++;
      if (i >= q.answer.length) return;
      B.chosen = B.chosen.slice(0, i);
      const t = q.tiles.filter(x => B.chosen.indexOf(x.id) < 0 && x.t === q.answer[i])[0];
      B.chosen.push(t.id);
      drawTiles();
    }
    p.items[k]--;
    Sfx.power();
    savePlayer();
    drawHud();
  }
  function finishSoon() { B.lock = true; B.running = false; later(finish, 900); }

  function finish() {
    if (!B) return;
    const p = state.player, b = B.b, cfg = B.cfg, r = WM.rewards(b);
    const before = WM.levelInfo(p.xp).level;
    p.coins += r.coins; p.xp += r.xp;
    p.streak = WM.bumpStreak(p.streak, new Date());
    let fresh = false;
    if (b.won && cfg.mode === 'stage') {
      const old = WM.stageStars(p, cfg.stage.id);
      fresh = cfg.tier > old;
      const rec = p.stages[cfg.stage.id] || {};
      p.stages[cfg.stage.id] = { stars: Math.max(old, cfg.tier), wins: (Number(rec.wins) || 0) + 1 };
    }
    if (b.won && cfg.mode === 'boss') { fresh = !p.bosses[cfg.wid]; p.bosses[cfg.wid] = true; }
    const lvl = WM.levelInfo(p.xp).level;
    if (lvl > before) { p.coins += 10; p.items.heart++; }
    daily(cfg.mode === 'escaped' ? 'review' : 'battle');
    savePlayer();
    track(T => T.setPage({ topic: 'menu' }));
    const missed = B.missed.slice(0, 8);
    const missHtml = missed.length ? '<div class="missed"><h3>' + (b.won ? 'שווה לחזור על:' : 'המילים שהיא חטפה:') + '</h3>' + missed.map(it => '<button class="study-row" data-en="' + esc(it.en) + '">' + en(it.en) + '<span class="he">' + esc(it.he) + '</span><span class="spk">🔊</span></button>').join('') + '</div>' : '';
    const nextTier = cfg.mode === 'stage' && b.won && cfg.tier < 3;
    app.innerHTML = '<div class="screen result ' + (b.won ? 'win' : 'lose') + '">' + (b.won ? '<div class="confetti" id="confetti"></div>' : '') +
      '<h1>' + (b.won ? (cfg.boss ? '👑 הבוס הובס!' : 'ניצחון!') : 'המפלצת ברחה…') + '</h1>' +
      '<div class="res-mon">' + Monsters.svg(cfg.seed, { tier: cfg.tier, boss: cfg.boss, mood: b.won ? 'happy' : 'idle' }) + '</div>' +
      '<p class="res-line">' + (b.won ? (cfg.mode === 'escaped' ? 'המילים חזרו הביתה!' : (fresh ? '✨ חדש באלבום: ' : 'שוב באלבום: ') + '<b>' + esc(cfg.name) + '</b> ' + stars(cfg.tier, cfg.tier)) : 'לא נורא — בפעם הבאה תופסים אותה.') + '</p>' +
      '<div class="loot"><span>🪙 +' + r.coins + '</span><span>✨ +' + r.xp + ' XP</span>' + (b.bestCombo >= 3 ? '<span>🔥 רצף ' + b.bestCombo + '</span>' : '') + (r.flawless ? '<span>💎 בלי פספוס</span>' : '') + '</div>' +
      (lvl > before ? '<div class="levelup">⬆️ עלית לרמה ' + lvl + '! מתנה: 🪙 10 ועוד ❤️</div>' : '') + missHtml +
      '<div class="res-btns">' + (nextTier ? '<button class="btn big primary" id="next">לדרגה הבאה ' + stars(cfg.tier + 1, cfg.tier + 1) + '</button>' : '') +
      '<button class="btn big' + (nextTier ? '' : ' primary') + '" id="again">' + (b.won ? 'עוד קרב' : 'שוב!') + '</button><button class="btn big" id="home">למפה</button></div></div>';
    if (b.won) { Sfx.win(); confetti(); } else Sfx.lose();
    $$('.study-row').forEach(x => x.onclick = () => Sfx.say(x.dataset.en));
    const nx = $('#next');
    if (nx) nx.onclick = () => startBattle(Object.assign({}, cfg, { tier: cfg.tier + 1 }));
    $('#again').onclick = () => {
      if (cfg.mode === 'escaped') return showEscaped();
      startBattle(cfg);
    };
    $('#home').onclick = showMap;
    B = null;
    window.scrollTo(0, 0);
    showChest();
  }
  function confetti() {
    const c = $('#confetti');
    if (!c) return;
    const bits = ['⭐', '✨', '🎉', '💜', '🟡', '🔷', '🟢'];
    let h = '';
    for (let i = 0; i < 36; i++) h += '<i style="left:' + Math.round(Math.random() * 100) + '%;animation-delay:' + (Math.random() * 0.8).toFixed(2) + 's;animation-duration:' + (1.6 + Math.random() * 1.6).toFixed(2) + 's">' + bits[i % bits.length] + '</i>';
    c.innerHTML = h;
  }

  // ---------- escaped words ----------
  function showEscaped() {
    const st = WM.escapedStage(state.content, state.player.stats, Date.now());
    const n = st.words.length + st.sentences.length;
    if (n < 4) {
      clearTimers();
      app.innerHTML = '<div class="screen simple">' + hud() + '<div class="center-card"><div class="res-mon">' + Monsters.svg('escaped', { tier: 1, mood: 'happy' }) + '</div><h1>👻 חזרה</h1>' +
        '<p>לכאן מגיעות מילים שפספסת, ומילים שהגיע הזמן לחזור עליהן — אחרי יום, 3 ימים, שבוע… ככה הן נשארות בראש. כשיש לפחות 4, יוצאים לצוד אותן.</p><p class="big-num">' + n + ' / 4</p></div>' + tabs('escaped') + '</div>';
      bindChrome();
      return;
    }
    startBattle({ mode: 'escaped', stage: st, tier: 2, seed: 'escaped', name: 'רוח המילים' });
  }

  // ---------- blitz ----------
  function showBlitzIntro() {
    clearTimers();
    const p = state.player, w = state.world;
    app.innerHTML = '<div class="screen simple">' + hud() + '<div class="center-card"><div class="bolt">⚡</div><h1>בליץ — 60 שניות</h1>' +
      '<p>כמה מילים של ' + esc(w.name) + ' מספיקים בדקה? תשובה נכונה מגדילה את הרצף, טעות מורידה 3 שניות.</p>' +
      '<p class="big-num">שיא: ' + (Number(p.blitz[w.id]) || 0) + '</p><button class="btn big primary" id="go">יאללה!</button></div>' + tabs('blitz') + '</div>';
    bindChrome();
    $('#go').onclick = () => { Sfx.unlock(); startBlitz(); };
  }
  function startBlitz() {
    clearTimers();
    const w = state.world, p = state.player;
    const stage = WM.mergeStages('blitz-' + w.id, 'בליץ', w.stages);
    const pool = WM.stagePool(stage).filter(e => !e.sent);
    Z = { stage, pool, rnd: WM.rng(Date.now() >>> 0), left: 60, score: 0, combo: 0, right: 0, wrong: 0, queue: [], lock: false, wid: w.id };
    track(T => { T.setPage({ topic: 'game-blitz', level: 'game', mode: w.id }); T.session(); });
    app.innerHTML = '<div class="screen blitz"><header class="bhud"><button class="icon-btn" id="quit">✕</button><div class="z-score">⚡ <b id="zs">0</b></div><div id="combo" class="combo"></div></header>' +
      '<div class="charge big"><i id="zt" style="width:100%"></i></div><div class="z-time" id="ztxt">60</div>' +
      '<div class="qcard" id="qcard"></div><div class="answers opts" id="answers"></div></div>';
    $('#quit').onclick = () => { clearInterval(Z.ticker); showMap(); };
    Z.ticker = setInterval(() => {
      if (!Z || document.hidden) return;
      Z.left -= 0.1;
      const t = $('#zt');
      if (!t) return;
      t.style.width = Math.max(0, Z.left / 60 * 100) + '%';
      $('#ztxt').textContent = Math.max(0, Math.ceil(Z.left));
      if (Z.left <= 0) endBlitz();
    }, 100);
    blitzQ();
  }
  function blitzQ() {
    if (!Z) return;
    if (!Z.queue.length) Z.queue = WM.pickEntries(Z.pool, state.player.stats, 20, Z.rnd);
    const entry = Z.queue.shift();
    const q = Z.q = WM.buildQuestion(entry, Z.rnd() < 0.5 ? 'pick-he' : 'pick-en', Z.stage, 2, Z.rnd);
    Z.lock = false;
    $('#qcard').innerHTML = q.promptLang === 'en' ? '<div class="q-en" dir="ltr" lang="en">' + esc(q.prompt) + '</div>' : '<div class="q-he">' + esc(q.prompt) + '</div>';
    const long = q.options.some(o => o.length > 16);
    const ans = $('#answers');
    ans.className = 'answers opts' + (long ? ' col' : '');
    ans.innerHTML = q.options.map((o, i) => '<button class="opt" data-i="' + i + '"' + (q.optLang === 'en' ? ' dir="ltr" lang="en"' : '') + '>' + esc(o) + '</button>').join('');
    $$('.opt').forEach(x => x.onclick = () => {
      if (!Z || Z.lock) return;
      Z.lock = true;
      const ok = Number(x.dataset.i) === q.correct;
      WM.recordStat(state.player.stats, entry.sid, entry.item.en, ok, Date.now());
      track(T => T.answer({ kind: 'game-blitz', item: entry.item.en, correct: ok }));
      if (ok) {
        Z.right++; Z.score += 10 + 2 * Math.min(Z.combo, 10); Z.combo++;
        x.classList.add('right'); Sfx.pair();
        later(blitzQ, 140);
      } else {
        Z.wrong++; Z.combo = 0; Z.left -= 3;
        x.classList.add('wrong'); $$('.opt')[q.correct].classList.add('right');
        Sfx.wrong(); Sfx.buzz(80);
        later(blitzQ, 900);
      }
      $('#zs').textContent = Z.score;
      $('#combo').innerHTML = Z.combo >= 2 ? '<b>🔥 ×' + Z.combo + '</b>' : '';
    });
  }
  function endBlitz() {
    const p = state.player, z = Z;
    clearInterval(z.ticker); clearTimers();
    Z = null;
    const best = Number(p.blitz[z.wid]) || 0;
    const record = z.score > best;
    if (record) p.blitz[z.wid] = z.score;
    const coins = Math.floor(z.score / 25);
    p.coins += coins; p.xp += z.right;
    p.streak = WM.bumpStreak(p.streak, new Date());
    daily('review');
    savePlayer();
    track(T => T.setPage({ topic: 'menu' }));
    app.innerHTML = '<div class="screen result ' + (record ? 'win' : '') + '">' + (record ? '<div class="confetti" id="confetti"></div>' : '') + '<h1>' + (record ? '🏆 שיא חדש!' : '⚡ נגמר הזמן') + '</h1>' +
      '<p class="big-num huge">' + z.score + '</p><p class="res-line">' + z.right + ' נכונות · ' + z.wrong + ' טעויות · שיא: ' + Math.max(best, z.score) + '</p>' +
      '<div class="loot"><span>🪙 +' + coins + '</span><span>✨ +' + z.right + ' XP</span></div>' +
      '<div class="res-btns"><button class="btn big primary" id="again">עוד סיבוב</button><button class="btn big" id="home">למפה</button></div></div>';
    if (record) { Sfx.win(); confetti(); } else Sfx.coin();
    $('#again').onclick = startBlitz;
    $('#home').onclick = showMap;
    showChest();
  }

  // ---------- scenes ----------
  const BANDS = [null, 'שיחות ראשונות', 'מסתדרים בעולם', 'נשמעים טבעי'];
  const SCENE_TIERS = [null,
    { label: 'מקשיבים', what: 'שומעים את השיחה ועונים מה קרה' },
    { label: 'התור שלך', what: 'בוחרים מה לומר' },
    { label: 'בקול רם', what: 'אומרים את השורות שלך' }];

  function showScenes() {
    clearTimers(); SC = null; Sfx.stopSay(); Mic.stop();
    track(T => T.setPage({ topic: 'menu' }));
    const p = state.player, mine = WM.sceneBand(p.world);
    const order = [mine].concat([1, 2, 3].filter(b => b !== mine));
    const html = order.map(b => {
      const list = state.scenes.filter(s => s.band === b);
      if (!list.length) return '';
      return '<h2>' + BANDS[b] + (b === mine ? ' · הרמה שלך' : '') + '</h2>' + list.map(s => '<button class="scene-card' + (WM.sceneStars(p, s.id) ? ' won' : '') + '" data-id="' + s.id + '"><span class="scene-i">' + s.icon + '</span><span class="scene-t"><b>' + esc(s.title) + '</b><em>' + esc(s.place) + '</em></span>' + stars(WM.sceneStars(p, s.id)) + '</button>').join('');
    }).join('');
    app.innerHTML = '<div class="screen scenes">' + hud() + '<div class="world-head"><h1>🎬 סצנות</h1><p>שיחות אמיתיות מהחיים. קודם מקשיבים, אחר כך התור שלך לדבר.</p></div>' + html + tabs('scenes') + '</div>';
    bindChrome();
    $$('.scene-card').forEach(b => b.onclick = () => { Sfx.tap(); openScene(state.scenes.filter(s => s.id === b.dataset.id)[0]); });
    window.scrollTo(0, 0);
  }
  function openScene(sc) {
    const st = WM.sceneStars(state.player, sc.id);
    const sh = sheet('<button class="sheet-x" aria-label="סגירה">✕</button><div class="scene-big">' + sc.icon + '</div><h2>' + esc(sc.title) + '</h2><p class="sheet-sub">' + esc(sc.place) + ' · עם ' + esc(sc.cast.A.he) + '</p>' +
      '<div class="tiers">' + [1, 2, 3].map(t => '<button class="tier-btn t' + t + (st >= t ? ' done' : '') + '" data-t="' + t + '">' + stars(t) + '<b>' + SCENE_TIERS[t].label + '</b><span>' + SCENE_TIERS[t].what + '</span>' + (st >= t ? '<em>✓</em>' : '') + '</button>').join('') + '</div>');
    $('.sheet-x', sh.el).onclick = sh.close;
    $$('.tier-btn', sh.el).forEach(b => b.onclick = () => { sh.close(); Sfx.unlock(); playScene(sc, Number(b.dataset.t)); });
  }
  function lineUrl(sc, l) {
    const v = l.w === 'A' ? sc.cast.A.voice : (state.player.gender === 'male' ? 'm' : 'f');
    return 'audio/scenes/' + v + '-' + WM.slug(l.en) + '.mp3';
  }
  function playScene(sc, tier) {
    clearTimers(); Sfx.stopSay(); Mic.stop();
    SC = { sc, tier, steps: WM.sceneScript(sc, tier, WM.rng(Date.now() >>> 0)), i: -1, mistakes: 0, right: 0 };
    track(T => { T.setPage({ topic: 'game-scene', level: 'game', mode: sc.id.slice(0, 20) }); T.session(); });
    app.innerHTML = '<div class="screen scene"><header class="bhud"><button class="icon-btn" id="quit" aria-label="יציאה">✕</button><div class="scene-title">' + sc.icon + ' ' + esc(sc.title) + '</div><div class="scene-prog" id="sprog"></div></header>' +
      '<div class="chat" id="chat" dir="ltr"></div><div class="act" id="act"></div></div>';
    $('#quit').onclick = () => { SC = null; Sfx.stopSay(); Mic.stop(); showScenes(); };
    sceneNext();
  }
  function bubble(l, pending) {
    const sc = SC.sc, me = l.w === 'B';
    const d = document.createElement('div');
    d.className = 'bub ' + (me ? 'me' : 'them') + (pending ? ' pending' : '');
    d.innerHTML = (me ? '' : '<span class="bub-av">' + Monsters.svg('cast-' + sc.id, { tier: 1 }) + '</span>') +
      '<button class="bub-body"><span class="bub-who">' + (me ? esc(state.player.name) : esc(sc.cast.A.name)) + '</span><span class="bub-en" lang="en">' + (pending ? '<i class="dots">•••</i>' : esc(l.en)) + '</span><span class="bub-he hidden" dir="rtl">' + esc(l.he) + '</span></button>';
    $('.bub-body', d).onclick = () => { if (d.classList.contains('pending')) return; $('.bub-he', d).classList.toggle('hidden'); Sfx.playFile(lineUrl(sc, l), l.en); };
    const chat = $('#chat');
    chat.appendChild(d);
    chat.scrollTop = chat.scrollHeight;
    return d;
  }
  function showLine(d, l) {
    d.classList.remove('pending');
    $('.bub-en', d).textContent = l.en;
    const chat = $('#chat'); if (chat) chat.scrollTop = chat.scrollHeight;
  }
  function sceneNext() {
    if (!SC) return;
    SC.i++;
    const run = SC, sc = SC.sc, act = $('#act');
    $('#sprog').textContent = Math.min(SC.i + 1, SC.steps.length) + ' / ' + SC.steps.length;
    if (SC.i >= SC.steps.length) return sceneEnd();
    const st = SC.steps[SC.i];
    const alive = () => SC === run;
    const l = st.type === 'quiz' ? null : sc.lines[st.i];
    const speak = (d, then) => {
      let n = 0;
      const go = () => { if (++n === 2 && alive()) { showLine(d, l); later(then, 450); } };
      later(go, 500);
      Sfx.playFile(lineUrl(sc, l), l.en, go, 9000);
    };
    if (st.type === 'hear') {
      act.innerHTML = '<div class="act-hint">👂 מקשיבים… נגיעה בבועה מראה את התרגום</div>';
      speak(bubble(l, true), sceneNext);
    } else if (st.type === 'choose') {
      act.innerHTML = '<div class="act-cue"><span>התור שלך. מה אומרים?</span><b>' + esc(l.he) + '</b></div><div class="act-opts">' + st.options.map((o, i) => '<button class="opt" dir="ltr" lang="en" data-i="' + i + '">' + esc(o) + '</button>').join('') + '</div>';
      let missed = false;
      $$('.act-opts .opt').forEach(x => x.onclick = () => {
        if (x.disabled || !alive()) return;
        if (Number(x.dataset.i) !== st.correct) { x.disabled = true; x.classList.add('wrong'); missed = true; SC.mistakes++; Sfx.wrong(); return; }
        if (!missed) SC.right++;
        track(T => T.answer({ kind: 'game-scene', item: l.en, correct: !missed }));
        Sfx.pair();
        act.innerHTML = '';
        speak(bubble(l, false), sceneNext);
      });
    } else if (st.type === 'say') {
      act.innerHTML = '<div class="act-cue"><span>התור שלך. אומרים באנגלית:</span><b>' + esc(l.he) + '</b></div><div id="sayBox"></div>';
      sayWidget($('#sayBox'), l.en, () => Sfx.playFile(lineUrl(sc, l), l.en), ok => {
        if (!alive()) return;
        if (ok) { SC.right++; Sfx.pair(); } else SC.mistakes++;
        track(T => T.answer({ kind: 'game-scene-say', item: l.en, correct: ok }));
        act.innerHTML = '';
        speak(bubble(l, false), sceneNext);
      });
    } else {
      const q = sc.quiz[st.k];
      act.innerHTML = '<div class="act-cue"><span>מה הבנת?</span><b>' + esc(q.q) + '</b></div><div class="act-opts">' + q.options.map((o, i) => '<button class="opt" data-i="' + i + '">' + esc(o) + '</button>').join('') + '</div>';
      $$('.act-opts .opt').forEach(x => x.onclick = () => {
        if (!alive() || act.dataset.lock === '1') return;
        act.dataset.lock = '1';
        const ok = Number(x.dataset.i) === q.correct;
        x.classList.add(ok ? 'right' : 'wrong');
        if (!ok) { $$('.act-opts .opt')[q.correct].classList.add('right'); SC.mistakes++; Sfx.wrong(); } else { SC.right++; Sfx.pair(); }
        track(T => T.answer({ kind: 'game-scene-quiz', item: sc.id + ' q' + (st.k + 1), correct: ok }));
        later(() => { act.dataset.lock = ''; sceneNext(); }, ok ? 600 : 1500);
      });
    }
  }
  function sceneEnd() {
    const p = state.player, run = SC, sc = run.sc, tier = run.tier;
    const old = WM.sceneStars(p, sc.id);
    const before = WM.levelInfo(p.xp).level;
    const clean = run.mistakes === 0;
    const coins = 5 * tier + (clean ? 5 : 0), xp = 10 * tier + run.right * 2;
    p.scenes[sc.id] = { stars: Math.max(old, tier) };
    p.coins += coins; p.xp += xp;
    p.streak = WM.bumpStreak(p.streak, new Date());
    const lvl = WM.levelInfo(p.xp).level;
    if (lvl > before) { p.coins += 10; p.items.heart++; }
    daily('scene');
    savePlayer();
    track(T => T.setPage({ topic: 'menu' }));
    SC = null;
    app.innerHTML = '<div class="screen result win"><div class="confetti" id="confetti"></div><h1>🎬 סצנה הושלמה!</h1><p class="res-line"><b>' + esc(sc.title) + '</b> ' + stars(tier, tier) + '</p>' +
      '<div class="loot"><span>🪙 +' + coins + '</span><span>✨ +' + xp + ' XP</span>' + (clean ? '<span>💎 בלי טעות</span>' : '') + '</div>' +
      (lvl > before ? '<div class="levelup">⬆️ עלית לרמה ' + lvl + '! מתנה: 🪙 10 ועוד ❤️</div>' : '') +
      '<div class="missed"><h3>כל השיחה — נגיעה כדי לשמוע שוב:</h3>' + sc.lines.map((l, i) => '<button class="study-row' + (l.w === 'B' ? ' mine' : '') + '" data-i="' + i + '">' + en(l.en) + '<span class="he">' + esc(l.he) + '</span><span class="spk">🔊</span></button>').join('') + '</div>' +
      '<div class="res-btns">' + (tier < 3 ? '<button class="btn big primary" id="next">לשלב הבא: ' + SCENE_TIERS[tier + 1].label + ' ' + stars(tier + 1, tier + 1) + '</button>' : '') + '<button class="btn big' + (tier < 3 ? '' : ' primary') + '" id="more">עוד סצנות</button><button class="btn big" id="home">למפה</button></div></div>';
    Sfx.win(); confetti();
    $$('.study-row').forEach(x => x.onclick = () => { const l = sc.lines[Number(x.dataset.i)]; Sfx.playFile(lineUrl(sc, l), l.en); });
    const nx = $('#next'); if (nx) nx.onclick = () => playScene(sc, tier + 1);
    $('#more').onclick = showScenes;
    $('#home').onclick = showMap;
    window.scrollTo(0, 0);
    showChest();
  }

  // ---------- album, shop, settings ----------
  function showAlbum() {
    clearTimers();
    const p = state.player;
    let got = 0, total = 0;
    const html = state.content.worlds.map(w => {
      const cells = w.stages.map(s => {
        const st = WM.stageStars(p, s.id), m = monsterOf(s);
        total++; if (st) got++;
        return '<button class="cell' + (st ? '' : ' unknown') + '" data-sid="' + s.id + '">' + Monsters.svg(m.seed, { tier: Math.max(1, st), silhouette: !st }) + '<b>' + (st ? esc(m.name) : '???') + '</b>' + stars(st) + '</button>';
      }).join('');
      const b = bossOf(w), bw = !!p.bosses[w.id];
      total++; if (bw) got++;
      return '<h2>' + w.icon + ' ' + esc(w.name) + '</h2><div class="grid">' + cells + '<div class="cell' + (bw ? '' : ' unknown') + '">' + Monsters.svg(b.seed, { tier: 3, boss: true, silhouette: !bw }) + '<b>' + (bw ? esc(b.name) : '???') + '</b><span class="stars">' + (bw ? '👑' : '') + '</span></div></div>';
    }).join('');
    app.innerHTML = '<div class="screen album">' + hud() + '<div class="world-head"><h1>📖 האלבום</h1><p>כל מפלצת שמנצחים נכנסת לאלבום. דרגה גבוהה יותר — מפלצת מפותחת יותר.</p><div class="world-stars">נתפסו <span id="albumGot">' + got + '</span> / ' + total + '</div></div>' + html + tabs('album') + '</div>';
    bindChrome();
    $$('.cell[data-sid]').forEach(b => b.onclick = () => { const f = stageById(b.dataset.sid); state.world = f.world; p.world = f.world.id; savePlayer(); showMap(); openStage(f.stage); });
    window.scrollTo(0, 0);
  }
  const SHOP_ITEMS = [
    { k: 'fifty', icon: '✂️', name: 'רמז', what: 'מוחק תשובות שגויות, או מניח את החלק הבא במקום' },
    { k: 'freeze', icon: '🧊', name: 'הקפאה', what: 'עוצר את השעון לשאלה אחת' },
    { k: 'heart', icon: '❤️', name: 'לב', what: 'מחזיר לב אחד באמצע קרב' },
  ];
  function showShop() {
    clearTimers();
    const p = state.player;
    app.innerHTML = '<div class="screen shop">' + hud() + '<div class="world-head"><h1>🛒 החנות</h1><p>מטבעות מרוויחים בקרבות ובבליץ.</p></div>' +
      '<button class="link-btn back-link" id="shopBack">→ חזרה למפה</button>' + SHOP_ITEMS.map(it => '<div class="shop-row"><span class="shop-i">' + it.icon + '</span><div class="shop-t"><b>' + it.name + '</b><span>' + it.what + '</span><em>יש לך: ' + p.items[it.k] + '</em></div>' +
        '<button class="btn buy" data-k="' + it.k + '"' + (p.coins >= WM.SHOP[it.k] ? '' : ' disabled') + '>🪙 ' + WM.SHOP[it.k] + '</button></div>').join('') + tabs('') + '</div>';
    bindChrome();
    $('#shopBack').onclick = showMap;
    $$('.buy').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (p.coins < WM.SHOP[k]) return;
      p.coins -= WM.SHOP[k]; p.items[k]++;
      savePlayer(); Sfx.coin();
      showShop();
    });
  }
  function showSettings() {
    const p = state.player;
    const sh = sheet('<button class="sheet-x" aria-label="סגירה">✕</button><h2>⚙️ הגדרות</h2>' +
      '<button class="set-row" id="sSound"><span>🔊 צלילי משחק</span><b>' + (p.sound ? 'פועל' : 'כבוי') + '</b></button>' +
      '<button class="set-row" id="sRelax"><span>🐢 בלי שעון</span><b>' + (p.relaxed ? 'פועל' : 'כבוי') + '</b></button>' +
      '<p class="sheet-sub">בלי שעון: המפלצת לא תוקפת כשהזמן נגמר, ואין מכות מהירות.</p>' +
      '<button class="set-row" id="sMic"><span>🎤 שאלות דיבור בקרבות</span><b>' + (p.mic ? 'פועל' : 'כבוי') + '</b></button>' +
      '<button class="set-row" id="sWho"><span>👥 להחליף שחקן</span><b>' + esc(p.name) + '</b></button>' +
      '<a class="link-btn" href="../tirgul/">לאפליקציית התרגול הרגילה ←</a>');
    $('.sheet-x', sh.el).onclick = sh.close;
    $('#sSound', sh.el).onclick = () => { p.sound = !p.sound; Sfx.on = p.sound; savePlayer(); sh.close(); showSettings(); };
    $('#sMic', sh.el).onclick = () => { p.mic = !p.mic; savePlayer(); sh.close(); showSettings(); };
    $('#sRelax', sh.el).onclick = () => { p.relaxed = !p.relaxed; savePlayer(); sh.close(); showSettings(); };
    $('#sWho', sh.el).onclick = () => { sh.close(); showPlayers(); };
  }

  // ---------- boot ----------
  function boot() {
    try { if (Tracker) Tracker.attach(); } catch (e) { /* tracking is optional */ }
    document.addEventListener('pointerdown', Sfx.unlock, { once: true });
    setInterval(tick, 100);
    const scenesP = fetch('data/scenes.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({ scenes: [] }));
    Promise.all([fetch('data/content.json', { cache: 'no-cache' }).then(r => r.json()), scenesP]).then(both => {
      const data = both[0];
      state.rawScenes = both[1].scenes || [];
      state.scenes = state.rawScenes;
      state.raw = data;
      state.content = data;
      const list = loadPlayers();
      const cur = store.get('wm_current');
      const me = list.filter(p => p.name === cur)[0];
      if (me) selectPlayer(me); else showPlayers();
    }).catch(() => {
      app.innerHTML = '<div class="screen players"><h1 class="title">אופס</h1><p class="sub">לא הצלחנו לטעון את המשחק. נסו לרענן את הדף.</p></div>';
    });
  }
  window.WMGame = { state, showMap, startBattle, battle: () => B, blitz: () => Z, scene: () => SC };
  boot();
})();
