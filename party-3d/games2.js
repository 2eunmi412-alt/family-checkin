/* 「우리 집 3D 파티」 미니게임 9~16번 (미니골프·볼링·승부차기·농구·낚시·다트·젠가·초고속 스탑) */
(function () {
  const T = THREE;
  const TAU = Math.PI * 2;
  const PG = window.PartyGames;

  /* 공통: 3D 파워 바 위젯 (전면 카메라용) */
  function mkGauge(scene, pos, width, opts) {
    opts = opts || {};
    const grp = new T.Group(); grp.position.set(pos[0], pos[1], pos[2]); scene.add(grp);
    const bg = M3.add(grp, M3.rboxGeo(width + 0.16, 0.4, 0.1, 0.16, 0.03), new T.MeshStandardMaterial({ color: 0x423a5c, roughness: 0.5 }), [0, 0, 0], { cast: false });
    const fillGeo = M3.rboxGeo(width, 0.26, 0.12, 0.1, 0.025); fillGeo.translate(width / 2, 0, 0);
    const fill = M3.add(grp, fillGeo, new T.MeshBasicMaterial({ color: 0xffc93c, toneMapped: false }), [-width / 2, 0, 0.07], { cast: false });
    fill.scale.x = 0.01;
    const sweetW = opts.sweetW || 0.16;
    const sweet = M3.add(grp, M3.rboxGeo(width * sweetW, 0.3, 0.14, 0.1, 0.025), new T.MeshBasicMaterial({ color: 0x3fe07f, toneMapped: false }), [-width / 2 + width * (opts.sweet || 0.7), 0, 0.1], { cast: false });
    const star = M3.sparkleSprite('#ffffff', 0.3, 0.9); star.position.set(-width / 2 + width * (opts.sweet || 0.7), 0.3, 0.1); grp.add(star);
    return { grp, fill, sweet, width: width, sweetP: opts.sweet || 0.7,
      set: function (p) { fill.scale.x = Math.max(0.012, Math.min(1, p)); fill.material.color.setHex(p > this.sweetP - sweetW * 0.7 && p < this.sweetP + sweetW * 0.7 ? 0x46e884 : 0xffc93c); },
      flash: function (good) { bg.material.color.setHex(good ? 0x2fa85e : 0xb84a4a); }
    };
  }
  const mean = function (arr) { return arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length); };

  /* =========================================================
     9. 미니골프 1홀
  ========================================================= */
  PG.BUILD.golf = function (renderer, players) {
    const g = PG.mkBase('golf', renderer, players, {
      cam: { fov: 38, pos: [0, 3.6, 9.8], look: [0, 0.45, -0.6] },
      spots: [{ x: -1.85, z: 2.1, ry: Math.PI - 0.2, s: 0.95 }, { x: 3.5, z: 1.2, ry: -1.0, s: 0.95 }, { x: 3.8, z: -1.8, ry: -0.7, s: 0.95 }, { x: -3.8, z: 0.0, ry: 1.0, s: 0.95 }]
    });
    const scene = g.scene;
    // 페어웨이
    const fwTex = M3.canvasTex(256, 1024, (c, w, h) => {
      c.fillStyle = '#7bd680'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,90,40,0.08)'; c.fillRect(0, i * h / 12, w, h / 12); }
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    });
    const fw = new T.Mesh(M3.rboxGeo(2.5, 0.14, 10.6, 0.3, 0.04), [P3.gloss('#5fbf6a', { roughness: 0.6 }), new T.MeshStandardMaterial({ map: fwTex, roughness: 0.85, envMapIntensity: 0.3 }), P3.gloss('#5fbf6a', { roughness: 0.6 })]);
    fw.position.set(0, 0.07, -0.9); scene.add(fw);
    // 컵 & 깃발
    const cup = new T.Mesh(new T.CircleGeometry(0.24, 28), new T.MeshBasicMaterial({ color: 0x25301f }));
    cup.rotation.x = -Math.PI / 2; cup.position.set(0, 0.142, -3.6); scene.add(cup);
    M3.add(scene, new T.TorusGeometry(0.24, 0.03, 8, 28), P3.gloss('#ffffff', { roughness: 0.4 }), [0, 0.145, -3.6], { rot: [Math.PI / 2, 0, 0], cast: false });
    M3.add(scene, new T.CylinderGeometry(0.035, 0.04, 1.9, 8), P3.gloss('#ffffff', { roughness: 0.4 }), [0, 1.09, -3.6], { cast: false });
    const flagTex = M3.canvasTex(128, 96, (c, w, h) => {
      c.fillStyle = '#ff5f95'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2f9e5a'; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, 8, 0, TAU); c.fill();
    });
    M3.add(scene, new T.BoxGeometry(0.62, 0.42, 0.04), new T.MeshStandardMaterial({ map: flagTex, roughness: 0.6 }), [0.34, 1.78, -3.6], { cast: false });
    // 공
    const ball = M3.add(scene, new T.SphereGeometry(0.17, 24, 18), P3.gloss('#ffffff', { roughness: 0.18, clearcoat: 1 }), [0, 0.31, 2.7]);
    ball.castShadow = true;
    const ballGlow = M3.glowSprite('#ffffff', 0.7, 0.25); ballGlow.position.set(0, 0.3, 2.7); scene.add(ballGlow);
    // 파워 바
    const gauge = mkGauge(scene, [0, 2.4, 1.5], 2.6, { sweet: 0.7, sweetW: 0.13 });
    gauge.grp.scale.setScalar(1.12);
    const gaugeTxt = PG.textSprite('파워!', { size: 62, color: '#fff', stroke: '#5b4138', strokeW: 12, h: 0.44 });
    gaugeTxt.position.set(-1.95, 2.4, 1.5); scene.add(gaugeTxt);

    const START = [0, 0.31, 2.7], DIST0 = 6.3, SWEET = 0.7, MAXD = 9.0;
    const S = { phase: 'aim', gt: 0, P: 0, rollT: 0, ballT: 0, rollD: 0, restT: 0 };
    function shoot(forceP) {
      if (S.phase !== 'aim') return;
      S.P = forceP != null ? forceP : (Math.sin(S.gt * 2.7) * 0.5 + 0.5);
      S.rollD = S.P * MAXD;
      S.phase = 'roll'; S.rollT = 0;
      gauge.flash(Math.abs(S.P - SWEET) <= 0.07);
    }
    function landShot() {
      const err = Math.abs(S.rollD - DIST0);
      if (err <= 0.36) { g.score += 3; g.pop('홀인원! ⛳ +3', '#1fa85a'); ball.visible = false; ballGlow.visible = false; S.phase = 'in'; S.restT = 0; }
      else if (err <= 1.2) { g.score += 1; g.pop('아깝다! 근접 +1', '#ff9a2e'); S.phase = 'rest'; S.restT = 0; }
      else { g.pop(S.rollD > DIST0 ? '너무 세게! 💨' : '너무 약해! 🐢', '#ff6b6b'); S.phase = 'rest'; S.restT = 0; }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.phase = 'aim'; S.gt = 0; S.P = 0; S.rollT = 0; S.ballT = 0; S.restT = 0; S.rollD = 0;
      ball.visible = true; ballGlow.visible = true;
      ball.position.set(START[0], START[1], START[2]);
      gauge.grp.children[0].material.color.setHex(0x423a5c);
      gauge.set(0.02);
      this._pp = null;
    };
    g.tap = function () { if (this.started) shoot(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      if (S.phase === 'aim') {
        S.ballT = 1;
        S.gt += dt;
        S.P = Math.sin(S.gt * 2.7) * 0.5 + 0.5;
        gauge.set(S.P);
        if (this.ai) {
          const prev = (this._pp == null) ? S.P : this._pp;
          if ((prev - SWEET) * (S.P - SWEET) <= 0) shoot(Math.max(0.05, Math.min(0.95, SWEET + PG.rnd(-0.1, 0.1))));
        }
        this._pp = S.P;
        // 어드레스 자세
        a.rotation.z = Math.sin(time * 2) * 0.03;
        P3.posePaw(a, 'L', 0.8); P3.posePaw(a, 'R', 0.8);
      } else if (S.phase === 'roll') {
        S.rollT += dt;
        const k = Math.min(1, S.rollT / 0.95);
        const e = 1 - Math.pow(1 - k, 2.2);
        ball.position.z = START[2] - S.rollD * e;
        ball.position.y = START[1] + Math.sin(Math.min(1, k) * Math.PI) * 0.0;
        ball.position.x = Math.sin(k * 9) * 0.06 * (1 - k);
        ball.rotation.x -= dt * 16 * (1 - k * 0.6);
        ballGlow.position.set(ball.position.x, 0.3, ball.position.z);
        P3.cheer(a, 2.2);
        if (k >= 1) landShot();
      } else if (S.phase === 'in') {
        S.restT += dt;
        if (ball.visible) { ball.position.y = Math.max(0.12, ball.position.y - dt * 2.2); }
        a.userData.hop = 0.3;
        if (S.restT > 0.8) resetBall();
      } else if (S.phase === 'rest') {
        S.restT += dt;
        if (S.restT > 0.55) resetBall();
      }
    };
    function resetBall() {
      ball.visible = true; ballGlow.visible = true;
      ball.position.set(START[0], START[1], START[2]); ball.rotation.set(0, 0, 0);
      ballGlow.position.set(START[0], 0.3, START[2]);
      S.phase = 'aim'; S.gt = 0; S.P = 0; S.rollT = 0; S.rollD = 0; this._pp = null; g._pp = null;
      gauge.grp.children[0].material.color.setHex(0x423a5c);
    }
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     10. 볼링 1프레임
  ========================================================= */
  PG.BUILD.bowling = function (renderer, players) {
    const g = PG.mkBase('bowling', renderer, players, {
      cam: { fov: 38, pos: [0, 3.4, 9.4], look: [0, 0.4, -2.2] },
      spots: [{ x: -2.75, z: 3.0, ry: 0.5, s: 0.9 }, { x: -3.9, z: 0.2, ry: 0.95, s: 0.9 }, { x: 3.9, z: 0.2, ry: -0.95, s: 0.9 }, { x: 3.2, z: -2.4, ry: -0.6, s: 0.9 }]
    });
    const scene = g.scene;
    // 레인
    const laneTex = M3.canvasTex(256, 1024, (c, w, h) => {
      c.fillStyle = '#f3d193'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) { c.fillStyle = 'rgba(160,110,50,0.18)'; c.fillRect(0, i * h / 24, w, 2); }
      // 파울선·화살표
      c.fillStyle = '#e05a5a'; c.fillRect(0, h - 42, w, 8);
      c.fillStyle = 'rgba(120,80,40,0.55)';
      for (let i = 0; i < 7; i++) { const x = 26 + i * (w - 52) / 6, y = h * 0.62 - Math.abs(i - 3) * 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y + 22); c.lineTo(x - 8, y + 22); c.closePath(); c.fill(); }
    });
    const lane = new T.Mesh(M3.rboxGeo(2.2, 0.16, 10.8, 0.2, 0.04), [P3.gloss('#c99b5c', { roughness: 0.5 }), new T.MeshStandardMaterial({ map: laneTex, roughness: 0.42, envMapIntensity: 0.55 }), P3.gloss('#c99b5c', { roughness: 0.5 })]);
    lane.position.set(0, 0.06, -1.3); scene.add(lane);
    [-1.32, 1.32].forEach((x) => M3.add(scene, M3.rboxGeo(0.42, 0.24, 10.8, 0.16, 0.04), P3.gloss('#4c7fd6', { roughness: 0.4 }), [x, 0.06, -1.3], { cast: false }));
    // 핀
    const pins = [];
    const pinMat = P3.gloss('#fffdf6', { roughness: 0.2, clearcoat: 0.9 });
    const redMat = P3.gloss('#ff5a5f', { roughness: 0.3 });
    let pi = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c <= r; c++) {
        const x = (c - r / 2) * 0.46, z = -3.7 - r * 0.46;
        const root = new T.Group(); root.position.set(x, 0.15, z); scene.add(root);
        const body = new T.Group(); root.add(body);
        M3.add(body, M3.lathe([[0.02, 0], [0.115, 0.03], [0.14, 0.14], [0.115, 0.3], [0.07, 0.42], [0.085, 0.52], [0.1, 0.6], [0.06, 0.72], [0.02, 0.76]], 18), pinMat, [0, 0, 0]);
        M3.add(body, new T.TorusGeometry(0.095, 0.022, 8, 20), redMat, [0, 0.46, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
        M3.add(body, new T.TorusGeometry(0.08, 0.018, 8, 20), redMat, [0, 0.53, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
        pins.push({ root, body, x, z, row: r, down: false, t: 0, idx: pi++ });
      }
    }
    // 공
    const ball = M3.add(scene, new T.SphereGeometry(0.27, 26, 20), P3.gloss('#5a6bff', { roughness: 0.14, clearcoat: 1.0 }), [0, 0.42, 3.5]);
    // 조준 표시 (공 위 화살표)
    const aim = new T.Group(); scene.add(aim);
    const aimMat = new T.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false });
    M3.add(aim, new T.ConeGeometry(0.13, 0.3, 4), aimMat, [0, 0.0, 0], { rot: [Math.PI, Math.PI / 4, 0], cast: false });
    const aimLine = M3.add(aim, new T.BoxGeometry(0.03, 0.02, 2.6), new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.55, toneMapped: false }), [0, 0, -1.4], { cast: false });
    const GB = [0, 2.95, 0.7];
    const zoneBar = M3.add(scene, M3.rboxGeo(2.5, 0.2, 0.1, 0.09, 0.02), new T.MeshBasicMaterial({ color: 0x423a5c, toneMapped: false }), [GB[0], GB[1], GB[2]], { cast: false });
    const marker = M3.add(scene, M3.rboxGeo(0.22, 0.42, 0.14, 0.09, 0.025), new T.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false }), [0, GB[1], GB[2] + 0.05], { cast: false });
    const centerZone = M3.add(scene, M3.rboxGeo(0.38, 0.3, 0.12, 0.09, 0.025), new T.MeshBasicMaterial({ color: 0x3fe07f, toneMapped: false }), [0, GB[1], GB[2] + 0.07], { cast: false });
    const gaugeTxt = PG.textSprite('🎳 조준!', { size: 60, color: '#fff', stroke: '#5b4138', strokeW: 12, h: 0.44 });
    gaugeTxt.position.set(-1.78, GB[1], GB[2]); scene.add(gaugeTxt);

    const S = { phase: 'aim', gt: 0, aimX: 0, rolls: 2, rollT: 0, restT: 0, bx: 0, hit: false, knocked: 0 };
    function knockPin(p) { if (!p.down) { p.down = true; p.t = 0; S.knocked++; } }
    function shoot(forceX) {
      if (S.phase !== 'aim') return;
      S.aimX = forceX != null ? forceX : Math.sin(S.gt * 2.6) * 1.0;
      S.phase = 'roll'; S.rollT = 0; S.hit = false;
      aim.visible = false; marker.visible = false;
      ball.position.x = S.aimX;
    }
    function resolve() {
      // 맞은 핀 + 연쇄
      const standing = pins.filter((p) => !p.down);
      const hitNow = standing.filter((p) => Math.abs(p.x - S.bx) <= 0.26);
      if (!hitNow.length) { g.pop('아깝다! 거터! 😵', '#8f7bff'); }
      hitNow.forEach(knockPin);
      for (let pass = 0; pass < 4; pass++) {
        pins.filter((p) => p.down).forEach((d) => {
          pins.forEach((p) => { if (!p.down && p.row === d.row + 1 && Math.abs(p.x - d.x) <= 0.24) knockPin(p); });
        });
      }
      if (hitNow.length) g.pop('스트라이크급! 💥 +' + S.knocked, '#ff8a3c');
      S.phase = 'settle'; S.restT = 0;
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      pins.forEach((p) => { p.down = false; p.t = 0; p.body.rotation.set(0, 0, 0); p.root.position.set(p.x, 0.15, p.z); p.body.visible = true; });
      S.phase = 'aim'; S.gt = 0; S.rolls = 2; S.knocked = 0; S.rollT = 0; S.hit = false;
      ball.position.set(0, 0.42, 3.5); ball.rotation.set(0, 0, 0); ball.visible = true; aim.visible = true; marker.visible = true;
      this._ax = null;
    };
    g.tap = function () { if (this.started) shoot(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      if (S.phase === 'aim') {
        S.gt += dt;
        S.aimX = Math.sin(S.gt * 2.6) * 1.0;
        ball.position.x = S.aimX;
        aim.position.set(S.aimX, 0.82, 3.15);
        aim.children[0].rotation.y += dt * 2;
        aimLine.position.x = 0;
        marker.position.x = S.aimX * 1.18;
        if (this.ai) {
          const prev = (this._ax == null) ? S.aimX : this._ax;
          if (prev * S.aimX <= 0) shoot(PG.rnd(-0.5, 0.5));
        }
        this._ax = S.aimX;
        P3.posePaw(a, 'L', 0.9); P3.posePaw(a, 'R', 0.9);
      } else if (S.phase === 'roll') {
        S.rollT += dt;
        const k = Math.min(1, S.rollT / 0.82);
        ball.position.z = 3.5 - 8.4 * k;
        ball.rotation.x -= dt * 18;
        if (!S.hit && ball.position.z <= -3.7) { S.hit = true; S.bx = S.aimX; }
        if (!S.hit && S.bx == null) S.bx = S.aimX;
        if (k >= 1) resolve();
      } else if (S.phase === 'settle') {
        S.restT += dt;
        if (S.restT > 1.0) {
          S.rolls--;
          if (S.rolls <= 0 || pins.every((p) => p.down)) { this.done = true; S.phase = 'end'; }
          else {
            ball.visible = true; ball.position.set(0, 0.42, 3.5); ball.rotation.set(0, 0, 0);
            aim.visible = true; marker.visible = true;
            S.phase = 'aim'; S.gt = 0; g._ax = null; this.score = S.knocked;
          }
        }
      }
      // 쓰러지는 핀 애니메이션
      pins.forEach((p) => {
        if (p.down && p.t < 1) {
          p.t = Math.min(1, p.t + dt * 2.8);
          const k = p.t;
          p.body.rotation.x = k * 1.45;
          p.body.rotation.z = Math.sin(p.idx * 2.3) * 0.4 * k;
          p.root.position.z = p.z - k * 0.45;
          if (k >= 1) p.body.visible = false;
        }
      });
      if (S.phase !== 'end') this.score = S.knocked;
      if (S.phase === 'end') { g.score = S.knocked; }
      // 핀 미세 흔들
      pins.forEach((p) => { if (!p.down) p.body.position.y = 0; });
      a.rotation.z = 0;
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     11. 승부차기
     ========================================================= */
  PG.BUILD.penalty = function (renderer, players) {
    const g = PG.mkBase('penalty', renderer, players, {
      cam: { fov: 38, pos: [0, 2.5, 6.8], look: [0, 0.8, -1.9] },
      spots: [{ x: -2.2, z: 1.4, ry: Math.PI - 0.35, s: 0.85 }, { x: -3.6, z: 0.4, ry: 0.7, s: 0.85 }, { x: 3.6, z: 0.4, ry: -0.7, s: 0.85 }, { x: -4.0, z: -2.6, ry: 0.7, s: 0.85 }]
    });
    const scene = g.scene;
    // 잔디
    const turfTex = M3.canvasTex(256, 512, (c, w, h) => {
      for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#7bdc85' : '#6ccf78'; c.fillRect(0, i * h / 10, w, h / 10 + 1); }
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 6;
      c.strokeRect(10, h * 0.3, w - 20, h * 0.62);
      c.beginPath(); c.arc(w / 2, h * 0.62, 40, 0, TAU); c.stroke();
    });
    const turf = new T.Mesh(M3.rboxGeo(6.4, 0.14, 9.6, 0.3, 0.04), [P3.gloss('#5ebf6b', { roughness: 0.6 }), new T.MeshStandardMaterial({ map: turfTex, roughness: 0.85, envMapIntensity: 0.3 }), P3.gloss('#5ebf6b', { roughness: 0.6 })]);
    turf.position.set(0, 0.07, -0.8); scene.add(turf);
    // 골대
    const goalZ = -3.6, postL = 1.2;
    const postMat = P3.gloss('#ffffff', { roughness: 0.3, clearcoat: 0.7 });
    M3.add(scene, new T.CylinderGeometry(0.075, 0.075, 1.28, 14), postMat, [-postL, 0.72, goalZ]);
    M3.add(scene, new T.CylinderGeometry(0.075, 0.075, 1.28, 14), postMat, [postL, 0.72, goalZ]);
    M3.add(scene, new T.CylinderGeometry(0.075, 0.075, postL * 2 + 0.15, 14), postMat, [0, 1.36, goalZ], { rot: [0, 0, Math.PI / 2] });
    // 그물 (격자 캔버스, 반투명)
    const netTex = M3.canvasTex(256, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2;
      for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * w / 16, 0); c.lineTo(i * w / 16, h); c.stroke(); }
      for (let j = 0; j <= 8; j++) { c.beginPath(); c.moveTo(0, j * h / 8); c.lineTo(w, j * h / 8); c.stroke(); }
    });
    netTex.wrapS = T.RepeatWrapping;
    const netMat = new T.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false });
    const netBack = new T.Mesh(new T.PlaneGeometry(postL * 2, 1.32), netMat); netBack.position.set(0, 0.72, goalZ - 0.85); scene.add(netBack);
    const netTop = new T.Mesh(new T.PlaneGeometry(postL * 2, 0.9), netMat); netTop.position.set(0, 1.36, goalZ - 0.42); netTop.rotation.x = -Math.PI / 2 + 0.15; scene.add(netTop);
    [-1, 1].forEach((s) => { const nm = new T.Mesh(new T.PlaneGeometry(0.9, 1.32), netMat); nm.position.set(s * postL, 0.72, goalZ - 0.42); nm.rotation.y = Math.PI / 2; scene.add(nm); });
    // 키퍼 (곰돌이)
    const keeper = new T.Group(); keeper.position.set(0, 0.14, goalZ + 0.62); scene.add(keeper);
    const kb = P3.makeAnimal('bear', { collar: '#2fbf71', scale: 0.95 }); keeper.add(kb);
    P3.cheer(kb, 2.35);
    // 공
    const ball = M3.add(scene, new T.SphereGeometry(0.19, 24, 18), P3.gloss('#ffffff', { roughness: 0.2, clearcoat: 0.9 }), [0, 0.33, 2.2]);
    const S = { phase: 'aim', flyT: 0, restT: 0, tx: 0, ty: 0.6, sx: 0, sy: 0, sz: 0, save: false, lean: 0, goalT: 0 };
    const aimRing = M3.add(scene, new T.TorusGeometry(0.22, 0.045, 8, 24), new T.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false }), [0, 0.6, goalZ + 0.04], { cast: false });
    const planeZ = goalZ + 0.05;
    const plane = new T.Plane(new T.Vector3(0, 0, 1), -planeZ);
    const keeperX = function (t) { return Math.sin(t * 1.9) * 0.82; };
    function shootAt(tx, ty) {
      S.tx = tx; S.ty = ty; S.sx = 0; S.sy = 0.33; S.sz = 2.2;
      S.phase = 'fly'; S.flyT = 0; S.save = false;
      const kx = keeperX(g.t + 0.42);
      S.save = Math.abs(tx - kx) < 0.46 && ty < 1.05;
      S.lean = tx > 0 ? 1 : -1;
      aimRing.visible = false;
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.phase = 'aim'; S.flyT = 0; S.restT = 0; S.lean = 0;
      ball.position.set(0, 0.33, 2.2); ball.visible = true; aimRing.visible = true;
      keeper.position.x = keeperX(0); kb.rotation.z = 0;
    };
    g.tap = function (ray) {
      if (!this.started || S.phase !== 'aim') return;
      const p = new T.Vector3();
      if (!ray.ray.intersectPlane(plane, p)) return;
      if (Math.abs(p.x) <= postL - 0.12 && p.y >= 0.12 && p.y <= 1.3) shootAt(p.x, p.y);
      else g.pop('골대 밖! ⚽ 노파!', '#8f7bff');
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      keeper.position.x = keeperX(this.t);
      kb.rotation.z += ((S.phase === 'fly' || S.phase === 'rest' ? S.lean * 0.5 * Math.min(1, S.flyT / 0.3) : 0) - kb.rotation.z) * Math.min(1, dt * 10);
      kb.position.y = Math.abs(Math.sin(time * 5)) * 0.04;
      if (S.phase === 'aim') {
        aimRing.position.x = Math.sin(time * 3) * 0.01; aimRing.rotation.z = time * 2;
        aimRing.scale.setScalar(1 + Math.sin(time * 6) * 0.08);
        if (this.ai) {
          if (!S.aiT) S.aiT = 1;
          S.aiT -= dt;
          if (S.aiT <= 0) {
            S.aiT = 0;
            const kx = keeperX(g.t + 0.42);
            const tx = kx > 0 ? -0.75 : 0.75;
            shootAt(tx + PG.rnd(-0.12, 0.12), 0.62);
          }
        }
        P3.posePaw(a, 'L', 0.7); P3.posePaw(a, 'R', 0.7);
      } else if (S.phase === 'fly') {
        S.flyT += dt;
        const k = Math.min(1, S.flyT / 0.4);
        ball.position.x = S.tx * k;
        ball.position.z = 2.2 + (goalZ - 0.15 - 2.2) * k;
        ball.position.y = 0.33 + (S.ty - 0.33) * k + Math.sin(k * Math.PI) * 0.28;
        ball.rotation.x -= dt * 20;
        if (k >= 1) {
          if (S.save) {
            g.pop('막혔다! 🧤 선방!', '#ff8a3c'); g.cast[g.active].userData.hop = 0;
            S.phase = 'rest'; S.restT = 0; S.saveDir = S.lean; ball.userData.vx = -S.lean * 1.4; ball.userData.vy = 1.5; ball.userData.vz = 3.2;
          } else {
            g.score++; g.pop('골!! ⚽ +1', '#1fa85a'); g.cast[g.active].userData.hop = 0.32;
            S.phase = 'goal'; S.goalT = 0;
          }
        }
      } else if (S.phase === 'goal') {
        S.goalT += dt;
        ball.position.z -= dt * 1.6; ball.position.y = Math.max(0.3, ball.position.y - dt * 0.3);
        if (S.goalT > 0.75) { S.phase = 'rest'; S.restT = 0; }
      } else if (S.phase === 'rest') {
        S.restT += dt;
        if (S.save) {
          ball.position.x += ball.userData.vx * dt; ball.position.y += ball.userData.vy * dt;
          ball.position.z += ball.userData.vz * dt; ball.userData.vy -= 6 * dt;
          if (ball.position.y < 0.3) S.restT = 9;
        }
        if (S.restT > 0.75) {
          ball.position.set(0, 0.33, 2.2); ball.rotation.set(0, 0, 0);
          S.phase = 'aim'; S.aiT = 0; aimRing.visible = true; S.lean = 0;
        }
      }
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     12. 농구 자유투
     ========================================================= */
  PG.BUILD.basket = function (renderer, players) {
    const g = PG.mkBase('basket', renderer, players, {
      cam: { fov: 40, pos: [0, 2.9, 8.2], look: [0, 2.05, -1.2] },
      spots: [{ x: -2.0, z: 1.8, ry: 0.4, s: 0.92 }, { x: -3.9, z: 1.2, ry: 0.9, s: 0.9 }, { x: 3.6, z: -0.6, ry: -0.6, s: 0.9 }, { x: -3.6, z: -2.6, ry: 0.7, s: 0.9 }]
    });
    const scene = g.scene;
    // 코트
    const courtTex = M3.canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#f3c98b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(160,110,60,0.12)'; c.fillRect(i * w / 16, 0, 1.5, h); c.fillRect(0, i * h / 16, w, 1.5); }
      c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, 74, 0, TAU); c.stroke();
    });
    const court = new T.Mesh(M3.rboxGeo(6.0, 0.12, 8.4, 0.3, 0.04), [P3.gloss('#d8a967', { roughness: 0.6 }), new T.MeshStandardMaterial({ map: courtTex, roughness: 0.6, envMapIntensity: 0.35 }), P3.gloss('#d8a967', { roughness: 0.6 })]);
    court.position.set(0, 0.06, -0.4); scene.add(court);
    // 골대
    const hoop = new T.Group(); scene.add(hoop);
    M3.add(hoop, new T.CylinderGeometry(0.09, 0.11, 3.0, 12), P3.gloss('#ffffff', { roughness: 0.4 }), [0, 1.5, -3.75]);
    M3.add(hoop, M3.rboxGeo(1.62, 1.06, 0.09, 0.12, 0.03), P3.gloss('#fffdf7', { roughness: 0.35 }), [0, 3.12, -3.4]);
    M3.add(hoop, M3.rboxGeo(0.62, 0.5, 0.02, 0.04, 0.008), new T.MeshStandardMaterial({ color: 0xff5a5f, roughness: 0.5 }), [0, 2.82, -3.34], { cast: false });
    const rim = M3.add(hoop, new T.TorusGeometry(0.31, 0.045, 10, 30), P3.gloss('#ff6a2a', { roughness: 0.3, clearcoat: 0.7 }), [0, 2.55, -2.86], { rot: [Math.PI / 2, 0, 0] });
    M3.add(hoop, new T.BoxGeometry(0.08, 0.06, 0.3), P3.gloss('#ff6a2a', { roughness: 0.3 }), [0, 2.55, -3.2], { cast: false });
    // 그물
    const netGeo = new T.CylinderGeometry(0.31, 0.2, 0.44, 12, 3, true);
    const netMat = new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.85 });
    M3.add(hoop, netGeo, netMat, [0, 2.32, -2.86], { cast: false });
    // 공 (손에 든 위치)
    const HOLD = [-1.2, 1.3, 2.3];
    const ball = M3.add(scene, new T.SphereGeometry(0.21, 24, 18), P3.gloss('#ff8a2a', { roughness: 0.32, clearcoat: 0.7 }), HOLD);
    // 공 줄무늬
    [0, Math.PI / 2].forEach((r) => M3.add(ball, new T.TorusGeometry(0.213, 0.012, 6, 30), new T.MeshBasicMaterial({ color: 0x4a2410 }), [0, 0, 0], { rot: [r, 0, 0], cast: false }));
    const gauge = mkGauge(scene, [1.62, 2.52, 1.4], 2.5, { sweet: 0.74, sweetW: 0.15 });
    gauge.grp.scale.setScalar(0.76);
    const S = { phase: 'aim', gt: 0, P: 0, flyT: 0, restT: 0, tx: 0, ty: 2.62, tz: -2.86, res: 0, bx: HOLD[0], by: HOLD[1], bz: HOLD[2] };
    function shoot(forceP) {
      if (S.phase !== 'aim') return;
      S.P = forceP != null ? forceP : (Math.sin(S.gt * 2.35) * 0.5 + 0.5);
      S.bx = ball.position.x; S.by = ball.position.y; S.bz = ball.position.z;
      const err = Math.abs(S.P - 0.74);
      if (err <= 0.06) { S.res = 2; S.tx = 0; S.ty = 2.62; }
      else if (err <= 0.17) { S.res = 1; S.tx = PG.rnd(0.05, 0.14) * (Math.random() < 0.5 ? -1 : 1); S.ty = 2.58; }
      else { S.res = 0; S.tx = (S.P > 0.74 ? 1 : -1) * PG.rnd(0.55, 0.85); S.ty = 2.3; }
      S.tz = -2.86;
      S.phase = 'fly'; S.flyT = 0;
      gauge.flash(S.res > 0);
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.phase = 'aim'; S.gt = 0; S.flyT = 0; S.restT = 0;
      ball.position.set(HOLD[0], HOLD[1], HOLD[2]); ball.visible = true; ball.rotation.set(0, 0, 0);
      gauge.grp.children[0].material.color.setHex(0x423a5c);
      gauge.set(0.02); this._pp = null;
    };
    g.tap = function () { if (this.started) shoot(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      if (S.phase === 'aim') {
        S.gt += dt;
        S.P = Math.sin(S.gt * 2.35) * 0.5 + 0.5;
        gauge.set(S.P);
        const bob = Math.sin(time * 4) * 0.025;
        ball.position.set(HOLD[0], HOLD[1] + bob, HOLD[2]);
        P3.posePaw(a, 'L', 1.9 + Math.sin(time * 4) * 0.12, 0.06); P3.posePaw(a, 'R', 1.9 + Math.sin(time * 4) * 0.12, 0.06);
        a.position.y = Math.abs(Math.sin(time * 3.2)) * 0.04;
        if (this.ai) {
          const prev = (this._pp == null) ? S.P : this._pp;
          if ((prev - 0.74) * (S.P - 0.74) <= 0) shoot(Math.max(0.05, Math.min(0.95, 0.74 + PG.rnd(-0.11, 0.11))));
        }
        this._pp = S.P;
      } else if (S.phase === 'fly') {
        S.flyT += dt;
        const k = Math.min(1, S.flyT / 0.78);
        ball.position.x = S.bx + (S.tx - S.bx) * k;
        ball.position.z = S.bz + (S.tz - S.bz) * k;
        ball.position.y = S.by + (S.ty - S.by) * k + Math.sin(k * Math.PI) * 2.15;
        ball.rotation.x -= dt * 14;
        P3.cheer(a, 2.4);
        if (k >= 1) {
          if (S.res === 2) { g.score++; g.pop('스윽! 🏀 +1', '#1fa85a'); g.cast[g.active].userData.hop = 0.3; }
          else if (S.res === 1) { g.score++; g.pop('빙글빙글 들어감! 🏀 +1', '#ff9a2e'); g.cast[g.active].userData.hop = 0.3; }
          else g.pop('아깝다! 🏀', '#ff6b6b');
          S.phase = 'drop'; S.restT = 0;
        }
      } else if (S.phase === 'drop') {
        S.restT += dt;
        if (S.res > 0) {
          ball.position.y -= dt * 2.4; ball.position.x += Math.sin(S.restT * 18) * 0.004;
        } else {
          ball.position.x += (S.tx > 0 ? 1 : -1) * dt * 1.6; ball.position.y -= dt * 1.8; ball.rotation.z += dt * 9;
        }
        if (S.restT > 0.62) {
          ball.position.set(HOLD[0], HOLD[1], HOLD[2]); ball.rotation.set(0, 0, 0);
          S.phase = 'aim'; S.gt = 0; S.P = 0; g._pp = null;
          gauge.grp.children[0].material.color.setHex(0x423a5c);
        }
      }
      // 골대 살짝 흔들
      hoop.rotation.z = S.phase === 'drop' && S.res === 1 ? Math.sin(S.restT * 30) * 0.01 : 0;
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     13. 물고기 낚시
     ========================================================= */
  PG.BUILD.fishing = function (renderer, players) {
    const g = PG.mkBase('fishing', renderer, players, {
      cam: { fov: 36, pos: [0, 4.6, 10.4], look: [0, 0.6, 0.1] },
      spots: [{ x: -0.85, z: 3.2, ry: Math.PI + 0.15, s: 0.95 }, { x: -3.8, z: 2.4, ry: 0.8, s: 0.92 }, { x: 3.8, z: 2.4, ry: -0.8, s: 0.92 }, { x: -4.0, z: -0.9, ry: 0.7, s: 0.92 }]
    });
    const scene = g.scene;
    // 연못
    const waterMat = new T.MeshPhysicalMaterial({ color: 0x35bdf0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.0, emissive: 0x0b5a7a, emissiveIntensity: 0.22 });
    M3.add(scene, new T.CylinderGeometry(3.1, 3.1, 0.1, 56), waterMat, [0, 0.06, -0.1], { cast: false });
    M3.add(scene, new T.TorusGeometry(3.1, 0.16, 10, 64), P3.gloss('#c49a66', { roughness: 0.8 }), [0, 0.09, -0.1], { rot: [Math.PI / 2, 0, 0], cast: false });
    // 물결 링
    const ripples = [];
    for (let i = 0; i < 3; i++) {
      const r = new T.Mesh(new T.TorusGeometry(1, 0.03, 6, 40), new T.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0.5, depthWrite: false }));
      r.rotation.x = Math.PI / 2; r.position.set(0.2, 0.12, -0.35); scene.add(r); ripples.push(r);
    }
    // 나무 데크
    M3.add(scene, M3.rboxGeo(2.6, 0.2, 1.9, 0.25, 0.05), P3.gloss('#d9a86c', { roughness: 0.75 }), [0, 0.2, 3.1]);
    for (let i = 0; i < 5; i++) M3.add(scene, new T.BoxGeometry(2.5, 0.02, 0.05), P3.std('#b9854e', { roughness: 0.8 }), [0, 0.305, 2.35 + i * 0.38], { cast: false });
    // 낚싯대 + 줄
    const rodTip = [-0.05, 2.5, 1.25];
    const holder = new T.Group(); holder.position.set(-0.28, 1.32, 3.08); holder.rotation.z = -0.3; scene.add(holder);
    P3.between(holder, [0, 0, 0], [0.05, 0.32, -0.55], 0.03, 0.045, P3.gloss('#8a5a34', { roughness: 0.5 }), 8);
    P3.between(holder, [0.05, 0.32, -0.55], [rodTip[0] + 0.28, rodTip[1] - 1.32, rodTip[2] - 3.08], 0.012, 0.03, P3.gloss('#8a5a34', { roughness: 0.5 }), 8);
    // 찌
    const BOB = [0.3, 0.16, -0.45];
    const bobber = new T.Group(); bobber.position.set(BOB[0], BOB[1], BOB[2]); bobber.scale.setScalar(1.35); scene.add(bobber);
    M3.add(bobber, new T.SphereGeometry(0.11, 16, 12), P3.gloss('#ff4f5f', { roughness: 0.3 }), [0, 0, 0]);
    M3.add(bobber, new T.SphereGeometry(0.115, 16, 10), P3.gloss('#ffffff', { roughness: 0.3 }), [0, -0.06, 0], { scale: [1, 0.55, 1] });
    M3.add(bobber, new T.CylinderGeometry(0.018, 0.018, 0.22, 6), P3.gloss('#fff36b', { roughness: 0.3 }), [0, 0.16, 0], { cast: false });
    const lineA = new T.Vector3(rodTip[0], rodTip[1], rodTip[2]);
    const bobTop = new T.Vector3(BOB[0], BOB[1] + 0.2, BOB[2]);
    const lineMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const lineGeo = new T.CylinderGeometry(0.008, 0.008, 1, 4); lineGeo.translate(0, 0.5, 0);
    const line = new T.Mesh(lineGeo, lineMat);
    const ld = new T.Vector3().subVectors(bobTop, lineA);
    line.position.copy(lineA); line.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), ld.clone().normalize()); line.scale.y = ld.length();
    scene.add(line);
    // 물고기 1마리
    const FCOL = ['#ff9a3c', '#ff6fae', '#6fb8ff', '#7fe08f'];
    const fish = new T.Group(); fish.visible = false; fish.scale.setScalar(1.35); scene.add(fish);
    const fb = new T.Group(); fish.add(fb);
    M3.add(fb, new T.SphereGeometry(0.3, 20, 14), P3.gloss('#ff9a3c', { roughness: 0.3, clearcoat: 0.7 }), [0, 0, 0], { scale: [1.25, 0.8, 0.6] });
    M3.add(fb, new T.ConeGeometry(0.2, 0.34, 12), P3.gloss('#ff7a2a', { roughness: 0.35 }), [-0.42, 0, 0], { rot: [0, 0, -Math.PI / 2], scale: [0.5, 1, 1] });
    M3.add(fb, new T.ConeGeometry(0.12, 0.22, 10), P3.gloss('#ffb066', { roughness: 0.35 }), [0, 0.24, 0], { rot: [0, 0, -0.4] });
    [-1, 1].forEach((s) => M3.add(fb, new T.SphereGeometry(0.055, 10, 8), P3.gloss('#241d2a', { roughness: 0.2 }), [0.22, 0.07, s * 0.16]));
    // ❗ 경고
    const excl = PG.textSprite('!', { size: 150, color: '#ff3b3b', stroke: '#ffffff', strokeW: 20, h: 1.2 });
    excl.position.set(BOB[0], 1.05, BOB[2]); excl.visible = false; scene.add(excl);
    const splash = M3.glowSprite('#c8f4ff', 2.1, 0.0); splash.position.set(BOB[0], 0.2, BOB[2]); scene.add(splash);

    const S = { state: 'idle', stT: 0, wait: 0.7, ax: 0, az: 0, fx: 0, fz: 0, tx: 0, tz: 0, biteT: 0, sx: 0, sz: 0 };
    function readyFish() {
      const a = PG.rnd(0, TAU), r = PG.rnd(1.9, 2.6);
      S.ax = Math.cos(a) * r; S.az = -0.1 + Math.sin(a) * r;
      S.tx = BOB[0] + 0.15; S.tz = BOB[2] + 0.1;
      S.fx = S.ax; S.fz = S.az;
      fish.position.set(S.fx, 0.1, S.fz); fish.visible = true;
      S.state = 'swim'; S.stT = 0; S.swimDur = PG.rnd(0.95, 1.5);
      fb.material; fish.rotation.y = Math.atan2(S.tz - S.fz, S.tx - S.fx);
    }
    function startBite() {
      S.state = 'bite'; S.stT = 0; S.biteT = 0.95;
      excl.visible = true;
      g.pop('입질! ❗ 지금 탭!', '#ff3b3b');
    }
    function catchFish() {
      S.state = 'caught'; S.stT = 0;
      g.score++; g.pop('월척! 🎣 +1', '#1fa85a');
      g.cast[g.active].userData.hop = 0.34;
      excl.visible = false;
      S.sx = fish.position.x; S.sz = fish.position.z;
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.state = 'idle'; S.stT = 0; S.wait = 0.6; fish.visible = false; excl.visible = false;
      bobber.position.set(BOB[0], BOB[1], BOB[2]); splash.material.opacity = 0;
      aiReact = -1;
    };
    let aiReact = -1;
    g.tap = function () {
      if (!this.started) return;
      if (S.state === 'bite') catchFish();
      else if (S.state === 'swim') { S.state = 'escape'; S.stT = 0; g.pop('놓쳤어요! 💦', '#8f7bff'); excl.visible = false; }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      // 물결
      ripples.forEach((r, i) => { const k = ((time * 0.35 + i / 3) % 1); r.scale.setScalar(0.4 + k * 2.6); r.material.opacity = 0.42 * (1 - k); });
      S.stT += dt;
      if (S.state === 'idle') {
        S.wait -= dt;
        if (S.wait <= 0) readyFish();
      } else if (S.state === 'swim') {
        const k = Math.min(1, S.stT / S.swimDur);
        fish.position.x = S.fx + (S.tx - S.fx) * k + Math.sin(k * 9) * 0.16 * (1 - k);
        fish.position.z = S.fz + (S.tz - S.fz) * k + Math.cos(k * 9) * 0.16 * (1 - k);
        fish.position.y = 0.1 + Math.sin(time * 6) * 0.02;
        fish.rotation.y = Math.atan2(S.tz - S.fz, S.tx - S.fx) + Math.sin(time * 12) * 0.12;
        if (k >= 1) startBite();
      } else if (S.state === 'bite') {
        S.biteT -= dt;
        bobber.position.y = BOB[1] - 0.12 - Math.abs(Math.sin(time * 16)) * 0.06;
        fish.position.x = S.tx + Math.sin(time * 22) * 0.05;
        fish.position.z = S.tz;
        fish.rotation.y = Math.atan2(S.tz - S.fz, S.tx - S.fx) + Math.sin(time * 26) * 0.25;
        excl.position.y = 1.02 + Math.sin(time * 12) * 0.08;
        splash.material.opacity = 0.4 + Math.sin(time * 18) * 0.2;
        if (this.ai) {
          if (aiReact < 0) aiReact = PG.rnd(0.22, 0.36);
          aiReact -= dt;
          if (aiReact <= 0) { aiReact = -1; catchFish(); }
        }
        if (S.biteT <= 0) { S.state = 'escape'; S.stT = 0; excl.visible = false; g.pop('도망갔다! 🐟💨', '#8f7bff'); }
      } else if (S.state === 'caught') {
        // 공중으로 낚아 올리기
        const k = Math.min(1, S.stT / 0.6);
        fish.position.x = S.sx + (0.3 - S.sx) * k;
        fish.position.z = S.sz + (2.6 - S.sz) * k;
        fish.position.y = 0.1 + Math.sin(k * Math.PI) * 2.2 + k * 1.0;
        fish.rotation.y += dt * 14; fish.rotation.z = Math.sin(k * Math.PI) * 0.8;
        bobber.position.y = BOB[1] + Math.sin(k * Math.PI) * 0.3;
        splash.material.opacity = Math.max(0, 0.5 - k * 0.5);
        if (k >= 1) { fish.visible = false; S.state = 'idle'; S.wait = 0.55; bobber.position.set(BOB[0], BOB[1], BOB[2]); splash.material.opacity = 0; }
      } else if (S.state === 'escape') {
        fish.position.x += (S.fx - fish.position.x) * Math.min(1, dt * 4) + (S.fx > 0 ? 1 : -1) * dt * 1.5;
        fish.position.z -= dt * 0.8;
        fish.position.y = 0.06;
        bobber.position.y = BOB[1];
        splash.material.opacity = Math.max(0, 0.4 - S.stT);
        if (S.stT > 0.6) { fish.visible = false; S.state = 'idle'; S.wait = 0.5; }
      }
      // 낚시꾼 자세
      const ph = time * 2.4;
      a.position.y = a.userData.home.y + Math.abs(Math.sin(ph)) * 0.03;
      P3.posePaw(a, 'L', 1.35 + Math.sin(ph) * 0.08, 0.06); P3.posePaw(a, 'R', 1.15 + Math.sin(ph + 0.6) * 0.12, 0.06);
      if (S.state === 'bite') a.rotation.z = Math.sin(time * 20) * 0.02; else a.rotation.z = 0;
      line.visible = true;
    };
    g.onStart = function () { this.started = true; S.wait = 0.4; };
    return g;
  };

  /* =========================================================
     14. 회전 과녁 다트
  ========================================================= */
  PG.BUILD.dart = function (renderer, players) {
    const g = PG.mkBase('dart', renderer, players, {
      cam: { fov: 36, pos: [0, 2.6, 8.0], look: [0, 2.05, -0.9] },
      spots: [{ x: -2.35, z: 0.9, ry: Math.PI - 0.4, s: 0.95 }, { x: -4.2, z: -1.0, ry: 0.7, s: 0.92 }, { x: 4.2, z: -1.0, ry: -0.7, s: 0.92 }, { x: 2.6, z: 0.35, ry: Math.PI + 0.5, s: 0.9 }]
    });
    const scene = g.scene;
    // 받침 판
    M3.add(scene, M3.rboxGeo(2.9, 2.9, 0.16, 0.4, 0.05), P3.gloss('#fff1d8', { roughness: 0.45 }), [0, 2.1, -1.62]);
    M3.add(scene, M3.rboxGeo(2.66, 2.66, 0.08, 0.3, 0.03), P3.gloss('#ffe0b5', { roughness: 0.5 }), [0, 2.1, -1.53], { cast: false });
    // 다트판 원판들
    const board = new T.Group(); board.position.set(0, 2.1, -1.45); scene.add(board);
    const rings = [[0.98, '#ff5f6d'], [0.8, '#fff6e6'], [0.62, '#3fc7b8'], [0.44, '#fff6e6'], [0.27, '#ff5f6d'], [0.13, '#ffd23f']];
    rings.forEach((r, i) => {
      const m = M3.add(board, new T.CircleGeometry(r[0], 48), new T.MeshStandardMaterial({ color: r[1], roughness: 0.55, envMapIntensity: 0.35 }), [0, 0, i * 0.012], { cast: false });
    });
    M3.add(board, new T.TorusGeometry(0.98, 0.07, 10, 48), P3.gloss('#3a3350', { roughness: 0.4 }), [0, 0, 0.03], { cast: false });
    // 금빛 불스아이 존 (맨 위)
    const bullTex = M3.canvasTex(64, 64, (c, w, h) => {
      const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,236,140,0.95)'); gr.addColorStop(1, 'rgba(255,210,60,0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    const topGlow = new T.Sprite(new T.SpriteMaterial({ map: bullTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    topGlow.position.set(0, 1.08, 0.1); topGlow.scale.set(0.8, 0.6, 1); board.add(topGlow);
    const zoneArc = M3.add(board, new T.RingGeometry(0.86, 1.12, 20, 1, Math.PI / 2 - 0.3, 0.6), new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }), [0, 0, 0.075], { cast: false });
    // 회전 화살표 (시계 반대방향)
    const pointer = new T.Group(); pointer.position.set(0, 0, 0.1); board.add(pointer);
    M3.add(pointer, new T.BoxGeometry(0.92, 0.085, 0.06), new T.MeshBasicMaterial({ color: 0x3b3566, toneMapped: false }), [0.78, 0, 0], { cast: false });
    M3.add(pointer, new T.ConeGeometry(0.15, 0.3, 3), new T.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false }), [1.28, 0, 0], { rot: [0, 0, -Math.PI / 2], cast: false });
    const pGlow = M3.glowSprite('#fff3a0', 0.8, 0.7); pGlow.position.set(1.2, 0, 0.02); pointer.add(pGlow);
    M3.add(pointer, new T.CylinderGeometry(0.1, 0.1, 0.1, 16), P3.gold(), [0, 0, 0.02], { rot: [Math.PI / 2, 0, 0], cast: false });
    // 다트 풀
    const DPOOL = 8, darts = [];
    for (let i = 0; i < DPOOL; i++) {
      const d = new T.Group();
      M3.add(d, new T.CylinderGeometry(0.022, 0.022, 0.42, 8), P3.gloss('#6f7bff', { roughness: 0.3 }), [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
      M3.add(d, new T.ConeGeometry(0.05, 0.16, 10), P3.gold(), [0, 0, 0.27], { rot: [Math.PI / 2, 0, 0] });
      M3.add(d, new T.ConeGeometry(0.09, 0.18, 4), P3.gloss('#ff5f95', { roughness: 0.4 }), [0, 0, -0.26], { rot: [-Math.PI / 2, 0, 0] });
      d.visible = false; scene.add(d);
      darts.push({ g: d, on: false, t: 0, sx: 0, sy: 0, sz: 0, ex: 0, ey: 0, ez: 0 });
    }
    let dartIdx = 0;

    const S = { theta: Math.PI / 2, cool: 0, dartsThrown: 0 };
    const baseRot = function (t) { return Math.PI / 2 + 0.95 + t * 2.0; };
    function throwDart() {
      if (S.cool > 0) return;
      S.cool = 0.3;
      const th = S.theta;
      // 위(π/2) 와의 각도 차이
      let d = Math.abs(((th - Math.PI / 2) % TAU + TAU + Math.PI) % TAU - Math.PI);
      let pts = 0, rad = 1.1;
      if (d <= 0.26) { pts = 3; rad = 0.07; }
      else if (d <= 0.62) { pts = 2; rad = 0.36; }
      else if (d <= 1.05) { pts = 1; rad = 0.7; }
      else { pts = 0; rad = 1.12; }
      const hx = Math.cos(th) * rad, hy = Math.sin(th) * rad;
      const dt = darts[dartIdx]; dartIdx = (dartIdx + 1) % DPOOL;
      dt.on = true; dt.t = 0;
      dt.sx = 0.5; dt.sy = 0.8; dt.sz = 2.3;
      dt.ex = hx; dt.ey = 2.1 + hy; dt.ez = -1.33 + (pts === 3 ? 0.0 : 0.01);
      dt.pts = pts; dt.done = false;
      dt.g.visible = true;
      dt.g.position.set(dt.sx, dt.sy, dt.sz);
      S.dartsThrown++;
      if (pts === 3) { g.score += 3; g.pop('불스아이! 🎯 +3', '#ffb400'); g.cast[g.active].userData.hop = 0.34; }
      else if (pts === 2) { g.score += 2; g.pop('정확! 🎯 +2', '#ff8a3c'); g.cast[g.active].userData.hop = 0.28; }
      else if (pts === 1) { g.score += 1; g.pop('명중! +1', '#25c778'); g.cast[g.active].userData.hop = 0.2; }
      else { g.pop('빗나감! 💨', '#8f7bff'); }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      darts.forEach((d) => { d.on = false; d.g.visible = false; });
      S.theta = baseRot(0); S.cool = 0; S.dartsThrown = 0;
      aiThrow = false;
    };
    let aiThrow = false;
    g.tap = function () { if (this.started) throwDart(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      S.cool = Math.max(0, S.cool - dt);
      S.theta = baseRot(this.t);
      pointer.rotation.z = S.theta;
      zoneArc.material.opacity = 0.4 + Math.sin(time * 6) * 0.15;
      topGlow.material.opacity = 0.7 + Math.sin(time * 7) * 0.25;
      if (this.ai && !aiThrow) {
        let d = Math.abs(((S.theta - Math.PI / 2) % TAU + TAU + Math.PI) % TAU - Math.PI);
        if (d < 0.3) aiThrow = true;
      }
      if (this.ai && aiThrow) { aiThrow = false; throwDart(); }
      // 다트 비행/고정 애니메이션
      darts.forEach((q) => {
        if (!q.on) return;
        q.t += dt;
        if (q.t < 0.2) {
          const k = q.t / 0.2;
          q.g.position.set(q.sx + (q.ex - q.sx) * k, q.sy + (q.ey - q.sy) * k + Math.sin(k * Math.PI) * 0.2, q.sz + (q.ez - q.sz) * k);
          q.g.rotation.set(0, 0, 0);
          q.g.lookAt(q.ex, q.ey, q.ez - 1);
        } else {
          q.g.position.set(q.ex, q.ey, q.ez + 0.02 + Math.sin(q.t * 30) * 0.004 * Math.max(0, 1 - (q.t - 0.2)));
          if (q.t > 1.35) { q.on = false; q.g.visible = false; }
        }
      });
      const a = g.cast[g.active];
      if (a) {
        const ph = time * 3;
        a.position.y = a.userData.home.y + Math.abs(Math.sin(ph)) * 0.03;
        const th = S.cool > 0.12 ? 2.5 : 0.9 + Math.sin(time * 5) * 0.2;
        P3.posePaw(a, 'R', th, 0.1); P3.posePaw(a, 'L', 0.6 + Math.sin(time * 3) * 0.1);
      }
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     15. 젠가 한 칸 빼기
  ========================================================= */
  PG.BUILD.jenga = function (renderer, players) {
    const g = PG.mkBase('jenga', renderer, players, {
      cam: { fov: 36, pos: [0, 2.6, 8.2], look: [0, 1.05, -0.2] },
      spots: [{ x: -2.45, z: 0.6, ry: Math.PI - 0.6, s: 0.95 }, { x: 3.75, z: -0.4, ry: -Math.PI + 0.55, s: 0.9 }, { x: 3.5, z: -1.9, ry: -0.6, s: 0.9 }, { x: -3.6, z: -1.6, ry: 0.6, s: 0.9 }]
    });
    const scene = g.scene;
    // 받침 테이블
    M3.add(scene, M3.rboxGeo(4.6, 0.2, 3.2, 0.4, 0.06), P3.gloss('#fff0d6', { roughness: 0.5 }), [0, 0.1, -0.3]);
    M3.add(scene, new T.CylinderGeometry(1.0, 1.06, 0.08, 36), P3.gloss('#ffd98a', { roughness: 0.4 }), [0, 0.24, -0.3]);
    const LAYERS = 6;
    const wood = P3.gloss('#e2b071', { roughness: 0.62, clearcoat: 0.3, envMapIntensity: 0.45 });
    const woodLoose = P3.gloss('#f7cf96', { roughness: 0.5, clearcoat: 0.4 });
    const geoX = M3.rboxGeo(1.5, 0.26, 0.4, 0.06, 0.02);
    const geoZ = M3.rboxGeo(0.4, 0.26, 1.5, 0.06, 0.02);
    const blocks = [];
    const layersLoose = [];
    for (let L = 0; L < LAYERS; L++) {
      const y = 0.42 + L * 0.27;
      const even = L % 2 === 0;
      const looseC = Math.floor(Math.random() * 3);
      let looseBlock = null;
      for (let c = 0; c < 3; c++) {
        const isLoose = c === looseC;
        const root = new T.Group();
        const off = isLoose ? 0.2 : 0;
        if (even) root.position.set(off, y, -0.3 + (c - 1) * 0.43);
        else root.position.set((c - 1) * 0.43, y, -0.3 + off);
        scene.add(root);
        const mesh = M3.add(root, even ? geoX : geoZ, isLoose ? woodLoose : wood, [0, 0, 0]);
        const glint = M3.sparkleSprite('#fff8d0', 0.3, 0.0); glint.position.set(even ? 0.62 : 0, 0.17, even ? 0 : 0.62); root.add(glint);
        root.traverse((o) => { o.userData.owner = root; });
        const b = { root, mesh, glint, L, c, even, loose: isLoose, removed: false, bx: root.position.x, bz: root.position.z, by: y, xtra: 0, glintOn: 0 };
        blocks.push(b);
        if (isLoose) { looseBlock = b; layersLoose.push(b); }
      }
    }
    g.pickables = blocks.map((b) => b.root);
    // 뽑은 블록 쌓는 곳
    let pulledCount = 0;
    const S = { pulled: 0, wrong: 0, wob: 0, wobDir: 1, coll: 0, collT: 0, pullAnim: null };
    function pullBlock(b) {
      if (b.removed || S.pullAnim) return;
      if (b.loose) {
        b.removed = true; S.pulled++; S.wrong = 0;
        g.score = S.pulled;
        S.pullAnim = { b: b, t: 0, tx: 1.95, ty: 0.3 + pulledCount * 0.27, tz: -0.3, fromX: b.root.position.x, fromY: b.root.position.y, fromZ: b.root.position.z };
        g.pop('쏙! +1 🧊', '#ff9a2e');
        g.cast[g.active].userData.hop = 0.28;
        b.glintOn = 0; b.glint.material.opacity = 0;
        if (S.pulled >= 6) S.finishT = 0.9;
      } else {
        S.wrong++;
        S.wob = 0.55; S.wobDir = Math.random() < 0.5 ? 1 : -1;
        if (S.wrong >= 2) { S.coll = 0; S.collT = 0.01; g.pop('우르르르!! 탑이 무너졌다! 💥', '#ff5a4a'); }
        else g.pop('흔들흔들…! 다른 블록을 찾아요', '#ff8a3c');
        S.wobbleBlocks = blocks.filter((q) => !q.removed);
        S.wobbleBlocks.forEach((q) => { q.cvx = PG.rnd(-0.06, 0.06); q.cvz = PG.rnd(-0.04, 0.06); q.cvy = PG.rnd(0, 0.06); q.crx = PG.rnd(-0.1, 0.1); });
      }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      // 탑 재건 (뽑힌 블록 원위치 + new loose)
      const looseByL = [0, 0, 0, 0, 0, 0];
      for (let L = 0; L < LAYERS; L++) looseByL[L] = Math.floor(Math.random() * 3);
      blocks.forEach((b) => {
        b.removed = false; b.loose = b.c === looseByL[b.L];
        b.mesh.material = b.loose ? woodLoose : wood;
        b.root.visible = true; b.root.rotation.set(0, 0, 0);
        const off = b.loose ? 0.2 : 0;
        if (b.even) { b.bx = off; b.bz = -0.3 + (b.c - 1) * 0.43; } else { b.bx = (b.c - 1) * 0.43; b.bz = -0.3 + off; }
        b.root.position.set(b.bx, b.by, b.bz);
        b.wobT = 0;
      });
      S.pulled = 0; S.wrong = 0; S.wob = 0; S.coll = 0; S.collT = 0; S.pullAnim = null; S.finishT = 0; pulledCount = 0;
      aiT = PG.rnd(0.6, 0.9);
    };
    let aiT = 0.8;
    g.tap = function (ray) {
      if (!this.started || S.collT > 0 || S.finishT > 0) return;
      const hits = ray.intersectObjects(this.pickables, true);
      if (hits.length) {
        const owner = hits[0].object.userData.owner;
        const b = blocks.find((q) => q.root === owner);
        if (b && !b.removed) pullBlock(b);
      }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      // 뽑은 블록 이동 애니메이션
      if (S.pullAnim) {
        const p = S.pullAnim; p.t += dt;
        const k = Math.min(1, p.t / 0.5);
        const e = PG.ease(k);
        p.b.root.position.set(p.fromX + (p.tx - p.fromX) * e, p.fromY + (p.ty - p.fromY) * e + Math.sin(k * Math.PI) * 0.55, p.fromZ + (p.tz - p.fromZ) * e);
        p.b.root.rotation.y = (p.b.even ? 0 : Math.PI / 2) * e;
        p.b.root.rotation.z = Math.sin(k * Math.PI) * 0.3;
        if (k >= 1) {
          p.b.root.position.set(p.tx, p.ty, p.tz); p.b.root.rotation.set(0, p.b.even ? 0 : Math.PI / 2, 0);
          pulledCount++; S.pullAnim = null; aiT = PG.rnd(0.55, 0.95);
        }
      }
      // 흔들림
      if (S.wob > 0) {
        S.wob = Math.max(0, S.wob - dt);
        const amp = S.wob * 0.12;
        blocks.forEach((b) => {
          if (b.removed || (S.pullAnim && S.pullAnim.b === b)) return;
          const extra = b.loose ? 0.018 : 0;
          b.root.position.x = b.bx + Math.sin(time * 42 + b.L) * (amp + extra) * S.wobDir;
          b.root.rotation.z = Math.sin(time * 38 + b.c) * (amp * 0.4 + extra);
        });
      } else if (!S.pullAnim && S.collT <= 0) {
        blocks.forEach((b) => {
          if (b.removed) return;
          // 느슨한 블록만 살랑살랑
          const amp = b.loose ? 0.02 : 0.002;
          b.root.position.x = b.bx + Math.sin(time * (b.loose ? 9 : 2) + b.L * 1.3 + b.c) * amp;
          b.root.rotation.z = b.loose ? Math.sin(time * 7 + b.L) * 0.035 : 0;
          b.glint.material.opacity = b.loose ? 0.45 + Math.sin(time * 6 + b.L * 2) * 0.35 : 0;
          b.glint.scale.setScalar(b.loose ? 0.26 + Math.sin(time * 7 + b.L) * 0.06 : 0.01);
        });
      }
      // 붕괴 애니메이션
      if (S.collT > 0) {
        S.collT += dt;
        blocks.forEach((b) => {
          if (b.removed || b.collided) return;
          b.collided = true;
          b.cvx = PG.rnd(-1.6, 1.6); b.cvz = PG.rnd(0.4, 2.2); b.cvy = PG.rnd(0, 0.8); b.crx = PG.rnd(-2, 2); b.crz = PG.rnd(-2, 2);
          b.cx = b.root.position.x; b.cy = b.root.position.y; b.cz = b.root.position.z;
        });
        blocks.forEach((b) => {
          if (b.removed) return;
          const t = S.collT;
          b.root.position.x = b.cx + b.cvx * t;
          b.root.position.z = b.cz + b.cvz * t;
          b.root.position.y = Math.max(0.3, b.cy + b.cvy * t - 4.6 * t * t);
          b.root.rotation.x = b.crx * t * 1.6; b.root.rotation.z = b.crz * t * 1.6;
        });
        if (S.collT > 1.5) { S.collT = -1; this.done = true; }
        S.coll = 1;
      } else if (S.collT < 0) { /* 끝 */ }
      if (S.collT === 0 && S.coll === 1) S.coll = 0;
      // 완주
      if (S.finishT > 0) { S.finishT -= dt; if (S.finishT <= 0) this.done = true; }
      // AI
      if (this.ai && !S.pullAnim && S.collT <= 0 && S.finishT <= 0 && S.wob <= 0.2) {
        aiT -= dt;
        if (aiT <= 0) {
          const avail = blocks.filter((b) => b.loose && !b.removed);
          if (avail.length) pullBlock(PG.pick(avail));
          aiT = 0.7;
        }
      }
      if (a) {
        const ph = time * 3;
        a.position.y = a.userData.home.y + Math.abs(Math.sin(ph)) * 0.03;
        P3.posePaw(a, 'R', 1.4 + Math.sin(ph) * 0.4, 0.08); P3.posePaw(a, 'L', 0.8);
      }
    };
    // 붕괴 초기화 보완
    const origReset = g.reset;
    g.reset = function (turn) { blocks.forEach((b) => { b.collided = false; }); origReset.call(this, turn); aiT = 0.8; };
    g.onStart = function () { this.started = true; aiT = 0.7; };
    return g;
  };

  /* =========================================================
     16. 초고속 스탑!
  ========================================================= */
  PG.BUILD.stop = function (renderer, players) {
    const g = PG.mkBase('stop', renderer, players, {
      cam: { fov: 34, pos: [0, 2.9, 9.0], look: [0, 1.55, 0] },
      spots: [{ x: 0, z: 2.2, ry: 0, s: 0.92 }, { x: -2.95, z: 1.9, ry: 0.55, s: 0.85 }, { x: 2.95, z: 1.9, ry: -0.55, s: 0.85 }, { x: -3.6, z: -2.4, ry: 0.7, s: 0.85 }]
    });
    const scene = g.scene;
    // 받침대 기둥
    [-3.1, 3.1].forEach((x) => M3.add(scene, new T.CylinderGeometry(0.1, 0.12, 1.75, 12), P3.gloss('#fff4e2', { roughness: 0.4 }), [x, 0.875, 0]));
    // 레일
    M3.add(scene, M3.rboxGeo(6.5, 0.26, 0.34, 0.12, 0.03), P3.gloss('#3d4668', { roughness: 0.4 }), [0, 1.75, 0]);
    for (let i = -6; i <= 6; i++) M3.add(scene, new T.BoxGeometry(0.05, 0.1, 0.36), P3.gloss('#7f8bc4', { roughness: 0.4 }), [i * 0.5, 1.9, 0], { cast: false });
    // 초록 목표 존
    const zone = new T.Group(); scene.add(zone);
    const zoneMat = new T.MeshBasicMaterial({ color: 0x3fe07f, transparent: true, opacity: 0.85, toneMapped: false });
    zone.add(new T.Mesh(M3.rboxGeo(1, 0.4, 0.42, 0.12, 0.03), zoneMat));
    const zoneGlow = M3.glowSprite('#7dffb2', 1.1, 0.32); zoneGlow.position.set(0, 0, 0.2); zone.add(zoneGlow);
    // 마커 (반짝이는 별)
    const marker = new T.Group(); scene.add(marker);
    const star = P3.makeStar(0.3, '#ffe14a', { metal: 0.5 }); marker.add(star);
    const mGlow = M3.glowSprite('#fff3a0', 0.95, 0.7); marker.add(mGlow);
    // 'STOP!' 간판
    const sign = PG.textSprite('⚡ STOP!', { size: 70, color: '#fff', stroke: '#3a3a6a', strokeW: 14, bg: 'rgba(90,110,220,0.95)', h: 0.62 });
    sign.position.set(0, 3.05, 0); scene.add(sign);
    const S = { x: -2.9, dir: 1, speed: 3.3, zoneX: 0, zoneW: 1.0, hits: 0, pause: 0, flash: 0, flashGood: true };
    function restart() {
      S.zoneX = PG.rnd(-0.85, 0.85);
      S.zoneW = Math.max(0.42, 1.0 - S.hits * 0.095);
      S.speed = 3.2 + S.hits * 0.55;
      S.x = -2.95; S.dir = 1;
      zone.position.set(S.zoneX, 1.75, 0);
      zone.scale.x = S.zoneW;
    }
    function stopTap() {
      if (S.pause > 0) return;
      const d = Math.abs(S.x - S.zoneX);
      if (d <= S.zoneW / 2) {
        S.hits++; g.score = S.hits;
        g.pop('완벽! ⚡ +1', '#1fa85a'); g.cast[g.active].userData.hop = 0.32;
        S.flash = 0.3; S.flashGood = true;
      } else {
        g.pop('아깝다! 💨', '#ff6b6b');
        S.flash = 0.3; S.flashGood = false;
      }
      S.pause = 0.32;
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.hits = 0; S.pause = 0; S.flash = 0;
      restart(); marker.position.set(S.x, 1.75, 0);
      aiReact = -1;
    };
    let aiReact = -1;
    g.tap = function () { if (this.started) stopTap(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      if (S.pause > 0) {
        S.pause -= dt;
        if (S.pause <= 0) restart();
      } else {
        S.x += S.dir * S.speed * dt;
        if (S.x > 2.95) { S.x = 2.95; S.dir = -1; }
        if (S.x < -2.95) { S.x = -2.95; S.dir = 1; }
        if (this.ai) {
          const d = Math.abs(S.x - S.zoneX);
          if (aiReact < 0 && d < Math.max(0.1, 0.22 - S.hits * 0.02)) aiReact = 0.028;
          if (aiReact >= 0) { aiReact -= dt; if (aiReact <= 0) { aiReact = -1; stopTap(); } }
        }
      }
      marker.position.set(S.x, 1.75 + Math.sin(time * 10) * 0.04, 0.12);
      star.rotation.y = time * 5; star.rotation.z = Math.sin(time * 4) * 0.2;
      mGlow.scale.setScalar(0.95 + Math.sin(time * 12) * 0.14);
      if (S.flash > 0) {
        S.flash = Math.max(0, S.flash - dt);
        zoneMat.color.setHex(S.flashGood ? 0x9dffc0 : 0xff8a8a);
        zoneMat.opacity = 0.5 + S.flash;
      } else { zoneMat.color.setHex(0x3fe07f); zoneMat.opacity = 0.75 + Math.sin(time * 6) * 0.12; }
      zoneGlow.material.opacity = 0.3 + Math.sin(time * 6) * 0.12;
      // 존 위 화살표
      const a = g.cast[g.active];
      if (a) {
        const ph = time * 4;
        a.position.y = a.userData.home.y + Math.abs(Math.sin(ph)) * 0.04;
        P3.cheer(a, 2.2 + Math.sin(ph) * 0.25);
      }
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  window.PartyGames = PG;
})();
