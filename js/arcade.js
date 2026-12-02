/**
 * arcade.js — the arcade shell: play-time bank, 3D lobby with the player's
 * character, the wardrobe, and the frame every game runs in (input, HUD,
 * pause, game over, revive). The games live in arcade-run.js / arcade-hop.js
 * and register in window.ArcadeGames.
 *
 * Play time is earned only by English practice (engine.js: PLAY). The clock
 * runs only while a game is really running. Coins buy wardrobe items and
 * revives; the games never give coins.
 *
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const T = window.THREE, WM = window.WM, Sfx = window.Sfx, Tracker = window.Tracker;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.prototype.slice.call((el || document).querySelectorAll(s));
  const ui = $('#ui');
  let canvas = $('#gl');
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* keep playing */ } },
    json(k) { try { return JSON.parse(store.get(k)); } catch (e) { return null; } },
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mmss = sec => { const t = Math.max(0, Math.ceil(sec)); return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); };
  const ic = body => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="#17141f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  const I = {
    coin: ic('<circle cx="12" cy="12" r="9" fill="#ffd84d"/><circle cx="12" cy="12" r="4.2"/>'),
    clock: ic('<circle cx="12" cy="12" r="9" fill="#46d9a0"/><path d="M12 7v5.2l3.4 2"/>'),
    clockW: ic('<circle cx="12" cy="12" r="9" fill="#fff"/><path d="M12 7v5.2l3.4 2"/>'),
    back: ic('<path d="M9 5l7 7-7 7"/>'),
    pause: ic('<path d="M8 5v14M16 5v14"/>'),
    heart: ic('<path d="M12 20.5s-8-4.8-8-10.6a4.5 4.5 0 018-2.8 4.5 4.5 0 018 2.8c0 5.8-8 10.6-8 10.6z" fill="#ff6b5e"/>'),
    left: ic('<path d="M15 5l-7 7 7 7"/>'),
    right: ic('<path d="M9 5l7 7-7 7"/>'),
    up: ic('<path d="M5 14l7-7 7 7"/>'),
    down: ic('<path d="M5 10l7 7 7-7"/>'),
    x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
    book: ic('<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>'),
  };

  // colours are written as they should look on screen; three.js converts them for lighting
  if (T && T.ColorManagement) T.ColorManagement.legacyMode = false;
  const A = window.Arcade = {
    games: window.ArcadeGames || {}, player: null, world: null, mode: 'boot', run: null, T,
    quality: 1, shadows: true, tab: 'skin',
  };

  // ---------- player ----------
  function loadPlayer() {
    const name = store.get('wm_current');
    if (!name) return null;
    const list = store.json('wm_players');
    const me = (Array.isArray(list) ? list : []).filter(p => p && p.name === name)[0];
    return WM.cleanPlayer(store.json('wm_player__' + name), name, me ? me.gender : 'female');
  }
  function save() { if (A.player) store.set('wm_player__' + A.player.name, JSON.stringify(A.player)); }
  A.save = save;

  // ---------- small 3D helpers shared by the games ----------
  const col = c => new T.Color(c);
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0 }, o || {}));
  A.mat = mat;
  function mesh(geo, m, x, y, z, parent, shadow) {
    const me = new T.Mesh(geo, m);
    me.position.set(x || 0, y || 0, z || 0);
    if (shadow !== false) me.castShadow = true;
    if (parent) parent.add(me);
    return me;
  }
  A.mesh = mesh;

  /** A vertical gradient sky that can blend between palettes. */
  A.sky = function (scene) {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    const g = c.getContext('2d');
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    scene.background = tex;
    return {
      set(top, mid, bottom) {
        const gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(0.55, '#' + mid.getHexString()); gr.addColorStop(1, '#' + bottom.getHexString());
        g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
        tex.needsUpdate = true;
      },
    };
  };

  /** A text sticker floating in the world (English labels of the word gates). */
  A.label = function (text, bg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.direction = 'ltr';
    let size = 92;
    g.font = '700 ' + size + 'px Fredoka, system-ui, sans-serif';
    while (g.measureText(text).width > 440 && size > 40) { size -= 6; g.font = '700 ' + size + 'px Fredoka, system-ui, sans-serif'; }
    const w = Math.min(500, Math.max(200, g.measureText(text).width + 70)), x = (512 - w) / 2;
    g.lineWidth = 10; g.strokeStyle = '#17141f'; g.fillStyle = '#17141f';
    const rr = (px, py, pw, ph, r) => { g.beginPath(); g.moveTo(px + r, py); g.arcTo(px + pw, py, px + pw, py + ph, r); g.arcTo(px + pw, py + ph, px, py + ph, r); g.arcTo(px, py + ph, px, py, r); g.arcTo(px, py, px + pw, py, r); g.closePath(); };
    rr(x + 5, 21, w - 10, 126, 40); g.fill();
    g.fillStyle = bg || '#ffffff';
    rr(x + 5, 9, w - 10, 126, 40); g.fill(); g.stroke();
    g.fillStyle = '#17141f'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 76);
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(3.2, 1, 1);
    sp.userData.tex = tex;
    return sp;
  };

  function dotTexture(draw, size) {
    const c = document.createElement('canvas');
    c.width = c.height = size || 64;
    draw(c.getContext('2d'), c.width);
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    return tex;
  }
  A.dotTexture = dotTexture;
  const TEX = {};
  function trailTex(kind) {
    if (TEX[kind]) return TEX[kind];
    TEX[kind] = dotTexture((g, s) => {
      g.translate(s / 2, s / 2);
      if (kind === 'hearts') {
        g.fillStyle = '#ff5c8a'; g.beginPath();
        g.moveTo(0, 20); g.bezierCurveTo(-34, -6, -14, -30, 0, -12); g.bezierCurveTo(14, -30, 34, -6, 0, 20); g.fill();
      } else if (kind === 'spark') {
        g.fillStyle = '#fff6b0'; g.beginPath();
        for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 28, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.fill();
      } else {
        const gr = g.createRadialGradient(0, 0, 2, 0, 0, 28);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill();
      }
    });
    return TEX[kind];
  }

  /** Bursts, sparkles and the character's trail: one small pool per scene. */
  A.fx = function (scene) {
    const bits = [], geo = new T.IcosahedronGeometry(0.11, 0);
    const sprites = [];
    let hue = 0;
    return {
      burst(pos, color, n, power) {
        for (let i = 0; i < (n || 10); i++) {
          const m = mesh(geo, new T.MeshBasicMaterial({ color }), pos.x, pos.y, pos.z, scene, false);
          const a = Math.random() * 6.28, up = 2 + Math.random() * 4, sp = (power || 3) * (0.4 + Math.random());
          bits.push({ m, vx: Math.cos(a) * sp, vy: up, vz: Math.sin(a) * sp, life: 0.7 + Math.random() * 0.3 });
        }
      },
      puff(pos, kind, drift) {
        if (sprites.length > 70) return;
        const m = new T.SpriteMaterial({ map: trailTex(kind), transparent: true, depthWrite: false });
        if (kind === 'rainbow') { hue = (hue + 0.045) % 1; m.color.setHSL(hue, 0.95, 0.62); }
        const s = new T.Sprite(m);
        s.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y + 0.3 + Math.random() * 0.5, pos.z);
        const size = kind === 'rainbow' ? 0.75 : 0.45;
        s.scale.set(size, size, 1);
        scene.add(s);
        sprites.push({ s, life: 0.7, size, vz: drift || 0 });
      },
      update(dt) {
        for (let i = bits.length - 1; i >= 0; i--) {
          const b = bits[i];
          b.life -= dt; b.vy -= 14 * dt;
          b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
          b.m.scale.setScalar(Math.max(0.01, b.life * 1.3));
          if (b.life <= 0) { scene.remove(b.m); b.m.material.dispose(); bits.splice(i, 1); }
        }
        for (let i = sprites.length - 1; i >= 0; i--) {
          const p = sprites[i];
          p.life -= dt; p.s.position.z += p.vz * dt; p.s.position.y += 0.5 * dt;
          p.s.material.opacity = Math.max(0, p.life / 0.7);
          const k = p.size * (0.6 + 0.4 * p.life / 0.7); p.s.scale.set(k, k, 1);
          if (p.life <= 0) { scene.remove(p.s); p.s.material.dispose(); sprites.splice(i, 1); }
        }
      },
    };
  };

  // ---------- the character ----------
  const G = {};
  function geos() {
    if (G.body) return G;
    G.body = new T.SphereGeometry(0.62, 32, 24);
    G.ball = new T.SphereGeometry(1, 20, 16);
    G.cone = new T.ConeGeometry(1, 1, 16);
    G.torus = new T.TorusGeometry(1, 0.22, 10, 28);
    G.arc = new T.TorusGeometry(1, 0.1, 8, 24, Math.PI);
    G.cyl = new T.CylinderGeometry(1, 1, 1, 20);
    return G;
  }
  function galaxyTex() {
    if (TEX.galaxy) return TEX.galaxy;
    TEX.galaxy = dotTexture((g, s) => {
      const gr = g.createLinearGradient(0, 0, s, s);
      gr.addColorStop(0, '#2a1a6e'); gr.addColorStop(0.5, '#7a3fc4'); gr.addColorStop(1, '#22306f');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = 'rgba(255,255,255,' + (0.4 + Math.random() * 0.6) + ')';
        g.beginPath(); g.arc(Math.random() * s, Math.random() * s, Math.random() * 2.2 + 0.4, 0, 7); g.fill();
      }
    }, 256);
    return TEX.galaxy;
  }
  /** The player's creature. Feet at y=0, about 1.45 tall, looking at +z. */
  A.buildPal = function (look) {
    geos();
    const item = WM.wardrobeItem(look.skin) || WM.WARDROBE[0];
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const base = col(item.color);
    const skin = mat(base, { roughness: 0.5 });
    if (item.id === 'galaxy') { skin.map = galaxyTex(); skin.color.set('#ffffff'); skin.emissive = col('#3a2a8a'); skin.emissiveIntensity = 0.35; }
    if (item.id === 'gold') { skin.metalness = 0.55; skin.roughness = 0.28; skin.emissive = col('#7a5200'); skin.emissiveIntensity = 0.45; }
    const light = mat(base.clone().lerp(col('#ffffff'), 0.55), { roughness: 0.7 });
    const dark = mat(base.clone().lerp(col('#17141f'), 0.28));
    const white = mat('#ffffff', { roughness: 0.3 }), ink = mat('#17141f', { roughness: 0.3 }), cream = mat('#fff3d6');
    const b = mesh(G.body, skin, 0, 0.72, 0, body); b.scale.set(1, 0.96, 0.94);
    const belly = mesh(G.ball, light, 0, 0.6, 0.3, body, false); belly.scale.set(0.4, 0.36, 0.3);
    for (const sx of [-1, 1]) {
      const eye = mesh(G.ball, white, sx * 0.22, 0.9, 0.47, body, false); eye.scale.setScalar(0.16);
      const pupil = mesh(G.ball, ink, sx * 0.21, 0.9, 0.6, body, false); pupil.scale.setScalar(0.085);
      const glint = mesh(G.ball, white, sx * 0.21 + 0.03, 0.94, 0.67, body, false); glint.scale.setScalar(0.028);
      const cheek = mesh(G.ball, mat('#ff8fa8', { roughness: 0.9 }), sx * 0.4, 0.72, 0.42, body, false); cheek.scale.set(0.09, 0.06, 0.04);
      const arm = mesh(G.ball, skin, sx * 0.62, 0.62, 0.02, body); arm.scale.setScalar(0.14);
      if (look.hat !== 'ears') { const horn = mesh(G.cone, cream, sx * 0.3, 1.32, 0, body); horn.scale.set(0.09, 0.24, 0.09); horn.rotation.z = -sx * 0.35; }
      const foot = mesh(G.ball, dark, sx * 0.25, 0.1, 0.06, g); foot.scale.set(0.18, 0.11, 0.25);
      g.userData[sx < 0 ? 'footL' : 'footR'] = foot;
    }
    const mouth = mesh(G.arc, ink, 0, 0.74, 0.6, body, false); mouth.scale.setScalar(0.09); mouth.rotation.z = Math.PI;
    const tail = mesh(G.ball, light, 0, 0.5, -0.58, body); tail.scale.setScalar(0.13);
    // hats
    const h = look.hat;
    if (h === 'bow') {
      const pink = mat('#ff5c9d');
      for (const sx of [-1, 1]) { const c = mesh(G.cone, pink, sx * 0.16, 1.36, 0.05, body); c.scale.set(0.15, 0.3, 0.1); c.rotation.z = sx * Math.PI / 2; }
      mesh(G.ball, mat('#ffd84d'), 0, 1.36, 0.05, body).scale.setScalar(0.08);
    } else if (h === 'party') {
      const c = mesh(G.cone, mat('#7cc8ff'), 0.05, 1.56, 0, body); c.scale.set(0.2, 0.5, 0.2); c.rotation.z = -0.15;
      mesh(G.ball, mat('#ff6b5e'), 0.1, 1.83, 0, body).scale.setScalar(0.08);
      const band = mesh(G.torus, mat('#ffd84d'), 0.02, 1.34, 0, body); band.scale.setScalar(0.19); band.rotation.x = Math.PI / 2;
    } else if (h === 'flower') {
      const fl = new T.Group(); fl.position.set(0.3, 1.26, 0.2); fl.rotation.set(-0.5, 0, -0.4); body.add(fl);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; mesh(G.ball, mat('#ff8fc7'), Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11, fl).scale.set(0.09, 0.04, 0.09); }
      mesh(G.ball, mat('#ffd84d'), 0, 0.02, 0, fl).scale.setScalar(0.07);
    } else if (h === 'ears') {
      for (const sx of [-1, 1]) {
        const e = mesh(G.cone, ink, sx * 0.32, 1.3, 0, body); e.scale.set(0.17, 0.32, 0.1); e.rotation.z = -sx * 0.3;
        const inner = mesh(G.cone, mat('#ff8fc7'), sx * 0.32, 1.28, 0.05, body, false); inner.scale.set(0.09, 0.2, 0.06); inner.rotation.z = -sx * 0.3;
      }
    } else if (h === 'phones') {
      const band = mesh(G.arc, ink, 0, 0.82, 0, body); band.scale.setScalar(0.66);
      for (const sx of [-1, 1]) { const cup = mesh(G.cyl, mat('#ff6b5e'), sx * 0.66, 0.82, 0, body); cup.scale.set(0.16, 0.12, 0.16); cup.rotation.z = Math.PI / 2; }
    } else if (h === 'crown') {
      const gold = mat('#ffd84d', { metalness: 0.5, roughness: 0.3, emissive: col('#7a5200'), emissiveIntensity: 0.4 });
      const ring = mesh(G.cyl, gold, 0, 1.36, 0, body); ring.scale.set(0.27, 0.12, 0.27);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; const sp = mesh(G.cone, gold, Math.cos(a) * 0.23, 1.5, Math.sin(a) * 0.23, body); sp.scale.set(0.07, 0.18, 0.07); }
      mesh(G.ball, mat('#ff6b5e'), 0, 1.38, 0.27, body, false).scale.setScalar(0.05);
    } else if (h === 'halo') {
      const halo = mesh(G.torus, new T.MeshBasicMaterial({ color: '#fff3a0' }), 0, 1.62, 0, body, false); halo.scale.setScalar(0.3); halo.rotation.x = Math.PI / 2;
      g.userData.halo = halo;
    }
    g.userData.body = body;
    return g;
  };
  /** Running / idle wobble. phase grows with time; amount 0..1. */
  A.palMove = function (pal, phase, amount) {
    const u = pal.userData, s = Math.sin(phase), k = amount === undefined ? 1 : amount;
    u.body.position.y = Math.abs(s) * 0.1 * k;
    u.body.scale.set(1 + 0.03 * s * k, 1 - 0.04 * Math.abs(s) * k, 1);
    u.footL.position.z = 0.06 + s * 0.28 * k; u.footR.position.z = 0.06 - s * 0.28 * k;
    u.footL.position.y = 0.1 + Math.max(0, s) * 0.16 * k; u.footR.position.y = 0.1 + Math.max(0, -s) * 0.16 * k;
    if (u.halo) u.halo.position.y = 1.62 + Math.sin(phase * 0.5) * 0.03;
  };

  // ---------- renderer and loop ----------
  let renderer = null, current = null, last = 0, slowT = 0, slowN = 0;
  /**
   * Starts WebGL. Phones differ, so this tries four ways, from the best
   * picture down to plain WebGL 1, each on a fresh canvas (a canvas that
   * failed once can stay stuck). A.glWhy keeps the reason when all fail.
   */
  function initGL() {
    A.glWhy = '';
    if (!T) { A.glWhy = 'three.js did not load'; return false; }
    const tries = [
      { antialias: true, alpha: true, power: 'high-performance' },
      { antialias: false, alpha: true },
      { antialias: false, alpha: true, v1: true },
      { antialias: false, alpha: false, v1: true },
    ];
    const reasons = [];
    for (let i = 0; i < tries.length && !renderer; i++) {
      const t = tries[i];
      if (i > 0) { const fresh = canvas.cloneNode(false); canvas.parentNode.replaceChild(fresh, canvas); canvas = fresh; }
      const onErr = e => { if (e && e.statusMessage) reasons.push(e.statusMessage); };
      canvas.addEventListener('webglcontextcreationerror', onErr, false);
      try {
        const o = { canvas, antialias: t.antialias, alpha: t.alpha };
        if (t.power) o.powerPreference = t.power;
        if (t.v1) {
          const attrs = { alpha: t.alpha, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, failIfMajorPerformanceCaveat: false };
          const gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
          if (!gl) throw new Error('no webgl1 context');
          o.context = gl;
        }
        renderer = new T.WebGLRenderer(o);
        A.opaque = !t.alpha; A.glTry = i;
      } catch (e) { reasons.push(String((e && e.message) || e)); renderer = null; }
    }
    if (!renderer) { A.glWhy = reasons.filter((x, i) => reasons.indexOf(x) === i).join(' | ').slice(0, 300) || 'no reason given'; return false; }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }, false);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    A.renderer = renderer;
    return true;
  }
  function fit() {
    if (!renderer) return;
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * A.quality);
    renderer.setSize(w, h, false);
    if (current && current.camera) {
      current.camera.aspect = w / h;
      if (current.resize) current.resize(w / h);
      current.camera.updateProjectionMatrix();
    }
  }
  A.fit = fit;
  function frame(now) {
    window.requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    last = now;
    if (!renderer || !current || !(raw > 0)) return;
    const dt = Math.min(0.05, raw);
    if (current.update) current.update(dt, raw);
    renderer.render(current.scene, current.camera);
  }
  /** Phones that cannot keep up get a lighter picture. */
  function watchSpeed(raw) {
    if (slowN < 0) return;
    slowT += raw; slowN++;
    if (slowN < 90) return;
    const avg = slowT / slowN;
    slowN = -1;
    if (avg > 0.03) { A.quality = 0.6; A.shadows = false; renderer.shadowMap.enabled = false; if (current.sun) current.sun.castShadow = false; fit(); }
  }
  function stdLights(scene, o) {
    const hemi = new T.HemisphereLight(o.sky || 0xffffff, o.ground || 0xffd9ec, o.hemi || 0.85);
    scene.add(hemi);
    const sun = new T.DirectionalLight(o.sun || 0xffffff, o.dir || 0.85);
    sun.position.set(4, 10, 6);
    sun.castShadow = A.shadows;
    sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera;
    c.left = -9; c.right = 9; c.top = 12; c.bottom = -12; c.near = 1; c.far = 40;
    sun.shadow.bias = -0.002;
    scene.add(sun); scene.add(sun.target);
    return { hemi, sun };
  }
  A.stdLights = stdLights;

  // ---------- lobby ----------
  function lobby() {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 1.5, 6.4); camera.lookAt(0, 0.95, 0);
    const lights = stdLights(scene, { hemi: 0.95, dir: 0.7, ground: 0xffe9c9 });
    if (A.opaque) scene.background = col('#fbf6ec');
    lights.sun.position.set(3, 6, 5);
    const stand = mesh(new T.CylinderGeometry(1.25, 1.4, 0.3, 40), mat('#ffd84d'), 0, -0.15, 0, scene, false); stand.receiveShadow = true;
    mesh(new T.CylinderGeometry(1.42, 1.42, 0.12, 40), mat('#17141f'), 0, -0.34, 0, scene, false);
    const bits = [];
    const cols = ['#ff6b5e', '#46d9a0', '#7cc8ff', '#b9a2ff', '#ffd84d', '#ff8fc7'];
    for (let i = 0; i < 14; i++) {
      const g = i % 3 === 0 ? new T.OctahedronGeometry(0.16) : (i % 3 === 1 ? new T.IcosahedronGeometry(0.13, 0) : new T.TorusGeometry(0.12, 0.05, 8, 16));
      const m = mesh(g, mat(cols[i % cols.length], { flatShading: true }), 0, 0, 0, scene, false);
      bits.push({ m, a: i * 0.9, r: 2.3 + (i % 4) * 0.5, y: 0.2 + (i * 0.37) % 2.4, sp: 0.15 + (i % 5) * 0.04 });
    }
    let pal = null, t = 0, hop = 0;
    const L = {
      scene, camera,
      dress() {
        if (pal) scene.remove(pal);
        pal = A.buildPal(A.player.arcade);
        scene.add(pal);
        hop = 0.5;
      },
      update(dt) {
        t += dt;
        if (pal) {
          pal.rotation.y = Math.sin(t * 0.6) * 0.55;
          A.palMove(pal, t * 2.4, 0.35);
          hop = Math.max(0, hop - dt);
          pal.position.y = Math.sin((0.5 - hop) / 0.5 * Math.PI) * (hop > 0 ? 0.5 : 0);
        }
        for (const b of bits) {
          const a = b.a + t * b.sp;
          b.m.position.set(Math.cos(a) * b.r, b.y + Math.sin(t + b.a) * 0.15, Math.sin(a) * b.r - 1);
          b.m.rotation.x += dt; b.m.rotation.y += dt * 0.7;
        }
      },
    };
    L.dress();
    return L;
  }

  /** Small pictures of every wardrobe item, drawn once with the real 3D model. */
  const thumbs = {};
  function makeThumbs() {
    if (!renderer) return;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0xffe9c9, 1.0));
    const d = new T.DirectionalLight(0xffffff, 0.7); d.position.set(3, 6, 5); scene.add(d);
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 30);
    cam.position.set(1.6, 1.5, 4.2); cam.lookAt(0, 0.85, 0);
    renderer.setPixelRatio(1); renderer.setSize(152, 152, false);
    const mine = A.player.arcade;
    for (const it of WM.WARDROBE) {
      const look = { skin: it.slot === 'skin' ? it.id : mine.skin, hat: it.slot === 'hat' ? it.id : '', trail: '' };
      const pal = A.buildPal(look);
      scene.add(pal);
      if (it.slot === 'trail') {
        const tex = trailTex(it.id);
        for (let i = 0; i < 6; i++) {
          const m = new T.SpriteMaterial({ map: tex, transparent: true });
          if (it.id === 'rainbow') m.color.setHSL(i / 6, 0.95, 0.62);
          const s = new T.Sprite(m); s.position.set(-0.7 - i * 0.16 + (i % 2) * 0.1, 0.4 + i * 0.22, -0.3); s.scale.set(0.42, 0.42, 1); pal.add(s);
        }
      }
      renderer.render(scene, cam);
      try { thumbs[it.id] = canvas.toDataURL('image/png'); } catch (e) { thumbs[it.id] = ''; }
      scene.remove(pal);
    }
  }

  // ---------- menu ----------
  const ART = {
    run: '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice"><rect width="200" height="100" fill="#8fdcff"/><circle cx="150" cy="30" r="18" fill="#fff2a8" stroke="#17141f" stroke-width="2.5"/><path d="M60 100L92 44h16l32 56z" fill="#fff7fb" stroke="#17141f" stroke-width="2.5"/><path d="M100 50v10M100 68v12M100 88v12" stroke="#ff8fc7" stroke-width="3"/><path d="M36 62l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffd84d" stroke="#17141f" stroke-width="2.5" stroke-linejoin="round"/><rect x="118" y="62" width="20" height="20" rx="4" fill="#ff6b5e" stroke="#17141f" stroke-width="2.5"/><circle cx="100" cy="82" r="11" fill="#46d9a0" stroke="#17141f" stroke-width="2.5"/></svg>',
    hop: '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice"><rect width="200" height="100" fill="#2a1a6e"/><circle cx="160" cy="24" r="13" fill="#fff6c9" stroke="#17141f" stroke-width="2.5"/><g fill="#fff"><circle cx="20" cy="16" r="1.6"/><circle cx="62" cy="30" r="1.3"/><circle cx="110" cy="12" r="1.6"/><circle cx="186" cy="56" r="1.3"/><circle cx="36" cy="50" r="1.2"/></g><ellipse cx="50" cy="86" rx="30" ry="8" fill="#ff8fc7" stroke="#17141f" stroke-width="2.5"/><ellipse cx="112" cy="66" rx="22" ry="6" fill="#7cc8ff" stroke="#17141f" stroke-width="2.5"/><ellipse cx="158" cy="50" rx="15" ry="4.5" fill="#ffd84d" stroke="#17141f" stroke-width="2.5"/><path d="M50 74Q80 10 112 58" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"/><circle cx="84" cy="34" r="11" fill="#46d9a0" stroke="#17141f" stroke-width="2.5"/></svg>',
  };
  ART.jump = '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice"><rect width="200" height="100" fill="#9fe3ff"/><ellipse cx="40" cy="100" rx="60" ry="34" fill="#8fe3b0" stroke="#17141f" stroke-width="2.5"/><rect x="0" y="78" width="78" height="24" fill="#ffb86b" stroke="#17141f" stroke-width="2.5"/><rect x="0" y="72" width="78" height="9" fill="#5fd08c" stroke="#17141f" stroke-width="2.5"/><rect x="112" y="62" width="90" height="40" fill="#ffb86b" stroke="#17141f" stroke-width="2.5"/><rect x="112" y="56" width="90" height="9" fill="#5fd08c" stroke="#17141f" stroke-width="2.5"/><rect x="92" y="24" width="20" height="20" rx="3" fill="#ffd84d" stroke="#17141f" stroke-width="2.5"/><path d="M98 34h8M102 30v8" stroke="#17141f" stroke-width="2.5"/><path d="M52 66Q84 0 126 46" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"/><circle cx="88" cy="26" r="0" /><circle cx="150" cy="45" r="10" fill="#19c8b9" stroke="#17141f" stroke-width="2.5"/><circle cx="52" cy="62" r="11" fill="#46d9a0" stroke="#17141f" stroke-width="2.5"/></svg>';
  ART.food = '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice"><rect width="200" height="100" fill="#ffe9c9"/><ellipse cx="100" cy="88" rx="62" ry="9" fill="#fff" stroke="#17141f" stroke-width="2.5"/><path d="M62 82h76a6 6 0 000-12H62a6 6 0 000 12z" fill="#e8a04a" stroke="#17141f" stroke-width="2.5"/><rect x="58" y="60" width="84" height="11" rx="5.5" fill="#7a4a2a" stroke="#17141f" stroke-width="2.5"/><path d="M56 60q8-8 15 0t15 0 15 0 15 0 15 0 15 0" fill="none" stroke="#3fae5a" stroke-width="5" stroke-linecap="round"/><rect x="64" y="46" width="72" height="8" rx="4" fill="#ff5a4a" stroke="#17141f" stroke-width="2.5"/><path d="M62 46a38 30 0 0176 0z" fill="#f0b25a" stroke="#17141f" stroke-width="2.5"/><g fill="#fff6d8"><ellipse cx="88" cy="30" rx="3" ry="1.6"/><ellipse cx="104" cy="25" rx="3" ry="1.6"/><ellipse cx="116" cy="34" rx="3" ry="1.6"/></g></svg>';
  let lob = null;
  function showMenu() {
    A.mode = 'menu'; A.run = null;
    document.body.className = 'arcade menu';
    if (renderer) { renderer.toneMapping = T.NoToneMapping; renderer.toneMappingExposure = 1; if (!lob) lob = lobby(); else lob.dress(); current = lob; fit(); }
    drawMenu();
  }
  function drawMenu() {
    const p = A.player, a = p.arcade, has = p.play > 0;
    const keep = $('.arc-panel') ? $('.arc-panel').scrollTop : 0;
    const cards = Object.keys(A.games).map(id => {
      const g = A.games[id];
      return '<button class="g-card" data-g="' + id + '"' + (has && renderer ? '' : ' disabled') + '><div class="g-art">' + (ART[id] || '') + '</div><div class="g-body"><b>' + g.title + '</b><span>' + g.desc + '</span>' +
        (a.best[id] ? '<em>שיא ' + a.best[id] + '</em>' : '') + '</div></button>';
    }).join('');
    const slots = [['skin', 'צבע'], ['hat', 'על הראש'], ['trail', 'שובל']];
    const items = WM.WARDROBE.filter(it => it.slot === A.tab).map(it => {
      const mine = it.price === 0 || a.owned[it.id], on = a[it.slot] === it.id;
      return '<button class="w-item' + (on ? ' on' : '') + (mine ? '' : ' locked' + (p.coins < it.price ? ' poor' : '')) + '" data-w="' + it.id + '">' +
        (thumbs[it.id] ? '<img alt="" src="' + thumbs[it.id] + '">' : '<span style="width:56px;height:56px;border-radius:50%;margin:10px;border:2.5px solid #17141f;background:' + (it.color || '#fff') + '"></span>') +
        it.name + '<small>' + (mine ? '<span class="mine">' + (on ? 'עליי' : 'שלי') + '</span>' : I.coin + ' ' + it.price) + '</small></button>';
    }).join('');
    ui.innerHTML = '<div class="arc-top"><a class="chip" href="index.html" id="toMap">' + I.back + ' לתרגול</a><span class="sp"></span><span class="chip">' + I.coin + ' <span id="mCoins">' + p.coins + '</span></span></div>' +
      '<div class="arc-panel">' +
      '<div class="bank' + (has ? '' : ' empty') + '">' + I.clock + '<div><div class="big" id="mTime">' + mmss(p.play) + '</div></div><p>' +
      (has ? '<b>זמן משחק</b><br>בערך ' + WM.PLAY.rate + ' דקות תרגול באנגלית = דקת משחק.' : '<b>נגמר זמן המשחק</b><br>בערך ' + WM.PLAY.rate + ' דקות תרגול באנגלית = דקת משחק.') + '</p></div>' +
      (has ? '' : '<a class="btn big earn" href="index.html">' + I.book + ' לתרגל ולהרוויח זמן</a>') +
      (renderer ? '' : '<div class="no-gl"><b>הדפדפן הזה לא הצליח להפעיל תלת־ממד</b><p>מה לנסות: לפתוח את הקישור ב־Chrome עצמו ולא מתוך וואטסאפ, לעדכן את Chrome, ולהפעיל מחדש את הטלפון.</p>' +
        '<button class="btn" id="glRetry">לנסות שוב</button><code dir="ltr">' + esc(A.glWhy || '') + ' · ' + esc((/(Chrome|Version|SamsungBrowser|Firefox)\/[\d.]+/.exec(navigator.userAgent) || ['?'])[0]) + ' · ' + esc((/Android [\d.]+/.exec(navigator.userAgent) || [''])[0]) + '</code></div>') +
      '<h2 class="arc-h">משחקים</h2><div class="g-cards">' + cards + '</div>' +
      '<h2 class="arc-h">הארון</h2><div class="w-tabs">' + slots.map(s => '<button class="w-tab' + (A.tab === s[0] ? ' on' : '') + '" data-t="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>' +
      '<div class="w-grid">' + items + '</div><p class="sheet-sub" style="margin-top:14px">מטבעות מרוויחים רק בתרגול אנגלית.</p></div>';
    $('.arc-panel').scrollTop = keep;
    $$('.g-card').forEach(b => b.onclick = () => { Sfx.unlock(); Sfx.tap(); gameSheet(b.dataset.g); });
    const retry = $('#glRetry');
    if (retry) retry.onclick = () => { window.location.href = 'arcade.html?r=' + Date.now(); };
    $$('.w-tab').forEach(b => b.onclick = () => { Sfx.tap(); A.tab = b.dataset.t; drawMenu(); });
    $$('.w-item').forEach(b => b.onclick = () => {
      Sfx.unlock();
      const res = WM.wear(p, b.dataset.w);
      if (res === 'poor') { Sfx.wrong(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 320); return; }
      if (res === 'bought') Sfx.power(); else Sfx.tap();
      save();
      if (lob) lob.dress();
      drawMenu();
    });
  }

  /** Before a game: play, and the upgrades that change how it plays. */
  function gameSheet(id) {
    const def = A.games[id], p = A.player;
    const ups = WM.UPGRADES.filter(u => u.game === id);
    const pk = def.pick ? def.pick(p) : null;
    let opt = pk ? { level: pk.cur } : null;
    const el = sheet('<button class="sheet-x" aria-label="סגירה">' + I.x + '</button><h2>' + def.title + '</h2><p class="sheet-sub">' + def.desc + (def.pad && window.innerHeight > window.innerWidth ? ' כדאי לסובב את הטלפון לרוחב.' : '') + (p.arcade.best[id] ? ' · שיא ' + p.arcade.best[id] : '') + '</p>' +
      (pk ? '<div class="picks">' + pk.items.map(it => '<button class="pick' + (it.open ? '' : ' shut') + (it.v === pk.cur ? ' on' : '') + '" data-v="' + it.v + '"' + (it.open ? '' : ' disabled') + ' style="--pc:' + it.color + '"><b>' + esc(it.name) + '</b><small>' + esc(it.sub) + '</small></button>').join('') + '</div>' : '') +
      '<button class="btn big primary" id="gsPlay">שחקו · ' + mmss(p.play) + '</button>' +
      '<h3 class="up-h">שדרוגים <span class="chip">' + I.coin + ' ' + p.coins + '</span></h3><div class="ups">' + ups.map(u => {
        const have = p.arcade.up[u.id];
        return '<button class="up' + (have ? ' have' : (p.coins < u.price ? ' poor' : '')) + '" data-u="' + u.id + '"><span><b>' + u.name + '</b>' + u.desc + '</span><small>' + (have ? 'שלי' : I.coin + ' ' + u.price) + '</small></button>';
      }).join('') + '</div>');
    const close = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    $('.sheet-x', el).onclick = close;
    el.onclick = e => { if (e.target === el) close(); };
    $$('.pick', el).forEach(b => b.onclick = () => { opt = { level: Number(b.dataset.v) }; $$('.pick', el).forEach(x => x.classList.toggle('on', x === b)); Sfx.tap(); });
    $('#gsPlay', el).onclick = () => { close(); startGame(id, opt); };
    $$('.up', el).forEach(b => b.onclick = () => {
      const res = WM.buyUpgrade(p, b.dataset.u);
      if (res === 'poor') { Sfx.wrong(); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 320); return; }
      if (res !== 'bought') return;
      Sfx.power(); save(); close(); drawMenu(); gameSheet(id);
    });
  }

  // ---------- a game run ----------
  function sheet(html) {
    const el = document.createElement('div');
    el.className = 'sheet-wrap';
    el.innerHTML = '<div class="sheet over">' + html + '</div>';
    ui.appendChild(el);
    return el;
  }
  function toast(text, cls, sub) {
    $$('.g-toast').forEach(x => x.parentNode.removeChild(x));
    const el = document.createElement('div');
    el.className = 'g-toast ' + (cls || '');
    el.innerHTML = '<span dir="auto">' + esc(text) + '</span>' + (sub ? '<small dir="auto">' + esc(sub) + '</small>' : '');
    ui.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1500);
  }
  function startGame(id, opt) {
    const def = A.games[id], p = A.player;
    if (!def || !renderer || p.play <= 0) return;
    A.mode = 'game';
    document.body.className = 'arcade playing';
    renderer.toneMapping = T.NoToneMapping; renderer.toneMappingExposure = 1;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(60, 1, 0.1, 400);
    const pal = A.buildPal(p.arcade);
    pal.rotation.y = Math.PI;
    scene.add(pal);
    const fx = A.fx(scene);
    const rnd = WM.rng((Date.now() & 0xfffffff) ^ WM.hash(p.name));
    const run = A.run = { id, def, paused: false, over: false, ended: false, revives: 0, clock: 0, overtime: 0, sinceSave: 0, startBest: p.arcade.best[id] || 0, shownSec: -1, game: null, t: 0 };
    ui.innerHTML = '<div class="g-hud"><div class="g-score"><span id="gScore">0</span><small id="gSub">' + (def.unit || '') + '</small></div><span class="sp"></span>' +
      '<span class="chip play" id="gTime">' + I.clockW + ' <span id="gT">' + mmss(p.play) + '</span></span><button class="icon-btn" id="gPause" aria-label="הפסקה">' + I.pause + '</button></div>' +
      '<div class="g-buffs" id="gBuffs"></div><div class="g-hint" id="gHint">' + def.hint + '</div>';
    setTimeout(() => { const h = $('#gHint'); if (h) h.style.opacity = '0'; }, 4200);
    const has = uid => !!p.arcade.up[uid];
    if (def.pad) {
      const extra = def.padExtra ? def.padExtra(has) : '';
      const pad = document.createElement('div');
      pad.className = 'g-pad';
      pad.innerHTML = '<button data-k="left" aria-label="שמאלה">' + I.left + '</button><button data-k="right" aria-label="ימינה">' + I.right + '</button><span class="sp"></span>' +
        (extra ? '<button data-k="power" class="pw" id="gPower">' + extra + '</button>' : '') +
        (def.padAct ? '<button data-k="act" class="act hide" id="gAct" aria-label="לזרוק">✦</button>' : '') +
        (def.padDown ? '<button data-k="down" class="dn" aria-label="למטה">' + I.down + '</button>' : '') + '<button data-k="jump" class="jump" aria-label="קפיצה">' + I.up + '</button>';
      ui.appendChild(pad);
      $$('button', pad).forEach(b => {
        const k = b.dataset.k;
        const set = down => e => { e.preventDefault(); Sfx.unlock(); b.classList.toggle('down', down); if (run.game && run.game.key && !run.paused && !run.ended) run.game.key(k, down); };
        b.addEventListener('pointerdown', set(true));
        b.addEventListener('pointerup', set(false));
        b.addEventListener('pointercancel', set(false));
        b.addEventListener('pointerleave', set(false));
        b.addEventListener('contextmenu', e => e.preventDefault());
      });
    }
    $('#gPause').onclick = () => pause();
    const elScore = $('#gScore'), elT = $('#gT'), elChip = $('#gTime'), elBuffs = $('#gBuffs');
    let ask = null, lastScore = -1, lastBuffs = '';
    const ctx = {
      T, A, scene, camera, pal, fx, rnd, look: p.arcade, shadows: A.shadows, has, ui, renderer, I,
      mem: p.arcade[id] && typeof p.arcade[id] === 'object' ? p.arcade[id] : null, opt: opt || null, save,
      power(ready) { const b = $('#gPower'); if (b) b.classList.toggle('ready', !!ready); },
      act(on) { const b = $('#gAct'); if (b) b.classList.toggle('hide', !on); },
      say(en) { try { Sfx.say(en); } catch (e) { /* no voice */ } },
      score(n) { if (n !== lastScore) { lastScore = n; elScore.textContent = n; } },
      buffs(html) { if (html !== lastBuffs) { lastBuffs = html; elBuffs.innerHTML = html; } },
      toast,
      /** Next mini question, or null when the words did not load. */
      gate() { return A.world ? WM.wordGate(A.world, rnd) : null; },
      ask(g) {
        if (ask && ask.parentNode) ask.parentNode.removeChild(ask);
        ask = null;
        if (!g) return;
        ask = document.createElement('div');
        ask.className = 'g-ask';
        ask.innerHTML = '<small>' + (def.askHint || 'איך אומרים?') + '</small>' + esc(g.he);
        ui.appendChild(ask);
      },
      gateDone(g, ok) {
        ctx.ask(null);
        if (ok) {
          const got = WM.earnPlay(p, WM.PLAY.gate);
          run.overtime = 0;
          toast(g.en, 'good', got ? '+' + got + ' שניות משחק' : 'נכון!');
          Sfx.power();
          try { Sfx.say(g.en); } catch (e) { /* no voice */ }
        } else {
          toast(g.en, 'bad', g.he);
          Sfx.wrong();
        }
      },
      over() { if (!run.over) { run.over = true; setTimeout(() => { if (run.over) gameOver('crash'); }, 650); } },
    };
    const game = run.game = def.create(ctx);
    current = {
      scene, camera, sun: game.sun,
      resize(aspect) { if (game.resize) game.resize(aspect); },
      update(dt, raw) {
        fx.update(dt);
        if (run.paused || run.ended) return;
        watchSpeed(raw);
        game.update(dt);
        if (run.over) return;
        run.t += dt;
        if (p.play > 0) WM.spendPlay(p, dt); else run.overtime += dt;
        run.sinceSave += dt;
        if (run.sinceSave > 5) { run.sinceSave = 0; save(); }
        const sec = Math.ceil(p.play);
        if (sec !== run.shownSec) {
          run.shownSec = sec;
          elT.textContent = p.play > 0 ? mmss(p.play) : 'סיבוב אחרון';
          elChip.className = 'chip play' + (p.play < 15 ? ' low' : '');
          if (sec === 0) toast('נגמר הזמן — סיבוב אחרון!', 'gold');
        }
        if (run.overtime > WM.PLAY.overtime) { run.over = true; gameOver('time'); }
      },
    };
    fit();
  }
  function pause() {
    const run = A.run;
    if (!run || run.paused || run.over || run.ended) return;
    run.paused = true;
    save();
    const el = sheet('<h2>הפסקה</h2><p class="sheet-sub">השעון עצר.</p><button class="btn big primary" id="pGo">ממשיכים</button><button class="btn big" id="pQuit">יציאה לתפריט</button>');
    $('#pGo', el).onclick = () => { ui.removeChild(el); run.paused = false; };
    $('#pQuit', el).onclick = () => { finishRun(); showMenu(); };
  }
  function finishRun() {
    const run = A.run, p = A.player;
    if (!run || run.ended) return 0;
    run.ended = true;
    const score = run.game.score();
    if (score > (p.arcade.best[run.id] || 0)) p.arcade.best[run.id] = score;
    save();
    return score;
  }
  function gameOver(why) {
    const run = A.run, p = A.player;
    if (!run || run.ended) return;
    const score = run.game.score(), cost = WM.reviveCost(run.revives);
    const canRevive = why === 'crash' && run.revives < 2 && p.coins >= cost && (p.play > 0 || run.overtime < WM.PLAY.overtime - 10);
    const record = score > run.startBest && score > 0;
    const el = sheet((record ? '<div class="rec">שיא חדש!</div>' : '') + '<h2>' + (why === 'time' ? 'נגמר הזמן' : run.def.overTitle || 'אופס!') + '</h2>' +
      '<p class="big-num">' + score + '</p><p class="sheet-sub">' + (run.def.unit || '') + ' · שיא: ' + Math.max(score, run.startBest) + '</p>' +
      (canRevive ? '<button class="btn big good" id="oRev">' + I.heart + ' להמשיך מכאן · ' + I.coin + ' ' + cost + '</button>' : '') +
      (p.play > 0 ? '<button class="btn big primary" id="oAgain">שוב! · ' + mmss(p.play) + '</button>' : '<a class="btn big primary" href="index.html">' + I.book + ' לתרגל ולהרוויח זמן</a>') +
      '<button class="btn big" id="oMenu">לתפריט</button>');
    if (record) Sfx.win(); else Sfx.lose();
    save();
    const rev = $('#oRev', el);
    if (rev) rev.onclick = () => {
      p.coins -= cost; run.revives++; run.over = false;
      save();
      ui.removeChild(el);
      run.game.revive();
      Sfx.power();
    };
    const again = $('#oAgain', el);
    if (again) again.onclick = () => { finishRun(); startGame(run.id); };   // no choice given: the game goes on from the furthest level
    $('#oMenu', el).onclick = () => { finishRun(); showMenu(); };
    $$('a', el).forEach(a => a.addEventListener('click', finishRun));
  }

  // ---------- input ----------
  function input() {
    let sx = 0, sy = 0, lx = 0, down = false, id = null;
    const game = () => (A.mode === 'game' && A.run && !A.run.paused && !A.run.over && !A.run.ended) ? A.run.game : null;
    canvas.addEventListener('pointerdown', e => {
      Sfx.unlock();
      down = true; id = e.pointerId; sx = lx = e.clientX; sy = e.clientY;
      const g = game(); if (g && g.tap) g.tap();
      e.preventDefault();
    });
    window.addEventListener('pointermove', e => {
      if (!down || e.pointerId !== id) return;
      const g = game();
      if (!g) return;
      const w = window.innerWidth;
      if (g.drag) g.drag((e.clientX - lx) / w);
      lx = e.clientX;
      if (g.swipe) {
        const dx = e.clientX - sx, dy = e.clientY - sy, need = 26;
        if (Math.abs(dx) > need || Math.abs(dy) > need) {
          g.swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
          sx = e.clientX; sy = e.clientY;
        }
      }
    });
    const up = e => { if (e.pointerId === id) down = false; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', e => {
      const g = game();
      if (!g) return;
      const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'up', g: 'power', x: 'act', f: 'act' }[e.key];
      if (!k) return;
      e.preventDefault();
      if (g.swipe) g.swipe(k);
      if (g.drag && (k === 'left' || k === 'right')) g.drag(k === 'left' ? -0.09 : 0.09);
      if (g.key && !e.repeat) g.key(k === 'up' ? 'jump' : k, true);
    });
    window.addEventListener('keyup', e => {
      const g = game();
      const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'down', ' ': 'jump', g: 'power', x: 'act', f: 'act' }[e.key];
      if (g && g.key && k) g.key(k, false);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (A.mode === 'game') pause(); else save(); } });
    window.addEventListener('pagehide', () => { if (A.mode === 'game' && A.run && !A.run.ended) save(); });
    window.addEventListener('resize', fit);
    document.addEventListener('touchmove', e => { if (A.mode === 'game') e.preventDefault(); }, { passive: false });
  }

  // ---------- boot ----------
  function boot() {
    const p = A.player = loadPlayer();
    if (!p) { window.location.replace('index.html'); return; }
    Sfx.on = p.sound;
    WM.setRate(store.get('wm_rate'));
    // a parent's test link: arcade.html#time=10 gives 10 minutes of play; "&worlds" also opens every world of the platform game
    const hash = window.location.hash || '', tm = /[#&]time=(\d+)/.exec(hash);
    if (tm) {
      p.play = Math.min(WM.PLAY.cap, p.play + Number(tm[1]) * 60);
      if (/[#&]worlds\b/.test(hash) && p.arcade.jump.lvl < 24) p.arcade.jump.lvl = 24;
      save();
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
    try {
      if (Tracker) {
        Tracker.attach();
        if (Tracker.getProfiles().some(x => x.name === p.name)) Tracker.setCurrent(p.name);
        Tracker.setPage({ topic: 'menu' });   // arcade time never counts as practice
      }
    } catch (e) { /* tracking is optional */ }
    const ok = initGL();
    input();
    const go = () => {
      if (ok) { makeThumbs(); window.requestAnimationFrame(t => { last = t; frame(t); }); }
      showMenu();
    };
    let started = false;
    const once = () => { if (!started) { started = true; go(); } };
    try { document.fonts.load('700 64px Fredoka', 'abc אבג').then(once, once); } catch (e) { once(); }
    setTimeout(once, 1500);
    fetch('data/content.json', { cache: 'no-cache' }).then(r => r.json()).then(data => {
      const content = WM.localize(data, p.gender);
      A.world = content.worlds.filter(w => w.id === p.world)[0] || content.worlds[0];
    }).catch(() => { A.world = null; });
  }
  A.showMenu = showMenu; A.startGame = startGame; A.pause = pause;
  boot();
})();
