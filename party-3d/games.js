/* 「우리 집 3D 파티」 미니게임 코어 + 1~8번 (코인·풍선·버거·징검다리·무궁화·시한폭탄·기억력·두더지) */
(function () {
  const T = THREE;
  const TAU = Math.PI * 2;
  const PG = {};

  PG.rnd = function (a, b) { return a + Math.random() * (b - a); };
  PG.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  PG.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  PG.ease = function (k) { k = Math.max(0, Math.min(1, k)); return 1 - Math.pow(1 - k, 3); };

  /* ---------- 16종 메타 ---------- */
  PG.DEFS = [
    { id: 'coin', n: 1, name: '황금 코인 줍기', emoji: '🪙', desc: '콕콕! 굴러다니는 코인을 잡아요', hint: '👆 손가락으로 콕콕! 굴러가는 황금 코인을 잡아요', dur: 12 },
    { id: 'balloon', n: 2, name: '풍선 팡팡', emoji: '🎈', desc: '올라가는 풍선을 터뜨려요', hint: '👆 올라가는 풍선을 손가락으로 콕! 터뜨려요', dur: 12 },
    { id: 'burger', n: 3, name: '버거 높이 쌓기', emoji: '🍔', desc: '가운데에 딱 맞춰 쌓아요', hint: '🍔 재료가 가운데 초록 판 위에 올 때 쌓아요! 높이 쌓을수록 대박', dur: 12 },
    { id: 'stones', n: 4, name: '징검다리 건너기', emoji: '🪨', desc: '고리가 맞을 때 폴짝!', hint: '🪨 고리가 다음 돌 위에 딱 맞을 때 탭! 넘어지면 다시 출발', dur: 14 },
    { id: 'mugunghwa', n: 5, name: '무궁화꽃이 피었습니다', emoji: '🌺', desc: '꽃이 필 때만 콕콕 달려요', hint: '🌺 꽃이 돌아보면 STOP! 꽃이 핀(초록) 동안만 콕콕 달려요', dur: 14 },
    { id: 'bomb', n: 6, name: '시한폭탄 돌리기', emoji: '💣', desc: '폭발 전에 얼른 패스!', hint: '💣 내 손에 있을 때 화면을 탭! 옆 친구에게 얼른 넘겨요', dur: 12 },
    { id: 'memory', n: 7, name: '기억력 짝맞추기', emoji: '🧠', desc: '같은 그림 두 장을 찾아요', hint: '🧠 카드 두 장을 콕콕! 같은 그림이면 득점! 한 번 미리 보여줘요', dur: 19 },
    { id: 'mole', n: 8, name: '두더지 팡팡', emoji: '🐹', desc: '구멍에서 나온 두더지를 잡아요', hint: '👆 구멍에서 고개를 내미는 두더지를 콕! 잡아요', dur: 12 },
    { id: 'golf', n: 9, name: '미니골프 1홀', emoji: '⛳', desc: '파워 바를 멈춰 홀인원!', hint: '⛳ 움직이는 파워 바를 탭해서 멈춰요! 초록 표시에 가까울수록 홀인원', dur: 14 },
    { id: 'bowling', n: 10, name: '볼링 1프레임', emoji: '🎳', desc: '조준을 맞춰 핀을 쓰러뜨려요', hint: '🎳 움직이는 공을 가운데에 맞춰 탭! 핀을 많이 쓰러뜨려요 (2번 굴려요)', dur: 14 },
    { id: 'penalty', n: 11, name: '승부차기', emoji: '⚽', desc: '키퍼를 피해 골을 넣어요', hint: '⚽ 골대 안 원하는 곳을 탭! 키퍼가 없는 쪽으로 슛!', dur: 13 },
    { id: 'basket', n: 12, name: '농구 자유투', emoji: '🏀', desc: '파워 바를 노려 슛!', hint: '🏀 움직이는 파워 바가 초록 존에 올 때 탭! 슛!', dur: 13 },
    { id: 'fishing', n: 13, name: '물고기 낚시', emoji: '🎣', desc: '입질! 그 순간 챔질!', hint: '🎣 물고기가 찌를 물면 ❗ 표시! 그때 화면을 탭!', dur: 15 },
    { id: 'dart', n: 14, name: '회전 과녁 다트', emoji: '🎯', desc: '화살표가 위에 올 때 발사!', hint: '🎯 과녁을 도는 화살표가 맨 위 금빛에 왔을 때 탭!', dur: 13 },
    { id: 'jenga', n: 15, name: '젠가 한 칸 빼기', emoji: '🧊', desc: '흔들리는 나무 블록을 뽑아요', hint: '🧊 유난히 흔들리며 튀어나온 블록을 콕! 엉뚱한 블록은 탑이 위험해요', dur: 14 },
    { id: 'stop', n: 16, name: '초고속 스탑!', emoji: '⚡', desc: '빨라지는 별을 초록 존에!', hint: '⚡ 달려가는 별이 초록 존에 들어오면 탭! 점점 빨라져요', dur: 12 }
  ];
  PG.BUILD = {};
  PG.getDef = function (id) { return PG.DEFS.find((d) => d.id === id); };
  PG.create = function (id, renderer, players) { const b = PG.BUILD[id]; if (!b) throw new Error('unknown minigame: ' + id); return b(renderer, players); };
  PG.metaList = function () { return PG.DEFS.map((d) => ({ id: d.id, n: d.n, name: d.name, emoji: d.emoji, desc: d.desc, dur: d.dur })); };

  /* ---------- 카메라 핏 ---------- */
  PG.fitCam = function (camera, aspect) {
    const u = camera.userData;
    const ref = u.ref || 1.6;
    const k = aspect < ref ? 1 + (ref / aspect - 1) * (u.pull == null ? 0.68 : u.pull) : 1;
    const look = u.look, pos = u.pos;
    camera.fov = u.fov;
    camera.aspect = aspect;
    camera.position.set(look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k);
    camera.lookAt(look[0], look[1], look[2]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  /* ---------- 텍스트 스프라이트 ---------- */
  PG.textSprite = function (text, o) {
    o = o || {};
    const fs = o.size || 76;
    const pad = 26;
    const c = document.createElement('canvas');
    const g0 = c.getContext('2d');
    g0.font = '400 ' + fs + 'px JuaK, PretendardK, sans-serif';
    const tw = Math.ceil(g0.measureText(text).width);
    c.width = Math.max(64, tw + pad * 2); c.height = fs + pad * 2;
    const g = c.getContext('2d');
    if (o.bg) {
      g.fillStyle = o.bg; g.strokeStyle = o.border || '#ffffff'; g.lineWidth = 10;
      const r = c.height / 2;
      g.beginPath(); g.moveTo(r, 6); g.lineTo(c.width - r, 6); g.arcTo(c.width - 6, 6, c.width - 6, r, r - 6);
      g.arcTo(c.width - 6, c.height - 6, c.width - r, c.height - 6, r - 6); g.lineTo(r, c.height - 6);
      g.arcTo(6, c.height - 6, 6, c.height - r, r - 6); g.arcTo(6, 6, r, 6, r - 6); g.closePath(); g.fill(); g.stroke();
    }
    g.font = '400 ' + fs + 'px JuaK, PretendardK, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (o.stroke) { g.lineWidth = o.strokeW || 12; g.strokeStyle = o.stroke; g.strokeText(text, c.width / 2, c.height / 2 + 2); }
    g.fillStyle = o.color || '#ffffff';
    g.fillText(text, c.width / 2, c.height / 2 + 2);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: o.depthTest !== false });
    const s = new T.Sprite(m);
    const h = o.h || 0.5;
    s.scale.set(h * c.width / c.height, h, 1);
    s.renderOrder = 8;
    return s;
  };

  /* ---------- 공통 무대 + 출연 동물 4마리 ---------- */
  PG.mkBase = function (id, renderer, players, o) {
    const def = PG.getDef(id);
    const scene = new T.Scene();
    const stage = PartyWorld.addStage(scene, Object.assign({ renderer: renderer, seed: (def.n * 7919) % 9973 }, o.stageOpts || {}));
    const camera = new T.PerspectiveCamera(o.cam.fov || 35, 1.6, 0.1, 160);
    camera.userData = { fov: o.cam.fov || 35, pos: o.cam.pos, look: o.cam.look, ref: o.cam.ref || 1.6 };
    PG.fitCam(camera, 1.6);

    const spots = o.spots || [
      { x: -3.3, z: -2.9, ry: 0.35, s: 1.05 }, { x: 3.3, z: -2.9, ry: -0.35, s: 1.05 },
      { x: -4.4, z: -0.6, ry: 0.8, s: 1.0 }, { x: 4.4, z: -0.6, ry: -0.8, s: 1.0 }
    ];
    const cast = players.map((pl, i) => {
      const pc = P3.PLAYERS[i];
      const s = spots[i];
      const a = P3.makeAnimal(pl.animal, { collar: pc.main, scale: s.s || 1.1 });
      a.position.set(s.x, s.y || 0, s.z);
      a.rotation.y = s.ry == null ? 0 : s.ry;
      a.userData.home = { x: s.x, y: s.y || 0, z: s.z, ry: s.ry == null ? 0 : s.ry, s: s.s || 1.1 };
      scene.add(a);
      const tag = P3.pillSprite(pc.id, pc.badgeA, pc.badgeB, { w: 0.74, size: 70 });
      tag.position.set(0, 2.02, 0);
      a.add(tag);
      a.userData.tag = tag;
      // 무대 위 접지 그림자
      P3.blobShadow(scene, s.x, s.z, 0.5 * (s.s || 1.1), 0.34 * (s.s || 1.1), 0.012, 0.18);
      return a;
    });

    const game = {
      id: id, def: def, scene: scene, camera: camera, stage: stage, cast: cast, players: players,
      score: 0, t: 0, active: 0, ai: false, done: false, running: false, started: false,
      pops: [], pop: function (text, col) { if (this.onPop) this.onPop(text, col); },
      resize: function (aspect) { PG.fitCam(camera, aspect); },
      reset: function (turn) {
        this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      },
      baseUpdate: function (dt, time) {
        this.stage.update(dt, time);
        for (let i = 0; i < cast.length; i++) {
          const a = cast[i];
          if (i === this.active) continue;
          const home = a.userData.home;
          const ph = time * 2.0 + i * 1.3;
          a.position.y = home.y + Math.abs(Math.sin(ph)) * 0.035;
          P3.cheer(a, 2.25 + Math.sin(ph * 2.1) * 0.35);
          if (a.userData.tag) a.userData.tag.visible = (i !== this.active);
        }
        if (this.cast[this.active]) {
          const a = this.cast[this.active];
          const home = a.userData.home;
          a.rotation.y = home.ry;
        }
      }
    };
    return game;
  };

  /* =========================================================
     1. 황금 코인 줍기
  ========================================================= */
  PG.BUILD.coin = function (renderer, players) {
    const g = PG.mkBase('coin', renderer, players, {
      cam: { fov: 35, pos: [0, 7.3, 13.5], look: [0, 1.75, -0.3] },
      spots: [{ x: -2.9, z: 2.95, ry: 0.5, s: 1.12 }, { x: -3.7, z: -2.6, ry: 0.3, s: 1.0 }, { x: 3.7, z: -2.6, ry: -0.3, s: 1.0 }, { x: 0.4, z: -3.1, ry: 0, s: 1.0 }]
    });
    const scene = g.scene;
    const POOL = 14;
    const coins = [];
    for (let i = 0; i < POOL; i++) {
      const root = new T.Group();
      const c = P3.makeCoin(0.36);
      root.add(c);
      const gl = M3.glowSprite('#ffe27a', 1.1, 0.3); gl.position.set(0, 0, -0.1); root.add(gl);
      root.visible = false;
      scene.add(root);
      root.traverse((o) => { o.userData.owner = root; });
      coins.push({ root, c, gl, on: false, life: 0, max: 1.8, spawn: 0, vy: 0, baseX: 0, baseZ: 0 });
    }
    g.pickables = coins.map((c) => c.root);
    let spawnT = 0;
    let aiT = 0;
    const collect = (o, byAI) => {
      if (!o.on) return;
      o.on = false; o.root.visible = false;
      g.score++;
      g.pop('+1 🪙', '#ffb400');
      g.cast[g.active].userData.hop = 0.3;
    };
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false;
      coins.forEach((o) => { o.on = false; o.root.visible = false; });
      spawnT = 0.15; aiT = 0.4;
    };
    g.tap = function (ray) {
      if (!this.started) return;
      const hits = ray.intersectObjects(this.pickables, true);
      if (hits.length) {
        const owner = hits[0].object.userData.owner;
        const o = coins.find((c) => c.root === owner);
        if (o) collect(o);
      }
    };
    g.tick = function (dt, time) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.40;
        const free = coins.find((c) => !c.on);
        if (free) {
          free.on = true; free.life = 0; free.max = 1.7;
          free.baseX = PG.rnd(-3.2, 3.4); free.baseZ = PG.rnd(-1.5, 2.0);
          const y0 = PG.rnd(0.9, 2.9);
          free.baseY = y0; free.vy = PG.rnd(0.25, 0.6);
          free.root.position.set(free.baseX, y0, free.baseZ);
          free.root.rotation.set(0, PG.rnd(0, TAU), PG.rnd(-0.4, 0.4));
          free.root.scale.setScalar(0.01);
          free.root.visible = true;
        }
      }
      coins.forEach((o, i) => {
        if (!o.on) return;
        o.life += dt;
        const k = o.life / o.max;
        o.root.scale.setScalar(Math.min(1, o.life * 6) * (k > 0.8 ? Math.max(0, 1 - (k - 0.8) / 0.2) : 1));
        o.c.rotation.y += dt * 3.2;
        o.root.position.y = o.baseY + Math.sin(o.life * 4 + i) * 0.08 + o.vy * o.life * 0.5;
        if (o.life >= o.max) { o.on = false; o.root.visible = false; }
      });
      if (this.ai && this.started) {
        aiT -= dt;
        if (aiT <= 0) {
          aiT = PG.rnd(0.34, 0.62);
          const avail = coins.filter((c) => c.on && c.life > 0.12 && c.life < c.max - 0.25);
          if (avail.length) collect(PG.pick(avail), true);
        }
      }
      const a = g.cast[g.active];
      if (a) {
        const ph = time * 5;
        a.position.y = Math.abs(Math.sin(ph)) * 0.05;
        P3.posePaw(a, 'L', 0.6 + Math.sin(ph) * 0.9, 0.08);
        P3.posePaw(a, 'R', 0.6 + Math.sin(ph + 1.2) * 0.9, 0.08);
      }
    };
    g.onStart = function () { this.started = true; spawnT = 0.1; aiT = 0.35; };
    return g;
  };

  /* =========================================================
     2. 풍선 팡팡
  ========================================================= */
  PG.BUILD.balloon = function (renderer, players) {
    const g = PG.mkBase('balloon', renderer, players, {
      cam: { fov: 35, pos: [0, 5.6, 12.6], look: [0, 2.2, -0.4] },
      spots: [{ x: -3.05, z: 3.1, ry: 0.45, s: 1.12 }, { x: -4.1, z: -1.6, ry: 0.5, s: 1.0 }, { x: 4.1, z: -1.6, ry: -0.5, s: 1.0 }, { x: 0, z: -3.2, ry: 0, s: 1.0 }]
    });
    const scene = g.scene;
    const COLS = ['#ff7fa8', '#ffd149', '#66c8ff', '#7fe0a8', '#bf99ff', '#ff9c5a', '#ff6b6b'];
    const POOL = 14;
    const items = [];
    const strMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    const strGeo = new T.CylinderGeometry(0.012, 0.012, 0.7, 5);
    for (let i = 0; i < POOL; i++) {
      const root = new T.Group();
      const b = P3.makeBalloon(COLS[i % COLS.length]);
      b.scale.setScalar(1.25);
      root.add(b);
      const s = new T.Mesh(strGeo, strMat); s.position.set(0, -0.62, 0); root.add(s);
      root.visible = false;
      scene.add(root);
      root.traverse((o) => { o.userData.owner = root; });
      items.push({ root, b, on: false, life: 0, vx: 0, vy: 1.4, baseX: 0, sw: 0, swP: 0 });
    }
    g.pickables = items.map((c) => c.root);
    let spawnT = 0, aiT = 0;
    const pop = (o) => {
      if (!o.on) return;
      o.on = false; o.root.visible = false;
      g.score++;
      g.pop('팡! 🎈 +1', '#ff5f95');
      g.cast[g.active].userData.hop = 0.3;
    };
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      items.forEach((o) => { o.on = false; o.root.visible = false; });
      spawnT = 0.1; aiT = 0.45;
    };
    g.tap = function (ray) {
      if (!this.started) return;
      const hits = ray.intersectObjects(this.pickables, true);
      if (hits.length) {
        const owner = hits[0].object.userData.owner;
        const o = items.find((c) => c.root === owner);
        if (o) pop(o);
      }
    };
    g.tick = function (dt, time) {
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.36;
        const free = items.find((c) => !c.on);
        if (free) {
          free.on = true; free.life = 0;
          free.baseX = PG.rnd(-3.5, 3.5);
          free.vy = PG.rnd(1.15, 1.75);
          free.root.position.set(free.baseX, 0.35, PG.rnd(-1.6, 2.0));
          free.swP = PG.rnd(0, TAU);
          free.root.rotation.set(0, PG.rnd(0, TAU), PG.rnd(-0.18, 0.18));
          free.root.scale.setScalar(0.01); free.root.visible = true;
        }
      }
      items.forEach((o) => {
        if (!o.on) return;
        o.life += dt;
        o.root.scale.setScalar(Math.min(1, o.life * 7));
        o.root.position.y += o.vy * dt;
        o.root.position.x = o.baseX + Math.sin(o.life * 1.6 + o.swP) * 0.28;
        o.root.rotation.z = Math.sin(o.life * 2.1 + o.swP) * 0.12;
        if (o.root.position.y > 4.9) { o.on = false; o.root.visible = false; }
      });
      if (this.ai && this.started) {
        aiT -= dt;
        if (aiT <= 0) {
          aiT = PG.rnd(0.36, 0.66);
          const avail = items.filter((c) => c.on && c.root.position.y < 3.9 && c.life > 0.15);
          if (avail.length) pop(avail[0]);
        }
      }
      const a = g.cast[g.active];
      if (a) {
        const ph = time * 4.2;
        a.position.y = Math.abs(Math.sin(ph)) * 0.08;
        P3.cheer(a, 2.35 + Math.sin(ph * 1.7) * 0.28);
      }
    };
    g.onStart = function () { this.started = true; spawnT = 0.1; aiT = 0.4; };
    return g;
  };

  /* =========================================================
     3. 버거 높이 쌓기
  ========================================================= */
  PG.BUILD.burger = function (renderer, players) {
    const g = PG.mkBase('burger', renderer, players, {
      cam: { fov: 34, pos: [0, 3.1, 8.2], look: [0, 1.6, 0] },
      spots: [{ x: -3.35, z: -0.5, ry: 1.0, s: 0.95 }, { x: 3.35, z: -0.5, ry: -1.0, s: 0.95 }, { x: -4.5, z: -2.5, ry: 0.7, s: 0.9 }, { x: 4.5, z: -2.5, ry: -0.7, s: 0.9 }]
    });
    const scene = g.scene;
    // 테이블·접시
    M3.add(scene, M3.rboxGeo(4.6, 0.18, 2.6, 0.35, 0.06), P3.gloss('#fff3dd', { roughness: 0.42 }), [0, 0.09, 0]);
    M3.add(scene, new T.CylinderGeometry(1.05, 0.95, 0.1, 40), P3.gloss('#ffffff', { roughness: 0.3 }), [0, 0.23, 0]);
    M3.add(scene, new T.TorusGeometry(1.02, 0.05, 8, 40), P3.gloss('#ff9fbc', { roughness: 0.3 }), [0, 0.28, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    // 중앙 낙하 가이드 존 (초록 원기둥 캐처)
    const zoneMat = new T.MeshBasicMaterial({ color: 0x2fd67a, transparent: true, opacity: 0.26, depthWrite: false, side: T.DoubleSide });
    const zone = new T.Mesh(new T.CylinderGeometry(1, 1, 0.5, 30, 1, true), zoneMat);
    zone.position.set(0, 0.75, 0); scene.add(zone);
    const zoneRimMat = new T.MeshBasicMaterial({ color: 0x1fbf66, transparent: true, opacity: 0.9, depthWrite: false });
    const zoneRim = new T.Mesh(new T.RingGeometry(0.93, 1.0, 40), zoneRimMat);
    zoneRim.rotation.x = -Math.PI / 2; zoneRim.position.set(0, 0.3, 0); scene.add(zoneRim);
    const zoneTxt = PG.textSprite('여기!', { size: 56, color: '#ffffff', stroke: '#17884a', strokeW: 12, h: 0.4 });
    zoneTxt.position.set(0, 1.5, 0.2); scene.add(zoneTxt);

    // 재료 만들기
    function mkPiece(type) {
      const p = new T.Group();
      if (type === 'bun') {
        M3.add(p, new T.CylinderGeometry(0.56, 0.58, 0.22, 32), P3.gloss('#f2b05c', { roughness: 0.55 }), [0, 0.11, 0]);
        M3.add(p, new T.CylinderGeometry(0.54, 0.56, 0.04, 32), P3.std('#ffe6b8', { roughness: 0.8 }), [0, 0.23, 0]);
      } else if (type === 'patty') {
        M3.add(p, new T.CylinderGeometry(0.55, 0.55, 0.2, 32), P3.gloss('#8a4a2b', { roughness: 0.55 }), [0, 0.1, 0]);
      } else if (type === 'cheese') {
        M3.add(p, new T.BoxGeometry(1.04, 0.06, 1.04), P3.gloss('#ffd23f', { roughness: 0.4 }), [0, 0.03, 0], { rot: [0, Math.PI / 4, 0] });
      } else if (type === 'lettuce') {
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * TAU;
          M3.add(p, new T.SphereGeometry(0.24, 12, 10), P3.gloss('#73d264', { roughness: 0.6 }), [Math.cos(a) * 0.38, 0.07, Math.sin(a) * 0.38], { scale: [1.15, 0.36, 0.9] });
        }
        M3.add(p, new T.CylinderGeometry(0.5, 0.5, 0.07, 28), P3.gloss('#8ee27d', { roughness: 0.6 }), [0, 0.045, 0]);
      } else if (type === 'tomato') {
        M3.add(p, new T.CylinderGeometry(0.5, 0.5, 0.09, 28), P3.gloss('#ff5e5e', { roughness: 0.3 }), [0, 0.045, 0]);
      } else if (type === 'top') {
        M3.add(p, new T.SphereGeometry(0.59, 28, 18), P3.gloss('#f0a64e', { roughness: 0.5 }), [0, 0.0, 0], { scale: [1, 0.62, 1] });
        [[0, 0.33, 0], [0.18, 0.3, 0.12], [-0.16, 0.3, -0.1], [0.1, 0.28, -0.2], [-0.2, 0.28, 0.15], [0, 0.29, 0.22], [0.22, 0.26, -0.05]].forEach((s) => M3.add(p, new T.SphereGeometry(0.03, 8, 6), P3.std('#fff3c8', { roughness: 0.6 }), s, { scale: [1, 0.6, 1], cast: false }));
      }
      return p;
    }
    // 접시 위 기본 번
    const baseBun = mkPiece('bun'); baseBun.position.set(0, 0.29, 0); scene.add(baseBun);
    const SEQ = ['patty', 'cheese', 'lettuce', 'tomato', 'patty', 'cheese', 'lettuce', 'tomato', 'patty', 'top'];
    const cur = mkPiece(SEQ[0]); cur.position.set(0, 2.2, 0); scene.add(cur);
    // 파워/타이밍 가이드: 낙하 예상선
    // 고층에서 넘어지는 모션용 빈 그릇
    const S = { stack: 0, pieceIdx: 0, phase: 'swing', px: 0, swingT: 0, fallT: 0, missX: 0, stackTop: 0.5, tol: 0.6, pieces: [] };
    function zoneTxtHidden() { return S.phase === 'fall'; }
    function nextPiece() {
      S.pieceIdx++;
      if (S.pieceIdx >= SEQ.length) S.pieceIdx = 0;
      cur.children.length = 0;
      const np = mkPiece(SEQ[S.pieceIdx]);
      while (np.children.length) cur.add(np.children[0]);
      cur.visible = true; cur.position.y = 2.2; cur.rotation.set(0, 0, 0);
      S.phase = 'swing'; S.swingT = 0;
    }
    function drop() {
      if (S.phase !== 'swing') return;
      S.phase = 'fall'; S.fallT = 0; S.px = cur.position.x;
    }
    function land() {
      cur.visible = false;
      if (Math.abs(S.px) <= S.tol) {
        // 성공 스택
        const placed = mkPiece(SEQ[S.pieceIdx]);
        placed.position.set(S.px * 0.55, S.stackTop, 0);
        scene.add(placed); S.pieces.push(placed);
        S.stackTop += (SEQ[S.pieceIdx] === 'cheese' || SEQ[S.pieceIdx] === 'tomato' || SEQ[S.pieceIdx] === 'lettuce') ? 0.09 : 0.2;
        g.score++;
        g.pop('쏙! +1 🍔', '#ff8a3c');
        g.cast[g.active].userData.hop = 0.28;
        S.tol = Math.max(0.34, 0.6 - g.score * 0.02);
      } else {
        g.pop('어이쿠! 😵', '#ff6b6b');
      }
      nextPiece();
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.pieces.forEach((p) => scene.remove(p)); S.pieces = [];
      S.stackTop = 0.5; S.pieceIdx = 0; S.tol = 0.6;
      cur.children.length = 0;
      const np = mkPiece(SEQ[0]);
      while (np.children.length) cur.add(np.children[0]);
      cur.visible = true; cur.position.y = 2.2; cur.rotation.set(0, 0, 0);
      S.phase = 'swing'; S.swingT = PG.rnd(0, 1.5);
      aiReact = -1;
    };
    let aiReact = -1;
    g.tap = function () { if (this.started && S.phase === 'swing') drop(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      if (S.phase === 'swing') {
        S.swingT += dt;
        S.px = Math.sin(S.swingT * 2.15) * 1.42;
        cur.position.x = S.px;
        cur.position.y = 2.2 + Math.sin(time * 3) * 0.05;
        cur.rotation.y += dt * 0.8;
        if (this.ai && Math.abs(S.px) < 0.3) { drop(); }
      } else {
        S.fallT += dt;
        const k = S.fallT / 0.34;
        cur.position.y = 2.2 - (2.2 - (S.stackTop + 0.2)) * Math.min(1, k * k);
        cur.position.x = S.px * (1 + Math.max(0, k - 0.7) * 4 * (Math.abs(S.px) > S.tol ? 1 : 0.2));
        cur.rotation.y += dt * 4;
        if (k >= 1) land();
      }
      zone.scale.set(S.tol * 1.05, 1, S.tol * 1.05); zone.position.y = 0.3 + S.stackTop * 0.5 + 0.1;
      zoneRim.scale.set(S.tol * 1.05, S.tol * 1.05, 1); zoneRim.position.y = 0.305;
      zoneTxt.position.y = S.stackTop + 1.0 + Math.sin(time * 4) * 0.05; zoneTxt.visible = !zoneTxtHidden();
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     4. 징검다리 건너기
  ========================================================= */
  PG.BUILD.stones = function (renderer, players) {
    const g = PG.mkBase('stones', renderer, players, {
      cam: { fov: 36, pos: [6.6, 7.8, 12.4], look: [0.3, 0.35, -0.55] },
      stageOpts: { ring: true, medallion: false },
      spots: [{ x: 0, z: 0, s: 0.98, ry: 0 }, { x: -4.3, z: 3.2, ry: 0.4, s: 0.95 }, { x: 4.3, z: 3.3, ry: -0.4, s: 0.95 }, { x: -3.9, z: -2.6, ry: 0.5, s: 0.95 }]
    });
    const scene = g.scene;
    // 연못 대신 푸른 물결 바닥(무대 위) — 스테이지 위에 간판 다리를 놓음
    const pond = new T.Group(); scene.add(pond);
    const waterMat = new T.MeshPhysicalMaterial({ color: 0x38c2f0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.0, emissive: 0x0b5a7a, emissiveIntensity: 0.22 });
    M3.add(pond, new T.CylinderGeometry(4.6, 4.6, 0.08, 48), waterMat, [0, 0.06, 0], { cast: false });
    M3.add(pond, new T.TorusGeometry(4.6, 0.12, 10, 60), P3.gloss('#bff0ff', { roughness: 0.3 }), [0, 0.1, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    const N = 10;
    const stones = [];
    for (let i = 0; i < N; i++) {
      const z = 3.4 - i * 0.82;
      const x = Math.sin(i * 0.75) * 0.95;
      const st = new T.Group(); st.position.set(x, 0.12, z); scene.add(st);
      const col = i % 2 ? '#d8f3ff' : '#ffe6f2';
      M3.add(st, new T.CylinderGeometry(0.52, 0.56, 0.16, 22), P3.gloss(col, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }), [0, 0.08, 0]);
      M3.add(st, new T.TorusGeometry(0.5, 0.04, 8, 26), P3.gloss(i % 2 ? '#7fd4ff' : '#ff9fc4', { roughness: 0.3 }), [0, 0.165, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
      stones.push({ g: st, x, z, sink: 0 });
    }
    // 골인 깃발
    const fin = new T.Group(); fin.position.set(Math.sin(9 * 0.75) * 0.95 + 0.9, 0.12, 3.4 - 10 * 0.82); scene.add(fin);
    M3.add(fin, new T.CylinderGeometry(0.05, 0.06, 1.7, 10), P3.gloss('#ffffff', { roughness: 0.4 }), [0, 0.85, 0]);
    const flagTex = M3.canvasTex(128, 96, (c, w, h) => {
      c.fillStyle = '#ff5f95'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = '400 54px JuaK, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GO!', w / 2, h / 2 + 2);
    });
    M3.add(fin, new T.BoxGeometry(0.9, 0.6, 0.05), new T.MeshStandardMaterial({ map: flagTex, roughness: 0.6 }), [0.5, 1.38, 0]);
    // 타이밍 고리 (다음 돌 위에 조여듦)
    const ringMat = new T.MeshBasicMaterial({ color: 0x39e07e, transparent: true, opacity: 0.95, depthWrite: false });
    const ring = new T.Mesh(new T.TorusGeometry(0.42, 0.07, 10, 36), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.36; scene.add(ring);
    const innerMat = new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.95, depthWrite: false });
    const inner = new T.Mesh(new T.TorusGeometry(0.3, 0.05, 8, 32), innerMat);
    inner.rotation.x = Math.PI / 2; inner.position.y = 0.37; ring.add(inner);
    // 진행 상태
    const S = { idx: 0, ringT: 0, phase: 'timing', jumpT: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, fallT: 0 };
    const RING_DUR = 1.2;
    function placeAtStone(i) {
      const a = g.cast[g.active];
      const s = stones[Math.min(i, N - 1)];
      a.position.set(s.x, 0.28, s.z);
    }
    function startRing() {
      S.phase = 'timing'; S.ringT = 0;
      if (S.idx >= N - 1) { ring.visible = false; return; }
      ring.visible = true;
      const n = stones[S.idx + 1];
      ring.position.set(n.x, 0.37, n.z);
    }
    function tryJump() {
      if (S.phase !== 'timing' || S.idx >= N - 1) return;
      const sc = ring.scale.x;
      if (sc > 0.3 && sc < 1.05) {
        // 성공
        S.phase = 'jump'; S.jumpT = 0;
        const a = g.cast[g.active], from = stones[S.idx], to = stones[S.idx + 1];
        S.fromX = from.x; S.fromZ = from.z; S.toX = to.x; S.toZ = to.z;
        g.score = S.idx + 1;
        g.pop(S.idx + 1 === N - 1 ? '완주! 🎉' : '폴짝! +1', '#25c778');
        ring.visible = false;
      } else {
        // 실패: 흔들!
        S.phase = 'wobble'; S.jumpT = 0;
        g.pop('어이쿠! 😵', '#ff6b6b');
      }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.idx = 0; S.phase = 'idle'; ring.visible = false;
      stones.forEach((s) => { s.g.position.y = 0.12; });
      const a = g.cast[this.active];
      a.userData.home = { x: stones[0].x, y: 0.28, z: stones[0].z, ry: 0, s: 0.98 };
      a.position.set(stones[0].x, 0.28, stones[0].z); a.rotation.y = 0;
      aiWait = 1;
    };
    let aiWait = 1;
    g.tap = function () { if (this.started) tryJump(); };
    g.tick = function (dt, time) {
      if (!this.started) return;
      const a = g.cast[g.active];
      if (S.phase === 'timing') {
        S.ringT += dt;
        const k = (S.ringT % RING_DUR) / RING_DUR;
        const sc = 2.2 - k * 2.0;   // 2.2 → 0.2
        ring.scale.setScalar(sc);
        ringMat.color.setHex(sc > 0.3 && sc < 1.05 ? 0x39e07e : 0xff8a5c);
        inner.visible = sc <= 0.3 || sc >= 1.05;
        inner.scale.setScalar(0.72 + Math.sin(time * 8) * 0.05);
        if (this.ai && sc > 0.32 && sc < 0.86) { tryJump(); }
      } else if (S.phase === 'jump') {
        S.jumpT += dt;
        const k = Math.min(1, S.jumpT / 0.32);
        a.position.x = S.fromX + (S.toX - S.fromX) * k;
        a.position.z = S.fromZ + (S.toZ - S.fromZ) * k;
        a.position.y = 0.28 + Math.sin(k * Math.PI) * 0.7;
        a.rotation.y = Math.atan2(S.toX - S.fromX, S.toZ - S.fromZ);
        if (k >= 1) {
          S.idx++;
          a.position.y = 0.28;
          if (S.idx >= N - 1) { this.done = true; S.phase = 'done'; }
          else { startRing(); if (this.ai) aiWait = PG.rnd(0.08, 0.2); }
        }
      } else if (S.phase === 'wobble') {
        S.jumpT += dt;
        a.rotation.z = Math.sin(S.jumpT * 28) * 0.25 * Math.max(0, 1 - S.jumpT / 0.45);
        if (S.jumpT > 0.45) { a.rotation.z = 0; startRing(); if (this.ai) aiWait = PG.rnd(0.1, 0.3); }
      } else if (S.phase === 'done') {
        a.position.y = 0.28 + Math.abs(Math.sin(time * 6)) * 0.15;
        P3.cheer(a, 2.4);
      }
      // 물결 애니메이션
      stones.forEach((s, i) => { if (i > S.idx) s.g.position.y = 0.12 + Math.sin(time * 1.8 + i) * 0.015; });
    };
    g.onStart = function () { this.started = true; S.phase = 'timing'; startRing(); aiWait = 0.15; };
    g.finish = function () { return this.score; };
    return g;
  };

  /* =========================================================
     5. 무궁화꽃이 피었습니다
  ========================================================= */
  PG.BUILD.mugunghwa = function (renderer, players) {
    const g = PG.mkBase('mugunghwa', renderer, players, {
      cam: { fov: 36, pos: [0, 5.2, 11.6], look: [0, 1.0, -0.8] },
      spots: [{ x: 0, z: 3.1, ry: Math.PI, s: 1.12 }, { x: -4.0, z: 3.4, ry: 0.2, s: 0.95 }, { x: 4.0, z: 3.4, ry: -0.2, s: 0.95 }, { x: -4.4, z: 0.8, ry: 0.7, s: 0.95 }]
    });
    const scene = g.scene;
    // 달리기 길 (꽃무늬 레인)
    M3.add(scene, M3.rboxGeo(1.9, 0.1, 7.0, 0.3, 0.03), P3.gloss('#fff1d6', { roughness: 0.5 }), [0, 0.05, -0.1]);
    for (let i = 0; i < 8; i++) M3.add(scene, M3.rboxGeo(1.5, 0.04, 0.5, 0.12, 0.015), P3.gloss(i % 2 ? '#ffd0e2' : '#cfeaff', { roughness: 0.45 }), [0, 0.11, 2.7 - i * 0.8], { cast: false });
    // 결승선
    const finTex = M3.canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#3a3f5a' : '#ffffff'; c.fillRect(i * w / 16, j * h / 2, w / 16 + 1, h / 2 + 1); } });
    M3.add(scene, new T.BoxGeometry(1.9, 0.02, 0.3), new T.MeshStandardMaterial({ map: finTex, roughness: 0.6 }), [0, 0.13, -3.2], { cast: false });
    // 무궁화 술래 (큰 분홍 꽃 + 얼굴)
    const flower = new T.Group(); flower.position.set(0, 0.1, -4.35); scene.add(flower);
    M3.add(flower, new T.CylinderGeometry(0.34, 0.44, 0.5, 20), P3.gloss('#b98a5e', { roughness: 0.6 }), [0, 0.25, 0]);
    M3.add(flower, new T.CylinderGeometry(0.08, 0.1, 1.5, 10), P3.std('#6fbf6a', { roughness: 0.7 }), [0, 1.0, 0]);
    const blossom = new T.Group(); blossom.position.set(0, 2.35, 0); flower.add(blossom);
    // 꽃잎 5장 (앞면: 얼굴 있는 분홍 / 뒷면: 초록 잎)
    const petalMat = P3.gloss('#ff7fb2', { roughness: 0.35, clearcoat: 0.7 });
    const backMat = P3.gloss('#4fc27a', { roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + Math.PI / 2;
      M3.add(blossom, new T.SphereGeometry(0.42, 18, 14), petalMat, [Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0], { scale: [1, 0.8, 0.28], rot: [0, 0, a] });
    }
    const faceG = new T.Group(); blossom.add(faceG);
    M3.add(faceG, new T.SphereGeometry(0.4, 24, 18), P3.gloss('#ffe36e', { roughness: 0.4 }), [0, 0, 0.12], { scale: [1, 1, 0.5] });
    const darkM = P3.gloss('#2a2434', { roughness: 0.22, clearcoat: 0.9 });
    [-1, 1].forEach((s) => {
      M3.add(faceG, new T.SphereGeometry(0.07, 14, 10), darkM, [s * 0.14, 0.05, 0.32], { scale: [0.85, 1.15, 0.5] });
      M3.add(faceG, new T.SphereGeometry(0.075, 14, 10), P3.std('#ff9db5', { roughness: 0.7 }), [s * 0.26, -0.06, 0.3], { scale: [1, 0.6, 0.3] });
    });
    const smile = new T.Mesh(new T.TorusGeometry(0.07, 0.02, 8, 16, Math.PI), darkM);
    smile.rotation.z = Math.PI; smile.position.set(0, -0.07, 0.34); faceG.add(smile);
    // 뒤통수 잎사귀(꽃이 돌아갔을 때 보임)
    const backLeaf = new T.Group(); blossom.add(backLeaf);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + Math.PI / 2;
      M3.add(backLeaf, new T.SphereGeometry(0.4, 16, 12), backMat, [Math.cos(a) * 0.46, Math.sin(a) * 0.46, -0.1], { scale: [1, 0.72, 0.3], rot: [0, 0, a] });
    }
    M3.add(backLeaf, new T.SphereGeometry(0.3, 16, 12), backMat, [0, 0, -0.12], { scale: [1, 1, 0.4] });
    // 상태 판넬 스프라이트
    const sprSafe = PG.textSprite('꽃이 피었습니다! 🌸', { size: 74, color: '#ffffff', stroke: '#1e9a58', strokeW: 14, bg: 'rgba(62,200,120,0.96)', h: 0.62 });
    sprSafe.position.set(0, 3.45, -4.2); scene.add(sprSafe);
    const sprDanger = PG.textSprite('돌아섰다!! ✋', { size: 74, color: '#ffffff', stroke: '#c52a2a', strokeW: 14, bg: 'rgba(255,90,90,0.97)', h: 0.62 });
    sprDanger.position.set(0, 3.45, -4.2); scene.add(sprDanger);
    // 얼굴 반짝이(돌아섰을 때 경고)
    const warn = M3.glowSprite('#ff5a5a', 5.0, 0.0); warn.position.set(0, 2.4, -0.6); scene.add(warn);

    const S = { state: 'safe', stT: 0, safeDur: 1.6, dangerDur: 1.1, faceT: 0, target: 1, steps: 0, freeze: 0, rot: 0 };
    const START_Z = 3.1, FIN_Z = -3.2;
    function nextState() {
      if (S.state === 'safe') { S.state = 'danger'; S.stT = 0; S.dangerDur = PG.rnd(0.95, 1.45); g.pop('돌아섰다! STOP ✋', '#ff5a5a'); }
      else { S.state = 'safe'; S.stT = 0; S.safeDur = PG.rnd(1.25, 2.1); g.pop('꽃이 피었습니다! 🌸', '#1e9a58'); }
    }
    function stepRun() {
      if (S.state !== 'safe' || S.freeze > 0) return;
      S.steps++;
      g.score = S.steps;
      const a = g.cast[g.active];
      a.userData.hop = 0.3;
      g.pop(S.steps % 4 === 0 ? '달려! +1' : '+1', '#25c778');
      if (a.position.z <= FIN_Z) { S.state = 'win'; S.stT = 0; this.done = true; }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.state = 'safe'; S.stT = 0; S.safeDur = 1.8; S.steps = 0; S.freeze = 0; S.rot = 0; S.faceT = 0;
      const a = g.cast[this.active];
      a.userData.home = { x: 0, y: 0.14, z: START_Z, ry: Math.PI, s: 1.12 };
      a.position.set(0, 0.14, START_Z); a.rotation.y = Math.PI; a.rotation.z = 0;
      blossom.rotation.y = Math.PI; backLeaf.visible = true; faceG.visible = true;
      aiAct = 0.3;
    };
    let aiAct = 0.3, aiTapT = 0;
    g.tap = function () {
      if (!this.started || S.freeze > 0) return;
      if (S.state === 'safe') stepRun();
      else if (S.state === 'danger') {
        S.freeze = 1.0;
        g.pop('들켰다! 😱', '#ff5a5a');
        const a = g.cast[g.active];
        const back = 2.5 * 0.42;
        a.position.z = Math.min(START_Z, a.position.z + back);
      }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      if (S.state === 'win') { const a = g.cast[g.active]; a.position.y = 0.14 + Math.abs(Math.sin(time * 6)) * 0.16; P3.cheer(a, 2.4); return; }
      if (S.freeze > 0) { S.freeze = Math.max(0, S.freeze - dt); const a = g.cast[g.active]; a.rotation.z = Math.sin(time * 30) * 0.1 * S.freeze; }
      S.stT += dt;
      const a = g.cast[g.active];
      // 꽃 회전 (초록=뒤로 돌아감, 빨강=앞을 봄)
      const targetRot = S.state === 'safe' ? Math.PI : 0;
      S.rot += (targetRot - S.rot) * Math.min(1, dt * 9);
      blossom.rotation.y = S.rot;
      faceG.visible = S.state !== 'safe';
      backLeaf.visible = true;
      sprSafe.visible = S.state === 'safe';
      sprDanger.visible = S.state === 'danger';
      sprSafe.position.y = 3.45 + Math.sin(time * 3) * 0.05;
      warn.material.opacity = S.state === 'danger' ? 0.22 + Math.sin(time * 12) * 0.08 : 0;
      flower.rotation.z = S.state === 'danger' ? Math.sin(time * 10) * 0.03 : 0;
      if (S.stT >= (S.state === 'safe' ? S.safeDur : S.dangerDur)) nextState();
      // 달리기 위치: steps 기반
      if (S.freeze <= 0) {
        const z = Math.max(FIN_Z, START_Z - S.steps * 0.42);
        a.position.z += (z - a.position.z) * Math.min(1, dt * 12);
        a.position.y = 0.14 + Math.abs(Math.sin(S.steps * 1.4)) * 0.05;
        const run = S.state === 'safe' ? Math.abs(Math.sin(time * 12)) : 0;
        P3.posePaw(a, 'L', 0.5 + run * 0.9); P3.posePaw(a, 'R', 0.5 - run * 0.9);
      }
      if (this.ai) {
        if (S.state === 'safe') {
          aiAct -= dt;
          if (aiAct <= 0) { aiAct = PG.rnd(0.16, 0.26); stepRun(); }
        } else aiAct = PG.rnd(0.22, 0.4);
      }
    };
    g.onStart = function () { this.started = true; S.state = 'safe'; S.stT = 0; g.pop('꽃이 피었습니다! 🌸', '#1e9a58'); };
    return g;
  };

  /* =========================================================
     6. 시한폭탄 돌리기
  ========================================================= */
  PG.BUILD.bomb = function (renderer, players) {
    const g = PG.mkBase('bomb', renderer, players, {
      cam: { fov: 36, pos: [0, 5.4, 10.4], look: [0, 1.0, 0] },
      stageOpts: { ring: true, medallion: false },
      spots: [{ x: 0, z: 2.35, ry: Math.PI, s: 1.08 }, { x: 2.5, z: 0.0, ry: -1.2, s: 1.1 }, { x: 0, z: -2.35, ry: 0, s: 1.1 }, { x: -2.5, z: 0.0, ry: 1.2, s: 1.1 }]
    });
    const scene = g.scene;
    // 원형 러그
    M3.add(scene, new T.CylinderGeometry(3.2, 3.28, 0.07, 48), P3.gloss('#fff0cf', { roughness: 0.5 }), [0, 0.035, 0]);
    M3.add(scene, new T.TorusGeometry(3.2, 0.08, 10, 56), P3.gloss('#ffb44d', { roughness: 0.35 }), [0, 0.07, 0], { rot: [Math.PI / 2, 0, 0], cast: false });
    // 폭탄
    const bomb = new T.Group(); scene.add(bomb);
    M3.add(bomb, new T.SphereGeometry(0.4, 28, 20), P3.gloss('#2f3346', { roughness: 0.22, clearcoat: 0.9, envMapIntensity: 1.0 }), [0, 0, 0]);
    M3.add(bomb, new T.CylinderGeometry(0.13, 0.15, 0.14, 16), P3.gloss('#8a8fa8', { roughness: 0.3 }), [0, 0.4, 0]);
    M3.add(bomb, new T.CylinderGeometry(0.035, 0.035, 0.26, 8), P3.std('#d9c08a', { roughness: 0.7 }), [0.08, 0.58, 0], { rot: [0, 0, -0.5] });
    const spark = M3.glowSprite('#ffd45a', 0.7, 1.0); spark.position.set(0.19, 0.72, 0); bomb.add(spark);
    const spark2 = M3.sparkleSprite('#fff3b0', 0.42, 1.0); spark2.position.set(0.19, 0.72, 0.05); bomb.add(spark2);
    // 위험 링
    const ringMat = new T.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.0, depthWrite: false });
    const dangerRing = new T.Mesh(new T.TorusGeometry(0.62, 0.05, 8, 32), ringMat);
    dangerRing.rotation.x = Math.PI / 2; scene.add(dangerRing);
    const boom = M3.glowSprite('#ffb040', 4.5, 0.0); boom.position.set(0, 1.4, 0); scene.add(boom);
    const boomTxt = PG.textSprite('펑!! 💥', { size: 110, color: '#fff', stroke: '#d13a1a', strokeW: 18, h: 1.2 });
    boomTxt.position.set(0, 2.6, 0.6); boomTxt.visible = false; scene.add(boomTxt);

    const S = { holder: 0, state: 'hold', t: 0, from: 0, to: 0, passT: 0, boomAt: 6, exploded: false, explT: 0, nextAI: 0.6 };
    const spots = [[0, 2.35], [2.5, 0.0], [0, -2.35], [-2.5, 0.0]];
    function placeBomb(who, lift) {
      const s = spots[who];
      bomb.position.set(s[0], 1.62 + (lift || 0), s[1] - 0.1);
    }
    function startPass() {
      if (S.state !== 'hold' || S.exploded) return;
      S.from = S.holder; S.to = (S.holder + 1) % 4; S.state = 'pass'; S.passT = 0;
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      S.holder = turn.idx; S.state = 'hold'; S.exploded = false; S.explT = 0; S.boomAt = PG.rnd(5.2, 8.2); S.nextAI = PG.rnd(0.5, 0.85); S.t = 0;
      boomTxt.visible = false; ringMat.opacity = 0; boom.material.opacity = 0;
      placeBomb(S.holder, 0);
      const a = g.cast[g.active]; a.userData.home = { x: 0, y: 0, z: 2.35, ry: Math.PI, s: 1.08 };
      a.position.set(0, 0, 2.35); a.rotation.y = Math.PI;
    };
    g.tap = function () {
      if (!this.started) return;
      if (S.state === 'hold' && S.holder === this.active && !S.exploded) {
        startPass();
      }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      S.t += dt;
      const a = g.cast[g.active], home = a.userData.home;
      // 폭탄 위치 애니메이션
      if (S.state === 'pass') {
        S.passT += dt;
        const k = Math.min(1, S.passT / 0.3);
        const p0 = spots[S.from], p1 = spots[S.to];
        bomb.position.x = p0[0] + (p1[0] - p0[0]) * k;
        bomb.position.z = p0[1] + (p1[1] - p0[1]) * k - 0.1;
        bomb.position.y = 1.62 + Math.sin(k * Math.PI) * 0.9;
        if (k >= 1) {
          S.holder = S.to; S.state = 'hold'; S.nextAI = PG.rnd(0.45, 0.9);
          if (S.from === this.active) {
            g.score++;
            g.pop('패스! +1 💣', '#ff8a3c');
            a.userData.hop = 0.3;
          } else if (S.holder === this.active) {
            g.pop('내게 왔다! 💣', '#8f7bff');
          }
        }
      } else if (!S.exploded) {
        placeBomb(S.holder, Math.sin(time * 6) * 0.06);
        bomb.rotation.y += dt * 2.2;
        bomb.rotation.z = Math.sin(time * 5) * 0.12;
      }
      // 스파크 반짝임
      spark.scale.setScalar(0.6 + Math.sin(time * 22) * 0.16 + (S.t / S.boomAt) * 0.4);
      // AI 패스
      if (S.state === 'hold' && !S.exploded) {
        if (S.holder === this.active && this.ai) {
          S.nextAI -= dt;
          if (S.nextAI <= 0) startPass();
        } else if (S.holder !== this.active) {
          S.nextAI -= dt;
          if (S.nextAI <= 0) startPass();
        }
      }
      // 폭발!
      if (!S.exploded && S.t >= S.boomAt) {
        S.exploded = true; S.explT = 0; S.state = 'boom';
        boomTxt.visible = true;
        g.pop(S.holder === this.active ? '펑!! 내 손에서 터졌다! 💥' : '펑!! P' + (S.holder + 1) + ' 폭발! 💥', '#ff4a3a');
      }
      if (S.exploded) {
        S.explT += dt;
        boom.material.opacity = Math.max(0, 0.95 - S.explT * 1.6);
        boomTxt.scale.set(4.4 * (1 + Math.sin(S.explT * 16) * 0.06), 1.2 * (1 + Math.sin(S.explT * 16) * 0.06), 1);
        bomb.visible = S.explT > 0.25 ? false : bomb.visible;
        if (S.explT > 1.1) { this.done = true; }
      }
      // 위험도 표시
      const near = Math.min(1, S.t / S.boomAt);
      ringMat.opacity = S.exploded ? 0 : near * 0.7;
      dangerRing.position.set(bomb.position.x, 0.13, bomb.position.z);
      dangerRing.scale.setScalar(1 + Math.sin(time * (4 + near * 14)) * 0.12 * near);
      // 말들 반응
      a.position.y = home.y + (S.holder === this.active && !S.exploded ? Math.abs(Math.sin(time * 10)) * 0.06 : 0.02);
      if (!S.exploded && !(S.holder === this.active)) P3.cheer(a, 2.3 + Math.sin(time * 8) * 0.2 * near);
      else if (!S.exploded) { P3.posePaw(a, 'L', 1.6 + Math.sin(time * 10) * 0.3, 0.1); P3.posePaw(a, 'R', 1.6 + Math.sin(time * 10 + 1) * 0.3, 0.1); }
    };
    g.onStart = function () { this.started = true; S.t = 0; S.boomAt = PG.rnd(5.2, 8.2); };
    return g;
  };

  /* =========================================================
     7. 기억력 짝맞추기
  ========================================================= */
  PG.BUILD.memory = function (renderer, players) {
    const g = PG.mkBase('memory', renderer, players, {
      cam: { fov: 34, pos: [0, 1.1, 9.8], look: [0, 0.95, 0] },
      spots: [{ x: -3.45, z: 0.6, ry: 1.05, s: 1.05 }, { x: 3.45, z: 0.6, ry: -1.05, s: 1.05 }, { x: -4.4, z: -1.7, ry: 0.75, s: 0.95 }, { x: 4.4, z: -1.7, ry: -0.75, s: 0.95 }]
    });
    const scene = g.scene;
    // 카드 테이블 판
    M3.add(scene, M3.rboxGeo(4.1, 3.7, 0.18, 0.35, 0.06), P3.gloss('#fff3dc', { roughness: 0.45 }), [0, 0.95, -0.22]);
    M3.add(scene, M3.rboxGeo(3.9, 3.5, 0.08, 0.28, 0.03), P3.gloss('#ffe4b8', { roughness: 0.5 }), [0, 0.95, -0.12], { cast: false });
    const SYMS = ['🍎', '⭐', '🌸', '🐟', '🍓', '⚡', '👑', '🎈'];
    const BG = ['#ffd9e2', '#fff2b8', '#d9f4e2', '#d4e9ff', '#ffe0cc', '#e8dcff', '#ffe6b8', '#d6f6ff'];
    function cardFace(sym, bg) {
      const tex = M3.canvasTex(160, 200, (c, w, h) => {
        c.fillStyle = '#fffdf7'; c.fillRect(0, 0, w, h);
        c.fillStyle = bg; c.beginPath(); c.arc(w / 2, h / 2, 66, 0, TAU); c.fill();
        c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.stroke();
        c.font = '82px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(sym, w / 2, h / 2 + 6);
      });
      return new T.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    }
    const backTex = M3.canvasTex(160, 200, (c, w, h) => {
      c.fillStyle = '#ffb44d'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd985'; c.fillRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#ff8fbc'; c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 50, a = i / 10 * TAU - Math.PI / 2; const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.closePath(); c.fill();
      c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
    });
    const backMat = new T.MeshStandardMaterial({ map: backTex, roughness: 0.5 });
    const faceMats = SYMS.map(function (sy, k) { return cardFace(sy, BG[k]); });
    const deck = PG.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7]);
    const cards = [];
    for (let i = 0; i < 16; i++) {
      const r = Math.floor(i / 4), c = i % 4;
      const root = new T.Group();
      root.position.set((c - 1.5) * 0.9, 0.95 + (1.5 - r) * 0.82, 0);
      scene.add(root);
      const body = M3.add(root, M3.rboxGeo(0.78, 0.7, 0.08, 0.14, 0.025), P3.gloss('#fffaf0', { roughness: 0.4 }), [0, 0, 0]);
      const front = new T.Mesh(new T.PlaneGeometry(0.68, 0.6), faceMats[deck[i]]);
      front.position.z = 0.047; root.add(front);
      const back = new T.Mesh(new T.PlaneGeometry(0.68, 0.6), backMat);
      back.position.z = -0.047; back.rotation.y = Math.PI; root.add(back);
      root.traverse((o) => { o.userData.owner = root; });
      cards.push({ root, sym: deck[i], open: false, matched: false, flip: 0, target: Math.PI, anim: 0, idx: i });
    }
    g.pickables = cards.map((c) => c.root);
    const S = { preview: 1.9, first: -1, second: -1, lockT: 0, aiT: 0, aiKnown: {}, aiOpen: [] };
    function flipTo(card, open) { card.open = open; card.target = open ? 0 : Math.PI; }
    function tapCard(card) {
      if (S.preview > 0 || S.lockT > 0 || card.open || card.matched) return;
      flipTo(card, true);
      if (S.first < 0) { S.first = card.idx; return; }
      const a = cards[S.first], b = card;
      S.second = card.idx;
      if (a.sym === b.sym) {
        a.matched = true; b.matched = true;
        g.score++;
        g.pop('짝! +1 🧠', '#ff8a3c');
        g.cast[g.active].userData.hop = 0.3;
        S.first = -1; S.second = -1;
        if (g.score >= 8) { setTimeout(function () { if (g.running) g.done = true; }, 450); }
      } else {
        S.lockT = 0.72;
      }
    }
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      cards.forEach((c) => { c.open = false; c.matched = false; c.root.rotation.y = 0; c.target = 0; c.flip = 0; });
      S.preview = 1.9; S.first = -1; S.second = -1; S.lockT = 0; S.aiT = 0.4; S.aiKnown = {}; S.aiOpen = [];
      cards.forEach((c) => { c.root.scale.setScalar(1); });
    };
    g.tap = function (ray) {
      if (!this.started) return;
      const hits = ray.intersectObjects(this.pickables, true);
      if (hits.length) {
        const owner = hits[0].object.userData.owner;
        const card = cards.find((c) => c.root === owner);
        if (card) tapCard(card);
      }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      if (S.preview > 0) {
        S.preview -= dt;
        if (S.preview <= 0) {
          cards.forEach((c) => { c.target = Math.PI; });
          S.aiT = 0.35;
          g.pop('카드를 뒤집어 짝을 찾아요!', '#8f7bff');
        }
      }
      // 카드 뒤집기 애니메이션
      cards.forEach((c) => {
        c.root.rotation.y += (c.target - c.root.rotation.y) * Math.min(1, dt * 14);
        if (c.matched) c.root.position.z = 0.06 + Math.sin(time * 4 + c.idx) * 0.015;
      });
      if (S.lockT > 0) {
        S.lockT -= dt;
        if (S.lockT <= 0) {
          const a = cards[S.first], b = cards[S.second];
          if (a && !a.matched) flipTo(a, false);
          if (b && !b.matched) flipTo(b, false);
          S.first = -1; S.second = -1;
        }
      }
      // AI 기억력
      if (this.ai && S.preview <= 0) {
        S.aiT -= dt;
        if (S.aiT <= 0 && S.lockT <= 0) {
          S.aiT = PG.rnd(0.5, 0.8);
          const closed = cards.filter((c) => !c.matched && !c.open);
          if (!closed.length) return;
          if (S.aiOpen.length === 0) {
            // 알려진 짝이 있으면 우선
            let knownSym = null;
            cards.forEach((c) => { if (!c.matched && c.open) knownSym = c.sym; });
            let pick = null;
            if (S.aiOpen.length === 0) {
              const known = closed.find((c) => c.sym === knownSym);
              if (known && cards.some((c) => c.open && !c.matched && c.sym === known.sym)) pick = known;
            }
            if (!pick) pick = PG.pick(closed);
            tapCard(pick);
            S.aiOpen.push(pick.idx);
          } else {
            const first = cards[S.aiOpen[0]];
            const match = closed.find((c) => c.sym === first.sym);
            const pick2 = match || PG.pick(closed);
            tapCard(pick2);
            S.aiOpen = [];
          }
        }
      } else if (!this.ai) S.aiOpen = [];
      const a = g.cast[g.active];
      if (a) { const ph = time * 3; a.position.y = a.userData.home.y + Math.abs(Math.sin(ph)) * 0.04; P3.posePaw(a, 'L', 1.2 + Math.sin(ph) * 0.3, 0.06); P3.posePaw(a, 'R', 1.2 + Math.sin(ph + 1) * 0.3, 0.06); }
    };
    g.onStart = function () { this.started = true; };
    return g;
  };

  /* =========================================================
     8. 두더지 팡팡
  ========================================================= */
  PG.BUILD.mole = function (renderer, players) {
    const g = PG.mkBase('mole', renderer, players, {
      cam: { fov: 35, pos: [0, 4.7, 9.4], look: [0, 0.55, -0.5] },
      spots: [{ x: -3.15, z: 2.9, ry: 0.5, s: 1.05 }, { x: -3.9, z: 0.6, ry: 0.9, s: 0.95 }, { x: 3.9, z: 0.6, ry: -0.9, s: 0.95 }, { x: 0, z: -3.0, ry: 0, s: 0.95 }]
    });
    const scene = g.scene;
    // 흙밭 + 잔디 패드
    M3.add(scene, M3.rboxGeo(4.4, 0.24, 4.0, 0.4, 0.07), P3.gloss('#8fd985', { roughness: 0.8 }), [0, 0.12, -0.2]);
    M3.add(scene, M3.rboxGeo(4.0, 0.16, 3.6, 0.32, 0.05), P3.gloss('#b98148', { roughness: 0.85 }), [0, 0.24, -0.2], { cast: false });
    const holeMat = new T.MeshBasicMaterial({ color: 0x3a2718 });
    const holes = [];
    const moleDark = P3.gloss('#5a3a24', { roughness: 0.4, clearcoat: 0.5 });
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3), c = i % 3;
      const x = (c - 1) * 1.22, z = -0.2 + (r - 1) * 1.08;
      const hole = new T.Mesh(new T.CircleGeometry(0.36, 24), holeMat);
      hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.325, z); scene.add(hole);
      M3.add(scene, new T.TorusGeometry(0.36, 0.045, 8, 24), P3.gloss('#8f6238', { roughness: 0.7 }), [x, 0.33, z], { rot: [Math.PI / 2, 0, 0], cast: false });
      // 두더지
      const root = new T.Group(); root.position.set(x, -0.2, z); scene.add(root);
      const body = new T.Group(); root.add(body);
      M3.add(body, new T.SphereGeometry(0.32, 20, 16), moleDark, [0, 0.1, 0], { scale: [1, 1.05, 0.95] });
      M3.add(body, new T.SphereGeometry(0.19, 18, 14), P3.gloss('#e7b38a', { roughness: 0.5 }), [0, 0.02, 0.2], { scale: [1, 0.8, 0.7] });
      M3.add(body, new T.SphereGeometry(0.055, 12, 10), P3.gloss('#ff7f9d', { roughness: 0.4 }), [0, 0.07, 0.33]);
      [-1, 1].forEach((s) => {
        M3.add(body, new T.SphereGeometry(0.06, 12, 10), P3.gloss('#241d2a', { roughness: 0.25 }), [s * 0.11, 0.2, 0.26], { scale: [0.85, 1.1, 0.55] });
        M3.add(body, new T.SphereGeometry(0.02, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), [s * 0.125, 0.225, 0.295], { cast: false });
        M3.add(body, new T.SphereGeometry(0.07, 12, 10), P3.gloss('#4a2f1e', { roughness: 0.5 }), [s * 0.25, 0.34, -0.02], { scale: [1, 1, 0.5] });
      });
      M3.add(body, new T.BoxGeometry(0.09, 0.07, 0.04), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), [0, -0.03, 0.29], { cast: false });
      root.traverse((o) => { o.userData.owner = root; });
      holes.push({ root, body, x, z, on: false, life: 0, dur: 1.25, hit: 0, idx: i });
    }
    g.pickables = holes.map((h) => h.root);
    let spawnT = 0.1, aiT = 0.5;
    const bonk = (h) => {
      if (!h.on) return;
      h.on = false; h.hit = 0.3;
      g.score++;
      g.pop('콩! +1 🐹', '#ff8a3c');
      g.cast[g.active].userData.hop = 0.26;
    };
    g.reset = function (turn) {
      this.active = turn.idx; this.ai = !!turn.ai; this.score = 0; this.t = 0; this.done = false; this.started = false;
      holes.forEach((h) => { h.on = false; h.hit = 0; h.root.position.y = -0.2; h.root.scale.setScalar(1); });
      spawnT = 0.1; aiT = 0.45;
    };
    g.tap = function (ray) {
      if (!this.started) return;
      const hits = ray.intersectObjects(this.pickables, true);
      if (hits.length) {
        const owner = hits[0].object.userData.owner;
        const h = holes.find((q) => q.root === owner);
        if (h && h.on) bonk(h);
      }
    };
    g.tick = function (dt, time) {
      if (!this.started) return;
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = Math.max(0.3, 0.5 - g.score * 0.012);
        const free = holes.filter((h) => !h.on && h.hit <= 0);
        if (free.length) {
          const h = PG.pick(free);
          h.on = true; h.life = 0; h.dur = PG.rnd(1.05, 1.4);
          h.root.visible = true;
        }
      }
      holes.forEach((h) => {
        if (h.on) {
          h.life += dt;
          const up = Math.min(1, h.life * 7);
          const down = h.life > h.dur - 0.25 ? Math.max(0, (h.dur - h.life) / 0.25) : 1;
          h.root.position.y = -0.2 + 0.5 * Math.min(up, down);
          h.body.rotation.z = Math.sin(h.life * 9 + h.idx) * 0.08;
          if (h.life >= h.dur) { h.on = false; }
        } else if (h.hit > 0) {
          h.hit -= dt;
          h.root.position.y = Math.max(-0.2, -0.2 + h.hit * 1.2);
          h.root.scale.set(1 + (0.3 - h.hit) * 0.8, Math.max(0.3, 1 - (0.3 - h.hit) * 1.5), 1 + (0.3 - h.hit) * 0.8);
        } else {
          h.root.position.y = -0.2; h.root.scale.setScalar(1);
        }
      });
      if (this.ai && this.started) {
        aiT -= dt;
        if (aiT <= 0) {
          aiT = PG.rnd(0.38, 0.7);
          const up = holes.filter((h) => h.on && h.life > 0.14 && h.life < h.dur - 0.2);
          if (up.length) bonk(PG.pick(up));
        }
      }
      const a = g.cast[g.active];
      if (a) {
        const ph = time * 3.4;
        a.position.y = Math.abs(Math.sin(ph)) * 0.05;
        P3.posePaw(a, 'L', 1.3 + Math.sin(ph) * 0.8, 0.08);
        P3.posePaw(a, 'R', 1.3 + Math.sin(ph + 1.5) * 0.8, 0.08);
      }
    };
    g.onStart = function () { this.started = true; spawnT = 0.1; aiT = 0.4; };
    return g;
  };

  window.PartyGames = PG;
})();
