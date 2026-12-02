/**
 * arcade-food.js — "Order Up": build the dish on the order ticket. The ticket is
 * in English. Pick the right ingredient from the tray (so you have to read the
 * word), it swings above the plate, tap to drop it. A drop in the middle is
 * "perfect". A wrong pick or a drop off the stack makes the customer lose
 * patience; three lost hearts end the game.
 *
 * This game goes for a realistic look: reflections from an environment map,
 * film tone mapping, soft shadows, and ingredients modelled in detail.
 * Old iPads: no `??`, no `?.` here.
 */
(function () {
  'use strict';
  const WORDS = {
    bun: 'לחמנייה', burger: 'קציצה', lettuce: 'חסה', tomato: 'עגבנייה', onion: 'בצל', pickles: 'מלפפון חמוץ', egg: 'ביצה', avocado: 'אבוקדו',
    ketchup: 'קטשופ', mustard: 'חרדל', pancake: 'פנקייק', butter: 'חמאה', banana: 'בננה', strawberries: 'תותים', blueberries: 'אוכמניות',
    cream: 'קצפת', syrup: 'סירופ', chocolate: 'שוקולד',
  };
  const FILL = ['lettuce', 'tomato', 'onion', 'pickles', 'egg', 'avocado', 'ketchup', 'mustard'];
  const TOPS = ['butter', 'banana', 'strawberries', 'blueberries', 'cream', 'syrup', 'chocolate'];

  function create(ctx) {
    const T = ctx.T, A = ctx.A, scene = ctx.scene, camera = ctx.camera, pal = ctx.pal, rnd = ctx.rnd, fx = ctx.fx, renderer = ctx.renderer;
    const mesh = A.mesh, Sfx = window.Sfx;
    const C = c => new T.Color(c);
    const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0 }, o || {}));
    const steady = ctx.has('food_steady'), gold = ctx.has('food_gold'), pancakes = ctx.has('food_pancake');

    // ----- light: an environment to reflect, film tone mapping -----
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    let envTex = null;
    try {
      const es = new T.Scene();
      es.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: '#b89a84', side: T.BackSide })));
      const panel = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
      panel(0, 14, 2, 16, 12, '#fff4e0', 6); panel(-12, 6, 8, 8, 8, '#ffe2c0', 3.5); panel(12, 5, 6, 7, 9, '#dfe9ff', 3); panel(0, 2, 16, 14, 6, '#ffffff', 1.6);
      const pm = new T.PMREMGenerator(renderer);
      envTex = pm.fromScene(es, 0.03).texture;
      scene.environment = envTex;
      pm.dispose();
    } catch (e) { /* plain lights only */ }
    const bg = A.dotTexture((g, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, '#5a4038'); gr.addColorStop(0.5, '#a8785c'); gr.addColorStop(1, '#e8c39a');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 38; i++) {
        const x = Math.random() * s, y = Math.random() * s * 0.7, r = 10 + Math.random() * 34;
        const b = g.createRadialGradient(x, y, 0, x, y, r);
        const c = ['255,214,150', '255,240,210', '255,170,120', '200,220,255'][i % 4];
        b.addColorStop(0, 'rgba(' + c + ',.34)'); b.addColorStop(0.75, 'rgba(' + c + ',.2)'); b.addColorStop(1, 'rgba(' + c + ',0)');
        g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
    }, 512);
    scene.background = bg;
    scene.add(new T.HemisphereLight(0xfff1dd, 0x6b4a36, envTex ? 0.25 : 0.8));
    const sun = new T.DirectionalLight(0xfff0d8, 1.25);
    sun.position.set(-3.5, 9, 5);
    sun.castShadow = A.shadows;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -5; sun.shadow.camera.right = 5; sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -3; sun.shadow.camera.near = 1; sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.0015; sun.shadow.radius = 5;
    scene.add(sun); scene.add(sun.target);

    // ----- table and plate -----
    const wood = A.dotTexture((g, s) => {
      g.fillStyle = '#9a6238'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 6; i++) { g.fillStyle = ['#8f5a32', '#a36a3e', '#94603a', '#a87044', '#8a5630', '#9c6640'][i]; g.fillRect(0, i * s / 6, s, s / 6); g.fillStyle = 'rgba(40,20,8,.55)'; g.fillRect(0, i * s / 6, s, 2); }
      for (let i = 0; i < 260; i++) { g.strokeStyle = 'rgba(' + (Math.random() < 0.5 ? '60,30,12' : '200,150,100') + ',' + (0.05 + Math.random() * 0.12) + ')'; g.lineWidth = 0.6 + Math.random() * 1.4; const y = Math.random() * s, x = Math.random() * s; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60, y + (Math.random() - 0.5) * 6, x + 120, y + (Math.random() - 0.5) * 6, x + 160 + Math.random() * 120, y); g.stroke(); }
    }, 512);
    wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(3, 3); wood.anisotropy = 4;
    const table = mesh(new T.BoxGeometry(22, 0.5, 9), M('#ffffff', { map: wood, roughness: 0.55 }), 0, -0.25, -0.5, scene, false);
    table.receiveShadow = true;
    const cloth = mesh(new T.CylinderGeometry(2.7, 2.7, 0.03, 48), M('#c0392b', { roughness: 0.95 }), 0, 0.015, 0, scene, false); cloth.receiveShadow = true;
    const plateG = new T.Group(); scene.add(plateG);
    const prof = [[0, 0], [1.05, 0], [1.15, 0.03], [1.75, 0.12], [1.9, 0.17], [1.9, 0.2], [1.72, 0.17], [1.12, 0.08], [0, 0.07]].map(p => new T.Vector2(p[0], p[1]));
    const plate = mesh(new T.LatheGeometry(prof, 64), M(gold ? '#f2c14e' : '#fbfaf6', gold ? { metalness: 1, roughness: 0.22 } : { roughness: 0.12 }), 0, 0.03, 0, plateG);
    plate.receiveShadow = true;
    const stackG = new T.Group(); stackG.position.y = 0.1; plateG.add(stackG);

    // the customer waits behind the table
    pal.rotation.set(0, 0, 0); pal.scale.setScalar(1.7); pal.position.set(2.3, -1.2, -3.6);
    pal.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = 0.5; });

    // ----- ingredients -----
    const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg || 48);
    function blob(r, wob, depth, seed) {
      const s = new T.Shape(), n = 40;
      for (let i = 0; i <= n; i++) {
        const a = i / n * 6.2832, rr = r * (1 + wob * Math.sin(3 * a + seed) + wob * 0.6 * Math.sin(5 * a + seed * 2.3));
        if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.6, bevelThickness: depth * 0.5, bevelSegments: 3, curveSegments: 24 });
      g.rotateX(-Math.PI / 2);
      return g;
    }
    const capTex = {};
    function cap(name, draw) { if (!capTex[name]) capTex[name] = A.dotTexture(draw, 128); return capTex[name]; }
    const disc = (g, s, col) => { g.fillStyle = col; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.fill(); };
    function speckle(g, s, cols, n, rmax) { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(Math.random() * s, Math.random() * s, 0.5 + Math.random() * rmax, 0, 7); g.fill(); } }
    const BUILD = {
      bunB() {
        const g = new T.Group();
        mesh(lathe([[0, 0], [0.96, 0], [1.07, 0.1], [1.08, 0.26], [1.0, 0.36], [0, 0.36]]), M('#c98a3c', { roughness: 0.5 }), 0, 0, 0, g);
        const top = mesh(new T.CircleGeometry(1.0, 48), M('#ffffff', { roughness: 0.9, map: cap('crumb', (c, s) => { disc(c, s, '#e9c98a'); speckle(c, s, ['rgba(196,146,76,.55)', 'rgba(250,232,190,.6)'], 380, 2.4); }) }), 0, 0.361, 0, g, false);
        top.rotation.x = -Math.PI / 2;
        g.userData.h = 0.36; return g;
      },
      bunT() {
        const g = new T.Group(), pts = [[0, 0], [1.0, 0], [1.08, 0.08]];
        for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push([1.08 * Math.cos(a), 0.08 + 0.62 * Math.sin(a)]); }
        mesh(lathe(pts, 56), M('#bf772a', { roughness: 0.34 }), 0, 0, 0, g);
        const seed = new T.SphereGeometry(1, 8, 6), sm = M('#fff0c4', { roughness: 0.5 });
        for (let i = 0; i < 46; i++) {
          const a = Math.random() * 6.2832, u = 0.12 + Math.random() * 0.8, th = u * Math.PI / 2;
          const r = 1.08 * Math.cos(th), y = 0.08 + 0.62 * Math.sin(th);
          const s = mesh(seed, sm, Math.cos(a) * r, y + 0.012, Math.sin(a) * r, g, false);
          s.scale.set(0.028, 0.014, 0.052); s.rotation.set((1 - u) * 1.2 * Math.sin(a), Math.random() * 3, -(1 - u) * 1.2 * Math.cos(a));
        }
        g.userData.h = 0.7; return g;
      },
      burger() {
        const g = new T.Group(), pts = [[0, 0], [0.98, 0]];
        for (let i = 0; i <= 6; i++) pts.push([1.06 + Math.sin(i * 2.1) * 0.025, 0.05 + i * 0.045]);
        pts.push([0.98, 0.36], [0, 0.36]);
        mesh(lathe(pts, 40), M('#ffffff', { roughness: 0.92, map: cap('meat', (c, s) => { c.fillStyle = '#4e2a18'; c.fillRect(0, 0, s, s); speckle(c, s, ['#3a1d0f', '#6b3b22', '#5a3020', '#2c150a'], 700, 2.4); }) }), 0, 0, 0, g);
        for (let i = -2; i <= 2; i++) { const w = Math.sqrt(1 - Math.pow(i * 0.36, 2)) * 1.8; const m = mesh(new T.BoxGeometry(w, 0.02, 0.07), M('#1e0f08', { roughness: 1 }), 0, 0.362, i * 0.36, g, false); m.rotation.y = 0.5; }
        g.userData.h = 0.36; return g;
      },
      lettuce() {
        const g = new T.Group();
        for (let k = 0; k < 2; k++) {
          const geo = new T.RingGeometry(0.05, 1.28 - k * 0.1, 72, 6);
          geo.rotateX(-Math.PI / 2);
          const p = geo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = p.getZ(i), r = Math.sqrt(x * x + z * z), a = Math.atan2(z, x), e = Math.pow(r / 1.28, 2.2);
            p.setY(i, (Math.sin(a * 9 + k * 2) * 0.1 + Math.sin(a * 17 + k) * 0.045) * e + 0.03 + k * 0.035 - e * 0.05);
          }
          geo.computeVertexNormals();
          const m = mesh(geo, M(k ? '#8fd25a' : '#5fb53c', { roughness: 0.62, side: T.DoubleSide }), 0, 0, 0, g);
          m.rotation.y = k * 1.3;
        }
        g.userData.h = 0.1; return g;
      },
      tomato() {
        const g = new T.Group();
        const tex = cap('tomato', (c, s) => {
          disc(c, s, '#d8261c'); c.save(); c.translate(s / 2, s / 2);
          for (let i = 0; i < 5; i++) { c.rotate(6.2832 / 5); c.fillStyle = '#f0604a'; c.beginPath(); c.ellipse(0, -s * 0.24, s * 0.11, s * 0.17, 0, 0, 7); c.fill(); c.fillStyle = '#ffe9a8'; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse((k - 1) * s * 0.05, -s * 0.22 - (k % 2) * s * 0.05, 2.2, 3.6, 0, 0, 7); c.fill(); } }
          c.fillStyle = '#f5857a'; c.beginPath(); c.arc(0, 0, s * 0.07, 0, 7); c.fill(); c.restore();
        });
        const side = M('#c81e16', { roughness: 0.2 }), top = M('#ffffff', { map: tex, roughness: 0.16 });
        [[-0.42, 0.25], [0.46, 0.18], [0.02, -0.47]].forEach((p, i) => { const m = mesh(new T.CylinderGeometry(0.52, 0.52, 0.09, 32), [side, top, top], p[0], 0.045 + i * 0.012, p[1], g); m.rotation.y = i * 2; m.rotation.z = (i - 1) * 0.04; });
        g.userData.h = 0.1; return g;
      },
      onion() {
        const g = new T.Group();
        [[-0.4, 0.2, 0.4], [0.42, 0.26, 0.36], [0.05, -0.42, 0.42], [0, 0.05, 0.26]].forEach((p, i) => {
          const a = mesh(new T.TorusGeometry(p[2], 0.05, 10, 36), M('#fbf3fb', { roughness: 0.3 }), p[0], 0.05 + i * 0.012, p[1], g); a.rotation.x = Math.PI / 2; a.scale.z = 1.4;
          const b = mesh(new T.TorusGeometry(p[2] + 0.05, 0.022, 8, 36), M('#a84fb0', { roughness: 0.35 }), p[0], 0.05 + i * 0.012, p[1], g, false); b.rotation.x = Math.PI / 2; b.scale.z = 2.4;
        });
        g.userData.h = 0.1; return g;
      },
      pickles() {
        const g = new T.Group();
        const tex = cap('pickle', (c, s) => { disc(c, s, '#5f8f2a'); c.fillStyle = '#b5cf62'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.4, 0, 7); c.fill(); c.fillStyle = '#d9e89a'; for (let i = 0; i < 9; i++) { const a = i * 0.7; c.beginPath(); c.ellipse(s / 2 + Math.cos(a) * s * 0.18, s / 2 + Math.sin(a) * s * 0.18, 3, 5.5, a, 0, 7); c.fill(); } });
        const side = M('#4f7d22', { roughness: 0.35 }), top = M('#ffffff', { map: tex, roughness: 0.22 });
        for (let i = 0; i < 6; i++) { const a = i * 1.047; mesh(new T.CylinderGeometry(0.27, 0.27, 0.05, 24), [side, top, top], Math.cos(a) * 0.58, 0.03 + (i % 2) * 0.02, Math.sin(a) * 0.58, g).rotation.z = (i % 3 - 1) * 0.06; }
        g.userData.h = 0.07; return g;
      },
      egg() {
        const g = new T.Group();
        mesh(blob(0.86, 0.11, 0.035, 1.3), M('#fffdf6', { roughness: 0.3 }), 0, 0.02, 0, g);
        const y = mesh(new T.SphereGeometry(0.3, 28, 18), M('#ffab12', { roughness: 0.08 }), 0.08, 0.06, 0.04, g); y.scale.y = 0.52;
        g.userData.h = 0.13; return g;
      },
      avocado() {
        const g = new T.Group();
        for (let i = 0; i < 5; i++) {
          const s = new T.Group();
          const flesh = mesh(new T.TorusGeometry(0.5, 0.085, 10, 24, 2.5), M('#c9de7a', { roughness: 0.45 }), 0, 0, 0, s); flesh.scale.z = 0.7;
          const skin = mesh(new T.TorusGeometry(0.56, 0.035, 8, 24, 2.5), M('#35571f', { roughness: 0.6 }), 0, 0, 0, s, false); skin.scale.z = 1.2;
          s.rotation.x = -Math.PI / 2; s.rotation.z = -0.3;
          s.position.set(-0.62 + i * 0.3, 0.06 + i * 0.006, 0.3 - i * 0.03);
          g.add(s);
        }
        g.userData.h = 0.12; return g;
      },
      ketchup() { const g = new T.Group(); mesh(blob(0.8, 0.14, 0.022, 0.4), M('#c4160f', { roughness: 0.07 }), 0, 0.012, 0, g); g.userData.h = 0.05; return g; },
      mustard() { const g = new T.Group(); mesh(blob(0.78, 0.15, 0.022, 2.1), M('#f0bc12', { roughness: 0.1 }), 0, 0.012, 0, g); g.userData.h = 0.05; return g; },
      pancake() {
        const g = new T.Group();
        mesh(lathe([[0, 0], [0.98, 0], [1.1, 0.06], [1.13, 0.14], [1.08, 0.22], [0.98, 0.26], [0, 0.26]]), M('#ecc27a', { roughness: 0.7 }), 0, 0, 0, g);
        const top = mesh(new T.CircleGeometry(1.03, 48), M('#ffffff', { roughness: 0.6, map: cap('pancake', (c, s) => { const gr = c.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s / 2); gr.addColorStop(0, '#b9722c'); gr.addColorStop(0.75, '#c98538'); gr.addColorStop(1, '#e7b566'); c.fillStyle = gr; c.fillRect(0, 0, s, s); speckle(c, s, ['rgba(120,66,20,.35)', 'rgba(236,190,120,.4)'], 260, 3.2); }) }), 0, 0.262, 0, g, false);
        top.rotation.x = -Math.PI / 2;
        g.userData.h = 0.26; return g;
      },
      butter() {
        const g = new T.Group();
        mesh(blob(0.42, 0.16, 0.012, 3), M('#ffe58a', { roughness: 0.05, transparent: true, opacity: 0.85 }), 0, 0.008, 0, g, false);
        const b = mesh(new T.BoxGeometry(0.36, 0.13, 0.36), M('#ffe27a', { roughness: 0.25 }), 0, 0.08, 0, g); b.rotation.y = 0.5;
        g.userData.h = 0.15; return g;
      },
      banana() {
        const g = new T.Group();
        const tex = cap('banana', (c, s) => { disc(c, s, '#f3dc8c'); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.4, 0, 7); c.fill(); c.fillStyle = '#b89a52'; for (let i = 0; i < 3; i++) { const a = i * 2.094; c.beginPath(); c.arc(s / 2 + Math.cos(a) * s * 0.09, s / 2 + Math.sin(a) * s * 0.09, 3, 0, 7); c.fill(); } });
        const side = M('#f1dc92', { roughness: 0.6 }), top = M('#ffffff', { map: tex, roughness: 0.5 });
        for (let i = 0; i < 7; i++) { const a = i * 0.898, r = i === 6 ? 0 : 0.55; mesh(new T.CylinderGeometry(0.2, 0.2, 0.07, 22), [side, top, top], Math.cos(a) * r, 0.04 + (i % 2) * 0.015, Math.sin(a) * r, g).rotation.z = (i % 3 - 1) * 0.08; }
        g.userData.h = 0.09; return g;
      },
      strawberries() {
        const g = new T.Group();
        const body = lathe([[0, 0], [0.07, 0.03], [0.15, 0.12], [0.2, 0.24], [0.19, 0.32], [0.12, 0.38], [0, 0.39]], 20);
        const red = M('#d81f2a', { roughness: 0.22 }), seed = M('#ffe08a', { roughness: 0.5 }), leaf = M('#3f9a3a', { roughness: 0.6 });
        [[-0.42, 0.2, 0.5], [0.45, 0.22, -0.6], [0.02, -0.45, 2.2], [0.05, 0.0, 1.1]].forEach((p, i) => {
          const s = new T.Group();
          mesh(body, red, 0, 0, 0, s);
          for (let k = 0; k < 14; k++) { const a = k * 2.4, y = 0.07 + (k % 5) * 0.06, r = 0.2 * Math.min(1, y / 0.24) * 0.98; mesh(new T.SphereGeometry(0.012, 5, 4), seed, Math.cos(a) * r, y, Math.sin(a) * r, s, false); }
          for (let k = 0; k < 5; k++) { const a = k * 1.2566; const l = mesh(new T.ConeGeometry(0.045, 0.16, 5), leaf, Math.cos(a) * 0.08, 0.39, Math.sin(a) * 0.08, s, false); l.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); }
          s.position.set(p[0], i === 3 ? 0.2 : 0.17, p[1]); s.rotation.set(i === 3 ? Math.PI : 1.9, p[2], 0.3);
          if (i === 3) s.position.y = 0.42;
          g.add(s);
        });
        g.userData.h = 0.3; return g;
      },
      blueberries() {
        const g = new T.Group(), m = M('#34438f', { roughness: 0.42 }), dark = M('#1c2452', { roughness: 0.7 });
        for (let i = 0; i < 11; i++) {
          const a = i * 2.4, r = i < 8 ? 0.34 + (i % 3) * 0.16 : 0.12, y = i < 8 ? 0.11 : 0.28;
          const b = mesh(new T.SphereGeometry(0.115, 16, 12), m, Math.cos(a) * r, y, Math.sin(a) * r, g);
          const cr = mesh(new T.TorusGeometry(0.03, 0.012, 5, 8), dark, 0, 0.108, 0, b, false); cr.rotation.x = Math.PI / 2;
          b.rotation.set(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6);
        }
        g.userData.h = 0.22; return g;
      },
      cream() {
        const g = new T.Group(), m = M('#fffaf0', { roughness: 0.55 });
        for (let i = 0; i < 6; i++) { const r = 0.5 - i * 0.075; const t = mesh(new T.TorusGeometry(r, 0.12 - i * 0.008, 10, 28), m, 0, 0.1 + i * 0.1, 0, g); t.rotation.x = Math.PI / 2; t.rotation.z = i * 0.7; }
        const tip = mesh(new T.ConeGeometry(0.1, 0.24, 14), m, 0.02, 0.78, 0, g); tip.rotation.z = -0.25;
        g.userData.h = 0.5; return g;
      },
      syrup() {
        const g = new T.Group(), m = M('#b35a12', { roughness: 0.04, transparent: true, opacity: 0.86 });
        mesh(blob(0.86, 0.13, 0.018, 5), m, 0, 0.01, 0, g, false);
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; const d = mesh(new T.SphereGeometry(0.09, 12, 10), m, Math.cos(a) * 1.02, -0.08, Math.sin(a) * 1.02, g, false); d.scale.y = 2 + (i % 2); }
        g.userData.h = 0.04; return g;
      },
      chocolate() {
        const g = new T.Group(), m = M('#4a2412', { roughness: 0.12 });
        mesh(blob(0.84, 0.15, 0.02, 7), m, 0, 0.01, 0, g, false);
        for (let i = 0; i < 4; i++) { const a = i * 1.5 + 1; const d = mesh(new T.SphereGeometry(0.09, 12, 10), m, Math.cos(a) * 1.0, -0.07, Math.sin(a) * 1.0, g, false); d.scale.y = 1.8 + (i % 2); }
        g.userData.h = 0.04; return g;
      },
    };
    function build(word, bottom) {
      const g = BUILD[word === 'bun' ? (bottom ? 'bunB' : 'bunT') : word]();
      g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
      return g;
    }
    // tray pictures, drawn once from the real models
    const thumbs = {};
    (function () {
      const sc = new T.Scene();
      sc.environment = envTex;
      sc.add(new T.HemisphereLight(0xffffff, 0xb08a6a, envTex ? 0.3 : 0.9));
      const d = new T.DirectionalLight(0xfff4e0, 1.1); d.position.set(-2, 6, 4); sc.add(d);
      const cam = new T.PerspectiveCamera(30, 1, 0.1, 30);
      renderer.setPixelRatio(1); renderer.setSize(176, 176, false);
      for (const w of Object.keys(WORDS)) {
        const g = build(w, false);
        sc.add(g);
        const hh = g.userData.h;
        cam.position.set(0, 2.6 + hh, 4.3); cam.lookAt(0, hh * 0.45, 0);
        renderer.render(sc, cam);
        try { thumbs[w] = renderer.domElement.toDataURL('image/png'); } catch (e) { thumbs[w] = ''; }
        sc.remove(g);
      }
      A.fit();
    })();

    // ----- the order -----
    const S = { level: 0, order: [], at: 0, state: 'pick', hearts: 3, score: 0, patience: 1, total: 20, cur: null, curWord: '', t: 0, cx: 0, top: 0, layers: [], slide: 0, served: 0, lean: 0, wob: 0, options: [], hop: 0, combo: 0 };
    const ticket = document.createElement('div'); ticket.className = 'f-ticket';
    const tray = document.createElement('div'); tray.className = 'f-tray';
    const tip = document.createElement('div'); tip.className = 'f-drop'; tip.textContent = 'נגיעה במסך — להפיל'; tip.style.display = 'none';
    ctx.ui.appendChild(ticket); ctx.ui.appendChild(tray); ctx.ui.appendChild(tip);
    function pickN(arr, n) { const a = arr.slice(); const out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return out; }
    function newOrder() {
      const extra = Math.min(5, 1 + Math.floor(S.level / 2));
      if (pancakes && rnd() < 0.42) S.order = ['pancake', 'pancake'].concat(S.level > 3 ? ['pancake'] : [], pickN(TOPS, Math.min(4, extra)));
      else S.order = ['bun', 'burger'].concat(pickN(FILL, extra), ['bun']);
      S.at = 0; S.cx = 0; S.top = 0; S.lean = 0;
      S.total = S.order.length * Math.max(4.6, 8.5 - S.level * 0.35) + 4;
      S.patience = 1;
      nextLayer();
    }
    function drawTicket() {
      ticket.innerHTML = '<h4>ORDER #' + (S.served + 1) + '</h4><ol>' + S.order.map((w, i) => '<li class="' + (i < S.at ? 'done' : (i === S.at ? 'now' : '')) + '">' + w + '</li>').join('') + '</ol><div class="f-pat" id="fPat"><i></i></div>';
    }
    function drawTray() {
      tray.className = 'f-tray' + (S.state === 'pick' ? '' : ' wait');
      tray.innerHTML = S.options.map(w => '<button data-w="' + w + '" aria-label="' + WORDS[w] + '"><img alt="" src="' + thumbs[w] + '"></button>').join('');
      Array.prototype.forEach.call(tray.querySelectorAll('button'), b => { b.onclick = () => choose(b.dataset.w, b); });
    }
    function nextLayer() {
      const want = S.order[S.at];
      const others = Object.keys(WORDS).filter(w => w !== want && (pancakes || TOPS.indexOf(w) < 0 && w !== 'pancake'));
      S.options = pickN([want].concat(pickN(others, 2)), 3);
      S.state = 'pick';
      drawTicket(); drawTray();
      tip.style.display = 'none';
    }
    function choose(w, btn) {
      if (S.state !== 'pick') return;
      const want = S.order[S.at];
      if (w !== want) {
        if (btn) btn.classList.add('bad');
        S.patience -= 0.12; S.combo = 0;
        ctx.toast(w, 'bad', WORDS[w] + ' — זה לא ' + want);
        Sfx.wrong();
        setTimeout(() => { if (btn) btn.classList.remove('bad'); }, 350);
        return;
      }
      ctx.say(want);
      hang(want);
    }
    function hang(word) {
      const g = build(word, S.at === 0);
      g.traverse(o => { if (o.isMesh && o.castShadow !== false) o.castShadow = true; });
      S.cur = g; S.curWord = word; S.t = rnd() * 6;
      g.position.set(0, S.top + 2.6, 0);
      stackG.add(g);
      S.state = 'swing';
      drawTray();
      tip.style.display = S.served === 0 && S.at < 2 ? '' : 'none';
    }
    function loseHeart(msg) {
      S.hearts--; S.combo = 0;
      Sfx.wrong(); Sfx.buzz(100);
      if (msg) ctx.toast(msg, 'bad');
      if (S.hearts <= 0) { S.state = 'end'; tray.className = 'f-tray wait'; ctx.over(); }
    }
    function landed() {
      const g = S.cur, e = g.position.x - S.cx, miss = Math.abs(e) > 1.12 && S.at > 0 || Math.abs(g.position.x) > 1.5;
      if (miss) {
        S.fallen = { g, vx: Math.sign(e || 1) * 2.6, vy: 2, t: 0 };
        S.cur = null;
        loseHeart('אופס, נפל!');
        if (S.hearts > 0) setTimeout(() => { if (S.state !== 'end' && S.state !== 'serve') hang(S.curWord); }, 650);
        S.state = S.hearts > 0 ? 'wait' : 'end';
        return;
      }
      const perfect = Math.abs(e) < 0.13;
      g.position.y = S.top;
      S.layers.push({ g, sq: 1 });
      S.top += g.userData.h;
      S.lean += e; S.cx = g.position.x; S.wob = Math.min(1, Math.abs(e) * 0.9 + 0.25);
      S.combo = perfect ? S.combo + 1 : 0;
      const pts = (10 + Math.round((1 - Math.abs(e) / 1.12) * 10) + (perfect ? 10 : 0)) * (gold ? 2 : 1);
      S.score += pts;
      if (perfect) { Sfx.tone(880, 0, 0.12, 'triangle', 0.1); Sfx.tone(1320, 0.07, 0.2, 'triangle', 0.09); fx.burst({ x: g.position.x, y: S.top + 0.2, z: 0.6 }, 0xfff2a8, 8, 3); ctx.toast(S.combo > 1 ? 'מושלם ×' + S.combo : 'מושלם!', 'gold'); }
      else Sfx.tone(180, 0, 0.12, 'sine', 0.12, 90);
      S.cur = null; S.at++;
      if (S.at >= S.order.length) serve(); else nextLayer();
    }
    function serve() {
      S.state = 'serve'; S.slide = 0; S.served++;
      const bonus = Math.round((20 + S.patience * 30) * (gold ? 2 : 1));
      S.score += bonus; S.hop = 0.6;
      Sfx.win();
      ctx.toast('Order up!', 'good', '+' + bonus);
      tray.className = 'f-tray wait';
    }
    function clearStack() { S.layers.forEach(l => stackG.remove(l.g)); S.layers = []; if (S.cur) { stackG.remove(S.cur); S.cur = null; } }
    let dist = 12, time = 0;
    function resize(aspect) { camera.fov = 40; dist = Math.max(8.5, 2.45 / (Math.tan(20 * Math.PI / 180) * aspect)); }
    const camY = { v: 2.2 };

    const api = {
      sun, resize,
      score() { return S.score; },
      tap() {
        if (S.state !== 'swing' || !S.cur) return;
        S.state = 'fall'; S.vy = 0;
        tip.style.display = 'none';
        Sfx.tone(520, 0, 0.1, 'sine', 0.06, 260);
      },
      revive() { S.hearts = 2; S.patience = 1; S.state = 'wait'; clearStack(); S.level = Math.max(0, S.level - 1); newOrder(); },
      /** Plays by itself (used by the browser test). */
      bot() {
        if (S.state === 'pick') choose(S.order[S.at], null);
        else if (S.state === 'swing' && S.cur && Math.abs(S.cur.position.x - S.cx) < 0.09) api.tap();
      },
      update(dt) {
        time += dt;
        if (S.state !== 'serve' && S.state !== 'end') {
          S.patience -= dt / S.total;
          if (S.patience <= 0) {
            loseHeart('הלקוח לא חיכה…');
            if (S.hearts > 0) { S.state = 'serve'; S.slide = 0; S.served++; }
          }
        }
        const bar = ticket.querySelector('#fPat');
        if (bar) { bar.firstChild.style.width = Math.max(0, Math.round(S.patience * 100)) + '%'; bar.className = 'f-pat' + (S.patience < 0.3 ? ' low' : ''); }
        if (S.state === 'swing' && S.cur) {
          S.t += dt * Math.min(3.5, 1.5 + S.level * 0.13) * (steady ? 0.68 : 1);
          S.cur.position.x = S.cx * 0.5 + Math.sin(S.t) * 1.75;
          S.cur.position.y = S.top + 2.6 + Math.sin(S.t * 2) * 0.05;
          S.cur.rotation.z = Math.cos(S.t) * 0.06;
        } else if (S.state === 'fall' && S.cur) {
          S.vy -= 30 * dt; S.cur.position.y += S.vy * dt; S.cur.rotation.z *= 0.8;
          if (S.cur.position.y <= S.top) landed();
        }
        if (S.fallen) {
          const f = S.fallen; f.t += dt; f.vy -= 20 * dt;
          f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.rotation.z -= f.vx * dt * 1.4;
          if (f.t > 0.9) { stackG.remove(f.g); S.fallen = null; }
        }
        // landing squash and a little sway of the whole stack
        for (const l of S.layers) { if (l.sq > 0) { l.sq = Math.max(0, l.sq - dt * 5); l.g.scale.y = 1 - Math.sin(l.sq * Math.PI) * 0.22; } }
        S.wob = Math.max(0, S.wob - dt * 1.2);
        stackG.rotation.z = Math.sin(time * 9) * 0.02 * S.wob;
        if (S.state === 'serve') {
          S.slide += dt;
          const k = S.slide / 0.9;
          plateG.position.x = k < 0.5 ? -Math.pow(k * 2, 2) * 9 : (1 - Math.pow((k - 0.5) * 2, 0.5)) * 9;
          if (k >= 0.5 && S.layers.length) clearStack();
          if (k >= 1) { plateG.position.x = 0; S.level++; newOrder(); }
        }
        S.hop = Math.max(0, S.hop - dt);
        pal.position.y = -1.2 + Math.sin((0.6 - S.hop) / 0.6 * Math.PI) * (S.hop > 0 ? 0.7 : 0);
        A.palMove(pal, time * 2.6, 0.3);
        pal.rotation.y = Math.sin(time * 0.7) * 0.2 - 0.25;
        const want = 1.5 + S.top * 0.75;
        camY.v += (want - camY.v) * Math.min(1, dt * 3);
        camera.position.set(0, camY.v + dist * 0.3, dist);
        camera.lookAt(0, camY.v, 0);
        sun.target.position.set(0, S.top, 0);
        ctx.score(S.score);
        let hearts = '';
        for (let i = 0; i < 3; i++) hearts += '<span style="opacity:' + (i < S.hearts ? 1 : 0.25) + ';padding:2px 5px">' + ctx.I.heart + '</span>';
        ctx.buffs(hearts);
      },
    };
    newOrder();
    return api;
  }

  window.ArcadeGames = window.ArcadeGames || {};
  window.ArcadeGames.food = {
    title: 'המנה מוכנה!', desc: 'קוראים את ההזמנה באנגלית ובונים את המנה.', unit: 'נקודות', overTitle: 'המסעדה נסגרה',
    hint: 'בוחרים מרכיב לפי ההזמנה', create,
  };
})();
