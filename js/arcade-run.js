/**
 * arcade-run.js — "Star Dash": a three-lane runner on a road in the sky.
 * Swipe left/right to change lane, up to jump, down to slide. Collect stars,
 * dodge the little block monsters, and run through the word gate with the
 * right English word for bonus play time.
 *
 * The world moves towards the player, who stays at z = 0.
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const LANE = 2.1, FAR = -150, NEAR = 10;
  const THEMES = [
    { top: '#5cc4ff', mid: '#bfe9ff', bottom: '#ffe3f1', fog: '#ffd9ee', hemi: 0.62, dir: 0.72, night: 0 },
    { top: '#ff7fae', mid: '#ffb38a', bottom: '#ffe9a8', fog: '#ffc79a', hemi: 0.58, dir: 0.7, night: 0 },
    { top: '#140f3d', mid: '#4a2a8c', bottom: '#c05aa8', fog: '#6a3a9c', hemi: 0.5, dir: 0.5, night: 1 },
    { top: '#2fc9a8', mid: '#a8f0d4', bottom: '#f6ffd6', fog: '#d6ffe0', hemi: 0.62, dir: 0.72, night: 0 },
  ];

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx;
    const mat = A.mat, mesh = A.mesh;
    const C = c => new T.Color(c);

    // ----- sky, light, fog -----
    const sky = A.sky(scene);
    scene.fog = new T.Fog(0xffe3f1, 75, 165);
    const lights = A.stdLights(scene, {});
    const themeNow = { top: C(THEMES[0].top), mid: C(THEMES[0].mid), bottom: C(THEMES[0].bottom), fog: C(THEMES[0].fog) };
    let themeI = 0, night = 0;
    function applyTheme(k) {
      const a = THEMES[themeI % THEMES.length], b = THEMES[(themeI + 1) % THEMES.length];
      themeNow.top.set(a.top).lerp(C(b.top), k); themeNow.mid.set(a.mid).lerp(C(b.mid), k);
      themeNow.bottom.set(a.bottom).lerp(C(b.bottom), k); themeNow.fog.set(a.fog).lerp(C(b.fog), k);
      sky.set(themeNow.top, themeNow.mid, themeNow.bottom);
      scene.fog.color.copy(themeNow.fog);
      lights.hemi.intensity = a.hemi + (b.hemi - a.hemi) * k;
      lights.sun.intensity = a.dir + (b.dir - a.dir) * k;
      night = a.night + (b.night - a.night) * k;
      starsMat.opacity = night;
      sunDisc.material.color.set(night > 0.5 ? '#fff6d8' : '#fff2a8');
    }

    // ----- far things: sun, stars, clouds -----
    const sunDisc = mesh(new T.CircleGeometry(16, 40), new T.MeshBasicMaterial({ color: '#fff2a8', fog: false }), -28, 34, -230, scene, false);
    const starPos = [];
    for (let i = 0; i < 260; i++) starPos.push((rnd() - 0.5) * 420, 20 + rnd() * 130, -120 - rnd() * 140);
    const starsGeo = new T.BufferGeometry();
    starsGeo.setAttribute('position', new T.Float32BufferAttribute(starPos, 3));
    const starsMat = new T.PointsMaterial({ color: 0xffffff, size: 1.3, transparent: true, opacity: 0, fog: false, depthWrite: false });
    scene.add(new T.Points(starsGeo, starsMat));
    const clouds = [];
    const cloudGeo = new T.IcosahedronGeometry(1, 1), cloudMat = mat('#ffffff', { roughness: 1, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const g = new T.Group();
      for (let j = 0; j < 4; j++) { const s = mesh(cloudGeo, cloudMat, (j - 1.5) * 1.6, (j % 2) * 0.5, 0, g, false); s.scale.setScalar(1.3 + ((i + j) % 3) * 0.5); }
      const side = i % 2 ? 1 : -1;
      g.position.set(side * (14 + rnd() * 22), -6 + rnd() * 16, FAR + rnd() * 150);
      g.scale.setScalar(1 + rnd() * 1.4);
      scene.add(g); clouds.push(g);
    }

    // ----- the road -----
    const roadTex = A.dotTexture((g, s) => {
      g.fillStyle = '#c9b3ff'; g.fillRect(0, 0, s, s);
      g.fillStyle = '#b89cff'; g.fillRect(0, 0, s, s / 2);
      g.fillStyle = '#ff5cb0'; g.fillRect(0, 0, s * 0.05, s); g.fillRect(s * 0.95, 0, s * 0.05, s);
      g.fillStyle = '#ffffff'; g.fillRect(s * 0.05, 0, s * 0.012, s); g.fillRect(s * 0.938, 0, s * 0.012, s);
      for (const x of [0.35, 0.65]) g.fillRect(s * x - s * 0.014, s * 0.08, s * 0.028, s * 0.34);
    }, 256);
    roadTex.wrapS = roadTex.wrapT = T.RepeatWrapping;
    roadTex.repeat.set(1, 26);
    roadTex.anisotropy = 4;
    const road = mesh(new T.PlaneGeometry(LANE * 3 + 0.6, 208), mat('#ffffff', { map: roadTex, roughness: 0.9 }), 0, 0, -94, scene, false);
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true;
    const slab = mesh(new T.BoxGeometry(LANE * 3 + 1.1, 0.7, 208), mat('#7a5cd6'), 0, -0.37, -94, scene, false);
    slab.receiveShadow = false;

    // ----- side scenery, recycled -----
    const props = [];
    const pastel = ['#ff8fc7', '#7cc8ff', '#46d9a0', '#ffd84d', '#b9a2ff', '#ff9d6b'];
    const gIsland = new T.CylinderGeometry(1.7, 0.7, 1.3, 7), gTrunk = new T.CylinderGeometry(0.14, 0.2, 1.1, 6), gLeaf = new T.IcosahedronGeometry(0.85, 0), gCrystal = new T.OctahedronGeometry(0.7);
    function makeProp(i) {
      const g = new T.Group(), c = pastel[i % pastel.length];
      mesh(gIsland, mat('#e8b98a', { flatShading: true }), 0, -0.65, 0, g, false);
      mesh(new T.CylinderGeometry(1.72, 1.72, 0.16, 7), mat('#5fd08c', { flatShading: true }), 0, 0.05, 0, g, false);
      if (i % 3 === 0) {
        const cr = mesh(gCrystal, mat(c, { flatShading: true, emissive: C(c), emissiveIntensity: 0.45 }), 0, 1.2, 0, g, false); cr.scale.set(0.8, 1.7, 0.8);
        const c2 = mesh(gCrystal, mat(c, { flatShading: true, emissive: C(c), emissiveIntensity: 0.45 }), 0.75, 0.6, 0.2, g, false); c2.scale.set(0.45, 0.9, 0.45);
        g.userData.spin = cr;
      } else {
        mesh(gTrunk, mat('#b98a5e'), 0, 0.6, 0, g, false);
        mesh(gLeaf, mat(c, { flatShading: true }), 0, 1.7, 0, g, false);
        mesh(gLeaf, mat(c, { flatShading: true }), 0.5, 1.2, 0.2, g, false).scale.setScalar(0.6);
        if (i % 3 === 2) mesh(gLeaf, mat(pastel[(i + 2) % pastel.length], { flatShading: true }), -0.55, 1.25, -0.1, g, false).scale.setScalar(0.55);
      }
      return g;
    }
    for (let i = 0; i < 26; i++) {
      const g = makeProp(i), side = i % 2 ? 1 : -1;
      g.userData.side = side;
      g.position.set(side * (5.6 + rnd() * 4.5), -0.6 + rnd() * 2.4, FAR + (i / 26) * (NEAR - FAR));
      g.scale.setScalar(0.9 + rnd() * 0.9);
      scene.add(g); props.push(g);
    }
    const arches = [];
    const gArch = new T.TorusGeometry(5.4, 0.32, 8, 28, Math.PI);
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      ['#ff6b5e', '#ffd84d', '#46d9a0', '#7cc8ff'].forEach((c, j) => { const a = mesh(gArch, mat(c, { emissive: C(c), emissiveIntensity: 0.25 }), 0, 0, 0, g, false); a.scale.setScalar(1 - j * 0.085); });
      g.position.set(0, -0.2, FAR + i * 55);
      scene.add(g); arches.push(g);
    }

    // ----- things on the road -----
    const things = [];   // {m, kind, lane, z, ...}
    const gBlock = new T.BoxGeometry(1.7, 1.9, 1.3), gEye = new T.SphereGeometry(0.17, 12, 10), gPupil = new T.SphereGeometry(0.085, 10, 8);
    const gSlime = new T.SphereGeometry(0.85, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gBeam = new T.BoxGeometry(1.9, 0.75, 0.5), gPost = new T.CylinderGeometry(0.08, 0.08, 2.2, 8);
    const gSpike = new T.ConeGeometry(0.2, 0.42, 6);
    const mWhite = mat('#ffffff', { roughness: 0.3 }), mInk = mat('#17141f', { roughness: 0.4 });
    const mBlock = [mat('#ff6b5e'), mat('#ff9d6b'), mat('#ff5c9d')], mSlime = mat('#19c8b9', { roughness: 0.35 }), mBeam = mat('#3a9be0'), mBeamStripe = mat('#ffd84d');
    function eyes(g, y, z, gap, angry) {
      for (const sx of [-1, 1]) {
        mesh(gEye, mWhite, sx * gap, y, z, g, false);
        mesh(gPupil, mInk, sx * gap, y - 0.02, z + 0.12, g, false);
        if (angry) { const brow = mesh(new T.BoxGeometry(0.34, 0.07, 0.06), mInk, sx * gap, y + 0.2, z + 0.1, g, false); brow.rotation.z = sx * 0.4; }
      }
    }
    function makeThing(kind) {
      const g = new T.Group();
      if (kind === 'block') {
        mesh(gBlock, mBlock[Math.floor(rnd() * 3)], 0, 0.95, 0, g);
        eyes(g, 1.25, 0.66, 0.36, true);
        const teeth = mesh(new T.BoxGeometry(0.9, 0.16, 0.06), mWhite, 0, 0.66, 0.66, g, false); teeth.rotation.z = 0;
        for (let i = -1; i <= 1; i++) mesh(gSpike, mInk, i * 0.55, 2.08, 0, g, false);
      } else if (kind === 'low') {
        const s = mesh(gSlime, mSlime, 0, 0, 0, g); s.scale.set(1, 0.85, 0.8);
        eyes(g, 0.42, 0.52, 0.24, false);
      } else if (kind === 'high') {
        mesh(gBeam, mBeam, 0, 1.75, 0, g);
        for (const x of [-0.5, 0.2]) { const st = mesh(new T.BoxGeometry(0.3, 0.76, 0.52), mBeamStripe, x, 1.75, 0, g, false); st.rotation.z = 0.5; st.scale.y = 0.85; }
        for (const sx of [-1, 1]) mesh(gPost, mInk, sx * 0.92, 1.1, 0, g, false);
      }
      return g;
    }
    // star: a real five-point shape
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.17 : 0.4, a = i * Math.PI / 5 + Math.PI / 2; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const gStar = new T.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    gStar.center();
    const mStar = mat('#ffd84d', { emissive: C('#ffb300'), emissiveIntensity: 0.7, roughness: 0.3 });
    const gBubble = new T.SphereGeometry(0.5, 20, 16);
    const mBubble = new T.MeshStandardMaterial({ color: '#7cf0ff', transparent: true, opacity: 0.55, roughness: 0.1, emissive: C('#2ab8d8'), emissiveIntensity: 0.5 });
    const mMagnet = mat('#ff4d6d', { emissive: C('#c2183a'), emissiveIntensity: 0.5 });
    const gMagnet = new T.TorusGeometry(0.36, 0.13, 10, 20, Math.PI);
    function add(kind, lane, z, extra) {
      let m;
      if (kind === 'star') { m = mesh(gStar, mStar, 0, 0, 0, null, false); }
      else if (kind === 'shield') { m = mesh(gBubble, mBubble, 0, 0, 0, null, false); }
      else if (kind === 'magnet') { m = new T.Group(); const u = mesh(gMagnet, mMagnet, 0, 0, 0, m, false); u.rotation.z = Math.PI; for (const sx of [-1, 1]) mesh(new T.BoxGeometry(0.27, 0.14, 0.27), mWhite, sx * 0.36, 0.07, 0, m, false); }
      else m = makeThing(kind);
      const t = Object.assign({ m, kind, lane, z, y: kind === 'star' || kind === 'shield' || kind === 'magnet' ? 0.95 : 0 }, extra || {});
      m.position.set(lane * LANE, t.y, z);
      scene.add(m); things.push(t);
      return t;
    }
    function drop(i) { const t = things[i]; scene.remove(t.m); if (t.labels) t.labels.forEach(l => { l.material.map.dispose(); l.material.dispose(); }); things.splice(i, 1); }

    // word gate: three doors, one English word on each
    const gDoor = new T.TorusGeometry(0.98, 0.13, 8, 20, Math.PI), gVeil = new T.PlaneGeometry(1.9, 2.1);
    const doorCols = ['#ff8fc7', '#7cc8ff', '#46d9a0'];
    function addGate(z) {
      const q = ctx.gate();
      if (!q) return false;
      const g = new T.Group(), labels = [], veils = [];
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * LANE, c = doorCols[i];
        const arch = mesh(gDoor, mat(c, { emissive: C(c), emissiveIntensity: 0.35 }), x, 1.5, 0, g, false);
        arch.scale.set(1, 1.1, 1);
        for (const sx of [-1, 1]) mesh(new T.CylinderGeometry(0.13, 0.13, 1.5, 8), mat(c), x + sx * 0.98, 0.75, 0, g, false);
        const veil = mesh(gVeil, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false }), x, 1.05, 0, g, false);
        veils.push(veil);
        const lab = A.label(q.options[i]);
        lab.position.set(x, 3.25, 0); lab.scale.set(2.3, 0.72, 1);
        g.add(lab); labels.push(lab);
      }
      g.position.set(0, 0, z);
      scene.add(g);
      things.push({ m: g, kind: 'gate', lane: 0, z, y: 0, q, labels, veils });
      ctx.ask(q);
      return true;
    }

    // ----- rows -----
    let rows = 0, sinceGate = 14, sincePower = 0, gateBusy = false;
    function starLine(lane, z, n, arc) {
      for (let i = 0; i < n; i++) {
        const t = add('star', lane, z - i * 2.1);
        if (arc) { const k = (i + 0.5) / n; t.y = 0.95 + Math.sin(k * Math.PI) * 1.5; t.m.position.y = t.y; }
      }
    }
    function spawnRow(z, dist) {
      rows++; sincePower++;
      const lanes = [-1, 0, 1];
      if (rows < 3) { starLine(lanes[Math.floor(rnd() * 3)], z, 5); return; }
      const r = rnd(), hard = Math.min(1, dist / 1200);
      if (sincePower > 9 && rnd() < 0.3) {
        sincePower = 0;
        add(rnd() < 0.5 ? 'magnet' : 'shield', lanes[Math.floor(rnd() * 3)], z);
        return;
      }
      if (r < 0.16) {
        for (const l of lanes) add('low', l, z);
        starLine(lanes[Math.floor(rnd() * 3)], z + 3.2, 4, true);
      } else if (r < 0.28) {
        for (const l of lanes) add('high', l, z);
        starLine(lanes[Math.floor(rnd() * 3)], z + 4, 3);
      } else {
        const blocks = rnd() < 0.35 + hard * 0.4 ? 2 : 1;
        const order = lanes.slice().sort(() => rnd() - 0.5);
        const free = [];
        order.forEach((l, i) => {
          if (i < blocks) { add('block', l, z); return; }
          const k = rnd();
          if (k < 0.2 + hard * 0.2) { add('low', l, z); starLine(l, z + 3.2, 4, true); }
          else if (k < 0.34 + hard * 0.3) add('high', l, z);
          else free.push(l);
        });
        if (free.length) starLine(free[Math.floor(rnd() * free.length)], z + 4, 5);
      }
    }

    // ----- the player -----
    const P = { lane: 0, x: 0, y: 0, vy: 0, slide: 0, shield: ctx.has('run_shield') ? 12 : 0, magnet: 0, blink: 0, dead: false, phase: 0, spin: 0 };
    pal.position.set(0, 0, 0);
    const bubble = mesh(new T.SphereGeometry(1.05, 24, 18), new T.MeshStandardMaterial({ color: '#7cf0ff', transparent: true, opacity: 0.28, roughness: 0.1, emissive: C('#2ab8d8'), emissiveIntensity: 0.4, depthWrite: false }), 0, 0.75, 0, pal, false);
    bubble.visible = false;
    const ring = mesh(new T.TorusGeometry(0.95, 0.05, 8, 32), new T.MeshBasicMaterial({ color: '#ff4d6d' }), 0, 0.2, 0, pal, false);
    ring.rotation.x = Math.PI / 2; ring.visible = false;

    let dist = 0, speed = 13, stars = 0, bonus = 0, travelled = 0, shake = 0, time = 0, chain = 0, chainT = 0, trailT = 0;
    function resize(aspect) { camera.fov = aspect < 0.8 ? 78 : (aspect < 1.3 ? 66 : 56); }
    camera.position.set(0, 4.3, 7.4);
    applyTheme(0);

    function crash(t) {
      if (P.shield > 0 || P.blink > 0) {
        if (P.shield > 0) { P.shield = 0; P.blink = 1.2; window.Sfx.hit(); fx.burst(t.m.position, 0x7cf0ff, 16, 5); shake = 0.25; }
        t.gone = true;
        return;
      }
      api.last = { kind: t.kind, lane: t.lane, z: Math.round(t.z * 10) / 10, y: Math.round(P.y * 10) / 10, slide: P.slide, pl: P.lane, x: P.x, speed };
      P.dead = true; P.vy = 8; P.spin = 0;
      shake = 0.5;
      window.Sfx.wrong(); window.Sfx.buzz(120);
      fx.burst({ x: P.x, y: 1, z: 0 }, 0xff6b5e, 22, 6);
      ctx.over();
    }

    const api = {
      sun: lights.sun, resize,
      score() { return Math.floor(dist / 4) + stars * 5 + bonus; },
      swipe(dir) {
        if (P.dead) return;
        if (dir === 'left' && P.lane > -1) { P.lane--; window.Sfx.tone(520, 0, 0.06, 'triangle', 0.05, 700); }
        else if (dir === 'right' && P.lane < 1) { P.lane++; window.Sfx.tone(520, 0, 0.06, 'triangle', 0.05, 700); }
        else if (dir === 'up' && P.y <= 0.01) { P.vy = 10.4; P.slide = 0; window.Sfx.tone(330, 0, 0.14, 'sine', 0.08, 660); }
        else if (dir === 'down') { if (P.y > 0.01) P.vy = -16; P.slide = 0.62; window.Sfx.tone(300, 0, 0.12, 'sine', 0.06, 160); }
      },
      dbg() { return api.last; },
      /** Plays by itself (used by the browser test). */
      bot() {
        const near = things.filter(t => t.z > -16 && t.z < 0.5 && t.kind !== 'star' && t.kind !== 'shield' && t.kind !== 'magnet');
        const gate = near.filter(t => t.kind === 'gate' && !t.done)[0];
        if (gate && !near.some(t => t !== gate && t.z > gate.z)) { const want = gate.q.correct - 1; if (want !== P.lane) api.swipe(want > P.lane ? 'right' : 'left'); return; }
        const at = l => near.filter(t => t.lane === l).sort((a, b) => b.z - a.z)[0];
        const cost = l => { const t = at(l); return !t ? 0 : (t.kind === 'block' ? 9 : 1); };
        let best = P.lane;
        for (const l of [-1, 0, 1]) if (cost(l) + Math.abs(l - P.lane) * 0.1 < cost(best) + Math.abs(best - P.lane) * 0.1) best = l;
        if (best !== P.lane) {
          const step = best > P.lane ? 1 : -1;
          if (!near.some(t => t.lane === P.lane + step && t.kind === 'block' && t.z > -speed * 0.28)) api.swipe(step > 0 ? 'right' : 'left');
          if (cost(P.lane) > 1) return;
        }
        const t = at(P.lane);
        if (t && t.z > -speed * 0.3) api.swipe(t.kind === 'low' ? 'up' : 'down');
      },
      revive() {
        for (let i = things.length - 1; i >= 0; i--) if (things[i].z > -45 && things[i].kind !== 'gate' && things[i].kind !== 'star') drop(i);
        P.dead = false; P.y = 0; P.vy = 0; P.slide = 0; P.blink = 2.2; P.spin = 0;
        pal.rotation.set(0, Math.PI, 0);
      },
      update(dt) {
        time += dt;
        if (P.dead) {
          P.vy -= 26 * dt; P.y = Math.max(0, P.y + P.vy * dt);
          P.spin += dt * 9;
          pal.position.y = P.y; pal.rotation.x = -Math.min(1.5, P.spin * 0.4); pal.rotation.y = Math.PI + P.spin;
          cam(dt);
          return;
        }
        speed = 13 + Math.min(17, dist / 95);
        const step = speed * dt;
        dist += step; travelled += step; sinceGate += dt;
        // theme
        const seg = 420, k = (dist % seg) / seg;
        const idx = Math.floor(dist / seg);
        if (idx !== themeI) themeI = idx;
        applyTheme(k > 0.8 ? (k - 0.8) / 0.2 : 0);
        // spawn
        const gap = Math.max(11, Math.min(21, speed * 0.82));
        if (travelled >= gap) {
          travelled -= gap;
          if (!gateBusy && sinceGate > 30 && rows > 4) { if (addGate(FAR)) { gateBusy = true; sinceGate = 0; travelled -= gap * 1.2; } else sinceGate = 0; }
          else spawnRow(FAR, dist);
        }
        // scenery
        roadTex.offset.y = (roadTex.offset.y + step / 8) % 1;
        for (const p of props) {
          p.position.z += step;
          if (p.userData.spin) p.userData.spin.rotation.y += dt;
          if (p.position.z > NEAR) { p.position.z += FAR - NEAR; p.position.x = p.userData.side * (5.6 + rnd() * 4.5); p.position.y = -0.6 + rnd() * 2.4; }
        }
        for (const a of arches) { a.position.z += step; if (a.position.z > NEAR) a.position.z += FAR - NEAR - 10; }
        for (const c of clouds) { c.position.z += step * 0.35; if (c.position.z > NEAR + 10) c.position.z += FAR - NEAR; }
        // player
        const tx = P.lane * LANE, dx = tx - P.x, mv = 15 * dt;
        P.x += Math.abs(dx) < mv ? dx : Math.sign(dx) * mv;
        P.vy -= 30 * dt; P.y += P.vy * dt;
        if (P.y <= 0) { if (P.vy < -6) fx.burst({ x: P.x, y: 0.1, z: 0.2 }, 0xffffff, 4, 2); P.y = 0; P.vy = 0; }
        P.slide = Math.max(0, P.slide - dt);
        P.blink = Math.max(0, P.blink - dt); P.shield = Math.max(0, P.shield - dt); P.magnet = Math.max(0, P.magnet - dt);
        P.phase += dt * (8 + speed * 0.25);
        pal.position.set(P.x, P.y, 0);
        A.palMove(pal, P.phase, P.y > 0.01 ? 0.2 : 1);
        const sliding = P.slide > 0 && P.y < 0.3;
        pal.scale.set(sliding ? 1.25 : 1, sliding ? 0.5 : 1, sliding ? 1.25 : 1);
        pal.rotation.z = -dx * 0.16;
        pal.rotation.x = P.y > 0.01 ? -P.vy * 0.02 : 0.08;
        pal.visible = P.blink > 0 ? Math.floor(time * 14) % 2 === 0 : true;
        bubble.visible = P.shield > 0; if (bubble.visible) bubble.scale.setScalar(1 + Math.sin(time * 6) * 0.04);
        ring.visible = P.magnet > 0; if (ring.visible) { ring.rotation.z += dt * 4; ring.scale.setScalar(1 + Math.sin(time * 8) * 0.12); }
        ctx.buffs((P.magnet > 0 ? '<span>מגנט ' + Math.ceil(P.magnet) + '</span>' : '') + (P.shield > 0 ? '<span>מגן ' + Math.ceil(P.shield) + '</span>' : ''));
        if (ctx.look.trail) { trailT -= dt; if (trailT <= 0) { trailT = 0.05; fx.puff({ x: P.x, y: P.y, z: 0.4 }, ctx.look.trail, speed * 0.8); } }
        chainT -= dt; if (chainT <= 0) chain = 0;
        // things
        for (let i = things.length - 1; i >= 0; i--) {
          const t = things[i];
          t.z += step;
          if (t.kind === 'star' || t.kind === 'shield' || t.kind === 'magnet') {
            t.m.rotation.y += dt * 3;
            let ox = t.lane * LANE;
            if (t.kind === 'star' && P.magnet > 0 && t.z > -9 && t.z < 2) { t.pull = Math.min(1, (t.pull || 0) + dt * 5); }
            if (t.pull) { ox += (P.x - ox) * t.pull; t.y += (P.y + 0.8 - t.y) * t.pull * 0.5; t.z += (0 - t.z) * t.pull * 0.2; }
            t.m.position.set(ox, t.y + Math.sin(time * 4 + t.z) * 0.06, t.z);
            if (Math.abs(t.z) < 0.9 && Math.abs(ox - P.x) < 0.95 && Math.abs(t.y - (P.y + 0.75)) < 1.15) {
              if (t.kind === 'star') { stars += ctx.has('run_double') ? 2 : 1; chain = Math.min(12, chain + 1); chainT = 0.6; window.Sfx.tone(660 * Math.pow(1.0595, chain), 0, 0.09, 'triangle', 0.07); fx.burst(t.m.position, 0xffd84d, 4, 2); }
              else if (t.kind === 'shield') { P.shield = 9; window.Sfx.power(); ctx.toast('מגן!', 'good'); }
              else { P.magnet = ctx.has('run_magnet') ? 16 : 8; window.Sfx.power(); ctx.toast('מגנט!', 'gold'); }
              drop(i); continue;
            }
          } else if (t.kind === 'gate') {
            t.m.position.z = t.z;
            t.veils.forEach((v, j) => { v.material.opacity = 0.22 + Math.sin(time * 4 + j) * 0.08; });
            if (!t.done && t.z > -0.3) {
              t.done = true; gateBusy = false;
              const lane = Math.round(P.x / LANE) + 1, ok = lane === t.q.correct;
              if (ok) { bonus += 50; fx.burst({ x: P.x, y: 1.2, z: 0 }, 0x46d9a0, 26, 6); }
              ctx.gateDone(t.q, ok);
            }
          } else {
            t.m.position.z = t.z;
            if (t.kind === 'low') t.m.scale.y = 1 + Math.sin(time * 5 + t.z) * 0.08;
            if (t.gone) { fx.burst(t.m.position, 0xffffff, 8, 4); drop(i); continue; }
            const depth = t.kind === 'block' ? 0.65 : (t.kind === 'low' ? 0.55 : 0.3);
            if (Math.abs(t.z) < depth + 0.42 && Math.abs(t.lane * LANE - P.x) < 1.0) {
              const hit = t.kind === 'block' ? true : (t.kind === 'low' ? P.y < 0.52 : !(sliding || P.y > 2.4));
              if (hit) { crash(t); if (P.dead) break; }
            }
          }
          if (t.z > NEAR) drop(i);
        }
        ctx.score(api.score());
        cam(dt);
      },
    };
    function cam(dt) {
      shake = Math.max(0, shake - dt);
      const s = shake * 0.6;
      camera.position.x += (P.x * 0.55 - camera.position.x) * Math.min(1, dt * 6) + (Math.random() - 0.5) * s;
      camera.position.y = 4.3 + P.y * 0.25 + (Math.random() - 0.5) * s;
      camera.lookAt(camera.position.x * 0.6, 2.1, -9);
      lights.sun.position.set(P.x + 4, 10, 6); lights.sun.target.position.set(P.x, 0, -6);
    }
    for (let z = -60; z > FAR; z -= 16) spawnRow(z, 0);
    return api;
  }

  window.ArcadeGames = window.ArcadeGames || {};
  window.ArcadeGames.run = {
    title: 'ריצת כוכבים', desc: 'מחליפים מסלול, קופצים ומחליקים.', unit: 'נקודות', overTitle: 'בום!',
    hint: 'החלקה לצדדים · למעלה קפיצה · למטה גלישה', askHint: 'לרוץ דרך המילה באנגלית', create,
  };
})();
