/* ============================================================
   kart-3d-full — kart.js
   병합 지오메트리 3D 카트+드라이버 (스타일 6종) · 코인/아이템박스 지오메트리
   로컬 좌표: 전진 = -Z, 뒤 = +Z, 위 = +Y, 오른쪽 = +X, y=0 = 노면
============================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  const U = window.KU;
  const TX = window.KTX;
  const V2 = T.Vector2;
  const V3 = T.Vector3;
  const KART = (window.KART = {});

  const _geoCache = {};
  KART.clearCache = function () {
    Object.keys(_geoCache).forEach(function (k) {
      const v = _geoCache[k];
      try {
        if (!v) return;
        if (typeof v.dispose === 'function') v.dispose();
        else if (typeof v === 'object') {
          Object.keys(v).forEach(function (kk) { if (v[kk] && typeof v[kk].dispose === 'function') v[kk].dispose(); });
        }
      } catch (e) { /* */ }
    });
    for (const k in _geoCache) delete _geoCache[k];
  };
  KART._blobMat = null;
  function blobMat() {
    if (!KART._blobMat) {
      KART._blobMat = new T.MeshBasicMaterial({
        color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false,
        map: U.glowTexture([0, 0, 0], null, 1.1), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      });
    }
    return KART._blobMat;
  }

  function rbox(w, h, d, r, bevel) { return U.roundedBoxGeometry(w, h, d, r, bevel); }
  function plateZY(wz, hy, tx, r, bevel) {
    const g = U.roundedBoxGeometry(wz, hy, tx, r, bevel == null ? Math.min(tx * 0.3, 0.02) : bevel, 5);
    g.rotateY(Math.PI / 2);
    return g;
  }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ'));
    return new T.Matrix4().compose(new V3(x || 0, y || 0, z || 0), q, new V3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  }

  /* ============================================================
     바퀴 지오메트리 (캐시): 타이어(트레드 병합) + 림(크롬 병합)
     ============================================================ */
  function wheelGeos(R, Wd, kScale) {
    const k = kScale == null ? 1 : kScale;
    const key = 'w_' + R + '_' + Wd + (k !== 1 ? '_' + k.toFixed(3) : '');
    if (_geoCache[key]) return _geoCache[key];
    const hw = Wd / 2;
    // --- 타이어 ---
    const s2 = Math.min(0.10 * k, hw * 0.85), s1 = s2 * 0.5;
    const prof = [
      [R - 0.135 * k, -hw], [R - 0.055 * k, -hw], [R - 0.014 * k, -hw + s1], [R, -hw + s2],
      [R, hw - s2], [R - 0.014 * k, hw - s1], [R - 0.055 * k, hw], [R - 0.135 * k, hw],
    ].map(function (p) { return new V2(p[0], p[1]); });
    const tire = new T.LatheGeometry(prof, 24);
    tire.rotateZ(Math.PI / 2);
    const tireParts = [{ geo: tire }];
    const nBlk = 16;
    const blk = rbox(Wd * 0.74, 0.055 * k, 0.11 * k, 0.02 * k, 0.012 * k);
    for (let i = 0; i < nBlk; i++) {
      const a = i / nBlk * Math.PI * 2;
      const m = new T.Matrix4().compose(
        new V3(0, Math.cos(a) * (R - 0.014 * k), Math.sin(a) * (R - 0.014 * k)),
        new T.Quaternion().setFromEuler(new T.Euler(a, 0, 0)), new V3(1, 1, 1));
      tireParts.push({ geo: blk, matrix: m });
    }
    const tireGeo = U.mergeGeos(tireParts, false);
    blk.dispose(); tire.dispose();

    // --- 림 ---
    const rimR = R * 0.60;
    const rimParts = [];
    const rimCyl = new T.CylinderGeometry(rimR, rimR, Wd * 0.80, 18);
    rimCyl.rotateZ(Math.PI / 2);
    rimParts.push({ geo: rimCyl });
    const lip = new T.TorusGeometry(rimR, 0.03 * k, 6, 18);
    lip.rotateY(Math.PI / 2);
    const hubW = Math.min(0.085 * k, Wd * 0.72);
    for (let s = -1; s <= 1; s += 2) {
      rimParts.push({ geo: lip, matrix: M(s * Wd * 0.40, 0, 0, 0, 0, 0, 1, 1, 1) });
      for (let kk = 0; kk < 5; kk++) {
        const a = kk / 5 * Math.PI * 2;
        const sp = rbox(0.035 * k, rimR * 0.94, 0.075 * k, 0.02 * k, 0.012 * k);
        rimParts.push({ geo: sp, matrix: M(s * Wd * 0.405, Math.cos(a) * rimR * 0.47, Math.sin(a) * rimR * 0.47, -a, 0, 0) });
        sp.dispose();
      }
      const hub = new T.CylinderGeometry(0.085 * k, 0.085 * k, hubW, 12);
      hub.rotateZ(Math.PI / 2);
      rimParts.push({ geo: hub, matrix: M(s * Wd * 0.42, 0, 0) });
      hub.dispose();
    }
    const rimGeo = U.mergeGeos(rimParts, false);
    rimCyl.dispose(); lip.dispose();
    _geoCache[key] = { tire: tireGeo, rim: rimGeo };
    return _geoCache[key];
  }

  /* ============================================================
     신규 탈것 3종 (2027-01-01e)
       style 'soccer' ⚽ 축구공 카트 · 'basket' 🏀 농구공 카트 · 'bike' 🏍️ 레이싱 오토바이
     기존 카트와 같은 인터페이스 반환 + rollers(굴러가는 공 몸통) · anim(전용 애니메이션) · flameAt(배기 위치)
  ============================================================ */
  const BALL_CFG = {
    soccer: { R: 0.54, wheelR: 0.20, wheelW: 0.18, driverS: 0.76, seatY: 0.98, bounce: 0.024, bounceHz: 15, leanMul: 1.0, yawMul: 1.0 },
    basket: { R: 0.56, wheelR: 0.21, wheelW: 0.20, driverS: 0.76, seatY: 1.02, bounce: 0.08, bounceHz: 11.5, leanMul: 1.06, yawMul: 1.0 },
  };

  function ballTex(kind) {
    const key = 'balltex_' + kind;
    if (!_geoCache[key]) _geoCache[key] = TX.ballTexture(kind);
    return _geoCache[key];
  }

  /* ⚽🏀 20270101p — twinball 전용 고대비 공 텍스처: 기본 축구·농구 텍스처 캔버스를 대비·채도만 올린 사본
     (다른 카트가 쓰는 원본 ballTex 캐시는 그대로 둔다) */
  function twinBallTex(kind) {
    const key = 'twinballtex_' + kind;
    if (_geoCache[key]) return _geoCache[key];
    const base = ballTex(kind);
    let out = base;
    try {
      const src = base && base.image;
      if (src && src.width && typeof src.getContext === 'function' && U.canvas) {
        const c = U.canvas(src.width, src.height), g = c.getContext('2d');
        g.filter = kind === 'basket' ? 'saturate(1.34) contrast(1.3) brightness(1.02)' : 'saturate(1.12) contrast(1.26) brightness(1.03)';
        g.drawImage(src, 0, 0);
        g.filter = 'none';
        const t2 = new T.CanvasTexture(c);
        t2.wrapS = base.wrapS; t2.wrapT = base.wrapT;
        t2.anisotropy = base.anisotropy || 8;
        t2.colorSpace = base.colorSpace;
        t2.needsUpdate = true;
        out = t2;
      }
    } catch (e) { out = base; }
    _geoCache[key] = out;
    return out;
  }

  function limbBetween(a, b, r) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const geo = new T.CapsuleGeometry(r, Math.max(0.02, len - r * 0.6), 3, 8);
    const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize());
    return { geo: geo, m: new T.Matrix4().compose(a.clone().addScaledVector(dir, 0.5), q, new V3(1, 1, 1)) };
  }
  function rodBetween(a, b, r0, r1) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const geo = new T.CylinderGeometry(r1 == null ? r0 : r1, r0, len, 10);
    const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize());
    return { geo: geo, m: new T.Matrix4().compose(a.clone().addScaledVector(dir, 0.5), q, new V3(1, 1, 1)) };
  }
  function helmetTexOf(hc) {
    hc = hc || {};
    return hc.twin ? TX.helmetTwin(hc) : TX.helmet(hc);   // ⚽🏀 20270101n: twin=반반(축구공/농구공) 헬멧
  }
  function helmetRig(opts, mats) {
    const helmetTex = helmetTexOf(opts.helmet);
    const helmetMat = new T.MeshPhysicalMaterial({
      map: helmetTex, metalness: 0.08, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.0,
    });
    const helmetPivot = new T.Group();
    const helmet = new T.Mesh(new T.SphereGeometry(0.275, 24, 16), helmetMat);
    helmet.scale.set(1.0, 0.96, 1.06);
    helmet.castShadow = true;
    helmetPivot.add(helmet);
    const padBag = new U.PartBag();
    for (let sd = -1; sd <= 1; sd += 2) {
      const pad = new T.CylinderGeometry(0.088, 0.088, 0.07, 12); pad.rotateZ(Math.PI / 2);
      padBag.add('pad', pad, M(sd * 0.265, -0.045, 0));
      const hub = new T.CylinderGeometry(0.042, 0.042, 0.085, 10); hub.rotateZ(Math.PI / 2);
      padBag.add('pad', hub, M(sd * 0.275, -0.045, 0));
    }
    padBag.build({ pad: mats.pad }, {}).forEach(function (m) { m.castShadow = false; helmetPivot.add(m); });
    return { pivot: helmetPivot, tex: helmetTex };
  }

  /* 좌석 기준 좌표(시트 바닥 y≈0.61)로 만든 드라이버 묶음 — 공 카트에서 위에 올려 앉힌다 */
  function makeDriverRig(opts, mats) {
    const g = new T.Group();
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };
    // 좌석 등받이 — 공 카트에서 공 몸통이 잘 보이도록 낮고 좁게
    add('dark', plateZY(0.10, 0.34, 0.46, 0.06, 0.03), M(0, 0.79, 0.50, 0.22, 0, 0));
    add('suit', rbox(0.48, 0.58, 0.34, 0.15, 0.075), M(0, 0.90, 0.335, -0.20, 0, 0));
    const collar = new T.TorusGeometry(0.155, 0.045, 6, 14);
    add('paint2', collar, M(0, 1.14, 0.27, Math.PI / 2 - 0.2, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      const sh = new V3(sd * 0.245, 1.06, 0.30);
      const el = new V3(sd * 0.255, 0.915, 0.06);
      const hand = new V3(sd * 0.15, 0.845, -0.10);
      let L = limbBetween(sh, el, 0.078); add('suit', L.geo, L.m);
      L = limbBetween(el, hand, 0.068); add('suit', L.geo, L.m);
      const glove = new T.SphereGeometry(0.085, 10, 8);
      add('white', glove, M(hand.x, hand.y, hand.z, 0, 0, 0, 1, 0.9, 1.05));
    }
    const sw = new T.TorusGeometry(0.155, 0.038, 6, 16);
    add('dark', sw, M(0, 0.845, -0.115, -0.55, 0, 0));
    const swCol = new T.CylinderGeometry(0.028, 0.028, 0.26, 8);
    add('dark', swCol, M(0, 0.78, -0.02, 0.95, 0, 0));
    const neck = new T.CylinderGeometry(0.09, 0.10, 0.12, 10);
    add('dark', neck, M(0, 1.195, 0.275));
    bag.build(mats, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'white';
      m.receiveShadow = true;
      g.add(m);
    });
    // 등 번호판
    const backNumTex = TX.roundel(opts.number || '7', '#ffffff', '#ffd23f', '#13235a');
    const backNum = new T.Mesh(new T.CircleGeometry(0.125, 18), new T.MeshStandardMaterial({ map: backNumTex, roughness: 0.6 }));
    backNum.position.set(0, 0.96, 0.512);
    backNum.rotation.set(0.20, 0, 0);
    g.add(backNum);
    // 헬멧
    const hr = helmetRig(opts, mats);
    hr.pivot.position.set(0, 1.34, 0.27);
    hr.pivot.rotation.x = 0.06;
    g.add(hr.pivot);
    return { group: g, helmetPivot: hr.pivot };
  }

  /* ⚽🏀 공 카트: 거대한 공 몸통이 달리는 속도만큼 앞으로 떼굴떼굴 구른다 */
  function buildBallKart(opts, kind) {
    const cfg = BALL_CFG[kind] || BALL_CFG.soccer;
    const soccer = kind === 'soccer';
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? (soccer ? 0xf2f4f8 : 0xe0671a) : opts.body, metalness: 0.22, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.0 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? (soccer ? 0x2f7de0 : 0xffcc33) : opts.accent, metalness: 0.25, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.0 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0x2a49cf : opts.suit, roughness: 0.62, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0xffc531, roughness: 0.45 }),
      ball: soccer
        ? new T.MeshPhysicalMaterial({ map: ballTex('soccer'), roughness: 0.32, metalness: 0.0, clearcoat: 0.5, clearcoatRoughness: 0.24, envMapIntensity: 0.85 })
        : new T.MeshStandardMaterial({ map: ballTex('basket'), roughness: 0.64, metalness: 0.0, envMapIntensity: 0.7 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };
    const Rb = cfg.R;

    // ① 굴러가는 공 몸통 (rollers 로 회전)
    const ball = new T.Mesh(new T.SphereGeometry(Rb, 48, 32), mat.ball);
    ball.position.set(0, Rb, 0);
    ball.castShadow = true; ball.receiveShadow = true;
    car.add(ball);

    // ② 안장 패드 — 공 위에 축구공 콕핏처럼 드라이버를 살짝 묻어 앉힌다
    add('dark', rbox(Rb * 0.78, 0.12, Rb * 0.92, 0.06, 0.03), M(0, Rb * 2 - 0.03, 0.15));

    // ③ 미니 바퀴 4개 (+ 차축)
    const wheels = [];
    const WR = cfg.wheelR, WW = cfg.wheelW;
    const xOut = Rb + 0.05 + WW * 0.5;
    const wdefs = [
      { x: -xOut, z: -0.46, front: true }, { x: xOut, z: -0.46, front: true },
      { x: -xOut, z: 0.46, front: false }, { x: xOut, z: 0.46, front: false },
    ];
    wdefs.forEach(function (d) {
      const wg = wheelGeos(WR, WW, WR / 0.31);
      const pivot = new T.Group();
      pivot.position.set(d.x, WR, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber);
      tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.chrome);
      holder.add(tireM, rimM);
      pivot.add(holder);
      root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: { x: d.x, z: d.z, R: WR, W: WW, front: d.front } });
    });
    [-0.46, 0.46].forEach(function (z) {
      const rod = new T.CylinderGeometry(0.045, 0.045, xOut * 2, 10);
      rod.rotateZ(Math.PI / 2);
      add('dark', rod, M(0, WR, z));
    });
    // 🏀 통통 서스펜션 — 바퀴와 공을 잇는 코일 스프링 스트럿
    if (!soccer) {
      wdefs.forEach(function (d) {
        const sx = d.x < 0 ? -1 : 1;
        const a = new V3(d.x * 0.84, WR + 0.02, d.z);
        const b = new V3(sx * Rb * 0.58, Rb + 0.26, d.z * 0.95);
        const rod = rodBetween(a, b, 0.034, 0.034);
        add('chrome', rod.geo, rod.m);
        const ringGeo = new T.TorusGeometry(0.074, 0.021, 6, 14); ringGeo.rotateX(Math.PI / 2);
        const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
        const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir);
        for (let i = 1; i <= 3; i++) {
          const p = a.clone().addScaledVector(dir, len * (i / 4));
          add('chrome', ringGeo, new T.Matrix4().compose(p, q, new V3(1, 1, 1)));
        }
      });
    }

    // ④ 작은 스포일러(공 위로 살짝 띄워 뒤에서도 공이 잘 보이게) + 부스터 노즐
    const wingY = Rb * 2 + 0.03, wingZ = Rb + 0.20;
    add('paint2', rbox(0.90, 0.055, 0.22, 0.03, 0.018), M(0, wingY, wingZ, 0.16, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('paint2', rbox(0.045, 0.19, 0.26, 0.02, 0.012), M(sd * 0.45, wingY - 0.012, wingZ));
      const strut = rodBetween(new V3(sd * 0.23, Rb + 0.40, Rb * 0.78), new V3(sd * 0.23, wingY - 0.015, wingZ - 0.03), 0.028, 0.028);
      add('dark', strut.geo, strut.m);
      // 부스터 노즐
      const noz = new T.CylinderGeometry(0.088, 0.068, 0.24, 14);
      noz.rotateX(Math.PI / 2);
      const nz = Rb * 0.9 + 0.10;
      add('chrome', noz, M(sd * 0.23, Rb + 0.10, nz));
      const hole = new T.CircleGeometry(0.058, 14);
      add('tail', hole, M(sd * 0.23, Rb + 0.10, nz + 0.1215));
      const rim = new T.TorusGeometry(0.072, 0.016, 6, 14);
      add('dark', rim, M(sd * 0.23, Rb + 0.10, nz + 0.120));
    }

    // ⑤ 위에 올라탄 드라이버
    const drv = makeDriverRig(opts, mat);
    drv.group.scale.setScalar(cfg.driverS);
    drv.group.position.set(0, cfg.seatY - 0.61 * cfg.driverS, -0.02);
    car.add(drv.group);

    // ⑥ 병합 메시
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail';
      m.receiveShadow = true;
      car.add(m);
    });

    // ⑦ 접지 그림자
    const blob = new T.Mesh(new T.PlaneGeometry(2.5, 3.3), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.055, 0.05);
    blob.renderOrder = 2;
    root.add(blob);

    const flameY = Rb + 0.10 - 0.36, flameZ = Rb * 0.9 + 0.10 + 0.13;
    return {
      group: root, car: car, wheels: wheels, helmetPivot: drv.helmetPivot,
      mats: mat, wheelRadius: { front: WR, rear: WR },
      rollers: [{ mesh: ball, R: Rb }],
      anim: { bounce: cfg.bounce, bounceHz: cfg.bounceHz, leanMul: cfg.leanMul, leanMax: 1.0, yawMul: cfg.yawMul },
      flameAt: { x: 0, y: flameY, z: flameZ, sx: 0.77 },
      visible: true,
    };
  }

  /* ============================================================
     ⚽🏀 20270101p — 'twinball' 축구·농구 볼 카트 (#88) 뒷모습 대개편
       추격 카메라 뒷모습에서 두 공이 확 티 나도록:
         · 왼쪽 ⚽ · 오른쪽 🏀 두 공 +26% 확대(R 0.50→0.63) + 간격 확장(BX 0.50→0.655, 바깥폭 ±1.29)
         · 가운데 검은 배기 박스·빨간 테일램프 박스 제거 → 아래쪽 작은 듀얼 머플러 2줄 + 작은 빨간 램프 점
         · 안장 포드는 슬림하게(±0.31→±0.24) · 뒷부분은 좁은 테일(±0.115)로 두 공 사이를 덜 가림 · 등받이 쿠션도 슬림
         · 스포일러는 가운데 슬림 윙(반 흰/반 주황, ±0.235)으로 모아 두 공 위로 얇게 + 중앙 핀 하나
         · 코일 스프링 4개는 커진 공 표면을 감아 넘어가는 베지어 아치로 재배치(인쪽 왕관 위)
         · 공 텍스처는 twinball 전용으로 대비·채도 업(다른 카트가 쓰는 원본 ballTex 는 그대로)
       실기 추격 카메라 레이캐스트: 두 공 모두 ~91% 가시(가린 나머지는 안장 테일·쿠션·스프링).
     forward = -Z · right = +X · up = +Y
  ============================================================ */
  const TWIN_CFG = {
    R: 0.63, BX: 0.655, driverS: 0.78, seatY: 1.10,
    bounce: 0.075, bounceHz: 12.5, leanMul: 1.05, yawMul: 1.0,
  };

  function buildTwinBallKart(opts) {
    const cfg = TWIN_CFG;
    const R = cfg.R, BX = cfg.BX;
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0xf2f4f8 : opts.body, metalness: 0.2, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.0 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0x2f7de0 : opts.accent, metalness: 0.25, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.0 }),
      orange: new T.MeshPhysicalMaterial({ color: 0xe0671a, metalness: 0.16, roughness: 0.36, clearcoat: 0.72, clearcoatRoughness: 0.16, envMapIntensity: 0.95 }),
      gold: new T.MeshStandardMaterial({ color: 0xffc531, metalness: 0.7, roughness: 0.28, envMapIntensity: 1.25 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0xf2f4f8 : opts.suit, roughness: 0.55, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0xffcc33, roughness: 0.45 }),
      ballS: new T.MeshPhysicalMaterial({ map: twinBallTex('soccer'), roughness: 0.3, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.9 }),
      ballB: new T.MeshStandardMaterial({ map: twinBallTex('basket'), roughness: 0.6, metalness: 0.0, envMapIntensity: 0.75 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    /* ① 트윈 볼 — 왼쪽 ⚽ 축구공 · 오른쪽 🏀 농구공 (둘 다 제자리에서 데굴데굴 회전) */
    if (!_geoCache.twinBallS || _geoCache.twinBallR !== R) {
      const gs = new T.SphereGeometry(R, 48, 32); gs.rotateY(0.55);
      const gb = new T.SphereGeometry(R, 48, 32); gb.rotateY(1.20);
      _geoCache.twinBallS = gs; _geoCache.twinBallB = gb; _geoCache.twinBallR = R;
    }
    const ballS = new T.Mesh(_geoCache.twinBallS, mat.ballS);
    ballS.position.set(-BX, R, 0); ballS.castShadow = true; ballS.receiveShadow = true;
    const ballB = new T.Mesh(_geoCache.twinBallB, mat.ballB);
    ballB.position.set(BX, R, 0); ballB.castShadow = true; ballB.receiveShadow = true;
    car.add(ballS); car.add(ballB);

    /* ② 한가운데 안장 포드 — 왼쪽 반 흰(⚽) / 오른쪽 반 주황(🏀)
         뒷부분은 슬림 테일로 좁혀(±0.31→±0.135) 두 공 사이를 덜 가린다 */
    add('paint', rbox(0.24, 0.42, 0.84, 0.12, 0.06), M(-0.12, 0.88, -0.095));
    add('orange', rbox(0.24, 0.42, 0.84, 0.12, 0.06), M(0.12, 0.88, -0.095));
    add('paint', rbox(0.115, 0.38, 0.30, 0.055, 0.03), M(-0.0575, 0.895, 0.32));
    add('orange', rbox(0.115, 0.38, 0.30, 0.055, 0.03), M(0.0575, 0.895, 0.32));

    /* ③ 앞 코 — 반반(흰/주황) + 88 번호판 + 헤드라이트 + 크롬 범퍼 */
    add('paint', rbox(0.31, 0.32, 0.46, 0.14, 0.07), M(-0.155, 0.70, -0.70));
    add('orange', rbox(0.31, 0.32, 0.46, 0.14, 0.07), M(0.155, 0.70, -0.70));
    add('chrome', rbox(0.86, 0.14, 0.15, 0.065, 0.035), M(0, 0.60, -0.95));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('white', new T.SphereGeometry(0.072, 14, 10), M(sd * 0.235, 0.815, -0.855, 0, 0, 0, 1.0, 0.86, 0.72));
      add('dark', new T.TorusGeometry(0.078, 0.018, 6, 14), M(sd * 0.235, 0.815, -0.845, Math.PI / 2, 0, 0));
    }
    const noseNumTex = TX.roundel(opts.number || '88', '#ffcf3a', '#13235a', '#ffffff');
    const noseNum = new T.Mesh(new T.CircleGeometry(0.125, 20), new T.MeshStandardMaterial({ map: noseNumTex, roughness: 0.45 }));
    noseNum.position.set(0, 0.735, -0.942);
    noseNum.rotation.y = Math.PI;
    car.add(noseNum);

    /* ④ 배기 — 큰 검은 박스 없음: 포드 아래로 숨은 작은 언더 트레이 + 낮게 나란한 듀얼 머플러 2줄 + 작은 빨간 램프 점 */
    add('dark', rbox(0.19, 0.11, 0.24, 0.04, 0.025), M(0, 0.605, 0.585));
    const EX_Y = 0.525, EX_Z = 0.60, EX_L = 0.27, EX_X = 0.076, EX_R = 0.050;
    for (let sd = -1; sd <= 1; sd += 2) {
      const pipe = new T.CylinderGeometry(EX_R * 1.1, EX_R * 0.85, EX_L, 16);
      pipe.rotateX(Math.PI / 2);
      add('chrome', pipe, M(sd * EX_X, EX_Y, EX_Z + EX_L / 2));
      add('tail', new T.CircleGeometry(0.033, 16), M(sd * EX_X, EX_Y, EX_Z + EX_L + 0.002));
      add('dark', new T.TorusGeometry(0.046, 0.012, 6, 16), M(sd * EX_X, EX_Y, EX_Z + EX_L));
    }

    /* ⑤ 스포일러 — 가운데로 모은 슬림 윙(왼쪽 흰·파랑 엔드플레이트 / 오른쪽 주황·금색 엔드플레이트)
         두 공 위로 얇게만 떠서 실루엣을 가리지 않는다 · 가운데 스완넥 핀 하나로 지지 */
    const WY = 1.45, WZ = 0.80;
    add('paint', rbox(0.22, 0.05, 0.22, 0.024, 0.014), M(-0.11, WY, WZ, 0.22, 0, 0));
    add('orange', rbox(0.22, 0.05, 0.22, 0.024, 0.014), M(0.11, WY, WZ, 0.22, 0, 0));
    add('paint2', rbox(0.04, 0.13, 0.24, 0.016, 0.01), M(-0.235, WY - 0.005, WZ, 0.22, 0, 0));
    add('gold', rbox(0.04, 0.13, 0.24, 0.016, 0.01), M(0.235, WY - 0.005, WZ, 0.22, 0, 0));
    add('dark', rbox(0.04, 0.46, 0.11, 0.018, 0.01), M(0, 1.215, 0.665, 0.68, 0, 0));

    /* ⑥ 코일 스프링 4개 — 포드 옆에서 커진 각 공의 인쪽 왕관 위로 아치처럼 넘어가 얹히는 통통 서스펜션
         (공이 커져 직선 스트럿은 공 속에 묻히므로 베지어 아치로 공 표면을 감아 넘어간다) */
    const springRingGeo = new T.TorusGeometry(0.067, 0.017, 6, 16); springRingGeo.rotateX(Math.PI / 2);
    const springFootGeo = new T.SphereGeometry(0.056, 14, 10);
    for (let sd = -1; sd <= 1; sd += 2) {
      for (let zi = 0; zi < 2; zi++) {
        const zs = zi === 0 ? -1 : 1;
        const P0 = new V3(sd * 0.225, 1.070, zs * 0.28);
        const P1 = new V3(sd * 0.44, 1.375, zs * 0.29);
        const d2 = new V3(sd * 0.10, 0.94, zs * 0.32).normalize();
        const P2 = new V3(sd * BX + d2.x * R, R + d2.y * R, d2.z * R);
        const bez = function (t) {
          const u = 1 - t;
          return new V3(
            u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x,
            u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y,
            u * u * P0.z + 2 * u * t * P1.z + t * t * P2.z);
        };
        const NSEG = 8, pts = [];
        for (let i = 0; i <= NSEG; i++) pts.push(bez(i / NSEG));
        for (let i = 0; i < NSEG; i++) {
          const seg = rodBetween(pts[i], pts[i + 1], 0.021, 0.021);
          add('chrome', seg.geo, seg.m);
        }
        for (let i = 1; i <= 3; i++) {
          const t = i / 4, u = 1 - t;
          const p = bez(t);
          const tan = new V3(
            2 * u * (P1.x - P0.x) + 2 * t * (P2.x - P1.x),
            2 * u * (P1.y - P0.y) + 2 * t * (P2.y - P1.y),
            2 * u * (P1.z - P0.z) + 2 * t * (P2.z - P1.z)).normalize();
          const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), tan);
          add('gold', springRingGeo, new T.Matrix4().compose(p, q, new V3(1, 1, 1)));
        }
        // 공에 닿는 스프링 풋 (작은 크롬 캡)
        add('chrome', springFootGeo, M(P2.x, P2.y, P2.z));
      }
    }

    /* ⑦ 두 공을 꿰는 차축 + 바깥쪽 금색 허브 캡 */
    const axle = new T.CylinderGeometry(0.07, 0.07, (BX + R + 0.05) * 2, 12);
    axle.rotateZ(Math.PI / 2);
    add('chrome', axle, M(0, R, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      const cap = new T.CylinderGeometry(0.14, 0.14, 0.05, 18);
      cap.rotateZ(Math.PI / 2);
      add('gold', cap, M(sd * (BX + R + 0.04), R, 0));
      add('dark', new T.TorusGeometry(0.141, 0.022, 6, 18), M(sd * (BX + R + 0.025), R, 0, 0, Math.PI / 2, 0));
    }

    /* ⑧ 등받이 쿠션 — 왼쪽 흰(⚽) / 오른쪽 주황(🏀) · 두 공 안쪽을 가리지 않게 가운데로 모아 슬림하게 */
    add('paint', rbox(0.105, 0.20, 0.06, 0.04, 0.025), M(-0.054, 1.225, 0.392, 0.22, 0, 0));
    add('orange', rbox(0.105, 0.20, 0.06, 0.04, 0.025), M(0.054, 1.225, 0.392, 0.22, 0, 0));

    /* ⑨ 위에 올라탄 드라이버 (반반 헬멧) */
    const drv = makeDriverRig(opts, mat);
    drv.group.scale.setScalar(cfg.driverS);
    drv.group.position.set(0, cfg.seatY - 0.61 * cfg.driverS, -0.02);
    car.add(drv.group);

    /* ⑩ 병합 메시 */
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail';
      m.receiveShadow = true;
      car.add(m);
    });

    /* ⑪ 접지 그림자 */
    const blob = new T.Mesh(new T.PlaneGeometry(4.0, 4.1), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.055, 0.05);
    blob.renderOrder = 2;
    root.add(blob);

    return {
      group: root, car: car, wheels: [], helmetPivot: drv.helmetPivot,
      mats: mat, wheelRadius: { front: R, rear: R },
      rollers: [{ mesh: ballS, R: R }, { mesh: ballB, R: R }],
      anim: { bounce: cfg.bounce, bounceHz: cfg.bounceHz, leanMul: cfg.leanMul, leanMax: 1.0, yawMul: cfg.yawMul },
      flameAt: { x: 0, y: EX_Y - 0.36, z: EX_Z + EX_L + 0.005, sx: 0.36 },
      visible: true,
    };
  }

  /* 🏍️ 레이싱 오토바이: 2륜 스포츠 바이크 + 전방으로 숙인 라이더 */
  function buildBikeRider(opts, mat) {
    const g = new T.Group();
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };
    add('suit', rbox(0.40, 0.28, 0.36, 0.12, 0.06), M(0, 0.95, 0.36, -0.38, 0, 0));
    add('suit', rbox(0.44, 0.60, 0.28, 0.13, 0.065), M(0, 1.11, 0.13, -0.74, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      const sh = new V3(sd * 0.215, 1.30, -0.04);
      const el = new V3(sd * 0.27, 1.10, -0.28);
      const hand = new V3(sd * 0.30, 1.00, -0.49);
      let L = limbBetween(sh, el, 0.078); add('suit', L.geo, L.m);
      L = limbBetween(el, hand, 0.066); add('suit', L.geo, L.m);
      const glove = new T.SphereGeometry(0.085, 10, 8);
      add('white', glove, M(hand.x, hand.y, hand.z, 0, 0, 0, 1, 0.9, 1.05));
      const hip = new V3(sd * 0.16, 0.92, 0.34);
      const knee = new V3(sd * 0.255, 0.72, 0.02);
      const foot = new V3(sd * 0.255, 0.44, 0.22);
      L = limbBetween(hip, knee, 0.098); add('suit', L.geo, L.m);
      L = limbBetween(knee, foot, 0.08); add('suit', L.geo, L.m);
      add('dark', rbox(0.13, 0.11, 0.30, 0.05, 0.03), M(sd * 0.255, 0.42, 0.235, 0.18, 0, 0));
    }
    const neck = new T.CylinderGeometry(0.09, 0.10, 0.14, 10);
    add('dark', neck, M(0, 1.37, -0.03, -0.4, 0, 0));
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'white';
      m.receiveShadow = true;
      g.add(m);
    });
    const hr = helmetRig(opts, mat);
    hr.pivot.position.set(0, 1.50, -0.14);
    hr.pivot.rotation.x = 0.30;
    g.add(hr.pivot);
    return { group: g, helmetPivot: hr.pivot };
  }

  function buildBikeKart(opts) {
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0xe2202a : opts.body, metalness: 0.34, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.15 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0x22d3e8 : opts.accent, metalness: 0.3, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0xd8262e : opts.suit, roughness: 0.5, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      glass: new T.MeshPhysicalMaterial({ color: 0x0c1a30, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.62, envMapIntensity: 1.4 }),
      rim: new T.MeshStandardMaterial({ color: 0x30343f, metalness: 0.9, roughness: 0.28 }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0x22d3e8, roughness: 0.45 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    // ① 앞·뒤 2륜 두꺼운 타이어
    const wheels = [];
    const wdefs = [
      { x: 0, z: -0.88, R: 0.33, W: 0.17, front: true },
      { x: 0, z: 0.72, R: 0.40, W: 0.30, front: false },
    ];
    wdefs.forEach(function (d) {
      const wg = wheelGeos(d.R, d.W, d.R / 0.31);
      const pivot = new T.Group(); pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber); tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.rim);
      holder.add(tireM, rimM); pivot.add(holder); root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });

    // ② 엔진·프레임·스윙암
    add('dark', rbox(0.40, 0.36, 0.66, 0.10, 0.05), M(0, 0.52, 0.02));
    add('paint', rbox(0.36, 0.24, 0.80, 0.10, 0.05), M(0, 0.40, -0.10));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('dark', rbox(0.075, 0.11, 0.72, 0.03, 0.02), M(sd * 0.155, 0.43, 0.36, -0.10, 0, 0));
    }
    const shock = rodBetween(new V3(0, 0.50, 0.10), new V3(0, 0.62, 0.40), 0.045, 0.045);
    add('paint2', shock.geo, shock.m);

    // ③ 프론트 포크 + 펜더
    for (let sd = -1; sd <= 1; sd += 2) {
      const f = rodBetween(new V3(sd * 0.105, 0.33, -0.88), new V3(sd * 0.10, 0.86, -0.62), 0.042, 0.036);
      add('chrome', f.geo, f.m);
    }
    add('dark', rbox(0.27, 0.06, 0.10, 0.03, 0.02), M(0, 0.60, -0.785, 0.46, 0, 0));
    add('dark', rbox(0.27, 0.06, 0.10, 0.03, 0.02), M(0, 0.86, -0.62, 0.46, 0, 0));
    const fenderG = new T.TorusGeometry(0.365, 0.055, 6, 16, Math.PI * 0.72);
    fenderG.rotateY(Math.PI / 2); fenderG.rotateX(0.10);
    add('paint', fenderG, M(0, 0.33, -0.88));

    // ④ 페어링 카울 · 윈드스크린 · 헤드라이트
    add('paint', new T.SphereGeometry(0.30, 22, 16), M(0, 0.78, -0.50, 0, 0, 0, 1.04, 0.92, 1.85));
    add('paint2', new T.SphereGeometry(0.15, 16, 12), M(0, 0.72, -1.00, 0, 0, 0, 0.95, 0.62, 1.35));
    add('glass', new T.SphereGeometry(0.20, 16, 12), M(0, 0.99, -0.60, -0.35, 0, 0, 0.80, 0.52, 0.95));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('white', new T.SphereGeometry(0.075, 12, 10), M(sd * 0.15, 0.80, -0.955, 0, 0, 0, 1.0, 0.7, 0.55));
      add('paint', rbox(0.125, 0.34, 0.84, 0.10, 0.05), M(sd * 0.26, 0.59, -0.26, 0, sd * -0.07, sd * 0.07));
      add('paint2', rbox(0.13, 0.10, 0.68, 0.04, 0.02), M(sd * 0.268, 0.44, -0.24, 0, sd * -0.07, sd * 0.07));
    }

    // ⑤ 연료 탱크 · 시트 · 테일 카울 · 리어 LED
    add('paint', new T.SphereGeometry(0.26, 20, 14), M(0, 0.90, 0.10, 0, 0, 0, 1.0, 0.74, 1.55));
    add('dark', rbox(0.30, 0.12, 0.58, 0.06, 0.03), M(0, 0.865, 0.46, -0.10, 0, 0));
    add('paint', rbox(0.33, 0.26, 0.66, 0.10, 0.05), M(0, 0.95, 0.64, -0.20, 0, 0));
    const tailTip = new T.ConeGeometry(0.13, 0.34, 12);
    tailTip.rotateX(Math.PI / 2 - 0.35);
    add('paint', tailTip, M(0, 1.05, 0.97));
    add('tail', rbox(0.22, 0.06, 0.05, 0.025, 0.015), M(0, 0.985, 0.975, -0.20, 0, 0));

    // ⑥ 듀얼 배기 (뒤꼬리 아래로 삐죽 — 뒤에서/옆에서 실오 같이 보인다)
    const exA = 0.25 * Math.sin(0.42), exB = 0.25 * Math.cos(0.42);
    for (let sd = -1; sd <= 1; sd += 2) {
      const ex = new T.CylinderGeometry(0.072, 0.060, 0.50, 12);
      ex.rotateX(Math.PI / 2);
      add('chrome', ex, M(sd * 0.235, 0.63, 0.80, -0.42, 0, 0));
      add('chrome', new T.TorusGeometry(0.066, 0.022, 6, 14), M(sd * 0.235, 0.63 + exA, 0.80 + exB, -0.42, 0, 0));
      add('dark', new T.CircleGeometry(0.054, 12), M(sd * 0.235, 0.63 + exA * 1.02, 0.80 + exB * 1.02, -0.42, 0, 0));
    }

    // ⑦ 핸들바 · 그립 · 미러
    const bar = new T.CylinderGeometry(0.026, 0.026, 0.60, 10); bar.rotateZ(Math.PI / 2);
    add('dark', bar, M(0, 0.985, -0.50));
    for (let sd = -1; sd <= 1; sd += 2) {
      const grip = new T.CylinderGeometry(0.042, 0.042, 0.13, 10); grip.rotateZ(Math.PI / 2);
      add('rubber', grip, M(sd * 0.295, 0.985, -0.50));
      const stalk = rodBetween(new V3(sd * 0.255, 0.995, -0.560), new V3(sd * 0.325, 1.075, -0.660), 0.016, 0.016);
      add('dark', stalk.geo, stalk.m);
      add('paint2', new T.SphereGeometry(0.055, 10, 8), M(sd * 0.335, 1.090, -0.675, 0, sd * -0.28, 0, 1.15, 0.72, 0.62));
    }

    // ⑧ 바이크 번호 라운델 (테일 옆)
    const rt = TX.roundel(opts.number || '46', '#ffffff', '#16245c', '#ffffff');
    const rMat = new T.MeshStandardMaterial({ map: rt, roughness: 0.4 });
    for (let sd = -1; sd <= 1; sd += 2) {
      const rMesh = new T.Mesh(new T.CircleGeometry(0.10, 16), rMat);
      rMesh.position.set(sd * 0.172, 0.975, 0.62);
      rMesh.rotation.y = sd * Math.PI / 2;
      car.add(rMesh);
    }

    // ⑨ 라이더
    const rider = buildBikeRider(opts, mat);
    car.add(rider.group);

    // ⑩ 병합 메시
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail' && m.userData.bagKey !== 'glass';
      m.receiveShadow = true;
      car.add(m);
    });

    // ⑪ 접지 그림자
    const blob = new T.Mesh(new T.PlaneGeometry(1.5, 3.2), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.055, 0.0);
    blob.renderOrder = 2;
    root.add(blob);

    return {
      group: root, car: car, wheels: wheels, helmetPivot: rider.helmetPivot,
      mats: mat, wheelRadius: { front: 0.33, rear: 0.40 },
      rollers: null,
      anim: { bounce: 0.006, bounceHz: 16, leanMul: 1.75, leanMax: 0.98, yawMul: 1.3 },
      flameAt: { x: 0, y: 0.63 + 0.25 * Math.sin(0.42) - 0.36, z: 0.80 + 0.25 * Math.cos(0.42) + 0.01, sx: 0.78 },
      visible: true,
    };
  }

  /* ============================================================
     신규 탈것 3종 (2027-01-01g)
       style 'dino' 🦖 공룡 카트 · 'police' 🚓 경찰차 카트 · 'fire' 🚒 소방차 카트
     기존 카트와 같은 인터페이스 반환 + tailPivot(꼬리 흔들림) · blink(경광등 교대 점멸) · flameAt
  ============================================================ */
  function buildDinoKart(opts) {
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0x36bb4a : opts.body, metalness: 0.16, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 0.95 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0xffc42e : opts.accent, metalness: 0.14, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.16, envMapIntensity: 0.9 }),
      cream: new T.MeshStandardMaterial({ color: 0xffe9a6, roughness: 0.55, metalness: 0.02 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0x1f7a3a : opts.suit, roughness: 0.62, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      mouth: new T.MeshStandardMaterial({ color: 0x6b1f24, roughness: 0.72 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0xffd23f, roughness: 0.45 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    // ① 큼직한 오프로드 바퀴 4개 (앞 0.40 · 뒤 0.50)
    const wheels = [];
    const wdefs = [
      { x: -0.72, z: -0.84, R: 0.40, W: 0.30, front: true },
      { x: 0.72, z: -0.84, R: 0.40, W: 0.30, front: true },
      { x: -0.80, z: 0.72, R: 0.50, W: 0.42, front: false },
      { x: 0.80, z: 0.72, R: 0.50, W: 0.42, front: false },
    ];
    wdefs.forEach(function (d) {
      const wg = wheelGeos(d.R, d.W, d.R / 0.31);
      const pivot = new T.Group(); pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber); tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.chrome);
      holder.add(tireM, rimM); pivot.add(holder); root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });
    [-0.84, 0.72].forEach(function (z) {
      const rod = new T.CylinderGeometry(0.05, 0.05, z < 0 ? 1.44 : 1.60, 10);
      rod.rotateZ(Math.PI / 2);
      add('dark', rod, M(0, z < 0 ? 0.40 : 0.50, z));
    });

    // ② 섀시 · 크림빛 배 · 초록 공룡 몸통
    add('dark', rbox(1.05, 0.16, 1.94, 0.07, 0.04), M(0, 0.32, 0.0));
    add('cream', rbox(0.86, 0.14, 1.60, 0.07, 0.04), M(0, 0.42, -0.02));
    add('paint', rbox(1.12, 0.46, 1.82, 0.20, 0.10), M(0, 0.66, 0.02));
    add('paint', rbox(0.92, 0.38, 0.80, 0.18, 0.09), M(0, 0.70, -0.86, 0.06, 0, 0));
    add('paint', rbox(1.12, 0.40, 0.56, 0.16, 0.08), M(0, 0.72, 0.80));

    // ③ 공룡 얼굴 — 앞 범퍼 이빨(위·아래 엇갈림) + 후드 위 큰 눈 + 콧구멍
    add('mouth', rbox(0.84, 0.15, 0.12, 0.05, 0.03), M(0, 0.455, -1.235));
    for (let i = -2; i <= 2; i++) {
      const tooth = new T.ConeGeometry(0.075, 0.18, 6);
      tooth.rotateX(Math.PI);
      add('white', tooth, M(i * 0.165, 0.445, -1.30));
    }
    for (let i = -1; i <= 1; i++) {
      const tooth = new T.ConeGeometry(0.062, 0.135, 6);
      add('white', tooth, M(i * 0.165 + 0.082, 0.465, -1.30));
    }
    for (let sd = -1; sd <= 1; sd += 2) {
      add('white', new T.SphereGeometry(0.125, 14, 12), M(sd * 0.32, 0.905, -1.02, 0, 0, 0, 1.0, 1.12, 0.92));
      add('dark', new T.SphereGeometry(0.060, 10, 8), M(sd * 0.34, 0.918, -1.128));
      add('dark', new T.SphereGeometry(0.030, 8, 6), M(sd * 0.085, 0.868, -1.243, 0, 0, 0, 1, 0.7, 1));
    }

    // ④ 등줄기 뾰족 뿔 (후드 → 뒤쪽 데크)
    const spikeGeo = new T.ConeGeometry(0.13, 0.26, 6);
    const spikeDefs = [
      [-1.13, 0.845, 0.62], [-0.95, 0.89, 0.82], [-0.77, 0.90, 0.90], [-0.59, 0.895, 0.80],
      [0.65, 0.92, 0.95], [0.81, 0.925, 1.05], [0.96, 0.915, 0.90],
    ];
    spikeDefs.forEach(function (d) {
      add('paint2', spikeGeo, M(0, d[1] + 0.13 * d[2], d[0], 0.10, 0, 0, d[2], d[2], d[2]));
    });

    // ⑤ 흔들흔들 3D 꼬리 (tailPivot) — 뒤로 길게 뻗어 위로 살짝 들린 뾰족 꼬리
    const tailPivot = new T.Group();
    tailPivot.position.set(0, 0.78, 0.94);
    const tailBag = new U.PartBag();
    const tadd = function (key, geo, matrix) { tailBag.add(key, geo, matrix); };
    const tSeg1 = new T.CylinderGeometry(0.115, 0.27, 0.62, 14); tSeg1.rotateX(Math.PI / 2);
    tadd('paint', tSeg1, M(0, 0, 0.31));
    const tSeg2 = new T.CylinderGeometry(0.035, 0.115, 0.56, 12); tSeg2.rotateX(Math.PI / 2);
    tadd('paint', tSeg2, M(0, 0.035, 0.86, -0.10, 0, 0));
    tadd('paint', new T.SphereGeometry(0.075, 12, 10), M(0, 0.085, 1.145));
    const tSpike = new T.ConeGeometry(0.085, 0.18, 6);
    [[0.34, 0.215, 1.0, 0.14], [0.62, 0.155, 0.95, 0.10], [0.88, 0.135, 0.85, 0.05], [1.08, 0.135, 0.7, 0.0]].forEach(function (d) {
      tadd('paint2', tSpike, M(0, d[1] + 0.09 * d[2], d[0], d[3], 0, 0, d[2], d[2], d[2]));
    });
    tailBag.build(mat, {}).forEach(function (m) { m.castShadow = true; m.receiveShadow = true; tailPivot.add(m); });
    car.add(tailPivot);

    // ⑥ 듀얼 배기 (꼬리 양옆에서 삐죽) + 테일램프
    const pipeGeo = new T.CylinderGeometry(0.085, 0.095, 0.52, 12); pipeGeo.rotateX(Math.PI / 2);
    const tipGeo = new T.TorusGeometry(0.078, 0.024, 6, 14);
    const holeGeo = new T.CircleGeometry(0.066, 12);
    for (let sd = -1; sd <= 1; sd += 2) {
      add('chrome', pipeGeo, M(sd * 0.33, 0.48, 1.15));
      add('chrome', tipGeo, M(sd * 0.33, 0.48, 1.415));
      add('tail', holeGeo, M(sd * 0.33, 0.48, 1.418));
      add('tail', rbox(0.22, 0.07, 0.05, 0.025, 0.018), M(sd * 0.47, 0.72, 1.06));
    }

    // ⑦ 드라이버 (공룡 초록 헬멧)
    const drv = makeDriverRig(opts, mat);
    car.add(drv.group);

    // ⑧ 병합 메시
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail';
      m.receiveShadow = true;
      car.add(m);
    });

    // ⑨ 접지 그림자
    const blob = new T.Mesh(new T.PlaneGeometry(2.8, 3.8), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.07, 0.06);
    blob.renderOrder = 2;
    root.add(blob);

    return {
      group: root, car: car, wheels: wheels, helmetPivot: drv.helmetPivot,
      mats: mat, wheelRadius: { front: 0.40, rear: 0.50 },
      rollers: null,
      anim: { bounce: 0.022, bounceHz: 10.5, leanMul: 1.04, leanMax: 0.9, yawMul: 1.0 },
      tailPivot: tailPivot, tailTilt: -0.16,
      flameAt: { x: 0, y: 0.48 - 0.36, z: 1.44, sx: 0.95 },
      visible: true,
    };
  }

  function buildPoliceKart(opts) {
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const redLight = new T.MeshBasicMaterial({ color: 0xff3322, toneMapped: false });
    const blueLight = new T.MeshBasicMaterial({ color: 0x2f7bff, toneMapped: false });
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0xf4f7ff : opts.body, metalness: 0.26, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0x1c3f9e : opts.accent, metalness: 0.3, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.05 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0x16295e : opts.suit, roughness: 0.55, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      glass: new T.MeshPhysicalMaterial({ color: 0x0c1a30, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.5, envMapIntensity: 1.4 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0x4d9bff, roughness: 0.45 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    // ① 스포츠 타이어 4개
    const wheels = [];
    const wdefs = [
      { x: -0.68, z: -0.86, R: 0.31, W: 0.26, front: true },
      { x: 0.68, z: -0.86, R: 0.31, W: 0.26, front: true },
      { x: -0.75, z: 0.74, R: 0.39, W: 0.36, front: false },
      { x: 0.75, z: 0.74, R: 0.39, W: 0.36, front: false },
    ];
    wdefs.forEach(function (d) {
      const wg = wheelGeos(d.R, d.W, d.R / 0.31);
      const pivot = new T.Group(); pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber); tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.chrome);
      holder.add(tireM, rimM); pivot.add(holder); root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });

    // ② 섀시 + 흰색 보디 + 앞 노즈 + 파란 후드 줄무늬
    add('dark', rbox(1.06, 0.14, 2.04, 0.07, 0.04), M(0, 0.20, 0.0));
    add('paint', rbox(1.14, 0.36, 2.06, 0.16, 0.08), M(0, 0.47, 0.0));
    add('paint', rbox(0.94, 0.26, 0.74, 0.13, 0.065), M(0, 0.46, -0.90, 0.07, 0, 0));
    add('paint2', rbox(0.34, 0.035, 0.84, 0.02, 0.015), M(0, 0.602, -0.80, 0.07, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('paint2', rbox(0.045, 0.24, 0.88, 0.03, 0.02), M(sd * 0.578, 0.47, 0.04));
      add('white', rbox(0.05, 0.055, 0.88, 0.02, 0.012), M(sd * 0.582, 0.605, 0.04));
      add('dark', rbox(0.06, 0.11, 1.70, 0.03, 0.02), M(sd * 0.588, 0.275, 0.0));
    }

    // ③ 뒤 데크 + 리어 스포일러
    add('paint', rbox(1.06, 0.26, 0.72, 0.12, 0.06), M(0, 0.66, 0.82));
    add('paint2', rbox(0.30, 0.035, 0.70, 0.02, 0.015), M(0, 0.795, 0.82));
    add('paint2', rbox(1.08, 0.055, 0.30, 0.03, 0.016), M(0, 1.02, 0.95, 0.14, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('paint2', rbox(0.05, 0.20, 0.32, 0.02, 0.012), M(sd * 0.54, 0.995, 0.95, 0.14, 0, 0));
      add('dark', rbox(0.07, 0.42, 0.13, 0.035, 0.02), M(sd * 0.36, 0.80, 0.88, -0.25, 0, 0));
    }

    // ④ 범퍼 · 디퓨저 · 듀얼 배기 · 테일램프 · 번호판(112)
    add('dark', rbox(1.14, 0.10, 0.16, 0.04, 0.03), M(0, 0.27, -1.20));
    add('dark', rbox(1.04, 0.10, 0.14, 0.04, 0.025), M(0, 0.27, 1.06));
    add('chrome', rbox(0.86, 0.03, 0.03, 0.015, 0.01), M(0, 0.36, 1.125));
    const pipeGeo = new T.CylinderGeometry(0.082, 0.09, 0.50, 12); pipeGeo.rotateX(Math.PI / 2);
    const tipGeo = new T.TorusGeometry(0.074, 0.022, 6, 14);
    const holeGeo = new T.CircleGeometry(0.062, 12);
    for (let sd = -1; sd <= 1; sd += 2) {
      add('chrome', pipeGeo, M(sd * 0.30, 0.34, 1.06));
      add('chrome', tipGeo, M(sd * 0.30, 0.34, 1.315));
      add('tail', holeGeo, M(sd * 0.30, 0.34, 1.318));
      add('tail', rbox(0.28, 0.07, 0.05, 0.025, 0.018), M(sd * 0.34, 0.66, 1.185));
      add('white', new T.SphereGeometry(0.095, 12, 9), M(sd * 0.36, 0.50, -1.265, 0, 0, 0, 1.0, 0.72, 0.5));
    }
    const pTex = TX.roundel('112', '#1c3f9e', '#ffffff', '#1c3f9e');
    const pMat = new T.MeshStandardMaterial({ map: pTex, roughness: 0.45 });
    const rearPlate = new T.Mesh(new T.CircleGeometry(0.14, 20), pMat);
    rearPlate.position.set(0, 0.66, 1.188);
    car.add(rearPlate);
    const pTexSide = TX.roundel('P', '#ffd23f', '#ffd23f', '#1c3f9e');
    const pMatSide = new T.MeshStandardMaterial({ map: pTexSide, roughness: 0.45 });
    for (let sd = -1; sd <= 1; sd += 2) {
      const em = new T.Mesh(new T.CircleGeometry(0.105, 18), pMatSide);
      em.position.set(sd * 0.603, 0.475, -0.10);
      em.rotation.y = sd * Math.PI / 2;
      car.add(em);
    }

    // ⑤ 캐노피 지붕 + 기둥 + 창문 (앞 유리창 + 옆 유리창)
    add('paint', rbox(0.94, 0.075, 0.84, 0.05, 0.03), M(0, 1.735, 0.24));
    add('paint2', rbox(0.94, 0.022, 0.10, 0.01, 0.008), M(0, 1.78, -0.10));
    add('glass', rbox(0.82, 0.46, 0.04, 0.04, 0.025), M(0, 1.42, -0.31, 0.24, 0, 0));
    for (let sd = -1; sd <= 1; sd += 2) {
      const ap = rodBetween(new V3(sd * 0.44, 0.65, -0.74), new V3(sd * 0.42, 1.72, -0.13), 0.038, 0.034);
      add('paint2', ap.geo, ap.m);
      const bp = rodBetween(new V3(sd * 0.46, 0.66, 0.62), new V3(sd * 0.44, 1.72, 0.58), 0.040, 0.036);
      add('paint2', bp.geo, bp.m);
      add('glass', rbox(0.028, 0.34, 0.50, 0.03, 0.02), M(sd * 0.425, 1.42, 0.24));
    }

    // ⑥ 지붕 위 경광등 바 — 빨강(왼쪽) · 파랑(오른쪽)이 번갈아 점멸
    add('dark', rbox(0.84, 0.075, 0.20, 0.04, 0.025), M(0, 1.805, 0.14));
    add('dark', rbox(0.05, 0.13, 0.17, 0.02, 0.02), M(0, 1.87, 0.14));
    const rl = new T.Mesh(rbox(0.32, 0.12, 0.16, 0.045, 0.03), redLight);
    rl.position.set(-0.22, 1.87, 0.14);
    car.add(rl);
    const bl = new T.Mesh(rbox(0.32, 0.12, 0.16, 0.045, 0.03), blueLight);
    bl.position.set(0.22, 1.87, 0.14);
    car.add(bl);

    // ⑦ 드라이버 (네이비 경찰 헬멧)
    const drv = makeDriverRig(opts, mat);
    car.add(drv.group);

    // ⑧ 병합 메시
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail' && m.userData.bagKey !== 'glass';
      m.receiveShadow = true;
      car.add(m);
    });

    // ⑨ 접지 그림자
    const blob = new T.Mesh(new T.PlaneGeometry(2.7, 3.7), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.075, 0.05);
    blob.renderOrder = 2;
    root.add(blob);

    return {
      group: root, car: car, wheels: wheels, helmetPivot: drv.helmetPivot,
      mats: mat, wheelRadius: { front: 0.31, rear: 0.39 },
      rollers: null,
      anim: { bounce: 0.006, bounceHz: 15, leanMul: 1.05, leanMax: 1.0, yawMul: 1.05 },
      blink: [
        { mat: redLight, on: 0xff3322, off: 0x4a0d0a, ph: 0, hz: 5 },
        { mat: blueLight, on: 0x2f7bff, off: 0x0c1a4a, ph: 1, hz: 5 },
      ],
      flameAt: { x: 0, y: 0.34 - 0.36, z: 1.34, sx: 0.85 },
      visible: true,
    };
  }

  function buildFireKart(opts) {
    const night = !!opts.night;
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);
    const beaconA = new T.MeshBasicMaterial({ color: 0xff3322, toneMapped: false });
    const beaconB = new T.MeshBasicMaterial({ color: 0xff3322, toneMapped: false });
    const mat = {
      paint: new T.MeshPhysicalMaterial({ color: opts.body == null ? 0xe3211f : opts.body, metalness: 0.28, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }),
      paint2: new T.MeshPhysicalMaterial({ color: opts.accent == null ? 0xffc928 : opts.accent, metalness: 0.2, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.0 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: opts.suit == null ? 0x8a1a14 : opts.suit, roughness: 0.62, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      glass: new T.MeshPhysicalMaterial({ color: 0x0c1a30, metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.5, envMapIntensity: 1.4 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
      pad: new T.MeshStandardMaterial({ color: opts.padColor || 0xffd23f, roughness: 0.45 }),
    };
    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    // ① 타이어 4개 (소방 트럭답게 뒤가 더 큼)
    const wheels = [];
    const wdefs = [
      { x: -0.70, z: -0.86, R: 0.32, W: 0.28, front: true },
      { x: 0.70, z: -0.86, R: 0.32, W: 0.28, front: true },
      { x: -0.78, z: 0.74, R: 0.43, W: 0.40, front: false },
      { x: 0.78, z: 0.74, R: 0.43, W: 0.40, front: false },
    ];
    wdefs.forEach(function (d) {
      const wg = wheelGeos(d.R, d.W, d.R / 0.31);
      const pivot = new T.Group(); pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mat.rubber); tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mat.chrome);
      holder.add(tireM, rimM); pivot.add(holder); root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });
    [-0.86, 0.74].forEach(function (z) {
      const rod = new T.CylinderGeometry(0.05, 0.05, z < 0 ? 1.40 : 1.56, 10);
      rod.rotateZ(Math.PI / 2);
      add('dark', rod, M(0, z < 0 ? 0.32 : 0.43, z));
    });

    // ② 빨간 미니 소방 트럭 몸통 + 캡 + 보닛
    add('dark', rbox(1.08, 0.14, 2.04, 0.07, 0.04), M(0, 0.21, 0.0));
    add('paint', rbox(1.14, 0.52, 2.02, 0.13, 0.065), M(0, 0.64, 0.02));
    add('paint', rbox(1.00, 0.46, 0.54, 0.12, 0.06), M(0, 0.78, -0.72));
    add('paint', rbox(0.96, 0.24, 0.44, 0.10, 0.05), M(0, 0.62, -1.08, 0.10, 0, 0));
    // 앞 유리창
    add('glass', rbox(0.84, 0.62, 0.05, 0.05, 0.03), M(0, 1.30, -0.45, 0.26, 0, 0));

    // ③ 앞·뒤 범퍼 · 그릴 · 헤드램프 · 테일램프
    add('chrome', rbox(1.18, 0.16, 0.16, 0.06, 0.04), M(0, 0.40, -1.30));
    add('paint2', rbox(1.00, 0.09, 0.045, 0.03, 0.02), M(0, 0.40, -1.385));
    add('dark', rbox(0.58, 0.18, 0.05, 0.03, 0.02), M(0, 0.60, -1.275));
    add('chrome', rbox(0.52, 0.03, 0.03, 0.015, 0.01), M(0, 0.63, -1.295));
    add('chrome', rbox(0.52, 0.03, 0.03, 0.015, 0.01), M(0, 0.57, -1.295));
    add('chrome', rbox(1.18, 0.15, 0.15, 0.05, 0.035), M(0, 0.38, 1.06));
    add('paint2', rbox(1.00, 0.08, 0.045, 0.03, 0.02), M(0, 0.38, 1.142));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('white', new T.SphereGeometry(0.10, 12, 9), M(sd * 0.37, 0.66, -1.30, 0, 0, 0, 1.0, 0.8, 0.5));
      add('tail', rbox(0.20, 0.07, 0.05, 0.025, 0.018), M(sd * 0.43, 0.88, 1.04));
    }

    // ④ 노랑·흰 안전 줄무늬 (옆면 · 뒷면)
    for (let sd = -1; sd <= 1; sd += 2) {
      add('paint2', rbox(0.04, 0.13, 1.74, 0.02, 0.012), M(sd * 0.578, 0.60, 0.02));
      add('white', rbox(0.045, 0.075, 1.74, 0.02, 0.012), M(sd * 0.58, 0.775, 0.02));
      add('dark', rbox(0.06, 0.11, 1.70, 0.03, 0.02), M(sd * 0.59, 0.27, 0.0));
    }
    add('paint2', rbox(1.12, 0.13, 0.045, 0.02, 0.012), M(0, 0.60, 1.042));
    add('white', rbox(1.12, 0.075, 0.045, 0.02, 0.012), M(0, 0.775, 1.042));
    const pTex = TX.roundel('119', '#ffc928', '#ffc928', '#a81812');
    const plate = new T.Mesh(new T.CircleGeometry(0.13, 20), new T.MeshStandardMaterial({ map: pTex, roughness: 0.45 }));
    plate.position.set(0, 0.68, 1.05);
    car.add(plate);

    // ⑤ 캡 지붕 + 기둥 + 사이드 창
    add('paint', rbox(0.96, 0.08, 0.94, 0.05, 0.03), M(0, 1.735, 0.03));
    add('paint2', rbox(0.96, 0.022, 0.10, 0.01, 0.008), M(0, 1.78, -0.36));
    for (let sd = -1; sd <= 1; sd += 2) {
      const ap = rodBetween(new V3(sd * 0.47, 0.90, -0.74), new V3(sd * 0.43, 1.72, -0.40), 0.042, 0.036);
      add('paint2', ap.geo, ap.m);
      const bp = rodBetween(new V3(sd * 0.47, 0.88, 0.52), new V3(sd * 0.44, 1.72, 0.44), 0.040, 0.036);
      add('paint2', bp.geo, bp.m);
      add('glass', rbox(0.028, 0.40, 0.60, 0.03, 0.02), M(sd * 0.445, 1.36, 0.02));
    }

    // ⑥ 지붕 빨간 경광등 2개 — 좌우 번갈아 반짝반짝
    const domeGeo = new T.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    for (let sd = -1; sd <= 1; sd += 2) {
      add('dark', new T.CylinderGeometry(0.145, 0.155, 0.055, 14), M(sd * 0.25, 1.80, -0.26));
      const dome = new T.Mesh(domeGeo, sd < 0 ? beaconA : beaconB);
      dome.position.set(sd * 0.25, 1.805, -0.26);
      car.add(dome);
    }

    // ⑦ 지붕 위 미니 사다리 (은색 레일 + 발판) + 받침대
    const ladder = new T.Group();
    const lBag = new U.PartBag();
    for (let sd = -1; sd <= 1; sd += 2) {
      const rail = new T.CylinderGeometry(0.032, 0.032, 0.92, 10); rail.rotateX(Math.PI / 2);
      lBag.add('chrome', rail, M(sd * 0.20, 0, 0));
      lBag.add('paint2', new T.SphereGeometry(0.045, 10, 8), M(sd * 0.20, 0, 0.46));
      lBag.add('paint2', new T.SphereGeometry(0.045, 10, 8), M(sd * 0.20, 0, -0.46));
    }
    for (let i = 0; i < 7; i++) {
      const rung = new T.CylinderGeometry(0.024, 0.024, 0.40, 8); rung.rotateZ(Math.PI / 2);
      lBag.add('chrome', rung, M(0, 0, -0.39 + i * 0.13));
    }
    lBag.build(mat, {}).forEach(function (m) { m.castShadow = true; ladder.add(m); });
    ladder.position.set(0, 1.90, 0.82);
    ladder.rotation.x = -0.20;
    car.add(ladder);
    for (let sd = -1; sd <= 1; sd += 2) {
      add('dark', rbox(0.07, 0.07, 0.12, 0.03, 0.02), M(sd * 0.20, 1.795, 0.42));
      const strut = rodBetween(new V3(sd * 0.32, 0.90, 0.86), new V3(sd * 0.20, 1.915, 0.92), 0.030, 0.026);
      add('dark', strut.geo, strut.m);
    }

    // ⑧ 듀얼 배기
    const pipeGeo = new T.CylinderGeometry(0.085, 0.095, 0.50, 12); pipeGeo.rotateX(Math.PI / 2);
    const tipGeo = new T.TorusGeometry(0.078, 0.024, 6, 14);
    const holeGeo = new T.CircleGeometry(0.066, 12);
    for (let sd = -1; sd <= 1; sd += 2) {
      add('chrome', pipeGeo, M(sd * 0.30, 0.50, 1.10));
      add('chrome', tipGeo, M(sd * 0.30, 0.50, 1.355));
      add('tail', holeGeo, M(sd * 0.30, 0.50, 1.358));
    }

    // ⑨ 드라이버 (노란 소방 헬멧)
    const drv = makeDriverRig(opts, mat);
    car.add(drv.group);

    // ⑩ 병합 메시
    bag.build(mat, {}).forEach(function (m) {
      m.castShadow = !!m.userData.bagKey && m.userData.bagKey !== 'tail' && m.userData.bagKey !== 'glass';
      m.receiveShadow = true;
      car.add(m);
    });

    // ⑪ 접지 그림자
    const blob = new T.Mesh(new T.PlaneGeometry(2.7, 3.7), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.075, 0.05);
    blob.renderOrder = 2;
    root.add(blob);

    return {
      group: root, car: car, wheels: wheels, helmetPivot: drv.helmetPivot,
      mats: mat, wheelRadius: { front: 0.32, rear: 0.43 },
      rollers: null,
      anim: { bounce: 0.012, bounceHz: 11, leanMul: 1.0, leanMax: 0.85, yawMul: 1.0 },
      blink: [
        { mat: beaconA, on: 0xff3322, off: 0x4a0d0a, ph: 0, hz: 5 },
        { mat: beaconB, on: 0xff3322, off: 0x4a0d0a, ph: 1, hz: 5 },
      ],
      flameAt: { x: 0, y: 0.50 - 0.36, z: 1.38, sx: 0.95 },
      visible: true,
    };
  }

  /* ============================================================
     KART.build(opts)
     opts: { style, body, accent, suit, number, helmet:{...}, padColor, night }
     ============================================================ */
  KART._baseBuild = function (opts) {
    opts = opts || {};
    if (opts.style === 'moto_police' || opts.style === 'moto_neon' || opts.style === 'moto_scooter' || opts.style === 'moto_dirt') return KART.buildMoto2(opts, opts.style);
    if (opts.style === 'soccer' || opts.style === 'basket') return buildBallKart(opts, opts.style);
    if (opts.style === 'twinball') return buildTwinBallKart(opts);
    if (opts.style === 'bike') return buildBikeKart(opts);
    if (opts.style === 'dino') return buildDinoKart(opts);
    if (opts.style === 'police') return buildPoliceKart(opts);
    if (opts.style === 'fire') return buildFireKart(opts);
    const night = !!opts.night;
    const style = opts.style || 'wing';
    const root = new T.Group();
    const car = new T.Group();
    root.add(car);

    const bodyCol = opts.body == null ? 0xe5261e : opts.body;
    const accentCol = opts.accent == null ? 0xe9eaf1 : opts.accent;
    const suitCol = opts.suit == null ? 0x2a49cf : opts.suit;

    const mats = {
      paint: new T.MeshPhysicalMaterial({ color: bodyCol, metalness: 0.32, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.1 }),
      paint2: new T.MeshPhysicalMaterial({ color: accentCol, metalness: 0.18, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.0 }),
      dark: new T.MeshStandardMaterial({ color: 0x1c1f28, metalness: 0.6, roughness: 0.42 }),
      chrome: new T.MeshStandardMaterial({ color: 0xeef2f8, metalness: 1.0, roughness: 0.07, envMapIntensity: 1.5 }),
      rubber: new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0.0 }),
      suit: new T.MeshStandardMaterial({ color: suitCol, roughness: 0.62, metalness: 0.04 }),
      white: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.02 }),
      tail: new T.MeshBasicMaterial({ color: night ? 0xff4a30 : 0xff2a1c, toneMapped: false }),
    };

    const bag = new U.PartBag();
    const add = function (key, geo, matrix) { bag.add(key, geo, matrix); };

    /* ---------- 1. 섀시 바닥 ---------- */
    add('dark', rbox(1.06, 0.13, 2.02, 0.08, 0.04), M(0, 0.185, 0));

    /* ---------- 2. 카트 바디 ---------- */
    const bs = new T.Shape();
    bs.moveTo(0.90, 0.17);
    bs.splineThru([
      new V2(1.01, 0.21), new V2(1.04, 0.36), new V2(1.00, 0.50), new V2(0.90, 0.60),
      new V2(0.74, 0.665), new V2(0.58, 0.665), new V2(0.44, 0.60), new V2(0.30, 0.50),
      new V2(0.12, 0.445), new V2(-0.08, 0.445), new V2(-0.26, 0.50), new V2(-0.42, 0.555),
      new V2(-0.64, 0.53), new V2(-0.88, 0.42), new V2(-1.04, 0.33), new V2(-1.12, 0.24),
      new V2(-1.06, 0.155), new V2(-0.90, 0.118), new V2(-0.55, 0.112), new V2(0.0, 0.112),
      new V2(0.5, 0.118), new V2(0.82, 0.135),
    ]);
    const bodyGeo = new T.ExtrudeGeometry(bs, {
      depth: 0.80, steps: 1, bevelEnabled: true, bevelThickness: 0.085, bevelSize: 0.085, bevelSegments: 6, curveSegments: 16,
    });
    bodyGeo.translate(0, 0, -0.40);
    bodyGeo.rotateY(-Math.PI / 2);
    bodyGeo.computeVertexNormals();
    if (style === 'f1') add('paint', bodyGeo, M(0, 0, -0.06, 0, 0, 0, 0.94, 1, 1.08));
    else if (style === 'rocket') add('paint', bodyGeo, M(0, 0, 0.02, 0, 0, 0, 0.96, 1, 1.04));
    else if (style === 'buggy') add('paint', bodyGeo, M(0, 0, 0.05, 0, 0, 0, 1, 1, 0.9));
    else add('paint', bodyGeo, M(0, 0, 0));

    /* ---------- 3. 스트라이프 + 번호 라운델 ---------- */
    for (let sd = -1; sd <= 1; sd += 2) {
      add('paint2', plateZY(0.58, 0.03, 0.115, 0.03, 0.012), M(sd * 0.15, 0.705, 0.50, 0.115, 0, 0));
    }
    const roundelTex = TX.roundel(opts.number || '7', '#e5261e', '#ffffff', '#13235a');
    const roundel = new T.Mesh(new T.CircleGeometry(0.13, 20), new T.MeshStandardMaterial({ map: roundelTex, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
    roundel.position.set(0, 0.723, 0.52);
    roundel.rotation.set(-Math.PI / 2 + 0.115, 0, 0);
    car.add(roundel);

    /* ---------- 4. 범퍼·디퓨저·핀 ---------- */
    add('paint2', rbox(1.10, 0.155, 0.19, 0.07, 0.045), M(0, 0.375, 1.075));
    add('chrome', rbox(1.02, 0.035, 0.035, 0.017, 0.012), M(0, 0.445, 1.165));
    add('dark', plateZY(0.40, 0.05, 0.84, 0.02, 0.015), M(0, 0.175, 1.02, -0.24, 0, 0));
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      add('dark', plateZY(0.34, 0.13, 0.03, 0.015, 0.008), M(k * 0.17, 0.155, 1.03, -0.24, 0, 0));
    }

    /* ---------- 5. 머플러 ---------- */
    if (style === 'rocket') {
      for (let sd = -1; sd <= 1; sd += 2) {
        const pg = new T.CylinderGeometry(0.13, 0.15, 0.78, 16);
        pg.rotateX(Math.PI / 2);
        add('chrome', pg, M(sd * 0.36, 0.27, 1.12, 0, sd * 0.10, 0));
        const tip = new T.TorusGeometry(0.12, 0.03, 8, 18);
        add('chrome', tip, M(sd * 0.40, 0.27, 1.50, 0, sd * 0.10, 0));
        const hole = new T.CircleGeometry(0.105, 16);
        add('tail', hole, M(sd * 0.40, 0.27, 1.512, 0, sd * 0.10, 0));
      }
      // 꼬리 날개 핀 3장
      for (let k = -1; k <= 1; k++) {
        const fin = plateZY(0.62, 0.46, 0.05, 0.10, 0.02);
        add(k === 0 ? 'paint2' : 'paint', fin, M(k * 0.36, 0.86, 0.90, -0.22, 0, 0));
      }
      // 앞코 콘
      const nose = new T.ConeGeometry(0.16, 0.52, 14);
      nose.rotateX(-Math.PI / 2);
      add('paint2', nose, M(0, 0.40, -1.30, 0.06, 0, 0));
    } else {
      const pipeGeo = new T.CylinderGeometry(0.092, 0.104, 0.60, 14);
      pipeGeo.rotateX(Math.PI / 2);
      const tipGeo = new T.TorusGeometry(0.080, 0.026, 6, 16);
      const holeGeo = new T.CircleGeometry(0.070, 14);
      for (let sd = -1; sd <= 1; sd += 2) {
        const py = 0.255, px = sd * 0.365, pz = 1.055, ry = sd * 0.11;
        add('chrome', pipeGeo, M(px, py, pz, 0, ry, 0));
        add('chrome', tipGeo, M(px + Math.sin(ry) * 0.30, py, pz + Math.cos(ry) * 0.30, 0, ry, 0));
        add('tail', holeGeo, M(px + Math.sin(ry) * 0.303, py, pz + Math.cos(ry) * 0.303, 0, ry, 0));
      }
    }

    /* ---------- 6. LED 테일램프 ---------- */
    for (let sd = -1; sd <= 1; sd += 2) {
      add('dark', rbox(0.40, 0.135, 0.07, 0.06, 0.03), M(sd * 0.30, 0.535, 1.045, 0.10, 0, 0));
      add('tail', rbox(0.33, 0.082, 0.07, 0.040, 0.028), M(sd * 0.30, 0.535, 1.07, 0.10, 0, 0));
    }

    /* ---------- 7. 리어 액슬 ---------- */
    const axleGeo = new T.CylinderGeometry(0.05, 0.05, 1.30, 10);
    axleGeo.rotateZ(Math.PI / 2);
    add('dark', axleGeo, M(0, 0.37, 0.72));
    for (let sd = -1; sd <= 1; sd += 2) {
      add('dark', rbox(0.07, 0.06, 0.46, 0.03, 0.02), M(sd * 0.36, 0.30, 0.62, -0.18, 0, 0));
    }

    /* ---------- 8. 스포일러 / 스타일별 파츠 ---------- */
    function addWing(cfg) {
      const wq = new T.Quaternion().setFromEuler(new T.Euler(0.10 + (cfg.tilt || 0), 0, 0, 'YXZ'));
      const wingMat = new T.Matrix4().compose(new V3(0, cfg.y, cfg.z), wq, new V3(cfg.s || 1, cfg.s || 1, cfg.s || 1));
      const ws = new T.Shape();
      ws.moveTo(-0.21, 0.005);
      ws.splineThru([
        new V2(-0.195, 0.04), new V2(-0.09, 0.062), new V2(0.05, 0.06), new V2(0.17, 0.05),
        new V2(0.225, 0.036), new V2(0.225, 0.012), new V2(0.14, -0.012), new V2(-0.01, -0.03),
        new V2(-0.13, -0.028), new V2(-0.20, -0.012),
      ]);
      const wingGeo = new T.ExtrudeGeometry(ws, { depth: 1.14, steps: 1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 5, curveSegments: 14 });
      wingGeo.translate(0, 0, -0.57);
      wingGeo.rotateY(-Math.PI / 2);
      wingGeo.computeVertexNormals();
      add('paint2', wingGeo, wingMat.clone().multiply(M(0, 0, 0, -0.15, 0, 0)));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('paint', plateZY(0.50, 0.27, 0.055, 0.11, 0.02), wingMat.clone().multiply(M(sd * 0.655, 0, 0.02)));
        add('dark', rbox(0.075, 0.50, 0.15, 0.04, 0.025), wingMat.clone().multiply(M(sd * 0.42, -0.26, -0.10, -0.42, 0, 0)));
      }
    }
    if (style === 'wing' || style === 'gt') {
      addWing({ y: style === 'gt' ? 1.20 : 1.15, z: 0.86, s: style === 'gt' ? 1.06 : 1.0, tilt: style === 'gt' ? -0.04 : 0 });
    } else if (style === 'coupe') {
      addWing({ y: 1.08, z: 0.88, s: 0.86 });
      // 옆 사이드 스커트 + 앞 둥근 헤드램프
      for (let sd = -1; sd <= 1; sd += 2) {
        add('paint2', rbox(0.10, 0.13, 1.30, 0.05, 0.03), M(sd * 0.62, 0.24, -0.05));
        const hl = new T.SphereGeometry(0.11, 12, 9);
        add('white', hl, M(sd * 0.44, 0.47, -1.02, 0, 0, 0, 1, 0.85, 0.7));
      }
      // 지붕 캐노피 (운전석 위 아치)
      const arch = new T.TorusGeometry(0.42, 0.05, 6, 14, Math.PI);
      arch.rotateY(Math.PI / 2);
      add('paint', arch, M(0, 1.30, 0.30, 0, 0, 0, 1.0, 0.78, 1.0));
    } else if (style === 'buggy') {
      // 롤 케이지
      for (let sd = -1; sd <= 1; sd += 2) {
        const post = new T.CylinderGeometry(0.05, 0.05, 0.98, 10);
        add('chrome', post, M(sd * 0.46, 1.05, 0.56, -0.16, 0, 0));
        // 전방 램프 바
        const hl = new T.SphereGeometry(0.10, 10, 8);
        add('white', hl, M(sd * 0.40, 0.50, -0.98));
      }
      const bar = new T.CylinderGeometry(0.055, 0.055, 1.02, 10);
      bar.rotateZ(Math.PI / 2);
      add('chrome', bar, M(0, 1.51, 0.64));
      const bar2 = new T.CylinderGeometry(0.045, 0.045, 1.0, 8);
      bar2.rotateZ(Math.PI / 2);
      add('chrome', bar2, M(0, 1.10, 0.44));
      // 앞 범퍼 바
      const fb = new T.CylinderGeometry(0.05, 0.05, 1.18, 8);
      fb.rotateZ(Math.PI / 2);
      add('dark', fb, M(0, 0.30, -1.12));
    } else if (style === 'f1') {
      // 앞 윙 (넓은 플레이트 + 엔드플레이트)
      add('paint2', rbox(1.86, 0.055, 0.44, 0.03, 0.02), M(0, 0.155, -1.20, 0.06, 0, 0));
      for (let sd = -1; sd <= 1; sd += 2) {
        add('paint', rbox(0.06, 0.24, 0.46, 0.03, 0.02), M(sd * 0.93, 0.20, -1.20, 0.06, 0, 0));
        // 사이드 포드
        add('paint2', rbox(0.24, 0.24, 1.10, 0.10, 0.05), M(sd * 0.56, 0.36, 0.10));
      }
      // 리어 윙 2단
      addWing({ y: 1.30, z: 0.94, s: 1.08, tilt: -0.08 });
      const wingTop = rbox(1.10, 0.05, 0.28, 0.04, 0.02);
      add('paint2', wingTop, M(0, 1.48, 1.02, 0.22, 0, 0));
      // Halo 링
      const halo = new T.TorusGeometry(0.26, 0.035, 6, 16);
      halo.rotateX(Math.PI / 2);
      add('dark', halo, M(0, 1.26, 0.18, 0.06, 0, 0));
      const hPost = new T.CylinderGeometry(0.035, 0.035, 0.30, 8);
      add('dark', hPost, M(0, 1.10, -0.12, 0.5, 0, 0));
    }

    /* ---------- 9. 드라이버 ---------- */
    add('dark', plateZY(0.16, 0.56, 0.64, 0.09, 0.045), M(0, 0.90, 0.56, 0.20, 0, 0));
    add('suit', rbox(0.48, 0.58, 0.34, 0.15, 0.075), M(0, 0.90, 0.335, -0.20, 0, 0));
    const collar = new T.TorusGeometry(0.155, 0.045, 6, 14);
    add('paint2', collar, M(0, 1.14, 0.27, Math.PI / 2 - 0.2, 0, 0));
    function limb(a, b, r) {
      const dir = b.clone().sub(a);
      const len = dir.length();
      const geo = new T.CapsuleGeometry(r, Math.max(0.02, len - r * 0.6), 3, 8);
      const q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir.clone().normalize());
      const m = new T.Matrix4().compose(a.clone().addScaledVector(dir, 0.5), q, new V3(1, 1, 1));
      return { geo: geo, m: m };
    }
    for (let sd = -1; sd <= 1; sd += 2) {
      const sh = new V3(sd * 0.245, 1.06, 0.30);
      const el = new V3(sd * 0.255, 0.915, 0.06);
      const hand = new V3(sd * 0.15, 0.845, -0.10);
      let L = limb(sh, el, 0.078); add('suit', L.geo, L.m);
      L = limb(el, hand, 0.068); add('suit', L.geo, L.m);
      const glove = new T.SphereGeometry(0.085, 10, 8);
      add('white', glove, M(hand.x, hand.y, hand.z, 0, 0, 0, 1, 0.9, 1.05));
    }
    const sw = new T.TorusGeometry(0.155, 0.038, 6, 16);
    add('dark', sw, M(0, 0.845, -0.115, -0.55, 0, 0));
    const swCol = new T.CylinderGeometry(0.028, 0.028, 0.26, 8);
    add('dark', swCol, M(0, 0.78, -0.02, 0.95, 0, 0));
    const neck = new T.CylinderGeometry(0.09, 0.10, 0.12, 10);
    add('dark', neck, M(0, 1.195, 0.275));
    // 등 번호판
    const backNumTex = TX.roundel(opts.number || '7', '#ffffff', '#ffd23f', '#13235a');
    const backNum = new T.Mesh(new T.CircleGeometry(0.125, 18), new T.MeshStandardMaterial({ map: backNumTex, roughness: 0.6 }));
    backNum.position.set(0, 0.96, 0.512);
    backNum.rotation.set(0.20, 0, 0);
    car.add(backNum);

    /* ---------- 레이서 데칼 번호판 (HSJ 에디션 등) ---------- */
    if (opts.decal) {
      const decalTex = TX.decalPlate(opts.decal);
      const decal = new T.Mesh(new T.PlaneGeometry(0.94, 0.185), new T.MeshStandardMaterial({
        map: decalTex, roughness: 0.38, metalness: 0.1, emissive: 0xffffff, emissiveMap: decalTex, emissiveIntensity: 0.3,
      }));
      decal.position.set(0, 0.345, 1.177);
      car.add(decal);
    }

    /* ---------- 병합 바디 메시 ---------- */
    const bodyMeshes = bag.build(mats, {});
    const shadowKeys = { paint: true, paint2: true, dark: true, suit: true };
    bodyMeshes.forEach(function (m) {
      m.castShadow = !!shadowKeys[m.userData.bagKey];
      m.receiveShadow = true;
      car.add(m);
    });

    /* ---------- 접지 그림자 ---------- */
    const blob = new T.Mesh(new T.PlaneGeometry(2.7, 3.7), blobMat());
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, 0.085, 0.05);
    blob.renderOrder = 2;
    root.add(blob);

    /* ---------- 헬멧 ---------- */
    const helmetTex = helmetTexOf(opts.helmet);
    const helmetMat = new T.MeshPhysicalMaterial({
      map: helmetTex, metalness: 0.08, roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.0,
    });
    const helmetPivot = new T.Group();
    helmetPivot.position.set(0, 1.34, 0.27);
    const helmet = new T.Mesh(new T.SphereGeometry(0.275, 24, 16), helmetMat);
    helmet.scale.set(1.0, 0.96, 1.06);
    helmet.castShadow = true;
    helmetPivot.add(helmet);
    const padParts = [];
    const padColMat = new T.MeshStandardMaterial({ color: opts.padColor || 0xffc531, roughness: 0.45 });
    const padMatPart = mats._pad = padColMat;
    // 패드(색) / 허브(흰색) — 패드는 별도 머티리얼 1개로 병합
    const padBag = new U.PartBag();
    for (let sd = -1; sd <= 1; sd += 2) {
      const pad = new T.CylinderGeometry(0.088, 0.088, 0.07, 12);
      pad.rotateZ(Math.PI / 2);
      padBag.add('pad', pad, M(sd * 0.265, -0.045, 0));
      const hub = new T.CylinderGeometry(0.042, 0.042, 0.085, 10);
      hub.rotateZ(Math.PI / 2);
      padBag.add('pad', hub, M(sd * 0.275, -0.045, 0));
    }
    padBag.build({ pad: padColMat }, {}).forEach(function (m) { m.castShadow = false; helmetPivot.add(m); });
    helmetPivot.rotation.x = 0.06;
    car.add(helmetPivot);

    /* ---------- 바퀴 4개 ---------- */
    const wheels = [];
    const big = style === 'buggy' ? 1.12 : 1;
    const wheelDefs = [
      { x: -0.66, z: -0.80, R: 0.31, W: 0.26, front: true },
      { x: 0.66, z: -0.80, R: 0.31, W: 0.26, front: true },
      { x: -0.735, z: 0.70, R: 0.375 * big, W: 0.38 * big, front: false },
      { x: 0.735, z: 0.70, R: 0.375 * big, W: 0.38 * big, front: false },
    ];
    wheelDefs.forEach(function (d) {
      const wg = wheelGeos(d.R, d.W);
      const pivot = new T.Group();
      pivot.position.set(d.x, d.R, d.z);
      const holder = new T.Group();
      const tireM = new T.Mesh(wg.tire, mats.rubber);
      tireM.castShadow = true; tireM.receiveShadow = true;
      const rimM = new T.Mesh(wg.rim, mats.chrome);
      rimM.castShadow = false;
      holder.add(tireM, rimM);
      pivot.add(holder);
      root.add(pivot);
      wheels.push({ pivot: pivot, mesh: holder, userData: d });
    });

    return {
      group: root, car: car, wheels: wheels, helmetPivot: helmetPivot,
      mats: mats, wheelRadius: { front: 0.31, rear: 0.375 * big },
      visible: true,
    };
  };

  /* 2027-01-02a: 기본 빌더 결과에 커스텀 타이어·글라이더(parts.js)를 씌우는 공개 래퍼 */
  KART.build = function (opts) {
    const k = KART._baseBuild(opts);
    if (KART.applyParts) KART.applyParts(k, opts);
    return k;
  };
  /* parts.js(신규 오토바이·타이어·글라이더)에서 쓰는 내부 헬퍼 노출 */
  KART._M = M; KART._rbox = rbox; KART._rodBetween = rodBetween; KART._limbBetween = limbBetween;
  KART._helmetRig = helmetRig; KART._wheelGeos = wheelGeos; KART._blobMatRef = blobMat;

  /* ============================================================
     코인 (InstancedMesh 1개용 지오메트리) — 단일 머티리얼
     ============================================================ */
  KART.coinGeo = function () {
    if (_geoCache.coin) return _geoCache.coin;
    const R = 0.36, TH = 0.10;
    // 앞/뒤 원판 (CircleGeometry: +Z 법선) → Y축 90° 회전으로 ±X
    const capF = new T.CircleGeometry(R, 18);
    capF.rotateY(Math.PI / 2);
    capF.translate(TH / 2, 0, 0);
    const capB = new T.CircleGeometry(R, 18);
    capB.rotateY(-Math.PI / 2);
    capB.translate(-TH / 2, 0, 0);
    const side = new T.CylinderGeometry(R, R, TH, 18, 1, true);
    side.rotateZ(Math.PI / 2);
    // UV: 캡 → 아틀라스 왼쪽 반(0..0.5), 옆면 → 오른쪽 반(0.5..1)
    [capF, capB].forEach(function (g) {
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    });
    const suv = side.getAttribute('uv');
    for (let i = 0; i < suv.count; i++) suv.setX(i, 0.5 + suv.getX(i) * 0.5);
    const geo = U.mergeGeos([{ geo: capF }, { geo: capB }, { geo: side }], false);
    capF.dispose(); capB.dispose(); side.dispose();
    _geoCache.coin = geo;
    return geo;
  };

  KART.coinTex = function () {
    if (_geoCache.coinTex) return _geoCache.coinTex;
    const S = 128;
    const c = U.canvas(S * 2, S), g = c.getContext('2d');
    // 왼쪽: 동전 앞면
    let gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#ffd24a'); gr.addColorStop(0.5, '#ffb300'); gr.addColorStop(1, '#e08600');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    gr = g.createRadialGradient(48, 40, 4, 64, 64, 56);
    gr.addColorStop(0, '#fff2a8'); gr.addColorStop(0.55, '#ffc41e'); gr.addColorStop(1, '#e28a00');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? 32 : 14;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = 64 + Math.cos(a) * rr, y = 66 + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = '#fffbe0'; g.fill();
    g.lineWidth = 3; g.strokeStyle = '#b46500'; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 64, 50, -2.5, -1.6); g.stroke();
    // 오른쪽: 옆면 금색
    const g2 = g.createLinearGradient(S, 0, S * 2, 0);
    g2.addColorStop(0, '#fff0a0'); g2.addColorStop(0.4, '#ffc229'); g2.addColorStop(1, '#c87c00');
    g.fillStyle = g2; g.fillRect(S, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(S, 0, S * 0.12, S);
    const t = TX.tex(c, { aniso: 8 });
    _geoCache.coinTex = t;
    return t;
  };

  /* 아이템 박스 (InstancedMesh 1개) */
  KART.itemBoxGeo = function () {
    if (_geoCache.itemBox) return _geoCache.itemBox;
    const g = new T.BoxGeometry(0.64, 0.64, 0.64);
    _geoCache.itemBox = g;
    return g;
  };
})();
