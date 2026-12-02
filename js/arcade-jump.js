/**
 * arcade-jump.js — "Jump Land": a side-scrolling platform game. Run, jump over
 * gaps, bump gift boxes from below, bounce on slimes, ride springs. The land is
 * made as you go and gets harder. Buttons: left, right, jump.
 *
 * Upgrades from the shop: a second jump in the air, a button that makes you a
 * giant for a few seconds, and gates to a 3D rainbow bridge where the camera
 * swings behind the character.
 *
 * The world is a row of columns: cols[i] = ground height, floating tiles, one
 * box. All collisions are on that grid.
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const LANDS = [
    { ground: '#e0a063', top: '#5fd08c', sky: ['#4db8ff', '#b5e6ff', '#eafff2'], hill: '#8fe3b0' },
    { ground: '#ff9ec4', top: '#fff3d6', sky: ['#ff8fb8', '#ffc9a8', '#fff0c9'], hill: '#ffc2dc' },
    { ground: '#8fc9f5', top: '#ffffff', sky: ['#3a6fd8', '#9ad0ff', '#e8f7ff'], hill: '#c9e6ff' },
    { ground: '#8a6fd8', top: '#46d9c0', sky: ['#1b1450', '#5a3aa8', '#e070b0'], hill: '#6a4fc0' },
  ];
  const LAND = 150;

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx;
    const mat = A.mat, mesh = A.mesh, Sfx = window.Sfx;
    const C = c => new T.Color(c);
    const has = { dbl: ctx.has('jump_double'), giant: ctx.has('jump_giant'), zone: ctx.has('jump_zone') };

    const sky = A.sky(scene);
    const lights = A.stdLights(scene, { hemi: 0.62, dir: 0.75 });
    lights.sun.shadow.camera.left = -14; lights.sun.shadow.camera.right = 14; lights.sun.shadow.camera.top = 14; lights.sun.shadow.camera.bottom = -10;
    lights.sun.shadow.camera.updateProjectionMatrix();
    let landNow = -1;
    const hills = [], hillMat = mat('#8fe3b0', { roughness: 1, fog: false });
    function setLand(i) {
      if (i === landNow) return;
      landNow = i;
      const L = LANDS[i % LANDS.length];
      sky.set(C(L.sky[0]), C(L.sky[1]), C(L.sky[2]));
      hillMat.color.set(L.hill);
    }
    // backdrop: hills and clouds that drift slower than the land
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
    mesh(new T.CircleGeometry(3, 36), new T.MeshBasicMaterial({ color: '#fff2a8', fog: false }), 0, 0, -40, scene, false).name = 'sun';
    const sunDisc = scene.getObjectByName('sun');

    // ----- shared shapes -----
    const gBox = new T.BoxGeometry(1, 1, 1);
    const mats = LANDS.map(L => ({ ground: mat(L.ground, { roughness: 0.9 }), top: mat(L.top, { roughness: 0.8 }) }));
    const mPlat = mat('#ffffff', { roughness: 0.6 }), mGift = mat('#ffd84d', { roughness: 0.4 }), mRibbon = mat('#ff5c9d'), mUsed = mat('#cfc4b0');
    const mInk = mat('#17141f'), mWhite = mat('#ffffff', { roughness: 0.3 });
    const mSlime = mat('#19c8b9', { roughness: 0.35 }), mSpike = mat('#ff6b5e'), mSpring = mat('#ff5c9d'), mCoil = mat('#d9d9e6', { metalness: 0.6, roughness: 0.3 });
    const gSlime = new T.SphereGeometry(0.46, 18, 12, 0, 6.2832, 0, 1.5708), gEye = new T.SphereGeometry(0.1, 10, 8), gPupil = new T.SphereGeometry(0.05, 8, 6), gCone = new T.ConeGeometry(0.13, 0.3, 6);
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.32, a = i * Math.PI / 5 + Math.PI / 2; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const gStar = new T.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); gStar.center();
    const mStar = mat('#ffd84d', { emissive: C('#ffb300'), emissiveIntensity: 0.7, roughness: 0.3 });
    const gGem = new T.OctahedronGeometry(0.34), mGem = mat('#5ce1ff', { emissive: C('#1fb6e0'), emissiveIntensity: 0.9, flatShading: true });

    // ----- the land -----
    const cols = [];          // index → {h, plats, box, parts, zone}
    const enemies = [], stars = [], springs = [], portals = [], pops = [];
    let made = 0, hcur = 3, sinceGate = 30, sincePortal = 40, firstDrawn = 0;
    function addCol(h, o) {
      const i = made++, land = Math.floor(i / LAND) % LANDS.length, opt = o || {};
      const c = { i, h, plats: opt.plats || [], box: null, parts: [], zone: !!opt.zone };
      const depth = c.zone ? 6.4 : 3;
      if (h > 0) {
        let gm = mats[land].ground, tm = mats[land].top;
        if (c.zone) { const col = new T.Color().setHSL((i * 0.03) % 1, 0.85, 0.66); gm = tm = mat(col, { emissive: col, emissiveIntensity: 0.25 }); }
        const g = mesh(gBox, gm, i + 0.5, h / 2 - 3, 0, scene, false); g.scale.set(1, h + 6, depth); g.receiveShadow = true;
        const t = mesh(gBox, tm, i + 0.5, h - 0.1, 0, scene, false); t.scale.set(1.02, 0.22, depth + 0.06); t.receiveShadow = true;
        c.parts.push(g, t);
        if (c.zone) c.own = gm;
      }
      for (const y of c.plats) { const m = mesh(gBox, mPlat, i + 0.5, y + 0.72, 0, scene); m.scale.set(1, 0.56, 2.2); m.receiveShadow = true; c.parts.push(m); }
      if (opt.box) {
        const g = new T.Group();
        const b = mesh(gBox, mGift, 0, 0, 0, g); b.scale.set(0.94, 0.94, 1.6);
        const r1 = mesh(gBox, mRibbon, 0, 0, 0, g, false); r1.scale.set(0.2, 0.97, 1.63);
        const r2 = mesh(gBox, mRibbon, 0, 0, 0, g, false); r2.scale.set(0.97, 0.2, 1.63);
        g.position.set(i + 0.5, opt.box + 0.5, 0);
        scene.add(g);
        c.box = { y: opt.box, used: false, g, body: b, bump: 0, gate: opt.gate || null };
        c.parts.push(g);
      }
      cols[i] = c;
      return c;
    }
    function star(x, y) { const m = mesh(gStar, mStar, x, y, 0, scene, false); stars.push({ x, y, m, z: 0 }); }
    function enemy(x, y, kind, lo, hi) {
      const g = new T.Group();
      const body = mesh(gSlime, kind === 'spike' ? mSpike : mSlime, 0, 0, 0, g); body.scale.set(1, 0.95, 1);
      for (const sx of [-1, 1]) { mesh(gEye, mWhite, 0.2, 0.26, sx * 0.17, g, false); mesh(gPupil, mInk, 0.28, 0.26, sx * 0.17, g, false); }
      if (kind === 'spike') for (let k = -1; k <= 1; k++) mesh(gCone, mInk, k * 0.22, 0.5 - Math.abs(k) * 0.06, 0, g, false);
      g.position.set(x, y, 0);
      scene.add(g);
      enemies.push({ x, y, kind, g, vx: -1.4 - rnd() * 0.8, lo, hi, alive: true, t: rnd() * 6 });
    }
    function flat(n, o) { const from = made; for (let k = 0; k < n; k++) addCol(hcur, o); return from; }
    function chunk() {
      const d = Math.min(1, made / 420);
      sinceGate++; sincePortal++;
      if (has.zone && sincePortal > 9 && made > 50) {
        sincePortal = 0;
        const a = flat(5);
        const ring = new T.Group();
        const col = ['#ff6b5e', '#ffd84d', '#46d9a0', '#7cc8ff', '#b98cff'];
        col.forEach((c, j) => { const t = mesh(new T.TorusGeometry(1.5 - j * 0.14, 0.09, 8, 32), mat(c, { emissive: C(c), emissiveIntensity: 0.6 }), 0, 0, 0, ring, false); t.rotation.y = Math.PI / 2; });
        ring.position.set(a + 3.5, hcur + 1.55, 0);
        scene.add(ring);
        const from = flat(4), len = 96;
        for (let k = 0; k < len; k++) addCol(hcur, { zone: true });
        portals.push({ x: a + 3.5, y: hcur, g: ring, from: from + 4, to: from + 4 + len, used: false });
        flat(4);
        return;
      }
      if (sinceGate > 16 && made > 30) {
        const q = ctx.gate();
        if (q) {
          sinceGate = 0;
          flat(3);
          for (let k = 0; k < 3; k++) {
            const c = addCol(hcur, { box: hcur + 3, gate: { q, k } });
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
      if (r < 0.2) {
        const a = flat(5 + Math.floor(rnd() * 4));
        if (rnd() < 0.75) enemy(a + 3.5, hcur, rnd() < d * 0.5 ? 'spike' : 'slime', a + 0.6, made - 0.6);
        for (let k = 1; k < 4; k++) star(a + k + 0.5, hcur + 1.2);
      } else if (r < 0.42) {
        const w = 2 + (rnd() < 0.5 ? 1 : 0) + (d > 0.5 && rnd() < 0.4 ? 1 : 0);
        const a = made;
        for (let k = 0; k < w; k++) addCol(0);
        for (let k = 0; k < w; k++) star(a + k + 0.5, hcur + 2.3 + Math.sin((k + 0.5) / w * Math.PI) * 1.1);
        flat(3);
      } else if (r < 0.56) {
        hcur = Math.max(2, Math.min(6, hcur + (rnd() < 0.5 ? 1 : -1) * (rnd() < 0.3 ? 2 : 1)));
        const a = flat(4);
        star(a + 1.5, hcur + 1.2);
      } else if (r < 0.72) {
        const a = made;
        for (let k = 0; k < 9; k++) addCol(hcur, { plats: k >= 2 && k <= 4 ? [hcur + 2] : (k >= 6 && k <= 7 && rnd() < 0.7 ? [hcur + 4] : []) });
        for (let k = 2; k <= 4; k++) star(a + k + 0.5, hcur + 4.2);
        star(a + 6.5, hcur + 6.3); star(a + 7.5, hcur + 6.3);
        if (rnd() < 0.5 + d * 0.3) enemy(a + 6.5, hcur, 'slime', a + 0.6, a + 8.4);
      } else if (r < 0.88) {
        const a = made, n = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < 7; k++) addCol(hcur, k >= 2 && k < 2 + n ? { box: hcur + 3 } : null);
        if (rnd() < 0.4 + d * 0.4) enemy(a + 5.5, hcur, rnd() < d * 0.6 ? 'spike' : 'slime', a + 0.6, a + 6.4);
      } else {
        const a = flat(3);
        const sg = new T.Group();
        mesh(new T.CylinderGeometry(0.2, 0.3, 0.3, 10), mCoil, 0, 0.15, 0, sg, false);
        const top = mesh(gBox, mSpring, 0, 0.36, 0, sg); top.scale.set(0.9, 0.16, 1.2);
        sg.position.set(a + 2.5, hcur, 0);
        scene.add(sg);
        springs.push({ x: a + 2.5, y: hcur, g: sg, t: 0 });
        const up = hcur + 4;
        const old = hcur; hcur = up;
        const b = flat(5);
        for (let k = 0; k < 4; k++) star(b + k + 0.5, up + 1.3);
        star(a + 2.5, old + 3); star(a + 2.5, old + 4.5);
        hcur = Math.max(2, up - 2); flat(2);
        hcur = Math.max(2, hcur - 1); flat(3);
      }
    }
    flat(11);
    star(6.5, 4.2); star(7.5, 4.2); star(8.5, 4.2);

    // ----- the player -----
    const P = { x: 2.5, y: 3, vx: 0, vy: 0, ground: false, face: 1, air: 0, coyote: 0, giant: 0, charge: 1, dead: false, z: 0, lane: 0, phase: 0, size: 1, safe: { x: 2.5, y: 3 }, blink: 0, best: 2.5 };
    const keys = { left: false, right: false, jump: false };
    let wantJump = 0, starsN = 0, stomps = 0, bonus = 0, time = 0, shake = 0, zone = null, zk = 0, asked = null, trailT = 0, dist = 14;
    const cam = { x: 2.5, y: 5 };
    pal.position.set(P.x, P.y, 0);

    const solid = (tx, ty) => {
      if (tx < 0) return true;
      const c = cols[tx];
      if (!c) return false;
      if (ty < c.h) return true;
      if (c.box && c.box.y === ty && !c.box.broken) return true;
      return c.plats.indexOf(ty) >= 0;
    };
    function hitBox(c) {
      const b = c.box;
      if (P.giant > 0 && !b.gate) {
        b.broken = true; scene.remove(b.g);
        fx.burst({ x: c.i + 0.5, y: b.y + 0.5, z: 0 }, 0xffd84d, 14, 5);
        if (!b.used) { starsN += 3; charge(3); }
        Sfx.hit();
        return;
      }
      b.bump = 1;
      if (b.used) { Sfx.tap(); return; }
      b.used = true; b.body.material = mUsed;
      if (b.gate) {
        const q = b.gate.q, ok = b.gate.k === q.correct;
        for (let k = c.i - 6; k <= c.i + 6; k++) { const o = cols[k]; if (o && o.box && o.box.gate && o.box.gate.q === q) { o.box.used = true; o.box.body.material = mUsed; if (o.label && k !== c.i) { scene.remove(o.label); } } }
        if (ok) { bonus += 40; fx.burst({ x: c.i + 0.5, y: b.y + 1.2, z: 0 }, 0x46d9a0, 24, 6); }
        ctx.gateDone(q, ok);
        asked = null;
        return;
      }
      starsN += 3; charge(3);
      Sfx.coin();
      const m = mesh(gStar, mStar, c.i + 0.5, b.y + 1.1, 0, scene, false);
      pops.push({ m, t: 0 });
    }
    function charge(n) { if (has.giant && P.giant <= 0) { P.charge = Math.min(1, P.charge + n / 14); ctx.power(P.charge >= 1); } }
    function die() {
      if (P.dead || P.blink > 0) return;
      P.dead = true; P.vy = 11; shake = 0.4;
      Sfx.wrong(); Sfx.buzz(120);
      fx.burst({ x: P.x, y: P.y + 0.5, z: P.z }, 0xff6b5e, 18, 5);
      ctx.over();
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

    const api = {
      sun: lights.sun, resize,
      score() { return Math.floor(P.best - 2.5) + starsN * 5 + stomps * 10 + bonus; },
      key(k, down) {
        if (k === 'power') { if (down && has.giant && P.charge >= 1 && !P.dead) { P.giant = 8; P.charge = 0; ctx.power(false); Sfx.power(); ctx.toast('ענק!', 'gold'); } return; }
        if (zone && down && (k === 'left' || k === 'right')) { P.lane = Math.max(-1, Math.min(1, P.lane + (k === 'right' ? 1 : -1))); Sfx.tap(); }
        if (k === 'jump' && down) wantJump = 0.13;
        keys[k] = down;
      },
      swipe() { /* keyboard arrows arrive through key() */ },
      revive() {
        P.dead = false; P.x = P.safe.x; P.y = P.safe.y; P.vx = 0; P.vy = 0; P.blink = 2.2; P.z = zone ? P.z : 0;
        for (const e of enemies) if (Math.abs(e.x - P.x) < 7 && e.alive) { e.alive = false; scene.remove(e.g); }
        pal.rotation.set(0, Math.PI / 2, 0);
        keys.left = keys.right = keys.jump = false;
      },
      /** Plays by itself (used by the browser test). */
      bot() {
        keys.right = true; keys.left = false;
        const tx = Math.floor(P.x), here = cols[tx], n1 = cols[tx + 1], n2 = cols[tx + 2];
        const hNow = here ? here.h : 0;
        const danger = (n1 && (n1.h === 0 || n1.h > Math.floor(P.y))) || (n2 && (n2.h === 0 || n2.h > Math.floor(P.y) + 1));
        const foe = enemies.some(e => e.alive && e.x > P.x && e.x - P.x < 2.4 && Math.abs(e.y - P.y) < 1.2);
        const spring = springs.some(s => s.x > P.x && s.x - P.x < 3);
        if (P.ground && (danger || foe) && !spring && hNow > 0) { wantJump = 0.13; keys.jump = true; }
        else if (P.vy < 0) keys.jump = false;
        else if (!P.ground) keys.jump = true;
        if (zone) { const g = stars.filter(s => s.gem && s.x > P.x && s.x - P.x < 5)[0]; if (g) P.lane = Math.round(g.z / 1.9); }
        if (has.giant && P.charge >= 1) api.key('power', true);
      },
      update(dt) {
        time += dt;
        while (made < P.x + 40) chunk();
        setLand(Math.floor(Math.max(0, P.x) / LAND));
        const big = P.giant > 0;
        P.size += ((big ? 2.1 : 1) - P.size) * Math.min(1, dt * 8);
        const w = 0.7 * P.size, h = 0.95 * P.size;
        if (P.dead) {
          P.vy -= 34 * dt; P.y += P.vy * dt;
          pal.position.set(P.x, P.y, P.z); pal.rotation.z += dt * 8;
          view(dt);
          return;
        }
        P.giant = Math.max(0, P.giant - dt); P.blink = Math.max(0, P.blink - dt);
        if (has.giant && big && P.giant <= 0) ctx.power(false);
        // run
        let want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (zone) want = 1;
        const top = zone ? 11 : (big ? 7.6 : 6.6);
        P.vx += (want * top - P.vx) * Math.min(1, dt * (P.ground ? 14 : 8));
        if (want) P.face = want;
        // jump
        wantJump = Math.max(0, wantJump - dt);
        P.coyote = P.ground ? 0.09 : Math.max(0, P.coyote - dt);
        if (wantJump > 0) {
          if (P.coyote > 0) { P.vy = big ? 16.5 : 14.4; P.coyote = 0; wantJump = 0; P.air = has.dbl ? 1 : 0; Sfx.tone(330, 0, 0.14, 'sine', 0.08, 660); }
          else if (P.air > 0) { P.vy = 13; P.air--; wantJump = 0; Sfx.tone(440, 0, 0.14, 'sine', 0.08, 880); fx.burst({ x: P.x, y: P.y, z: P.z }, 0xffffff, 6, 2); }
        }
        if (!keys.jump && P.vy > 5.5) P.vy = 5.5;
        P.vy = Math.max(-24, P.vy - 38 * dt);
        // move on x, then on y, and push out of solid tiles
        P.x += P.vx * dt;
        if (P.x < cam.x - 9) P.x = cam.x - 9;
        let y0 = Math.floor(P.y + 0.05), y1 = Math.floor(P.y + h - 0.05);
        const side = P.vx > 0 ? 1 : -1, edge = Math.floor(P.x + side * w / 2);
        for (let ty = y0; ty <= y1; ty++) {
          if (!solid(edge, ty)) continue;
          const c = cols[edge];
          if (big && c && c.box && c.box.y === ty && !c.box.gate) { hitBox(c); continue; }
          P.x = side > 0 ? edge - w / 2 - 0.001 : edge + 1 + w / 2 + 0.001; P.vx = 0;
          break;
        }
        const wasY = P.y;
        P.y += P.vy * dt;
        P.ground = false;
        const x0 = Math.floor(P.x - w / 2 + 0.04), x1 = Math.floor(P.x + w / 2 - 0.04);
        if (P.vy <= 0) {
          const ty = Math.floor(P.y);
          for (let tx = x0; tx <= x1; tx++) {
            if (solid(tx, ty) && wasY >= ty + 1 - 0.02) {
              if (P.vy < -12) fx.burst({ x: P.x, y: ty + 1, z: P.z }, 0xffffff, 5, 2);
              P.y = ty + 1; P.vy = 0; P.ground = true;
              const c = cols[tx];
              if (c && ty < c.h && Math.abs(P.x - (tx + 0.5)) < 0.5) P.safe = { x: tx + 0.5, y: ty + 1 };
              break;
            }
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
        if (P.y < -4) { die(); view(dt); return; }
        P.best = Math.max(P.best, P.x);
        // springs, stars, enemies, gates
        for (const s of springs) {
          s.t = Math.max(0, s.t - dt * 3);
          s.g.scale.y = 1 + s.t * 0.9;
          if (P.ground && Math.abs(P.x - s.x) < 0.62 && Math.abs(P.y - s.y) < 0.1) { P.vy = 21.5; P.ground = false; P.air = has.dbl ? 1 : 0; s.t = 1; Sfx.tone(260, 0, 0.25, 'triangle', 0.1, 1040); }
        }
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i];
          s.m.rotation.y += dt * 3; s.m.position.y = s.y + Math.sin(time * 4 + s.x) * 0.07;
          if (Math.abs(s.x - P.x) < 0.5 + w / 2 && Math.abs(s.z - P.z) < 1 && s.y > P.y - 0.4 && s.y < P.y + h + 0.4) {
            if (s.gem) { bonus += 5; Sfx.tone(880 + (i % 5) * 110, 0, 0.1, 'triangle', 0.07); } else { starsN++; charge(1); Sfx.tone(784, 0, 0.09, 'triangle', 0.07, 1175); }
            fx.burst(s.m.position, s.gem ? 0x5ce1ff : 0xffd84d, 4, 2);
            scene.remove(s.m); stars.splice(i, 1);
          } else if (s.x < P.x - 26) { scene.remove(s.m); stars.splice(i, 1); }
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (!e.alive || e.x < P.x - 26) { if (e.alive) scene.remove(e.g); enemies.splice(i, 1); continue; }
          if (Math.abs(e.x - P.x) < 22) {
            e.x += e.vx * dt; e.t += dt;
            if (e.x < e.lo) { e.x = e.lo; e.vx = Math.abs(e.vx); } else if (e.x > e.hi) { e.x = e.hi; e.vx = -Math.abs(e.vx); }
            e.g.position.x = e.x; e.g.rotation.y = e.vx > 0 ? 0 : Math.PI;
            e.g.scale.y = 1 + Math.sin(e.t * 7) * 0.1;
          }
          if (Math.abs(e.x - P.x) < 0.42 + w / 2 && P.y < e.y + 0.75 && P.y + h > e.y && Math.abs(P.z) < 1.2) {
            const stomp = e.kind === 'slime' && P.vy < 0 && P.y > e.y + 0.28;
            if (big || stomp) {
              e.alive = false; scene.remove(e.g); stomps++;
              fx.burst({ x: e.x, y: e.y + 0.3, z: 0 }, e.kind === 'spike' ? 0xff6b5e : 0x19c8b9, 14, 5);
              Sfx.hit();
              if (stomp && !big) { P.vy = keys.jump ? 14.5 : 9.5; P.air = has.dbl ? 1 : 0; }
            } else die();
          }
        }
        for (const p of portals) {
          p.g.rotation.x += dt * 1.5;
          if (!p.used && Math.abs(P.x - p.x) < 0.7 && P.y < p.y + 3.2) startZone(p);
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
        // the character
        P.phase += dt * (6 + Math.abs(P.vx) * 1.6);
        pal.position.set(P.x, P.y, P.z);
        pal.scale.setScalar(P.size);
        const turn = P.face > 0 ? Math.PI / 2 : -Math.PI / 2;
        pal.rotation.set(0, pal.rotation.y + (turn - pal.rotation.y) * Math.min(1, dt * 16), 0);
        A.palMove(pal, P.phase, P.ground ? Math.min(1, Math.abs(P.vx) / 5) : 0.2);
        pal.visible = P.blink > 0 ? Math.floor(time * 14) % 2 === 0 : true;
        if (ctx.look.trail && (Math.abs(P.vx) > 2 || !P.ground)) { trailT -= dt; if (trailT <= 0) { trailT = 0.06; fx.puff({ x: P.x - P.face * 0.4, y: P.y, z: P.z }, ctx.look.trail, 0); } }
        ctx.score(api.score());
        ctx.buffs((big ? '<span>ענק ' + Math.ceil(P.giant) + '</span>' : '') + (zone ? '<span>גשר הקשת</span>' : ''));
        view(dt);
      },
    };
    function view(dt) {
      shake = Math.max(0, shake - dt);
      const s = shake * 0.5;
      cam.x += (P.x + (zone ? 0 : 1.7) - cam.x) * Math.min(1, dt * 6);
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
        const x = cam.x + ((base - cam.x) % span + span * 1.5) % span - span / 2;
        hl.m.position.x = x; hl.m.position.y = hl.cloud ? hl.y : hl.y - 2;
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
    title: 'ארץ הקפיצות', desc: 'רצים, קופצים ומרסקים קופסאות.', unit: 'נקודות', overTitle: 'אאוץ׳!',
    hint: 'חצים לזוז · כפתור צהוב לקפוץ', askHint: 'לנגוח בקופסה של המילה באנגלית', create,
    pad: true, padExtra: has => (has('jump_giant') ? 'ענק' : ''),
  };
})();
