/* 「우리 집 3D 파티」 월드 빌더 — 놀이공원 섬 보드맵 · 클라우드 파티 스테이지 · 동물광장 · 시상식 */
(function () {
  const T = THREE;
  const TAU = Math.PI * 2;
  const W = {};

  function rng(seed) { return M3.rng(seed); }

  /* =========================================================
     1) 놀이공원 섬 보드맵 (승인 시안 계승)
  ========================================================= */
  W.board = function (renderer) {
    const scene = new T.Scene();
    scene.background = M3.bgTexture(
      [[0, '#69cbfa'], [0.45, '#a5e3ff'], [0.78, '#dcf5ff'], [1, '#fff3e2']],
      [
        { x: 0.18, y: 0.06, r: 0.42, c0: 'rgba(255,252,225,0.85)', c1: 'rgba(255,252,225,0)' },
        { x: 0.86, y: 0.2, r: 0.4, c0: 'rgba(255,255,255,0.5)', c1: 'rgba(255,255,255,0)' }
      ]
    );
    scene.environment = M3.studioEnv(renderer, { top: '#fffaf0', mid: '#d8f1ff', bot: '#9fd4e8' });
    M3.lights(scene, { key: 2.75, keyX: -5.5, keyY: 11.5, keyZ: 7.8, hemi: 0.5, sky: 0xfff6e6, ground: 0x9fd6e6, fill: 0.5, rim: 0.55, shadowSize: 11.5 });
    const rnd = rng(20270102);

    /* 바다 */
    const seaMat = new T.MeshStandardMaterial({ color: 0x2bb3dd, roughness: 0.3, metalness: 0.0, envMapIntensity: 0.55 });
    M3.add(scene, new T.CircleGeometry(95, 64), seaMat, [0, -0.62, 0], { rot: [-Math.PI / 2, 0, 0], cast: false });
    M3.add(scene, new T.RingGeometry(40, 95, 64), new T.MeshBasicMaterial({ color: 0x4ec4e4 }), [0, -0.615, 0], { rot: [-Math.PI / 2, 0, 0], cast: false, recv: false });
    const waveMat = new T.MeshBasicMaterial({ color: 0xdff9ff, transparent: true, opacity: 0.62, depthWrite: false });
    const waveGeo = new T.TorusGeometry(1, 0.09, 6, 14, Math.PI * 0.72);
    for (let i = 0; i < 30; i++) {
      const a = rnd() * TAU, rr = 10.6 + rnd() * 18;
      const x = Math.cos(a) * rr * 1.18, z = Math.sin(a) * rr * 0.92;
      const w = 0.45 + rnd() * 0.7;
      const m = new T.Mesh(waveGeo, waveMat);
      m.position.set(x, -0.585, z);
      m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * TAU;
      m.scale.set(w, 1, w * 0.6);
      scene.add(m);
    }

    /* 섬 */
    const ZS = 0.72;
    const foamMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
    const foam = (rx, tube, op) => {
      const m = new T.Mesh(new T.TorusGeometry(rx, tube, 8, 96), foamMat.clone());
      m.material.opacity = op;
      m.rotation.x = -Math.PI / 2; m.scale.set(1, ZS, 1); m.position.y = -0.59;
      scene.add(m);
    };
    foam(9.02, 0.07, 0.92); foam(9.55, 0.05, 0.55); foam(10.25, 0.045, 0.32);

    const island = new T.Group();
    island.scale.set(1, 1, ZS);
    scene.add(island);
    const grassTex = M3.canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#83d47c'; g.fillRect(0, 0, w, h);
      const cols = ['#9ae691', '#77cc74', '#a9ee9c', '#6fc271', '#8fdd88', '#7bd07b'];
      for (let i = 0; i < 380; i++) {
        const x = rnd() * w, y = rnd() * h, r = 16 + rnd() * 64;
        g.globalAlpha = 0.32 + rnd() * 0.38;
        g.fillStyle = cols[i % cols.length];
        g.beginPath(); g.ellipse(x, y, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    });
    const grassTopMat = new T.MeshStandardMaterial({ map: grassTex, roughness: 0.92, envMapIntensity: 0.42 });
    const grassSideMat = P3.std('#70cd77', { roughness: 0.9 });
    const islandTop = new T.Mesh(new T.CylinderGeometry(8.8, 8.6, 0.46, 80), [grassSideMat, grassTopMat, grassSideMat]);
    islandTop.position.y = -0.23; islandTop.castShadow = true; islandTop.receiveShadow = true;
    island.add(islandTop);
    M3.add(island, new T.TorusGeometry(8.74, 0.24, 14, 90), grassSideMat, [0, -0.07, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    M3.add(island, new T.TorusGeometry(8.76, 0.17, 12, 90), P3.std('#fdf0cd', { roughness: 0.9 }), [0, -0.42, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    M3.add(island, new T.CylinderGeometry(8.8, 8.2, 0.8, 80), P3.std('#f3dba0', { roughness: 0.92 }), [0, -0.82, 0], { cast: false });

    /* 중앙 광장 */
    const plazaTex = M3.canvasTex(1024, 1024, (g, w, h) => {
      const c = w / 2;
      g.fillStyle = '#fdf0d8'; g.fillRect(0, 0, w, h);
      for (let i = 8; i >= 1; i--) {
        g.beginPath(); g.arc(c, c, i * 62, 0, TAU);
        g.fillStyle = i % 2 ? '#fbe7c6' : '#fff3df'; g.fill();
        g.lineWidth = 5; g.strokeStyle = '#f0d6ac'; g.stroke();
      }
      g.strokeStyle = 'rgba(240,214,172,0.55)'; g.lineWidth = 4;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * TAU;
        g.beginPath(); g.moveTo(c + Math.cos(a) * 62, c + Math.sin(a) * 62); g.lineTo(c + Math.cos(a) * 496, c + Math.sin(a) * 496); g.stroke();
      }
      g.beginPath(); g.arc(c, c, 60, 0, TAU); g.fillStyle = '#ffe7a6'; g.fill();
      g.lineWidth = 12; g.strokeStyle = '#f6c34e'; g.stroke();
    });
    const plaza = new T.Mesh(new T.CylinderGeometry(3.06, 3.1, 0.07, 72), [P3.std('#f1d8ae', { roughness: 0.9 }), new T.MeshStandardMaterial({ map: plazaTex, roughness: 0.86, envMapIntensity: 0.4 }), P3.std('#f1d8ae')]);
    plaza.position.set(0.05, 0.035, -0.25); plaza.receiveShadow = true; plaza.castShadow = false;
    scene.add(plaza);

    /* 22칸 길 타일 */
    const PATH = { rx: 5.85, rz: 4.25, n: 22 };
    function pathP(t) {
      const m = 1 + 0.09 * Math.sin(2 * t + 0.55) + 0.038 * Math.sin(5 * t + 1.1);
      return [PATH.rx * Math.cos(t) * m, PATH.rz * Math.sin(t) * m];
    }
    const TYPES = ['star', 'coin', 'trap', 'coin', 'event', 'minigame', 'coin', 'event', 'trap', 'star', 'coin', 'minigame', 'coin', 'trap', 'coin', 'event', 'minigame', 'coin', 'trap', 'star', 'coin', 'event'];
    const TDEF = {
      coin: { body: '#2b8ae0', top: '#5cc4ff' },
      trap: { body: '#d24141', top: '#ff7070' },
      star: { body: '#e09a12', top: '#ffd358' },
      event: { body: '#20a464', top: '#5fe09c' },
      minigame: { body: '#e67616', top: '#ffad52' }
    };
    const checkerTex = M3.canvasTex(96, 64, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3b3f52';
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) g.fillRect(i * w / 5, j * h / 3, w / 5 + 1, h / 3 + 1);
    });
    const plusTex = M3.canvasTex(192, 128, (g, w, h) => {
      g.font = '400 86px JuaK, PretendardK, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 20; g.strokeStyle = '#1a5fae'; g.lineJoin = 'round';
      g.strokeText('+3', w / 2, h / 2 + 2);
      g.fillStyle = '#ffffff';
      g.fillText('+3', w / 2, h / 2 + 2);
    });
    function labelSprite(tex, w, h) {
      const m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const s = new T.Sprite(m); s.scale.set(w, h, 1); s.renderOrder = 4;
      return s;
    }
    function tileIcon(type, parent) {
      const y0 = 0.262;
      if (type === 'coin') {
        const c = P3.makeCoin(0.215); c.position.set(0, y0 + 0.235, 0.0); c.rotation.y = -0.18; parent.add(c);
        const s = labelSprite(plusTex, 0.66, 0.44); s.position.set(0, y0 + 0.68, 0); parent.add(s);
        const gl = M3.sparkleSprite('#fff3b0', 0.34, 0.95); gl.position.set(0.22, y0 + 0.3, 0.14); parent.add(gl);
      } else if (type === 'trap') {
        const mat = P3.gloss('#a81f33', { roughness: 0.3, clearcoat: 0.6 });
        for (let i = 0; i < 3; i++) {
          const a = Math.PI / 2 + i * TAU / 3;
          M3.add(parent, new T.ConeGeometry(0.13, 0.36, 14), mat, [Math.cos(a) * 0.21, y0 + 0.18, Math.sin(a) * 0.21]);
        }
        M3.add(parent, new T.SphereGeometry(0.1, 14, 12), P3.std('#5d1220', { roughness: 0.4 }), [0, y0 + 0.1, 0]);
      } else if (type === 'star') {
        const s = P3.makeStar(0.25, '#ffd23f', { metal: 0.7 });
        s.position.set(0, y0 + 0.32, 0); s.rotation.x = -0.45; s.rotation.z = 0.15; parent.add(s);
        const gl = M3.glowSprite('#ffe27a', 0.8, 0.4); gl.position.set(0, y0 + 0.32, -0.12); parent.add(gl);
      } else if (type === 'event') {
        const box = P3.gloss('#fff4f9', { roughness: 0.3 });
        M3.add(parent, M3.rboxGeo(0.4, 0.3, 0.4, 0.08, 0.03), box, [0, y0 + 0.15, 0]);
        const rib = P3.gloss('#ff74b0', { roughness: 0.3 });
        M3.add(parent, new T.BoxGeometry(0.42, 0.31, 0.13), rib, [0, y0 + 0.15, 0]);
        M3.add(parent, new T.BoxGeometry(0.13, 0.31, 0.42), rib, [0, y0 + 0.15, 0]);
        [-1, 1].forEach((s) => M3.add(parent, new T.SphereGeometry(0.09, 12, 10), rib, [s * 0.1, y0 + 0.36, 0], { scale: [1.2, 0.72, 0.5], rot: [0, 0, s * 0.5] }));
        M3.add(parent, new T.SphereGeometry(0.055, 10, 8), P3.gold(), [0, y0 + 0.35, 0.03]);
      } else if (type === 'minigame') {
        M3.add(parent, new T.CylinderGeometry(0.024, 0.024, 0.66, 8), P3.gloss('#ffffff', { roughness: 0.4 }), [-0.12, y0 + 0.33, 0]);
        const flag = new T.Mesh(new T.BoxGeometry(0.38, 0.26, 0.03), new T.MeshStandardMaterial({ map: checkerTex, roughness: 0.62 }));
        flag.position.set(0.08, y0 + 0.5, 0); flag.castShadow = true; parent.add(flag);
        M3.add(parent, new T.SphereGeometry(0.05, 10, 8), P3.gold(), [-0.12, y0 + 0.69, 0]);
      }
    }

    const tiles = [];
    for (let i = 0; i < PATH.n; i++) {
      const t = i * TAU / PATH.n;
      const p = pathP(t);
      const pe = pathP(t + 0.004), pm = pathP(t - 0.004);
      const rotY = Math.atan2(-(pe[1] - pm[1]), pe[0] - pm[0]);
      const type = TYPES[i], d = TDEF[type];
      const g = new T.Group();
      g.position.set(p[0], 0, p[1]); g.rotation.y = rotY;
      scene.add(g);
      M3.add(g, M3.rboxGeo(1.08, 0.2, 1.08, 0.22, 0.055), P3.gloss(d.body, { roughness: 0.34, clearcoat: 0.5 }), [0, 0.1, 0]);
      M3.add(g, M3.rboxGeo(0.92, 0.08, 0.92, 0.16, 0.03), P3.gloss(d.top, { roughness: 0.26, clearcoat: 0.9 }), [0, 0.225, 0]);
      tileIcon(type, g);
      tiles.push({ g, x: p[0], z: p[1], type, i, rotY, pulse: 0, baseY: 0 });
    }

    /* 어트랙션: 분수 */
    function makeFountain() {
      const g = new T.Group();
      const stone = P3.gloss('#fff4e4', { roughness: 0.42, clearcoat: 0.5 });
      const edge = P3.gloss('#cdeee6', { roughness: 0.34, clearcoat: 0.65 });
      M3.add(g, new T.CylinderGeometry(1.04, 1.1, 0.3, 40), stone, [0, 0.15, 0]);
      M3.add(g, new T.TorusGeometry(1.04, 0.085, 12, 40), edge, [0, 0.31, 0], { rot: [Math.PI / 2, 0, 0] });
      const water = new T.MeshPhysicalMaterial({ color: 0x3fcbf7, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1, emissive: 0x0a4d6b, emissiveIntensity: 0.28 });
      M3.add(g, new T.CylinderGeometry(0.95, 0.95, 0.06, 40), water, [0, 0.31, 0], { cast: false });
      M3.add(g, M3.lathe([[0.32, 0.3], [0.22, 0.42], [0.14, 0.62], [0.2, 0.82], [0.36, 0.93], [0.3, 1.0]], 28), stone, [0, 0, 0]);
      M3.add(g, new T.CylinderGeometry(0.56, 0.34, 0.14, 32), edge, [0, 1.04, 0]);
      M3.add(g, new T.CylinderGeometry(0.5, 0.5, 0.05, 32), water, [0, 1.1, 0], { cast: false });
      M3.add(g, new T.SphereGeometry(0.15, 16, 12), water, [0, 1.3, 0]);
      M3.add(g, M3.starGeo(0.18, 0.085, 0.09), P3.gold(), [0, 1.64, 0], { cast: false });
      const dropMat = new T.MeshPhysicalMaterial({ color: 0xaeeaff, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.15, emissive: 0x1d7fa3, emissiveIntensity: 0.22 });
      const dg = new T.SphereGeometry(1, 8, 6);
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8 + 0.3;
        for (let j = 0; j < 6; j++) {
          const t = j / 5;
          const rr = 0.78 * Math.sin(t * Math.PI * 0.5);
          const yy = Math.max(0.36, 1.3 - 1.05 * t * t + 0.42 * Math.sin(t * Math.PI));
          const s = 0.05 + 0.032 * (1 - t);
          M3.add(g, dg, dropMat, [Math.cos(a) * rr, yy, Math.sin(a) * rr], { scale: [s, s * 1.3, s], cast: false, recv: false });
        }
      }
      return g;
    }
    const fountain = makeFountain();
    fountain.position.set(0.5, 0.07, 1.02);
    fountain.scale.setScalar(0.95);
    scene.add(fountain);

    /* 대관람차 */
    function makeFerrisWheel() {
      const g = new T.Group();
      const frame = P3.gloss('#ffd0e2', { roughness: 0.35, clearcoat: 0.6 });
      const cream = P3.gloss('#fff6e9', { roughness: 0.4 });
      const rimMat = P3.gloss('#ff7fae', { roughness: 0.24, clearcoat: 0.9 });
      const wheelR = 1.32, hubY = 1.98;
      M3.add(g, M3.rboxGeo(2.0, 0.16, 1.08, 0.22, 0.05), cream, [0, 0.08, 0]);
      P3.between(g, [-0.68, 0.14, 0.0], [0, hubY, 0], 0.085, 0.11, frame, 12);
      P3.between(g, [0.68, 0.14, 0.0], [0, hubY, 0], 0.085, 0.11, frame, 12);
      P3.between(g, [-0.48, 1.05, 0], [0.48, 1.05, 0], 0.05, 0.05, frame, 10);
      const w = new T.Group(); w.position.set(0, hubY, 0); g.add(w);
      g.userData.wheel = w;
      M3.add(w, new T.TorusGeometry(wheelR, 0.075, 12, 48), rimMat, [0, 0, 0.075]);
      M3.add(w, new T.TorusGeometry(wheelR, 0.075, 12, 48), rimMat, [0, 0, -0.075]);
      M3.add(w, new T.TorusGeometry(wheelR * 0.6, 0.045, 10, 40), P3.gloss('#ffe27a', { roughness: 0.3 }), [0, 0, 0]);
      const cabCols = ['#7fe0b8', '#ffe073', '#7cc3ff', '#ff9d8f'];
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + 0.35;
        const gx = Math.cos(a) * wheelR, gy = Math.sin(a) * wheelR;
        P3.between(w, [0, 0, 0], [gx, gy, 0], 0.034, 0.034, cream, 8);
        const cab = new T.Group(); cab.position.set(gx, gy - 0.3, 0); w.add(cab);
        M3.add(cab, new T.CylinderGeometry(0.022, 0.022, 0.28, 8), cream, [0, 0.16, 0]);
        const cm = P3.gloss(cabCols[i % 4], { roughness: 0.3, clearcoat: 0.8 });
        M3.add(cab, M3.rboxGeo(0.36, 0.34, 0.34, 0.1, 0.04), cm, [0, -0.08, 0]);
        M3.add(cab, new T.ConeGeometry(0.27, 0.16, 4), cm, [0, 0.15, 0], { rot: [0, Math.PI / 4, 0] });
        M3.add(cab, new T.SphereGeometry(0.095, 12, 10), cream, [0, -0.05, 0.16], { scale: [1, 1, 0.35], cast: false });
        M3.add(cab, new T.SphereGeometry(0.07, 10, 8), cream, [0.17, -0.09, 0], { scale: [0.35, 1, 1], cast: false });
      }
      M3.add(w, new T.CylinderGeometry(0.23, 0.23, 0.36, 20), P3.gold(), [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
      M3.add(w, new T.SphereGeometry(0.125, 16, 12), P3.gloss('#ff5f97'), [0, 0, 0.21], { cast: false });
      M3.add(w, M3.starGeo(0.2, 0.095, 0.09), P3.gold(), [0, wheelR + 0.22, 0], { cast: false });
      return g;
    }
    const wheel = makeFerrisWheel();
    wheel.position.set(-3.1, 0.07, -1.5);
    wheel.rotation.y = 0.42;
    scene.add(wheel);

    /* 무지개 아치 */
    function makeArch() {
      const g = new T.Group();
      const cols = ['#ff7d7d', '#ffb45e', '#ffe066', '#7fe08f', '#6fb8ff', '#b28cff'];
      cols.forEach((c, i) => {
        const r = 1.52 - i * 0.185;
        M3.add(g, new T.TorusGeometry(r, 0.098, 10, 44, Math.PI), P3.gloss(c, { roughness: 0.3, clearcoat: 0.7 }), [0, 0, 0]);
      });
      const cloudM = P3.cloudMat();
      [-1.6, 1.6].forEach((x) => {
        const cl = new T.Group(); cl.position.set(x, 0.16, 0); g.add(cl);
        [[0, 0, 0, 0.42], [0.34, 0.03, 0.06, 0.3], [-0.34, 0.02, -0.04, 0.32], [0.04, 0.28, 0, 0.3], [0.24, 0.3, 0.02, 0.2]].forEach((p) => {
          M3.add(cl, new T.SphereGeometry(p[3], 14, 10), cloudM, [p[0], p[1], p[2]], { cast: false });
        });
      });
      M3.add(g, M3.starGeo(0.21, 0.1, 0.09), P3.gold(), [0, 1.86, 0.05], { cast: false });
      for (let i = 0; i < 5; i++) {
        const sp = M3.sparkleSprite(i % 2 ? '#fff6c0' : '#ffffff', 0.32, 0.95);
        const a = 0.35 + i * 0.6;
        sp.position.set(Math.cos(a) * 2.0, Math.sin(a) * 2.0 + 0.05, 0.2);
        g.add(sp);
      }
      return g;
    }
    const arch = makeArch();
    arch.position.set(3.1, 0.1, -1.6);
    arch.rotation.y = -0.32;
    arch.scale.setScalar(0.97);
    scene.add(arch);

    /* 황금 별 목표 */
    const goal = new T.Group();
    goal.position.set(-0.05, 0.07, -1.28);
    scene.add(goal);
    let starG;
    {
      const cream = P3.gloss('#fff3dc', { roughness: 0.4 });
      const warm = P3.gloss('#ffd98a', { roughness: 0.34, clearcoat: 0.6 });
      const gold = P3.gold();
      M3.add(goal, new T.CylinderGeometry(0.64, 0.74, 0.2, 36), cream, [0, 0.1, 0]);
      M3.add(goal, new T.CylinderGeometry(0.46, 0.56, 0.28, 36), warm, [0, 0.34, 0]);
      M3.add(goal, new T.CylinderGeometry(0.3, 0.4, 0.42, 32), cream, [0, 0.69, 0]);
      M3.add(goal, new T.TorusGeometry(0.44, 0.055, 12, 36), gold, [0, 0.48, 0], { rot: [Math.PI / 2, 0, 0] });
      M3.add(goal, new T.TorusGeometry(0.33, 0.05, 12, 32), gold, [0, 1.13, 0], { rot: [Math.PI / 2, 0, 0] });
      M3.add(goal, new T.CylinderGeometry(0.055, 0.075, 0.34, 12), gold, [0, 1.06, 0]);
      starG = new T.Group();
      starG.position.set(0, 1.94, 0.08);
      starG.rotation.z = -0.12;
      goal.add(starG);
      const starMat = new T.MeshPhysicalMaterial({ color: 0xffaa14, metalness: 0.66, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.15, emissive: 0x7a4300, emissiveIntensity: 0.24 });
      M3.add(starG, M3.starGeo(0.74, 0.35, 0.28, 0.07), starMat, [0, 0, 0]);
      M3.add(starG, new T.TorusGeometry(1.04, 0.035, 10, 56), gold, [0, 0, -0.2], { cast: false });
      const glow = M3.glowSprite('#ffd964', 2.5, 0.32); glow.position.set(0, 0, -0.5); starG.add(glow);
      [[-0.98, 0.56, 0.3, 0.5], [0.94, 0.5, 0.3, 0.42], [0.76, -0.64, 0.35, 0.4], [-0.86, -0.52, 0.3, 0.46], [0.08, 0.98, 0.35, 0.54], [-0.12, -0.98, 0.3, 0.4]].forEach((s, i) => {
        const sp = M3.sparkleSprite(i % 2 ? '#fffbe0' : '#ffe27a', s[3], 1);
        sp.position.set(s[0], s[1], s[2]); starG.add(sp);
      });
      const label = P3.pillSprite('★ 목표!', '#ffe066', '#ffb020', { w: 1.32, size: 66 });
      label.position.set(0, 3.18, 0.1);
      goal.add(label);
    }

    /* 나무·덤불·꽃 */
    [[-7.15, 0.8, 0.5, 1.0], [7.55, 0.35, 0.62, -0.8], [6.45, 4.02, 0.52, 0.6], [-6.42, 4.08, 0.5, -0.6], [4.15, -4.95, 0.58, 0.9], [-4.35, -4.9, 0.55, -0.9]].forEach((p, i) => {
      const t = P3.makePalm({ h: 2.75 + (i % 2) * 0.3, lean: p[2] * 1.05 });
      t.position.set(p[0], 0, p[1]);
      t.rotation.y = p[3] * 0.5 + i * 0.9;
      scene.add(t);
    });
    [[7.55, -2.45, 1.12], [-7.55, -1.7, 1.04], [1.55, -5.45, 1.0], [-1.75, -5.5, 1.08], [6.35, 3.3, 0.86], [-6.5, 3.15, 0.9]].forEach((p) => {
      const t = P3.makePine({ s: p[2] });
      t.position.set(p[0], 0, p[1]);
      t.rotation.y = p[0] * 1.7;
      scene.add(t);
    });
    const bushMat = P3.std('#54c874', { roughness: 0.85 });
    const bushMat2 = P3.std('#6fda8a', { roughness: 0.85 });
    [[-2.45, -4.5, 0.9], [2.95, -4.45, 0.8], [7.25, 2.15, 0.72], [-7.0, 2.6, 0.8], [1.15, 5.35, 0.72], [-3.9, 1.15, 0.65], [4.15, 1.65, 0.6], [7.0, -0.9, 0.7], [-6.95, -0.5, 0.72]].forEach((b, i) => {
      const g = new T.Group(); g.position.set(b[0], 0, b[1]); g.scale.setScalar(b[2]); scene.add(g);
      const m = i % 2 ? bushMat2 : bushMat;
      [[0, .32, 0, .46], [.4, .26, .1, .34], [-.38, .25, -.06, .36], [.08, .56, -.05, .32]].forEach((s) => {
        M3.add(g, new T.SphereGeometry(s[3], 14, 10), m, [s[0], s[1], s[2]], { scale: [1, 0.86, 1] });
      });
      const fc = ['#ffffff', '#ffd9ec', '#fff3a8', '#ffb3cf'][i % 4];
      [[.22, .62, .26], [-.2, .52, .22], [.05, .42, .42]].forEach((s) => {
        M3.add(g, new T.SphereGeometry(0.09, 10, 8), P3.std(fc, { roughness: 0.6 }), s, { scale: [1, 0.7, 1], cast: false });
      });
    });
    const flowerSpots = [[-6.15, 4.05], [6.35, 4.1], [-7.35, 3.1], [7.5, 2.6], [5.3, -4.15], [-5.25, -4.2], [3.05, 5.1], [-2.95, 5.15], [6.95, -3.5], [-6.9, -3.35], [0.85, -5.75], [-0.9, -5.7]];
    const stemMat = P3.std('#4fb96a', { roughness: 0.8 });
    flowerSpots.forEach((f, fi) => {
      const g = new T.Group(); g.position.set(f[0], 0, f[1]); scene.add(g);
      for (let k = 0; k < 3; k++) {
        const dx = (k - 1) * 0.17 + (rnd() - 0.5) * 0.08, dz = (rnd() - 0.5) * 0.24, hh = 0.2 + rnd() * 0.1;
        M3.add(g, new T.CylinderGeometry(0.018, 0.022, hh, 6), stemMat, [dx, hh / 2, dz], { cast: false });
        const col = ['#ffffff', '#ffe27a', '#ffb4d6', '#c9b6ff'][(fi + k) % 4];
        M3.add(g, new T.SphereGeometry(0.075, 10, 8), P3.std(col, { roughness: 0.55 }), [dx, hh + 0.03, dz], { scale: [1, 0.75, 1], cast: false });
        M3.add(g, new T.SphereGeometry(0.035, 8, 6), P3.std('#ffd23e', { roughness: 0.5 }), [dx, hh + 0.075, dz], { cast: false });
      }
    });

    /* 구름·작은 섬·요트 */
    const clouds = [];
    [[-8.9, 5.2, -6.2, 1.0, 3], [9.3, 6.0, -6.6, 1.02, 8], [0.9, 7.6, -8.6, 0.82, 5], [-11.4, 3.1, -1.6, 0.8, 11], [11.4, 2.9, -1.2, 0.82, 14]].forEach((c) => {
      const cl = P3.makeCloud({ s: c[3], seed: c[4], n: 7 });
      cl.position.set(c[0], c[1], c[2]);
      cl.rotation.y = c[4] * 0.7;
      cl.userData.baseX = c[0];
      scene.add(cl); clouds.push(cl);
    });
    [[-12.6, -4.9, 1.45], [12.4, -5.2, 1.6]].forEach((b, i) => {
      const g = new T.Group(); g.position.set(b[0], -0.62, b[1]); scene.add(g);
      M3.add(g, new T.CylinderGeometry(b[2], b[2] * 1.08, 0.34, 28), P3.std('#f3dba0', { roughness: 0.92 }), [0, 0.1, 0], { cast: false });
      M3.add(g, new T.CylinderGeometry(b[2] * 0.86, b[2] * 0.9, 0.2, 28), P3.std('#8fde88', { roughness: 0.9 }), [0, 0.34, 0], { cast: false });
      const palm = P3.makePalm({ h: 2.1, lean: 0.42 }); palm.position.set(-0.1 + i * 0.2, 0.42, 0.05); palm.rotation.y = i * 1.9; g.add(palm);
      const bush = P3.makePine({ s: 0.62 }); bush.position.set(0.55 * (i ? -1 : 1), 0.42, -0.25); g.add(bush);
    });
    {
      const g = new T.Group(); g.position.set(-9.7, -0.62, 5.0); g.rotation.y = 0.7; scene.add(g);
      M3.add(g, M3.rboxGeo(1.5, 0.42, 0.56, 0.24, 0.1), P3.gloss('#ff7f9f', { roughness: 0.35 }), [0, 0.14, 0]);
      M3.add(g, M3.rboxGeo(1.05, 0.14, 0.44, 0.12, 0.04), P3.gloss('#fff6e8', { roughness: 0.4 }), [0, 0.4, 0]);
      M3.add(g, new T.CylinderGeometry(0.035, 0.045, 1.5, 8), P3.std('#fff6e8', { roughness: 0.5 }), [0.05, 1.1, 0]);
      const sailShape = new T.Shape();
      sailShape.moveTo(0, 0); sailShape.lineTo(0, 1.28); sailShape.lineTo(0.86, 0.1); sailShape.closePath();
      const sail = new T.Mesh(new T.ShapeGeometry(sailShape), new T.MeshStandardMaterial({ color: 0xfffdf6, roughness: 0.7, side: T.DoubleSide }));
      sail.position.set(0.13, 0.48, 0); sail.castShadow = true; g.add(sail);
    }

    /* 3D 주사위 */
    const DIE_BASE = new T.Vector3(3.0, 5.65, 1.9);
    const dieWrap = new T.Group();
    dieWrap.position.copy(DIE_BASE);
    dieWrap.rotation.order = 'YXZ';
    dieWrap.rotation.set(0.42, 0.52, 0.14);
    scene.add(dieWrap);
    const die = P3.makeDie(1.85);
    dieWrap.add(die);
    {
      const halo = M3.glowSprite('#fff2b8', 2.6, 0.22); halo.position.set(0, 0, -0.9); dieWrap.add(halo);
      [[-1.78, 1.05, -0.35, 0.38], [1.6, 1.3, -0.3, 0.32], [1.68, -0.9, -0.3, 0.3], [-1.6, -1.18, -0.35, 0.34], [0.2, 1.68, -0.25, 0.32], [-0.25, -1.66, -0.25, 0.28]].forEach((s, i) => {
        const q = M3.sparkleSprite(i % 2 ? '#fffbe6' : '#ffe27a', s[3], 0.95);
        q.position.set(s[0], s[1], s[2]); dieWrap.add(q);
      });
    }

    /* 플레이어 말 */
    const pawns = [];
    const pawnShadows = [];
    const OFF = [[-0.3, -0.22], [0.3, -0.18], [-0.32, 0.2], [0.32, 0.22]];
    const walkQ = [];
    const api = {
      scene, tiles, pawns, type: 'board',
      setPlayers(players) {
        players.forEach((pl, i) => {
          const pc = P3.PLAYERS[i];
          const a = P3.makeAnimal(pl.animal, { collar: pc.main, scale: 1.0 });
          a.rotation.y = Math.PI;
          scene.add(a);
          const tag = P3.pillSprite(pc.id, pc.badgeA, pc.badgeB, { w: 0.98, size: 72 });
          tag.position.set(0, 1.92, 0);
          a.add(tag);
          const sh = P3.blobShadow(scene, 0, 0, 0.5, 0.34, 0.275, 0.2);
          a.userData.shadow = sh;
          a.userData.tag = tag;
          pawns[i] = a; pawnShadows[i] = sh;
          api.placePawn(i, pl.pos, true);
        });
      },
      tileSpot(i, tileIdx) {
        const t = tiles[((tileIdx % 22) + 22) % 22];
        return [t.x + OFF[i][0], t.z + OFF[i][1], t];
      },
      placePawn(i, tileIdx, instant) {
        const a = pawns[i]; const s = api.tileSpot(i, tileIdx);
        a.position.set(s[0], 0.265, s[1]);
        a.rotation.y = s[2].rotY + Math.PI;
        a.rotation.z = 0; a.rotation.x = 0;
        a.userData.tile = tileIdx;
        a.userData.phase = i * 1.3;
        if (a.userData.shadow) { a.userData.shadow.position.set(s[0], 0.275, s[1]); }
        a.updateMatrixWorld();
      },
      walk(i, steps, onStep, onDone) {
        walkQ.push({ i: i, steps: Math.max(0, steps), onStep: onStep, onDone: onDone });
      },
      isWalking() { return walkQ.length > 0; },
      hop(i) {
        const a = pawns[i]; if (!a) return;
        a.userData.hop = 0.42;
      },
      rollDie(value, dur, done) {
        const faces = { 1: [0, 0, -1], 2: [0, -1, 0], 3: [0, 0, 1], 4: [1, 0, 0], 5: [0, 1, 0], 6: [-1, 0, 0] };
        const f = faces[value] || faces[1];
        const target = new T.Vector3(0.16, 0.30, 1).normalize();
        const qf = new T.Quaternion().setFromUnitVectors(new T.Vector3(f[0], f[1], f[2]), target);
        const twist = new T.Quaternion().setFromAxisAngle(target, (Math.random() - 0.5) * 0.9);
        qf.premultiply(twist);
        api.dieAnim = { t: 0, dur: dur || 1.15, from: dieWrap.quaternion.clone(), to: qf, done: done, value: value };
      }
    };
    let dieAnim = null;
    Object.defineProperty(api, 'dieAnim', { get() { return dieAnim; }, set(v) { dieAnim = v; } });
    api.hopDur = 0.24;

    api.update = function (dt, time) {
      // 관람차·목표 별 ・ 구름
      if (wheel.userData.wheel) wheel.userData.wheel.rotation.z += dt * 0.32;
      if (starG) { starG.rotation.y = Math.sin(time * 0.8) * 0.32; starG.position.y = 1.94 + Math.sin(time * 1.6) * 0.06; }
      clouds.forEach((c, i) => { c.position.x = c.userData.baseX + Math.sin(time * 0.12 + i) * 0.9; });
      // 타일 펄스
      tiles.forEach((t) => {
        if (t.pulse > 0) {
          t.pulse = Math.max(0, t.pulse - dt * 1.5);
          const s = 1 + Math.sin((1 - t.pulse) * Math.PI) * 0.16;
          t.g.scale.setScalar(s);
        } else if (t.g.scale.x !== 1) t.g.scale.setScalar(1);
      });
      // 주사위
      if (dieAnim) {
        dieAnim.t += dt / dieAnim.dur;
        const k = Math.min(1, dieAnim.t);
        const e = 1 - Math.pow(1 - k, 3);
        const q = dieAnim.from.clone().slerp(dieAnim.to, e);
        // 공중 회전 감쇠
        const spin = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (1 - e) * 9.0);
        q.multiply(spin);
        dieWrap.quaternion.copy(q);
        dieWrap.position.copy(DIE_BASE);
        dieWrap.position.y += Math.sin(k * Math.PI) * 0.85;
        dieWrap.position.x += (1 - e) * 0.7;
        if (dieAnim.t >= 1) {
          const cb = dieAnim.done; dieAnim = null;
          dieWrap.quaternion.copy(q); dieWrap.position.copy(DIE_BASE);
          api.diePop = 0.5;
          if (cb) cb();
        }
      } else if (api.diePop > 0) {
        api.diePop = Math.max(0, api.diePop - dt * 2.2);
        const s = 1 + Math.sin(api.diePop * Math.PI * 2) * 0.09 * api.diePop * 2;
        dieWrap.scale.setScalar(s);
      } else dieWrap.scale.setScalar(1);
      // 걷기 큐 (프레임이 느려도 남은 시간만큼 여러 칸 이동)
      if (walkQ.length) {
        let remain = dt;
        let guard = 0;
        const hopDur = api.hopDur || 0.24;
        while (walkQ.length && remain > 0 && guard++ < 12) {
          const w = walkQ[0];
          const a = pawns[w.i];
          if (!w.cur) {
            w.cur = { from: a.userData.tile, to: (a.userData.tile + 1) % 22, t: 0 };
            const s0 = api.tileSpot(w.i, w.cur.from), s1 = api.tileSpot(w.i, w.cur.to);
            w.cur.x0 = s0[0]; w.cur.z0 = s0[1]; w.cur.x1 = s1[0]; w.cur.z1 = s1[1];
            w.cur.rot = Math.atan2(s1[0] - s0[0], s1[1] - s0[1]);
          }
          const c = w.cur;
          const need = (1 - c.t) * hopDur;
          if (remain < need) {
            c.t += remain / hopDur;
            const k = c.t;
            a.position.x = c.x0 + (c.x1 - c.x0) * k;
            a.position.z = c.z0 + (c.z1 - c.z0) * k;
            a.position.y = 0.265 + Math.sin(k * Math.PI) * 0.46;
            a.rotation.y = c.rot; a.rotation.z = Math.sin(k * Math.PI) * 0.16;
            if (a.userData.shadow) a.userData.shadow.position.set(a.position.x, 0.275, a.position.z);
            remain = 0;
          } else {
            remain -= need;
            a.position.set(c.x1, 0.265, c.z1);
            a.rotation.z = 0; a.rotation.y = c.rot;
            if (a.userData.shadow) a.userData.shadow.position.set(c.x1, 0.275, c.z1);
            a.userData.tile = c.to;
            w.cur = null; w.steps--;
            if (w.onStep) w.onStep(c.to);
            if (w.steps <= 0) { walkQ.shift(); if (w.onDone) w.onDone(c.to); }
          }
        }
      }
      // 말 생동감 (숨쉬기·팔 흔들기)
      pawns.forEach((a, i) => {
        if (!a) return;
        const hop = a.userData.hop || 0;
        if (hop > 0) {
          a.userData.hop = Math.max(0, hop - dt * 2.2);
          a.position.y += Math.sin((0.42 - a.userData.hop) / 0.42 * Math.PI) * 0.0;
          a.scale.set(1.0 * (1 + hop * 0.08), 1.0 * (1 - hop * 0.08), 1.0 * (1 + hop * 0.08));
          P3.cheer(a, 2.2 + Math.sin(hop * 20) * 0.3);
        } else if (!walkQ.some((w) => w.i === i)) {
          const ph = time * 2.2 + i * 1.4;
          a.scale.set(1.0, 1.0 * (1 + Math.sin(ph) * 0.022), 1.0);
          P3.posePaw(a, 'L', 0.35 + Math.sin(ph) * 0.18);
          P3.posePaw(a, 'R', 0.35 + Math.sin(ph + 1.5) * 0.18);
        }
        if (a.userData.shadow) a.userData.shadow.position.set(a.position.x, 0.275, a.position.z);
      });
    };
    return api;
  };

  /* =========================================================
     2) 클라우드 파티 스테이지 (미니게임·아레나 공용)
  ========================================================= */
  W.addStage = function (scene, opts) {
    opts = opts || {};
    const rnd = rng(opts.seed || 20270103);
    scene.background = M3.bgTexture(
      [[0, '#55bffc'], [0.4, '#8fd8ff'], [0.7, '#d0f0ff'], [1, '#ffeedd']],
      [
        { x: 0.16, y: 0.05, r: 0.45, c0: 'rgba(255,252,225,0.9)', c1: 'rgba(255,252,225,0)' },
        { x: 0.86, y: 0.18, r: 0.4, c0: 'rgba(255,255,255,0.45)', c1: 'rgba(255,255,255,0)' }
      ]
    );
    scene.environment = M3.studioEnv(opts.renderer, { top: '#fffaf0', mid: '#d8f1ff', bot: '#9fd4e8' });
    M3.lights(scene, { key: 2.85, keyX: -5.2, keyY: 10.5, keyZ: 6.8, hemi: 0.48, sky: 0xfff7ea, ground: 0xbfe3ee, fill: 0.5, rim: 0.55, shadowSize: 8.4 });

    const stage = new T.Group();
    scene.add(stage);
    const stripeTex = M3.canvasTex(1024, 128, (g, w, h) => {
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fff4e8' : '#ff8fbc'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); }
      g.fillStyle = 'rgba(255, 206, 66, 0.98)'; g.fillRect(0, 6, w, 13); g.fillRect(0, h - 20, w, 12);
    });
    stripeTex.wrapS = T.RepeatWrapping;
    const topTex = P3.checkerTex(14, ['#8fe8c6', '#ffb199', '#bba3ff', '#ffe07a', '#8ccdff'], '#fff4de');
    const sideMat = new T.MeshStandardMaterial({ map: stripeTex, roughness: 0.55, envMapIntensity: 0.45 });
    const topMat = new T.MeshStandardMaterial({ map: topTex, roughness: 0.6, envMapIntensity: 0.3 });
    const base = new T.Mesh(new T.CylinderGeometry(5.6, 5.42, 0.72, 72), [sideMat, topMat, P3.std('#e7799f', { roughness: 0.7 })]);
    base.position.y = -0.36; base.receiveShadow = true; base.castShadow = false;
    stage.add(base);
    M3.add(stage, new T.TorusGeometry(5.62, 0.07, 10, 96), P3.gloss('#ff86b4', { roughness: 0.3, clearcoat: 0.8 }), [0, 0, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    M3.add(stage, new T.TorusGeometry(5.43, 0.085, 10, 96), P3.gloss('#ffc94a', { roughness: 0.28, clearcoat: 0.8 }), [0, -0.67, 0], { rot: [Math.PI / 2, 0, 0], cast: false });

    if (opts.medallion !== false) {
      const medTex = M3.canvasTex(512, 512, (g, w, h) => {
        const c = w / 2;
        g.fillStyle = '#fff0cc'; g.beginPath(); g.arc(c, c, 250, 0, TAU); g.fill();
        g.lineWidth = 26; g.strokeStyle = '#ffc53d'; g.beginPath(); g.arc(c, c, 232, 0, TAU); g.stroke();
        g.lineWidth = 8; g.strokeStyle = '#ffe28e'; g.beginPath(); g.arc(c, c, 196, 0, TAU); g.stroke();
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 118 : 52, a = i / 10 * TAU - Math.PI / 2;
          const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
          if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.closePath();
        g.fillStyle = '#ff8fbc'; g.fill();
        g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.lineJoin = 'round'; g.stroke();
      });
      const med = new T.Mesh(new T.CircleGeometry(1.62, 56), new T.MeshStandardMaterial({ map: medTex, roughness: 0.6, envMapIntensity: 0.25 }));
      med.rotation.x = -Math.PI / 2; med.position.y = 0.008; med.receiveShadow = true;
      stage.add(med);
      M3.add(stage, new T.TorusGeometry(1.62, 0.045, 10, 60), P3.gloss('#ffc53d', { roughness: 0.28 }), [0, 0.03, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    }

    const LITE = !!window.__LITE;
    if (opts.ring !== false) {
      const ringCols = ['#ff86b4', '#ffcc4f', '#5fd9aa', '#71bbff', '#b294ff', '#ff9d5e'];
      const N_RING = LITE ? 14 : 22;
      const rb = M3.rboxGeo(1.0, 0.14, 1.0, 0.17, 0.04);
      const rb2 = M3.rboxGeo(0.8, 0.06, 0.8, 0.13, 0.025);
      for (let i = 0; i < N_RING; i++) {
        const a = i / N_RING * TAU;
        const r = 4.98;
        const g = new T.Group();
        g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.rotation.y = -a;
        stage.add(g);
        M3.add(g, rb, P3.gloss(ringCols[i % ringCols.length], { roughness: 0.28, clearcoat: 0.85 }), [0, 0.07, 0]);
        M3.add(g, rb2, P3.gloss('#fffdf6', { roughness: 0.3 }), [0, 0.155, 0], { cast: false });
      }
    }

    // 구름 바다
    const cloudMat = P3.cloudMat();
    const puffGeo = new T.SphereGeometry(1, 14, 10);
    for (let i = 0; i < (LITE ? 12 : 18); i++) {
      const a = i / (LITE ? 12 : 18) * TAU + 0.1;
      const r = 4.65 + (i % 3) * 0.5;
      M3.add(scene, puffGeo, cloudMat, [Math.cos(a) * r, -1.58 - (i % 2) * 0.18, Math.sin(a) * r], { scale: [1.15 + (i % 3) * 0.2, 0.9, 1 + (i % 3) * 0.2], cast: false, recv: false });
    }
    for (let i = 0; i < (LITE ? 8 : 20); i++) {
      const a = rnd() * TAU, r = 6.2 + rnd() * 4.6;
      M3.add(scene, puffGeo, cloudMat, [Math.cos(a) * r * 1.12, -2.35 - rnd() * 0.7, Math.sin(a) * r * 0.95 - 0.9], { scale: 1.15 + rnd() * 0.9, cast: false, recv: false });
    }
    if (opts.clouds !== false) {
      [[-8.6, 4.0, -5.2, 0.85, 3], [8.8, 4.6, -5.6, 0.95, 7], [-6.3, 5.6, -7.4, 0.7, 12], [6.5, 6.0, -7.0, 0.72, 15], [0.3, 6.8, -8.6, 0.62, 19]].forEach((c) => {
        const cl = P3.makeCloud({ s: c[3], seed: c[4], n: 6 });
        cl.position.set(c[0], c[1], c[2]); cl.rotation.y = c[4] * 0.6; scene.add(cl);
      });
    }

    // 가랜드
    const garland = new T.Group();
    scene.add(garland);
    const N_POLE = 7, poleR = 6.05, poleH = 3.3;
    const A0 = Math.PI * 1.07, A1 = Math.PI * 1.93;
    const poleMat = P3.gloss('#fff6ea', { roughness: 0.42, clearcoat: 0.4 });
    const poleStripe = P3.gloss('#ff86b4', { roughness: 0.35 });
    const poleTops = [];
    for (let i = 0; i < N_POLE; i++) {
      const a = A0 + (A1 - A0) * i / (N_POLE - 1);
      const x = Math.cos(a) * poleR, z = Math.sin(a) * poleR;
      M3.add(garland, new T.CylinderGeometry(0.062, 0.078, poleH, 10), poleMat, [x, poleH / 2 - 0.3, z]);
      for (let k = 0; k < 3; k++) M3.add(garland, new T.TorusGeometry(0.072, 0.026, 6, 12), poleStripe, [x, 0.45 + k * 0.85, z], { rot: [Math.PI / 2, 0, 0], cast: false });
      M3.add(garland, new T.SphereGeometry(0.135, 12, 10), P3.gold(), [x, poleH - 0.24, z], { cast: false });
      poleTops.push(new T.Vector3(x, poleH - 0.32, z));
    }
    const flagCols = ['#ff6b7a', '#ffb23f', '#ffe45c', '#43d094', '#4fa8ff', '#a877ff', '#ff7fc0'];
    const flagShape = new T.Shape();
    flagShape.moveTo(-0.21, 0); flagShape.lineTo(0.21, 0); flagShape.lineTo(0, -0.42); flagShape.closePath();
    const flagGeo = new T.ShapeGeometry(flagShape);
    const ropeMat = new T.MeshBasicMaterial({ color: 0xffffff });
    let fi = 0;
    for (let i = 0; i < N_POLE - 1; i++) {
      const A = poleTops[i], B = poleTops[i + 1];
      const M = new T.Vector3().addVectors(A, B).multiplyScalar(0.5); M.y -= 0.55;
      const bez = (t) => new T.Vector3(
        (1 - t) * (1 - t) * A.x + 2 * t * (1 - t) * M.x + t * t * B.x,
        (1 - t) * (1 - t) * A.y + 2 * t * (1 - t) * M.y + t * t * B.y,
        (1 - t) * (1 - t) * A.z + 2 * t * (1 - t) * M.z + t * t * B.z
      );
      let prev = bez(0);
      for (let s = 1; s <= 5; s++) {
        const p = bez(s / 5);
        const d = new T.Vector3().subVectors(p, prev); const len = d.length();
        const m = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, len, 6), ropeMat);
        m.position.copy(prev).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
        garland.add(m);
        prev = p;
      }
      for (let k = 0; k < 5; k++) {
        const t = 0.12 + k * 0.19;
        const p = bez(t);
        const col = flagCols[fi++ % flagCols.length];
        const f = new T.Mesh(flagGeo, new T.MeshStandardMaterial({ color: col, roughness: 0.6, side: T.DoubleSide, envMapIntensity: 0.4 }));
        f.position.copy(p);
        f.rotation.y = -((A0 + (A1 - A0) * (i + 0.5) / (N_POLE - 1)) + Math.PI / 2);
        f.rotation.z = (k % 2 ? 1 : -1) * 0.07;
        garland.add(f);
      }
    }

    // 스포트라이트 빔
    const beamTex = M3.canvasTex(64, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.72)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    function addBeam(apex, target, hex, opacity, radius) {
      const A = new T.Vector3(apex[0], apex[1], apex[2]);
      const B = new T.Vector3(target[0], target[1], target[2]);
      const dir = new T.Vector3().subVectors(B, A);
      const len = dir.length();
      const geo = new T.ConeGeometry(radius, len, 28, 1, true);
      geo.translate(0, -len / 2, 0);
      const mat = new T.MeshBasicMaterial({ map: beamTex, color: hex, transparent: true, opacity: opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
      const m = new T.Mesh(geo, mat);
      m.position.copy(A);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir.clone().normalize());
      m.renderOrder = 2;
      scene.add(m);
    }
    addBeam([-7.2, 9.8, -2.6], [0.2, 0.1, -1.8], '#ffef9e', 0.105, 1.5);
    addBeam([7.2, 9.8, -2.8], [-0.5, 0.1, -1.2], '#ffcfe4', 0.09, 1.5);

    // 펄럭이는 색종이 (살랑 애니메이션)
    const conf = [];
    if (opts.confetti !== false) {
      const confCols = ['#ff5f78', '#ffc728', '#4bd9a4', '#45a8ff', '#ff8acd', '#a877ff', '#ff963f', '#ffffff'];
      const confGeo = new T.PlaneGeometry(0.115, 0.062);
      const confMats = confCols.map((c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
      for (let i = 0; i < (LITE ? 16 : 70); i++) {
        const a = rnd() * TAU, r = Math.sqrt(rnd()) * 6.5;
        const y = 0.7 + Math.pow(rnd(), 0.8) * 4.8;
        const m = new T.Mesh(confGeo, confMats[i % confMats.length]);
        m.position.set(Math.cos(a) * r, y, Math.sin(a) * r * 0.95 - 0.2);
        m.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
        m.userData.p = rnd() * TAU;
        scene.add(m); conf.push(m);
      }
    }

    return {
      update(dt, time) {
        for (let i = 0; i < conf.length; i++) {
          const m = conf[i];
          m.rotation.x += dt * (0.5 + (i % 3) * 0.25);
          m.position.y += Math.sin(time * 1.4 + m.userData.p) * dt * 0.12;
        }
      }
    };
  };

  /* =========================================================
     3) 동물 친구들 광장 (홈 화면)
  ========================================================= */
  W.home = function (renderer) {
    const scene = new T.Scene();
    scene.background = M3.bgTexture(
      [[0, '#58c0fb'], [0.42, '#93daff'], [0.75, '#d7f2ff'], [1, '#fff0dc']],
      [
        { x: 0.16, y: 0.06, r: 0.44, c0: 'rgba(255,253,228,0.9)', c1: 'rgba(255,253,228,0)' },
        { x: 0.86, y: 0.16, r: 0.4, c0: 'rgba(255,255,255,0.5)', c1: 'rgba(255,255,255,0)' }
      ]
    );
    scene.environment = M3.studioEnv(renderer, { top: '#fffaf0', mid: '#d8f1ff', bot: '#a8dcee' });
    M3.lights(scene, { key: 2.6, keyX: -4.4, keyY: 10.2, keyZ: 7.6, hemi: 0.62, sky: 0xfff7ea, ground: 0xb6e2ee, fill: 0.55, rim: 0.5, shadowSize: 8.0 });
    const rnd = rng(77012);

    // 잔디 언덕 (둥근 섬)
    const grassTex = M3.canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#8ddc84'; g.fillRect(0, 0, w, h);
      const cols = ['#a3ec98', '#7ed279', '#b3f2a2', '#74c977', '#98e490'];
      for (let i = 0; i < 160; i++) {
        g.globalAlpha = 0.3 + rnd() * 0.35;
        g.fillStyle = cols[i % cols.length];
        g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 8 + rnd() * 26, rnd() * 3, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    });
    const hill = new T.Group(); scene.add(hill);
    const topMat = new T.MeshStandardMaterial({ map: grassTex, roughness: 0.92, envMapIntensity: 0.4 });
    const sideMat = P3.std('#7bd27c', { roughness: 0.9 });
    const hm = new T.Mesh(new T.CylinderGeometry(11.5, 11.2, 0.5, 72), [sideMat, topMat, sideMat]);
    hm.position.y = -0.25; hm.receiveShadow = true; hill.add(hm);
    M3.add(hill, new T.TorusGeometry(11.4, 0.28, 12, 80), sideMat, [0, -0.08, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    // 구름
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.3;
      M3.add(scene, new T.SphereGeometry(1, 14, 10), P3.cloudMat(), [Math.cos(a) * 9.2, -1.1 - (i % 2) * 0.2, Math.sin(a) * 8.2], { scale: [2.0, 1.25, 1.7], cast: false, recv: false });
    }
    [[-10.5, 5.6, -8.5, 1.0, 4], [10.2, 6.2, -8.2, 1.05, 9], [-5.8, 7.2, -10.5, 0.8, 13], [6.2, 7.6, -10.2, 0.82, 17], [0.4, 8.4, -11.0, 0.72, 21]].forEach((c) => {
      const cl = P3.makeCloud({ s: c[3], seed: c[4], n: 7 });
      cl.position.set(c[0], c[1], c[2]); cl.rotation.y = c[4] * 0.7; scene.add(cl);
    });
    // 무지개
    const rbCols = ['#ff8f8f', '#ffb866', '#ffe27a', '#8ee39b', '#7fc3ff', '#b79bff'];
    const rb = new T.Group(); rb.position.set(0, 0.1, -8.2); scene.add(rb);
    rbCols.forEach((c, i) => M3.add(rb, new T.TorusGeometry(5.2 - i * 0.34, 0.19, 10, 56, Math.PI), P3.gloss(c, { roughness: 0.35, clearcoat: 0.6 }), [0, 0, 0], { cast: false }));

    // 나무들
    [[-8.6, -5.2, 0.9, 0], [8.4, -5.6, 0.86, 1], [-9.8, -0.8, 0.8, 2], [9.9, -1.2, 0.82, 3], [-6.6, 4.6, 0.62, 4], [6.8, 4.9, 0.6, 5]].forEach((p, i) => {
      const t = i % 2 ? P3.makePine({ s: p[2] * 1.25 }) : P3.makePalm({ h: 2.6 * p[2] + 0.9, lean: 0.5 });
      t.position.set(p[0], 0, p[1]); t.rotation.y = p[3] * 1.1; scene.add(t);
    });
    // 꽃·덤불
    [[-4.6, 3.2, 0.6], [4.4, 3.4, 0.62], [-7.4, 1.6, 0.66], [7.6, 1.9, 0.64]].forEach((b, i) => {
      const g = new T.Group(); g.position.set(b[0], 0, b[1]); g.scale.setScalar(b[2]); scene.add(g);
      const m = P3.std(i % 2 ? '#6fda8a' : '#54c874', { roughness: 0.85 });
      [[0, .32, 0, .46], [.4, .26, .1, .34], [-.38, .25, -.06, .36], [.08, .56, -.05, .32]].forEach((s) => M3.add(g, new T.SphereGeometry(s[3], 14, 10), m, [s[0], s[1], s[2]], { scale: [1, 0.86, 1] }));
      const fc = ['#ffffff', '#ffd9ec', '#fff3a8', '#ffb3cf'][i % 4];
      [[.24, .62, .26], [-.2, .52, .22], [.05, .44, .42]].forEach((s) => M3.add(g, new T.SphereGeometry(0.095, 10, 8), P3.std(fc, { roughness: 0.6 }), s, { scale: [1, 0.7, 1], cast: false }));
    });

    // 8종 동물 + 받침대 (2줄 4열)
    const spots = [];
    const colsX = [-4.2, -1.4, 1.4, 4.2];
    const rowsZ = [2.3, -2.2];
    const animals = [];
    const pedestalMat = P3.gloss('#fff6e6', { roughness: 0.42, clearcoat: 0.5 });
    const pedRim = P3.gloss('#ffd25e', { roughness: 0.3, clearcoat: 0.8 });
    P3.ANIMALS.forEach((info, idx) => {
      const r = Math.floor(idx / 4), c = idx % 4;
      const back = r === 0;
      const x = back ? (-3.15 + c * 2.1) : (-4.2 + c * 2.8), z = back ? -2.2 : 2.3;
      const ped = new T.Group(); ped.position.set(x, 0, z); scene.add(ped);
      M3.add(ped, new T.CylinderGeometry(0.92, 1.02, 0.26, 32), pedestalMat, [0, 0.13, 0]);
      M3.add(ped, new T.TorusGeometry(0.93, 0.06, 10, 32), pedRim, [0, 0.255, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
      const a = P3.makeAnimal(info.id, { scale: 1.12 });
      a.position.set(x, 0.26, z);
      a.rotation.y = (back ? 0.06 : -0.06) * (c - 1.5);
      scene.add(a);
      const plate = P3.pillSprite(info.emoji + ' ' + info.name, '#fffdf7', '#ffeccc', { w: 1.22, size: 58, dark: true });
      plate.position.set(0, 2.06, 0);
      a.add(plate);
      const sh = P3.blobShadow(scene, x, z, 0.62, 0.42, 0.268, 0.2);
      animals.push({ info, a, ped, plate, x, z, row: r, col: c, sh, lift: 0, hopT: 0 });
      spots.push({ x, z });
    });

    // 장식: 중앙 분수대 스타 + 좌우 풍선
    const deco = new T.Group(); scene.add(deco);
    [[-7.2, -1.6, '#ff86b4'], [7.1, -1.4, '#71bbff'], [-6.4, 3.6, '#ffd35a'], [6.6, 3.8, '#7fe0b8']].forEach((b, i) => {
      const g = P3.makeBalloon(b[2]); g.position.set(b[0], 1.2, b[1]); g.scale.setScalar(1.3); g.rotation.z = (i % 2 ? 1 : -1) * 0.12; g.rotation.y = i * 1.2; deco.add(g);
      P3.string(deco, [b[0], 1.2, b[1]], [b[0] * 0.94, 0.06, b[1] * 0.94]);
    });

    const api = {
      scene, animals, type: 'home',
      select(idx) { animals.forEach((o, i) => { o.selected = i === idx; }); },
      update(dt, time) {
        animals.forEach((o, i) => {
          const ph = time * 2.1 + i * 0.9;
          o.a.position.y = 0.26 + Math.sin(ph) * 0.03 + o.lift;
          o.lift = Math.max(0, o.lift - dt * 1.2);
          o.a.scale.setScalar(1.12 * (1 + Math.sin(ph * 1.4) * 0.015));
          P3.posePaw(o.a, 'L', 0.45 + Math.sin(ph) * 0.25);
          P3.posePaw(o.a, 'R', 0.45 + Math.sin(ph + 1.6) * 0.25);
          o.ped.position.y = Math.sin(ph) * 0.012;
        });
      },
      hop(idx) { if (animals[idx]) { animals[idx].lift = 0.34; } }
    };
    return api;
  };

  /* =========================================================
     4) 시상식 무대
  ========================================================= */
  W.ceremony = function (renderer, results) {
    const scene = new T.Scene();
    const stageEnv = W.addStage(scene, { renderer: renderer, seed: 991, confetti: true, ring: false, medallion: false });
    const rnd = rng(4242);
    // 시상대 3단
    const podium = new T.Group(); scene.add(podium);
    const steps = [
      { x: 0, h: 1.0, w: 2.0, col: '#ffd24a', top: '#fff1a8' },
      { x: -2.25, h: 0.62, w: 1.85, col: '#c6d4ea', top: '#eef4ff' },
      { x: 2.25, h: 0.62, w: 1.85, col: '#f0b07c', top: '#ffe3c6' },
      { x: -4.4, h: 0.34, w: 1.7, col: '#e9c9dd', top: '#fff0fa' },
      { x: 4.4, h: 0.34, w: 1.7, col: '#c9e7d6', top: '#f0fff7' }
    ];
    const tops = [];
    steps.forEach((s) => {
      const g = new T.Group(); g.position.set(s.x, 0, 0.4); podium.add(g);
      M3.add(g, M3.rboxGeo(s.w, s.h, s.w * 0.85, 0.22, 0.07), P3.gloss(s.col, { roughness: 0.32, clearcoat: 0.7 }), [0, s.h / 2, 0]);
      M3.add(g, M3.rboxGeo(s.w * 0.9, 0.09, s.w * 0.78, 0.16, 0.03), P3.gloss(s.top, { roughness: 0.3, clearcoat: 0.8 }), [0, s.h + 0.02, 0]);
      tops.push({ g, top: s.h + 0.07, w: s.w });
    });
    const animals = [];
    results.slice(0, 5).forEach((r, i) => {
      if (!r) return;
      const t = tops[i];
      const a = P3.makeAnimal(r.animal, { collar: P3.PLAYERS[r.idx].main, scale: 1.15 });
      a.position.set(t.g.position.x, t.top, 0.4);
      a.rotation.y = 0;
      scene.add(a);
      const tag = P3.pillSprite(P3.PLAYERS[r.idx].id, P3.PLAYERS[r.idx].badgeA, P3.PLAYERS[r.idx].badgeB, { w: 1.0, size: 72 });
      tag.position.set(0, 1.95, 0);
      a.add(tag);
      if (i === 0) {
        // 왕관
        const crown = new T.Group(); crown.position.set(0, 1.48, 0);
        const cm = P3.gold();
        M3.add(crown, new T.CylinderGeometry(0.26, 0.3, 0.18, 16, 1, true), P3.gloss('#ffd23f', { roughness: 0.22, metalness: 0.6, side: T.DoubleSide }), [0, 0, 0]);
        for (let k = 0; k < 6; k++) {
          const ang = k / 6 * TAU;
          M3.add(crown, new T.ConeGeometry(0.07, 0.17, 8), cm, [Math.cos(ang) * 0.28, 0.15, Math.sin(ang) * 0.28]);
          M3.add(crown, new T.SphereGeometry(0.035, 8, 6), P3.gloss('#ff5f97'), [Math.cos(ang) * 0.28, 0.245, Math.sin(ang) * 0.28], { cast: false });
        }
        a.add(crown); a.userData.crown = crown;
      }
      // 트로피
      if (i < 3) {
        const tr = new T.Group(); tr.position.set(t.g.position.x + (i === 1 ? -0.9 : i === 2 ? 0.9 : 0.95), t.top, 1.05);
        if (i === 0) tr.position.x = 0.95;
        M3.add(tr, new T.CylinderGeometry(0.16, 0.2, 0.12, 16), P3.gold(), [0, 0.06, 0]);
        M3.add(tr, new T.CylinderGeometry(0.05, 0.06, 0.22, 12), P3.gold(), [0, 0.23, 0]);
        M3.add(tr, M3.lathe([[0.05, 0.32], [0.2, 0.44], [0.23, 0.6], [0.2, 0.68]], 20), P3.gold(), [0, 0, 0]);
        scene.add(tr);
      }
      animals.push({ a, tag, r });
    });
    // 별 풍선·스포트 빔 느낌 장식
    [[-5.4, 3.4, -2.0, '#ffd24a'], [5.4, 3.5, -2.0, '#ff8fbc'], [-3.2, 4.4, -3.2, '#7fc3ff'], [3.2, 4.5, -3.2, '#8ee39b'], [0, 5.0, -3.6, '#ffb866']].forEach((b, i) => {
      const g = P3.makeBalloon(b[3]); g.position.set(b[0], b[1], b[2]); g.scale.setScalar(1.1); g.rotation.z = (i % 2 ? 1 : -1) * 0.12; g.rotation.y = i * 1.1; scene.add(g);
      P3.string(scene, [b[0], b[1], b[2]], [b[0] * 0.78, 0.05, b[2] * 0.6 - 0.4]);
    });
    const confetti = [];
    const cc = ['#ff5f78', '#ffc728', '#4bd9a4', '#45a8ff', '#ff8acd', '#a877ff'];
    const cg = new T.PlaneGeometry(0.14, 0.075);
    const cms = cc.map((c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
    for (let i = 0; i < 56; i++) {
      const m = new T.Mesh(cg, cms[i % cms.length]);
      m.position.set((rnd() - 0.5) * 10, 3 + rnd() * 5, (rnd() - 0.5) * 5);
      m.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
      m.userData = { vy: 0.5 + rnd() * 0.7, vx: (rnd() - 0.5) * 0.6, ph: rnd() * TAU };
      scene.add(m); confetti.push(m);
    }
    return {
      scene, type: 'ceremony',
      update(dt, time) {
        stageEnv.update(dt, time);
        animals.forEach((o, i) => {
          const ph = time * 2.3 + i * 1.1;
          o.a.position.y = tops[i].top + Math.abs(Math.sin(ph)) * 0.09;
          P3.cheer(o.a, 2.3 + Math.sin(ph * 2) * 0.3);
          if (o.a.userData.crown) o.a.userData.crown.rotation.y = time * 0.6;
        });
        confetti.forEach((m) => {
          m.position.y -= dt * m.userData.vy;
          m.position.x += Math.sin(time * 1.5 + m.userData.ph) * dt * 0.5 + m.userData.vx * dt;
          m.rotation.x += dt * 2.4; m.rotation.z += dt * 1.6;
          if (m.position.y < 0.2) { m.position.y = 7.5; m.position.x = (rnd() - 0.5) * 10; }
        });
      }
    };
  };

  window.PartyWorld = W;
})();
