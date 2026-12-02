/**
 * arcade-hop.js — "Moon Hop": the character bounces by itself from pad to pad
 * in a night sky; drag a finger sideways to steer it onto the next pad. Every
 * landing plays the next note of a tune. A landing in the middle of the pad is
 * "perfect" and builds a multiplier. Word pads: three pads with English words,
 * land on the right one for bonus play time (all three are safe).
 *
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const STEP = 6.2, SPAN = 3.6;
  const TUNE = [0, 2, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 4, 7, 2, 4, 7, 9, 12, 9, 7, 4, 0, 2, 4, 2, 0, -3, 0, 2];

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx;
    const mat = A.mat, mesh = A.mesh;
    const C = c => new T.Color(c);

    const sky = A.sky(scene);
    sky.set(C('#0d0a2e'), C('#3a1f7a'), C('#e0569a'));
    scene.fog = new T.Fog(0x4a2386, 38, 105);
    const lights = A.stdLights(scene, { hemi: 0.75, dir: 0.6, sky: 0xc9b8ff, ground: 0xff7eb6 });

    // far: stars, moon, drifting shapes
    const far = new T.Group(); scene.add(far);
    const sp = [];
    for (let i = 0; i < 420; i++) sp.push((rnd() - 0.5) * 300, -20 + rnd() * 130, -40 - rnd() * 150);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    far.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.1, fog: false, transparent: true, opacity: 0.9, depthWrite: false })));
    const moon = mesh(new T.SphereGeometry(13, 32, 24), new T.MeshBasicMaterial({ color: '#fff6c9', fog: false }), 30, 44, -190, far, false);
    mesh(new T.SphereGeometry(13.6, 32, 24), new T.MeshBasicMaterial({ color: '#fff6c9', fog: false, transparent: true, opacity: 0.18 }), 30, 44, -191, far, false).scale.setScalar(1.25);
    for (const c of [[-5, 4, 2.4], [3, -3, 1.7], [5, 5, 1.2]]) mesh(new T.CircleGeometry(c[2], 20), new T.MeshBasicMaterial({ color: '#f0dc9a', fog: false }), 30 + c[0], 44 + c[1], -177, far, false);
    void moon;
    const floaters = [];
    const neon = ['#ff5cc8', '#5ce1ff', '#ffe45c', '#7dff9a', '#b98cff', '#ff8a5c'];
    const fg = [new T.TorusGeometry(1.2, 0.22, 8, 24), new T.OctahedronGeometry(1.1), new T.IcosahedronGeometry(1, 0)];
    for (let i = 0; i < 22; i++) {
      const c = neon[i % neon.length];
      const m = mesh(fg[i % 3], mat(c, { emissive: C(c), emissiveIntensity: 0.75, flatShading: true }), 0, 0, 0, scene, false);
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (7.5 + rnd() * 9), -4 + rnd() * 13, -i * 9 - rnd() * 6);
      m.scale.setScalar(0.6 + rnd() * 1.2);
      floaters.push({ m, side, rx: rnd() * 1.4, ry: rnd() * 1.4 });
    }

    // pads
    const gPad = new T.CylinderGeometry(1, 0.82, 0.4, 28), gTop = new T.CylinderGeometry(0.42, 0.42, 0.42, 20), gRing = new T.TorusGeometry(1, 0.05, 6, 36);
    const gGem = new T.OctahedronGeometry(0.34);
    const mGem = mat('#5ce1ff', { emissive: C('#1fb6e0'), emissiveIntensity: 0.9, flatShading: true });
    const pads = [];   // index → {g, x, r, move, gem, gate}
    let made = 0, gateAt = 18, hue = rnd();
    function padMesh(x, r, color) {
      const g = new T.Group();
      const m = mat(color, { emissive: color, emissiveIntensity: 0.5, roughness: 0.4 });
      const d = mesh(gPad, m, 0, -0.2, 0, g, false); d.scale.set(r, 1, r); d.receiveShadow = true;
      const dot = mesh(gTop, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), 0, -0.2, 0, g, false); dot.scale.set(r * 0.72, 1.02, r * 0.72);
      g.position.x = x;
      g.userData.mat = m;
      return g;
    }
    function makePad() {
      const i = made++;
      const z = -i * STEP;
      hue = (hue + 0.071) % 1;
      const color = new T.Color().setHSL(hue, 0.9, 0.6);
      const p = { i, z, x: 0, r: 1.7, move: null, gem: null, gate: null, parts: [], squash: 0 };
      const prev = pads[i - 1];
      if (i >= gateAt && ctx.gate()) {
        const q = ctx.gate();
        gateAt = i + 42 + Math.floor(rnd() * 10);
        p.gate = q; p.r = 1.2;
        for (let k = 0; k < 3; k++) {
          const g = padMesh((k - 1) * 2.75, 1.2, C(['#ff5cc8', '#5ce1ff', '#7dff9a'][k]));
          g.position.z = z;
          const lab = A.label(q.options[k]);
          lab.position.set(0, 1.5, 0); lab.scale.set(2.5, 0.78, 1);
          g.add(lab); g.userData.lab = lab;
          scene.add(g); p.parts.push(g);
        }
        pads[i] = p;
        return;
      }
      const lvl = Math.min(1, i / 160);
      p.r = i < 4 ? 1.8 : Math.max(0.92, 1.6 - lvl * 0.7 + (rnd() - 0.5) * 0.25);
      const reach = i < 4 ? 0 : Math.min(SPAN, 1.3 + lvl * 3);
      const from = prev ? (prev.gate ? 0 : prev.x) : 0;
      p.x = Math.max(-SPAN, Math.min(SPAN, from + (rnd() * 2 - 1) * reach));
      if (i > 18 && rnd() < Math.min(0.4, (i - 18) * 0.008)) p.move = { amp: 0.8 + rnd() * 1.1, w: 1.2 + rnd() * 1.3, ph: rnd() * 6.28, base: Math.max(-2.4, Math.min(2.4, p.x)) };
      if (ctx.has('hop_wide')) p.r *= 1.18;
      const g = padMesh(p.x, p.r, color);
      g.position.z = z;
      scene.add(g); p.parts.push(g);
      if (i > 5 && !p.move && prev && !prev.gate && !prev.move && rnd() < 0.3) {
        const gx = (prev.x + p.x) / 2 + (rnd() < 0.5 ? -1 : 1) * (0.9 + rnd() * 0.8);
        const gem = mesh(gGem, mGem, Math.max(-4, Math.min(4, gx)), 3.1, z + STEP / 2, scene, false);
        p.gem = gem;
      }
      pads[i] = p;
    }
    function padX(p, time) { return p.move ? p.move.base + Math.sin(time * p.move.w + p.move.ph) * p.move.amp : p.x; }
    function removePad(i) {
      const p = pads[i];
      if (!p) return;
      p.parts.forEach(g => { scene.remove(g); g.userData.mat.dispose(); if (g.userData.lab) { g.userData.lab.material.map.dispose(); g.userData.lab.material.dispose(); } });
      if (p.gem) scene.remove(p.gem);
      delete pads[i];
    }
    for (let i = 0; i < 16; i++) makePad();

    const rings = [];
    function ringAt(x, z, color, r) {
      const m = mesh(gRing, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }), x, 0.05, z, scene, false);
      m.rotation.x = Math.PI / 2; m.scale.setScalar(r);
      rings.push({ m, life: 0.5, r });
    }

    // state
    const S = { idx: 0, t: 0, x: 0, tx: 0, falling: false, fallT: 0, y: 0, score: 0, combo: 0, note: 0, time: 0, asked: null, trailT: 0, started: false, wait: 0, net: ctx.has('hop_net') };
    const H = 2.9;
    function dur() { return Math.max(0.43, 0.68 - S.idx * 0.0016); }
    function resize(aspect) { camera.fov = aspect < 0.8 ? 72 : (aspect < 1.3 ? 62 : 52); }
    function note(n, perfect) {
      const f = 392 * Math.pow(2, n / 12);
      window.Sfx.tone(f, 0, 0.3, 'triangle', 0.11);
      if (perfect) window.Sfx.tone(f * 2, 0.02, 0.35, 'sine', 0.06);
    }
    function land(p) {
      const time = S.time;
      let cx = padX(p, time), r = p.r, ok = false, part = p.parts[0];
      if (p.gate) {
        for (let k = 0; k < 3; k++) {
          const x = (k - 1) * 2.75;
          if (Math.abs(S.x - x) <= r + 0.3) { ok = true; cx = x; part = p.parts[k]; p.landed = k; }
        }
      } else ok = Math.abs(S.x - cx) <= r + 0.28;
      if (!ok && S.net) {
        S.net = false; ok = true; S.x = S.tx = cx;
        ctx.toast('רשת ביטחון!', 'good'); window.Sfx.power();
        fx.burst({ x: cx, y: 0.3, z: p.z }, 0x5ce1ff, 20, 5);
      }
      if (!ok) { S.falling = true; S.fallT = 0; window.Sfx.tone(300, 0, 0.5, 'sine', 0.1, 60); return; }
      const perfect = Math.abs(S.x - cx) < r * 0.34;
      S.combo = perfect ? S.combo + 1 : 0;
      const mult = 1 + Math.min(4, Math.floor(S.combo / 3));
      S.score += mult;
      p.squash = 1; p.hit = part;
      note(TUNE[S.note++ % TUNE.length] + (S.idx > 64 ? 2 : 0), perfect);
      ringAt(cx, p.z, perfect ? 0xffffff : part.userData.mat.color, r);
      if (perfect) { fx.burst({ x: S.x, y: 0.2, z: p.z }, 0xffffff, 6, 3); if (S.combo === 3 || S.combo === 6 || S.combo === 9 || S.combo === 12) ctx.toast('מושלם ×' + mult, 'gold'); }
      if (p.gate) {
        const right = p.landed === p.gate.correct;
        if (right) { S.score += 15; fx.burst({ x: S.x, y: 0.4, z: p.z }, 0x7dff9a, 24, 6); }
        ctx.gateDone(p.gate, right);
        S.asked = null;
      }
      S.idx++; S.t -= 1;
      removePad(S.idx - 3);
      while (made < S.idx + 15) makePad();
      const ahead = pads[S.idx + 3];
      if (ahead && ahead.gate && S.asked !== ahead) { S.asked = ahead; ctx.ask(ahead.gate); }
    }

    const api = {
      sun: lights.sun, resize,
      score() { return S.score; },
      drag(dx) { S.tx = Math.max(-4.4, Math.min(4.4, S.tx + dx * 11)); S.started = true; },
      tap() { S.started = true; },
      /** Plays by itself (used by the browser test). */
      bot() { const p = pads[S.idx + 1]; if (p) S.tx = p.gate ? (p.gate.correct - 1) * 2.75 : padX(p, S.time + (1 - S.t) * dur()); },
      revive() {
        const p = pads[S.idx + 1];
        S.falling = false; S.t = 0; S.combo = 0; S.wait = 0.5;
        S.idx = S.idx + 1;
        S.x = S.tx = p.gate ? 0 : padX(p, S.time);
        if (p.gate) { ctx.ask(null); S.asked = null; }
        removePad(S.idx - 3);
        while (made < S.idx + 15) makePad();
        pal.rotation.set(0, Math.PI, 0);
      },
      update(dt) {
        S.time += dt;
        const time = S.time;
        for (const k in pads) {
          const p = pads[k];
          if (p.move) p.parts[0].position.x = padX(p, time);
          if (p.squash > 0) { p.squash = Math.max(0, p.squash - dt * 4); const g = p.hit || p.parts[0]; g.position.y = -Math.sin(p.squash * Math.PI) * 0.28; g.userData.mat.emissiveIntensity = 0.5 + p.squash * 0.9; }
          if (p.gem) { p.gem.rotation.y += dt * 3; p.gem.position.y = 3.1 + Math.sin(time * 3 + p.i) * 0.12; }
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i]; r.life -= dt;
          r.m.scale.setScalar(r.r + (0.5 - r.life) * 5); r.m.material.opacity = Math.max(0, r.life * 1.8);
          if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); rings.splice(i, 1); }
        }
        if (S.falling) {
          S.fallT += dt;
          S.y -= (6 + S.fallT * 30) * dt;
          pal.position.y = S.y; pal.rotation.x -= dt * 5;
          pal.position.z -= dt * 4;
          if (S.fallT > 0.25) ctx.over();
        } else {
          if (S.wait > 0) S.wait -= dt; else S.t += dt / dur();
          if (S.t >= 1) land(pads[S.idx + 1]);
          if (!S.falling) {
            S.x += (S.tx - S.x) * Math.min(1, dt * 22);
            const t = Math.max(0, S.t);
            S.y = H * 4 * t * (1 - t);
            pal.position.set(S.x, S.y, -(S.idx + t) * STEP);
            const sq = t < 0.12 ? 1 - (0.12 - t) * 3 : (t > 0.9 ? 1 - (t - 0.9) * 2.5 : 1 + Math.sin(t * Math.PI) * 0.08);
            pal.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
            pal.rotation.z = (S.x - S.tx) * 0.12;
            pal.rotation.x = -(t - 0.5) * 0.5;
            A.palMove(pal, time * 6, 0.25);
            const nx = pads[S.idx + 1];
            if (nx && nx.gem && Math.abs(t - 0.5) < 0.13 && Math.abs(S.x - nx.gem.position.x) < 0.85) {
              fx.burst(nx.gem.position, 0x5ce1ff, 12, 4); scene.remove(nx.gem); nx.gem = null;
              S.score += 5; window.Sfx.coin(); ctx.toast('+5', 'good');
            }
            if (ctx.look.trail) { S.trailT -= dt; if (S.trailT <= 0) { S.trailT = 0.045; fx.puff(pal.position, ctx.look.trail, 0); } }
          }
        }
        // camera and far scenery follow
        const pz = pal.position.z;
        camera.position.x += (S.x * 0.6 - camera.position.x) * Math.min(1, dt * 5);
        camera.position.y = 6.4; camera.position.z = pz + 9.2;
        camera.lookAt(camera.position.x * 0.7, 1.2, pz - 7.5);
        far.position.z = pz;
        lights.sun.position.set(S.x + 4, 12, pz + 6); lights.sun.target.position.set(S.x, 0, pz - 5);
        for (const f of floaters) {
          f.m.rotation.x += dt * f.rx; f.m.rotation.y += dt * f.ry;
          if (f.m.position.z > pz + 12) { f.m.position.z -= 200; f.m.position.x = f.side * (7.5 + rnd() * 9); f.m.position.y = -4 + rnd() * 13; }
        }
        ctx.score(S.score);
        const mult = 1 + Math.min(4, Math.floor(S.combo / 3));
        ctx.buffs(mult > 1 ? '<span>×' + mult + '</span>' : '');
      },
    };
    pal.position.set(0, 0, 0);
    camera.position.set(0, 6.4, 9.2);
    return api;
  }

  window.ArcadeGames = window.ArcadeGames || {};
  window.ArcadeGames.hop = {
    title: 'קפיצות ירח', desc: 'גוררים אצבע ונוחתים על הבמה הבאה.', unit: 'קפיצות', overTitle: 'נפילה!',
    hint: 'גוררים אצבע ימינה ושמאלה', askHint: 'לנחות על המילה באנגלית', create,
  };
})();
