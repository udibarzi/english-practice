/**
 * arcade-jump.js — "Jump Land": a side-scrolling platform game.
 *
 * Run and jump through levels; each level ends at a rainbow finish gate and
 * the next one has a new look and is harder. Three hearts. Bump gift boxes
 * from below (stars, or a power: bubble shield, star magnet, heart), bounce
 * on enemies (bouncing on several without landing multiplies the points),
 * ride springs, moving clouds and speed arrows, run over clouds that crumble.
 *
 * Upgrades from the shop: a second jump in the air, a button that makes you a
 * giant for a few seconds, and gates to a 3D rainbow bridge where the camera
 * swings behind the character.
 *
 * The land is a row of columns: cols[i] = ground height, floating tiles, one
 * box; collisions with those are on the grid. Moving clouds are separate
 * one-way platforms (`rides`): you land on them only from above.
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const LANDS = [
    { ground: '#d98f52', top: '#4fc97c', sky: ['#3fb0ff', '#aee3ff', '#eafff2'], hill: '#86dfa6', deco: ['#ff6b5e', '#ffd84d', '#ff8fc7'] },
    { ground: '#ff8fba', top: '#fff1cf', sky: ['#ff7fae', '#ffc09a', '#fff0c9'], hill: '#ffb5d3', deco: ['#b98cff', '#7cc8ff', '#ffffff'] },
    { ground: '#7fbdf0', top: '#ffffff', sky: ['#2f62cf', '#8fc8ff', '#e8f7ff'], hill: '#bfe0ff', deco: ['#5ce1ff', '#ffffff', '#b98cff'] },
    { ground: '#7d62cf', top: '#3fd4ba', sky: ['#17104a', '#52349f', '#dd68aa'], hill: '#6247b8', deco: ['#ffe45c', '#ff5cc8', '#5ce1ff'] },
  ];

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx;
    const mat = A.mat, mesh = A.mesh, Sfx = window.Sfx;
    const C = c => new T.Color(c);
    const has = { dbl: ctx.has('jump_double'), giant: ctx.has('jump_giant'), zone: ctx.has('jump_zone') };

    const sky = A.sky(scene);
    const lights = A.stdLights(scene, { hemi: 0.62, dir: 0.75 });
    const sc = lights.sun.shadow.camera;
    sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -10; sc.updateProjectionMatrix();
    let landNow = -1;
    const hills = [], hillMat = mat('#8fe3b0', { roughness: 1, fog: false });
    function setLand(i) {
      if (i === landNow) return;
      landNow = i;
      const L = LANDS[i % LANDS.length];
      sky.set(C(L.sky[0]), C(L.sky[1]), C(L.sky[2]));
      hillMat.color.set(L.hill);
    }
    const gBall = new T.SphereGeometry(1, 20, 14);
    for (let i = 0; i < 9; i++) {
      const m = mesh(gBall, hillMat, 0, 0, -16 - (i % 3) * 7, scene, false);
      m.scale.set(7 + (i % 4) * 2.5, 4 + (i % 3) * 2.2, 3);
      hills.push({ m, off: i * 11 + rnd() * 5, k: 0.45 + (i % 3) * 0.15, y: -1 + (i % 2) });
    }
    const cloudMat = mat('#ffffff', { roughness: 1, flatShading: true, fog: false }), gCloud = new T.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 8; i++) {
      const g = new T.Group();
      for (let j = 0; j < 3; j++) mesh(gCloud, cloudMat, (j - 1) * 1.5, (j % 2) * 0.5, 0, g, false).scale.setScalar(1.1 + ((i + j) % 3) * 0.4);
      g.position.z = -10 - (i % 3) * 5;
      scene.add(g);
      hills.push({ m: g, off: i * 13 + 4, k: 0.3 + (i % 3) * 0.12, y: 10 + (i * 2.7) % 9, cloud: true });
    }
    const sunDisc = mesh(new T.CircleGeometry(3, 36), new T.MeshBasicMaterial({ color: '#fff2a8', fog: false }), 0, 0, -40, scene, false);

    // ----- shared shapes -----
    const gBox = new T.BoxGeometry(1, 1, 1);
    const mats = LANDS.map(L => ({ ground: mat(L.ground, { roughness: 0.9 }), top: mat(L.top, { roughness: 0.8 }), deco: L.deco.map(c => mat(c, { flatShading: true })) }));
    const mPlat = mat('#ffffff', { roughness: 0.6 }), mGift = mat('#ffd84d', { roughness: 0.4 }), mRibbon = mat('#ff5c9d'), mUsed = mat('#cfc4b0');
    const mInk = mat('#17141f'), mWhite = mat('#ffffff', { roughness: 0.3 }), mLeaf = mat('#3fae5a', { flatShading: true }), mTrunk = mat('#a8703f');
    const mFoe = { slime: mat('#19c8b9', { roughness: 0.35 }), spike: mat('#ff6b5e'), jumper: mat('#ff9d3c', { roughness: 0.35 }), bat: mat('#8a5cf0', { roughness: 0.4 }) };
    const mSpring = mat('#ff5c9d'), mCoil = mat('#d9d9e6', { metalness: 0.6, roughness: 0.3 }), mArrow = mat('#ffe45c', { emissive: C('#ffb300'), emissiveIntensity: 0.8 });
    const mRide = mat('#ffffff', { roughness: 0.5 }), mRideEdge = mat('#7cc8ff'), mCrumb = mat('#ffe1ef', { roughness: 0.8 });
    const gSlime = new T.SphereGeometry(0.46, 18, 12, 0, 6.2832, 0, 1.5708), gRound = new T.SphereGeometry(0.4, 16, 12), gEye = new T.SphereGeometry(0.1, 10, 8), gPupil = new T.SphereGeometry(0.05, 8, 6), gCone = new T.ConeGeometry(0.13, 0.3, 6);
    const gWing = new T.ConeGeometry(0.32, 0.6, 3);
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.32, a = i * Math.PI / 5 + Math.PI / 2; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const gStar = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); gStar.center();
    const mStar = mat('#ffd84d', { emissive: C('#ffb300'), emissiveIntensity: 0.7, roughness: 0.3 });
    const gGem = new T.OctahedronGeometry(0.34), mGem = mat('#5ce1ff', { emissive: C('#1fb6e0'), emissiveIntensity: 0.9, flatShading: true });
    const gHeart = (function () { const s = new T.Shape(); s.moveTo(0, -0.3); s.bezierCurveTo(-0.5, 0.05, -0.25, 0.42, 0, 0.16); s.bezierCurveTo(0.25, 0.42, 0.5, 0.05, 0, -0.3); const g = new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); g.center(); return g; })();
    const mHeart = mat('#ff4d6d', { emissive: C('#c2183a'), emissiveIntensity: 0.6 });
    const mBubble = new T.MeshStandardMaterial({ color: '#7cf0ff', transparent: true, opacity: 0.4, roughness: 0.1, emissive: C('#2ab8d8'), emissiveIntensity: 0.5, depthWrite: false });

    // ----- the land -----
    const cols = [];          // index → {h, plats, box, parts, zone}
    const enemies = [], stars = [], springs = [], portals = [], pops = [], rides = [], items = [], pads = [], flags = [];
    let made = 0, hcur = 3, sinceGate = 6, sincePortal = 4, firstDrawn = 0, genLevel = 0, levelEnd = 130, powersGiven = 0;
    function addCol(h, o) {
      const i = made++, land = genLevel % LANDS.length, opt = o || {};
      const c = { i, h, plats: opt.plats || [], box: null, parts: [], zone: !!opt.zone };
      const depth = c.zone ? 6.4 : 3;
      if (h > 0) {
        let gm = mats[land].ground, tm = mats[land].top;
        if (c.zone) { const col = new T.Color().setHSL((i * 0.03) % 1, 0.85, 0.66); gm = tm = mat(col, { emissive: col, emissiveIntensity: 0.25 }); c.own = gm; }
        const g = mesh(gBox, gm, i + 0.5, h / 2 - 3, 0, scene, false); g.scale.set(1, h + 6, depth); g.receiveShadow = true;
        const t = mesh(gBox, tm, i + 0.5, h - 0.1, 0, scene, false); t.scale.set(1.02, 0.22, depth + 0.06); t.receiveShadow = true;
        c.parts.push(g, t);
        // flowers, bushes and trees behind the path
        if (!c.zone && !opt.bare && rnd() < 0.2) {
          const d = new T.Group(), k = rnd(), dm = mats[land].deco;
          if (k < 0.4) { mesh(gBox, mLeaf, 0, 0.22, 0, d, false).scale.set(0.06, 0.44, 0.06); mesh(gBall, dm[i % 3], 0, 0.5, 0, d, false).scale.setScalar(0.16); }
          else if (k < 0.75) { mesh(gBall, mLeaf, 0, 0.2, 0, d, false).scale.set(0.5, 0.34, 0.4); mesh(gBall, mLeaf, 0.35, 0.14, 0.05, d, false).scale.set(0.32, 0.24, 0.3); }
          else { mesh(gBox, mTrunk, 0, 0.5, 0, d, false).scale.set(0.16, 1, 0.16); mesh(gCloud, dm[(i + 1) % 3], 0, 1.3, 0, d, false).scale.setScalar(0.62); }
          d.position.set(i + 0.5, h, -1.05);
          scene.add(d); c.parts.push(d);
        }
      }
      for (const y of c.plats) { const m = mesh(gBox, mPlat, i + 0.5, y + 0.72, 0, scene); m.scale.set(1, 0.56, 2.2); m.receiveShadow = true; c.parts.push(m); }
      if (opt.box) {
        const g = new T.Group();
        const b = mesh(gBox, mGift, 0, 0, 0, g); b.scale.set(0.94, 0.94, 1.6);
        mesh(gBox, mRibbon, 0, 0, 0, g, false).scale.set(0.2, 0.97, 1.63);
        mesh(gBox, mRibbon, 0, 0, 0, g, false).scale.set(0.97, 0.2, 1.63);
        g.position.set(i + 0.5, opt.box + 0.5, 0);
        scene.add(g);
        c.box = { y: opt.box, used: false, g, body: b, bump: 0, gate: opt.gate || null, power: opt.power || '' };
        c.parts.push(g);
      }
      cols[i] = c;
      return c;
    }
    function star(x, y) { const m = mesh(gStar, mStar, x, y, 0, scene, false); stars.push({ x, y, m, z: 0 }); }
    function enemy(x, y, kind, lo, hi) {
      const g = new T.Group();
      if (kind === 'bat') {
        mesh(gRound, mFoe.bat, 0, 0.4, 0, g);
        const wl = mesh(gWing, mFoe.bat, 0, 0.45, 0.5, g, false), wr = mesh(gWing, mFoe.bat, 0, 0.45, -0.5, g, false);
        wl.rotation.x = Math.PI / 2; wr.rotation.x = -Math.PI / 2;
        g.userData.wings = [wl, wr];
        for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.3, 0.48, sx * 0.15, g, false); mesh(gPupil, mInk, 0.38, 0.48, sx * 0.15, g, false); }
      } else {
        mesh(gSlime, mFoe[kind], 0, 0, 0, g).scale.set(1, 0.95, 1);
        for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.2, 0.26, sx * 0.17, g, false); mesh(gPupil, mInk, 0.28, 0.26, sx * 0.17, g, false); }
        if (kind === 'spike') for (let k = -1; k <= 1; k++) mesh(gCone, mInk, k * 0.22, 0.5 - Math.abs(k) * 0.06, 0, g, false);
      }
      g.position.set(x, y, 0);
      scene.add(g);
      enemies.push({ x, y, base: y, kind, g, vx: -(kind === 'bat' ? 2 : 1.4) - rnd() * 0.8, lo, hi, alive: true, t: rnd() * 6 });
    }
    /** A cloud to stand on. ax: how far it travels sideways; crumble: falls after you step on it. */
    function ride(x, y, w, ax, crumble) {
      const g = new T.Group();
      const top = mesh(gBox, crumble ? mCrumb : mRide, 0, -0.2, 0, g); top.scale.set(w, 0.4, 2.2); top.receiveShadow = true;
      if (!crumble) mesh(gBox, mRideEdge, 0, -0.44, 0, g, false).scale.set(w * 0.92, 0.12, 2.0);
      g.position.set(x, y, 0);
      scene.add(g);
      rides.push({ x, y, x0: x, y0: y, w, ax: ax || 0, t: rnd() * 6, g, crumble: !!crumble, fall: -1, vy: 0, dx: 0 });
    }
    function flat(n, o) { const from = made; for (let k = 0; k < n; k++) addCol(hcur, o); return from; }
    function foeKind(d) { const r = rnd(); return r < d * 0.3 ? 'spike' : (r < d * 0.3 + 0.25 && d > 0.15 ? 'jumper' : 'slime'); }
    function boxPower() { powersGiven++; if (powersGiven === 1) return 'shield'; const r = rnd(); return r < 0.3 ? ['shield', 'magnet', 'heart'][Math.floor(rnd() * 3)] : ''; }
    function finish() {
      const a = flat(9, { bare: true });
      const g = new T.Group();
      ['#ff6b5e', '#ffd84d', '#46d9a0', '#7cc8ff', '#b98cff'].forEach((c, j) => { mesh(new T.TorusGeometry(2.6 - j * 0.2, 0.12, 8, 32, Math.PI), mat(c, { emissive: C(c), emissiveIntensity: 0.5 }), 0, 0, 0, g, false); });
      g.position.set(a + 5, hcur, 0);
      scene.add(g);
      flags.push({ x: a + 5, g, done: false, level: genLevel });
      for (let k = 0; k < 5; k++) star(a + 3 + k, hcur + 1.3 + Math.sin(k / 4 * Math.PI) * 1.2);
      genLevel++;
      levelEnd = made + 140 + genLevel * 15;
    }
    function chunk() {
      if (made >= levelEnd) { finish(); return; }
      const d = Math.min(1, genLevel * 0.2 + 0.1);
      sinceGate++; sincePortal++;
      if (has.zone && sincePortal > 12) {
        sincePortal = 0;
        const a = flat(5, { bare: true });
        const ring = new T.Group();
        ['#ff6b5e', '#ffd84d', '#46d9a0', '#7cc8ff', '#b98cff'].forEach((c, j) => { const t = mesh(new T.TorusGeometry(1.5 - j * 0.14, 0.09, 8, 32), mat(c, { emissive: C(c), emissiveIntensity: 0.6 }), 0, 0, 0, ring, false); t.rotation.y = Math.PI / 2; });
        ring.position.set(a + 3.5, hcur + 1.55, 0);
        scene.add(ring);
        const from = flat(4, { bare: true }), len = 96;
        for (let k = 0; k < len; k++) addCol(hcur, { zone: true });
        portals.push({ x: a + 3.5, y: hcur, g: ring, from: from + 4, to: from + 4 + len, used: false });
        flat(4);
        levelEnd += 110;
        return;
      }
      if (sinceGate > 16) {
        const q = ctx.gate();
        sinceGate = 0;
        if (q) {
          flat(3);
          for (let k = 0; k < 3; k++) {
            const c = addCol(hcur, { box: hcur + 3, gate: { q, k }, bare: true });
            const lab = A.label(q.options[k]);
            lab.position.set(c.i + 0.5, hcur + 5.2 + (k % 2) * 1.1, 0.9); lab.scale.set(3.3, 1.03, 1);
            scene.add(lab); c.parts.push(lab); c.label = lab;
            addCol(hcur); addCol(hcur);
          }
          flat(2);
          q.endX = made - 2;
          return;
        }
      }
      const r = rnd();
      if (r < 0.14) {                                   // a walk with someone in the way
        const a = flat(6 + Math.floor(rnd() * 4));
        enemy(a + 4.5, hcur, foeKind(d), a + 0.6, made - 0.6);
        if (d > 0.4 && rnd() < 0.5) enemy(a + 2.5, hcur, 'slime', a + 0.6, made - 0.6);
        for (let k = 1; k < 4; k++) star(a + k + 0.5, hcur + 1.2);
      } else if (r < 0.28) {                            // a gap
        const w = 2 + (rnd() < 0.5 ? 1 : 0) + (d > 0.5 && rnd() < 0.4 ? 1 : 0);
        const a = made;
        for (let k = 0; k < w; k++) addCol(0);
        for (let k = 0; k < w; k++) star(a + k + 0.5, hcur + 2.3 + Math.sin((k + 0.5) / w * Math.PI) * 1.1);
        flat(3);
      } else if (r < 0.38) {                            // stairs up and down with stars on top
        const n = 2 + Math.floor(rnd() * 2), base = hcur;
        for (let k = 1; k <= n; k++) { hcur = base + k; flat(2); }
        const a = made - 2;
        star(a + 0.5, hcur + 1.3); star(a + 1.5, hcur + 1.3);
        for (let k = n - 1; k >= 0; k--) { hcur = base + k; flat(2); }
        if (rnd() < 0.5) hcur = Math.max(2, Math.min(5, base + (rnd() < 0.5 ? 1 : -1)));
        flat(2);
      } else if (r < 0.5) {                             // two floors of clouds
        const a = made;
        for (let k = 0; k < 10; k++) addCol(hcur, { plats: k >= 2 && k <= 4 ? [hcur + 1] : (k >= 6 && k <= 8 ? [hcur + 3] : []) });
        for (let k = 2; k <= 4; k++) star(a + k + 0.5, hcur + 3.2);
        for (let k = 6; k <= 8; k++) { const m = mesh(gGem, mGem, a + k + 0.5, hcur + 5.3, 0, scene, false); stars.push({ x: a + k + 0.5, y: hcur + 5.3, m, z: 0, gem: true }); }
        enemy(a + 6.5, hcur, foeKind(d), a + 0.6, a + 9.4);
      } else if (r < 0.62) {                            // gift boxes
        const a = made, n = 1 + Math.floor(rnd() * 3), pw = Math.floor(rnd() * n);
        for (let k = 0; k < 7; k++) addCol(hcur, k >= 2 && k < 2 + n ? { box: hcur + 3, power: k - 2 === pw ? boxPower() : '' } : null);
        if (rnd() < 0.4 + d * 0.4) enemy(a + 5.5, hcur, foeKind(d), a + 0.6, a + 6.4);
      } else if (r < 0.71) {                            // a spring and a high wall
        const a = flat(3);
        const sg = new T.Group();
        mesh(new T.CylinderGeometry(0.2, 0.3, 0.3, 10), mCoil, 0, 0.15, 0, sg, false);
        mesh(gBox, mSpring, 0, 0.36, 0, sg).scale.set(0.9, 0.16, 1.2);
        sg.position.set(a + 2.5, hcur, 0);
        scene.add(sg);
        springs.push({ x: a + 2.5, y: hcur, g: sg, t: 0 });
        const up = hcur + 4, old = hcur;
        hcur = up;
        const b = flat(5);
        for (let k = 0; k < 4; k++) star(b + k + 0.5, up + 1.3);
        star(a + 2.5, old + 3); star(a + 2.5, old + 4.5);
        hcur = Math.max(2, up - 2); flat(2);
        hcur = Math.max(2, hcur - 1); flat(3);
      } else if (r < 0.8) {                             // a bridge of clouds that crumble: do not stop
        const w = 5 + Math.floor(rnd() * 3), a = made;
        for (let k = 0; k < w; k++) { addCol(0); ride(a + k + 0.5, hcur, 1, 0, true); if (k % 2 === 0) star(a + k + 0.5, hcur + 1.2); }
        flat(3);
      } else if (r < 0.88) {                            // a cloud that travels over a wide gap
        const w = 6 + (d > 0.5 ? 1 : 0), a = made;
        for (let k = 0; k < w; k++) addCol(0);
        ride(a + w / 2, hcur, 2.6, w / 2 - 1.5, false);
        for (let k = 1; k < w; k += 2) star(a + k + 0.5, hcur + 1.4);
        flat(3);
      } else if (r < 0.94) {                            // bats in a row: bounce from one to the next
        const a = flat(9), n = 2 + (d > 0.4 ? 1 : 0);
        for (let k = 0; k < n; k++) { enemy(a + 2.5 + k * 2.4, hcur + 1.6 + k * 0.5, 'bat', a + 1.8 + k * 2.4, a + 3.2 + k * 2.4); star(a + 2.5 + k * 2.4, hcur + 4.2 + k * 0.5); }
      } else {                                          // speed arrows and a line of stars
        const a = flat(12, { bare: true });
        const g = new T.Group();
        for (let k = 0; k < 3; k++) { const ar = mesh(new T.ConeGeometry(0.28, 0.5, 3), mArrow, k * 0.5 - 0.5, 0.05, 0, g, false); ar.rotation.z = -Math.PI / 2; ar.rotation.x = Math.PI / 2; ar.scale.z = 0.3; }
        g.position.set(a + 1.5, hcur + 0.04, 0.6);
        scene.add(g);
        pads.push({ x: a + 1.5, y: hcur, g });
        for (let k = 3; k < 12; k++) star(a + k + 0.5, hcur + 1.1);
        const b = made;
        for (let k = 0; k < 4; k++) addCol(0);
        for (let k = 0; k < 4; k++) star(b + k + 0.5, hcur + 2.6);
        flat(3);
      }
    }
    flat(11, { bare: true });
    star(6.5, 4.2); star(7.5, 4.2); star(8.5, 4.2);

    // ----- the player -----
    const P = { x: 2.5, y: 3, vx: 0, vy: 0, ground: false, face: 1, air: 0, coyote: 0, giant: 0, charge: 1, dead: false, z: 0, lane: 0, phase: 0, size: 1, safe: { x: 2.5, y: 3 }, blink: 0, best: 2.5,
      hearts: 3, shield: false, magnet: 0, boost: 0, chain: 0, sq: 0, on: null, runT: 0, level: 0 };
    const keys = { left: false, right: false, jump: false };
    let wantJump = 0, starsN = 0, points = 0, time = 0, shake = 0, zone = null, zk = 0, asked = null, trailT = 0, dist = 14, freeze = 0;
    const cam = { x: 2.5, y: 5 };
    pal.position.set(P.x, P.y, 0);
    const bubble = mesh(new T.SphereGeometry(0.95, 20, 16), mBubble, 0, 0.7, 0, pal, false);
    bubble.visible = false;

    const solid = (tx, ty) => {
      if (tx < 0) return true;
      const c = cols[tx];
      if (!c) return false;
      if (c.h > 0 && ty < c.h) return true;   // h = 0 is a pit: nothing to stand on, however deep
      if (c.box && c.box.y === ty && !c.box.broken) return true;
      return c.plats.indexOf(ty) >= 0;
    };
    function hitBox(c) {
      const b = c.box;
      if (P.giant > 0 && !b.gate) {
        b.broken = true; scene.remove(b.g);
        fx.burst({ x: c.i + 0.5, y: b.y + 0.5, z: 0 }, 0xffd84d, 14, 5);
        if (!b.used) { starsN += 3; charge(3); if (b.power) item(c.i + 0.5, b.y + 0.6, b.power); }
        Sfx.hit();
        return;
      }
      b.bump = 1;
      if (b.used) { Sfx.tap(); return; }
      b.used = true; b.body.material = mUsed;
      if (b.gate) {
        const q = b.gate.q, ok = b.gate.k === q.correct;
        for (let k = c.i - 6; k <= c.i + 6; k++) { const o = cols[k]; if (o && o.box && o.box.gate && o.box.gate.q === q) { o.box.used = true; o.box.body.material = mUsed; if (o.label && k !== c.i) scene.remove(o.label); } }
        if (ok) { points += 40; fx.burst({ x: c.i + 0.5, y: b.y + 1.2, z: 0 }, 0x46d9a0, 24, 6); }
        ctx.gateDone(q, ok);
        asked = null;
        return;
      }
      if (b.power) { item(c.i + 0.5, b.y + 1.6, b.power); Sfx.power(); return; }
      starsN += 3; charge(3);
      Sfx.coin();
      pops.push({ m: mesh(gStar, mStar, c.i + 0.5, b.y + 1.1, 0, scene, false), t: 0 });
    }
    function item(x, y, kind) {
      let m;
      if (kind === 'heart') m = mesh(gHeart, mHeart, x, y, 0, scene, false);
      else if (kind === 'shield') m = mesh(new T.SphereGeometry(0.36, 16, 12), mBubble, x, y, 0, scene, false);
      else { m = new T.Group(); const u = mesh(new T.TorusGeometry(0.28, 0.1, 8, 16, Math.PI), mat('#ff4d6d'), 0, 0, 0, m, false); u.rotation.z = Math.PI; m.position.set(x, y, 0); scene.add(m); }
      items.push({ x, y, kind, m, t: 0 });
    }
    function charge(n) { if (has.giant && P.giant <= 0) { P.charge = Math.min(1, P.charge + n / 14); ctx.power(P.charge >= 1); } }
    function die() {
      if (P.dead) return;
      P.dead = true; P.vy = 11; shake = 0.4;
      Sfx.lose();
      ctx.over();
    }
    /** A hit by an enemy, or a fall into a pit. */
    function hurt(pit) {
      if (P.dead) return;
      if (!pit) {
        if (P.blink > 0 || P.giant > 0) return;
        if (P.shield) { P.shield = false; P.blink = 1; P.vy = 8; Sfx.hit(); fx.burst({ x: P.x, y: P.y + 0.6, z: P.z }, 0x7cf0ff, 16, 5); return; }
      }
      P.hearts--; P.chain = 0; shake = 0.35;
      Sfx.wrong(); Sfx.buzz(100);
      fx.burst({ x: P.x, y: Math.max(P.y, 0) + 0.5, z: P.z }, 0xff6b5e, 16, 5);
      if (P.hearts <= 0) { die(); return; }
      P.blink = 1.8;
      if (pit) { P.x = P.safe.x; P.y = P.safe.y + 0.2; P.vx = 0; P.vy = 0; P.on = null; }
      else { P.vy = 9; P.vx = -P.face * 5; }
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
    function stomped(e, big) {
      e.alive = false; scene.remove(e.g);
      P.chain++;
      const pts = big ? 10 : Math.min(80, 10 * Math.pow(2, P.chain - 1));
      points += pts;
      fx.burst({ x: e.x, y: e.y + 0.3, z: 0 }, e.kind === 'spike' ? 0xff6b5e : (e.kind === 'bat' ? 0x8a5cf0 : 0x19c8b9), 14, 5);
      Sfx.tone(440 * Math.pow(1.26, Math.min(6, P.chain)), 0, 0.12, 'square', 0.07); Sfx.tone(660 * Math.pow(1.26, Math.min(6, P.chain)), 0.06, 0.16, 'triangle', 0.09);
      if (P.chain >= 2 && !big) ctx.toast('רצף ×' + P.chain, 'gold', '+' + pts);
      shake = Math.max(shake, 0.12); freeze = 0.05;
      charge(2);
    }

    const api = {
      sun: lights.sun, resize,
      score() { return Math.floor(P.best - 2.5) + starsN * 5 + points; },
      key(k, down) {
        if (k === 'power') { if (down && has.giant && P.charge >= 1 && !P.dead) { P.giant = 8; P.charge = 0; ctx.power(false); Sfx.power(); ctx.toast('ענק!', 'gold'); } return; }
        if (zone && down && (k === 'left' || k === 'right')) { P.lane = Math.max(-1, Math.min(1, P.lane + (k === 'right' ? 1 : -1))); Sfx.tap(); }
        if (k === 'jump' && down) wantJump = 0.14;
        keys[k] = down;
      },
      swipe() { /* keyboard arrows arrive through key() */ },
      revive() {
        P.dead = false; P.hearts = 2; P.x = P.safe.x; P.y = P.safe.y; P.vx = 0; P.vy = 0; P.blink = 2.2; P.on = null; P.z = zone ? P.z : 0;
        for (const e of enemies) if (Math.abs(e.x - P.x) < 7 && e.alive) { e.alive = false; scene.remove(e.g); }
        pal.rotation.set(0, Math.PI / 2, 0);
        keys.left = keys.right = keys.jump = false;
      },
      /** What is around the player, for the tests. */
      peek() {
        const x = Math.floor(P.x), hs = [];
        for (let i = x - 2; i <= x + 8; i++) { const c = cols[i]; hs.push(c ? c.h + (c.plats.length ? 'p' + c.plats.join('/') : '') + (c.box ? 'b' + c.box.y : '') : '-'); }
        return { hearts: P.hearts, x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, vx: Math.round(P.vx * 10) / 10, ground: P.ground, on: !!P.on, giant: P.giant > 0, keys: JSON.stringify(keys), cols: hs.join(' '),
          rides: rides.filter(r => Math.abs(r.x - P.x) < 9).map(r => Math.round(r.x * 10) / 10 + '@' + r.y + (r.crumble ? 'c' : 'm') + (r.fall >= 0 ? 'F' : '')).join(' '),
          springs: springs.filter(r => Math.abs(r.x - P.x) < 6).map(r => r.x + '@' + r.y).join(' '), zone: !!zone };
      },
      /** Plays by itself (used by the browser test). */
      bot() {
        const feet = P.y, held = x => {
          const c = cols[Math.floor(x)];
          if (c && c.h > 0 && c.h <= feet + 2.2) return c.h;
          for (const r of rides) if (r.fall < 0 && Math.abs(x - r.x) < r.w / 2 && r.y <= feet + 1.5 && r.y > feet - 3) return r.y;
          return 0;
        };
        keys.left = false; keys.right = true;
        const wall = cols[Math.floor(P.x + 0.9)], spring = springs.some(s => s.x > P.x - 0.4 && s.x - P.x < 3.2);
        const step = wall && wall.h > feet + 0.1 && wall.h <= feet + 2.4;
        const foe = enemies.some(e => e.alive && e.x > P.x && e.x - P.x < 2.3 && e.y < feet + 1.4 && e.y > feet - 1);
        const edge = !held(P.x + 0.45);
        let go = false;
        if (P.ground) {
          if (edge) { const far = P.vx > 4.5 ? 4.7 : 3.3; for (let k = 1.4; k <= far; k += 0.4) if (held(P.x + k)) go = true; if (!go) { keys.right = !!P.on && P.x < P.on.x + P.on.w / 2 - 0.45; if (!P.on && (held(P.x + 4.2) || held(P.x + 4.9))) api.back = 0.6; } }
          if (api.back > 0) { api.back -= 1 / 30; keys.right = false; keys.left = true; go = false; }
          if (step || foe) go = true;
          if (spring && !edge) go = false;
          if (go) { wantJump = 0.14; keys.jump = true; }
        } else keys.jump = P.vy > 0 || !held(P.x + 0.4);
        if (zone) { const g = stars.filter(s => s.gem && s.x > P.x && s.x - P.x < 5)[0]; if (g) P.lane = Math.round(g.z / 1.9); }
        if (has.giant && P.charge >= 1) api.key('power', true);
      },
      update(dt0) {
        let dt = dt0;
        if (freeze > 0) { freeze -= dt0; dt = dt0 * 0.15; }
        time += dt;
        while (made < P.x + 40) chunk();
        setLand(P.level);
        const big = P.giant > 0;
        P.size += ((big ? 2.1 : 1) - P.size) * Math.min(1, dt * 8);
        const w = 0.7 * P.size, h = 0.95 * P.size;
        if (P.dead) {
          P.vy -= 34 * dt; P.y += P.vy * dt;
          pal.position.set(P.x, P.y, P.z); pal.rotation.z += dt * 8;
          view(dt);
          return;
        }
        P.giant = Math.max(0, P.giant - dt); P.blink = Math.max(0, P.blink - dt); P.magnet = Math.max(0, P.magnet - dt); P.boost = Math.max(0, P.boost - dt);
        // moving clouds first, so the player can be carried
        for (let i = rides.length - 1; i >= 0; i--) {
          const r = rides[i];
          r.t += dt;
          const nx = r.x0 + Math.sin(r.t * 0.9) * r.ax;
          r.dx = nx - r.x; r.x = nx;
          if (r.fall >= 0) {
            r.fall += dt;
            if (r.fall > 0.32) { r.vy -= 30 * dt; r.y += r.vy * dt; } else r.g.position.x = r.x + Math.sin(r.fall * 80) * 0.04;
          }
          r.g.position.y = r.y; if (r.fall < 0 || r.fall > 0.32) r.g.position.x = r.x;
          if (r.y < -8 || r.x < P.x - 30) { scene.remove(r.g); if (P.on === r) P.on = null; rides.splice(i, 1); }
        }
        if (P.on) { P.x += P.on.dx; }
        // run
        let want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (zone) want = 1;
        P.runT = want && want === P.face && P.ground ? P.runT + dt : (want ? P.runT : 0);
        const top = zone ? 11 : (P.boost > 0 ? 12.5 : (big ? 7.8 : (P.runT > 1 ? 7.6 : 6.6)));
        if (P.boost > 0 && !zone) want = want || P.face;
        P.vx += (want * top - P.vx) * Math.min(1, dt * (P.ground ? 14 : 10));
        if (want) P.face = want;
        // jump
        wantJump = Math.max(0, wantJump - dt);
        P.coyote = P.ground ? 0.1 : Math.max(0, P.coyote - dt);
        if (wantJump > 0) {
          if (P.coyote > 0) { P.vy = big ? 17.5 : 15.4; P.coyote = 0; wantJump = 0; P.air = has.dbl ? 1 : 0; P.on = null; P.sq = -0.25; Sfx.tone(330, 0, 0.14, 'sine', 0.08, 660); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 3, 1.5); }
          else if (P.air > 0) { P.vy = 13.6; P.air--; wantJump = 0; P.sq = -0.25; Sfx.tone(440, 0, 0.14, 'sine', 0.08, 880); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 7, 2.5); }
        }
        if (!keys.jump && P.vy > 5.5) P.vy = 5.5;
        P.vy = Math.max(-26, P.vy - 43 * dt);
        // move on x, then on y, and push out of solid tiles
        P.x += P.vx * dt;
        if (P.x < cam.x - 9) P.x = cam.x - 9;
        const y0 = Math.floor(P.y + 0.05), y1 = Math.floor(P.y + h - 0.05);
        const side = P.vx > 0 ? 1 : -1, edge = Math.floor(P.x + side * w / 2);
        for (let ty = y0; ty <= y1; ty++) {
          if (!solid(edge, ty)) continue;
          const c = cols[edge];
          if (big && c && c.box && c.box.y === ty && !c.box.gate) { hitBox(c); continue; }
          P.x = side > 0 ? edge - w / 2 - 0.001 : edge + 1 + w / 2 + 0.001; P.vx = 0;
          break;
        }
        const wasY = P.y, wasGround = P.ground;
        P.y += P.vy * dt;
        P.ground = false;
        let on = null;
        const x0 = Math.floor(P.x - w / 2 + 0.04), x1 = Math.floor(P.x + w / 2 - 0.04);
        if (P.vy <= 0) {
          const ty = Math.floor(P.y);
          for (let tx = x0; tx <= x1; tx++) {
            if (solid(tx, ty) && wasY >= ty + 1 - 0.02) {
              P.y = ty + 1; P.ground = true;
              const c = cols[tx];
              if (c && ty < c.h && Math.abs(P.x - (tx + 0.5)) < 0.5) P.safe = { x: tx + 0.5, y: ty + 1 };
              break;
            }
          }
          if (!P.ground) {
            for (const r of rides) {
              if (r.fall > 0.32) continue;
              if (Math.abs(P.x - r.x) < r.w / 2 + w / 2 - 0.1 && wasY >= r.y - 0.3 && P.y <= r.y) { P.y = r.y; P.ground = true; on = r; if (r.crumble && r.fall < 0) { r.fall = 0; Sfx.tone(200, 0, 0.1, 'triangle', 0.04); } break; }
            }
          }
          if (P.ground) {
            if (P.vy < -9 && !wasGround) { fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 6, 2.2); P.sq = 0.3; }
            P.vy = 0; P.chain = 0;
          }
        } else {
          const ty = Math.floor(P.y + h);
          for (let tx = x0; tx <= x1; tx++) {
            if (!solid(tx, ty)) continue;
            const c = cols[tx];
            if (c && c.box && c.box.y === ty) { hitBox(c); if (c.box.broken) continue; }
            P.y = ty - h - 0.001; P.vy = 0;
            break;
          }
        }
        P.on = on;
        if (P.y < -4) { hurt(true); if (P.dead) { view(dt); return; } }
        P.best = Math.max(P.best, P.x);
        // springs, speed arrows, stars, items
        for (const s of springs) {
          s.t = Math.max(0, s.t - dt * 3);
          s.g.scale.y = 1 + s.t * 0.9;
          if (P.ground && Math.abs(P.x - s.x) < 0.62 && Math.abs(P.y - s.y) < 0.1) { P.vy = 22.5; P.ground = false; P.air = has.dbl ? 1 : 0; s.t = 1; Sfx.tone(260, 0, 0.25, 'triangle', 0.1, 1040); }
        }
        for (const p of pads) {
          if (P.ground && Math.abs(P.x - p.x) < 0.9 && Math.abs(P.y - p.y) < 0.1 && P.boost <= 0) { P.boost = 1.9; P.face = 1; Sfx.tone(300, 0, 0.3, 'sawtooth', 0.06, 1200); ctx.toast('טורבו!', 'gold'); }
          p.g.position.x = p.x + Math.sin(time * 8) * 0.08;
        }
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i];
          if (P.magnet > 0 && !s.gem && Math.abs(s.x - P.x) < 4.5 && Math.abs(s.y - P.y) < 4.5) { s.x += (P.x - s.x) * Math.min(1, dt * 9); s.y += (P.y + 0.5 - s.y) * Math.min(1, dt * 9); s.m.position.x = s.x; }
          s.m.rotation.y += dt * 3; s.m.position.y = s.y + Math.sin(time * 4 + s.x) * 0.07;
          if (Math.abs(s.x - P.x) < 0.5 + w / 2 && Math.abs(s.z - P.z) < 1 && s.y > P.y - 0.4 && s.y < P.y + h + 0.4) {
            if (s.gem) { points += 5; Sfx.tone(880 + (i % 5) * 110, 0, 0.1, 'triangle', 0.07); } else { starsN++; charge(1); Sfx.tone(784, 0, 0.09, 'triangle', 0.07, 1175); }
            fx.burst(s.m.position, s.gem ? 0x5ce1ff : 0xffd84d, 4, 2);
            scene.remove(s.m); stars.splice(i, 1);
          } else if (s.x < P.x - 26) { scene.remove(s.m); stars.splice(i, 1); }
        }
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.t += dt; it.m.rotation.y += dt * 2.5; it.m.position.y = it.y + Math.sin(it.t * 3) * 0.12;
          if (Math.abs(it.x - P.x) < 0.6 + w / 2 && it.y > P.y - 0.6 && it.y < P.y + h + 0.6) {
            if (it.kind === 'heart') { if (P.hearts < 3) { P.hearts++; ctx.toast('עוד לב!', 'good'); } else { points += 50; ctx.toast('+50', 'good'); } }
            else if (it.kind === 'shield') { P.shield = true; ctx.toast('מגן בועה!', 'good'); }
            else { P.magnet = 12; ctx.toast('מגנט כוכבים!', 'gold'); }
            Sfx.power(); fx.burst(it.m.position, 0xffffff, 14, 4);
            scene.remove(it.m); items.splice(i, 1);
          } else if (it.x < P.x - 26) { scene.remove(it.m); items.splice(i, 1); }
        }
        // enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (!e.alive || e.x < P.x - 26) { if (e.alive) scene.remove(e.g); enemies.splice(i, 1); continue; }
          if (Math.abs(e.x - P.x) < 22) {
            e.x += e.vx * dt; e.t += dt;
            if (e.x < e.lo) { e.x = e.lo; e.vx = Math.abs(e.vx); } else if (e.x > e.hi) { e.x = e.hi; e.vx = -Math.abs(e.vx); }
            if (e.kind === 'jumper') { const k = (e.t % 1.5) / 0.75; e.y = e.base + (k < 1 ? 4 * k * (1 - k) * 2 : 0); }
            if (e.kind === 'bat') { e.y = e.base + Math.sin(e.t * 2.4) * 0.5; const f = Math.sin(e.t * 16) * 0.7; e.g.userData.wings[0].rotation.z = f; e.g.userData.wings[1].rotation.z = f; }
            e.g.position.set(e.x, e.y, 0); e.g.rotation.y = e.vx > 0 ? 0 : Math.PI;
            if (e.kind !== 'bat') e.g.scale.y = 1 + Math.sin(e.t * 7) * 0.1;
          }
          if (Math.abs(e.x - P.x) < 0.42 + w / 2 && P.y < e.y + 0.78 && P.y + h > e.y && Math.abs(P.z) < 1.2) {
            const stomp = e.kind !== 'spike' && P.vy < 0 && P.y > e.y + 0.25;
            if (big || stomp) {
              stomped(e, big);
              if (stomp && !big) { P.vy = keys.jump ? 15.5 : 10.5; P.air = has.dbl ? 1 : 0; P.sq = -0.25; }
            } else hurt(false);
          }
        }
        for (const p of portals) {
          p.g.rotation.x += dt * 1.5;
          if (!p.used && Math.abs(P.x - p.x) < 0.7 && P.y < p.y + 3.2) startZone(p);
        }
        for (const f of flags) {
          if (!f.done && P.x > f.x) {
            f.done = true; P.level = f.level + 1;
            const bonus = 100 * P.level;
            points += bonus;
            if (P.hearts < 3) P.hearts++;
            Sfx.win();
            ctx.toast('שלב ' + (P.level + 1) + '!', 'good', '+' + bonus);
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
        while (firstDrawn < P.x - 30) {
          const c = cols[firstDrawn];
          if (c) { c.parts.forEach(m => scene.remove(m)); if (c.own) c.own.dispose(); if (c.label) { c.label.material.map.dispose(); c.label.material.dispose(); } c.parts = []; }
          firstDrawn++;
        }
        for (let i = Math.max(firstDrawn, Math.floor(P.x) - 12); i < P.x + 14; i++) {
          const c = cols[i];
          if (c && c.box && c.box.bump > 0) { c.box.bump = Math.max(0, c.box.bump - dt * 5); c.box.g.position.y = c.box.y + 0.5 + Math.sin(c.box.bump * Math.PI) * 0.3; }
        }
        // the character: squash on landing, stretch on a jump
        P.sq += (0 - P.sq) * Math.min(1, dt * 9);
        P.phase += dt * (6 + Math.abs(P.vx) * 1.6);
        pal.position.set(P.x, P.y, P.z);
        pal.scale.set(P.size * (1 + P.sq * 0.5), P.size * (1 - P.sq * 0.6), P.size * (1 + P.sq * 0.5));
        const turn = P.face > 0 ? Math.PI / 2 : -Math.PI / 2;
        pal.rotation.set(0, pal.rotation.y + (turn - pal.rotation.y) * Math.min(1, dt * 16), 0);
        A.palMove(pal, P.phase, P.ground ? Math.min(1, Math.abs(P.vx) / 5) : 0.2);
        pal.visible = P.blink > 0 ? Math.floor(time * 14) % 2 === 0 : true;
        bubble.visible = P.shield;
        const fast = P.boost > 0 || (P.runT > 1 && P.ground);
        if ((ctx.look.trail || P.boost > 0) && (Math.abs(P.vx) > 2 || !P.ground)) { trailT -= dt; if (trailT <= 0) { trailT = 0.06; fx.puff({ x: P.x - P.face * 0.4, y: P.y, z: P.z }, ctx.look.trail || 'spark', 0); } }
        else if (fast) { trailT -= dt; if (trailT <= 0) { trailT = 0.12; fx.burst({ x: P.x - P.face * 0.3, y: P.y + 0.05, z: P.z }, 0xffffff, 1, 1); } }
        ctx.score(api.score());
        let hud = '<span>';
        for (let i = 0; i < 3; i++) hud += '<i style="opacity:' + (i < P.hearts ? 1 : 0.22) + '">' + ctx.I.heart + '</i>';
        hud += '</span><span>שלב ' + (P.level + 1) + '</span>';
        ctx.buffs(hud + (big ? '<span>ענק ' + Math.ceil(P.giant) + '</span>' : '') + (P.magnet > 0 ? '<span>מגנט ' + Math.ceil(P.magnet) + '</span>' : '') + (zone ? '<span>גשר הקשת</span>' : ''));
        view(dt);
      },
    };
    function view(dt) {
      shake = Math.max(0, shake - dt);
      const s = shake * 0.5;
      cam.x += (P.x + (zone ? 0 : 1.7 + (P.boost > 0 ? 1.5 : 0)) - cam.x) * Math.min(1, dt * 6);
      const ty = Math.max(P.safe.y - 1, Math.min(P.y, P.safe.y + 3));
      cam.y += (ty - cam.y) * Math.min(1, dt * 3);
      const visH = 2 * dist * Math.tan(23 * Math.PI / 180), lift = Math.min(visH * 0.2, 5.5);
      // side view, and the view from behind on the rainbow bridge
      const sx = cam.x, sy = cam.y + lift + 0.6, sz = dist;
      const bx = P.x - 11 - dist * 0.25, by = P.y + 6.5, bz = P.z * 0.4;
      camera.position.set(sx + (bx - sx) * zk + (Math.random() - 0.5) * s, sy + (by - sy) * zk + (Math.random() - 0.5) * s, sz + (bz - sz) * zk);
      const lx = cam.x + (P.x + 9 - cam.x) * zk, ly = cam.y + lift + (P.y + 1 - cam.y - lift) * zk;
      camera.lookAt(lx, ly, P.z * 0.4 * zk);
      lights.sun.position.set(P.x + 5, P.y + 12, 7); lights.sun.target.position.set(P.x, P.y, 0);
      for (const hl of hills) {
        const span = 110, base = cam.x * (1 - hl.k) + hl.off * 9;
        hl.m.position.x = cam.x + ((base - cam.x) % span + span * 1.5) % span - span / 2;
        hl.m.position.y = hl.cloud ? hl.y : hl.y - 2;
      }
      sunDisc.position.set(cam.x - 4, cam.y + lift + 13, -40);
    }
    setLand(0);
    pal.rotation.set(0, Math.PI / 2, 0);
    ctx.power(has.giant);
    return api;
  }

  window.ArcadeGames = window.ArcadeGames || {};
  window.ArcadeGames.jump = {
    title: 'ארץ הקפיצות', desc: 'רצים, קופצים על אויבים ומגיעים לשער הסיום.', unit: 'נקודות', overTitle: 'אאוץ׳!',
    hint: 'חצים לזוז · כפתור צהוב לקפוץ', askHint: 'לנגוח בקופסה של המילה באנגלית', create,
    pad: true, padExtra: has => (has('jump_giant') ? 'ענק' : ''),
  };
})();
