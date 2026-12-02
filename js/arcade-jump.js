/**
 * arcade-jump.js — "Jump Land": a side-scrolling platform adventure.
 *
 * Eight worlds, three levels each; the third ends with a boss. Every world has
 * its own look and its own rule: jelly that bounces, caves that go down,
 * slippery ice peaks that go up, a sea to swim in, lava, a cloud kingdom of
 * winds, vines and cannons, and low gravity in space. A level is always built
 * the same way from its number, so it can be learned; three big diamonds hide
 * in each one and are kept, with the furthest level, in player.arcade.jump.
 *
 * Moves: run, jump, kick from wall to wall, slam down (the down button in the
 * air: breaks cracked tiles, sweeps enemies), climb vines (hold jump), swim
 * (tap jump), ride lifts, winds and cannons. Three hearts; a pit costs one.
 * Shop upgrades: double jump, giant, umbrella glide, gates to a 3D bridge.
 *
 * The land is a row of columns: cols[i] = {h ground top, pit, plats: solid
 * tiles, roof, box, ...}; collisions with those are on the grid. Clouds and
 * lifts (`rides`) are one-way platforms: you land on them only from above.
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const WORLDS = [
    { name: 'אחו הפרחים', ground: ['#d98f52', '#cc8346'], top: '#4fc97c', sky: ['#3fb0ff', '#aee3ff', '#eafff2'], back: ['#86dfa6', '#a9ebc0'], deco: ['#ff6b5e', '#ffd84d', '#ff8fc7'], foe: '#19c8b9', kind: 'hill', amb: { c: '#ffc2dc', vx: -0.7, vy: -0.6, s: 0.2 }, hemi: 0.62, dir: 0.75,
      table: { walk: 2, gap: 3, stairs: 2, clouds2: 2, boxes: 3, spring: 2, tower: 2, vine: 1, drop: 1, turbo: 1, mover: 1, shell: 4, bricks: 2, hidden: 2, sky: 2, burrow: 3 } },
    { name: 'ארץ הממתקים', ground: ['#ff8fba', '#ff7aad'], top: '#fff1cf', sky: ['#ff7fae', '#ffc09a', '#fff0c9'], back: ['#ffb5d3', '#ffd0e3'], deco: ['#b98cff', '#7cc8ff', '#ffffff'], foe: '#b98cff', kind: 'hill', amb: { c: '#fff3a8', vx: 0.2, vy: -0.3, s: 0.16 }, hemi: 0.66, dir: 0.7,
      table: { walk: 2, gap: 2, bouncy: 4, boxes: 2, spring: 2, crumble: 3, tower: 2, clouds2: 1, turbo: 1, drop: 1, cannon: 1, shell: 3, bricks: 2, hidden: 2, sky: 2, burrow: 2, crush: 1 } },
    { name: 'מערות הבדולח', ground: ['#5a4a8c', '#51417f'], top: '#8a78d0', sky: ['#0d0a26', '#1d1650', '#3b2a7a'], back: ['#2a2060', '#3a2c7a'], deco: ['#5ce1ff', '#ff5cc8', '#9dff7a'], foe: '#ff7ad1', kind: 'spike', amb: { c: '#7cf0ff', vx: 0.1, vy: 0.25, s: 0.13 }, hemi: 0.5, dir: 0.55, roof: 9, glow: true, noSun: true,
      table: { walk: 2, bats: 3, drop: 4, crumble: 2, mover: 2, boxes: 2, gap: 2, chimney: 1, stairs: 1, shell: 3, bricks: 3, hidden: 2, burrow: 2, crush: 3 } },
    { name: 'פסגות הקרח', ground: ['#7fbdf0', '#72b0e6'], top: '#ffffff', sky: ['#2f62cf', '#8fc8ff', '#e8f7ff'], back: ['#bfe0ff', '#dceeff'], deco: ['#5ce1ff', '#ffffff', '#b98cff'], foe: '#5c8bff', kind: 'cone', amb: { c: '#ffffff', vx: -0.9, vy: -1.6, s: 0.17 }, hemi: 0.7, dir: 0.7, ice: true,
      table: { walk: 2, icicle: 3, tower: 3, chimney: 2, lift: 2, gap: 2, stairs: 2, boxes: 1, spring: 1, drop: 1, shell: 3, bricks: 1, hidden: 1, sky: 2, burrow: 2, crush: 1 } },
    { name: 'ים הבועות', ground: ['#e0b877', '#d4aa68'], top: '#f5dfa5', sky: ['#0b4f9e', '#1f86d6', '#5fd0e6'], back: ['#1f9e8a', '#27b39c'], deco: ['#ff6b8a', '#ffb347', '#b98cff'], foe: '#ff8fc7', kind: 'weed', amb: { c: '#e8fbff', vx: 0.1, vy: 1.3, s: 0.2 }, hemi: 0.68, dir: 0.6, water: true, noSun: true,
      table: { swim: 3, reef: 3, tunnel: 3, fish: 2, wbox: 2, trench: 2, hidden: 2, bricks: 1 } },
    { name: 'הר הגעש', ground: ['#4a3b47', '#40323d'], top: '#6b5560', sky: ['#2a0d14', '#8c2a1c', '#ff8a3c'], back: ['#3a2530', '#55303a'], deco: ['#ff7a2a', '#ffd84d', '#8a8a99'], foe: '#ff5a3c', kind: 'cone', amb: { c: '#ffb347', vx: 0.3, vy: 1.6, s: 0.14 }, hemi: 0.6, dir: 0.7, lava: true,
      table: { walk: 2, gap: 2, fire: 4, lift: 2, crumble: 2, mover: 2, spring: 1, boxes: 1, drop: 1, tower: 1, chimney: 1, shell: 3, bricks: 2, hidden: 1, burrow: 2, crush: 3 } },
    { name: 'ממלכת העננים', ground: ['#ffffff', '#eef2ff'], top: '#ffd76a', sky: ['#5a7dff', '#ffb0d0', '#fff3c4'], back: ['#ffffff', '#ffe6f2'], deco: ['#ffd84d', '#ff8fc7', '#7cc8ff'], foe: '#ffb347', kind: 'cloud', amb: { c: '#fff7c9', vx: 0.5, vy: 0.2, s: 0.15 }, hemi: 0.7, dir: 0.65,
      table: { draft: 3, vine: 2, cannon: 3, mover: 3, crumble: 2, tower: 2, gap: 2, bats: 2, lift: 2, boxes: 1, drop: 1, shell: 2, hidden: 2, sky: 3, burrow: 2 } },
    { name: 'חלל הכוכבים', ground: ['#6d62a8', '#62579c'], top: '#3fd4ba', sky: ['#05030f', '#17104a', '#52349f'], back: ['#ff8fc7', '#7cc8ff'], deco: ['#ffe45c', '#ff5cc8', '#5ce1ff'], foe: '#9dff7a', kind: 'planet', amb: { c: '#ffffff', vx: -0.15, vy: 0, s: 0.16 }, hemi: 0.55, dir: 0.75, grav: 0.6, glow: true,
      table: { gap: 3, mover: 2, bats: 3, chimney: 2, cannon: 2, clouds2: 2, boxes: 2, walk: 1, crumble: 2, tower: 1, drop: 1, lift: 1, shell: 3, bricks: 2, hidden: 2, burrow: 2, crush: 2 } },
  ];
  const NW = WORLDS.length, PER = 3;
  const cleanMem = m => { const o = m && typeof m === 'object' ? m : {}; if (!(o.lvl >= 0)) o.lvl = 0; if (!o.gems || typeof o.gems !== 'object') o.gems = {}; return o; };
  const bits = n => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx;
    const mat = A.mat, mesh = A.mesh, Sfx = window.Sfx, WMx = window.WM;
    const C = c => new T.Color(c);
    const has = { dbl: ctx.has('jump_double'), giant: ctx.has('jump_giant'), zone: ctx.has('jump_zone'), glide: ctx.has('jump_glide') };
    const mem = cleanMem(ctx.mem);
    const startLevel = Math.max(0, Math.min(mem.lvl, ctx.opt && ctx.opt.level >= 0 ? Math.floor(ctx.opt.level) : mem.lvl));

    // ----- the sky, far shapes, floating dust -----
    const sky = A.sky(scene);
    const lights = A.stdLights(scene, { hemi: 0.62, dir: 0.75 });
    const sc = lights.sun.shadow.camera;
    sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -10; sc.updateProjectionMatrix();
    const gBall = new T.SphereGeometry(1, 20, 14), gPeak = new T.ConeGeometry(1, 1, 6), gCloud = new T.IcosahedronGeometry(1, 1), gBox = new T.BoxGeometry(1, 1, 1);
    const backA = mat('#86dfa6', { roughness: 1 }), backB = mat('#a9ebc0', { roughness: 1 }), snow = mat('#ffffff', { roughness: 1 });
    const backs = [], clouds = [];
    for (let i = 0; i < 10; i++) {
      const m = mesh(gBall, i % 2 ? backB : backA, 0, 0, -15 - (i % 3) * 7, scene, false);
      const cap = mesh(gPeak, snow, 0, 0.36, 0, m, false); cap.scale.set(0.3, 0.3, 0.3);
      const ring = mesh(new T.TorusGeometry(1.5, 0.06, 6, 28), snow, 0, 0, 0, m, false); ring.rotation.x = 1.2;
      backs.push({ m, cap, ring, off: i * 11 + rnd() * 5, k: 0.45 + (i % 3) * 0.15, r: rnd() });
    }
    const cloudMat = mat('#ffffff', { roughness: 1, flatShading: true });
    for (let i = 0; i < 8; i++) {
      const g = new T.Group();
      for (let j = 0; j < 3; j++) mesh(gCloud, cloudMat, (j - 1) * 1.5, (j % 2) * 0.5, 0, g, false).scale.setScalar(1.1 + ((i + j) % 3) * 0.4);
      g.position.z = -10 - (i % 3) * 5;
      scene.add(g);
      clouds.push({ m: g, off: i * 13 + 4, k: 0.3 + (i % 3) * 0.12, y: 4 + (i * 2.7) % 9 });
    }
    const sunMat = new T.MeshBasicMaterial({ color: '#fff2a8' });
    const sunDisc = mesh(new T.CircleGeometry(3, 36), sunMat, 0, 0, -40, scene, false);
    const AMB = 70, ambPos = new Float32Array(AMB * 3), ambGeo = new T.BufferGeometry();
    for (let i = 0; i < AMB; i++) { ambPos[i * 3] = rnd() * 34 - 17; ambPos[i * 3 + 1] = rnd() * 22 - 6; ambPos[i * 3 + 2] = rnd() * 9 - 7; }
    ambGeo.setAttribute('position', new T.BufferAttribute(ambPos, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32;
    const dg = dot.getContext('2d'), grd = dg.createRadialGradient(16, 16, 1, 16, 16, 15);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = grd; dg.fillRect(0, 0, 32, 32);
    const ambMat = new T.PointsMaterial({ size: 0.2, map: new T.CanvasTexture(dot), transparent: true, depthWrite: false, opacity: 0.9 });
    const amb = new T.Points(ambGeo, ambMat); amb.frustumCulled = false; scene.add(amb);
    const sea = mesh(new T.PlaneGeometry(90, 60), new T.MeshBasicMaterial({ color: '#1f7fe0', transparent: true, opacity: 0, depthWrite: false }), 0, 0, 2.4, scene, false);
    let landNow = -1, seaK = 0;
    function setLand(w) {
      if (w === landNow) return;
      landNow = w;
      const L = WORLDS[w];
      sky.set(C(L.sky[0]), C(L.sky[1]), C(L.sky[2]));
      backA.color.set(L.back[0]); backB.color.set(L.back[1]);
      lights.hemi.intensity = L.hemi; lights.sun.intensity = L.dir;
      ambMat.color.set(L.amb.c); ambMat.size = L.amb.s;
      sunDisc.visible = !L.noSun; sunMat.color.set(w === 7 ? '#dfe6ff' : (w === 5 ? '#ff7a3c' : '#fff2a8'));
      const showClouds = !(L.roof || L.water || w === 7);
      clouds.forEach(c => { c.m.visible = showClouds; });
      backs.forEach((b, i) => {
        const m = b.m, r = b.r;
        m.geometry = L.kind === 'hill' || L.kind === 'planet' ? gBall : (L.kind === 'cloud' ? gCloud : gPeak);
        b.cap.visible = L.kind === 'cone' && w === 3; b.ring.visible = L.kind === 'planet' && i % 3 === 0;
        b.y = -3 + (i % 2);
        if (L.kind === 'hill') m.scale.set(7 + (i % 4) * 2.5, 4 + (i % 3) * 2.2, 3);
        else if (L.kind === 'cone') { m.scale.set(6 + (i % 3) * 2.5, 11 + (i % 4) * 3, 3); b.y = 1 + (i % 3); }
        else if (L.kind === 'spike') { m.scale.set(1.6 + r * 1.5, 7 + (i % 4) * 3, 1.6); b.y = i % 2 ? 14 : -2; m.rotation.z = i % 2 ? Math.PI : 0; }
        else if (L.kind === 'weed') { m.scale.set(0.9 + r, 8 + (i % 4) * 2.5, 0.9); b.y = 0; }
        else if (L.kind === 'cloud') { m.scale.set(6 + (i % 3) * 2, 2.6 + r, 2.4); b.y = -4 + (i % 4) * 4; }
        else { const s = 1.4 + r * 3.2; m.scale.set(s, s, s); b.y = 3 + (i * 3.7) % 13; }
        if (L.kind !== 'spike') m.rotation.z = 0;
      });
    }

    // ----- shared shapes -----
    const mInk = mat('#17141f'), mWhite = mat('#ffffff', { roughness: 0.3 }), mLeaf = mat('#3fae5a', { flatShading: true }), mTrunk = mat('#a8703f'), mRock = mat('#5b5566', { flatShading: true });
    const mGift = mat('#ffd84d', { roughness: 0.4 }), mRibbon = mat('#ff5c9d'), mUsed = mat('#cfc4b0'), mCrack = mat('#c9a27a', { roughness: 1 });
    const mSpike = mat('#ff6b5e'), mJumper = mat('#ff9d3c', { roughness: 0.35 }), mBat = mat('#8a5cf0', { roughness: 0.4 });
    const mSpring = mat('#ff5c9d'), mCoil = mat('#d9d9e6', { metalness: 0.6, roughness: 0.3 }), mArrow = mat('#ffe45c', { emissive: C('#ffb300'), emissiveIntensity: 0.8 });
    const mRide = mat('#ffffff', { roughness: 0.5 }), mRideEdge = mat('#7cc8ff'), mLift = mat('#ffd84d', { roughness: 0.4 }), mCrumb = mat('#ffe1ef', { roughness: 0.8 });
    const mJelly = new T.MeshStandardMaterial({ color: '#ff5c9d', transparent: true, opacity: 0.85, roughness: 0.15, emissive: C('#c2185b'), emissiveIntensity: 0.35 });
    const mLava = new T.MeshBasicMaterial({ color: '#ff6a1a' }), mFire = mat('#ffd84d', { emissive: C('#ff5a00'), emissiveIntensity: 1.2 });
    const mIce = new T.MeshStandardMaterial({ color: '#c9f2ff', transparent: true, opacity: 0.85, roughness: 0.1 });
    const mWind = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false });
    const mDoor = new T.MeshStandardMaterial({ color: '#ffd84d', transparent: true, opacity: 0.6, emissive: C('#ffb300'), emissiveIntensity: 0.7 });
    const mGold = mat('#ffd84d', { metalness: 0.5, roughness: 0.3 });
    const mBrick = mat('#e2854a', { roughness: 0.9 }), mShell = mat('#3fbf6f', { roughness: 0.3 }), mSwitch = mat('#5c8bff', { roughness: 0.3, emissive: C('#2f5fe0'), emissiveIntensity: 0.5 });
    const gSlime = new T.SphereGeometry(0.46, 18, 12, 0, 6.2832, 0, 1.5708), gRound = new T.SphereGeometry(0.4, 16, 12), gEye = new T.SphereGeometry(0.1, 10, 8), gPupil = new T.SphereGeometry(0.05, 8, 6), gCone = new T.ConeGeometry(0.13, 0.3, 6);
    const gWing = new T.ConeGeometry(0.32, 0.6, 3), gCyl = new T.CylinderGeometry(0.5, 0.5, 1, 12);
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.32, a = i * Math.PI / 5 + Math.PI / 2; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const gStar = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); gStar.center();
    const mStar = mat('#ffd84d', { emissive: C('#ffb300'), emissiveIntensity: 0.7, roughness: 0.3 });
    const gGem = new T.OctahedronGeometry(0.34), mGem = mat('#5ce1ff', { emissive: C('#1fb6e0'), emissiveIntensity: 0.9, flatShading: true });
    const mBig = mat('#ff5cc8', { emissive: C('#d81b8c'), emissiveIntensity: 1, flatShading: true });
    const mBigOld = new T.MeshStandardMaterial({ color: '#ff5cc8', transparent: true, opacity: 0.35, flatShading: true });
    const gHeart = (function () { const s = new T.Shape(); s.moveTo(0, -0.3); s.bezierCurveTo(-0.5, 0.05, -0.25, 0.42, 0, 0.16); s.bezierCurveTo(0.25, 0.42, 0.5, 0.05, 0, -0.3); const g = new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); g.center(); return g; })();
    const mHeart = mat('#ff4d6d', { emissive: C('#c2183a'), emissiveIntensity: 0.6 });
    const mBubble = new T.MeshStandardMaterial({ color: '#7cf0ff', transparent: true, opacity: 0.4, roughness: 0.1, emissive: C('#2ab8d8'), emissiveIntensity: 0.5, depthWrite: false });
    const RAINBOW = ['#ff6b5e', '#ffd84d', '#46d9a0', '#7cc8ff', '#b98cff'];
    const wm = [];
    function M(w) {
      if (!wm[w]) {
        const d = WORLDS[w];
        wm[w] = { ga: mat(d.ground[0], { roughness: 0.9 }), gb: mat(d.ground[1], { roughness: 0.9 }), top: mat(d.top, { roughness: 0.8 }), foe: mat(d.foe, { roughness: 0.35 }),
          plat: mat(w === 2 || w === 5 ? d.top : '#ffffff', { roughness: 0.6 }),
          deco: d.deco.map(c => mat(c, { flatShading: true, emissive: C(d.glow ? c : '#000000'), emissiveIntensity: d.glow ? 0.7 : 0 })) };
      }
      return wm[w];
    }

    // ----- the land -----
    const cols = [];
    const enemies = [], stars = [], springs = [], portals = [], pops = [], rides = [], items = [], pads = [], flags = [], vines = [], drafts = [], cannons = [], bosses = [], tips = [], hints = [], switches = [], shots = [], checks = [], burrows = [];
    let made = 0, hcur = 3, genLevel = startLevel, genW = 0, genStage = 0, lr = rnd, lvStart = 0, lvLen = 110, bigIdx = 0, gateMade = false, zoneMade = false, checkMade = false, eggMade = false, waterTop = 0, powersGiven = 0, lastKind = '', swT = 0, swTick = 0;
    const range = (a, b) => { const r = []; for (let y = a; y <= b; y++) r.push(y); return r; };
    function decor(c, w) {
      const d = new T.Group(), k = rnd(), dm = M(w).deco, i = c.i;
      const blob = [mLeaf, dm[1], dm[0], mWhite, dm[0], mRock, mWhite, mRock][w];
      if (w === 2 || (w === 7 && k < 0.5)) {
        for (let j = 0; j < 3; j++) { const m = mesh(gGem, dm[(i + j) % 3], (j - 1) * 0.3, 0.35 + (j === 1 ? 0.2 : 0), 0, d, false); m.scale.set(0.5, 1.1 + (j === 1 ? 0.7 : 0), 0.5); m.rotation.z = (j - 1) * -0.25; }
      } else if (k < 0.4) {
        mesh(gBox, w === 0 ? mLeaf : mWhite, 0, 0.3, 0, d, false).scale.set(0.06, 0.6, 0.06);
        const t = mesh(gBall, dm[i % 3], 0, 0.68, 0, d, false);
        if (w === 1) t.scale.set(0.3, 0.3, 0.09); else t.scale.setScalar(0.17);
      } else if (k < 0.75) {
        mesh(gBall, blob, 0, 0.18, 0, d, false).scale.set(0.5, 0.34, 0.4);
        mesh(gBall, blob, 0.35, 0.12, 0.05, d, false).scale.set(0.32, 0.24, 0.3);
      } else if (w === 3) {
        mesh(gPeak, mLeaf, 0, 0.7, 0, d, false).scale.set(0.5, 1.2, 0.5); mesh(gPeak, mWhite, 0, 1.25, 0, d, false).scale.set(0.3, 0.6, 0.3);
      } else if (w === 4) {
        for (let j = 0; j < 3; j++) { const m = mesh(gCyl, dm[j], (j - 1) * 0.22, 0.4 + j * 0.12, 0, d, false); m.scale.set(0.14, 0.8 + j * 0.25, 0.14); m.rotation.z = (j - 1) * -0.3; }
      } else if (w === 6) {
        mesh(gCyl, mGold, 0, 0.7, 0, d, false).scale.set(0.3, 1.4, 0.3); mesh(gBall, mWhite, 0, 1.5, 0, d, false).scale.set(0.3, 0.14, 0.3);
      } else {
        mesh(gBox, w === 5 ? mRock : mTrunk, 0, 0.5, 0, d, false).scale.set(0.16, 1, 0.16);
        if (w === 5) mesh(gBox, mRock, 0.2, 0.8, 0, d, false).scale.set(0.4, 0.08, 0.08); else mesh(gCloud, dm[(i + 1) % 3], 0, 1.3, 0, d, false).scale.setScalar(0.62);
      }
      d.position.set(i + 0.5, c.h, -1.05);
      scene.add(d); c.parts.push(d);
    }
    function addCol(h, o) {
      const i = made++, opt = o || {}, w = genW, Wd = WORLDS[w], m = M(w);
      const c = { i, h, pit: !!opt.pit, plats: opt.plats ? opt.plats.slice() : [], cracks: opt.cracks || null, pm: {}, box: null, parts: [], zone: !!opt.zone, w, L: genLevel,
        roof: opt.roof !== undefined ? opt.roof : (Wd.roof && !opt.zone ? h + Wd.roof : null), water: Wd.water ? waterTop : null, bouncy: !!opt.bouncy, wall: !!opt.wall, bump: 0,
        kill: h - (opt.pit && Wd.lava ? 1.6 : 7), bricks: opt.bricks ? opt.bricks.slice() : [] };
      const depth = c.zone ? 6.4 : 3;
      if (!c.pit) {
        let gm = i % 2 ? m.gb : m.ga, tm = m.top;
        if (c.zone) { const col = new T.Color().setHSL((i * 0.03) % 1, 0.85, 0.66); gm = tm = mat(col, { emissive: col, emissiveIntensity: 0.25 }); c.own = gm; }
        const g = mesh(gBox, gm, i + 0.5, h - 9, 0, scene, false); g.scale.set(1, 18, depth); g.receiveShadow = true;
        c.parts.push(g);
        if (c.bouncy) { const t = mesh(gBall, mJelly, i + 0.5, h - 0.02, 0, scene, false); t.scale.set(0.52, 0.3, 1.3); c.parts.push(t); c.dome = t; }
        else { const t = mesh(gBox, tm, i + 0.5, h - 0.1, 0, scene, false); t.scale.set(1.02, 0.22, depth + 0.06); t.receiveShadow = true; c.parts.push(t); }
        if (!c.zone && !opt.bare && !c.bouncy && rnd() < 0.22) decor(c, w);
      } else if (Wd.lava) {
        const l = mesh(gBox, mLava, i + 0.5, h - 6.2, 0, scene, false); l.scale.set(1, 10, 2.9); c.parts.push(l);
      }
      if (c.roof !== null) {
        const r = mesh(gBox, i % 2 ? m.ga : m.gb, i + 0.5, c.roof + 7, 0, scene, false); r.scale.set(1, 14, 3); c.parts.push(r);
        if (rnd() < 0.3) { const s = mesh(gPeak, m.top, i + 0.5, c.roof - 0.4, 0.6 - rnd() * 1.4, scene, false); s.scale.set(0.3, 0.9 + rnd() * 0.8, 0.3); s.rotation.z = Math.PI; c.parts.push(s); }
      }
      if (c.wall) { const dmesh = mesh(gBox, mDoor, i + 0.5, h + 7, 0, scene, false); dmesh.scale.set(0.7, 14, 2.4); c.parts.push(dmesh); c.door = dmesh; }
      for (const y of c.plats) {
        const cracked = c.cracks && c.cracks.indexOf(y) >= 0;
        const pm = mesh(gBox, cracked ? mCrack : m.plat, i + 0.5, y + (cracked ? 0.5 : 0.72), 0, scene);
        pm.scale.set(1, cracked ? 0.98 : 0.56, 2.2); pm.receiveShadow = true;
        if (cracked) { const x1 = mesh(gBox, mInk, 0, 0, 0.51, pm, false); x1.scale.set(0.9, 0.07, 0.02); x1.rotation.z = 0.7; const x2 = mesh(gBox, mInk, 0, 0, 0.51, pm, false); x2.scale.set(0.9, 0.07, 0.02); x2.rotation.z = -0.7; }
        c.parts.push(pm); c.pm[y] = pm;
      }
      for (const y of c.bricks) {
        const bm = mesh(gBox, mBrick, i + 0.5, y + 0.5, 0, scene); bm.scale.set(0.98, 0.98, 2.2); bm.receiveShadow = true;
        mesh(gBox, mInk, 0, 0.17, 0.5, bm, false).scale.set(1, 0.05, 0.03); mesh(gBox, mInk, 0, -0.17, 0.5, bm, false).scale.set(1, 0.05, 0.03);
        mesh(gBox, mInk, (i + y) % 2 ? 0.2 : -0.2, 0, 0.5, bm, false).scale.set(0.05, 0.3, 0.03);
        c.parts.push(bm); c.pm['b' + y] = bm;
      }
      if (opt.box !== undefined && opt.box !== null) {      // a box may sit at height 0
        const g = new T.Group();
        const b = mesh(gBox, mGift, 0, 0, 0, g); b.scale.set(0.94, 0.94, 1.6);
        mesh(gBox, mRibbon, 0, 0, 0, g, false).scale.set(0.2, 0.97, 1.63);
        mesh(gBox, mRibbon, 0, 0, 0, g, false).scale.set(0.97, 0.2, 1.63);
        g.position.set(i + 0.5, opt.box + 0.5, 0);
        scene.add(g);
        c.box = { y: opt.box, used: false, g, body: b, bump: 0, gate: opt.gate || null, power: opt.power || '', inv: !!opt.inv };
        g.visible = !opt.inv;
        c.parts.push(g);
      }
      cols[i] = c;
      return c;
    }
    function star(x, y) { const m = mesh(gStar, mStar, x, y, 0, scene, false); stars.push({ x, y, m, z: 0 }); }
    function gem(x, y) { const m = mesh(gGem, mGem, x, y, 0, scene, false); stars.push({ x, y, m, z: 0, gem: true }); }
    function big(x, y, k) {
      const old = ((mem.gems[genLevel] || 0) >> k) & 1;
      const m = mesh(gGem, old ? mBigOld : mBig, x, y, 0, scene, false); m.scale.setScalar(1.7);
      stars.push({ x, y, m, z: 0, big: true, k, L: genLevel, old: !!old });
    }
    function enemy(x, y, kind, lo, hi) {
      const g = new T.Group(), fm = M(genW).foe;
      if (kind === 'bat') {
        mesh(gRound, mBat, 0, 0.4, 0, g);
        const wl = mesh(gWing, mBat, 0, 0.45, 0.5, g, false), wr = mesh(gWing, mBat, 0, 0.45, -0.5, g, false);
        wl.rotation.x = Math.PI / 2; wr.rotation.x = -Math.PI / 2;
        g.userData.wings = [wl, wr];
        for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.3, 0.48, sx * 0.15, g, false); mesh(gPupil, mInk, 0.38, 0.48, sx * 0.15, g, false); }
      } else if (kind === 'fire') {
        mesh(gRound, mFire, 0, 0.4, 0, g, false); mesh(gPeak, mFire, 0, 0.95, 0, g, false).scale.set(0.3, 0.7, 0.3);
      } else if (kind === 'icicle') {
        const ic = mesh(gPeak, mIce, 0, 0.45, 0, g, false); ic.scale.set(0.34, 0.9, 0.34); ic.rotation.z = Math.PI;
      } else if (kind === 'spark') {
        mesh(gGem, mFire, 0, 0.35, 0, g, false).scale.set(1, 1.3, 1);
      } else if (kind === 'crusher') {
        mesh(gBox, mRock, 0, 0.65, 0, g).scale.set(1.4, 1.3, 1.6);
        const lids = [];
        for (const sx of [-1, 1]) { const ey = mesh(gBox, mWhite, sx * 0.32, 0.72, 0.81, g, false); ey.scale.set(0.3, 0.3, 0.04); mesh(gBox, mInk, sx * 0.32, 0.68, 0.84, g, false).scale.set(0.12, 0.14, 0.04); lids.push(ey); }
        mesh(gBox, mInk, 0, 0.3, 0.81, g, false).scale.set(0.5, 0.07, 0.04);
        g.userData.lids = lids;
      } else if (kind === 'roller') {
        mesh(gRound, mShell, 0, 0.4, 0, g).scale.set(1.05, 1, 1.05);
        mesh(gBox, mGold, 0, 0.4, 0, g, false).scale.set(0.86, 0.1, 0.86);
        const head = new T.Group();
        mesh(gRound, fm, 0.42, 0.34, 0, head, false).scale.setScalar(0.55);
        for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.56, 0.42, sx * 0.1, head, false).scale.setScalar(0.8); mesh(gPupil, mInk, 0.62, 0.42, sx * 0.1, head, false); }
        g.add(head); g.userData.head = head;
      } else {
        const body = kind === 'spike' ? mSpike : (kind === 'jumper' ? mJumper : fm);
        mesh(gSlime, body, 0, 0, 0, g).scale.set(1, kind === 'jelly' ? 1.25 : 0.95, 1);
        for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.2, 0.26, sx * 0.17, g, false); mesh(gPupil, mInk, 0.28, 0.26, sx * 0.17, g, false); }
        if (kind === 'spike') for (let k = -1; k <= 1; k++) mesh(gCone, mInk, k * 0.22, 0.5 - Math.abs(k) * 0.06, 0, g, false);
        if (kind === 'jelly') for (let k = -1; k <= 1; k++) mesh(gBox, body, k * 0.22, -0.22, 0, g, false).scale.set(0.08, 0.45, 0.08);
      }
      g.position.set(x, y, 0);
      scene.add(g);
      const still = kind === 'fire' || kind === 'jelly' || kind === 'icicle' || kind === 'crusher' || lo === hi;
      const e = { x, y, base: y, kind, g, vx: still ? 0 : -(kind === 'bat' ? 2 : 1.4) - lr() * 0.8, lo, hi, alive: true, t: lr() * 6, fall: -1, ball: false, safe: 0, hits: 0, vy: 0, st: 0, t2: 0 };
      enemies.push(e);
      return e;
    }
    /** A cloud to stand on. ax/ay: how far it travels; crumble: falls after you step on it. */
    function ride(x, y, w, ax, crumble, ay) {
      const g = new T.Group();
      const top = mesh(gBox, crumble ? mCrumb : (ay ? mLift : mRide), 0, -0.2, 0, g); top.scale.set(w, 0.4, 2.2); top.receiveShadow = true;
      if (!crumble) mesh(gBox, mRideEdge, 0, -0.44, 0, g, false).scale.set(w * 0.92, 0.12, 2.0);
      g.position.set(x, y, 0);
      scene.add(g);
      const r = { x, y, x0: x, y0: y, w, ax: ax || 0, ay: ay || 0, t: ay ? 0 : lr() * 6, g, crumble: !!crumble, fall: -1, vy: 0, dx: 0, dy: 0 };
      rides.push(r);
      return r;
    }
    function spring(x, y) {
      const sg = new T.Group();
      mesh(new T.CylinderGeometry(0.2, 0.3, 0.3, 10), mCoil, 0, 0.15, 0, sg, false);
      mesh(gBox, mSpring, 0, 0.36, 0, sg).scale.set(0.9, 0.16, 1.2);
      sg.position.set(x, y, 0);
      scene.add(sg);
      springs.push({ x, y, g: sg, t: 0 });
    }
    const pit = n => { const a = made; for (let k = 0; k < n; k++) addCol(hcur, { pit: true }); return a; };
    /** Ground after a pit; longer where gravity is low and jumps are long. */
    const land = n => flat(n + (WORLDS[genW].grav ? 3 : 0));
    function flat(n, o) { const from = made; for (let k = 0; k < n; k++) addCol(hcur, o); return from; }
    function foeKind(d) { const r = lr(); return r < d * 0.3 ? 'spike' : (r < d * 0.3 + 0.25 && d > 0.15 ? 'jumper' : 'slime'); }
    function boxPower() { powersGiven++; if (powersGiven === 1) return 'flower'; const r = lr(); return r < 0.2 ? 'flower' : (r < 0.3 ? 'shield' : (r < 0.4 ? 'magnet' : (r < 0.5 ? 'heart' : (r < 0.66 ? 'multi' : '')))); }
    function vineMesh(x, y0, H) {
      const g = new T.Group();
      mesh(gCyl, mLeaf, 0, H / 2, 0, g, false).scale.set(0.16, H + 0.6, 0.16);
      for (let k = 1; k < H; k++) mesh(gBall, mLeaf, (k % 2 ? 0.2 : -0.2), k, 0.1, g, false).scale.set(0.24, 0.1, 0.16);
      g.position.set(x, y0, 0.9);
      scene.add(g);
      return g;
    }
    const tip = (x, key, text, sub) => tips.push({ x, key, text, sub });
    const highRoof = () => (WORLDS[genW].roof ? { roof: hcur + 16 } : null);
    const withRoof = (o) => { if (WORLDS[genW].roof) o.roof = hcur + 16; return o; };

    // ----- the pieces a level is made of -----
    const K = {
      walk(d) {
        const a = flat(6 + Math.floor(lr() * 4));
        enemy(a + 4.5, hcur, foeKind(d), a + 0.6, made - 0.6);
        if (d > 0.4 && lr() < 0.5) enemy(a + 2.5, hcur, 'slime', a + 0.6, made - 0.6);
        for (let k = 1; k < 4; k++) star(a + k + 0.5, hcur + 1.2);
      },
      gap(d) {
        const w = 2 + (lr() < 0.5 ? 1 : 0) + (d > 0.5 && lr() < 0.4 ? 1 : 0) + (WORLDS[genW].grav ? 2 : 0);
        const a = pit(w);
        for (let k = 0; k < w; k++) star(a + k + 0.5, hcur + 2.3 + Math.sin((k + 0.5) / w * Math.PI) * 1.1);
        land(3);
      },
      stairs() {
        const n = 2 + Math.floor(lr() * 2), base = hcur;
        for (let k = 1; k <= n; k++) { hcur = base + k; flat(2); }
        const a = made - 2;
        star(a + 0.5, hcur + 1.3); star(a + 1.5, hcur + 1.3);
        for (let k = n - 1; k >= 0; k--) { hcur = base + k; flat(2); }
        if (lr() < 0.5) hcur = base + (lr() < 0.5 ? 1 : -1);
        flat(2);
      },
      clouds2(d) {
        const a = made;
        for (let k = 0; k < 10; k++) addCol(hcur, { plats: k >= 2 && k <= 4 ? [hcur + 1] : (k >= 6 && k <= 8 ? [hcur + 3] : []) });
        for (let k = 2; k <= 4; k++) star(a + k + 0.5, hcur + 3.2);
        for (let k = 6; k <= 8; k++) gem(a + k + 0.5, hcur + 5.3);
        enemy(a + 6.5, hcur, foeKind(d), a + 0.6, a + 9.4);
      },
      boxes(d) {
        const a = made, n = 1 + Math.floor(lr() * 3), pw = Math.floor(lr() * n);
        for (let k = 0; k < 7; k++) addCol(hcur, k >= 2 && k < 2 + n ? { box: hcur + 3, power: k - 2 === pw ? boxPower() : '' } : null);
        if (lr() < 0.4 + d * 0.4) enemy(a + 5.5, hcur, foeKind(d), a + 0.6, a + 6.4);
      },
      spring() {
        const a = flat(3);
        spring(a + 2.5, hcur);
        const up = hcur + 4, old = hcur;
        hcur = up;
        const b = flat(5);
        for (let k = 0; k < 4; k++) star(b + k + 0.5, up + 1.3);
        star(a + 2.5, old + 3); star(a + 2.5, old + 4.5);
      },
      crumble() {
        const w = 5 + Math.floor(lr() * 3), a = pit(w);
        for (let k = 0; k < w; k++) { ride(a + k + 0.5, hcur, 1, 0, true); if (k % 2 === 0) star(a + k + 0.5, hcur + 1.2); }
        land(3);
      },
      mover(d) {
        const w = 6 + (d > 0.5 ? 1 : 0), a = pit(w);
        ride(a + w / 2, hcur, 2.6, w / 2 - 1.5, false);
        for (let k = 1; k < w; k += 2) star(a + k + 0.5, hcur + 1.4);
        land(3);
      },
      bats(d) {
        const a = flat(9), n = 2 + (d > 0.4 ? 1 : 0);
        for (let k = 0; k < n; k++) { enemy(a + 2.5 + k * 2.4, hcur + 1.6 + k * 0.5, 'bat', a + 1.8 + k * 2.4, a + 3.2 + k * 2.4); star(a + 2.5 + k * 2.4, hcur + 4.2 + k * 0.5); }
      },
      turbo() {
        const a = flat(12, { bare: true });
        const g = new T.Group();
        for (let k = 0; k < 3; k++) { const ar = mesh(new T.ConeGeometry(0.28, 0.5, 3), mArrow, k * 0.5 - 0.5, 0.05, 0, g, false); ar.rotation.z = -Math.PI / 2; ar.rotation.x = Math.PI / 2; ar.scale.z = 0.3; }
        g.position.set(a + 1.5, hcur + 0.04, 0.6);
        scene.add(g);
        pads.push({ x: a + 1.5, y: hcur, g });
        for (let k = 3; k < 12; k++) star(a + k + 0.5, hcur + 1.1);
        const b = pit(4);
        for (let k = 0; k < 4; k++) star(b + k + 0.5, hcur + 2.6);
        land(3);
      },
      /** Steps of floating tiles up to a high ledge. */
      tower() {
        const a = flat(1);
        for (let k = 0; k < 9; k++) addCol(hcur, { plats: (k === 1 || k === 2) ? [hcur + 1] : ((k === 4 || k === 5) ? [hcur + 3] : ((k === 7 || k === 8) ? [hcur + 5] : [])) });
        for (let s = 0; s < 3; s++) star(a + 2.5 + s * 3 + 0.5, hcur + 3.3 + s * 2);
        hcur += 8;
        const b = flat(4);
        gem(b + 1.5, hcur + 1.2); gem(b + 2.5, hcur + 1.2);
      },
      /** A vine on a cliff: hold jump to climb. */
      vine() {
        const a = flat(3), H = 6 + Math.floor(lr() * 2), x = a + 2.5, y0 = hcur;
        const g = new T.Group();
        mesh(gCyl, mLeaf, 0, H / 2, 0, g, false).scale.set(0.16, H + 0.6, 0.16);
        for (let k = 1; k < H; k++) mesh(gBall, mLeaf, (k % 2 ? 0.2 : -0.2), k, 0.1, g, false).scale.set(0.24, 0.1, 0.16);
        g.position.set(x + 0.3, y0, 0.9);
        scene.add(g);
        hcur += H;
        vines.push({ x, y0, y1: hcur + 0.35, g });
        for (let k = 1; k < H; k += 2) star(x, y0 + k + 0.6);
        tip(a, 'vine', 'מטפסים!', 'להחזיק את כפתור הקפיצה');
        flat(5);
      },
      /** A lift that goes up and down beside a cliff. */
      lift() {
        const a = flat(4), H = 6;
        const r = ride(a + 2.6, hcur - 0.3, 2.2, 0, false, H + 0.5);
        hints.push({ kind: 'lift', x0: a - 1, x1: a + 4, r, top: hcur + H });
        for (let k = 1; k < H; k += 2) star(a + 2.6, hcur + k + 1.2);
        hcur += H;
        flat(4);
      },
      /** A wind that carries you up a cliff. */
      draft() {
        const a = flat(3), H = 9;
        const m = mesh(gBox, mWind, a + 2, hcur + H / 2 + 0.5, 0, scene, false); m.scale.set(2, H + 1, 2.2);
        drafts.push({ x0: a + 1, x1: a + 3, y0: hcur, y1: hcur + H + 1.2, m });
        for (let k = 1; k < H; k += 2) star(a + 2 + (k % 4 === 1 ? -0.4 : 0.4), hcur + k + 0.8);
        hcur += H;
        flat(5);
      },
      /** A star cannon that shoots you over a wide gap to a higher ledge. */
      cannon() {
        const a = flat(4, { bare: true }), W = 9, dy = 3 + Math.floor(lr() * 3), x = a + 2.5, y = hcur;
        const g = new T.Group();
        const barrel = mesh(gCyl, mSpring, 0, 0.75, 0, g); barrel.scale.set(1.25, 1.5, 1.25); barrel.rotation.z = -0.6;
        const rim = mesh(new T.TorusGeometry(0.64, 0.12, 8, 20), mGold, 0.42, 1.36, 0, g, false); rim.rotation.x = Math.PI / 2; rim.rotation.y = -0.6;
        mesh(gCyl, mGold, 0, 0.2, 0, g, false).scale.set(1.5, 0.4, 1.5);
        g.position.set(x, y, 0);
        scene.add(g);
        pit(W);
        hcur += dy;
        const b = flat(6, { bare: true });
        const dx = b + 2.5 - x, grav = 43 * (WORLDS[genW].grav || 1), Tm = 1.25;
        const vx = dx / Tm, vy = (dy + 0.5 * grav * Tm * Tm) / Tm;
        cannons.push({ x, y, dx, dy, g, t: -1 });
        for (let k = 1; k <= 7; k++) { const t = k * Tm / 8; star(x + vx * t, y + 0.6 + vy * t - 0.5 * grav * t * t); }
        tip(a - 2, 'cannon', 'תותח כוכבים!');
      },
      /** Two walls to kick between, up to a high ledge. */
      chimney() {
        const a = flat(2, highRoof());
        addCol(hcur, withRoof({ plats: range(hcur + 2, hcur + 9) }));
        flat(3, highRoof());
        hints.push({ kind: 'chimney', x0: a + 2, x1: a + 6, top: hcur + 8 });
        for (let k = 0; k < 4; k++) star(a + 3.6 + (k % 2) * 1.8, hcur + 2.6 + k * 1.6);
        tip(a - 1, 'kick', 'קפיצה מקיר לקיר!', 'לקפוץ שוב כשנוגעים בקיר');
        hcur += 8;
        flat(5);
      },
      /** A long way down. */
      drop(d) {
        const a = flat(2), n = 5 + Math.floor(lr() * 4);
        for (let k = 1; k < n; k += 1.5) star(a + 2.9, hcur - k + 0.5);
        hcur -= n;
        const b = flat(6);
        if (d > 0.3 && lr() < 0.6) enemy(b + 4.5, hcur, foeKind(d), b + 2.6, b + 5.4);
        gem(b + 1.5, hcur + 1.1);
      },
      /** Jelly domes over a pit: every landing is a bounce. */
      bouncy() {
        const a = made;
        for (let k = 0; k < 8; k++) { if (k === 1 || k === 4) addCol(hcur - 1, { bouncy: true }); else addCol(hcur, { pit: true }); }
        star(a + 1.5, hcur + 3); star(a + 3, hcur + 4.4); star(a + 4.5, hcur + 3); gem(a + 6.2, hcur + 3.6);
        tip(a - 5, 'jelly', 'ג׳לי קופץ!', 'להחזיק קפיצה כדי לעוף גבוה');
        flat(3);
      },
      /** A ceiling with icicles: do not stop under them. */
      icicle() {
        const a = made;
        for (let k = 0; k < 10; k++) addCol(hcur, { plats: k >= 2 && k <= 7 ? [hcur + 5] : [] });
        for (let k = 2; k <= 6; k += 2) enemy(a + k + 0.5, hcur + 4.1, 'icicle', a + k + 0.5, a + k + 0.5);
        for (let k = 2; k <= 7; k++) star(a + k + 0.5, hcur + 1.2);
      },
      /** A lava pit where a fireball leaps. */
      fire(d) {
        const w = 3 + (d > 0.6 && lr() < 0.5 ? 1 : 0), a = pit(w);
        enemy(a + w / 2, hcur - 1.8, 'fire', a, a + w);
        for (let k = 0; k < w; k++) star(a + k + 0.5, hcur + 2.6);
        flat(4);
      },
      /** A creature that curls into a ball: kick it through the bricks into the gift on the ground. */
      shell() {
        const a = made;
        for (let k = 0; k < 14; k++) addCol(hcur, k === 8 ? { bricks: [hcur, hcur + 1] } : (k === 11 ? { box: hcur, power: ['flower', 'heart', 'shield'][Math.floor(lr() * 3)] } : null));
        enemy(a + 4.5, hcur, 'roller', a + 0.6, a + 7.4);
        star(a + 8.5, hcur + 3.2); star(a + 9.5, hcur + 1.2); star(a + 10.5, hcur + 1.2);
        tip(a - 2, 'shell', 'כדור שריון!', 'לקפוץ עליו ואז לבעוט בו');
      },
      /** A wall of bricks and a magic button that turns bricks into stars for a short time. */
      bricks() {
        const a = flat(3, { bare: true });
        const g = new T.Group();
        mesh(gCyl, mSwitch, 0, 0.16, 0, g).scale.set(0.9, 0.32, 0.9);
        mesh(gCyl, mGold, 0, 0.03, 0, g, false).scale.set(1.1, 0.08, 1.1);
        g.position.set(a + 1.5, hcur, 0);
        scene.add(g);
        switches.push({ x: a + 1.5, y: hcur, g, down: 0 });
        for (let k = 0; k < 5; k++) addCol(hcur, { bricks: range(hcur, hcur + 2), bare: true });
        tip(a - 2, 'switch', 'כפתור קסם!', 'לדרוך עליו: הלבנים הופכות לכוכבים');
        flat(2);
      },
      /** Sleepy stones over the path: they fall when you walk under. */
      crush(d) {
        const a = flat(11);
        enemy(a + 3.5, hcur + 4.2, 'crusher', a + 3.5, a + 3.5);
        if (d > 0.25) enemy(a + 7.5, hcur + 4.2, 'crusher', a + 7.5, a + 7.5);
        for (let k = 2; k < 9; k++) star(a + k + 0.5, hcur + 1.2);
      },
      /** A burrow: stand on it and press down. It leads to a room under the ground, full of stars. */
      burrow() {
        const a = flat(6, { bare: true });
        const hole = (x, y, up) => {
          const g = new T.Group();
          const ring = mesh(new T.TorusGeometry(0.55, 0.16, 8, 20), mTrunk, 0, 0.1, 0, g, false); ring.rotation.x = Math.PI / 2;
          mesh(gCyl, mInk, 0, 0.06, 0, g, false).scale.set(1, 0.1, 1);
          const ar = mesh(gPeak, mArrow, 0, 1.5, 0, g, false); ar.scale.set(0.28, 0.5, 0.12); if (!up) ar.rotation.z = Math.PI;
          g.position.set(x, y, 0);
          scene.add(g);
          return { g, ar };
        };
        // the room is built far away on the same row of columns
        const sm = made, sh = hcur, sw = genW, base = 60000 + roomN++ * 60;
        made = base; hcur = 3; genW = 2;
        addCol(hcur + 14, { bare: true, roof: null });
        const r = made, kind = Math.floor(lr() * 3);
        for (let k = 0; k < 20; k++) {
          const o = { bare: true, roof: hcur + 8 };
          if (kind === 0 && k >= 8 && k <= 12) o.bricks = [hcur + 3];
          if (kind === 1 && k >= 6 && k <= 13 && k % 2 === 0) o.bricks = range(hcur, hcur + 1);
          if (kind === 2 && (k === 6 || k === 10 || k === 14)) { o.box = hcur + 3; o.power = k === 10 ? 'heart' : 'multi'; }
          addCol(hcur, o);
        }
        addCol(hcur + 14, { bare: true, roof: null });
        for (let k = 3; k <= 16; k++) { if (kind !== 1 || k % 2) star(r + k + 0.5, hcur + 1.2); if (kind === 0 && k >= 8 && k <= 12) gem(r + k + 0.5, hcur + 4.6); else if (kind !== 2 || (k !== 6 && k !== 10 && k !== 14)) star(r + k + 0.5, hcur + 2.6); }
        if (kind === 1) for (let k = 6; k <= 13; k += 2) gem(r + k + 0.5, hcur + 3.2);
        const ex = hole(r + 18.5, hcur, true);
        burrows.push({ x: r + 18.5, y: hcur, g: ex.g, ar: ex.ar, exit: true, base });
        made = sm; hcur = sh; genW = sw;
        const en = hole(a + 2.5, hcur, false);
        burrows.push({ x: a + 2.5, y: hcur, g: en.g, ar: en.ar, to: { x: r + 1.5, y: 3 }, back: { x: a + 4.5, y: hcur }, base });
        tip(a - 2, 'burrow', 'מחילה סודית!', 'לעמוד עליה וללחוץ על הכפתור למטה');
      },
      /** A gift box nobody can see: the star under it gives it away. */
      hidden() {
        const a = made;
        for (let k = 0; k < 7; k++) addCol(hcur, k === 3 ? { box: hcur + 3, power: lr() < 0.5 ? 'multi' : 'flower', inv: true } : null);
        star(a + 3.5, hcur + 2.5);
      },
      /** A box that grows a vine up to a road of clouds full of stars. */
      sky(d) {
        const a = made, top = hcur + 11;
        for (let k = 0; k < 18; k++) {
          const o = {};
          if (k === 2) { o.box = hcur + 3; o.power = 'vine'; }
          if (k === 2 || (k >= 4 && k <= 15)) o.plats = [top];
          const c = addCol(hcur, o);
          if (k === 2) c.box.vine = { x: a + 3.5, y0: hcur + 0.3, H: 12 };
        }
        for (let k = 4; k <= 15; k++) { if (k % 3 === 0) gem(a + k + 0.5, top + 2.2); else star(a + k + 0.5, top + 2.2); }
        enemy(a + 9.5, hcur, foeKind(d), a + 5.6, a + 16.4);
      },
      // --- under water ---
      swim(d) {
        const a = flat(9);
        for (let k = 0; k < 8; k++) star(a + k + 0.5, hcur + 2.5 + Math.sin(k * 0.9) * 1.2);
        enemy(a + 4.5, hcur + 2.6, 'jelly', a + 4.5, a + 4.5);
        if (d > 0.6) enemy(a + 7.5, hcur + 3.4, 'jelly', a + 7.5, a + 7.5);
      },
      reef(d) {
        flat(2);
        hcur += 3;
        const a = flat(3);
        if (d > 0.5) enemy(a + 1.5, hcur, 'spike', a + 1.5, a + 1.5);
        star(a + 0.5, hcur + 2.2); star(a + 1.5, hcur + 2.6); star(a + 2.5, hcur + 2.2);
        hcur -= 3;
        flat(3);
      },
      tunnel() {
        const a = made;
        for (let k = 0; k < 9; k++) addCol(hcur, { roof: hcur + 4 });
        enemy(a + 3.5, hcur, 'spike', a + 3.5, a + 3.5); enemy(a + 6.5, hcur, 'spike', a + 6.5, a + 6.5);
        for (let k = 1; k < 9; k++) star(a + k + 0.5, hcur + 2.3);
        flat(2);
      },
      fish(d) {
        const a = flat(10), n = 2 + (d > 0.6 ? 1 : 0);
        for (let k = 0; k < n; k++) enemy(a + 3 + k * 2.5, hcur + 1.2 + k * 1.2, 'bat', a + 1.5, a + 8.5);
        for (let k = 2; k < 8; k += 2) gem(a + k + 0.5, hcur + 4.6);
      },
      wbox() {
        const a = made, pw = Math.floor(lr() * 2);
        for (let k = 0; k < 7; k++) addCol(hcur, k === 2 || k === 4 ? { box: hcur + 3, power: (k === 2 ? 0 : 1) === pw ? boxPower() : '' } : null);
        star(a + 3.5, hcur + 1.4);
      },
      trench() {
        flat(2);
        hcur -= 3;
        const a = flat(4);
        for (let k = 0; k < 4; k++) gem(a + k + 0.5, hcur + 1);
        hcur += 3;
        flat(3);
      },
    };
    /** One of the three big diamonds of a level, each in a harder spot. */
    function secret(k) {
      const Wd = WORLDS[genW], r = lr();
      if (r < 0.4 || (Wd.water && r < 0.7)) {                    // under a cracked lid: slam it
        const a = flat(2);
        for (let j = 0; j < 3; j++) addCol(hcur - 2, { plats: [hcur - 1], cracks: j === 1 ? [hcur - 1] : null, bare: true });
        big(a + 2.5, hcur - 1.5, k); gem(a + 4.5, hcur - 1.5);
        tip(a - 3, 'slam', 'מכת רצפה!', 'באוויר: הכפתור למטה שובר את הסדק');
        flat(2);
      } else if (r < 0.75 || Wd.water) {                          // high between two walls
        const a = flat(2, highRoof()), wall = range(hcur + 2, hcur + 8);
        addCol(hcur, withRoof({ plats: wall }));
        flat(3, highRoof());
        addCol(hcur, withRoof({ plats: wall }));
        big(a + 4.5, hcur + 8.4, k);
        star(a + 3.7, hcur + 3.4); star(a + 5.3, hcur + 5.4);
        tip(a - 1, 'kick', 'קפיצה מקיר לקיר!', 'לקפוץ שוב כשנוגעים בקיר');
        flat(2, highRoof());
      } else {                                                    // low over a pit, on a cloud that falls
        const a = pit(5);
        ride(a + 2.5, hcur - 2, 1.4, 0, true);
        big(a + 2.5, hcur - 0.9, k);
        land(3);
      }
    }
    function wordGate() {
      const q = ctx.gate();
      flat(3);
      for (let k = 0; k < 3; k++) {
        const c = addCol(hcur, withRoof({ box: hcur + 3, gate: q ? { q, k } : null, bare: true }));
        if (q) {
          const lab = A.label(q.options[k]);
          lab.position.set(c.i + 0.5, hcur + 5.2 + (k % 2) * 1.1, 0.9); lab.scale.set(3.3, 1.03, 1);
          scene.add(lab); c.parts.push(lab); c.label = lab;
        }
        flat(2, highRoof());
      }
      flat(2);
      if (q) q.endX = made - 2;
    }
    function zonePiece() {
      const a = flat(5, { bare: true });
      const ring = new T.Group();
      RAINBOW.forEach((c, j) => { const t = mesh(new T.TorusGeometry(1.5 - j * 0.14, 0.09, 8, 32), mat(c, { emissive: C(c), emissiveIntensity: 0.6 }), 0, 0, 0, ring, false); t.rotation.y = Math.PI / 2; });
      ring.position.set(a + 3.5, hcur + 1.55, 0);
      scene.add(ring);
      const from = flat(4, { bare: true }), len = 96;
      for (let k = 0; k < len; k++) addCol(hcur, { zone: true });
      portals.push({ x: a + 3.5, y: hcur, g: ring, from: from + 4, to: from + 4 + len, used: false });
      flat(4);
      lvLen += 110;
    }
    /** The boss room at the end of a world: the door opens when the boss is beaten. */
    function arena() {
      const a = flat(17, { bare: true });
      const door = addCol(hcur, { wall: true, bare: true });
      const g = new T.Group(), fm = M(genW).foe;
      mesh(gSlime, fm, 0, 0, 0, g).scale.set(3.3, 3.1, 2.6);
      for (const sx of [-1, 1]) {
        mesh(gEye, mWhite, 0.95, 0.8, sx * 0.5, g, false).scale.setScalar(2.4); mesh(gPupil, mInk, 1.16, 0.8, sx * 0.5, g, false).scale.setScalar(2.4);
        const brow = mesh(gBox, mInk, 1.05, 1.14, sx * 0.5, g, false); brow.scale.set(0.1, 0.1, 0.5); brow.rotation.x = sx * 0.5;
      }
      for (let k = 0; k < 5; k++) { const a2 = k / 5 * 6.283; mesh(gCone, mGold, Math.cos(a2) * 0.42, 1.62, Math.sin(a2) * 0.42, g, false).scale.set(1.6, 1.8, 1.6); }
      mesh(gCyl, mGold, 0, 1.45, 0, g, false).scale.set(1.1, 0.2, 1.1);
      g.position.set(a + 12, hcur, 0);
      scene.add(g);
      const hp = 3 + Math.floor(genW / 3);
      bosses.push({ x: a + 12, y: hcur, base: hcur, vy: 0, vx: 0, hp, max: hp, t: 1.4, inv: 0, lo: a + 3.5, hi: a + 15.4, g, door, awake: false, dead: false, w: genW, wake: a + 2.5 });
      flat(2, { bare: true });
    }
    /** The end of a level: stairs and a star pole. The higher you touch the pole, the bigger the prize. */
    function finish() {
      const base = hcur;
      flat(3, { bare: true });
      for (let k = 1; k <= 4; k++) addCol(base + k, { bare: true });
      addCol(base + 4, { bare: true });
      const a = flat(9, { bare: true });
      const g = new T.Group();
      mesh(gCyl, mWhite, 0, 4.5, 0, g, false).scale.set(0.16, 9, 0.16);
      mesh(gStar, mStar, 0, 9.3, 0, g, false).scale.setScalar(2);
      RAINBOW.forEach((c, j) => { mesh(new T.TorusGeometry(1.5 - j * 0.14, 0.09, 8, 28, Math.PI), mat(c, { emissive: C(c), emissiveIntensity: 0.5 }), 3.2, 0, 0, g, false); });
      const banner = mesh(gBox, mRibbon, 0.5, 8.4, 0, g, false); banner.scale.set(0.9, 0.6, 0.06);
      g.position.set(a + 1.5, base, 0);
      scene.add(g);
      flags.push({ x: a + 1.5, base, g, banner, done: false, L: genLevel });
      for (let k = 0; k < 4; k++) star(a + 0.2 + k * 0.4, base + 6.4 - k * 0.5);
    }
    function checkpoint() {
      const a = flat(5, { bare: true });
      const g = new T.Group();
      mesh(gCyl, mWhite, 0, 1.2, 0, g, false).scale.set(0.1, 2.4, 0.1);
      const fl = mesh(gBox, mUsed, 0.4, 2, 0, g, false); fl.scale.set(0.8, 0.5, 0.05);
      g.position.set(a + 2.5, hcur, 0);
      scene.add(g);
      checks.push({ x: a + 2.5, y: hcur, g, fl, done: false });
    }
    function beginLevel() {
      genW = Math.floor(genLevel / PER) % NW; genStage = genLevel % PER;
      lr = WMx.rng(7919 * (genLevel + 1) + 13);
      lvStart = made; lvLen = 160 + genStage * 20 + Math.min(40, Math.floor(genLevel / (NW * PER)) * 20);
      bigIdx = 0; gateMade = false; zoneMade = false; checkMade = false; eggMade = false; lastKind = '';
      waterTop = hcur + 11;
      flat(made ? 7 : 11, { bare: true });
    }
    function chunk() {
      const prog = made - lvStart, Wd = WORLDS[genW];
      if (prog >= lvLen) { if (genStage === PER - 1) arena(); finish(); genLevel++; beginLevel(); return; }
      const d = Math.min(1, 0.08 + genW * 0.09 + genStage * 0.06 + Math.floor(genLevel / (NW * PER)) * 0.35);
      if (bigIdx < 3 && prog >= lvLen * (0.18 + bigIdx * 0.27)) { secret(bigIdx++); return; }
      if (!eggMade && prog >= lvLen * 0.1) { eggMade = true; const a = made; for (let k = 0; k < 6; k++) addCol(hcur, k === 3 ? withRoof({ box: hcur + 3, power: 'egg' }) : highRoof()); star(a + 3.5, hcur + 1.3); return; }
      if (!gateMade && prog >= lvLen * 0.4) { gateMade = true; wordGate(); return; }
      if (!checkMade && prog >= lvLen * 0.52) { checkMade = true; checkpoint(); return; }
      if (has.zone && !zoneMade && prog >= lvLen * 0.6 && !Wd.water && !Wd.roof) { zoneMade = true; zonePiece(); return; }
      let total = 0, name = '';
      for (const k in Wd.table) if (k !== lastKind) total += Wd.table[k];
      let r = lr() * total;
      for (const k in Wd.table) { if (k === lastKind) continue; r -= Wd.table[k]; if (r <= 0) { name = k; break; } }
      lastKind = name;
      K[name](d);
      flat(1 + Math.floor(lr() * 2));
    }
    beginLevel();
    star(6.5, hcur + 1.2); star(7.5, hcur + 1.2); star(8.5, hcur + 1.2);

    // ----- the player -----
    const P = { x: 2.5, y: hcur, vx: 0, vy: 0, ground: false, face: 1, air: 0, coyote: 0, giant: 0, charge: 1, dead: false, z: 0, lane: 0, phase: 0, size: 1, safe: { x: 2.5, y: hcur }, blink: 0, best: 2.5,
      hearts: 3, shield: false, magnet: 0, boost: 0, chain: 0, sq: 0, on: null, runT: 0, level: startLevel,
      wallT: 0, wallSide: 0, lock: 0, kick: 0, pound: false, climb: null, fly: 0, can: null, cut: false, stroke: 0, wet: false, glide: false,
      pet: false, flut: 0, room: null, power: '', jn: 0, jy: -99, landT: -9, flip: 0, check: { x: 2.5, y: hcur }, deadT: 0, falls: 0 };
    const keys = { left: false, right: false, jump: false, down: false };
    const seen = {}, gotBig = {};
    let AX = 2.5, roomN = 0, beatT = 0, beatN = 0;
    let wantJump = 0, starsN = 0, points = 0, time = 0, shake = 0, zone = null, zk = 0, asked = null, trailT = 0, dist = 14, freeze = 0, firstDrawn = 0, windT = 0;
    const cam = { x: 2.5, y: hcur + 2 };
    pal.position.set(P.x, P.y, 0);
    const bubble = mesh(new T.SphereGeometry(0.95, 20, 16), mBubble, 0, 0.7, 0, pal, false);
    bubble.visible = false;
    const brolly = new T.Group();
    mesh(new T.SphereGeometry(0.8, 16, 8, 0, 6.2832, 0, 1.2), mRibbon, 0, 1.55, 0, brolly, false).scale.set(1, 0.6, 1);
    mesh(gBox, mInk, 0, 1.3, 0, brolly, false).scale.set(0.05, 0.9, 0.05);
    brolly.visible = false; pal.add(brolly);
    // the hopper: a friend to ride. It flutters in the air, gulps small enemies and takes one hit for you.
    const petM = new T.Group(), mPet = mat('#3fd4ba', { roughness: 0.4 }), mPetB = mat('#fff1cf', { roughness: 0.6 });
    mesh(gBall, mPet, 0, 0.42, 0, petM).scale.set(0.5, 0.42, 0.42);
    mesh(gBall, mPetB, 0.08, 0.34, 0, petM, false).scale.set(0.4, 0.3, 0.36);
    mesh(gBall, mPet, 0.42, 0.74, 0, petM, false).scale.setScalar(0.3);
    mesh(gBall, mJumper, 0.68, 0.7, 0, petM, false).scale.set(0.16, 0.1, 0.16);
    for (const sx of [-1, 1]) {
      mesh(gEye, mWhite, 0.56, 0.86, sx * 0.14, petM, false).scale.setScalar(1.2); mesh(gPupil, mInk, 0.64, 0.87, sx * 0.14, petM, false).scale.setScalar(1.3);
      mesh(gPeak, mPet, 0.3, 1.08, sx * 0.14, petM, false).scale.set(0.09, 0.3, 0.09);
      mesh(gBall, mJumper, 0.05, 0.05, sx * 0.2, petM, false).scale.set(0.2, 0.08, 0.13);
    }
    mesh(gBall, mPet, -0.5, 0.42, 0, petM, false).scale.set(0.22, 0.14, 0.14);
    petM.visible = false; scene.add(petM);
    let stray = null;

    const solid = (tx, ty) => {
      if (tx < 0) return true;
      const c = cols[tx];
      if (!c) return false;
      if (!c.pit && ty < c.h) return true;      // a pit has nothing to stand on, however deep
      if (c.wall) return true;
      if (c.roof !== null && ty >= c.roof) return true;
      if (c.box && c.box.y === ty && !c.box.broken && !c.box.inv) return true;
      if (swT <= 0 && c.bricks.indexOf(ty) >= 0) return true;
      return c.plats.indexOf(ty) >= 0;
    };
    function breakBrick(c, y) {
      c.bricks.splice(c.bricks.indexOf(y), 1);
      const m = c.pm['b' + y];
      if (m) { scene.remove(m); c.parts.splice(c.parts.indexOf(m), 1); }
      fx.burst({ x: c.i + 0.5, y: y + 0.5, z: 0 }, 0xe2854a, 14, 6);
      points += 2;
      Sfx.hit(); Sfx.tone(180, 0, 0.1, 'square', 0.05, 90);
    }
    function breakTile(c, y) {
      c.plats.splice(c.plats.indexOf(y), 1);
      if (c.pm[y]) { scene.remove(c.pm[y]); c.parts.splice(c.parts.indexOf(c.pm[y]), 1); }
      fx.burst({ x: c.i + 0.5, y: y + 0.5, z: 0 }, 0xc9a27a, 18, 6);
      Sfx.hit(); shake = Math.max(shake, 0.25);
    }
    function hitBox(c) {
      const b = c.box;
      if (P.giant > 0 && !b.gate) {
        b.broken = true; scene.remove(b.g);
        fx.burst({ x: c.i + 0.5, y: b.y + 0.5, z: 0 }, 0xffd84d, 14, 5);
        if (!b.used) { starsN += 3; charge(3); if (b.power && b.power !== 'multi' && b.power !== 'vine' && b.power !== 'egg') item(c.i + 0.5, b.y + 0.6, b.power); }
        Sfx.hit();
        return;
      }
      b.bump = 1;
      if (b.used) { Sfx.tap(); return; }
      if (b.power === 'multi' && !(b.n === 1 || (b.until && time > b.until))) {     // a box of many stars: keep hitting it
        if (!b.n) { b.n = 8; b.until = time + 4; }
        b.n--; starsN++; charge(1); Sfx.coin();
        pops.push({ m: mesh(gStar, mStar, c.i + 0.5, b.y + 1.1, 0, scene, false), t: 0 });
        return;
      }
      b.used = true; b.body.material = mUsed;
      if (b.gate) {
        const q = b.gate.q, ok = b.gate.k === q.correct;
        for (let k = c.i - 8; k <= c.i + 8; k++) { const o = cols[k]; if (o && o.box && o.box.gate && o.box.gate.q === q) { o.box.used = true; o.box.body.material = mUsed; if (o.label && k !== c.i) scene.remove(o.label); } }
        if (ok) { points += 40; fx.burst({ x: c.i + 0.5, y: b.y + 1.2, z: 0 }, 0x46d9a0, 24, 6); }
        ctx.gateDone(q, ok);
        asked = null;
        return;
      }
      if (b.power === 'multi') { starsN++; Sfx.coin(); return; }
      if (b.power === 'vine') {
        const v = b.vine, g = vineMesh(v.x + 0.3, v.y0, v.H);
        g.scale.y = 0.02;
        vines.push({ x: v.x, y0: v.y0, y1: v.y0 + v.H + 0.05, g, grow: 0 });
        Sfx.power(); Sfx.tone(262, 0, 0.7, 'triangle', 0.08, 1047);
        ctx.toast('גפן לשמיים!', 'gold', 'להחזיק קפיצה כדי לטפס');
        return;
      }
      if (b.power === 'egg' && P.pet) { starsN += 5; Sfx.coin(); pops.push({ m: mesh(gStar, mStar, c.i + 0.5, b.y + 1.1, 0, scene, false), t: 0 }); return; }
      if (b.power) { item(c.i + 0.5, b.y + 1.6, b.power, b.power === 'heart'); Sfx.power(); return; }
      starsN += 3; charge(3);
      Sfx.coin();
      pops.push({ m: mesh(gStar, mStar, c.i + 0.5, b.y + 1.1, 0, scene, false), t: 0 });
    }
    function item(x, y, kind, walk) {
      let m;
      if (kind === 'heart') m = mesh(gHeart, mHeart, x, y, 0, scene, false);
      else if (kind === 'egg') { m = mesh(gBall, mPetB, x, y, 0, scene, false); m.scale.set(0.3, 0.4, 0.3); mesh(gBall, mPet, 0, 0.3, 0.7, m, false).scale.setScalar(0.35); }
      else if (kind === 'flower') {
        m = new T.Group();
        mesh(gBall, mFire, 0, 0, 0, m, false).scale.setScalar(0.16);
        for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; mesh(gBall, mRibbon, Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0, m, false).scale.set(0.15, 0.15, 0.08); }
        m.position.set(x, y, 0); scene.add(m);
      }
      else if (kind === 'shield') m = mesh(new T.SphereGeometry(0.36, 16, 12), mBubble, x, y, 0, scene, false);
      else { m = new T.Group(); const u = mesh(new T.TorusGeometry(0.28, 0.1, 8, 16, Math.PI), mat('#ff4d6d'), 0, 0, 0, m, false); u.rotation.z = Math.PI; m.position.set(x, y, 0); scene.add(m); }
      items.push({ x, y, kind, m, t: 0, walk: walk ? 2.4 : 0, vy: 6 });
    }
    function charge(n) { if (has.giant && P.giant <= 0) { P.charge = Math.min(1, P.charge + n / 14); ctx.power(P.charge >= 1); } }
    function die() {
      if (P.dead) return;
      P.dead = true; P.vy = 11; shake = 0.4; P.deadT = 1.3; P.falls++;
      Sfx.lose();
    }
    /** Out of hearts: start again from the last flag, with full hearts. The clock is the only cost. */
    function restart() {
      P.dead = false; P.hearts = 3; P.x = P.check.x; P.y = P.check.y; P.vx = 0; P.vy = 0; P.blink = 2.2; P.on = null; P.z = 0; P.pound = false; P.fly = 0; P.can = null; P.climb = null;
      P.safe = { x: P.x, y: P.y }; zone = null; setPower(''); P.room = null; P.pet = false; stray = null;
      cam.x = P.x; cam.y = P.y;
      for (const b of bosses) if (b.awake && !b.dead) { b.awake = false; b.x = b.hi - 3; b.y = b.base; b.vy = 0; b.t = 1.4; b.hp = b.max; }
      pal.rotation.set(0, Math.PI / 2, 0);
      ctx.toast('מתחילים שוב מהדגל', 'bad');
    }
    function ridePet() {
      P.pet = true; stray = null; P.flut = 0.7;
      Sfx.power(); Sfx.tone(392, 0, 0.1, 'triangle', 0.08); Sfx.tone(523, 0.1, 0.1, 'triangle', 0.08); Sfx.tone(659, 0.2, 0.2, 'triangle', 0.08);
      fx.burst({ x: P.x, y: P.y + 0.5, z: P.z }, 0x3fd4ba, 18, 5);
      if (!seen.pet) { seen.pet = 1; ctx.toast('קפצון!', 'gold', 'להחזיק קפיצה באוויר כדי לרפרף'); }
    }
    /** Hit while riding: the hopper runs off scared. Catch it to ride again. */
    function dropPet() {
      P.pet = false;
      stray = { x: P.x, y: P.y, vx: P.face * 6, vy: 8, t: 6 };
      Sfx.tone(880, 0, 0.3, 'square', 0.06, 220);
    }
    /** Into a burrow and out of it. */
    function warpTo(x, y) {
      P.x = x; P.y = y; P.vx = P.vy = 0; P.safe = { x, y }; P.on = null; cam.x = x; cam.y = y;
      Sfx.tone(520, 0, 0.35, 'triangle', 0.09, 130);
      fx.burst({ x, y: y + 0.5, z: 0 }, 0xffffff, 18, 5);
    }
    function leaveRoom(base) {
      for (let i = base; i < base + 24; i++) { const c = cols[i]; if (c) { c.parts.forEach(m => scene.remove(m)); c.parts = []; } }
      for (let i = stars.length - 1; i >= 0; i--) if (stars[i].x > 50000) { scene.remove(stars[i].m); stars.splice(i, 1); }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].x > 50000) { scene.remove(items[i].m); items.splice(i, 1); }
      for (const b of burrows) if (b.base === base) { scene.remove(b.g); b.gone = true; }
    }
    function useBurrow() {
      for (const b of burrows) {
        if (b.gone || Math.abs(P.x - b.x) > 0.75 || Math.abs(P.y - b.y) > 0.3) continue;
        if (b.exit) { if (!P.room) return false; const back = P.room.back; P.room = null; leaveRoom(b.base); warpTo(back.x, back.y); return true; }
        if (b.used) return false;
        b.used = true; b.ar.visible = false;
        P.room = { back: b.back };
        warpTo(b.to.x, b.to.y);
        ctx.toast('חדר סודי!', 'gold', 'היציאה: המחילה בצד השני');
        return true;
      }
      return false;
    }
    function setPower(p) { P.power = p; if (ctx.act) ctx.act(p === 'fire'); }
    /** A spark that bounces along the ground. */
    function throwSpark() {
      if (P.power !== 'fire' || P.dead || P.can || shots.length >= 2) return;
      const m = mesh(gGem, mFire, P.x + P.face * 0.5, P.y + 0.6, P.z, scene, false); m.scale.setScalar(0.7);
      shots.push({ x: P.x + P.face * 0.5, y: P.y + 0.6, vx: P.face * 13, vy: -2, t: 0, m });
      Sfx.tone(700, 0, 0.1, 'square', 0.06, 1400);
    }
    /** A hit by an enemy, or a fall into a pit. */
    function hurt(fell) {
      if (P.dead) return;
      if (!fell) {
        if (P.blink > 0 || P.giant > 0 || P.fly > 0 || P.can) return;
        if (P.shield) { P.shield = false; P.blink = 1; P.vy = 8; Sfx.hit(); fx.burst({ x: P.x, y: P.y + 0.6, z: P.z }, 0x7cf0ff, 16, 5); return; }
        if (P.pet) { dropPet(); P.blink = 1.6; P.vy = P.wet ? 4 : 8; P.cut = false; return; }
        if (P.power) { setPower(''); P.blink = 1.6; P.vy = P.wet ? 4 : 8; P.cut = false; Sfx.wrong(); fx.burst({ x: P.x, y: P.y + 0.6, z: P.z }, 0xffb347, 16, 5); return; }
      }
      P.hearts--; P.chain = 0; shake = 0.35; P.pound = false; P.climb = null; P.fly = 0;
      Sfx.wrong(); Sfx.buzz(100);
      fx.burst({ x: P.x, y: P.y + 0.5, z: P.z }, 0xff6b5e, 16, 5);
      if (P.hearts <= 0) { die(); return; }
      P.blink = 1.8;
      if (fell && P.pet) { P.pet = false; }
      if (fell) { P.x = P.safe.x; P.y = P.safe.y + 0.2; P.vx = 0; P.vy = 0; P.on = null; }
      else { P.vy = P.wet ? 4 : 9; P.vx = -P.face * 5; P.cut = false; }
    }
    function startZone(p) {
      p.used = true;
      zone = { to: p.to, y: p.y };
      P.lane = 0;
      for (let x = p.from + 8; x < p.to - 6; x += 2.6) {
        const lane = Math.round(Math.sin(x * 0.21) * 1.2 + (rnd() - 0.5) * 0.6);
        const m = mesh(gGem, mGem, x, p.y + 0.9, lane * 1.9, scene, false);
        stars.push({ x, y: p.y + 0.9, m, z: lane * 1.9, gem: true });
      }
      Sfx.power();
      ctx.toast('גשר הקשת!', 'gold', 'ימינה ושמאלה לאסוף יהלומים');
      fx.burst({ x: P.x, y: P.y + 1, z: 0 }, 0xffffff, 26, 7);
    }
    function resize(aspect) {
      camera.fov = 46;
      dist = Math.max(12.5, 4.7 / (Math.tan(23 * Math.PI / 180) * aspect));
    }
    const foeColor = e => (e.kind === 'spike' ? 0xff6b5e : (e.kind === 'bat' ? 0x8a5cf0 : (e.kind === 'icicle' ? 0xc9f2ff : 0x19c8b9)));
    function stomped(e, big) {
      e.alive = false; scene.remove(e.g);
      P.chain++;
      const pts = big ? 10 : Math.min(80, 10 * Math.pow(2, P.chain - 1));
      points += pts;
      fx.burst({ x: e.x, y: e.y + 0.3, z: 0 }, foeColor(e), 14, 5);
      Sfx.tone(440 * Math.pow(1.26, Math.min(6, P.chain)), 0, 0.12, 'square', 0.07); Sfx.tone(660 * Math.pow(1.26, Math.min(6, P.chain)), 0.06, 0.16, 'triangle', 0.09);
      if (P.chain >= 2 && !big) ctx.toast('רצף ×' + P.chain, 'gold', '+' + pts);
      shake = Math.max(shake, 0.12); freeze = 0.05;
      charge(2);
    }
    /** Jumped on: it curls up. Touched: it rolls away, knocking over everything until a wall sends it back. */
    function rollerTouch(e, stomp) {
      if (!e.ball) {
        e.ball = true; e.vx = 0; e.safe = 0.3; e.g.userData.head.visible = false; points += 10;
        P.vy = keys.jump ? 15.5 : 10.5; P.cut = false; P.air = has.dbl ? 1 : 0; P.sq = -0.25;
        Sfx.tone(520, 0, 0.1, 'square', 0.07, 260);
        return;
      }
      if (e.safe > 0) return;
      if (e.vx) {
        if (stomp) { e.vx = 0; e.safe = 0.3; P.vy = 10.5; P.cut = false; Sfx.tap(); } else hurt(false);
        return;
      }
      e.vx = (P.x < e.x ? 1 : -1) * 11; e.safe = 0.4; e.hits = 0;
      if (stomp) { P.vy = 9; P.cut = false; }
      Sfx.tone(300, 0, 0.12, 'square', 0.07, 600);
    }
    /** One step of a rolling ball. True when it is gone. */
    function ballStep(e, dt) {
      e.safe = Math.max(0, e.safe - dt);
      if (e.vx) {
        e.x += e.vx * dt; e.g.rotation.z -= e.vx * dt * 2;
        const dir = e.vx > 0 ? 1 : -1, tx = Math.floor(e.x + dir * 0.45), ty = Math.floor(e.y + 0.3), c = cols[tx];
        if (c && solid(tx, ty)) {
          if (c.bricks.indexOf(ty) >= 0) breakBrick(c, ty);            // bricks do not stop it
          else {
            if (c.box && c.box.y === ty && !c.box.broken) hitBox(c);     // a box on its way opens
            e.vx = -e.vx; e.x += e.vx * dt * 2; Sfx.tap();
          }
        }
        for (const o of enemies) {
          if (o === e || !o.alive || o.kind === 'fire' || o.kind === 'spark' || o.kind === 'icicle' || o.kind === 'crusher' || Math.abs(o.x - e.x) > 0.7 || Math.abs(o.y - e.y) > 0.9) continue;
          o.alive = false; scene.remove(o.g); e.hits++;
          const pts = Math.min(800, 50 * Math.pow(2, e.hits - 1));
          points += pts;
          fx.burst({ x: o.x, y: o.y + 0.3, z: 0 }, foeColor(o), 14, 5);
          Sfx.tone(440 * Math.pow(1.26, Math.min(6, e.hits)), 0, 0.12, 'square', 0.07);
          ctx.toast('סטרייק ×' + e.hits, 'gold', '+' + pts);
          if (e.hits === 4) item(o.x, o.y + 1, 'heart');
        }
      }
      const c0 = cols[Math.floor(e.x)], gy = c0 && !c0.pit ? c0.h : -1e9;
      if (e.y > gy) { e.vy -= 30 * dt; e.y = Math.max(gy, e.y + e.vy * dt); } else e.vy = 0;
      if (!c0 || e.y < c0.kill - 3 || Math.abs(e.x - P.x) > 26) { e.alive = false; scene.remove(e.g); return true; }
      e.g.position.set(e.x, e.y + 0.05, 0);
      return false;
    }
    /** The slam lands: sweep the enemies near the feet. */
    function slam() {
      P.pound = false; P.sq = 0.45; shake = Math.max(shake, 0.3);
      Sfx.hit(); Sfx.tone(90, 0, 0.25, 'sawtooth', 0.09, 40);
      fx.burst({ x: P.x, y: P.y + 0.1, z: P.z }, 0xffffff, 16, 6);
      for (const e of enemies) if (e.alive && e.kind !== 'fire' && e.kind !== 'spark' && e.kind !== 'crusher' && Math.abs(e.x - P.x) < 2.6 && Math.abs(e.y - P.y) < 1.3) stomped(e, false);
    }
    function hitBoss(b) {
      b.hp--; b.inv = 1.3; b.t = 1.1; shake = 0.35; freeze = 0.08;
      points += 50;
      Sfx.hit(); Sfx.tone(520, 0, 0.2, 'square', 0.09, 260);
      fx.burst({ x: b.x, y: b.y + 1.4, z: 0 }, 0xffd84d, 22, 7);
      if (b.hp > 0) { ctx.toast('פגיעה!', 'gold', b.hp + ' נשארו'); return; }
      b.dead = true; points += 300;
      scene.remove(b.g);
      b.door.wall = false; scene.remove(b.door.door);
      for (let k = 0; k < 5; k++) fx.burst({ x: b.x + (k - 2) * 0.7, y: b.y + 0.6 + (k % 2), z: 0 }, [0xff6b5e, 0xffd84d, 0x46d9a0, 0x7cc8ff, 0xb98cff][k], 18, 7);
      for (const e of enemies) if (e.kind === 'spark') { e.alive = false; scene.remove(e.g); }
      item(b.x, b.base + 1.2, 'heart');
      Sfx.win();
      ctx.toast('הבוס נוצח!', 'good', '+300');
    }
    function complete(L, prize, top) {
      const mask = gotBig[L] || 0, w = Math.floor(L / PER) % NW;
      mem.gems[L] = (mem.gems[L] || 0) | mask;
      if (L + 1 > mem.lvl) mem.lvl = L + 1;
      if (ctx.save) ctx.save();
      const bonus = (prize || 0) + 50 * bits(mask) + (L % PER === PER - 1 ? 100 : 0);
      points += bonus;
      if (top && P.hearts < 3) P.hearts++;
      Sfx.win();
      ctx.toast(top ? 'ראש העמוד! מושלם!' : (L % PER === PER - 1 ? WORLDS[w].name + ' הושלם!' : 'שלב הושלם!'), 'good', 'יהלומים ' + bits(mem.gems[L]) + '/3 · +' + bonus);
    }
    const tops = x => {
      const c = cols[Math.floor(x)], r = [];
      if (!c) return r;
      if (!c.pit) r.push(c.h);
      for (const y of c.plats) if (c.plats.indexOf(y + 1) < 0) r.push(y + 1);
      if (c.box && !c.box.broken && !c.box.inv) r.push(c.box.y + 1);
      if (swT <= 0) for (const y of c.bricks) if (c.bricks.indexOf(y + 1) < 0) r.push(y + 1);
      return r;
    };

    const api = {
      sun: lights.sun, resize,
      score() { return Math.floor(P.best - 2.5) + starsN * 5 + points; },
      key(k, down) {
        if (k === 'power') { if (down && has.giant && P.charge >= 1 && !P.dead) { P.giant = 8; P.charge = 0; ctx.power(false); Sfx.power(); ctx.toast('ענק!', 'gold'); } return; }
        if (zone && down && (k === 'left' || k === 'right')) { P.lane = Math.max(-1, Math.min(1, P.lane + (k === 'right' ? 1 : -1))); Sfx.tap(); }
        if (k === 'act') { if (down) throwSpark(); return; }
        if (k === 'jump' && down) wantJump = 0.14;
        if (k === 'down' && down && P.ground && !P.dead && useBurrow()) return;
        if (k === 'down' && down && !P.ground && !P.dead && !P.can && !P.pound && !zone && P.fly <= 0) { P.pound = true; P.climb = null; P.vx = 0; P.vy = P.wet ? -12 : -24; Sfx.tone(500, 0, 0.12, 'sine', 0.07, 150); }
        keys[k] = down;
      },
      swipe() { /* keyboard arrows arrive through key() */ },
      revive() {
        P.dead = false; P.hearts = 2; P.x = P.safe.x; P.y = P.safe.y; P.vx = 0; P.vy = 0; P.blink = 2.2; P.on = null; P.z = zone ? P.z : 0; P.pound = false; P.fly = 0; P.can = null; P.climb = null;
        for (const e of enemies) if (Math.abs(e.x - P.x) < 7 && e.alive) { e.alive = false; scene.remove(e.g); }
        for (const b of bosses) if (b.awake && !b.dead) { b.x = b.hi; b.y = b.base; b.vy = 0; b.t = 2; }
        pal.rotation.set(0, Math.PI / 2, 0);
        keys.left = keys.right = keys.jump = keys.down = false;
      },
      /** What is around the player, for the tests. */
      peek() {
        const x = Math.floor(P.x), hs = [];
        for (let i = x - 2; i <= x + 8; i++) { const c = cols[i]; hs.push(c ? (c.pit ? '0' : c.h) + (c.plats.length ? 'p' + c.plats.join('/') : '') + (c.box ? 'b' + c.box.y : '') + (c.bricks.length ? 'k' + c.bricks.join('/') : '') : '-'); }
        const c0 = cols[x] || {};
        return { hearts: P.hearts, x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, vx: Math.round(P.vx * 10) / 10, vy: Math.round(P.vy * 10) / 10, ground: P.ground, on: !!P.on, giant: P.giant > 0, keys: JSON.stringify(keys), cols: hs.join(' '),
          rides: rides.filter(r => Math.abs(r.x - P.x) < 9).map(r => Math.round(r.x * 10) / 10 + '@' + Math.round(r.y * 10) / 10 + (r.crumble ? 'c' : 'm') + (r.fall >= 0 ? 'F' : '')).join(' '),
          springs: springs.filter(r => Math.abs(r.x - P.x) < 6).map(r => r.x + '@' + r.y).join(' '), zone: !!zone,
          level: P.level, world: Math.floor(P.level / PER) % NW, pet: P.pet, room: !!P.room, burrows: burrows.filter(b => !b.gone && Math.abs(b.x - P.x) < 30).map(b => (b.exit ? 'out@' : 'in@') + b.x).join(' '), stars: starsN, power: P.power, falls: P.falls, swT: Math.round(swT * 10) / 10, shots: shots.length, foes: enemies.filter(e => e.alive && Math.abs(e.x - P.x) < 12).map(e => e.kind + (e.ball ? '*' : '') + '@' + Math.round(e.x * 10) / 10).join(' '), wet: P.wet, safeY: P.safe.y, kill: c0.kill, roof: c0.roof, pound: P.pound, climb: !!P.climb, wallT: P.wallT > 0, fly: P.fly > 0,
          boss: bosses.filter(b => b.awake && !b.dead).map(b => b.hp + '@' + Math.round(b.x * 10) / 10).join(' '), mem: JSON.stringify(mem), big: gotBig[P.level] || 0,
          near: stars.filter(s => s.big && Math.abs(s.x - P.x) < 12).map(s => Math.round(s.x * 10) / 10 + '@' + s.y).join(' ') };
      },
      /** For the tests: put the player on the ground at column x. */
      warp(x) { while (made < x + 44) chunk(); const c = cols[Math.floor(x)]; P.x = Math.floor(x) + 0.5; P.y = c.h; P.vx = P.vy = 0; P.safe = { x: P.x, y: P.y }; cam.x = P.x; cam.y = P.y; },
      /** Plays by itself (used by the browser test). */
      bot() {
        const feet = P.y, px = Math.floor(P.x), c0 = cols[px] || cols[made - 1], low = !!WORLDS[c0.w].grav;
        keys.left = false; keys.right = true; keys.down = false;
        // no way on for a while (fell off the steps): walk back a little and try again
        if (Math.abs(P.x - (api.at || 0)) > 1.2 || P.on || P.climb) { api.at = P.x; api.still = 0; } else api.still = (api.still || 0) + 1 / 30;
        if (api.still > 2.5) { api.retreat = 1.4; api.still = 0; api.at = P.x - 9; }
        if (api.retreat > 0) { api.retreat -= 1 / 30; keys.right = false; keys.left = true; keys.jump = false; return; }
        const B = bosses.filter(b => b.awake && !b.dead)[0];
        if (B) {
          const dx = B.x - P.x, near = Math.abs(dx) < 3.4;
          keys.right = dx > 0.25; keys.left = dx < -0.25;
          if (P.ground) {
            if (near && B.inv <= 0 && B.y < B.base + 0.6) { wantJump = 0.14; keys.jump = true; }
            else if (Math.abs(dx) < 2.6) { keys.right = dx < 0; keys.left = dx > 0; }
          } else keys.jump = P.vy > 0;
          if (has.giant && P.charge >= 1) api.key('power', true);
          return;
        }
        if (P.wet) {
          let floor = -1e9, roof = 1e9;
          for (let k = 0; k <= 2; k++) { const c = cols[px + k]; if (c) { if (!c.pit) floor = Math.max(floor, c.h); if (c.roof !== null) roof = Math.min(roof, c.roof); } }
          let lowTile = false;
          for (let k = 0; k <= 2; k++) { const c = cols[px + k]; if (c) for (const y of c.plats) if (y > floor && y < floor + 4) lowTile = true; }
          if (!lowTile && P.y < Math.min(floor + 1.7, roof - 1.6) && P.vy < 2) wantJump = 0.1;
          keys.jump = false;
          return;
        }
        const held = x => {
          for (const t of tops(x)) if (t <= feet + 2.3 && (t > feet - 9 || t === (cols[Math.floor(x)] || {}).h)) return t;
          for (const r of rides) if (r.fall < 0 && r.g.visible && Math.abs(x - r.x) < r.w / 2 && r.y <= feet + 1.5 && r.y > feet - 3) return r.y;
          return null;
        };
        if (vines.some(v => Math.abs(P.x - v.x) < 0.9 && P.y < v.y1 && P.y > v.y0 - 0.5)) { keys.jump = true; return; }
        const hint = hints.filter(t => P.x >= t.x0 && P.x <= t.x1 && P.y < t.top - 0.05)[0];
        if (hint && hint.kind === 'chimney') {
          keys.jump = true;
          if (P.ground) { if (P.x > hint.x1 - 0.9) wantJump = 0.14; }
          else { keys.right = P.face > 0; keys.left = P.face < 0; if (P.wallT > 0) wantJump = 0.1; }
          return;
        }
        if (hint && hint.kind === 'lift') {
          const r = hint.r;
          keys.jump = false;
          if (P.on === r) { keys.right = false; return; }
          keys.right = P.x < r.x - 0.2; keys.left = P.x > r.x + 0.2;
          return;
        }
        const reach = low ? 1.7 : 1;
        const spring = springs.some(s => s.x > P.x - 0.4 && s.x - P.x < 3.2 && Math.abs(s.y - feet) < 0.5);
        let step = false;
        for (let k = 0.6; k <= 1.7; k += 0.5) for (const t of tops(P.x + k)) if (t > feet + 0.4 && t <= feet + 2.4 * reach) step = true;
        const foe = enemies.some(e => e.alive && !(e.ball && !e.vx) && e.x > P.x && e.x - P.x < 2.3 && e.y < feet + 1.4 && e.y > feet - 1);
        if (P.power === 'fire' && enemies.some(e => e.alive && e.x > P.x && e.x - P.x < 6 && Math.abs(e.y - feet) < 1)) throwSpark();
        const edge = held(P.x + 0.45) === null;
        let go = false;
        if (P.ground) {
          if (edge) {
            const far = (P.vx > 4.5 ? 4.7 : 3.3) * (low ? 1.5 : 1);
            for (let k = 1.4; k <= far; k += 0.4) if (held(P.x + k) !== null) go = true;
            if (!go) { keys.right = !!P.on && P.x < P.on.x + P.on.w / 2 - 0.45; if (!P.on && (held(P.x + 4.2) !== null || held(P.x + 4.9) !== null)) api.back = 0.6; }
          }
          if (api.back > 0) { api.back -= 1 / 30; keys.right = false; keys.left = true; go = false; }
          if (step || foe) go = true;
          if (spring && !edge) go = false;
          if (go) { wantJump = 0.14; keys.jump = true; }
        } else {
          keys.jump = P.vy > 0 || held(P.x + 0.4) === null;
          if (P.vy < 0 && held(P.x) !== null && held(P.x + 1.7) === null && held(P.x + 2.6) === null) keys.right = false;   // long jump: come down on the ground below
        }
        if (zone) { const g = stars.filter(s => s.gem && s.x > P.x && s.x - P.x < 5)[0]; if (g) P.lane = Math.round(g.z / 1.9); }
        if (has.giant && P.charge >= 1) api.key('power', true);
      },
      update(dt0) {
        let dt = dt0;
        if (freeze > 0) { freeze -= dt0; dt = dt0 * 0.15; }
        time += dt;
        AX = P.room ? P.room.back.x : P.x;
        while (made < AX + 44) chunk();
        const cc = cols[Math.floor(P.x)] || cols[made - 1], Wd = WORLDS[cc.w];
        if (cc.L !== P.level || landNow < 0) {
          const first = landNow < 0 || Math.floor(cc.L / PER) !== Math.floor(P.level / PER);
          P.level = cc.L; P.check = { x: Math.floor(P.x) + 0.5, y: cc.h };
          if (landNow !== cc.w || first) ctx.toast(Wd.name, 'gold', 'עולם ' + (cc.w + 1) + ' · שלב ' + (cc.L % PER + 1));
          setLand(cc.w);
        }
        if (cc.w !== landNow) setLand(cc.w);
        const big = P.giant > 0;
        P.size += ((big ? 2.1 : 1) - P.size) * Math.min(1, dt * 8);
        const w = 0.7 * P.size, h = 0.95 * P.size;
        if (P.dead) {
          P.vy -= 34 * dt; P.y += P.vy * dt; P.deadT -= dt;
          pal.position.set(P.x, P.y, P.z); pal.rotation.z += dt * 8;
          if (P.deadT <= 0) restart();
          view(dt);
          return;
        }
        P.giant = Math.max(0, P.giant - dt); P.blink = Math.max(0, P.blink - dt); P.magnet = Math.max(0, P.magnet - dt); P.boost = Math.max(0, P.boost - dt);
        // clouds and lifts first, so the player can be carried
        for (let i = rides.length - 1; i >= 0; i--) {
          const r = rides[i];
          r.t += dt;
          const nx = r.x0 + Math.sin(r.t * 0.9) * r.ax, ny = r.fall >= 0 ? r.y : r.y0 + (0.5 - 0.5 * Math.cos(r.t * 0.85)) * r.ay;
          r.dx = nx - r.x; r.x = nx; r.dy = ny - r.y; r.y = ny;
          if (r.fall >= 0) {
            r.fall += dt;
            if (r.fall > 0.32) { r.vy -= 30 * dt; r.y += r.vy * dt; } else r.g.position.x = r.x + Math.sin(r.fall * 80) * 0.04;
          }
          r.g.position.y = r.y; if (r.fall < 0 || r.fall > 0.32) r.g.position.x = r.x;
          if (r.y < r.y0 - 14 && r.x >= AX - 30) {            // a cloud that fell grows back, so a miss can be tried again
            if (P.on === r) P.on = null;
            r.g.visible = false; r.back = (r.back || 0) + dt;
            if (r.back > 2.2) { r.back = 0; r.fall = -1; r.vy = 0; r.y = r.y0; r.g.visible = true; r.g.position.set(r.x, r.y, 0); fx.burst({ x: r.x, y: r.y, z: 0 }, 0xffe1ef, 6, 2); }
          } else if (r.x < AX - 30) { scene.remove(r.g); if (P.on === r) P.on = null; rides.splice(i, 1); }
        }
        if (P.can) cannonHold(dt); else move(dt, cc, Wd, w, h, big);
        if (P.dead) { view(dt); return; }
        world(dt, w, h, big);
        draw(dt, big);
        view(dt);
      },
    };
    function cannonHold(dt) {
      const c = P.can;
      c.t -= dt; P.x = c.x; P.y = c.y + 0.4; P.vx = P.vy = 0;
      c.g.scale.setScalar(1 + Math.max(0, 0.25 - c.t) * 0.8);
      if (c.t > 0) return;
      const grav = 43 * (WORLDS[(cols[Math.floor(c.x)] || {}).w || 0].grav || 1), Tm = 1.25;
      P.vx = c.dx / Tm; P.vy = (c.dy + 0.5 * grav * Tm * Tm) / Tm - 0.4 / Tm;
      P.fly = Tm + 0.3; P.can = null; P.face = 1; P.cut = false; P.air = has.dbl ? 1 : 0; P.ground = false;
      c.g.scale.setScalar(1); shake = 0.3;
      Sfx.tone(160, 0, 0.3, 'sawtooth', 0.1, 900); Sfx.power();
      fx.burst({ x: c.x + 0.5, y: c.y + 1.4, z: 0 }, 0xffd84d, 24, 8);
    }
    /** Run, jump, swim, climb, kick, slam; then push out of solid tiles. */
    function move(dt, cc, Wd, w, h, big) {
      const wet = cc.water !== null && P.y + 0.4 < cc.water;
      if (wet !== P.wet) { P.wet = wet; fx.burst({ x: P.x, y: P.y + 0.5, z: 0 }, 0xe8fbff, 12, 4); if (wet && !seen.swim) { seen.swim = 1; ctx.toast('שוחים!', 'gold', 'להקיש על קפיצה שוב ושוב'); } }
      const grav = wet ? 14 : 43 * (Wd.grav || 1);
      if (P.on) {
        P.x += P.on.dx; P.y += P.on.dy;
        if (P.on.dy < 0 && solid(Math.floor(P.x), Math.floor(P.y))) P.y = Math.floor(P.y) + 1;   // a lift going down leaves you on the ground
      }
      let want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (zone) want = 1;
      if (P.lock > 0) { P.lock -= dt; want = P.kick; }
      if (P.pound) want = 0;
      P.runT = want && want === P.face && P.ground ? P.runT + dt : (want ? P.runT : 0);
      const top = zone ? 11 : (wet ? 5.2 : (P.boost > 0 ? 12.5 : (big ? 7.8 : (P.runT > 1 ? 7.6 : 6.6))));
      if (P.boost > 0 && !zone) want = want || P.face;
      const acc = wet ? 6 : (!P.ground ? 10 : (Wd.ice ? (want ? 4.5 : 1.6) : 14));
      if (P.fly > 0) { P.fly -= dt; if (P.ground) P.fly = 0; }
      else P.vx += (want * top - P.vx) * Math.min(1, dt * acc);
      if (want && P.ground && want * P.vx < -4 && Math.random() < 0.5) fx.burst({ x: P.x, y: P.y + 0.05, z: P.z }, 0xffffff, 2, 2);   // skid
      if (want && P.lock <= 0) P.face = want;
      // vines
      let vine = null;
      if (keys.jump && !P.pound && P.fly <= 0) for (const v of vines) if (Math.abs(P.x - v.x) < 0.6 && P.y > v.y0 - 0.3 && P.y < v.y1) vine = v;
      if (vine && !P.climb && !seen.climbed) seen.climbed = 1;
      P.climb = vine;
      // jump
      wantJump = Math.max(0, wantJump - dt);
      P.coyote = P.ground ? 0.1 : Math.max(0, P.coyote - dt);
      P.wallT = Math.max(0, P.wallT - dt); P.stroke = Math.max(0, P.stroke - dt);
      if (wantJump > 0 && !P.pound && P.fly <= 0) {
        if (wet) {
          if (P.stroke <= 0) { P.vy = 7.6; P.stroke = 0.2; wantJump = 0; P.cut = false; P.sq = -0.2; Sfx.tone(520, 0, 0.1, 'sine', 0.05, 760); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xe8fbff, 3, 1.5); }
        } else if (P.coyote > 0) {
          // three quick jumps in a row while running: each one higher, the third with a flip
          P.jn = time - P.landT < 0.22 && Math.abs(P.vx) > 5 && P.jn < 3 && Math.abs(P.y - P.jy) < 0.3 ? P.jn + 1 : 1;   // on level ground only
          P.jy = P.y;
          if (P.jn === 3) { P.flip = 0.55; Sfx.tone(523, 0.05, 0.2, 'triangle', 0.07, 1047); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffd84d, 10, 4); }
          P.vy = big ? 17.5 : [15.4, 15.4, 16.9, 19.2][P.jn]; P.coyote = 0; wantJump = 0; P.air = has.dbl ? 1 : 0; P.on = null; P.sq = -0.25; P.cut = true; Sfx.tone(330, 0, 0.14, 'sine', 0.08, 660); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 3, 1.5); }
        else if (P.wallT > 0) {
          P.vy = 14.5; P.kick = -P.wallSide; P.vx = P.kick * 8.5; P.lock = 0.28; P.face = P.kick; P.wallT = 0; wantJump = 0; P.air = has.dbl ? 1 : 0; P.sq = -0.25; P.cut = false;
          Sfx.tone(392, 0, 0.12, 'square', 0.06, 784); fx.burst({ x: P.x - P.kick * 0.4, y: P.y + 0.4, z: P.z }, 0xffffff, 6, 2.5);
        } else if (P.air > 0) { P.vy = 13.6; P.air--; wantJump = 0; P.sq = -0.25; P.cut = true; Sfx.tone(440, 0, 0.14, 'sine', 0.08, 880); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 7, 2.5); }
      }
      if (P.cut && !keys.jump && P.vy > 5.5) P.vy = 5.5;
      if (P.vy <= 0) P.cut = false;
      P.glide = false;
      if (P.climb) { P.vy = 5.4; P.vx *= 0.6; P.cut = false; }
      else if (P.pound) P.vy = wet ? -12 : Math.min(P.vy, -24);
      else {
        P.vy -= grav * dt;
        if (wet) { if (P.vy < -4.5) P.vy += (-4.5 - P.vy) * Math.min(1, dt * 8); }
        else if (P.vy < -26) P.vy = -26;
        if (P.pet && keys.jump && P.vy < 1 && P.flut > 0 && !wet && !P.ground) { P.vy += (2.2 - P.vy) * Math.min(1, dt * 12); P.flut -= dt; if (Math.random() < 0.4) fx.burst({ x: P.x, y: P.y, z: P.z }, 0x3fd4ba, 1, 1.5); }
        else if (has.glide && keys.jump && P.vy < -3.2 && !wet) { P.vy = -3.2; P.glide = true; }
      }
      for (const d of drafts) if (P.x > d.x0 && P.x < d.x1 && P.y > d.y0 - 0.2 && P.y < d.y1 && !P.pound) { P.vy = Math.min(11, P.vy + 75 * dt); P.cut = false; if (!seen.wind) { seen.wind = 1; ctx.toast('רוח!', 'gold', 'היא מרימה למעלה'); } }
      // move on x, then on y, and push out of solid tiles
      P.x += P.vx * dt;
      if (P.x < cam.x - 9) P.x = cam.x - 9;
      const y0 = Math.floor(P.y + 0.05), y1 = Math.floor(P.y + h - 0.05);
      const side = P.vx > 0 ? 1 : -1, edge = Math.floor(P.x + side * w / 2);
      for (let ty = y0; ty <= y1; ty++) {
        if (!solid(edge, ty)) continue;
        const c = cols[edge];
        if (big && c && c.box && c.box.y === ty && !c.box.gate) { hitBox(c); continue; }
        if (big && c && c.bricks.indexOf(ty) >= 0) { breakBrick(c, ty); continue; }
        P.x = side > 0 ? edge - w / 2 - 0.001 : edge + 1 + w / 2 + 0.001; P.vx = 0;
        if (P.fly > 0) P.fly = 0;
        if (!P.ground && !wet && !big && want === side && !(c && c.wall) && edge >= 0) {
          P.wallT = 0.16; P.wallSide = side;
          if (P.vy < -3) { P.vy = -3; if (Math.random() < 0.3) fx.burst({ x: P.x + side * 0.35, y: P.y + 0.2, z: P.z }, 0xffffff, 1, 1); }
        }
        break;
      }
      const wasY = P.y, wasGround = P.ground, fallV = P.vy;
      P.y += P.vy * dt;
      P.ground = false;
      let on = null;
      const x0 = Math.floor(P.x - w / 2 + 0.04), x1 = Math.floor(P.x + w / 2 - 0.04);
      if (P.vy <= 0) {
        const ty = Math.floor(P.y);
        for (let tx = x0; tx <= x1; tx++) {
          if (!(solid(tx, ty) && wasY >= ty + 1 - 0.02)) continue;
          const c = cols[tx];
          if (P.pound && c && c.cracks && c.cracks.indexOf(ty) >= 0 && c.plats.indexOf(ty) >= 0) { breakTile(c, ty); continue; }
          if (P.pound && c && c.bricks.indexOf(ty) >= 0) { breakBrick(c, ty); continue; }
          P.y = ty + 1; P.ground = true;
          if (c && !c.pit && ty === c.h - 1 && c.bouncy) {
            P.ground = false; P.vy = P.pound ? 25 : (keys.jump ? 21 : 15.5); P.pound = false; P.cut = false; P.air = has.dbl ? 1 : 0; P.sq = 0.3; c.bump = 1;
            Sfx.tone(220, 0, 0.22, 'sine', 0.09, 880);
            return finishMove(null, w);
          }
          if (c && !c.pit && ty < c.h && Math.abs(P.x - (tx + 0.5)) < 0.5 && !c.zone) P.safe = { x: tx + 0.5, y: ty + 1 };
          break;
        }
        for (const r of rides) {
          if (r.fall > 0.32 || !r.g.visible || P.ground && r.y <= P.y) continue;
          if (Math.abs(P.x - r.x) < r.w / 2 + w / 2 - 0.1 && wasY >= r.y - 0.34 && P.y <= r.y) { P.y = r.y; P.ground = true; on = r; if (r.crumble && r.fall < 0) { r.fall = 0; Sfx.tone(200, 0, 0.1, 'triangle', 0.04); } break; }
        }
        if (P.ground) {
          if (P.pound) slam();
          else if (fallV < -9 && !wasGround) { fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 6, 2.2); P.sq = 0.3; }
          if (!wasGround) P.landT = time;
          P.flut = 0.7;
          P.vy = 0; P.chain = 0; P.fly = 0;
        }
      } else {
        const ty = Math.floor(P.y + h);
        for (let tx = x0; tx <= x1; tx++) {
          const ci = cols[tx];
          if (ci && ci.box && ci.box.inv && ci.box.y === ty && wasY + h <= ty + 0.2) {     // a hidden box shows itself
            ci.box.inv = false; ci.box.g.visible = true;
            fx.burst({ x: tx + 0.5, y: ty + 0.5, z: 0 }, 0xffd84d, 16, 5);
            if (!seen.inv) { seen.inv = 1; ctx.toast('קופסה נסתרת!', 'gold'); }
          }
          if (!solid(tx, ty)) continue;
          const c = cols[tx];
          if (c && c.bricks.indexOf(ty) >= 0) { breakBrick(c, ty); P.y = ty - h - 0.001; P.vy = -2; break; }
          if (c && c.box && c.box.y === ty) { hitBox(c); if (c.box.broken) continue; }
          P.y = ty - h - 0.001; P.vy = 0;
          break;
        }
      }
      finishMove(on, w);
    }
    function finishMove(on) {
      P.on = on;
      const kc = cols[Math.floor(P.x)];
      if (kc && P.y < kc.kill) hurt(true);
      if (!P.room) P.best = Math.max(P.best, P.x);
    }
    /** Everything in the world that is not the player. */
    function world(dt, w, h, big) {
      for (const s of springs) {
        s.t = Math.max(0, s.t - dt * 3);
        s.g.scale.y = 1 + s.t * 0.9;
        if (P.ground && Math.abs(P.x - s.x) < 0.62 && Math.abs(P.y - s.y) < 0.1) { P.vy = 22.5; P.ground = false; P.cut = false; P.air = has.dbl ? 1 : 0; s.t = 1; Sfx.tone(260, 0, 0.25, 'triangle', 0.1, 1040); }
      }
      for (const p of pads) {
        if (P.ground && Math.abs(P.x - p.x) < 0.9 && Math.abs(P.y - p.y) < 0.1 && P.boost <= 0) { P.boost = 1.9; P.face = 1; Sfx.tone(300, 0, 0.3, 'sawtooth', 0.06, 1200); ctx.toast('טורבו!', 'gold'); }
        p.g.position.x = p.x + Math.sin(time * 8) * 0.08;
      }
      for (const c of cannons) {
        if (c.t < 0 && !P.can && P.fly <= 0 && Math.abs(P.x - c.x) < 0.7 && P.y < c.y + 1.2 && P.y > c.y - 0.3) { P.can = c; c.t = 0.5; P.pound = false; Sfx.tone(200, 0, 0.4, 'triangle', 0.07, 500); }
        else if (c.t <= 0 && c.t > -1 && !P.can) { c.t -= dt; if (c.t < -0.9) c.t = -1; }
      }
      for (const s of switches) {
        s.down = Math.max(0, s.down - dt);
        s.g.scale.y = swT > 0 || s.down > 0 ? 0.35 : 1;
        if (swT <= 0 && s.down <= 0 && P.ground && Math.abs(P.x - s.x) < 0.6 && Math.abs(P.y - s.y) < 0.2) {
          swT = 8; swTick = 0; s.down = 9;
          for (let i = Math.floor(s.x) - 6; i < s.x + 24; i++) {
            const c = cols[i];
            if (!c) continue;
            for (const y of c.bricks) { if (c.pm['b' + y]) c.pm['b' + y].visible = false; const m = mesh(gStar, mStar, i + 0.5, y + 0.5, 0, scene, false); stars.push({ x: i + 0.5, y: y + 0.5, m, z: 0, sw: true }); }
          }
          Sfx.power(); shake = 0.2;
          fx.burst({ x: s.x, y: s.y + 0.3, z: 0 }, 0x5c8bff, 20, 6);
        }
      }
      if (swT > 0) {
        swT -= dt; swTick -= dt;
        if (swTick <= 0) { swTick = swT < 2.5 ? 0.18 : 0.45; Sfx.tone(swT < 2.5 ? 990 : 660, 0, 0.05, 'square', 0.04); }
        if (swT <= 0) {
          // the bricks come back, but never on top of the player
          let inside = false;
          const ww = 0.7 * P.size, hh = 0.95 * P.size;
          for (let tx = Math.floor(P.x - ww / 2); tx <= Math.floor(P.x + ww / 2); tx++) for (let ty = Math.floor(P.y); ty <= Math.floor(P.y + hh); ty++) { const c = cols[tx]; if (c && c.bricks.indexOf(ty) >= 0) inside = true; }
          if (inside) swT = 0.1;
          else {
            for (let i = stars.length - 1; i >= 0; i--) if (stars[i].sw) { scene.remove(stars[i].m); stars.splice(i, 1); }
            for (let i = Math.max(firstDrawn, Math.floor(P.x) - 40); i < P.x + 40; i++) { const c = cols[i]; if (c) for (const y of c.bricks) if (c.pm['b' + y]) c.pm['b' + y].visible = true; }
            swT = 0;
          }
        }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.t += dt; s.vy -= 30 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        const c = cols[Math.floor(s.x)];
        let gone = !c || s.t > 1.8;
        if (c && !gone) {
          const gy = c.pit ? -1e9 : c.h;
          if (s.y < gy + 0.2 && s.vy < 0) { if (s.y < gy - 0.5) gone = true; else { s.y = gy + 0.2; s.vy = 7; } }
          else if (solid(Math.floor(s.x), Math.floor(s.y))) gone = true;
        }
        if (!gone) {
          for (const e of enemies) {
            if (!e.alive || e.kind === 'fire' || e.kind === 'spark' || e.kind === 'icicle' || e.kind === 'crusher' || Math.abs(e.x - s.x) > 0.6 || s.y < e.y - 0.3 || s.y > e.y + 1.1) continue;
            stomped(e, true); gone = true; break;
          }
          for (const b of bosses) if (!gone && b.awake && !b.dead && b.inv <= 0 && Math.abs(b.x - s.x) < 1.5 && s.y < b.y + 1.6 && s.y > b.y - 0.2) { hitBoss(b); gone = true; }
        }
        if (gone) { fx.burst({ x: s.x, y: s.y, z: 0 }, 0xffb347, 6, 3); scene.remove(s.m); shots.splice(i, 1); }
        else { s.m.position.set(s.x, s.y, 0); s.m.rotation.z += dt * 14; }
      }
      if (stray) {
        stray.t -= dt; stray.vy -= 30 * dt; stray.x += stray.vx * dt; stray.y += stray.vy * dt;
        const c = cols[Math.floor(stray.x)], gy = c && !c.pit ? c.h : -1e9, nx = cols[Math.floor(stray.x + (stray.vx > 0 ? 0.6 : -0.6))];
        if (stray.y <= gy) { stray.y = gy; stray.vy = 7; }
        if (nx && !nx.pit && nx.h > stray.y + 0.6) stray.vx = -stray.vx;
        if (Math.abs(stray.x - P.x) < 0.9 && Math.abs(stray.y - P.y) < 1.4 && P.blink < 0.9) ridePet();
        else if (stray.t <= 0 || !c || stray.y < c.kill) { fx.burst({ x: stray.x, y: stray.y + 0.4, z: 0 }, 0x3fd4ba, 10, 4); stray = null; }
      }
      for (const b of burrows) if (!b.gone) b.ar.position.y = 1.5 + Math.sin(time * 5) * 0.15;
      music(dt);
      for (const k of checks) {
        if (!k.done && P.x > k.x) {
          k.done = true; P.check = { x: k.x, y: k.y };
          k.fl.material = mStar;
          if (P.hearts < 3) P.hearts++;
          Sfx.tone(523, 0, 0.12, 'triangle', 0.08); Sfx.tone(784, 0.12, 0.2, 'triangle', 0.08);
          ctx.toast('נקודת שמירה!', 'good');
          fx.burst({ x: k.x, y: k.y + 2, z: 0 }, 0xffd84d, 16, 5);
        }
      }
      for (const v of vines) if (v.grow !== undefined && v.grow < 1) { v.grow = Math.min(1, v.grow + dt * 1.2); v.g.scale.y = v.grow; }
      windT -= dt;
      if (windT <= 0) { windT = 0.07; for (const d of drafts) if (Math.abs(d.x0 - P.x) < 16) fx.burst({ x: d.x0 + Math.random() * 2, y: d.y0 + Math.random() * (d.y1 - d.y0), z: 0.5 }, 0xffffff, 1, 2); }
      for (const t of tips) if (!t.done && P.x > t.x) { t.done = true; if (!seen[t.key]) { seen[t.key] = 1; ctx.toast(t.text, 'gold', t.sub); } }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        if (P.magnet > 0 && !s.gem && !s.big && Math.abs(s.x - P.x) < 4.5 && Math.abs(s.y - P.y) < 4.5) { s.x += (P.x - s.x) * Math.min(1, dt * 9); s.y += (P.y + 0.5 - s.y) * Math.min(1, dt * 9); s.m.position.x = s.x; }
        s.m.rotation.y += dt * 3; s.m.position.y = s.y + Math.sin(time * 4 + s.x) * 0.07;
        if (Math.abs(s.x - P.x) < 0.5 + w / 2 && Math.abs(s.z - P.z) < 1 && s.y > P.y - 0.4 && s.y < P.y + h + 0.4) {
          if (s.big) {
            gotBig[s.L] = (gotBig[s.L] || 0) | (1 << s.k);
            points += s.old ? 20 : 100;
            Sfx.power(); Sfx.tone(1047, 0.1, 0.3, 'triangle', 0.09, 1568);
            ctx.toast('יהלום ענק!', 'gold', bits(gotBig[s.L] | (mem.gems[s.L] || 0)) + '/3');
            fx.burst(s.m.position, 0xff5cc8, 26, 7);
          } else if (s.gem) { points += 5; Sfx.tone(880 + (i % 5) * 110, 0, 0.1, 'triangle', 0.07); fx.burst(s.m.position, 0x5ce1ff, 4, 2); }
          else { starsN++; charge(1); Sfx.tone(784, 0, 0.09, 'triangle', 0.07, 1175); fx.burst(s.m.position, 0xffd84d, 4, 2); }
          scene.remove(s.m); stars.splice(i, 1);
        } else if (s.x < AX - 26) { scene.remove(s.m); stars.splice(i, 1); }
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.t += dt; it.m.rotation.y += dt * 2.5;
        {                                                // out of the box and down to the ground; a heart runs away: catch it
          const c = cols[Math.floor(it.x)], gy = c && !c.pit ? c.h + 0.5 : -1e9, nx = cols[Math.floor(it.x + (it.walk >= 0 ? 0.5 : -0.5))];
          const move = it.walk || (it.t < 0.5 ? 2.6 : 0);
          if (nx && !nx.pit && nx.h + 0.5 > it.y + 0.3) it.walk = -it.walk; else it.x += move * dt;
          it.vy -= 30 * dt; it.y = Math.max(gy, it.y + it.vy * dt); if (it.y <= gy) it.vy = 0;
          it.m.position.x = it.x;
          if (c && it.y < c.kill) { scene.remove(it.m); items.splice(i, 1); continue; }
        }
        it.m.position.y = it.y + Math.sin(it.t * 3) * 0.12;
        if (Math.abs(it.x - P.x) < 0.6 + w / 2 && it.y > P.y - 0.6 && it.y < P.y + h + 0.6) {
          if (it.kind === 'heart') { if (P.hearts < 3) { P.hearts++; ctx.toast('עוד לב!', 'good'); } else { points += 50; ctx.toast('+50', 'good'); } }
          else if (it.kind === 'shield') { P.shield = true; ctx.toast('מגן בועה!', 'good'); }
          else if (it.kind === 'egg') { ridePet(); }
          else if (it.kind === 'flower') { setPower('fire'); ctx.toast('פרח ניצוצות!', 'gold', 'הכפתור הכתום זורק ניצוץ'); }
          else { P.magnet = 12; ctx.toast('מגנט כוכבים!', 'gold'); }
          Sfx.power(); fx.burst(it.m.position, 0xffffff, 14, 4);
          scene.remove(it.m); items.splice(i, 1);
        } else if (it.x < AX - 26) { scene.remove(it.m); items.splice(i, 1); }
      }
      // enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (!e.alive || e.x < AX - 26) { if (e.alive) scene.remove(e.g); enemies.splice(i, 1); continue; }
        if (e.ball) { if (ballStep(e, dt)) continue; }
        else if (Math.abs(e.x - P.x) < 22) {
          e.x += e.vx * dt; e.t += dt;
          if (e.kind === 'spark') { if (e.x < e.lo || e.x > e.hi) { e.alive = false; scene.remove(e.g); continue; } e.g.rotation.y += dt * 10; }
          else if (e.x < e.lo) { e.x = e.lo; e.vx = Math.abs(e.vx); } else if (e.x > e.hi) { e.x = e.hi; e.vx = -Math.abs(e.vx); }
          if (e.kind === 'jumper') { const k = (e.t % 1.5) / 0.75; e.y = e.base + (k < 1 ? 4 * k * (1 - k) * 2 : 0); }
          if (e.kind === 'bat') { e.y = e.base + Math.sin(e.t * 2.4) * 0.5; const f = Math.sin(e.t * 16) * 0.7; e.g.userData.wings[0].rotation.z = f; e.g.userData.wings[1].rotation.z = f; }
          if (e.kind === 'jelly') e.y = e.base + Math.sin(e.t * 1.6) * 1.4;
          if (e.kind === 'crusher') {                       // sleeps, wakes when you come under it, falls, climbs back
            const cg = cols[Math.floor(e.x)], gy = cg && !cg.pit ? cg.h : e.base - 6;
            if (e.st === 0) { if (Math.abs(e.x - P.x) < 1.7 && P.y < e.y) { e.st = 1; e.t2 = 0.32; Sfx.tone(140, 0, 0.3, 'sawtooth', 0.06, 90); } }
            else if (e.st === 1) { e.t2 -= dt; if (e.t2 <= 0) e.st = 2; }
            else if (e.st === 2) { e.y -= 24 * dt; if (e.y <= gy) { e.y = gy; e.st = 3; e.t2 = 0.9; shake = Math.max(shake, 0.25); Sfx.hit(); fx.burst({ x: e.x, y: gy, z: 0 }, 0xffffff, 12, 5); } }
            else if (e.st === 3) { e.t2 -= dt; if (e.t2 <= 0) e.st = 4; }
            else { e.y += 3 * dt; if (e.y >= e.base) { e.y = e.base; e.st = 0; } }
            for (const l of e.g.userData.lids) l.scale.y = e.st === 0 ? 0.08 : 0.3;
          }
          if (e.kind === 'fire') { const k = (e.t % 2.6) / 1.3; e.y = e.base + (k < 1 ? 4 * k * (1 - k) * 5.6 : 0); e.g.rotation.y += dt * 6; }
          if (e.kind === 'icicle') {
            if (e.fall < 0 && Math.abs(e.x - P.x) < 1.7 && P.y < e.y) { e.fall = 0; Sfx.tone(1400, 0, 0.08, 'triangle', 0.04); }
            if (e.fall >= 0) {
              e.fall += dt;
              if (e.fall < 0.28) e.g.position.x = e.x + Math.sin(e.fall * 90) * 0.05;
              else { e.y -= 19 * dt; const c = cols[Math.floor(e.x)]; if (c && (c.pit ? e.y < c.kill : e.y <= c.h)) { fx.burst({ x: e.x, y: e.y + 0.2, z: 0 }, 0xc9f2ff, 10, 4); e.alive = false; scene.remove(e.g); continue; } }
            }
          }
          if (e.kind !== 'icicle' || e.fall < 0 || e.fall >= 0.28) e.g.position.set(e.x + (e.kind === 'crusher' && e.st === 1 ? Math.sin(time * 90) * 0.05 : 0), e.y, 0);
          if (e.vx) e.g.rotation.y = e.vx > 0 ? 0 : Math.PI;
          if (e.kind === 'slime' || e.kind === 'spike' || e.kind === 'jumper') e.g.scale.y = 1 + Math.sin(e.t * 7) * 0.1;
        }
        if (e.kind === 'crusher') {
          if (Math.abs(e.x - P.x) < 0.7 + w / 2 && P.y < e.y + 1.3 && P.y + h > e.y) { if (P.y > e.y + 0.9 && P.vy <= 0) { P.vy = 9; P.cut = false; } else hurt(false); }
          continue;
        }
        if (Math.abs(e.x - P.x) < 0.42 + w / 2 && P.y < e.y + 0.78 && P.y + h > e.y && Math.abs(P.z) < 1.2) {
          const never = e.kind === 'fire' || e.kind === 'spark' || e.kind === 'icicle';
          const stomp = !never && (P.pound || (e.kind !== 'spike' && P.vy < 0 && P.y > e.y + 0.25));
          if (e.kind === 'roller' && !big && !P.pound && (e.ball || stomp)) { rollerTouch(e, stomp); continue; }
          if ((big && e.kind !== 'fire') || stomp) {
            stomped(e, big);
            if (stomp && !big && !P.pound) { P.vy = P.wet ? 6 : (keys.jump ? 15.5 : 10.5); P.cut = false; P.air = has.dbl ? 1 : 0; P.sq = -0.25; }
          } else if (P.pet && !never && e.kind !== 'spike' && P.blink <= 0) { stomped(e, false); Sfx.tone(180, 0, 0.14, 'sine', 0.09, 420); }   // the hopper gulps it
          else hurt(false);
        }
      }
      // bosses
      for (const b of bosses) {
        if (b.dead) continue;
        if (!b.awake) { if (P.x > b.wake) { b.awake = true; ctx.toast('בוס!', 'bad', 'לקפוץ לו על הראש'); Sfx.tone(110, 0, 0.5, 'sawtooth', 0.09, 55); } continue; }
        b.inv = Math.max(0, b.inv - dt);
        if (b.y <= b.base && b.vy <= 0) {
          b.t -= dt;
          if (b.t <= 0) {
            const aim = Math.max(b.lo, Math.min(b.hi, P.x)), flight = 0.87;
            b.vy = 13; b.vx = Math.max(-6.5, Math.min(6.5, (aim - b.x) / flight));
            b.t = 0.75 + b.hp / b.max * 0.9;
          }
        } else {
          b.vy -= 30 * dt; b.y += b.vy * dt; b.x = Math.max(b.lo, Math.min(b.hi, b.x + b.vx * dt));
          if (b.y <= b.base) {
            b.y = b.base; b.vy = 0; shake = Math.max(shake, 0.2);
            Sfx.tone(80, 0, 0.18, 'sawtooth', 0.08, 50);
            fx.burst({ x: b.x, y: b.y, z: 0 }, 0xffffff, 10, 4);
            if (b.w >= 2 && b.hp < b.max) for (const sx of [-1, 1]) { const e = enemy(b.x + sx * 1.6, b.base, 'spark', b.lo - 1, b.hi + 0.4); e.vx = sx * 5.5; }
          }
        }
        const squash = b.y > b.base ? 1.1 : 1 + Math.sin(time * 5) * 0.05 - (b.t < 0.3 ? 0.18 : 0);
        b.g.position.set(b.x, b.y, 0); b.g.scale.set(1, squash, 1);
        b.g.rotation.y = P.x > b.x ? 0 : Math.PI;
        b.g.visible = b.inv > 0 ? Math.floor(time * 16) % 2 === 0 : true;
        if (b.inv <= 0 && Math.abs(b.x - P.x) < 1.45 + w / 2 && P.y < b.y + 1.5 && P.y + h > b.y) {
          if (big || P.pound || (P.vy < 0 && P.y > b.y + 0.8)) {
            hitBoss(b);
            if (!big) { P.vy = 14.5; P.pound = false; P.cut = false; P.air = has.dbl ? 1 : 0; P.sq = -0.25; }
          } else hurt(false);
        }
      }
      for (const p of portals) {
        p.g.rotation.x += dt * 1.5;
        if (!p.used && Math.abs(P.x - p.x) < 0.7 && P.y < p.y + 3.2 && P.y > p.y - 1) startZone(p);
      }
      for (const f of flags) {
        if (!f.done && P.x > f.x) {
          f.done = true;
          const hgt = P.y - f.base, prize = hgt >= 5.8 ? 500 : (hgt >= 4 ? 300 : (hgt >= 2 ? 150 : 50));
          f.banner.position.y = Math.max(0.6, Math.min(8.4, hgt + 0.5));
          complete(f.L, prize, hgt >= 5.8);
          for (let k = 0; k < 4; k++) fx.burst({ x: f.x + (k - 1.5) * 1.2, y: P.y + 2 + (k % 2), z: 0 }, [0xff6b5e, 0xffd84d, 0x46d9a0, 0x7cc8ff][k], 16, 6);
        }
      }
      if (zone) {
        P.z += (P.lane * 1.9 - P.z) * Math.min(1, dt * 12);
        if (P.x > zone.to - 3) { zone = null; ctx.toast('חזרה לארץ הקפיצות', 'good'); }
      } else P.z += (0 - P.z) * Math.min(1, dt * 8);
      zk += ((zone ? 1 : 0) - zk) * Math.min(1, dt * 3.5);
      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i]; p.t += dt;
        p.m.position.y += dt * (5 - p.t * 9); p.m.rotation.y += dt * 12;
        if (p.t > 0.6) { scene.remove(p.m); pops.splice(i, 1); }
      }
      // word boxes: ask when they come near
      const ahead = cols[Math.floor(P.x) + 9];
      if (ahead && ahead.box && ahead.box.gate && !ahead.box.used && asked !== ahead.box.gate.q) { asked = ahead.box.gate.q; ctx.ask(asked); }
      if (asked && P.x > asked.endX) { asked = null; ctx.ask(null); }
      // old columns leave
      while (firstDrawn < AX - 30) {
        const c = cols[firstDrawn];
        if (c) { c.parts.forEach(m => scene.remove(m)); if (c.own) c.own.dispose(); if (c.label) { c.label.material.map.dispose(); c.label.material.dispose(); } c.parts = []; }
        firstDrawn++;
      }
      for (let i = Math.max(firstDrawn, Math.floor(P.x) - 12); i < P.x + 14; i++) {
        const c = cols[i];
        if (!c) continue;
        if (c.box && c.box.bump > 0) { c.box.bump = Math.max(0, c.box.bump - dt * 5); c.box.g.position.y = c.box.y + 0.5 + Math.sin(c.box.bump * Math.PI) * 0.3; }
        if (c.dome) { c.bump = Math.max(0, c.bump - dt * 4); c.dome.scale.y = 0.3 * (1 - Math.sin(c.bump * Math.PI) * 0.5); }
      }
    }
    /** A small tune for each world, played note by note. Faster in a boss fight and while the magic button runs. */
    const TUNE = [0, -1, 2, -1, 4, -1, 2, -1, 3, -1, 2, -1, 1, -1, 0, -1, 0, -1, 2, -1, 4, -1, 5, -1, 4, -1, 2, -1, 3, 2, 1, -1];
    const BASS = [0, 0, 5, 7], MAJ = [0, 2, 4, 7, 9, 12, 14], MIN = [0, 3, 5, 7, 10, 12, 15], KEYS = [262, 294, 196, 330, 247, 185, 349, 220];
    function music(dt) {
      beatT -= dt;
      if (beatT > 0) return;
      const w = landNow < 0 ? 0 : landNow, hurry = swT > 0 || bosses.some(b => b.awake && !b.dead);
      beatT += (w === 4 ? 0.3 : 0.22) * (hurry ? 0.72 : 1);
      if (beatT < 0) beatT = 0;
      const minor = w === 2 || w === 5 || w === 7, sc = minor ? MIN : MAJ, key = KEYS[w];
      const n = TUNE[(beatN + (Math.floor(beatN / 32) % 2 ? 8 : 0)) % 32];
      if (n >= 0) Sfx.tone(key * Math.pow(2, sc[n] / 12), 0, 0.16, w === 2 || w === 7 ? 'sine' : 'triangle', 0.028);
      if (beatN % 4 === 0) Sfx.tone(key / 2 * Math.pow(2, BASS[Math.floor(beatN / 8) % 4] / 12), 0, 0.2, 'sine', 0.04);
      if (beatN % 2 === 1 && hurry) Sfx.tone(1800, 0, 0.02, 'square', 0.012);
      beatN++;
    }
    /** The character and the screen text. */
    function draw(dt, big) {
      P.sq += (0 - P.sq) * Math.min(1, dt * 9);
      P.phase += dt * (6 + Math.abs(P.vx) * 1.6);
      pal.position.set(P.x, P.y + (P.pet ? 0.62 : 0), P.z);
      petM.visible = (P.pet && !P.can) || !!stray;
      if (P.pet) { petM.position.set(P.x, P.y + Math.abs(Math.sin(P.phase)) * (P.ground ? 0.08 : 0), P.z); petM.rotation.y = P.face > 0 ? 0 : Math.PI; petM.scale.setScalar(1.25); }
      else if (stray) { petM.position.set(stray.x, stray.y, 0); petM.rotation.y = stray.vx > 0 ? 0 : Math.PI; petM.scale.setScalar(1.25); }
      pal.scale.set(P.size * (1 + P.sq * 0.5), P.size * (1 - P.sq * 0.6), P.size * (1 + P.sq * 0.5));
      const turn = P.face > 0 ? Math.PI / 2 : -Math.PI / 2;
      pal.rotation.set(0, pal.rotation.y + (turn - pal.rotation.y) * Math.min(1, dt * 16), P.fly > 0 ? -time * 14 % 6.283 : (P.flip > 0 ? -P.face * (0.55 - P.flip) / 0.55 * 6.283 : (P.wet && !P.ground ? -P.face * 0.5 : 0)));
      P.flip = Math.max(0, P.flip - dt);
      if (P.power === 'fire' && Math.random() < dt * 14) fx.burst({ x: P.x + (Math.random() - 0.5) * 0.6, y: P.y + 0.9, z: P.z }, 0xffb347, 1, 1);
      A.palMove(pal, P.phase, P.ground ? Math.min(1, Math.abs(P.vx) / 5) : 0.2);
      pal.visible = P.can ? false : (P.blink > 0 ? Math.floor(time * 14) % 2 === 0 : true);
      bubble.visible = P.shield; brolly.visible = P.glide;
      const fast = P.boost > 0 || (P.runT > 1 && P.ground);
      if (P.fly > 0 || P.pound) { fx.burst({ x: P.x, y: P.y + 0.4, z: P.z }, 0xffd84d, 1, 1.5); }
      else if ((ctx.look.trail || P.boost > 0) && (Math.abs(P.vx) > 2 || !P.ground)) { trailT -= dt; if (trailT <= 0) { trailT = 0.06; fx.puff({ x: P.x - P.face * 0.4, y: P.y, z: P.z }, ctx.look.trail || 'spark', 0); } }
      else if (fast) { trailT -= dt; if (trailT <= 0) { trailT = 0.12; fx.burst({ x: P.x - P.face * 0.3, y: P.y + 0.05, z: P.z }, 0xffffff, 1, 1); } }
      ctx.score(api.score());
      const L = P.level, have = (gotBig[L] || 0) | (mem.gems[L] || 0);
      let hud = '<span>';
      for (let i = 0; i < 3; i++) hud += '<i style="opacity:' + (i < P.hearts ? 1 : 0.22) + '">' + ctx.I.heart + '</i>';
      hud += '</span><span dir="rtl">עולם ' + (Math.floor(L / PER) % NW + 1) + ' · שלב ' + (L % PER + 1) + '</span><span class="dia">';
      for (let i = 0; i < 3; i++) hud += '<b style="opacity:' + ((have >> i) & 1 ? 1 : 0.25) + '">◆</b>';
      hud += '</span>';
      const boss = bosses.filter(b => b.awake && !b.dead)[0];
      if (boss) { hud += '<span class="boss">'; for (let i = 0; i < boss.max; i++) hud += '<b style="opacity:' + (i < boss.hp ? 1 : 0.2) + '">●</b>'; hud += '</span>'; }
      ctx.buffs(hud + (P.pet ? '<span>קפצון</span>' : '') + (P.power === 'fire' ? '<span>ניצוצות</span>' : '') + (swT > 0 ? '<span>קסם ' + Math.ceil(swT) + '</span>' : '') + (big ? '<span>ענק ' + Math.ceil(P.giant) + '</span>' : '') + (P.magnet > 0 ? '<span>מגנט ' + Math.ceil(P.magnet) + '</span>' : '') + (zone ? '<span>גשר הקשת</span>' : ''));
    }
    function view(dt) {
      shake = Math.max(0, shake - dt);
      const s = shake * 0.5;
      cam.x += (P.x + (zone ? 0 : 1.7 + (P.boost > 0 ? 1.5 : 0)) - cam.x) * Math.min(1, dt * 6);
      const dy = P.y - cam.y;
      let goal = cam.y;
      if (P.ground || P.climb || P.wet || P.dead) goal = P.dead ? cam.y : P.y; else if (dy > 3.2) goal = P.y - 3.2; else if (dy < -0.8) goal = P.y + 0.8;
      cam.y += (goal - cam.y) * Math.min(1, dt * (P.ground ? 4 : 10));
      const visH = 2 * dist * Math.tan(23 * Math.PI / 180), lift = Math.min(visH * 0.2, 5.5);
      // side view, and the view from behind on the rainbow bridge
      const sx = cam.x, sy = cam.y + lift + 0.6, sz = dist;
      const bx = P.x - 11 - dist * 0.25, by = P.y + 6.5, bz = P.z * 0.4;
      camera.position.set(sx + (bx - sx) * zk + (Math.random() - 0.5) * s, sy + (by - sy) * zk + (Math.random() - 0.5) * s, sz + (bz - sz) * zk);
      const lx = cam.x + (P.x + 9 - cam.x) * zk, ly = cam.y + lift + (P.y + 1 - cam.y - lift) * zk;
      camera.lookAt(lx, ly, P.z * 0.4 * zk);
      lights.sun.position.set(P.x + 5, P.y + 12, 7); lights.sun.target.position.set(P.x, P.y, 0);
      const span = 110;
      for (const hl of backs) {
        const base = cam.x * (1 - hl.k) + hl.off * 9;
        hl.m.position.x = cam.x + ((base - cam.x) % span + span * 1.5) % span - span / 2;
        hl.m.position.y = cam.y + hl.y - 2;
      }
      for (const hl of clouds) {
        const base = cam.x * (1 - hl.k) + hl.off * 9;
        hl.m.position.x = cam.x + ((base - cam.x) % span + span * 1.5) % span - span / 2;
        hl.m.position.y = cam.y + hl.y + 3;
      }
      sunDisc.position.set(cam.x - 4, cam.y + lift + 13, -40);
      // floating dust: petals, snow, bubbles, sparks
      const Wd = WORLDS[landNow < 0 ? 0 : landNow], a = Wd.amb;
      for (let i = 0; i < AMB; i++) {
        let x = ambPos[i * 3] + (a.vx + Math.sin(time + i) * 0.2) * dt, y = ambPos[i * 3 + 1] + a.vy * dt;
        if (x < -17) x += 34; else if (x > 17) x -= 34;
        if (y < -6) y += 22; else if (y > 16) y -= 22;
        ambPos[i * 3] = x; ambPos[i * 3 + 1] = y;
      }
      ambGeo.attributes.position.needsUpdate = true;
      amb.position.set(cam.x, cam.y, 0);
      const cc = cols[Math.floor(P.x)];
      seaK += ((cc && cc.water !== null ? 1 : 0) - seaK) * Math.min(1, dt * 3);
      sea.material.opacity = 0.2 * seaK * (1 - zk); sea.visible = seaK > 0.01;
      if (cc && cc.water !== null) sea.userData.top = cc.water;
      sea.position.set(cam.x, (sea.userData.top || 0) - 30, 2.4);
    }
    setLand(Math.floor(startLevel / PER) % NW);
    landNow = -1;
    pal.rotation.set(0, Math.PI / 2, 0);
    ctx.power(has.giant);
    return api;
  }

  /** The worlds that are open, for the sheet before the game. */
  function pick(player) {
    const mem = cleanMem(player.arcade.jump), lap = Math.floor(mem.lvl / (NW * PER)), cur = Math.floor(mem.lvl / PER) % NW, items = [];
    for (let w = 0; w < NW; w++) {
      const open = lap > 0 || w <= cur;
      let n = 0;
      for (let s = 0; s < PER; s++) n += bits(mem.gems[w * PER + s] || 0);
      items.push({ v: lap === 0 && w === cur ? mem.lvl : w * PER, name: WORLDS[w].name, sub: open ? '◆ ' + n + '/9' : 'נעול', open, color: WORLDS[w].ground[0] });
    }
    return { title: 'עולמות', items, cur: lap === 0 ? mem.lvl : 0 };
  }

  window.ArcadeGames = window.ArcadeGames || {};
  window.ArcadeGames.jump = {
    title: 'ארץ הקפיצות', desc: 'שמונה עולמות: רצים, קופצים, מטפסים, שוחים ומנצחים בוסים.', unit: 'נקודות', overTitle: 'אאוץ׳!',
    hint: 'חצים לזוז · צהוב לקפוץ · למטה באוויר: מכת רצפה', askHint: 'לנגוח בקופסה של המילה באנגלית', create, pick, worlds: WORLDS.length,
    pad: true, padDown: true, padAct: true, padExtra: has => (has('jump_giant') ? 'ענק' : ''),
  };
})();
